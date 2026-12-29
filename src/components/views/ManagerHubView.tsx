import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FolderKanban,
  Lock,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Table2,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  BrisafolioState,
  Department,
  Project,
  ProjectStatus,
  ProjectTask,
  RoleCategory,
  SystemStatus,
  TaskStatus,
} from '../../types/brisafolio';
import { DEPARTMENTS, ROLE_CATEGORIES } from '../../data/brisafolioData';
import {
  getMemberTotalAllocation,
  getStatusStyle,
  MAX_ALLOCATION,
  normalizeSystemUrl,
} from '../../utils/brisafolio';
import { MemberAvatar } from '../MemberAvatar';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { usePreferences } from '../../context/PreferencesContext';

interface ManagerHubViewProps {
  state: BrisafolioState;
  onQuickTransfer: (memberId?: string, fromProjectId?: string) => void;
  onUpdateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  onUpdateSystemStatus: (systemId: string, status: SystemStatus) => void;
  onUpdateAllocationCell: (memberId: string, projectId: string, pct: number) => void;
  onAddTask: (projectId: string, task: Omit<ProjectTask, 'id'>) => void;
  onToggleTaskStatus: (projectId: string, taskId: string, nextStatus: TaskStatus) => void;
  onDeleteTask: (projectId: string, taskId: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
}

const PROJECT_STATUSES: ProjectStatus[] = ['Planejado', 'Em andamento', 'Em revisão', 'Concluído'];
const SYSTEM_STATUSES: SystemStatus[] = ['Ativo', 'Em evolução', 'Homologação'];
const TASK_STATUS_CYCLE: Record<TaskStatus, TaskStatus> = {
  'A fazer': 'Em andamento',
  'Em andamento': 'Concluída',
  Concluída: 'A fazer',
};

export const ManagerHubView: React.FC<ManagerHubViewProps> = ({
  state,
  onQuickTransfer,
  onUpdateProjectStatus,
  onUpdateSystemStatus,
  onUpdateAllocationCell,
  onAddTask,
  onToggleTaskStatus,
  onDeleteTask,
  onOpenMemberProfile,
}) => {
  const { managerMode, setManagerMode, tProjectStatus, tSystemStatus } = usePreferences();
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskProjectId, setTaskProjectId] = useState(state.projects[0]?.id ?? '');
  const [taskAssigneeId, setTaskAssigneeId] = useState(state.members[0]?.id ?? '');
  const [taskPriority, setTaskPriority] = useState<'Alta' | 'Média' | 'Baixa'>('Média');
  const [capacityFilter, setCapacityFilter] = useState<'all' | 'full' | 'high' | 'free'>('all');
  const [roleCategoryFilter, setRoleCategoryFilter] = useState<'all' | RoleCategory>('all');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [projectColFilter, setProjectColFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const overAllocated = useMemo(() => {
    return state.members
      .map((m) => ({
        member: m,
        total: getMemberTotalAllocation(state.projects, m.id),
      }))
      .filter((x) => x.total > MAX_ALLOCATION)
      .sort((a, b) => b.total - a.total);
  }, [state.members, state.projects]);

  const capacityCounts = useMemo(() => {
    let full = 0;
    let high = 0;
    let free = 0;
    state.members.forEach((m) => {
      const total = getMemberTotalAllocation(state.projects, m.id);
      if (total >= MAX_ALLOCATION) full += 1;
      else if (total >= 70) high += 1;
      else if (total === 0) free += 1;
    });
    return { full, high, free };
  }, [state.members, state.projects]);

  const normalizedSearch = search.toLowerCase().trim();

  const visibleProjects = useMemo(() => {
    return state.projects.filter((p) => {
      if (groupFilter !== 'all' && p.groupId !== groupFilter) return false;
      if (projectColFilter !== 'all' && p.id !== projectColFilter) return false;
      return true;
    });
  }, [state.projects, groupFilter, projectColFilter]);

  const hasSheetFilters =
    capacityFilter !== 'all' ||
    roleCategoryFilter !== 'all' ||
    deptFilter !== 'all' ||
    groupFilter !== 'all' ||
    projectColFilter !== 'all';

  const clearSheetFilters = () => {
    setCapacityFilter('all');
    setRoleCategoryFilter('all');
    setDeptFilter('all');
    setGroupFilter('all');
    setProjectColFilter('all');
  };

  const filteredMembers = useMemo(() => {
    return state.members.filter((m) => {
      const total = getMemberTotalAllocation(state.projects, m.id);
      if (capacityFilter === 'full' && total < MAX_ALLOCATION) return false;
      if (capacityFilter === 'high' && (total < 70 || total >= MAX_ALLOCATION)) return false;
      if (capacityFilter === 'free' && total !== 0) return false;
      if (roleCategoryFilter !== 'all' && (m.roleCategory ?? 'Dev') !== roleCategoryFilter) {
        return false;
      }
      if (deptFilter !== 'all' && m.department !== deptFilter) return false;
      if (groupFilter !== 'all') {
        const isLead = state.groups.some((g) => g.id === groupFilter && g.leadId === m.id);
        const inGroupProj = state.projects.some(
          (p) =>
            p.groupId === groupFilter &&
            p.allocations.some((a) => a.memberId === m.id && a.pct > 0)
        );
        if (!isLead && !inGroupProj) return false;
      }
      if (projectColFilter !== 'all') {
        const inProj = state.projects.some(
          (p) =>
            p.id === projectColFilter &&
            p.allocations.some((a) => a.memberId === m.id && a.pct > 0)
        );
        if (!inProj) return false;
      }
      if (!normalizedSearch) return true;
      const memberProjects = state.projects.filter((p) =>
        p.allocations.some((a) => a.memberId === m.id)
      );
      return (
        m.name.toLowerCase().includes(normalizedSearch) ||
        m.role.toLowerCase().includes(normalizedSearch) ||
        (m.roleCategory ?? 'Dev').toLowerCase().includes(normalizedSearch) ||
        m.department.toLowerCase().includes(normalizedSearch) ||
        (m.skills ?? []).some((sk) => sk.toLowerCase().includes(normalizedSearch)) ||
        memberProjects.some((p) => p.title.toLowerCase().includes(normalizedSearch))
      );
    });
  }, [
    state.members,
    state.projects,
    state.groups,
    capacityFilter,
    roleCategoryFilter,
    deptFilter,
    groupFilter,
    projectColFilter,
    normalizedSearch,
  ]);

  const allTasks = useMemo(() => {
    const list: { project: Project; task: ProjectTask }[] = [];
    state.projects.forEach((p) => {
      if (selectedProjectId !== 'all' && p.id !== selectedProjectId) return;
      (p.tasks ?? []).forEach((task) => {
        if (normalizedSearch) {
          const assignee = task.assigneeId
            ? state.members.find((m) => m.id === task.assigneeId)
            : undefined;
          const matched =
            task.title.toLowerCase().includes(normalizedSearch) ||
            task.status.toLowerCase().includes(normalizedSearch) ||
            task.priority.toLowerCase().includes(normalizedSearch) ||
            p.title.toLowerCase().includes(normalizedSearch) ||
            (assignee?.name.toLowerCase().includes(normalizedSearch) ?? false);
          if (!matched) return;
        }
        list.push({ project: p, task });
      });
    });
    return list;
  }, [state.projects, state.members, selectedProjectId, normalizedSearch]);

  const filteredProjects = useMemo(() => {
    if (!normalizedSearch) return state.projects;
    return state.projects.filter((p) => {
      const grp = state.groups.find((g) => g.id === p.groupId);
      return (
        p.title.toLowerCase().includes(normalizedSearch) ||
        p.status.toLowerCase().includes(normalizedSearch) ||
        (grp?.name.toLowerCase().includes(normalizedSearch) ?? false) ||
        (p.tags ?? []).some((tag) => tag.toLowerCase().includes(normalizedSearch)) ||
        (p.systems ?? []).some((sys) => sys.toLowerCase().includes(normalizedSearch))
      );
    });
  }, [state.projects, state.groups, normalizedSearch]);

  const filteredSystems = useMemo(() => {
    if (!normalizedSearch) return state.systems;
    return state.systems.filter((sys) => {
      const owner = sys.ownerGroupId
        ? state.groups.find((g) => g.id === sys.ownerGroupId)
        : undefined;
      return (
        sys.name.toLowerCase().includes(normalizedSearch) ||
        sys.category.toLowerCase().includes(normalizedSearch) ||
        sys.status.toLowerCase().includes(normalizedSearch) ||
        (sys.description ?? '').toLowerCase().includes(normalizedSearch) ||
        (owner?.name.toLowerCase().includes(normalizedSearch) ?? false)
      );
    });
  }, [state.systems, state.groups, normalizedSearch]);

  const doneTasks = allTasks.filter((x) => x.task.status === 'Concluída').length;
  const totalFte =
    state.projects.reduce((sum, p) => sum + p.allocations.reduce((s, a) => s + a.pct, 0), 0) / 100;

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerMode) return;
    const clean = taskTitle.trim();
    if (!clean || !taskProjectId) return;
    onAddTask(taskProjectId, {
      title: clean,
      assigneeId: taskAssigneeId || undefined,
      status: 'A fazer',
      priority: taskPriority,
    });
    setTaskTitle('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Unified Command Hero */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Portfólio exclusivo do gestor · Tela única
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              Central do Gestor: planilha, tasks e status em um só lugar
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Movimente integrantes em 1 clique, edite a planilha de alocação (limite 100%),
              acompanhe papéis e capacidade total por projeto e atualize tasks e status sem sair
              desta tela.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setManagerMode(!managerMode)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-bold transition-all whitespace-nowrap ${
                managerMode
                  ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100 hover:bg-emerald-500/30'
                  : 'bg-white/10 border-white/25 text-white hover:bg-white/20'
              }`}
            >
              {managerMode ? (
                <>
                  <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                  Edição Gestor: Ativa
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  Somente Consulta
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!managerMode}
              onClick={() => onQuickTransfer()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold shadow-[0_10px_24px_-6px_rgba(255,90,0,0.45)] transition-all whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
              Mover integrante
            </button>
          </div>
        </div>
      </div>

      {/* Quick Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-4 border border-[#C9DCF3] shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">Capacidade alocada</p>
          <p className="font-display text-2xl font-bold text-[#0B1E3F] tabular-nums mt-0.5">
            {totalFte.toFixed(1).replace('.', ',')} FTE
          </p>
        </div>
        <div className="bg-white rounded-3xl p-4 border border-[#FFD9C2] shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">Projetos ativos</p>
          <p className="font-display text-2xl font-bold text-[#E64D00] tabular-nums mt-0.5">
            {state.projects.filter((p) => p.status !== 'Concluído').length}/{state.projects.length}
          </p>
        </div>
        <div className="bg-white rounded-3xl p-4 border border-[#C9DCF3] shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">Tasks concluídas</p>
          <p className="font-display text-2xl font-bold text-[#1D549B] tabular-nums mt-0.5">
            {doneTasks}/{allTasks.length}
          </p>
        </div>
        <div className="bg-white rounded-3xl p-4 border border-[#E2E8F2] shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">Sistemas monitorados</p>
          <p className="font-display text-2xl font-bold text-[#0B1E3F] tabular-nums mt-0.5">
            {state.systems.length}
          </p>
        </div>
      </div>

      {/* Unified Search Bar */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#FF5A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar na Central: integrante, cargo, habilidade, task, projeto ou sistema..."
            aria-label="Buscar na Central"
            className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpar busca na Central"
              className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-[#FF5A00] hover:bg-[#FFF3EB] absolute right-2.5 top-1/2 -translate-y-1/2 transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px] font-semibold text-slate-500 px-1">
          <span>
            {filteredMembers.length} {filteredMembers.length === 1 ? 'pessoa' : 'pessoas'}
          </span>
          <span className="text-slate-300">·</span>
          <span>
            {allTasks.length} {allTasks.length === 1 ? 'task' : 'tasks'}
          </span>
          <span className="text-slate-300">·</span>
          <span>
            {filteredProjects.length} {filteredProjects.length === 1 ? 'projeto' : 'projetos'}
          </span>
          <span className="text-slate-300">·</span>
          <span>
            {filteredSystems.length} {filteredSystems.length === 1 ? 'sistema' : 'sistemas'}
          </span>
        </div>
      </div>

      {/* Alerta explícito se algum integrante estiver acima de 100% */}
      {overAllocated.length > 0 && (
        <div
          role="alert"
          className="rounded-3xl bg-rose-50 border border-rose-300 p-4 sm:p-5 flex items-start gap-3 text-rose-800 shadow-sm"
        >
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-sm text-rose-800">
              Atenção: {overAllocated.length}{' '}
              {overAllocated.length === 1 ? 'integrante excede' : 'integrantes excedem'} o limite
              de 100%
            </p>
            <p className="text-rose-700 leading-relaxed">
              {overAllocated
                .map(
                  (item) =>
                    `${item.member.name} (${item.total}% · +${item.total - MAX_ALLOCATION}%)`
                )
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* 1. Planilha Rápida (Pessoa × Projeto) + Papéis + Capacidade Total do Projeto */}
      <section className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#EEF2F8] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B1E3F] flex items-center gap-2">
                <Table2 className="w-4 h-4 text-[#1D549B]" aria-hidden="true" />
                Planilha de alocação
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Dedicação por projeto (limite 100%). Role para baixo ou para o lado mantendo nome,
                projetos e total fixos.
              </p>
            </div>
            {!managerMode && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold shrink-0">
                <Lock className="w-3.5 h-3.5" /> Modo consulta
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Gargalos de gente:</span>
            {(
              [
                { key: 'all', label: `Todos (${state.members.length})` },
                { key: 'full', label: `No limite 100% (${capacityCounts.full})` },
                { key: 'high', label: `Atenção 70–99% (${capacityCounts.high})` },
                { key: 'free', label: `Sem alocação (${capacityCounts.free})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setCapacityFilter(opt.key)}
                className={`px-3 py-1 rounded-full font-bold transition-colors ${
                  capacityFilter === opt.key
                    ? opt.key === 'full'
                      ? 'bg-rose-600 text-white'
                      : opt.key === 'high'
                        ? 'bg-[#FF5A00] text-white'
                        : 'bg-[#1D549B] text-white'
                    : 'bg-[#F6F8FC] text-[#0B1E3F] border border-[#E2E8F2] hover:border-[#1D549B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <select
              value={roleCategoryFilter}
              onChange={(e) => setRoleCategoryFilter(e.target.value as 'all' | RoleCategory)}
              aria-label="Filtrar planilha por cargo"
              className="px-3 py-2 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="all">Cargo: Todos</option>
              {ROLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'all' | Department)}
              aria-label="Filtrar planilha por área"
              className="px-3 py-2 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="all">Área: Todas</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter(e.target.value);
                setProjectColFilter('all');
              }}
              aria-label="Filtrar planilha por squad"
              className="px-3 py-2 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="all">Squad: Todas</option>
              {state.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            <select
              value={projectColFilter}
              onChange={(e) => setProjectColFilter(e.target.value)}
              aria-label="Filtrar planilha por projeto"
              className="px-3 py-2 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] max-w-[210px]"
            >
              <option value="all">Projeto: Todos</option>
              {state.projects
                .filter((p) => groupFilter === 'all' || p.groupId === groupFilter)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>

            {hasSheetFilters && (
              <button
                type="button"
                onClick={clearSheetFilters}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#FFF3EB] text-[#E64D00] hover:bg-[#FF5A00] hover:text-white text-[11px] font-bold transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Limpar filtros
              </button>
            )}

            <span className="ml-auto text-[11px] font-semibold text-slate-500">
              {filteredMembers.length} de {state.members.length} integrantes ·{' '}
              {visibleProjects.length} de {state.projects.length} projetos
            </span>
          </div>
        </div>

        <div className="max-h-[62vh] overflow-auto">
          <table className="w-full text-left border-separate border-spacing-0 min-w-[700px]">
            <thead>
              <tr className="bg-[#F6F8FC] text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 sticky top-0 left-0 z-30 bg-[#F6F8FC] border-b border-r border-[#E2E8F2] min-w-[205px]">
                  Integrante
                </th>
                {visibleProjects.map((p) => {
                  const pPct = p.allocations.reduce((s, a) => s + a.pct, 0);
                  const pFte = pPct / 100;
                  return (
                    <th
                      key={p.id}
                      title={`${p.title} · ${pPct}% (${pFte.toFixed(1).replace('.', ',')} FTE · ${p.allocations.length} ${p.allocations.length === 1 ? 'pessoa' : 'pessoas'})`}
                      className="px-2.5 py-2.5 text-center sticky top-0 z-20 bg-[#F6F8FC] border-b border-[#E2E8F2] min-w-[112px]"
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[11px] font-bold text-[#0B1E3F] normal-case truncate max-w-[104px]">
                          {p.title}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-[#E64D00]">
                          {pPct}%
                        </span>
                      </div>
                    </th>
                  );
                })}
                <th className="px-3 py-3 text-center sticky top-0 right-[86px] z-30 bg-[#F6F8FC] border-b border-l border-[#E2E8F2] min-w-[94px] w-[94px]">
                  Total
                </th>
                <th className="px-3 py-3 text-center sticky top-0 right-0 z-30 bg-[#F6F8FC] border-b border-[#E2E8F2] min-w-[86px] w-[86px]">
                  Ação
                </th>
              </tr>
            </thead>
            <tbody className="text-xs">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleProjects.length + 3}
                    className="px-4 py-10 text-center text-xs text-slate-400"
                  >
                    {normalizedSearch
                      ? `Nenhum integrante encontrado para "${search.trim()}" neste filtro.`
                      : 'Nenhum integrante encontrado para os filtros aplicados.'}
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => {
                  const total = getMemberTotalAllocation(state.projects, m.id);
                  const st = getStatusStyle(total);
                  return (
                    <tr key={m.id} className="group hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-4 py-2 sticky left-0 z-10 bg-white group-hover:bg-[#F8FAFC] border-b border-r border-[#EEF2F8]">
                        <button
                          type="button"
                          onClick={() => onOpenMemberProfile(m.id)}
                          className="flex items-center gap-2.5 text-left w-full min-w-0"
                        >
                          <MemberAvatar
                            member={m}
                            className="w-8 h-8 rounded-full text-[10px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-[#0B1E3F] group-hover:text-[#FF5A00] truncate leading-tight">
                              {m.name}
                            </p>
                            <span className="inline-block mt-0.5 text-[10px] font-bold text-[#1D549B]">
                              {m.roleCategory ?? 'Dev'}
                            </span>
                          </div>
                        </button>
                      </td>
                      {visibleProjects.map((p) => {
                        const val = p.allocations.find((a) => a.memberId === m.id)?.pct ?? 0;
                        return (
                          <td
                            key={p.id}
                            className="px-2 py-2 text-center border-b border-[#EEF2F8]"
                          >
                            <select
                              disabled={!managerMode}
                              value={val}
                              aria-label={`Alocação de ${m.name} em ${p.title}`}
                              onChange={(e) =>
                                onUpdateAllocationCell(m.id, p.id, Number(e.target.value))
                              }
                              className={`w-[72px] px-1.5 py-1.5 rounded-xl border text-center font-mono text-[11px] font-bold transition-colors disabled:opacity-60 ${
                                val > 0
                                  ? 'bg-[#FFF3EB] border-[#FFD9C2] text-[#E64D00]'
                                  : 'bg-[#F6F8FC] border-[#E2E8F2] text-slate-400'
                              }`}
                            >
                              {[0, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 100].map((pct) => (
                                <option key={pct} value={pct}>
                                  {pct === 0 ? '—' : `${pct}%`}
                                </option>
                              ))}
                              {![0, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 100].includes(val) && (
                                <option value={val}>{val}%</option>
                              )}
                            </select>
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center sticky right-[86px] z-10 bg-white group-hover:bg-[#F8FAFC] border-b border-l border-[#EEF2F8]">
                        <span
                          className={`inline-flex items-center justify-center min-w-[52px] px-2 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                            total >= MAX_ALLOCATION
                              ? 'bg-rose-50 text-rose-700'
                              : total >= 70
                                ? 'bg-[#FFF3EB] text-[#E64D00]'
                                : 'bg-[#EEF4FC] text-[#1D549B]'
                          }`}
                        >
                          {total}%
                        </span>
                        <p className={`text-[9px] font-bold mt-0.5 whitespace-nowrap ${st.textColor}`}>
                          {total > MAX_ALLOCATION
                            ? `+${total - MAX_ALLOCATION}%`
                            : total === MAX_ALLOCATION
                              ? 'Cheio'
                              : `${100 - total}% livre`}
                        </p>
                      </td>
                      <td className="px-2 py-2 text-center sticky right-0 z-10 bg-white group-hover:bg-[#F8FAFC] border-b border-[#EEF2F8]">
                        <button
                          type="button"
                          disabled={!managerMode}
                          onClick={() => onQuickTransfer(m.id)}
                          title={`Mover ${m.name} entre projetos`}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] text-[#1D549B] hover:text-white disabled:opacity-40 text-[11px] font-bold transition-colors"
                        >
                          <ArrowLeftRight className="w-3 h-3" /> Mover
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Tasks por Projeto + Status Rápido de Projetos & Sistemas lado a lado */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Tasks Panel */}
        <section className="xl:col-span-7 bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B1E3F] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
                Tasks dos projetos
              </h3>
              <p className="text-xs text-slate-500">
                Clique no ícone para avançar o status (A fazer → Em andamento → Concluída).
              </p>
            </div>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              aria-label="Filtrar tasks por projeto"
              className="px-3 py-2 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-bold text-[#0B1E3F]"
            >
              <option value="all">Todos os projetos</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {managerMode && (
            <form
              onSubmit={handleCreateTask}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2]"
            >
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Nova task (ex.: Validar webhook Pix)..."
                className="sm:col-span-5 px-3 py-2 rounded-xl bg-white border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F]"
              />
              <select
                value={taskProjectId}
                onChange={(e) => setTaskProjectId(e.target.value)}
                aria-label="Projeto da task"
                className="sm:col-span-3 px-2.5 py-2 rounded-xl bg-white border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F]"
              >
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <select
                value={taskAssigneeId}
                onChange={(e) => setTaskAssigneeId(e.target.value)}
                aria-label="Responsável da task"
                className="sm:col-span-2 px-2 py-2 rounded-xl bg-white border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F]"
              >
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name.split(' ')[0]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
              <div className="sm:col-span-12 flex items-center gap-2 pt-0.5 text-[11px]">
                <span className="text-slate-500 font-semibold">Prioridade:</span>
                {(['Alta', 'Média', 'Baixa'] as const).map((pr) => (
                  <button
                    key={pr}
                    type="button"
                    onClick={() => setTaskPriority(pr)}
                    className={`px-2.5 py-0.5 rounded-full font-bold transition-colors ${
                      taskPriority === pr
                        ? pr === 'Alta'
                          ? 'bg-rose-600 text-white'
                          : pr === 'Média'
                            ? 'bg-[#FF5A00] text-white'
                            : 'bg-[#1D549B] text-white'
                        : 'bg-white border border-[#E2E8F2] text-slate-600'
                    }`}
                  >
                    {pr}
                  </button>
                ))}
              </div>
            </form>
          )}

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {allTasks.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">
                Nenhuma task cadastrada para este filtro.
              </p>
            ) : (
              allTasks.map(({ project, task }) => {
                const assignee = task.assigneeId
                  ? state.members.find((m) => m.id === task.assigneeId)
                  : null;
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] hover:border-[#C9DCF3] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={!managerMode}
                        onClick={() =>
                          onToggleTaskStatus(project.id, task.id, TASK_STATUS_CYCLE[task.status])
                        }
                        title={`Status atual: ${task.status} (clique para avançar)`}
                        className="shrink-0 disabled:opacity-50"
                      >
                        {task.status === 'Concluída' ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : task.status === 'Em andamento' ? (
                          <Clock className="w-5 h-5 text-[#FF5A00]" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-400 hover:text-[#1D549B]" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold truncate ${
                            task.status === 'Concluída'
                              ? 'line-through text-slate-400'
                              : 'text-[#0B1E3F]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]">
                          <span className="font-semibold text-[#1D549B]">{project.title}</span>
                          <span className="text-slate-400">·</span>
                          <span
                            className={`font-bold ${
                              task.priority === 'Alta'
                                ? 'text-rose-600'
                                : task.priority === 'Média'
                                  ? 'text-[#E64D00]'
                                  : 'text-slate-500'
                            }`}
                          >
                            {task.priority}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500">{task.status}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {assignee && (
                        <button
                          type="button"
                          onClick={() => onOpenMemberProfile(assignee.id)}
                          title={`${assignee.name} (${assignee.role})`}
                        >
                          <MemberAvatar
                            member={assignee}
                            className="w-7 h-7 rounded-full text-[9px]"
                          />
                        </button>
                      )}
                      {managerMode && (
                        <button
                          type="button"
                          onClick={() => onDeleteTask(project.id, task.id)}
                          aria-label={`Excluir task ${task.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Quick Status Control: Projects & Systems */}
        <section className="xl:col-span-5 space-y-6">
          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-3">
            <h3 className="font-display text-lg font-bold text-[#0B1E3F] flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#1D549B]" aria-hidden="true" />
              Status rápido — Projetos
            </h3>
            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {filteredProjects.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Nenhum projeto encontrado para este filtro.
                </p>
              ) : (
                filteredProjects.map((p) => {
                  const pFte = p.allocations.reduce((s, a) => s + a.pct, 0) / 100;
                  return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProjectLogoBadge logo={p.logo} title={p.title} tags={p.tags} size="xs" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1E3F] truncate">{p.title}</p>
                        <p className="text-[10px] text-slate-500 flex items-center gap-1">
                          <Users className="w-3 h-3" /> {p.allocations.length} ·{' '}
                          {pFte.toFixed(1).replace('.', ',')} FTE
                        </p>
                      </div>
                    </div>
                    <select
                      disabled={!managerMode}
                      value={p.status}
                      aria-label={`Status do projeto ${p.title}`}
                      onChange={(e) => onUpdateProjectStatus(p.id, e.target.value as ProjectStatus)}
                      className="px-2.5 py-1.5 rounded-xl bg-white border border-[#C9DCF3] text-[11px] font-bold text-[#0B1E3F] disabled:opacity-60 shrink-0"
                    >
                      {PROJECT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {tProjectStatus(st)}
                        </option>
                      ))}
                    </select>
                  </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-3">
            <h3 className="font-display text-lg font-bold text-[#0B1E3F] flex items-center gap-2">
              <Server className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
              Status rápido — Sistemas
            </h3>
            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {filteredSystems.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Nenhum sistema encontrado para este filtro.
                </p>
              ) : (
                filteredSystems.map((sys) => {
                  const safeUrl = normalizeSystemUrl(sys.url);
                  return (
                  <div
                    key={sys.id}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-[#0B1E3F] truncate">{sys.name}</p>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Abrir ${sys.name}`}
                            className="text-[#1D549B] hover:text-[#FF5A00]"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 truncate">{sys.category}</p>
                    </div>
                    <select
                      disabled={!managerMode}
                      value={sys.status}
                      aria-label={`Status do sistema ${sys.name}`}
                      onChange={(e) => onUpdateSystemStatus(sys.id, e.target.value as SystemStatus)}
                      className="px-2.5 py-1.5 rounded-xl bg-white border border-[#FFD9C2] text-[11px] font-bold text-[#0B1E3F] disabled:opacity-60 shrink-0"
                    >
                      {SYSTEM_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {tSystemStatus(st)}
                        </option>
                      ))}
                    </select>
                  </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
