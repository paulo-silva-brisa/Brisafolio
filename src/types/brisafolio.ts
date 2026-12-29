export type Department =
  | 'Desenvolvimento'
  | 'Design'
  | 'Produto & Gestão'
  | 'Dados & Analytics'
  | 'Infraestrutura';

export type ProjectStatus = 'Planejado' | 'Em andamento' | 'Em revisão' | 'Concluído';

export type RoleCategory =
  | 'PO'
  | 'Dev'
  | 'QA'
  | 'DB'
  | 'Tech Lead'
  | 'Gestor'
  | 'Governança';

export type GroupStatus = 'Ativa' | 'Pausada' | 'Encerrada';

export type ProjectPriority = 'Alta' | 'Média' | 'Baixa';

export type WeeklyEventCategory =
  | 'Alocação'
  | 'Projeto'
  | 'Squad'
  | 'Pessoa'
  | 'Sistema'
  | 'Task'
  | 'Risco';

export type WeeklyEventImpact = 'Positivo' | 'Neutro' | 'Atenção';

export interface WeeklySummaryEvent {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // ISO timestamp
  category: WeeklyEventCategory;
  title: string;
  description: string;
  memberId?: string;
  projectId?: string;
  groupId?: string;
  impact: WeeklyEventImpact;
  manual?: boolean;
}

export interface MemberPost {
  id: string;
  date: string;
  text: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  department: Department;
  roleCategory?: RoleCategory;
  initials: string;
  avatarBg: string; // Tailwind bg class from orange/navy/blue palette
  photoUrl?: string; // Resized base64 data URL or safe https:// image URL
  bio?: string; // Short personal bio shown on the member profile
  company: string;
  unit: string;
  email: string;
  admission: string; // DD/MM/YYYY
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

export interface ResponsibleGroup {
  id: string;
  name: string;
  area: string;
  mission: string;
  leadId: string;
  status?: GroupStatus;
  accent: 'orange' | 'navy' | 'blue';
}

export type TaskStatus = 'A fazer' | 'Em andamento' | 'Concluída';

export interface ProjectTask {
  id: string;
  title: string;
  assigneeId?: string;
  status: TaskStatus;
  priority: 'Alta' | 'Média' | 'Baixa';
  dueDate?: string;
}

export interface ProjectAllocation {
  memberId: string;
  pct: number; // 5..100
  startDate?: string; // YYYY-MM-DD (início da alocação)
  endDate?: string; // YYYY-MM-DD (fim da alocação)
}

export interface Project {
  id: string;
  title: string;
  description: string;
  logo?: string; // Image URL (/src/assets/images/..., data URL) or preset key ('svg:zap', etc.)
  groupId: string; // Grupo responsável pelo projeto
  status: ProjectStatus;
  priority?: ProjectPriority;
  progress: number; // 0..100
  startDate: string; // YYYY-MM-DD (Início do período de entrega)
  dueDate: string; // YYYY-MM-DD (Fim do período de entrega)
  systems?: string[]; // Sistemas atendidos pelo projeto
  tags: string[];
  allocations: ProjectAllocation[];
  tasks?: ProjectTask[]; // Tarefas operacionais do projeto
}

export type SystemCategory =
  | 'Aplicativo'
  | 'Portal Web'
  | 'Plataforma & API'
  | 'Dados & BI'
  | 'Corporativo'
  | 'Operações';

export type SystemStatus = 'Ativo' | 'Em evolução' | 'Homologação';

export interface IntegratedSystem {
  id: string;
  name: string;
  description: string;
  category: SystemCategory;
  url: string;
  status: SystemStatus;
  ownerGroupId?: string;
}

export interface BrisafolioState {
  version: number;
  environmentLabel: string;
  members: Member[];
  groups: ResponsibleGroup[];
  systems: IntegratedSystem[];
  projects: Project[];
  weeklyEvents: WeeklySummaryEvent[];
  updatedAt: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'hub'
  | 'weekly-summary'
  | 'analytics'
  | 'allocation'
  | 'projects'
  | 'groups'
  | 'systems'
  | 'members'
  | 'profile'
  | 'group-detail';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
