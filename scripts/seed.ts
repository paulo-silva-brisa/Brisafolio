/**
 * Seed reproduzível em 1 comando para o Hackathon (MVP 07)
 * Execução: npm run seed
 *
 * Gera:
 *  - database/seed.sql   (INSERTs SQL compatíveis com database/schema.sql)
 *  - database/seed.json  (Backup pronto para importar no brisafólio)
 *
 * LGPD: 100% dos dados são fictícios (nenhum nome, e-mail, CPF ou foto real).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createHomologState } from '../src/data/brisafolioData';

function stableUuid(seedKey: string): string {
  const hash = createHash('sha256').update(`brisafolio:${seedKey}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `a${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

function sqlStr(value: string | undefined | null): string {
  if (value === undefined || value === null || value === '') return 'NULL';
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sqlTextArray(values: string[]): string {
  if (!values.length) return `'{}'::text[]`;
  const escaped = values.map((v) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  return `'{${escaped.join(',')}}'::text[]`;
}

function brDateToIso(br: string): string {
  const [d, m, y] = br.split('/');
  if (!d || !m || !y) return '2024-01-01';
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

const state = createHomologState();

// Valida regra de negócio: teto máximo de 100% por integrante
const totals = new Map<string, number>();
for (const m of state.members) totals.set(m.id, 0);
for (const p of state.projects) {
  for (const al of p.allocations) {
    totals.set(al.memberId, (totals.get(al.memberId) ?? 0) + al.pct);
  }
}

const violations = Array.from(totals.entries()).filter(([, pct]) => pct > 100);
if (violations.length > 0) {
  console.error('Erro de validação no seed: integrante(s) acima de 100%:', violations);
  process.exit(1);
}

const unassigned = Array.from(totals.values()).filter((pct) => pct === 0).length;

// Gera SQL compatível com database/schema.sql
const lines: string[] = [
  '-- =============================================================================',
  '-- brisafólio — Seed SQL Fictício (LGPD-safe) gerado via `npm run seed`',
  `-- Conteúdo: ${state.groups.length} squads, ${state.members.length} pessoas, ${state.projects.length} projetos`,
  `-- Pessoas sem alocação (0%): ${unassigned}`,
  '-- =============================================================================',
  '',
  'BEGIN;',
  '',
  '-- 1. Integrantes',
];

for (const m of state.members) {
  lines.push(
    `INSERT INTO members (id, name, role, department, seniority, shift, initials, avatar_bg, company, unit, email, matricula, admission_date, github_url, jira_url, education, skills)` +
      ` VALUES (${sqlStr(stableUuid(m.id))}, ${sqlStr(m.name)}, ${sqlStr(m.role)}, ${sqlStr(m.department)}, ${sqlStr(m.seniority ?? 'Pleno')}, ${sqlStr(m.shift)}, ${sqlStr(m.initials)}, ${sqlStr(m.avatarBg)}, ${sqlStr(m.company)}, ${sqlStr(m.unit)}, ${sqlStr(m.email)}, ${sqlStr(m.matricula)}, ${sqlStr(brDateToIso(m.admission))}, ${sqlStr(m.github)}, ${sqlStr(m.jira)}, ${sqlStr(m.education)}, ${sqlTextArray(m.skills)})` +
      ' ON CONFLICT (email) DO NOTHING;'
  );
}

lines.push('', '-- 2. Squads / Grupos Responsáveis');
for (const g of state.groups) {
  lines.push(
    `INSERT INTO responsible_groups (id, name, area, mission, lead_id, status, accent)` +
      ` VALUES (${sqlStr(stableUuid(g.id))}, ${sqlStr(g.name)}, ${sqlStr(g.area)}, ${sqlStr(g.mission)}, ${sqlStr(stableUuid(g.leadId))}, ${sqlStr(g.status ?? 'Ativa')}, ${sqlStr(g.accent)})` +
      ' ON CONFLICT (name) DO NOTHING;'
  );
}

lines.push('', '-- 3. Sistemas Integrados');
for (const s of state.systems) {
  lines.push(
    `INSERT INTO integrated_systems (id, name, description, category, url, status, owner_group_id)` +
      ` VALUES (${sqlStr(stableUuid(s.id))}, ${sqlStr(s.name)}, ${sqlStr(s.description)}, ${sqlStr(s.category)}, ${sqlStr(s.url)}, ${sqlStr(s.status)}, ${s.ownerGroupId ? sqlStr(stableUuid(s.ownerGroupId)) : 'NULL'})` +
      ' ON CONFLICT (name) DO NOTHING;'
  );
}

lines.push('', '-- 4. Projetos');
for (const p of state.projects) {
  lines.push(
    `INSERT INTO projects (id, title, description, logo_url, group_id, status, priority, progress, start_date, due_date, tags)` +
      ` VALUES (${sqlStr(stableUuid(p.id))}, ${sqlStr(p.title)}, ${sqlStr(p.description)}, ${sqlStr(p.logo ?? null)}, ${sqlStr(stableUuid(p.groupId))}, ${sqlStr(p.status)}, ${sqlStr(p.priority ?? 'Média')}, ${p.progress}, ${sqlStr(p.startDate)}, ${sqlStr(p.dueDate)}, ${sqlTextArray(p.tags)})` +
      ' ON CONFLICT (id) DO NOTHING;'
  );
}

lines.push('', '-- 5. Alocações (respeitando teto máximo de 100%)');
for (const p of state.projects) {
  for (const al of p.allocations) {
    lines.push(
      `INSERT INTO project_allocations (project_id, member_id, pct)` +
        ` VALUES (${sqlStr(stableUuid(p.id))}, ${sqlStr(stableUuid(al.memberId))}, ${al.pct})` +
        ' ON CONFLICT (project_id, member_id) DO NOTHING;'
    );
  }
}

lines.push('', '-- 6. Férias Programadas');
for (const v of state.vacations) {
  lines.push(
    `INSERT INTO vacations (id, member_id, backup_member_id, start_date, end_date, status, notes)` +
      ` VALUES (${sqlStr(stableUuid(v.id))}, ${sqlStr(stableUuid(v.memberId))}, ${v.backupMemberId ? sqlStr(stableUuid(v.backupMemberId)) : 'NULL'}, ${sqlStr(v.startDate)}, ${sqlStr(v.endDate)}, ${sqlStr(v.status)}, ${sqlStr(v.notes ?? null)})` +
      ' ON CONFLICT (id) DO NOTHING;'
  );
}

lines.push('', 'COMMIT;', '');

const dbDir = join(process.cwd(), 'database');
mkdirSync(dbDir, { recursive: true });
writeFileSync(join(dbDir, 'seed.sql'), lines.join('\n'), 'utf8');
writeFileSync(join(dbDir, 'seed.json'), JSON.stringify(state, null, 2), 'utf8');

console.log('Seed gerado com sucesso (dados 100% fictícios / LGPD):');
console.log(`- Squads: ${state.groups.length} (mínimo hackathon: 6)`);
console.log(`- Pessoas: ${state.members.length} (mínimo hackathon: 40)`);
console.log(`- Projetos: ${state.projects.length} (mínimo hackathon: 15)`);
console.log(`- Sistemas: ${state.systems.length}`);
console.log(`- Pessoas sem alocação (0%): ${unassigned}`);
console.log('- Arquivos gerados: database/seed.sql e database/seed.json');
