import type {
  AuthStatus,
  AuthUser,
  Group,
  PortfolioSnapshot,
  PriorityLevel,
  ProjectStatus,
  SystemItem,
  TaskStatus,
  UserRole,
} from './types';

// Keep the Bearer session token strictly in memory (never in localStorage/sessionStorage).
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let message = 'Erro ao comunicar com o servidor.';
    if (contentType.includes('application/json')) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (data?.error) message = data.error;
    }
    throw new ApiError(res.status, message);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

export const api = {
  // Auth
  authStatus: () => request<AuthStatus>('/api/auth/status'),
  setup: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponse>('/api/auth/setup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Portfolio
  getPortfolio: () => request<PortfolioSnapshot>('/api/portfolio'),

  // Allocations
  upsertAllocation: (payload: { projectId: string; memberId: string; pct: number }) =>
    request<PortfolioSnapshot>('/api/allocations', { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAllocation: (projectId: string, memberId: string) =>
    request<PortfolioSnapshot>(`/api/allocations/${encodeURIComponent(projectId)}/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
    }),
  transferAllocation: (payload: { memberId: string; fromProjectId: string; toProjectId: string; pct: number }) =>
    request<PortfolioSnapshot>('/api/allocations/transfer', { method: 'POST', body: JSON.stringify(payload) }),

  // Projects
  createProject: (payload: {
    title: string;
    description: string;
    logo?: string;
    groupId: string;
    status: ProjectStatus;
    priority: PriorityLevel;
    progress: number;
    startDate: string;
    dueDate: string;
    systems: string[];
    tags: string[];
  }) => request<PortfolioSnapshot>('/api/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id: string, payload: Record<string, unknown>) =>
    request<PortfolioSnapshot>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteProject: (id: string) =>
    request<PortfolioSnapshot>(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Tasks
  createTask: (payload: {
    projectId: string;
    title: string;
    assigneeId?: string;
    status?: TaskStatus;
    priority?: PriorityLevel;
    dueDate?: string;
  }) => request<PortfolioSnapshot>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id: string, payload: Record<string, unknown>) =>
    request<PortfolioSnapshot>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTask: (id: string) =>
    request<PortfolioSnapshot>(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Systems
  createSystem: (payload: Omit<SystemItem, 'id'>) =>
    request<PortfolioSnapshot>('/api/systems', { method: 'POST', body: JSON.stringify(payload) }),
  updateSystem: (id: string, payload: Partial<SystemItem>) =>
    request<PortfolioSnapshot>(`/api/systems/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteSystem: (id: string) =>
    request<PortfolioSnapshot>(`/api/systems/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Groups
  createGroup: (payload: Omit<Group, 'id'>) =>
    request<PortfolioSnapshot>('/api/groups', { method: 'POST', body: JSON.stringify(payload) }),
  updateGroup: (id: string, payload: Partial<Group>) =>
    request<PortfolioSnapshot>(`/api/groups/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteGroup: (id: string) =>
    request<PortfolioSnapshot>(`/api/groups/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Weekly Events (Resumo Semanal do Gestor)
  createWeeklyEvent: (payload: {
    date: string;
    category: string;
    title: string;
    description: string;
    memberId?: string | null;
    projectId?: string | null;
    groupId?: string | null;
    impact: string;
  }) => request<PortfolioSnapshot>('/api/weekly-events', { method: 'POST', body: JSON.stringify(payload) }),
  updateWeeklyEvent: (id: string, payload: Record<string, unknown>) =>
    request<PortfolioSnapshot>(`/api/weekly-events/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteWeeklyEvent: (id: string) =>
    request<PortfolioSnapshot>(`/api/weekly-events/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Members
  createMember: (payload: {
    name: string;
    role: string;
    department: string;
    roleCategory: string;
    email?: string;
    unit?: string;
  }) => request<PortfolioSnapshot>('/api/members', { method: 'POST', body: JSON.stringify(payload) }),
  addMemberPost: (id: string, text: string) =>
    request<PortfolioSnapshot>(`/api/members/${encodeURIComponent(id)}/posts`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  // Users (Gestor only)
  listUsers: () => request<{ users: AuthUser[] }>('/api/users'),
  createUser: (payload: { name: string; email: string; password: string; role: UserRole }) =>
    request<{ users: AuthUser[] }>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUserRole: (id: string, role: UserRole) =>
    request<{ users: AuthUser[] }>(`/api/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  deleteUser: (id: string) =>
    request<{ users: AuthUser[] }>(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getTableRows: (tableName: string, limit = 100) =>
    request<{
      table: string;
      label: string;
      total: number;
      returned: number;
      columns: string[];
      rows: Array<Record<string, unknown>>;
    }>(`/api/db/tables/${encodeURIComponent(tableName)}?limit=${limit}`),

  // Exports (authenticated fetch -> Blob download)
  downloadCsv: async () => {
    const headers = new Headers();
    if (memoryToken) headers.set('Authorization', `Bearer ${memoryToken}`);
    const res = await fetch('/api/export/csv', { headers });
    if (!res.ok) throw new ApiError(res.status, 'Não foi possível exportar o CSV.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'brisafolio-alocacoes.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  downloadJson: async () => {
    const headers = new Headers();
    if (memoryToken) headers.set('Authorization', `Bearer ${memoryToken}`);
    const res = await fetch('/api/export/json', { headers });
    if (!res.ok) throw new ApiError(res.status, 'Não foi possível exportar o backup JSON.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'brisafolio-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
