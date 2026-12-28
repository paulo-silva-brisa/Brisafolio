export type UserRole = 'gestor' | 'consulta';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthStatus {
  needsSetup: boolean;
  envAdminConfigured: boolean;
  userCount: number;
}

export interface Group {
  id: string;
  name: string;
  area: string;
  mission: string;
  leadId: string;
  status: 'Ativa' | 'Pausada';
  accent: 'orange' | 'blue' | 'navy';
}

export interface SystemItem {
  id: string;
  name: string;
  description: string;
  category: string;
  url: string;
  status: 'Ativo' | 'Homologação' | 'Em evolução' | 'Inativo';
  ownerGroupId: string;
}

export interface MemberPost {
  id: string;
  date: string;
  text: string;
}

export type RoleCategory = 'PO' | 'Dev' | 'QA' | 'DB' | 'Tech Lead' | 'Gestor' | 'Governança';

export interface Member {
  id: string;
  name: string;
  role: string;
  department: string;
  roleCategory: RoleCategory;
  initials: string;
  avatarBg: string;
  company: string;
  unit: string;
  email: string;
  admission: string;
  tenure: string;
  matricula: string;
  github: string;
  jira: string;
  education: string;
  courses: string[];
  skills: string[];
  recognitions: string[];
  highlightProfile: boolean;
  posts: MemberPost[];
}

export interface Allocation {
  memberId: string;
  pct: number;
}

export type ProjectStatus = 'Planejado' | 'Em andamento' | 'Em revisão' | 'Concluído' | 'Pausado';
export type PriorityLevel = 'Baixa' | 'Média' | 'Alta';
export type TaskStatus = 'Pendente' | 'Em andamento' | 'Concluída';

export interface Project {
  id: string;
  title: string;
  description: string;
  logo: string;
  groupId: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  startDate: string;
  dueDate: string;
  systems: string[];
  tags: string[];
  allocations: Allocation[];
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  assigneeId: string | null;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string;
  createdAt: string;
}

export type WeeklyEventCategory = 'Alocação' | 'Risco' | 'Projeto' | 'Sistema' | 'Pessoa' | 'Task' | 'Squad';
export type WeeklyEventImpact = 'Positivo' | 'Atenção' | 'Neutro';

export interface WeeklyEvent {
  id: string;
  date: string;
  timestamp: string;
  category: WeeklyEventCategory;
  title: string;
  description: string;
  memberId?: string | null;
  projectId?: string | null;
  groupId?: string | null;
  impact: WeeklyEventImpact;
}

export interface MemberCapacityRow {
  memberId: string;
  name: string;
  role: string;
  department: string;
  roleCategory: string;
  totalPct: number;
  availablePct: number;
  projectCount: number;
}

export interface ProjectCapacityRow {
  projectId: string;
  title: string;
  groupId: string;
  status: string;
  progress: number;
  totalPct: number;
  fte: number;
  memberCount: number;
}

export interface DbStats {
  engine: string;
  file: string;
  journalMode: string;
  foreignKeys: boolean;
  counts: Record<string, number>;
  schemaObjects: Array<{ type: string; name: string }>;
}

export interface PortfolioSnapshot {
  groups: Group[];
  systems: SystemItem[];
  members: Member[];
  projects: Project[];
  tasks: TaskItem[];
  weeklyEvents: WeeklyEvent[];
  memberCapacity: MemberCapacityRow[];
  projectCapacity: ProjectCapacityRow[];
  dbStats: DbStats;
  updatedAt: string;
}

export type AppRoute =
  | 'overview'
  | 'manager'
  | 'projects'
  | 'groups'
  | 'systems'
  | 'members'
  | 'weekly'
  | 'dashboard'
  | 'auth-admin';
