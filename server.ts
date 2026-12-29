import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import {
  db,
  findUserByEmail,
  getAdminSummary,
  getPortfolioSnapshot,
  getUserCount,
  syncEnvAdminIfConfigured,
  cleanupExpiredSessions,
  type DbUser,
  type UserRole,
} from './server/db.ts';
import {
  authRateLimit,
  createId,
  escapeCsvCell,
  extractBearerToken,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isNonEmptyString,
  isSafeHttpUrl,
  isValidEmail,
  verifyPassword,
} from './server/security.ts';

type AuthedRequest = Request & {
  authUser?: DbUser;
  sessionTokenHash?: string;
};

const SESSION_DURATION_HOURS = 24;

function createSession(userId: string): { token: string; expiresAt: string } {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAtDate = new Date(Date.now() + SESSION_DURATION_HOURS * 60 * 60 * 1000);
  const expiresAt = expiresAtDate.toISOString().replace('T', ' ').slice(0, 19);
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt,
  );
  return { token, expiresAt: expiresAtDate.toISOString() };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Autenticação necessária. Faça login para continuar.' });
    return;
  }
  const tokenHash = hashSessionToken(token);
  const row = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.created_at AS createdAt, s.expires_at AS expiresAt
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > datetime('now')
  `).get(tokenHash) as (DbUser & { expiresAt: string }) | undefined;

  if (!row) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return;
  }

  req.authUser = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.createdAt,
  };
  req.sessionTokenHash = tokenHash;
  next();
}

function requireGestor(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  if (req.authUser.role !== 'gestor') {
    res.status(403).json({
      error: 'Acesso restrito ao perfil Gestor. Sua conta está em modo Somente Consulta.',
    });
    return;
  }
  next();
}

function mapSqliteError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Limite máximo de 100%')) {
    return { status: 409, message: 'Limite máximo de 100% de alocação excedido para este integrante.' };
  }
  if (raw.includes('UNIQUE constraint failed')) {
    return { status: 409, message: 'Já existe um registro cadastrado com este identificador ou e-mail.' };
  }
  if (raw.includes('FOREIGN KEY constraint failed')) {
    return { status: 400, message: 'Referência inválida a projeto, integrante ou grupo.' };
  }
  if (raw.includes('CHECK constraint failed')) {
    return { status: 400, message: 'Valor fora da faixa permitida pelas regras do banco de dados.' };
  }
  return { status: 500, message: 'Não foi possível concluir a operação no banco de dados.' };
}

const VALID_PROJECT_STATUS = new Set(['Planejado', 'Em andamento', 'Em revisão', 'Concluído', 'Pausado']);
const VALID_PRIORITY = new Set(['Baixa', 'Média', 'Alta']);
const VALID_TASK_STATUS = new Set(['Pendente', 'Em andamento', 'Concluída']);
const VALID_SYSTEM_STATUS = new Set(['Ativo', 'Homologação', 'Em evolução', 'Inativo']);
const VALID_ROLE_CATEGORIES = new Set(['PO', 'Dev', 'QA', 'DB', 'Tech Lead', 'Gestor', 'Governança']);
const VALID_EVENT_CATEGORIES = new Set(['Alocação', 'Risco', 'Projeto', 'Sistema', 'Pessoa', 'Task', 'Squad']);
const VALID_EVENT_IMPACTS = new Set(['Positivo', 'Atenção', 'Neutro']);
const VALID_GROUP_ACCENT = new Set(['orange', 'blue', 'navy']);
const VALID_ROLES = new Set<UserRole>(['gestor', 'consulta']);

async function startServer(): Promise<void> {
  await syncEnvAdminIfConfigured();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Periodic cleanup of expired sessions
  setInterval(() => {
    try {
      cleanupExpiredSessions();
    } catch {
      // ignore transient cleanup errors
    }
  }, 15 * 60 * 1000).unref();

  // ---------------- Health & Public Auth Status ----------------
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/status', (_req, res) => {
    const userCount = getUserCount();
    const envAdminConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    res.json({
      needsSetup: userCount === 0 && !envAdminConfigured,
      envAdminConfigured,
    });
  });

  // ---------------- First-run Admin Claim Route ----------------
  app.post('/api/auth/setup', authRateLimit(10, 60_000), async (req, res) => {
    try {
      if (process.env.ADMIN_PASSWORD?.trim()) {
        res.status(409).json({
          error: 'O acesso administrativo já está configurado por variáveis de ambiente.',
        });
        return;
      }
      if (getUserCount() > 0) {
        res.status(409).json({
          error: 'A configuração inicial já foi concluída. Use a tela de login.',
        });
        return;
      }
      const { name, email, password } = req.body ?? {};
      if (!isNonEmptyString(name, 120)) {
        res.status(400).json({ error: 'Informe seu nome completo.' });
        return;
      }
      if (typeof email !== 'string' || !isValidEmail(email)) {
        res.status(400).json({ error: 'Informe um e-mail válido.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'A senha deve ter entre 8 e 128 caracteres.' });
        return;
      }

      const id = createId('usr');
      const normalizedEmail = email.trim().toLowerCase();
      const passwordHash = await hashPassword(password);

      db.exec('BEGIN IMMEDIATE');
      try {
        const count = getUserCount();
        if (count > 0) {
          db.exec('ROLLBACK');
          res.status(409).json({ error: 'A configuração inicial já foi concluída.' });
          return;
        }
        db.prepare('INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)').run(
          id,
          name.trim(),
          normalizedEmail,
          passwordHash,
          'gestor',
        );
        db.exec('COMMIT');
      } catch (innerErr) {
        db.exec('ROLLBACK');
        throw innerErr;
      }

      const session = createSession(id);
      res.status(201).json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          id,
          name: name.trim(),
          email: normalizedEmail,
          role: 'gestor',
          createdAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Login Route ----------------
  app.post('/api/auth/login', authRateLimit(20, 60_000), async (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        res.status(400).json({ error: 'Informe e-mail e senha.' });
        return;
      }

      const user = findUserByEmail(email);
      if (!user) {
        res.status(401).json({ error: 'E-mail ou senha incorretos.' });
        return;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'E-mail ou senha incorretos.' });
        return;
      }

      const session = createSession(user.id);
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt,
        },
      });
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Public Registration (always 'consulta' role) ----------------
  app.post('/api/auth/register', authRateLimit(15, 60_000), async (req, res) => {
    try {
      const { name, email, password } = req.body ?? {};
      if (!isNonEmptyString(name, 120)) {
        res.status(400).json({ error: 'Informe seu nome completo.' });
        return;
      }
      if (typeof email !== 'string' || !isValidEmail(email)) {
        res.status(400).json({ error: 'Informe um e-mail válido.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'A senha deve ter entre 8 e 128 caracteres.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (findUserByEmail(normalizedEmail)) {
        res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
        return;
      }

      const id = createId('usr');
      const passwordHash = await hashPassword(password);
      // Public self-registration is strictly read-only ('consulta'); gestor promotion requires an admin
      const assignedRole: UserRole = 'consulta';
      db.prepare('INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)').run(
        id,
        name.trim(),
        normalizedEmail,
        passwordHash,
        assignedRole,
      );

      const session = createSession(id);
      res.status(201).json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          id,
          name: name.trim(),
          email: normalizedEmail,
          role: assignedRole,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionTokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash);
    }
    res.json({ ok: true });
  });

  // ---------------- Protected Portfolio Read ----------------
  app.get('/api/portfolio', requireAuth, (_req, res) => {
    try {
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.get('/api/admin/summary', requireAuth, requireGestor, (_req, res) => {
    res.json({ summary: getAdminSummary() });
  });

  // ---------------- Allocations (SQLite Trigger Enforced 100%) ----------------
  app.put('/api/allocations', requireAuth, requireGestor, (req, res) => {
    try {
      const { projectId, memberId, pct } = req.body ?? {};
      if (!isNonEmptyString(projectId, 100) || !isNonEmptyString(memberId, 100)) {
        res.status(400).json({ error: 'Projeto e integrante são obrigatórios.' });
        return;
      }
      const numericPct = Number(pct);
      if (!Number.isInteger(numericPct) || numericPct < 0 || numericPct > 100) {
        res.status(400).json({ error: 'O percentual deve ser um número inteiro entre 0 e 100.' });
        return;
      }

      if (numericPct === 0) {
        db.prepare('DELETE FROM allocations WHERE project_id = ? AND member_id = ?').run(
          projectId.trim(),
          memberId.trim(),
        );
      } else {
        const exists = db
          .prepare('SELECT 1 FROM allocations WHERE project_id = ? AND member_id = ?')
          .get(projectId.trim(), memberId.trim());
        if (exists) {
          db.prepare('UPDATE allocations SET pct = ? WHERE project_id = ? AND member_id = ?').run(
            numericPct,
            projectId.trim(),
            memberId.trim(),
          );
        } else {
          db.prepare('INSERT INTO allocations (project_id, member_id, pct) VALUES (?, ?, ?)').run(
            projectId.trim(),
            memberId.trim(),
            numericPct,
          );
        }
      }
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.delete('/api/allocations/:projectId/:memberId', requireAuth, requireGestor, (req, res) => {
    try {
      db.prepare('DELETE FROM allocations WHERE project_id = ? AND member_id = ?').run(
        req.params.projectId,
        req.params.memberId,
      );
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/allocations/transfer', requireAuth, requireGestor, (req, res) => {
    const { memberId, fromProjectId, toProjectId, pct } = req.body ?? {};
    if (!isNonEmptyString(memberId, 100) || !isNonEmptyString(fromProjectId, 100) || !isNonEmptyString(toProjectId, 100)) {
      res.status(400).json({ error: 'Selecione integrante, projeto de origem e projeto de destino.' });
      return;
    }
    if (fromProjectId === toProjectId) {
      res.status(400).json({ error: 'Escolha um projeto de destino diferente do projeto de origem.' });
      return;
    }
    const movePct = Number(pct);
    if (!Number.isInteger(movePct) || movePct <= 0 || movePct > 100) {
      res.status(400).json({ error: 'A dedicação transferida deve estar entre 1% e 100%.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      const source = db
        .prepare('SELECT pct FROM allocations WHERE project_id = ? AND member_id = ?')
        .get(fromProjectId.trim(), memberId.trim()) as { pct: number } | undefined;

      if (!source || source.pct < movePct) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'Dedicação insuficiente no projeto de origem para transferir.' });
        return;
      }

      const remaining = source.pct - movePct;
      if (remaining === 0) {
        db.prepare('DELETE FROM allocations WHERE project_id = ? AND member_id = ?').run(
          fromProjectId.trim(),
          memberId.trim(),
        );
      } else {
        db.prepare('UPDATE allocations SET pct = ? WHERE project_id = ? AND member_id = ?').run(
          remaining,
          fromProjectId.trim(),
          memberId.trim(),
        );
      }

      const target = db
        .prepare('SELECT pct FROM allocations WHERE project_id = ? AND member_id = ?')
        .get(toProjectId.trim(), memberId.trim()) as { pct: number } | undefined;

      if (target) {
        db.prepare('UPDATE allocations SET pct = ? WHERE project_id = ? AND member_id = ?').run(
          target.pct + movePct,
          toProjectId.trim(),
          memberId.trim(),
        );
      } else {
        db.prepare('INSERT INTO allocations (project_id, member_id, pct) VALUES (?, ?, ?)').run(
          toProjectId.trim(),
          memberId.trim(),
          movePct,
        );
      }

      db.exec('COMMIT');
      res.json(getPortfolioSnapshot());
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // already rolled back
      }
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Projects CRUD ----------------
  app.post('/api/projects', requireAuth, requireGestor, (req, res) => {
    try {
      const { title, description, logo, groupId, status, priority, progress, startDate, dueDate, systems, tags } = req.body ?? {};
      if (!isNonEmptyString(title, 140) || !isNonEmptyString(groupId, 100)) {
        res.status(400).json({ error: 'Título do projeto e grupo responsável são obrigatórios.' });
        return;
      }
      const safeStatus = typeof status === 'string' && VALID_PROJECT_STATUS.has(status) ? status : 'Planejado';
      const safePriority = typeof priority === 'string' && VALID_PRIORITY.has(priority) ? priority : 'Média';
      const safeProgress = Math.max(0, Math.min(100, Math.round(Number(progress ?? 0))));
      const safeLogo = typeof logo === 'string' && (logo.startsWith('svg:') || logo.startsWith('/assets/') || isSafeHttpUrl(logo))
        ? logo.trim()
        : 'svg:rocket';

      const id = createId('prj');
      db.prepare(`
        INSERT INTO projects (
          id, title, description, logo, group_id, status, priority, progress,
          start_date, due_date, systems_json, tags_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        title.trim(),
        typeof description === 'string' ? description.trim().slice(0, 600) : '',
        safeLogo,
        groupId.trim(),
        safeStatus,
        safePriority,
        Number.isFinite(safeProgress) ? safeProgress : 0,
        typeof startDate === 'string' ? startDate.trim().slice(0, 20) : '',
        typeof dueDate === 'string' ? dueDate.trim().slice(0, 20) : '',
        JSON.stringify(Array.isArray(systems) ? systems.map(String).slice(0, 20) : []),
        JSON.stringify(Array.isArray(tags) ? tags.map(String).slice(0, 20) : []),
      );
      res.status(201).json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.patch('/api/projects/:id', requireAuth, requireGestor, (req, res) => {
    try {
      const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Projeto não encontrado.' });
        return;
      }
      const b = req.body ?? {};
      const title = isNonEmptyString(b.title, 140) ? b.title.trim() : String(existing.title);
      const description = typeof b.description === 'string' ? b.description.trim().slice(0, 600) : String(existing.description);
      const groupId = isNonEmptyString(b.groupId, 100) ? b.groupId.trim() : String(existing.group_id);
      const status = typeof b.status === 'string' && VALID_PROJECT_STATUS.has(b.status) ? b.status : String(existing.status);
      const priority = typeof b.priority === 'string' && VALID_PRIORITY.has(b.priority) ? b.priority : String(existing.priority);
      const progress = b.progress !== undefined
        ? Math.max(0, Math.min(100, Math.round(Number(b.progress))))
        : Number(existing.progress);
      const startDate = typeof b.startDate === 'string' ? b.startDate.trim().slice(0, 20) : String(existing.start_date);
      const dueDate = typeof b.dueDate === 'string' ? b.dueDate.trim().slice(0, 20) : String(existing.due_date);
      const systemsJson = Array.isArray(b.systems) ? JSON.stringify(b.systems.map(String).slice(0, 20)) : String(existing.systems_json);
      const tagsJson = Array.isArray(b.tags) ? JSON.stringify(b.tags.map(String).slice(0, 20)) : String(existing.tags_json);

      db.prepare(`
        UPDATE projects
        SET title = ?, description = ?, group_id = ?, status = ?, priority = ?, progress = ?,
            start_date = ?, due_date = ?, systems_json = ?, tags_json = ?
        WHERE id = ?
      `).run(title, description, groupId, status, priority, progress, startDate, dueDate, systemsJson, tagsJson, req.params.id);

      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.delete('/api/projects/:id', requireAuth, requireGestor, (req, res) => {
    try {
      db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Tasks CRUD ----------------
  app.post('/api/tasks', requireAuth, requireGestor, (req, res) => {
    try {
      const { projectId, title, assigneeId, status, priority, dueDate } = req.body ?? {};
      if (!isNonEmptyString(projectId, 100) || !isNonEmptyString(title, 200)) {
        res.status(400).json({ error: 'Projeto e título da tarefa são obrigatórios.' });
        return;
      }
      const safeStatus = typeof status === 'string' && VALID_TASK_STATUS.has(status) ? status : 'Pendente';
      const safePriority = typeof priority === 'string' && VALID_PRIORITY.has(priority) ? priority : 'Média';
      db.prepare(`
        INSERT INTO tasks (id, project_id, title, assignee_id, status, priority, due_date)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        createId('tsk'),
        projectId.trim(),
        title.trim(),
        isNonEmptyString(assigneeId, 100) ? assigneeId.trim() : null,
        safeStatus,
        safePriority,
        typeof dueDate === 'string' ? dueDate.trim().slice(0, 20) : '',
      );
      res.status(201).json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.patch('/api/tasks/:id', requireAuth, requireGestor, (req, res) => {
    try {
      const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Tarefa não encontrada.' });
        return;
      }
      const b = req.body ?? {};
      const title = isNonEmptyString(b.title, 200) ? b.title.trim() : String(existing.title);
      const status = typeof b.status === 'string' && VALID_TASK_STATUS.has(b.status) ? b.status : String(existing.status);
      const priority = typeof b.priority === 'string' && VALID_PRIORITY.has(b.priority) ? b.priority : String(existing.priority);
      const assigneeId = b.assigneeId !== undefined
        ? (isNonEmptyString(b.assigneeId, 100) ? b.assigneeId.trim() : null)
        : (existing.assignee_id as string | null);
      const dueDate = typeof b.dueDate === 'string' ? b.dueDate.trim().slice(0, 20) : String(existing.due_date);

      db.prepare(`
        UPDATE tasks SET title = ?, status = ?, priority = ?, assignee_id = ?, due_date = ?
        WHERE id = ?
      `).run(title, status, priority, assigneeId, dueDate, req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, requireGestor, (req, res) => {
    try {
      db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Systems CRUD ----------------
  app.post('/api/systems', requireAuth, requireGestor, (req, res) => {
    try {
      const { name, description, category, url, status, ownerGroupId } = req.body ?? {};
      if (!isNonEmptyString(name, 120) || !isNonEmptyString(ownerGroupId, 100)) {
        res.status(400).json({ error: 'Nome do sistema e grupo responsável são obrigatórios.' });
        return;
      }
      const rawUrl = typeof url === 'string' ? url.trim() : '';
      if (!isSafeHttpUrl(rawUrl)) {
        res.status(400).json({ error: 'Use uma URL iniciando com https:// ou http://.' });
        return;
      }
      const safeStatus = typeof status === 'string' && VALID_SYSTEM_STATUS.has(status) ? status : 'Ativo';
      db.prepare(`
        INSERT INTO systems (id, name, description, category, url, status, owner_group_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        createId('sys'),
        name.trim(),
        typeof description === 'string' ? description.trim().slice(0, 400) : '',
        isNonEmptyString(category, 80) ? category.trim() : 'Portal Web',
        rawUrl,
        safeStatus,
        ownerGroupId.trim(),
      );
      res.status(201).json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.patch('/api/systems/:id', requireAuth, requireGestor, (req, res) => {
    try {
      const existing = db.prepare('SELECT * FROM systems WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Sistema não encontrado.' });
        return;
      }
      const b = req.body ?? {};
      const name = isNonEmptyString(b.name, 120) ? b.name.trim() : String(existing.name);
      const description = typeof b.description === 'string' ? b.description.trim().slice(0, 400) : String(existing.description);
      const category = isNonEmptyString(b.category, 80) ? b.category.trim() : String(existing.category);
      const url = typeof b.url === 'string' ? b.url.trim() : String(existing.url);
      if (!isSafeHttpUrl(url)) {
        res.status(400).json({ error: 'Use uma URL iniciando com https:// ou http://.' });
        return;
      }
      const status = typeof b.status === 'string' && VALID_SYSTEM_STATUS.has(b.status) ? b.status : String(existing.status);
      const ownerGroupId = isNonEmptyString(b.ownerGroupId, 100) ? b.ownerGroupId.trim() : String(existing.owner_group_id);

      db.prepare(`
        UPDATE systems SET name = ?, description = ?, category = ?, url = ?, status = ?, owner_group_id = ?
        WHERE id = ?
      `).run(name, description, category, url, status, ownerGroupId, req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.delete('/api/systems/:id', requireAuth, requireGestor, (req, res) => {
    try {
      db.prepare('DELETE FROM systems WHERE id = ?').run(req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Groups CRUD ----------------
  app.post('/api/groups', requireAuth, requireGestor, (req, res) => {
    try {
      const { name, area, mission, leadId, status, accent } = req.body ?? {};
      if (!isNonEmptyString(name, 120) || !isNonEmptyString(area, 120)) {
        res.status(400).json({ error: 'Nome e área do grupo são obrigatórios.' });
        return;
      }
      const safeAccent = typeof accent === 'string' && VALID_GROUP_ACCENT.has(accent) ? accent : 'blue';
      const safeStatus = status === 'Pausada' ? 'Pausada' : 'Ativa';
      db.prepare(`
        INSERT INTO groups (id, name, area, mission, lead_id, status, accent)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        createId('grp'),
        name.trim(),
        area.trim(),
        typeof mission === 'string' ? mission.trim().slice(0, 400) : '',
        isNonEmptyString(leadId, 100) ? leadId.trim() : '',
        safeStatus,
        safeAccent,
      );
      res.status(201).json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.patch('/api/groups/:id', requireAuth, requireGestor, (req, res) => {
    try {
      const existing = db.prepare('SELECT * FROM groups WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Grupo não encontrado.' });
        return;
      }
      const b = req.body ?? {};
      const name = isNonEmptyString(b.name, 120) ? b.name.trim() : String(existing.name);
      const area = isNonEmptyString(b.area, 120) ? b.area.trim() : String(existing.area);
      const mission = typeof b.mission === 'string' ? b.mission.trim().slice(0, 400) : String(existing.mission);
      const leadId = typeof b.leadId === 'string' ? b.leadId.trim().slice(0, 100) : String(existing.lead_id);
      const status = b.status === 'Pausada' ? 'Pausada' : b.status === 'Ativa' ? 'Ativa' : String(existing.status);
      const accent = typeof b.accent === 'string' && VALID_GROUP_ACCENT.has(b.accent) ? b.accent : String(existing.accent);

      db.prepare(`
        UPDATE groups SET name = ?, area = ?, mission = ?, lead_id = ?, status = ?, accent = ?
        WHERE id = ?
      `).run(name, area, mission, leadId, status, accent, req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.delete('/api/groups/:id', requireAuth, requireGestor, (req, res) => {
    try {
      db.prepare('DELETE FROM groups WHERE id = ?').run(req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Weekly Events CRUD (Resumo Semanal do Gestor) ----------------
  app.post('/api/weekly-events', requireAuth, requireGestor, (req, res) => {
    try {
      const { date, category, title, description, memberId, projectId, groupId, impact } = req.body ?? {};
      if (!isNonEmptyString(title, 180) || !isNonEmptyString(date, 20)) {
        res.status(400).json({ error: 'Data e título do evento são obrigatórios.' });
        return;
      }
      const safeCategory = typeof category === 'string' && VALID_EVENT_CATEGORIES.has(category) ? category : 'Projeto';
      const safeImpact = typeof impact === 'string' && VALID_EVENT_IMPACTS.has(impact) ? impact : 'Neutro';
      const cleanDate = date.trim().slice(0, 20);
      const timestamp = new Date().toISOString();
      db.prepare(`
        INSERT INTO weekly_events (
          id, date, timestamp, category, title, description, member_id, project_id, group_id, impact
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        createId('wk'),
        cleanDate,
        timestamp,
        safeCategory,
        title.trim(),
        typeof description === 'string' ? description.trim().slice(0, 600) : '',
        isNonEmptyString(memberId, 100) ? memberId.trim() : null,
        isNonEmptyString(projectId, 100) ? projectId.trim() : null,
        isNonEmptyString(groupId, 100) ? groupId.trim() : null,
        safeImpact,
      );
      res.status(201).json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.patch('/api/weekly-events/:id', requireAuth, requireGestor, (req, res) => {
    try {
      const existing = db.prepare('SELECT * FROM weekly_events WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Evento semanal não encontrado.' });
        return;
      }
      const b = req.body ?? {};
      const date = isNonEmptyString(b.date, 20) ? b.date.trim() : String(existing.date);
      const category = typeof b.category === 'string' && VALID_EVENT_CATEGORIES.has(b.category) ? b.category : String(existing.category);
      const title = isNonEmptyString(b.title, 180) ? b.title.trim() : String(existing.title);
      const description = typeof b.description === 'string' ? b.description.trim().slice(0, 600) : String(existing.description ?? '');
      const impact = typeof b.impact === 'string' && VALID_EVENT_IMPACTS.has(b.impact) ? b.impact : String(existing.impact);
      const memberId = b.memberId !== undefined
        ? (isNonEmptyString(b.memberId, 100) ? b.memberId.trim() : null)
        : (existing.member_id as string | null);
      const projectId = b.projectId !== undefined
        ? (isNonEmptyString(b.projectId, 100) ? b.projectId.trim() : null)
        : (existing.project_id as string | null);
      const groupId = b.groupId !== undefined
        ? (isNonEmptyString(b.groupId, 100) ? b.groupId.trim() : null)
        : (existing.group_id as string | null);

      db.prepare(`
        UPDATE weekly_events
        SET date = ?, category = ?, title = ?, description = ?, member_id = ?, project_id = ?, group_id = ?, impact = ?
        WHERE id = ?
      `).run(date, category, title, description, memberId, projectId, groupId, impact, req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.delete('/api/weekly-events/:id', requireAuth, requireGestor, (req, res) => {
    try {
      db.prepare('DELETE FROM weekly_events WHERE id = ?').run(req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Members Create & Notes ----------------
  app.post('/api/members', requireAuth, requireGestor, (req, res) => {
    try {
      const { name, role, department, roleCategory, email, unit } = req.body ?? {};
      if (!isNonEmptyString(name, 120) || !isNonEmptyString(role, 120)) {
        res.status(400).json({ error: 'Nome e papel do integrante são obrigatórios.' });
        return;
      }
      const cleanName = name.trim();
      const parts = cleanName.split(/\s+/).filter(Boolean);
      const initials = (parts[0]?.[0] ?? 'B') + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? '');
      const palette = ['bg-[#FF5A00]', 'bg-[#0B1E3F]', 'bg-[#1D549B]', 'bg-[#E64D00]', 'bg-[#132F63]'];
      const avatarBg = palette[cleanName.length % palette.length];
      const safeRoleCategory =
        typeof roleCategory === 'string' && VALID_ROLE_CATEGORIES.has(roleCategory) ? roleCategory : 'Dev';

      const cols = new Set(
        (db.prepare('PRAGMA table_info(members)').all() as Array<{ name: string }>).map((r) => r.name),
      );
      const hasLegacyCols = cols.has('seniority') && cols.has('shift');

      if (hasLegacyCols) {
        db.prepare(`
          INSERT INTO members (
            id, name, role, department, seniority, shift, role_category, initials, avatar_bg, email, unit, admission, tenure, matricula
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          createId('m'),
          cleanName,
          role.trim(),
          isNonEmptyString(department, 80) ? department.trim() : 'Desenvolvimento',
          '',
          '',
          safeRoleCategory,
          initials.toUpperCase(),
          avatarBg,
          typeof email === 'string' ? email.trim().slice(0, 160) : '',
          typeof unit === 'string' ? unit.trim().slice(0, 120) : '',
          new Date().toLocaleDateString('pt-BR'),
          'Novo',
          String(Math.floor(420000 + Math.random() * 79999)),
        );
      } else {
        db.prepare(`
          INSERT INTO members (
            id, name, role, department, role_category, initials, avatar_bg, email, unit, admission, tenure, matricula
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          createId('m'),
          cleanName,
          role.trim(),
          isNonEmptyString(department, 80) ? department.trim() : 'Desenvolvimento',
          safeRoleCategory,
          initials.toUpperCase(),
          avatarBg,
          typeof email === 'string' ? email.trim().slice(0, 160) : '',
          typeof unit === 'string' ? unit.trim().slice(0, 120) : '',
          new Date().toLocaleDateString('pt-BR'),
          'Novo',
          String(Math.floor(420000 + Math.random() * 79999)),
        );
      }
      res.status(201).json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/members/:id/posts', requireAuth, requireGestor, (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (!isNonEmptyString(text, 400)) {
        res.status(400).json({ error: 'Digite uma nota antes de salvar.' });
        return;
      }
      const row = db.prepare('SELECT posts_json FROM members WHERE id = ?').get(req.params.id) as { posts_json: string } | undefined;
      if (!row) {
        res.status(404).json({ error: 'Integrante não encontrado.' });
        return;
      }
      const posts = JSON.parse(row.posts_json || '[]') as Array<{ id: string; date: string; text: string }>;
      const dateStr = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
      posts.unshift({ id: createId('pt'), date: dateStr, text: text.trim() });
      db.prepare('UPDATE members SET posts_json = ? WHERE id = ?').run(JSON.stringify(posts.slice(0, 30)), req.params.id);
      res.json(getPortfolioSnapshot());
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- User Management (Gestor Only) ----------------
  app.get('/api/users', requireAuth, requireGestor, (_req, res) => {
    const users = db.prepare(`
      SELECT id, name, email, role, created_at AS createdAt
      FROM users
      ORDER BY created_at ASC
    `).all();
    res.json({ users });
  });

  app.post('/api/users', requireAuth, requireGestor, async (req, res) => {
    try {
      const { name, email, password, role } = req.body ?? {};
      if (!isNonEmptyString(name, 120)) {
        res.status(400).json({ error: 'Informe o nome do usuário.' });
        return;
      }
      if (typeof email !== 'string' || !isValidEmail(email)) {
        res.status(400).json({ error: 'Informe um e-mail válido.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'A senha deve ter entre 8 e 128 caracteres.' });
        return;
      }
      const safeRole: UserRole = typeof role === 'string' && VALID_ROLES.has(role as UserRole) ? (role as UserRole) : 'consulta';
      const passwordHash = await hashPassword(password);
      db.prepare('INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)').run(
        createId('usr'),
        name.trim(),
        email.trim().toLowerCase(),
        passwordHash,
        safeRole,
      );
      const users = db.prepare('SELECT id, name, email, role, created_at AS createdAt FROM users ORDER BY created_at ASC').all();
      res.status(201).json({ users });
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.patch('/api/users/:id/role', requireAuth, requireGestor, (req, res) => {
    try {
      const { role } = req.body ?? {};
      if (typeof role !== 'string' || !VALID_ROLES.has(role as UserRole)) {
        res.status(400).json({ error: 'Perfil inválido.' });
        return;
      }
      const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.params.id) as { id: string; role: UserRole } | undefined;
      if (!target) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      if (target.role === 'gestor' && role !== 'gestor') {
        const gestorCount = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'gestor'").get() as { count: number }).count;
        if (gestorCount <= 1) {
          res.status(400).json({ error: 'É necessário manter pelo menos um usuário com perfil Gestor.' });
          return;
        }
      }
      db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
      const users = db.prepare('SELECT id, name, email, role, created_at AS createdAt FROM users ORDER BY created_at ASC').all();
      res.json({ users });
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.delete('/api/users/:id', requireAuth, requireGestor, (req: AuthedRequest, res) => {
    try {
      if (req.authUser?.id === req.params.id) {
        res.status(400).json({ error: 'Você não pode excluir a própria conta enquanto estiver conectado.' });
        return;
      }
      const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.params.id) as { id: string; role: UserRole } | undefined;
      if (!target) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      if (target.role === 'gestor') {
        const gestorCount = (db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'gestor'").get() as { count: number }).count;
        if (gestorCount <= 1) {
          res.status(400).json({ error: 'Não é possível remover o último Gestor do sistema.' });
          return;
        }
      }
      db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
      const users = db.prepare('SELECT id, name, email, role, created_at AS createdAt FROM users ORDER BY created_at ASC').all();
      res.json({ users });
    } catch (err) {
      const mapped = mapSqliteError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // ---------------- Exports ----------------
  app.get('/api/export/csv', requireAuth, (_req, res) => {
    const rows = db.prepare(`
      SELECT
        m.name AS integrante,
        m.role AS papel,
        m.department AS departamento,
        m.role_category AS cargo,
        p.title AS projeto,
        p.status AS statusProjeto,
        g.name AS grupo,
        a.pct AS alocacaoPct
      FROM allocations a
      JOIN members m ON m.id = a.member_id
      JOIN projects p ON p.id = a.project_id
      LEFT JOIN groups g ON g.id = p.group_id
      ORDER BY m.name, p.title
    `).all() as Array<Record<string, unknown>>;

    const headers = ['Integrante', 'Papel', 'Departamento', 'Cargo', 'Projeto', 'Status do Projeto', 'Grupo', 'Alocação (%)'];
    const lines = [
      headers.map(escapeCsvCell).join(';'),
      ...rows.map((r) => [
        r.integrante, r.papel, r.departamento, r.cargo, r.projeto, r.statusProjeto, r.grupo, r.alocacaoPct,
      ].map(escapeCsvCell).join(';')),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="brisafolio-alocacoes.csv"');
    res.send('\uFEFF' + lines.join('\r\n'));
  });

  app.get('/api/export/json', requireAuth, requireGestor, (_req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="brisafolio-backup.json"');
    res.send(JSON.stringify(getPortfolioSnapshot(), null, 2));
  });

  // 404 for unknown API routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Rota da API não encontrada.' });
  });

  // ---------------- Static / Vite Middleware ----------------
  const isProduction = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`brisafólio server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
