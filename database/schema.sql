-- =============================================================================
-- brisafólio — Estrutura Relacional do Banco de Dados (PostgreSQL 15+)
-- Regra de negócio central: nenhum integrante pode ultrapassar 100% de alocação.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Tipos enumerados (Enums)
-- -----------------------------------------------------------------------------
CREATE TYPE department_enum AS ENUM (
  'Desenvolvimento',
  'Design',
  'Produto & Gestão',
  'Dados & Analytics',
  'Infraestrutura'
);

CREATE TYPE project_status_enum AS ENUM (
  'Planejado',
  'Em andamento',
  'Em revisão',
  'Concluído'
);

CREATE TYPE system_status_enum AS ENUM (
  'Ativo',
  'Em evolução',
  'Homologação'
);

CREATE TYPE weekly_event_category_enum AS ENUM (
  'Alocação',
  'Projeto',
  'Squad',
  'Pessoa',
  'Sistema',
  'Task',
  'Risco'
);

CREATE TYPE weekly_event_impact_enum AS ENUM (
  'Positivo',
  'Neutro',
  'Atenção'
);

CREATE TYPE task_status_enum AS ENUM (
  'A fazer',
  'Em andamento',
  'Concluída'
);

CREATE TYPE task_priority_enum AS ENUM ('Alta', 'Média', 'Baixa');

CREATE TYPE role_category_enum AS ENUM ('PO', 'Dev', 'QA', 'DB', 'Tech Lead', 'Gestor', 'Governança');

CREATE TYPE group_status_enum AS ENUM ('Ativa', 'Pausada', 'Encerrada');

-- -----------------------------------------------------------------------------
-- 2. Integrantes (Papéis & Perfis — Dados 100% Fictícios / LGPD)
-- -----------------------------------------------------------------------------
CREATE TABLE members (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(140) NOT NULL,
  role              VARCHAR(120) NOT NULL,
  department        department_enum NOT NULL,
  role_category     role_category_enum NOT NULL DEFAULT 'Dev',
  initials          CHAR(2) NOT NULL,
  avatar_bg         VARCHAR(64) NOT NULL DEFAULT 'bg-[#1D549B]',
  photo_url         TEXT,
  bio               TEXT,
  company           VARCHAR(120) NOT NULL,
  unit              VARCHAR(120) NOT NULL,
  email             VARCHAR(180) NOT NULL UNIQUE,
  matricula         VARCHAR(40) NOT NULL UNIQUE,
  admission_date    DATE NOT NULL,
  github_url        TEXT,
  jira_url          TEXT,
  education         TEXT,
  skills            TEXT[] NOT NULL DEFAULT '{}',
  is_manager        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. Grupos Responsáveis (Squads / Frentes de Entrega)
-- -----------------------------------------------------------------------------
CREATE TABLE responsible_groups (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(120) NOT NULL UNIQUE,
  area              VARCHAR(120) NOT NULL,
  mission           TEXT NOT NULL,
  lead_id           UUID REFERENCES members(id) ON DELETE SET NULL,
  status            group_status_enum NOT NULL DEFAULT 'Ativa',
  accent            VARCHAR(16) NOT NULL CHECK (accent IN ('orange', 'navy', 'blue')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. Sistemas Integrados
-- -----------------------------------------------------------------------------
CREATE TABLE integrated_systems (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(140) NOT NULL UNIQUE,
  description       TEXT NOT NULL,
  category          VARCHAR(60) NOT NULL,
  url               TEXT,
  status            system_status_enum NOT NULL DEFAULT 'Homologação',
  owner_group_id    UUID REFERENCES responsible_groups(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. Projetos
-- -----------------------------------------------------------------------------
CREATE TABLE projects (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title             VARCHAR(160) NOT NULL,
  description       TEXT NOT NULL,
  logo_url          TEXT,
  group_id          UUID NOT NULL REFERENCES responsible_groups(id) ON DELETE RESTRICT,
  status            project_status_enum NOT NULL DEFAULT 'Planejado',
  priority          task_priority_enum NOT NULL DEFAULT 'Média',
  progress          SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  start_date        DATE NOT NULL,
  due_date          DATE NOT NULL,
  tags              TEXT[] NOT NULL DEFAULT '{}',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_project_dates CHECK (due_date >= start_date)
);

-- Associação N:N entre Projetos e Sistemas Integrados
CREATE TABLE project_systems (
  project_id        UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  system_id         UUID NOT NULL REFERENCES integrated_systems(id) ON DELETE CASCADE,
  PRIMARY KEY (project_id, system_id)
);

-- -----------------------------------------------------------------------------
-- 6. Alocações (Planilha Pessoa x Projeto — Teto máximo de 100%)
-- -----------------------------------------------------------------------------
CREATE TABLE project_allocations (
  project_id        UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  member_id         UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  pct               SMALLINT NOT NULL CHECK (pct BETWEEN 5 AND 100),
  assigned_role     VARCHAR(120),
  start_date        DATE,
  end_date          DATE,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, member_id),
  CONSTRAINT chk_allocation_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

-- Trigger que garante integridade da regra máxima de 100% por integrante
CREATE OR REPLACE FUNCTION enforce_max_member_allocation()
RETURNS TRIGGER AS $$
DECLARE
  v_total INTEGER;
BEGIN
  SELECT COALESCE(SUM(pct), 0)
    INTO v_total
    FROM project_allocations
   WHERE member_id = NEW.member_id
     AND NOT (project_id = NEW.project_id AND TG_OP = 'UPDATE');

  IF (v_total + NEW.pct) > 100 THEN
    RAISE EXCEPTION 'Alocação bloqueada: o integrante % atingiria %%% (limite: 100%%).',
      NEW.member_id, v_total + NEW.pct;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_enforce_max_allocation
BEFORE INSERT OR UPDATE ON project_allocations
FOR EACH ROW
EXECUTE FUNCTION enforce_max_member_allocation();

-- -----------------------------------------------------------------------------
-- 7. Tasks por Projeto
-- -----------------------------------------------------------------------------
CREATE TABLE project_tasks (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title             VARCHAR(200) NOT NULL,
  assignee_id       UUID REFERENCES members(id) ON DELETE SET NULL,
  status            task_status_enum NOT NULL DEFAULT 'A fazer',
  priority          task_priority_enum NOT NULL DEFAULT 'Média',
  due_date          DATE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 8. Eventos do Resumo Semanal do Gestor
-- -----------------------------------------------------------------------------
CREATE TABLE weekly_events (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_date        DATE NOT NULL,
  category          weekly_event_category_enum NOT NULL,
  impact            weekly_event_impact_enum NOT NULL DEFAULT 'Neutro',
  title             VARCHAR(200) NOT NULL,
  description       TEXT NOT NULL,
  is_manual         BOOLEAN NOT NULL DEFAULT FALSE,
  group_id          UUID REFERENCES responsible_groups(id) ON DELETE SET NULL,
  project_id        UUID REFERENCES projects(id) ON DELETE SET NULL,
  member_id         UUID REFERENCES members(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 9. Views Analíticas (Dashboard e Capacidade Total)
-- -----------------------------------------------------------------------------
CREATE VIEW vw_member_capacity AS
SELECT
  m.id,
  m.name,
  m.role,
  m.department,
  m.role_category,
  COALESCE(SUM(pa.pct), 0) AS allocated_pct,
  GREATEST(0, 100 - COALESCE(SUM(pa.pct), 0)) AS free_pct,
  COUNT(pa.project_id) AS project_count
FROM members m
LEFT JOIN project_allocations pa ON pa.member_id = m.id
GROUP BY m.id;

CREATE VIEW vw_project_capacity AS
SELECT
  p.id,
  p.title,
  p.status,
  p.progress,
  g.name AS group_name,
  COALESCE(SUM(pa.pct), 0) AS total_pct,
  ROUND(COALESCE(SUM(pa.pct), 0) / 100.0, 2) AS total_fte,
  COUNT(DISTINCT pa.member_id) AS member_count,
  COUNT(DISTINCT pt.id) AS total_tasks,
  COUNT(DISTINCT pt.id) FILTER (WHERE pt.status = 'Concluída') AS done_tasks
FROM projects p
JOIN responsible_groups g ON g.id = p.group_id
LEFT JOIN project_allocations pa ON pa.project_id = p.id
LEFT JOIN project_tasks pt ON pt.project_id = p.id
GROUP BY p.id, g.name;

-- -----------------------------------------------------------------------------
-- 10. Índices recomendados
-- -----------------------------------------------------------------------------
CREATE INDEX idx_projects_group_status ON projects (group_id, status);
CREATE INDEX idx_allocations_member ON project_allocations (member_id);
CREATE INDEX idx_tasks_project_status ON project_tasks (project_id, status);
CREATE INDEX idx_weekly_events_date ON weekly_events (event_date DESC, category);
