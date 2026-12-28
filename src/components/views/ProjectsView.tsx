import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Server,
  Trash2,
} from 'lucide-react';
import { BrisafolioState, Project, ProjectStatus } from '../../types/brisafolio';
import {
  findSystemByName,
  formatDateBR,
  getDeadlineInfo,
  getGroupAccentClasses,
  normalizeSystemUrl,
} from '../../utils/brisafolio';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { MemberAvatar } from '../MemberAvatar';
import { usePreferences } from '../../context/PreferencesContext';

interface ProjectsViewProps {
  state: BrisafolioState;
  initialGroupFilter?: string;
  initialSearchFilter?: string;
  onClearGroupFilter?: () => void;
  onNewProject: (defaultGroupId?: string) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onNavigateAllocation: () => void;
  onNavigateGroups: () => void;
  onOpenMemberProfile: (memberId: string) => void;
  onUpdateStatus?: (projectId: string, status: ProjectStatus) => void;
  onQuickTransfer?: (fromProjectId: string) => void;
}

type DeadlineFilter = 'all' | 'soon' | 'overdue' | 'done';

const PROJECT_STATUSES: ProjectStatus[] = ['Planejado', 'Em andamento', 'Em revisão', 'Concluído'];

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  state,
  initialGroupFilter = 'all',
  initialSearchFilter = '',
  onClearGroupFilter,
  onNewProject,
  onEditProject,
  onDeleteProject,
  onNavigateAllocation,
  onNavigateGroups,
  onOpenMemberProfile,
  onUpdateStatus,
  onQuickTransfer,
}) => {
  const { t, managerMode } = usePreferences();
  const [groupFilter, setGroupFilter] = useState<string>(initialGroupFilter);
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [search, setSearch] = useState(initialSearchFilter);

  useEffect(() => {
    setGroupFilter(initialGroupFilter || 'all');
  }, [initialGroupFilter]);

  useEffect(() => {
    if (initialSearchFilter) setSearch(initialSearchFilter);
  }, [initialSearchFilter]);

  const handleGroupFilter = (id: string) => {
    setGroupFilter(id);
    if (id === 'all' && onClearGroupFilter) onClearGroupFilter();
  };

  const deadlineStats = useMemo(() => {
    let soon = 0;
    let overdue = 0;
    let done = 0;
    state.projects.forEach((p) => {
      if (p.status === 'Concluído') {
        done += 1;
        return;
      }
      const d = getDeadlineInfo(p.dueDate, p.status);
      if (d.isOverdue) overdue += 1;
      else if (d.isSoon) soon += 1;
    });
    return { soon, overdue, done };
  }, [state.projects]);

  const filteredProjects = useMemo(() => {
    const q = search.toLowerCase().trim();
    return state.projects
      .filter((p) => groupFilter === 'all' || p.groupId === groupFilter)
      .filter((p) => statusFilter === 'all' || p.status === statusFilter)
      .filter((p) => {
        if (deadlineFilter === 'all') return true;
        if (deadlineFilter === 'done') return p.status === 'Concluído';
        const d = getDeadlineInfo(p.dueDate, p.status);
        if (deadlineFilter === 'soon') return d.isSoon;
        if (deadlineFilter === 'overdue') return d.isOverdue;
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        const grp = state.groups.find((g) => g.id === p.groupId);
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.systems ?? []).some((s) => s.toLowerCase().includes(q)) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          (grp?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.status === 'Concluído' && b.status !== 'Concluído') return 1;
        if (b.status === 'Concluído' && a.status !== 'Concluído') return -1;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      });
  }, [state.projects, state.groups, groupFilter, statusFilter, deadlineFilter, search]);

  const statusTextColor = (status: Project['status']) => {
    switch (status) {
      case 'Em andamento':
        return 'text-[#1D549B]';
      case 'Em revisão':
        return 'text-[#E64D00]';
      case 'Concluído':
        return 'text-emerald-700';
      default:
        return 'text-slate-600';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Navy-Blue Banner matching GroupsView */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <CalendarClock className="w-4 h-4" />
              Portfólio de Projetos · Período de Entrega & Sistemas
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('projects.heroTitle')}
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Acompanhe o período de entrega, os sistemas atendidos e vincule cada projeto ao
              grupo responsável.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onNavigateGroups}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              {t('nav.groups')} ({state.groups.length})
            </button>
            <button
              type="button"
              onClick={() => onNewProject(groupFilter !== 'all' ? groupFilter : undefined)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-sm font-bold shadow-[0_10px_24px_-6px_rgba(255,90,0,0.45)] transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('projects.newProject')}
            </button>
          </div>
        </div>
      </div>

      {/* Deadline KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <button
          type="button"
          onClick={() => setDeadlineFilter(deadlineFilter === 'soon' ? 'all' : 'soon')}
          className={`text-left bg-white rounded-3xl p-5 border shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between transition-all ${
            deadlineFilter === 'soon'
              ? 'border-[#FF5A00] ring-2 ring-[#FF5A00]/20'
              : 'border-[#FFD9C2] hover:border-[#FF5A00]'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-slate-500">Entrega próxima (≤ 25 dias)</p>
            <p className="font-display text-3xl font-bold text-[#E64D00] mt-1 tabular-nums">
              {deadlineStats.soon}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Priorize acompanhamento</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3EB] text-[#FF5A00] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDeadlineFilter(deadlineFilter === 'overdue' ? 'all' : 'overdue')}
          className={`text-left bg-white rounded-3xl p-5 border shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between transition-all ${
            deadlineFilter === 'overdue'
              ? 'border-rose-500 ring-2 ring-rose-500/20'
              : 'border-[#E2E8F2] hover:border-rose-300'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-slate-500">Entrega atrasada</p>
            <p className="font-display text-3xl font-bold text-rose-600 mt-1 tabular-nums">
              {deadlineStats.overdue}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Exigem revisão imediata</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDeadlineFilter(deadlineFilter === 'done' ? 'all' : 'done')}
          className={`text-left bg-white rounded-3xl p-5 border shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between transition-all ${
            deadlineFilter === 'done'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-[#C9DCF3] hover:border-emerald-400'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-slate-500">Concluídos</p>
            <p className="font-display text-3xl font-bold text-emerald-700 mt-1 tabular-nums">
              {deadlineStats.done}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Entregas finalizadas</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#FF5A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar projeto, sistema (ex: ERP, Pix), tag ou grupo..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
              aria-label="Filtrar por status do projeto"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="all">Status: Todos</option>
              {PROJECT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 bg-[#F4F7FC] p-1.5 rounded-2xl border border-[#DCE5F2] overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'soon', label: 'Em breve' },
                  { id: 'overdue', label: 'Atrasados' },
                  { id: 'done', label: 'Concluídos' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDeadlineFilter(opt.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    deadlineFilter === opt.id
                      ? 'bg-[#FF5A00] text-white shadow-sm'
                      : 'text-[#0B1E3F] hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Group filter pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          <button
            type="button"
            onClick={() => handleGroupFilter('all')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
              groupFilter === 'all'
                ? 'bg-[#0B1E3F] text-white shadow-sm'
                : 'bg-[#F4F7FC] text-[#0B1E3F] border border-[#DCE5F2] hover:border-[#1D549B]'
            }`}
          >
            Todos os grupos
          </button>
          {state.groups.map((grp) => {
            const active = groupFilter === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => handleGroupFilter(grp.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#1D549B] text-white shadow-sm'
                    : 'bg-[#F4F7FC] text-[#0B1E3F] border border-[#DCE5F2] hover:border-[#FF5A00]'
                }`}
              >
                {grp.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] p-12 text-center">
          <p className="text-sm font-semibold text-[#0B1E3F]">
            Nenhum projeto encontrado para esse filtro.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setDeadlineFilter('all');
              setStatusFilter('all');
              handleGroupFilter('all');
            }}
            className="mt-4 px-5 py-2.5 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] hover:text-white text-[#1D549B] text-xs font-bold transition-colors"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredProjects.map((p) => {
            const group = state.groups.find((g) => g.id === p.groupId);
            const lead = group ? state.members.find((m) => m.id === group.leadId) : null;
            const accent = getGroupAccentClasses(group?.accent ?? 'orange');
            const totalFte = p.allocations.reduce((s, a) => s + a.pct, 0) / 100;
            const deadline = getDeadlineInfo(p.dueDate, p.status);

            return (
              <article
                key={p.id}
                className="bg-white rounded-[30px] border border-[#E2E8F2] hover:border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] hover:shadow-[0_14px_32px_-6px_rgba(255,90,0,0.14)] transition-all overflow-hidden flex flex-col justify-between"
              >
                <div className={`h-2 bg-gradient-to-r ${accent.bar}`} />

                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    {/* Top Row: Logo + Title + Edit/Delete */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <ProjectLogoBadge logo={p.logo} title={p.title} tags={p.tags} size="lg" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                            {onUpdateStatus && managerMode ? (
                              <select
                                value={p.status}
                                aria-label={`Atualizar status de ${p.title}`}
                                onChange={(e) =>
                                  onUpdateStatus(p.id, e.target.value as ProjectStatus)
                                }
                                className={`text-[11px] font-bold bg-[#F4F8FE] border border-[#C9DCF3] rounded-full px-2.5 py-0.5 focus:outline-none focus:border-[#FF5A00] ${statusTextColor(p.status)}`}
                              >
                                {PROJECT_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className={`text-[11px] font-bold ${statusTextColor(p.status)}`}>
                                {p.status}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                (p.priority ?? 'Média') === 'Alta'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : (p.priority ?? 'Média') === 'Baixa'
                                    ? 'bg-[#EEF4FC] text-[#1D549B] border-[#C9DCF3]'
                                    : 'bg-[#FFF3EB] text-[#E64D00] border-[#FFD9C2]'
                              }`}
                            >
                              {p.priority ?? 'Média'}
                            </span>
                          </div>
                          <h3 className="font-display text-xl font-bold text-[#0B1E3F] leading-tight truncate">
                            {p.title}
                          </h3>
                          <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                            Início {formatDateBR(p.startDate)}
                          </p>
                        </div>
                      </div>
                      {managerMode && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditProject(p)}
                            aria-label={`Editar ${p.title}`}
                            className="w-8 h-8 rounded-xl text-slate-400 hover:text-[#0B1E3F] hover:bg-[#F4F7FC] flex items-center justify-center transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(p.id)}
                            aria-label={`Excluir ${p.title}`}
                            className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed mb-4">{p.description}</p>

                    {/* Período de Entrega Highlight Box */}
                    <div
                      className={`rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 mb-3 ${deadline.boxClass}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CalendarClock className={`w-4 h-4 shrink-0 ${deadline.textClass}`} />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Período de entrega
                          </p>
                          <p className={`text-sm font-bold tabular-nums ${deadline.textClass}`}>
                            {formatDateBR(p.startDate)} – {formatDateBR(p.dueDate)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${deadline.badgeClass}`}
                      >
                        {deadline.label}
                      </span>
                    </div>

                    {/* Sistemas Integrados com Links */}
                    {p.systems && p.systems.length > 0 && (
                      <div className="rounded-2xl px-4 py-3 border bg-[#EEF4FC]/80 border-[#C9DCF3] mb-3 space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#1D549B] flex items-center gap-1.5">
                          <Server className="w-3 h-3" />
                          Sistemas integrados
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {p.systems.map((sysName) => {
                            const sysObj = findSystemByName(state.systems, sysName);
                            const safeUrl = sysObj ? normalizeSystemUrl(sysObj.url) : '';
                            if (safeUrl) {
                              return (
                                <a
                                  key={sysName}
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`Abrir ${sysName} (${safeUrl})`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#1D549B] text-[#1D549B] hover:text-white border border-[#C9DCF3] text-[11px] font-bold transition-colors"
                                >
                                  <span>{sysName}</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                </a>
                              );
                            }
                            return (
                              <span
                                key={sysName}
                                className="inline-flex items-center px-2.5 py-1 rounded-full bg-white text-[#0B1E3F] border border-[#DCE5F2] text-[11px] font-semibold"
                              >
                                {sysName}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Grupo Responsável Highlight Box */}
                    <div
                      className={`rounded-2xl p-3.5 border ${accent.softBg} ${accent.softBorder} flex items-center justify-between gap-3 mb-4`}
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Grupo responsável
                        </p>
                        <p className={`text-sm font-bold truncate ${accent.text}`}>
                          {group?.name ?? 'Sem grupo definido'}
                        </p>
                      </div>
                      {lead && (
                        <button
                          type="button"
                          onClick={() => onOpenMemberProfile(lead.id)}
                          className="flex items-center gap-2 shrink-0 text-right group"
                        >
                          <div>
                            <p className="text-[10px] text-slate-500">Líder</p>
                            <p className="text-xs font-bold text-[#0B1E3F] group-hover:text-[#FF5A00]">
                              {lead.name.split(' ')[0]}
                            </p>
                          </div>
                          <MemberAvatar
                            member={lead}
                            className="w-8 h-8 rounded-full text-[10px] shrink-0"
                          />
                        </button>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5 mb-3">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-500">
                          Progresso · {totalFte.toFixed(1).replace('.', ',')} FTE alocados
                        </span>
                        <span className="font-mono tabular-nums text-[#E64D00]">
                          {p.progress}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#EEF2F8] rounded-full overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${accent.bar} rounded-full transition-all`}
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Papéis & Capacidade Total do Projeto */}
                    {p.allocations.length > 0 && (
                      <div className="mb-3 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          <span>Papéis no projeto</span>
                          <span className="text-[#1D549B] font-mono">
                            {p.allocations.reduce((s, a) => s + a.pct, 0)}% ·{' '}
                            {totalFte.toFixed(1).replace('.', ',')} FTE
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {p.allocations.map((a) => {
                            const mem = state.members.find((x) => x.id === a.memberId);
                            if (!mem) return null;
                            return (
                              <span
                                key={mem.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#DCE5F2] text-[10px] font-semibold text-[#0B1E3F]"
                              >
                                {mem.name.split(' ')[0]} ·{' '}
                                <span className="text-[#1D549B] font-bold">
                                  {mem.roleCategory ?? mem.role.split(' ')[0]}
                                </span>
                                <span className="font-mono font-bold text-[#E64D00]">{a.pct}%</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-slate-500">{p.tags.join(' · ')}</p>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-4 border-t border-[#EEF2F8] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex -space-x-2 shrink-0">
                        {p.allocations.map((a) => {
                          const m = state.members.find((x) => x.id === a.memberId);
                          if (!m) return null;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onOpenMemberProfile(m.id)}
                              title={`${m.name} (${a.pct}%)`}
                              className="rounded-full ring-2 ring-white hover:z-10 hover:scale-105 transition-transform"
                            >
                              <MemberAvatar
                                member={m}
                                className="w-9 h-9 rounded-full text-[10px]"
                              />
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-xs text-slate-500 font-medium truncate">
                        {p.allocations.length}{' '}
                        {p.allocations.length === 1 ? 'integrante' : 'integrantes'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {onQuickTransfer && managerMode && (
                        <button
                          type="button"
                          onClick={() => onQuickTransfer(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] text-[#1D549B] hover:text-white border border-[#C9DCF3] text-[11px] font-bold transition-colors"
                        >
                          <ArrowLeftRight className="w-3 h-3" /> Mover
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onNavigateAllocation}
                        className="text-xs font-bold text-[#FF5A00] hover:underline flex items-center gap-1 shrink-0"
                      >
                        Equipe <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
