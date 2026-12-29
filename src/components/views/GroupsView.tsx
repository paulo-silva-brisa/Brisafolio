import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  FolderKanban,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { BrisafolioState, Member, ResponsibleGroup } from '../../types/brisafolio';
import {
  findSystemByName,
  formatShortDayMonth,
  getDeadlineInfo,
  getGroupAccentClasses,
  getMemberTotalAllocation,
  getStatusStyle,
} from '../../utils/brisafolio';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { MemberAvatar } from '../MemberAvatar';
import { usePreferences } from '../../context/PreferencesContext';

interface GroupsViewProps {
  state: BrisafolioState;
  onNewGroup: () => void;
  onEditGroup: (group: ResponsibleGroup) => void;
  onDeleteGroup: (groupId: string) => void;
  onNewProjectInGroup: (groupId: string) => void;
  onOpenGroupProjects: (groupId: string) => void;
  onOpenGroupDetail: (groupId: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
}

export const GroupsView: React.FC<GroupsViewProps> = ({
  state,
  onNewGroup,
  onEditGroup,
  onDeleteGroup,
  onNewProjectInGroup,
  onOpenGroupProjects,
  onOpenGroupDetail,
  onOpenMemberProfile,
}) => {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');

  const totalFtePortfolio =
    state.projects.reduce(
      (sum, p) => sum + p.allocations.reduce((s, a) => s + a.pct, 0),
      0
    ) / 100;

  const filteredGroups = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return state.groups;
    return state.groups.filter((grp) => {
      const lead = state.members.find((m) => m.id === grp.leadId);
      const groupProjects = state.projects.filter((p) => p.groupId === grp.id);
      const memberNames = groupProjects.flatMap((p) =>
        p.allocations
          .map((a) => state.members.find((m) => m.id === a.memberId)?.name ?? '')
      );
      return (
        grp.name.toLowerCase().includes(q) ||
        grp.area.toLowerCase().includes(q) ||
        grp.mission.toLowerCase().includes(q) ||
        (grp.status ?? 'Ativa').toLowerCase().includes(q) ||
        (lead?.name.toLowerCase().includes(q) ?? false) ||
        groupProjects.some((p) => p.title.toLowerCase().includes(q)) ||
        memberNames.some((n) => n.toLowerCase().includes(q))
      );
    });
  }, [search, state.groups, state.members, state.projects]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Navy-Blue Banner */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <Layers className="w-4 h-4" />
              Governança & Estrutura de Squads
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('groups.heroTitle')}
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Organize frentes de negócio, líderes de referência e acompanhe quais projetos estão
              sob cuidado de cada grupo.
            </p>
          </div>

          <button
            type="button"
            onClick={onNewGroup}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-sm font-bold shadow-[0_10px_24px_-6px_rgba(255,90,0,0.45)] transition-all shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('groups.newGroup')}
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Total de equipes</p>
            <p className="font-display text-3xl font-bold text-[#0B1E3F] mt-1 tabular-nums">
              {state.groups.length}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#1D549B] flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Projetos distribuídos</p>
            <p className="font-display text-3xl font-bold text-[#E64D00] mt-1 tabular-nums">
              {state.projects.length}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3EB] text-[#FF5A00] flex items-center justify-center">
            <FolderKanban className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Capacidade total</p>
            <p className="font-display text-3xl font-bold text-[#1D549B] mt-1 tabular-nums">
              {totalFtePortfolio.toFixed(1).replace('.', ',')} FTE
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0B1E3F] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#FF5A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar grupo por nome, área, missão, líder, projeto ou integrante..."
            aria-label="Buscar grupos"
            className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpar busca"
              className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-[#FF5A00] hover:bg-[#FFF3EB] absolute right-2.5 top-1/2 -translate-y-1/2 transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 text-xs font-semibold text-slate-500 px-1">
          <span>
            {filteredGroups.length} de {state.groups.length}{' '}
            {state.groups.length === 1 ? 'equipe' : 'equipes'}
          </span>
        </div>
      </div>

      {/* Groups Cards Grid */}
      {filteredGroups.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] p-10 text-center space-y-3">
          <p className="text-sm font-bold text-[#0B1E3F]">
            Nenhuma equipe encontrada para &ldquo;{search.trim()}&rdquo;.
          </p>
          <p className="text-xs text-slate-500">
            Tente buscar por outro nome, área, missão, líder, projeto ou integrante.
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] text-[#1D549B] hover:text-white text-xs font-bold transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Limpar busca
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredGroups.map((grp) => {
          const accent = getGroupAccentClasses(grp.accent);
          const lead = state.members.find((m) => m.id === grp.leadId);
          const groupProjects = state.projects
            .filter((p) => p.groupId === grp.id)
            .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));

          // Full roster including the group leader even if not directly allocated to a project
          const rosterMap = new Map<string, { member: Member; groupPct: number; totalPct: number; isLead: boolean }>();
          if (lead) {
            rosterMap.set(lead.id, {
              member: lead,
              groupPct: 0,
              totalPct: getMemberTotalAllocation(state.projects, lead.id),
              isLead: true,
            });
          }
          for (const pr of groupProjects) {
            for (const al of pr.allocations) {
              const member = state.members.find((m) => m.id === al.memberId);
              if (!member) continue;
              const existing = rosterMap.get(member.id);
              if (existing) {
                existing.groupPct += al.pct;
              } else {
                rosterMap.set(member.id, {
                  member,
                  groupPct: al.pct,
                  totalPct: getMemberTotalAllocation(state.projects, member.id),
                  isLead: member.id === grp.leadId,
                });
              }
            }
          }
          const roster = Array.from(rosterMap.values()).sort((a, b) => {
            if (a.isLead !== b.isLead) return a.isLead ? -1 : 1;
            return b.groupPct - a.groupPct;
          });

          const totalFte = roster.reduce((sum, r) => sum + r.groupPct, 0) / 100;
          const avgTotalPct =
            roster.length > 0
              ? Math.round(roster.reduce((sum, r) => sum + r.totalPct, 0) / roster.length)
              : 0;
          const avgSt = getStatusStyle(avgTotalPct);

          const sysIdSet = new Set<string>();
          for (const s of state.systems) {
            if (s.ownerGroupId === grp.id) sysIdSet.add(s.id);
          }
          for (const pr of groupProjects) {
            for (const sysName of pr.systems ?? []) {
              const found = findSystemByName(state.systems, sysName);
              if (found) sysIdSet.add(found.id);
            }
          }

          return (
            <article
              key={grp.id}
              onClick={() => onOpenGroupDetail(grp.id)}
              className="bg-white rounded-[30px] border border-[#E2E8F2] hover:border-[#FF5A00] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] hover:shadow-[0_14px_34px_-6px_rgba(255,90,0,0.14)] overflow-hidden flex flex-col justify-between cursor-pointer transition-all duration-300 group"
            >
              <div>
                <div className={`p-5 bg-gradient-to-r ${accent.bar} text-white`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-bold text-white/85 truncate">{grp.area}</p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            (grp.status ?? 'Ativa') === 'Ativa'
                              ? 'bg-emerald-400/20 text-emerald-100 border-emerald-200/40'
                              : (grp.status ?? 'Ativa') === 'Pausada'
                                ? 'bg-amber-400/25 text-amber-100 border-amber-200/45'
                                : 'bg-slate-900/35 text-slate-100 border-white/25'
                          }`}
                        >
                          {grp.status ?? 'Ativa'}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-bold mt-1 truncate">{grp.name}</h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditGroup(grp);
                        }}
                        aria-label={`Editar grupo ${grp.name}`}
                        className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteGroup(grp.id);
                        }}
                        aria-label={`Excluir grupo ${grp.name}`}
                        className="w-8 h-8 rounded-xl bg-white/15 hover:bg-rose-500/80 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {grp.mission}
                  </p>

                  {lead && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenMemberProfile(lead.id);
                      }}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl border ${accent.softBg} ${accent.softBorder} text-left hover:brightness-98 transition-all`}
                    >
                      <MemberAvatar
                        member={lead}
                        className="w-9 h-9 rounded-full text-xs shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                          <UserCheck className="w-3 h-3" /> Líder responsável
                        </p>
                        <p className="text-xs font-bold text-[#0B1E3F] truncate">{lead.name}</p>
                      </div>
                      <span className={`text-[10px] font-mono font-bold shrink-0 ${avgSt.textColor}`}>
                        {avgTotalPct}% médio
                      </span>
                    </button>
                  )}

                  {/* Full Team Roster Preview */}
                  <div className="rounded-2xl bg-[#F6F8FC] border border-[#E6ECF5] p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#0B1E3F] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#1D549B]" />
                        Time completo ({roster.length})
                      </span>
                      <span className="font-semibold text-[#1D549B]">
                        {totalFte.toFixed(1).replace('.', ',')} FTE
                      </span>
                    </div>
                    {roster.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic">Nenhum integrante ainda.</p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-1.5">
                          {roster.map(({ member, isLead, groupPct }) => (
                            <button
                              key={member.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenMemberProfile(member.id);
                              }}
                              title={`${member.name}${isLead ? ' · Líder' : ''} (${groupPct}% neste grupo)`}
                              className="inline-flex items-center gap-1.5 pr-2 pl-0.5 py-0.5 rounded-full bg-white hover:bg-[#FFF3EB] border border-[#DCE5F2] hover:border-[#FF5A00] transition-colors"
                            >
                              <MemberAvatar
                                member={member}
                                className="w-6 h-6 rounded-full text-[9px] shrink-0"
                              />
                              <span className="text-[10px] font-bold text-[#0B1E3F]">
                                {member.name.split(' ')[0]}
                              </span>
                            </button>
                          ))}
                        </div>
                        <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${avgSt.barClass} rounded-full transition-all`}
                            style={{ width: `${Math.min(avgTotalPct, 100)}%` }}
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Quick Group Metrics */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-2xl bg-[#F6F8FC] p-2">
                      <div className="font-display text-base font-bold text-[#0B1E3F] tabular-nums">
                        {groupProjects.length}
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold">Projetos</div>
                    </div>
                    <div className="rounded-2xl bg-[#F6F8FC] p-2">
                      <div className="font-display text-base font-bold text-[#1D549B] tabular-nums">
                        {sysIdSet.size}
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold">Sistemas</div>
                    </div>
                    <div className="rounded-2xl bg-[#F6F8FC] p-2">
                      <div className="font-display text-base font-bold text-[#E64D00] tabular-nums">
                        {avgTotalPct}%
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold">Ocupação</div>
                    </div>
                  </div>

                  {/* Linked Projects Preview */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-slate-400">
                        Projetos sob responsabilidade
                      </p>
                      {groupProjects.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenGroupProjects(grp.id);
                          }}
                          className="text-[11px] font-bold text-[#1D549B] hover:text-[#FF5A00] flex items-center gap-0.5"
                        >
                          Filtrar <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    {groupProjects.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-1">
                        Nenhum projeto vinculado.
                      </p>
                    ) : (
                      groupProjects.slice(0, 2).map((pr) => {
                        const d = getDeadlineInfo(pr.dueDate, pr.status);
                        return (
                          <div
                            key={pr.id}
                            className="w-full flex items-center justify-between gap-2.5 text-left text-xs bg-[#F8FAFC] border border-[#E6ECF5] rounded-2xl px-3 py-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ProjectLogoBadge
                                logo={pr.logo}
                                title={pr.title}
                                tags={pr.tags}
                                size="xs"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0B1E3F] truncate">
                                  {pr.title}
                                </p>
                                <p className={`text-[10px] font-semibold flex items-center gap-1 ${d.textClass}`}>
                                  <CalendarClock className="w-2.5 h-2.5 shrink-0" />
                                  {formatShortDayMonth(pr.startDate)} – {formatShortDayMonth(pr.dueDate)}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono font-bold text-[#E64D00] shrink-0">
                              {pr.progress}%
                            </span>
                          </div>
                        );
                      })
                    )}
                    {groupProjects.length > 2 && (
                      <p className="text-[11px] font-semibold text-slate-400 text-center pt-0.5">
                        +{groupProjects.length - 2}{' '}
                        {groupProjects.length - 2 === 1 ? 'projeto' : 'projetos'} dentro do grupo
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNewProjectInGroup(grp.id);
                  }}
                  title="Novo projeto neste grupo"
                  className="p-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#EEF4FC] border border-[#DCE5F2] text-[#0B1E3F] transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenGroupDetail(grp.id);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-full bg-[#FFF3EB] group-hover:bg-gradient-to-r group-hover:from-[#FF5A00] group-hover:to-[#E64D00] text-[#E64D00] group-hover:text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                >
                  Abrir grupo completo
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
};
