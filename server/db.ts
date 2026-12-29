import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createId, hashPassword } from './security.ts';

export type UserRole = 'gestor' | 'consulta';

export interface DbUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface DbUserWithPassword extends DbUser {
  passwordHash: string;
}

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'brisafolio.sqlite');

function resolveDbPath(): string {
  const envPath = process.env.SQLITE_DB_PATH?.trim();
  if (!envPath) return DEFAULT_DB_PATH;
  const resolved = path.resolve(process.cwd(), envPath);
  const rootWithSep = process.cwd() + path.sep;
  if (!resolved.startsWith(rootWithSep)) {
    throw new Error('SQLITE_DB_PATH deve estar dentro do diretório do projeto.');
  }
  return resolved;
}

export const dbPath = resolveDbPath();
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');

const LOGO_MAP: Record<string, string> = {
  '/src/assets/images/logo_canino_1797964781732.jpg': '/assets/aistudio/logo_canino_1797964781732_871c5f94.jpg',
  '/src/assets/images/logo_pix_recorrente_1797964781948.jpg': '/assets/aistudio/logo_pix_recorrente_1797964781948_9acede71.jpg',
  '/src/assets/images/logo_antifraude_1797964781510.jpg': '/assets/aistudio/logo_antifraude_1797964781510_cc839c75.jpg',
  '/src/assets/images/logo_diagnostico_app_1797964782403.jpg': '/assets/aistudio/logo_diagnostico_app_1797964782403_69397344.jpg',
  '/src/assets/images/logo_lakehouse_dados_1797964780705.jpg': '/assets/aistudio/logo_lakehouse_dados_1797964780705_ff4245a9.jpg',
  '/src/assets/images/logo_portal_b2b_1797964781838.jpg': '/assets/aistudio/logo_portal_b2b_1797964781838_326991dd.jpg',
};

function mapLogoPath(raw: string): string {
  return LOGO_MAP[raw] ?? raw;
}

function getColumnNames(tableName: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return new Set(rows.map((r) => r.name));
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('gestor', 'consulta')) DEFAULT 'consulta',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      area TEXT NOT NULL,
      mission TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Ativa',
      accent TEXT NOT NULL DEFAULT 'blue'
    );

    CREATE TABLE IF NOT EXISTS systems (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Ativo',
      owner_group_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      department TEXT NOT NULL,
      role_category TEXT NOT NULL DEFAULT 'Dev',
      initials TEXT NOT NULL,
      avatar_bg TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT 'Brisafólio Lab',
      unit TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      admission TEXT NOT NULL DEFAULT '',
      tenure TEXT NOT NULL DEFAULT '',
      matricula TEXT NOT NULL DEFAULT '',
      github TEXT NOT NULL DEFAULT '',
      jira TEXT NOT NULL DEFAULT '',
      education TEXT NOT NULL DEFAULT '',
      courses_json TEXT NOT NULL DEFAULT '[]',
      skills_json TEXT NOT NULL DEFAULT '[]',
      recognitions_json TEXT NOT NULL DEFAULT '[]',
      highlight_profile INTEGER NOT NULL DEFAULT 0,
      posts_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      logo TEXT NOT NULL DEFAULT 'svg:rocket',
      group_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Planejado',
      priority TEXT NOT NULL DEFAULT 'Média',
      progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
      start_date TEXT NOT NULL DEFAULT '',
      due_date TEXT NOT NULL DEFAULT '',
      systems_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS allocations (
      project_id TEXT NOT NULL,
      member_id TEXT NOT NULL,
      pct INTEGER NOT NULL CHECK (pct > 0 AND pct <= 100),
      PRIMARY KEY (project_id, member_id),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      assignee_id TEXT,
      status TEXT NOT NULL CHECK (status IN ('Pendente', 'Em andamento', 'Concluída')) DEFAULT 'Pendente',
      priority TEXT NOT NULL CHECK (priority IN ('Baixa', 'Média', 'Alta')) DEFAULT 'Média',
      due_date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS weekly_events (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Alocação', 'Risco', 'Projeto', 'Sistema', 'Pessoa', 'Task', 'Squad')),
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      member_id TEXT,
      project_id TEXT,
      group_id TEXT,
      impact TEXT NOT NULL CHECK (impact IN ('Positivo', 'Atenção', 'Neutro')) DEFAULT 'Neutro'
    );
  `);

  // Safe in-place migration if upgrading an existing v6 SQLite database file (preserves users & sessions!)
  const memberCols = getColumnNames('members');
  if (!memberCols.has('role_category')) {
    db.exec("ALTER TABLE members ADD COLUMN role_category TEXT NOT NULL DEFAULT 'Dev';");
  }

  db.exec(`
    DROP TRIGGER IF EXISTS enforce_max_member_allocation_insert;
    CREATE TRIGGER enforce_max_member_allocation_insert
    BEFORE INSERT ON allocations
    BEGIN
      SELECT RAISE(ABORT, 'Limite máximo de 100% de alocação excedido para este integrante.')
      WHERE (
        COALESCE((
          SELECT SUM(pct)
          FROM allocations
          WHERE member_id = NEW.member_id
            AND project_id != NEW.project_id
        ), 0) + NEW.pct
      ) > 100;
    END;

    DROP TRIGGER IF EXISTS enforce_max_member_allocation_update;
    CREATE TRIGGER enforce_max_member_allocation_update
    BEFORE UPDATE OF pct, member_id ON allocations
    BEGIN
      SELECT RAISE(ABORT, 'Limite máximo de 100% de alocação excedido para este integrante.')
      WHERE (
        COALESCE((
          SELECT SUM(pct)
          FROM allocations
          WHERE member_id = NEW.member_id
            AND NOT (project_id = OLD.project_id AND member_id = OLD.member_id)
        ), 0) + NEW.pct
      ) > 100;
    END;

    DROP VIEW IF EXISTS vw_member_capacity;
    CREATE VIEW vw_member_capacity AS
    SELECT
      m.id AS member_id,
      m.name,
      m.role,
      m.department,
      m.role_category AS role_category,
      COALESCE(SUM(a.pct), 0) AS total_pct,
      100 - COALESCE(SUM(a.pct), 0) AS available_pct,
      COUNT(a.project_id) AS project_count
    FROM members m
    LEFT JOIN allocations a ON a.member_id = m.id
    GROUP BY m.id;

    DROP VIEW IF EXISTS vw_project_capacity;
    CREATE VIEW vw_project_capacity AS
    SELECT
      p.id AS project_id,
      p.title,
      p.group_id,
      p.status,
      p.progress,
      COALESCE(SUM(a.pct), 0) AS total_pct,
      ROUND(COALESCE(SUM(a.pct), 0) / 100.0, 2) AS fte,
      COUNT(a.member_id) AS member_count
    FROM projects p
    LEFT JOIN allocations a ON a.project_id = p.id
    GROUP BY p.id;
  `);
}

interface RawSeedV7 {
  groups: Array<{ id: string; name: string; area: string; mission: string; leadId: string; status: string; accent: string }>;
  systems: Array<{ id: string; name: string; description: string; category: string; url: string; status: string; ownerGroupId: string }>;
  members: Array<{
    id: string; name: string; role: string; department: string; roleCategory?: string;
    initials: string; avatarBg: string; company: string; unit: string; email: string; admission: string;
    tenure: string; matricula: string; github: string; jira: string; education: string;
    courses: string[]; skills: string[]; recognitions: string[]; highlightProfile: boolean;
    posts: Array<{ id: string; date: string; text: string }>;
  }>;
  projects: Array<{
    id: string; title: string; description: string; logo: string; groupId: string; status: string;
    priority: string; progress: number; startDate: string; dueDate: string;
    systems: string[]; tags: string[]; allocations: Array<{ memberId: string; pct: number }>;
  }>;
  weeklyEvents?: Array<{
    id: string; date: string; timestamp: string; category: string; title: string;
    description: string; memberId?: string; projectId?: string; groupId?: string; impact: string;
  }>;
}

const DEFAULT_TASKS = [
  { id: 'tsk-1', projectId: 'prj-pix', title: 'Validar webhook de conciliação em homologação', assigneeId: 'm-rafael', status: 'Em andamento', priority: 'Alta', dueDate: '2027-01-14' },
  { id: 'tsk-2', projectId: 'prj-pix', title: 'Cobrir fluxo de cancelamento recorrente no Playwright', assigneeId: 'm-patricia', status: 'Pendente', priority: 'Alta', dueDate: '2027-01-22' },
  { id: 'tsk-3', projectId: 'prj-antifraude', title: 'Ajustar threshold de falso positivo para cartão novo', assigneeId: 'm-bruno', status: 'Concluída', priority: 'Alta', dueDate: '2027-01-09' },
  { id: 'tsk-4', projectId: 'prj-app-diag', title: 'Publicar telas de reinício remoto no App Cliente', assigneeId: 'm-thiago', status: 'Em andamento', priority: 'Alta', dueDate: '2027-01-20' },
  { id: 'tsk-5', projectId: 'prj-app-diag', title: 'Revisar contraste WCAG das mensagens de erro', assigneeId: 'm-fernanda', status: 'Concluída', priority: 'Média', dueDate: '2027-01-11' },
  { id: 'tsk-6', projectId: 'prj-lakehouse', title: 'Homologar camada gold de inadimplência no dbt', assigneeId: 'm-larissa', status: 'Em andamento', priority: 'Alta', dueDate: '2027-01-25' },
  { id: 'tsk-7', projectId: 'prj-portal-b2b', title: 'Integrar assinatura eletrônica ao ERP Financeiro', assigneeId: 'm-diego', status: 'Pendente', priority: 'Média', dueDate: '2027-02-02' },
  { id: 'tsk-8', projectId: 'prj-canino', title: 'Concluir testes de carteira digital com grupo piloto', assigneeId: 'm-amanda', status: 'Em andamento', priority: 'Média', dueDate: '2027-01-10' },
  { id: 'tsk-9', projectId: 'prj-observabilidade', title: 'Configurar alerta de latência P95 por squad', assigneeId: 'm-matheus', status: 'Pendente', priority: 'Alta', dueDate: '2027-01-29' },
  { id: 'tsk-10', projectId: 'prj-lgpd-vault', title: 'Executar rotina de anonimização em staging', assigneeId: 'm-helena', status: 'Em andamento', priority: 'Alta', dueDate: '2027-01-28' },
];

function loadSeedV7(): RawSeedV7 | null {
  const seedFile = path.resolve(process.cwd(), 'public', 'assets', 'aistudio', 'seed_9eb75637.json');
  if (!fs.existsSync(seedFile)) return null;
  return JSON.parse(fs.readFileSync(seedFile, 'utf-8')) as RawSeedV7;
}

export function seedPortfolioIfEmpty(): void {
  const raw = loadSeedV7();
  if (!raw) return;

  const projectCount = (db.prepare('SELECT COUNT(*) AS count FROM projects').get() as { count: number }).count;
  const weeklyCount = (db.prepare('SELECT COUNT(*) AS count FROM weekly_events').get() as { count: number }).count;

  const insertWeeklyEvent = db.prepare(`
    INSERT OR IGNORE INTO weekly_events (
      id, date, timestamp, category, title, description, member_id, project_id, group_id, impact
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  if (projectCount > 0) {
    // Existing DB upgraded from v6 -> v7: sync role_category from v7 seed and seed weekly_events without touching users/sessions!
    const updateMemberRole = db.prepare('UPDATE members SET role = ?, role_category = ? WHERE id = ?');
    db.exec('BEGIN');
    try {
      for (const m of raw.members) {
        updateMemberRole.run(m.role, m.roleCategory ?? 'Dev', m.id);
      }
      if (weeklyCount === 0 && raw.weeklyEvents) {
        for (const ev of raw.weeklyEvents) {
          insertWeeklyEvent.run(
            ev.id, ev.date, ev.timestamp, ev.category, ev.title, ev.description ?? '',
            ev.memberId ?? null, ev.projectId ?? null, ev.groupId ?? null, ev.impact ?? 'Neutro',
          );
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return;
  }

  const insertGroup = db.prepare(`
    INSERT OR IGNORE INTO groups (id, name, area, mission, lead_id, status, accent)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSystem = db.prepare(`
    INSERT OR IGNORE INTO systems (id, name, description, category, url, status, owner_group_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const memberCols = getColumnNames('members');
  const hasLegacyCols = memberCols.has('seniority') && memberCols.has('shift');
  const insertMember = hasLegacyCols
    ? db.prepare(`
        INSERT OR IGNORE INTO members (
          id, name, role, department, seniority, shift, role_category, initials, avatar_bg,
          company, unit, email, admission, tenure, matricula, github, jira,
          education, courses_json, skills_json, recognitions_json, highlight_profile, posts_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
    : db.prepare(`
        INSERT OR IGNORE INTO members (
          id, name, role, department, role_category, initials, avatar_bg,
          company, unit, email, admission, tenure, matricula, github, jira,
          education, courses_json, skills_json, recognitions_json, highlight_profile, posts_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
  const insertProject = db.prepare(`
    INSERT OR IGNORE INTO projects (
      id, title, description, logo, group_id, status, priority, progress,
      start_date, due_date, systems_json, tags_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertAllocation = db.prepare(`
    INSERT OR REPLACE INTO allocations (project_id, member_id, pct) VALUES (?, ?, ?)
  `);
  const insertTask = db.prepare(`
    INSERT OR IGNORE INTO tasks (id, project_id, title, assignee_id, status, priority, due_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const g of raw.groups) {
      insertGroup.run(g.id, g.name, g.area, g.mission, g.leadId, g.status, g.accent);
    }
    for (const s of raw.systems) {
      insertSystem.run(s.id, s.name, s.description, s.category, s.url, s.status, s.ownerGroupId);
    }
    for (const m of raw.members) {
      if (hasLegacyCols) {
        insertMember.run(
          m.id, m.name, m.role, m.department, '', '', m.roleCategory ?? 'Dev', m.initials, m.avatarBg,
          m.company ?? '', m.unit ?? '', m.email ?? '', m.admission ?? '', m.tenure ?? '',
          m.matricula ?? '', m.github ?? '', m.jira ?? '', m.education ?? '',
          JSON.stringify(m.courses ?? []), JSON.stringify(m.skills ?? []),
          JSON.stringify(m.recognitions ?? []), m.highlightProfile ? 1 : 0,
          JSON.stringify(m.posts ?? []),
        );
      } else {
        insertMember.run(
          m.id, m.name, m.role, m.department, m.roleCategory ?? 'Dev', m.initials, m.avatarBg,
          m.company ?? '', m.unit ?? '', m.email ?? '', m.admission ?? '', m.tenure ?? '',
          m.matricula ?? '', m.github ?? '', m.jira ?? '', m.education ?? '',
          JSON.stringify(m.courses ?? []), JSON.stringify(m.skills ?? []),
          JSON.stringify(m.recognitions ?? []), m.highlightProfile ? 1 : 0,
          JSON.stringify(m.posts ?? []),
        );
      }
    }
    for (const p of raw.projects) {
      insertProject.run(
        p.id, p.title, p.description, mapLogoPath(p.logo), p.groupId, p.status, p.priority,
        p.progress, p.startDate, p.dueDate, JSON.stringify(p.systems ?? []), JSON.stringify(p.tags ?? []),
      );
      for (const a of p.allocations ?? []) {
        insertAllocation.run(p.id, a.memberId, a.pct);
      }
    }
    for (const t of DEFAULT_TASKS) {
      insertTask.run(t.id, t.projectId, t.title, t.assigneeId, t.status, t.priority, t.dueDate);
    }
    for (const ev of raw.weeklyEvents ?? []) {
      insertWeeklyEvent.run(
        ev.id, ev.date, ev.timestamp, ev.category, ev.title, ev.description ?? '',
        ev.memberId ?? null, ev.projectId ?? null, ev.groupId ?? null, ev.impact ?? 'Neutro',
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export async function syncEnvAdminIfConfigured(): Promise<void> {
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!envPassword) return;
  const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'gestor@brisafolio.local').toLowerCase();
  const hash = await hashPassword(envPassword);
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(envEmail) as { id: string } | undefined;
  if (existing) {
    db.prepare('UPDATE users SET password_hash = ?, role = ? WHERE id = ?').run(hash, 'gestor', existing.id);
  } else {
    db.prepare('INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)').run(
      createId('usr'),
      'Gestor Principal',
      envEmail,
      hash,
      'gestor',
    );
  }
}

export function getUserCount(): number {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  return row.count;
}

export function findUserByEmail(email: string): DbUserWithPassword | null {
  const row = db
    .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as
    | { id: string; name: string; email: string; password_hash: string; role: UserRole; created_at: string }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function cleanupExpiredSessions(): void {
  db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
}

export function getAdminSummary() {
  return db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM sessions WHERE expires_at > datetime('now')) AS activeSessions,
      (SELECT COUNT(*) FROM groups) AS groups,
      (SELECT COUNT(*) FROM systems) AS systems,
      (SELECT COUNT(*) FROM members) AS members,
      (SELECT COUNT(*) FROM projects) AS projects,
      (SELECT COUNT(*) FROM allocations) AS allocations,
      (SELECT COUNT(*) FROM tasks) AS tasks,
      (SELECT COUNT(*) FROM weekly_events) AS weeklyEvents
  `).get() as Record<string, number>;
}

export function getDbStats() {
  const counts = getAdminSummary();
  const schemaObjects = db.prepare(`
    SELECT type, name FROM sqlite_master
    WHERE type IN ('table', 'view', 'trigger') AND name NOT LIKE 'sqlite_%'
    ORDER BY type, name
  `).all() as Array<{ type: string; name: string }>;

  return {
    engine: 'SQLite (node:sqlite)',
    file: path.basename(dbPath),
    journalMode: 'WAL',
    foreignKeys: true,
    counts,
    schemaObjects,
  };
}

function safeJsonArray<T = string>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function getPortfolioSnapshot() {
  const groups = db.prepare(`
    SELECT id, name, area, mission, lead_id AS leadId, status, accent
    FROM groups
    ORDER BY name
  `).all() as Array<Record<string, unknown>>;

  const systems = db.prepare(`
    SELECT id, name, description, category, url, status, owner_group_id AS ownerGroupId
    FROM systems
    ORDER BY name
  `).all() as Array<Record<string, unknown>>;

  const memberRows = db.prepare(`
    SELECT * FROM members ORDER BY name
  `).all() as Array<Record<string, unknown>>;

  const members = memberRows.map((m) => ({
    id: String(m.id),
    name: String(m.name),
    role: String(m.role),
    department: String(m.department),
    roleCategory: String(m.role_category ?? 'Dev'),
    initials: String(m.initials),
    avatarBg: String(m.avatar_bg),
    company: String(m.company ?? ''),
    unit: String(m.unit ?? ''),
    email: String(m.email ?? ''),
    admission: String(m.admission ?? ''),
    tenure: String(m.tenure ?? ''),
    matricula: String(m.matricula ?? ''),
    github: String(m.github ?? ''),
    jira: String(m.jira ?? ''),
    education: String(m.education ?? ''),
    courses: safeJsonArray<string>(m.courses_json as string),
    skills: safeJsonArray<string>(m.skills_json as string),
    recognitions: safeJsonArray<string>(m.recognitions_json as string),
    highlightProfile: Boolean(m.highlight_profile),
    posts: safeJsonArray<{ id: string; date: string; text: string }>(m.posts_json as string),
  }));

  const allocRows = db.prepare(`
    SELECT project_id AS projectId, member_id AS memberId, pct FROM allocations
  `).all() as Array<{ projectId: string; memberId: string; pct: number }>;

  const allocByProject = new Map<string, Array<{ memberId: string; pct: number }>>();
  for (const a of allocRows) {
    const list = allocByProject.get(a.projectId) ?? [];
    list.push({ memberId: a.memberId, pct: Number(a.pct) });
    allocByProject.set(a.projectId, list);
  }

  const projectRows = db.prepare(`
    SELECT * FROM projects ORDER BY title
  `).all() as Array<Record<string, unknown>>;

  const projects = projectRows.map((p) => ({
    id: String(p.id),
    title: String(p.title),
    description: String(p.description),
    logo: String(p.logo),
    groupId: String(p.group_id),
    status: String(p.status),
    priority: String(p.priority),
    progress: Number(p.progress),
    startDate: String(p.start_date ?? ''),
    dueDate: String(p.due_date ?? ''),
    systems: safeJsonArray<string>(p.systems_json as string),
    tags: safeJsonArray<string>(p.tags_json as string),
    allocations: allocByProject.get(String(p.id)) ?? [],
  }));

  const tasks = db.prepare(`
    SELECT id, project_id AS projectId, title, assignee_id AS assigneeId, status, priority, due_date AS dueDate, created_at AS createdAt
    FROM tasks
    ORDER BY
      CASE status WHEN 'Em andamento' THEN 1 WHEN 'Pendente' THEN 2 ELSE 3 END,
      due_date ASC,
      created_at DESC
  `).all() as Array<Record<string, unknown>>;

  const weeklyEvents = db.prepare(`
    SELECT
      id, date, timestamp, category, title, description,
      member_id AS memberId, project_id AS projectId, group_id AS groupId, impact
    FROM weekly_events
    ORDER BY date DESC, timestamp DESC
  `).all() as Array<Record<string, unknown>>;

  const memberCapacity = db.prepare(`
    SELECT
      member_id AS memberId,
      name,
      role,
      department,
      role_category AS roleCategory,
      total_pct AS totalPct,
      available_pct AS availablePct,
      project_count AS projectCount
    FROM vw_member_capacity
    ORDER BY total_pct DESC, name ASC
  `).all() as Array<Record<string, unknown>>;

  const projectCapacity = db.prepare(`
    SELECT
      project_id AS projectId,
      title,
      group_id AS groupId,
      status,
      progress,
      total_pct AS totalPct,
      fte,
      member_count AS memberCount
    FROM vw_project_capacity
    ORDER BY total_pct DESC, title ASC
  `).all() as Array<Record<string, unknown>>;

  return {
    groups,
    systems,
    members,
    projects,
    tasks,
    weeklyEvents,
    memberCapacity,
    projectCapacity,
    updatedAt: new Date().toISOString(),
  };
}

initSchema();
seedPortfolioIfEmpty();
cleanupExpiredSessions();
