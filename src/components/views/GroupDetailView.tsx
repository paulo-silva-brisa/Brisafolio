import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  ExternalLink,
  FolderKanban,
  Globe,
  Layers,
  Pencil,
  Plus,
  Server,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  BrisafolioState,
  IntegratedSystem,
  Member,
  Project,
  ResponsibleGroup,
} from '../../types/brisafolio';
import { ROLE_CATEGORIES } from '../../data/brisafolioData';
import {
  findSystemByName,
  formatDateBR,
  formatShortDayMonth,
  getDeadlineInfo,
  getGroupAccentClasses,
  getMemberTotalAllocation,
  getStatusStyle,
  normalizeSystemUrl,
} from '../../utils/brisafolio';
import { MemberAvatar } from '../MemberAvatar';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { usePreferences } from '../../context/PreferencesContext';

interface GroupDetailViewProps {
  state: BrisafolioState;
  groupId: string;
  onBack: () => void;
  onEditGroup: (group: ResponsibleGroup) => void;
  onDeleteGroup: (groupId: string) => void;
  onNewProjectInGroup: (groupId: string) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenGroupProjects: (groupId: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
  onManageAllocation: (memberId: string) => void;
}

interface RosterEntry {
  member: Member;
  isLead: boolean;
  groupPct: number;
  totalPct: number;
  projectsInGroup: { project: Project; pct: number }[];
}

export const GroupDetailView: React.FC<GroupDetailViewProps> = ({
  state,
  groupId,
  onBack,
  onEditGroup,
  onDeleteGroup,
  onNewProjectInGroup,
  onEditProject,
  onDeleteProject,
  onOpenGroupProjects,
  onOpenMemberProfile,
  onManageAllocation,
}) => {
  const { t } = usePreferences();
  const [innerTab, setInnerTab] = useState<'geral' | 'time' | 'projetos' | 'sistemas'>('geral');

  const group = state.groups.find((g) => g.id === groupId);

  const { groupProjects, fullRoster, groupSystems, roleCategoryStats, avgTotalPct, totalFte, avgProgress } =
    useMemo(() => {
      if (!group) {
        return {
          groupProjects: [] as Project[],
          fullRoster: [] as RosterEntry[],
          groupSystems: [] as IntegratedSystem[],
          roleCategoryStats: [] as { roleCategory: string; count: number; pct: number }[],
          avgTotalPct: 0,
          totalFte: 0,
          avgProgress: 0,
        };
      }

      const projects = state.projects
        .filter((p) => p.groupId === group.id)
        .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));

      const entryMap = new Map<string, RosterEntry>();

      const leader = state.members.find((m) => m.id === group.leadId);
      if (leader) {
        entryMap.set(leader.id, {
          member: leader,
          isLead: true,
          groupPct: 0,
          totalPct: getMemberTotalAllocation(state.projects, leader.id),
          projectsInGroup: [],
        });
      }

      for (const proj of projects) {
        for (const al of proj.allocations) {
          const member = state.members.find((m) => m.id === al.memberId);
          if (!member) continue;
          const existing = entryMap.get(member.id);
          if (existing) {
            existing.groupPct += al.pct;
            existing.projectsInGroup.push({ project: proj, pct: al.pct });
          } else {
            entryMap.set(member.id, {
              member,
              isLead: member.id === group.leadId,
              groupPct: al.pct,
              totalPct: getMemberTotalAllocation(state.projects, member.id),
              projectsInGroup: [{ project: proj, pct: al.pct }],
            });
          }
        }
      }

      const roster = Array.from(entryMap.values()).sort((a, b) => {
        if (a.isLead !== b.isLead) return a.isLead ? -1 : 1;
        return b.groupPct - a.groupPct;
      });

      const sysIdSet = new Set<string>();
      const systems: IntegratedSystem[] = [];
      for (const s of state.systems) {
        if (s.ownerGroupId === group.id && !sysIdSet.has(s.id)) {
          sysIdSet.add(s.id);
          systems.push(s);
        }
      }
      for (const proj of projects) {
        for (const sysName of proj.systems ?? []) {
          const found = findSystemByName(state.systems, sysName);
          if (found && !sysIdSet.has(found.id)) {
            sysIdSet.add(found.id);
            systems.push(found);
          }
        }
      }

      const roleStats = ROLE_CATEGORIES.map((roleCategory) => {
        const count = roster.filter((r) => (r.member.roleCategory ?? 'Dev') === roleCategory).length;
        const pct = roster.length > 0 ? Math.round((count / roster.length) * 100) : 0;
        return { roleCategory, count, pct };
      });

      const fte = roster.reduce((sum, r) => sum + r.groupPct, 0) / 100;
      const avgAlloc =
        roster.length > 0
          ? Math.round(roster.reduce((sum, r) => sum + r.totalPct, 0) / roster.length)
          : 0;
      const avgProg =
        projects.length > 0
          ? Math.round(projects.reduce((sum, p) => sum + p.progress, 0) / projects.length)
          : 0;

      return {
        groupProjects: projects,
        fullRoster: roster,
        groupSystems: systems,
        roleCategoryStats: roleStats,
        avgTotalPct: avgAlloc,
        totalFte: fte,
        avgProgress: avgProg,
      };
    }, [group, state.groups, state.members, state.projects, state.systems]);

  if (!group) return null;

  const accent = getGroupAccentClasses(group.accent);
  const lead = state.members.find((m) => m.id === group.leadId);
  const st = getStatusStyle(avgTotalPct);

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(avgTotalPct, 100) / 100) * circumference;

  const atLimitCount = fullRoster.filter((r) => r.totalPct >= 100).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#DCE5F2] hover:border-[#FF5A00] hover:text-[#FF5A00] text-[#0B1E3F] text-xs font-bold transition-all shadow-sm"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        {t('groupDetail.backToGroups')}
      </button>

      {/* Asymmetric Bento Hero matching MemberProfileView */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden flex flex-col justify-between gap-6">
          <div className="absolute -right-14 -top-14 w-64 h-64 rounded-full bg-[#FF5A00]/28 blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
                  <Layers className="w-4 h-4" />
                  {group.area} · Squad Responsável
                </p>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    (group.status ?? 'Ativa') === 'Ativa'
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                      : (group.status ?? 'Ativa') === 'Pausada'
                        ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                        : 'bg-white/15 text-slate-200 border-white/25'
                  }`}
                >
                  {group.status ?? 'Ativa'}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                {group.name}
              </h2>
              <p className="text-sm text-blue-100/90 leading-relaxed">{group.mission}</p>

              {/* Inline Team Avatar Preview inside Hero */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <div className="flex -space-x-2">
                  {fullRoster.slice(0, 7).map((entry) => (
                    <button
                      key={entry.member.id}
                      type="button"
                      onClick={() => onOpenMemberProfile(entry.member.id)}
                      title={`${entry.member.name}${entry.isLead ? ' · Líder' : ''}`}
                      className="rounded-full ring-2 ring-[#0B1E3F] hover:z-10 hover:scale-110 transition-transform"
                    >
                      <MemberAvatar
                        member={entry.member}
                        className="w-9 h-9 rounded-full text-[10px]"
                      />
                    </button>
                  ))}
                  {fullRoster.length > 7 && (
                    <button
                      type="button"
                      onClick={() => setInnerTab('time')}
                      className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0B1E3F]"
                    >
                      +{fullRoster.length - 7}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setInnerTab('time')}
                  className="text-xs font-bold text-blue-100 hover:text-white underline-offset-4 hover:underline"
                >
                  {fullRoster.length} {fullRoster.length === 1 ? 'integrante' : 'integrantes'} no time
                </button>
              </div>
            </div>

            {lead && (
              <button
                type="button"
                onClick={() => onOpenMemberProfile(lead.id)}
                className="flex items-center gap-3 p-3 rounded-2xl bg-white/10 hover:bg-white/18 border border-white/15 backdrop-blur-sm transition-colors text-left shrink-0 self-start"
              >
                <MemberAvatar member={lead} className="w-11 h-11 rounded-2xl text-xs shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-[#FF7A2F] flex items-center gap-1 uppercase tracking-wider">
                    <UserCheck className="w-3 h-3" /> Líder
                  </p>
                  <p className="text-xs font-bold text-white truncate">{lead.name}</p>
                  <p className="text-[10px] text-blue-100/80 truncate">{lead.role}</p>
                </div>
              </button>
            )}
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5 pt-4 border-t border-white/15">
            <button
              type="button"
              onClick={() => onNewProjectInGroup(group.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold transition-all shadow-[0_8px_22px_-6px_rgba(255,90,0,0.45)]"
            >
              <Plus className="w-4 h-4" /> Novo projeto neste grupo
            </button>
            <button
              type="button"
              onClick={() => onEditGroup(group)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-[#0B1E3F] hover:bg-[#FFF3EB] text-xs font-bold transition-all shadow-sm"
            >
              <Pencil className="w-3.5 h-3.5" /> Editar grupo
            </button>
            <button
              type="button"
              onClick={() => onOpenGroupProjects(group.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-all"
            >
              <FolderKanban className="w-3.5 h-3.5" /> Abrir na aba Projetos
              <ArrowUpRight className="w-3.5 h-3.5 opacity-80" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteGroup(group.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/10 hover:bg-rose-600 border border-white/15 text-white/90 hover:text-white text-xs font-bold transition-all ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" /> Excluir
            </button>
          </div>
        </div>

        {/* Team Capacity Summary Card */}
        <div className="lg:col-span-4 rounded-[32px] bg-white border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Ocupação média do time</span>
            <span className={`text-xs font-bold ${st.textColor}`}>{st.label}</span>
          </div>

          <div className="flex items-center gap-5 my-1">
            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r={radius} fill="none" stroke="#E8EFF9" strokeWidth="6" />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke={st.ringColor}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute font-display text-lg font-bold text-[#0B1E3F] tabular-nums">
                {avgTotalPct}%
              </span>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500">Capacidade neste grupo</div>
              <div className="font-display text-2xl font-bold text-[#1D549B] tabular-nums">
                {totalFte.toFixed(1).replace('.', ',')} FTE
              </div>
              <div className="text-[11px] text-slate-400">
                {atLimitCount} {atLimitCount === 1 ? 'pessoa' : 'pessoas'} no limite (100%)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-[#EEF2F8]">
            <div>
              <div className="font-display text-base font-bold text-[#0B1E3F] tabular-nums">
                {fullRoster.length}
              </div>
              <div className="text-[10px] font-semibold text-slate-400">Pessoas</div>
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#E64D00] tabular-nums">
                {groupProjects.length}
              </div>
              <div className="text-[10px] font-semibold text-slate-400">Projetos</div>
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#1D549B] tabular-nums">
                {groupSystems.length}
              </div>
              <div className="text-[10px] font-semibold text-slate-400">Sistemas</div>
            </div>
          </div>
        </div>
      </div>

      {/* Inner Segmented Tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1.5 rounded-2xl bg-white border border-[#DCE5F2] shadow-sm">
        {(
          [
            { id: 'geral', label: t('groupDetail.tabOverview') },
            { id: 'time', label: `${t('groupDetail.tabTeam')} (${fullRoster.length})` },
            { id: 'projetos', label: `${t('groupDetail.tabProjects')} (${groupProjects.length})` },
            { id: 'sistemas', label: `${t('groupDetail.tabSystems')} (${groupSystems.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setInnerTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              innerTab === tab.id
                ? 'bg-[#FF5A00] text-white shadow-sm'
                : 'text-slate-500 hover:text-[#0B1E3F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Visão Geral */}
      {innerTab === 'geral' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Card 1: Liderança & Estrutura */}
          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D549B] flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" /> Liderança & Missão
            </h3>
            {lead && (
              <button
                type="button"
                onClick={() => onOpenMemberProfile(lead.id)}
                className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border ${accent.softBg} ${accent.softBorder} hover:shadow-sm transition-all text-left`}
              >
                <MemberAvatar member={lead} className="w-12 h-12 rounded-2xl text-sm shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-[#0B1E3F] truncate">{lead.name}</p>
                  <p className="text-xs text-slate-600 truncate">{lead.role}</p>
                  <p className="text-[11px] font-semibold text-[#1D549B] truncate mt-0.5">
                    {lead.email}
                  </p>
                </div>
              </button>
            )}
            <p className="text-xs text-slate-600 leading-relaxed">{group.mission}</p>
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#EEF2F8] text-xs">
              <div className="p-3 rounded-2xl bg-[#EEF4FC] border border-[#C9DCF3]">
                <p className="text-[10px] font-bold uppercase text-slate-500">Área</p>
                <p className="font-bold text-[#0B1E3F] mt-0.5 truncate">{group.area}</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#FFF3EB] border border-[#FFD9C2]">
                <p className="text-[10px] font-bold uppercase text-slate-500">Avanço médio</p>
                <p className="font-display font-bold text-[#E64D00] text-base mt-0.5 tabular-nums">
                  {avgProgress}%
                </p>
              </div>
            </div>
          </div>

          {/* Card 2: Cargos do Time */}
          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FF5A00] flex items-center gap-1.5">
                <Users className="w-4 h-4" /> Cargos do Time
              </h3>
              <button
                type="button"
                onClick={() => setInnerTab('time')}
                className="text-[11px] font-bold text-[#1D549B] hover:text-[#FF5A00]"
              >
                Ver todos
              </button>
            </div>
            <div className="space-y-2.5">
              {roleCategoryStats.map(({ roleCategory, count, pct }) => (
                <div key={roleCategory} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-[#0B1E3F]">{roleCategory}</span>
                    <span className="text-slate-500 tabular-nums">
                      {count} {count === 1 ? 'pessoa' : 'pessoas'} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#EEF2F8] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#1D549B] to-[#FF5A00] rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#EEF2F8] space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Integrantes do grupo
              </p>
              <div className="flex flex-wrap gap-1.5">
                {fullRoster.map((entry) => (
                  <button
                    key={entry.member.id}
                    type="button"
                    onClick={() => onOpenMemberProfile(entry.member.id)}
                    className="inline-flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-full bg-[#F6F8FC] hover:bg-[#FFF3EB] border border-[#DCE5F2] hover:border-[#FF5A00] transition-colors"
                  >
                    <MemberAvatar
                      member={entry.member}
                      className="w-6 h-6 rounded-full text-[9px] shrink-0"
                    />
                    <span className="text-[11px] font-bold text-[#0B1E3F]">
                      {entry.member.name.split(' ')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Card 3: Projetos & Sistemas em destaque */}
          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 space-y-4 md:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D549B] flex items-center gap-1.5">
                <FolderKanban className="w-4 h-4" /> Entregas & Sistemas
              </h3>
              <button
                type="button"
                onClick={() => setInnerTab('projetos')}
                className="text-[11px] font-bold text-[#FF5A00] hover:underline"
              >
                Abrir lista
              </button>
            </div>
            {groupProjects.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Nenhum projeto vinculado ainda.</p>
            ) : (
              <div className="space-y-2.5">
                {groupProjects.slice(0, 3).map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setInnerTab('projetos')}
                    className="w-full flex items-center justify-between gap-2.5 text-left bg-[#F8FAFC] hover:bg-[#EEF4FC] border border-[#E6ECF5] rounded-2xl px-3 py-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProjectLogoBadge
                        logo={pr.logo}
                        title={pr.title}
                        tags={pr.tags}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1E3F] truncate">{pr.title}</p>
                        <p className="text-[10px] text-slate-500">
                          {formatShortDayMonth(pr.startDate)} – {formatShortDayMonth(pr.dueDate)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#E64D00] shrink-0">
                      {pr.progress}%
                    </span>
                  </button>
                ))}
              </div>
            )}

            {groupSystems.length > 0 && (
              <div className="pt-3 border-t border-[#EEF2F8] space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Acesso rápido aos sistemas
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {groupSystems.slice(0, 5).map((sys) => {
                    const safeUrl = normalizeSystemUrl(sys.url);
                    return safeUrl ? (
                      <a
                        key={sys.id}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] text-[#1D549B] hover:text-white border border-[#C9DCF3] text-[10px] font-bold transition-colors"
                      >
                        {sys.name}
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ) : (
                      <span
                        key={sys.id}
                        className="px-2.5 py-1 rounded-full bg-[#F4F7FC] text-slate-600 text-[10px] font-semibold"
                      >
                        {sys.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Time completo */}
      {innerTab === 'time' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1E3F]">
                Time completo de {group.name}
              </h3>
              <p className="text-xs text-slate-500">
                Todos os integrantes alocados nos projetos deste grupo e a liderança responsável.
              </p>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-[#EEF4FC] border border-[#C9DCF3] text-xs font-bold text-[#1D549B]">
              {fullRoster.length} {fullRoster.length === 1 ? 'pessoa' : 'pessoas'} ·{' '}
              {totalFte.toFixed(1).replace('.', ',')} FTE
            </span>
          </div>

          {fullRoster.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E2E8F2] p-10 text-center text-sm text-slate-500">
              Nenhum integrante vinculado a este grupo ainda.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {fullRoster.map(({ member, isLead, groupPct, totalPct, projectsInGroup }) => {
                const memSt = getStatusStyle(totalPct);
                return (
                  <article
                    key={member.id}
                    className="bg-white rounded-[28px] border border-[#E2E8F2] hover:border-[#FF5A00]/60 shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] hover:shadow-[0_14px_30px_-8px_rgba(255,90,0,0.14)] p-5 flex flex-col justify-between gap-4 transition-all"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenMemberProfile(member.id)}
                          className="flex items-center gap-3 min-w-0 text-left group"
                        >
                          <MemberAvatar
                            member={member}
                            className="w-14 h-14 rounded-2xl font-display text-lg shrink-0 ring-2 ring-white shadow-md group-hover:scale-105 transition-transform"
                          />
                          <div className="min-w-0">
                            <h4 className="font-bold text-sm text-[#0B1E3F] group-hover:text-[#FF5A00] truncate transition-colors">
                              {member.name}
                            </h4>
                            <p className="text-xs text-slate-500 truncate">
                              {member.role} ·{' '}
                              <span className="font-semibold text-[#0B1E3F]">
                                {member.roleCategory ?? 'Dev'}
                              </span>
                            </p>
                            <p className="text-[11px] font-medium text-[#1D549B] truncate">
                              {member.department} · {member.unit}
                            </p>
                          </div>
                        </button>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            isLead
                              ? 'bg-[#FF5A00] text-white'
                              : 'bg-[#EEF4FC] text-[#1D549B] border border-[#C9DCF3]'
                          }`}
                        >
                          {isLead ? 'Líder' : 'Integrante'}
                        </span>
                      </div>

                      {/* Allocation breakdown: in this group vs total */}
                      <div className="rounded-2xl bg-[#F6F8FC] border border-[#E6ECF5] p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-500">Neste grupo</span>
                          <span className="font-mono font-bold text-[#1D549B]">{groupPct}%</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-500">Alocação total</span>
                          <span className={`font-mono font-bold ${memSt.textColor}`}>
                            {totalPct}% / 100%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${memSt.barClass} rounded-full transition-all`}
                            style={{ width: `${Math.min(totalPct, 100)}%` }}
                          />
                        </div>
                      </div>

                      {/* Projects inside this group */}
                      <div className="space-y-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Projetos neste grupo ({projectsInGroup.length})
                        </p>
                        {projectsInGroup.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">
                            Atua na liderança geral deste grupo.
                          </p>
                        ) : (
                          projectsInGroup.map(({ project, pct }) => (
                            <div
                              key={project.id}
                              className="flex items-center justify-between gap-2 text-xs bg-[#FAFBFD] border border-[#EEF2F8] rounded-xl px-2.5 py-1.5"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <ProjectLogoBadge
                                  logo={project.logo}
                                  title={project.title}
                                  tags={project.tags}
                                  size="xs"
                                />
                                <span className="font-semibold text-[#0B1E3F] truncate">
                                  {project.title}
                                </span>
                              </div>
                              <span className="font-mono font-bold text-[#E64D00] shrink-0">
                                {pct}%
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-[#EEF2F8]">
                      <button
                        type="button"
                        onClick={() => onManageAllocation(member.id)}
                        className="flex-1 py-2 rounded-full bg-[#F4F7FC] hover:bg-[#EEF4FC] text-[#0B1E3F] text-xs font-bold transition-colors flex items-center justify-center gap-1"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" /> Alocação
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenMemberProfile(member.id)}
                        className="flex-1 py-2 rounded-full bg-[#FFF3EB] hover:bg-[#FF5A00] text-[#E64D00] hover:text-white text-xs font-bold transition-colors flex items-center justify-center gap-1"
                      >
                        Ver perfil <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Projetos */}
      {innerTab === 'projetos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-[#0B1E3F]">
              Projetos de {group.name}
            </h3>
            <button
              type="button"
              onClick={() => onNewProjectInGroup(group.id)}
              className="px-4 py-2 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Novo projeto
            </button>
          </div>

          {groupProjects.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E2E8F2] p-10 text-center text-sm text-slate-500">
              Nenhum projeto cadastrado neste grupo ainda.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {groupProjects.map((pr) => {
                const d = getDeadlineInfo(pr.dueDate, pr.status);
                const projFte = pr.allocations.reduce((s, a) => s + a.pct, 0) / 100;
                return (
                  <article
                    key={pr.id}
                    className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <ProjectLogoBadge
                            logo={pr.logo}
                            title={pr.title}
                            tags={pr.tags}
                            size="md"
                          />
                          <div className="min-w-0">
                            <h4 className="font-display font-bold text-[#0B1E3F] text-base truncate">
                              {pr.title}
                            </h4>
                            <p className="text-xs text-slate-500">{pr.status}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditProject(pr)}
                            aria-label={`Editar ${pr.title}`}
                            className="w-8 h-8 rounded-xl text-slate-400 hover:text-[#0B1E3F] hover:bg-[#EEF4FC] flex items-center justify-center"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(pr.id)}
                            aria-label={`Excluir ${pr.title}`}
                            className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{pr.description}</p>

                      <div className="rounded-2xl px-3.5 py-2.5 bg-[#F6F8FC] border border-[#E6ECF5] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className={`font-bold flex items-center gap-1.5 ${d.textClass}`}>
                          <CalendarClock className="w-3.5 h-3.5" />
                          {formatDateBR(pr.startDate)} – {formatDateBR(pr.dueDate)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${d.badgeClass}`}>
                          {d.shortLabel}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-500">
                            Progresso · {projFte.toFixed(1).replace('.', ',')} FTE
                          </span>
                          <span className="font-mono text-[#E64D00]">{pr.progress}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-[#EEF2F8] rounded-full overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${accent.bar} rounded-full`}
                            style={{ width: `${pr.progress}%` }}
                          />
                        </div>
                      </div>

                      {pr.systems && pr.systems.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {pr.systems.map((sysName) => {
                            const sysObj = findSystemByName(state.systems, sysName);
                            const safeUrl = sysObj ? normalizeSystemUrl(sysObj.url) : '';
                            return safeUrl ? (
                              <a
                                key={sysName}
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] text-[#1D549B] hover:text-white border border-[#C9DCF3] text-[10px] font-bold transition-colors"
                              >
                                {sysName}
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            ) : (
                              <span
                                key={sysName}
                                className="px-2.5 py-1 rounded-full bg-[#F4F7FC] text-slate-600 text-[10px] font-semibold"
                              >
                                {sysName}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#EEF2F8] flex items-center justify-between gap-2">
                      <div className="flex -space-x-2">
                        {pr.allocations.map((a) => {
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
                              <MemberAvatar member={m} className="w-8 h-8 rounded-full text-[10px]" />
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-xs font-semibold text-slate-500">
                        {pr.allocations.length}{' '}
                        {pr.allocations.length === 1 ? 'integrante' : 'integrantes'}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Sistemas */}
      {innerTab === 'sistemas' && (
        <div className="space-y-4">
          <h3 className="font-display text-base font-bold text-[#0B1E3F]">
            Sistemas integrados a {group.name}
          </h3>
          {groupSystems.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E2E8F2] p-10 text-center text-sm text-slate-500">
              Nenhum sistema vinculado a este grupo ainda.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {groupSystems.map((sys) => {
                const safeUrl = normalizeSystemUrl(sys.url);
                return (
                  <div
                    key={sys.id}
                    className="bg-white rounded-[28px] border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-[#EEF4FC] text-[#1D549B] flex items-center justify-center shrink-0">
                        <Server className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm text-[#0B1E3F] truncate">{sys.name}</h4>
                        <p className="text-[11px] font-semibold text-[#1D549B]">
                          {sys.category} · {sys.status}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{sys.description}</p>
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#EEF4FC] hover:bg-[#1D549B] text-[#1D549B] hover:text-white border border-[#C9DCF3] text-xs font-bold transition-all"
                      >
                        <span className="truncate flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          {safeUrl.replace(/^https?:\/\//i, '')}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ) : (
                      <p className="text-xs text-slate-400 italic">Link não configurado.</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
