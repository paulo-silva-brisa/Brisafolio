import React, { useMemo, useState } from 'react';
import { CalendarDays, Search, SlidersHorizontal } from 'lucide-react';
import { BrisafolioState, Shift } from '../../types/brisafolio';
import {
  formatShortDayMonth,
  getDeadlineInfo,
  getMemberNextVacation,
  getMemberProjects,
  getMemberTotalAllocation,
  getStatusStyle,
} from '../../utils/brisafolio';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { MemberAvatar } from '../MemberAvatar';

interface AllocationViewProps {
  state: BrisafolioState;
  onManageAllocation: (memberId: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
}

export const AllocationView: React.FC<AllocationViewProps> = ({
  state,
  onManageAllocation,
  onOpenMemberProfile,
}) => {
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState<'Todos' | Shift>('Todos');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return state.members.filter((m) => {
      const matchShift = shiftFilter === 'Todos' || m.shift === shiftFilter;
      const matchSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.skills.some((sk) => sk.toLowerCase().includes(q));
      return matchShift && matchSearch;
    });
  }, [state.members, shiftFilter, search]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Filter Toolbar */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#FF5A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, cargo ou competência..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-[#F4F7FC] p-1.5 rounded-2xl border border-[#DCE5F2]">
            {(['Todos', 'Manhã', 'Tarde', 'Noite'] as const).map((sh) => (
              <button
                key={sh}
                type="button"
                onClick={() => setShiftFilter(sh)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  shiftFilter === sh
                    ? 'bg-[#FF5A00] text-white shadow-sm'
                    : 'text-[#0B1E3F] hover:bg-white'
                }`}
              >
                {sh}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
          <span className="text-[#1D549B]">Disponível (&lt; 70%)</span>
          <span className="text-[#E64D00]">Otimizado (70–99%)</span>
          <span className="text-rose-600">Limite 100%</span>
        </div>
      </div>

      {/* Allocation Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E2E8F2] p-12 text-center text-sm text-slate-500">
          Nenhum integrante encontrado com esse filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((m) => {
            const total = getMemberTotalAllocation(state.projects, m.id);
            const free = Math.max(0, 100 - total);
            const st = getStatusStyle(total);
            const memberProjs = getMemberProjects(state.projects, m.id);
            const nextVac = getMemberNextVacation(state.vacations, m.id);

            return (
              <article
                key={m.id}
                className="bg-white rounded-[28px] border border-[#E2E8F2] hover:border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] hover:shadow-[0_14px_32px_-6px_rgba(255,90,0,0.14)] p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all duration-200"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <button
                      type="button"
                      onClick={() => onOpenMemberProfile(m.id)}
                      className="flex items-center gap-3 text-left min-w-0 group"
                    >
                      <MemberAvatar
                        member={m}
                        className="w-12 h-12 rounded-2xl font-display text-sm shadow-sm shrink-0 group-hover:scale-105 transition-transform"
                      />
                      <div className="min-w-0">
                        <h3 className="font-bold text-[#0B1E3F] text-sm group-hover:text-[#FF5A00] transition-colors truncate">
                          {m.name}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">
                          {m.role} · {m.shift}
                        </p>
                      </div>
                    </button>
                    <span className={`text-[10px] font-bold whitespace-nowrap shrink-0 mt-1 ${st.textColor}`}>
                      {st.label}
                    </span>
                  </div>

                  {/* Allocation Progress */}
                  <div className="space-y-1.5 mb-4">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-500">
                        Alocação atual · <span className="text-[#1D549B]">{free}% livre</span>
                      </span>
                      <span className={`font-mono tabular-nums ${st.textColor}`}>
                        {total}% / 100%
                      </span>
                    </div>
                    <div className="w-full h-3 bg-[#EEF2F8] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${st.barClass} rounded-full transition-all duration-300`}
                        style={{ width: `${Math.min(total, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Vacation notice if scheduled */}
                  {nextVac && (
                    <div className="mb-3 flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#EEF4FC] border border-[#C9DCF3] text-[11px] font-semibold text-[#1D549B]">
                      <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Férias: {formatShortDayMonth(nextVac.startDate)} –{' '}
                        {formatShortDayMonth(nextVac.endDate)}
                      </span>
                    </div>
                  )}

                  {/* Projects list */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-400">
                      Projetos vinculados
                    </div>
                    {memberProjs.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-1">
                        Disponível para novos projetos.
                      </p>
                    ) : (
                      memberProjs.map(({ project, pct }) => {
                        const group = state.groups.find((g) => g.id === project.groupId);
                        const d = getDeadlineInfo(project.dueDate, project.status);
                        return (
                          <div
                            key={project.id}
                            className="flex items-center justify-between gap-2 text-xs bg-[#F8FAFC] px-3 py-2 rounded-2xl border border-[#E6ECF5]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 pr-2">
                              <ProjectLogoBadge
                                logo={project.logo}
                                title={project.title}
                                tags={project.tags}
                                size="xs"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-[#0B1E3F] font-semibold">
                                  {project.title}
                                </p>
                                <p className="truncate text-[10px] font-medium text-[#1D549B]">
                                  {group ? `${group.name} · ` : ''}
                                  <span className={d.textClass}>
                                    Entrega: {formatShortDayMonth(project.startDate)} – {formatShortDayMonth(project.dueDate)}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <span className="font-bold font-mono tabular-nums text-[#E64D00] shrink-0">
                              {pct}%
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onManageAllocation(m.id)}
                  className="w-full py-2.5 rounded-full bg-[#FFF3EB] hover:bg-[#FF5A00] hover:text-white border border-[#FFD9C2] text-xs font-bold text-[#E64D00] transition-all flex items-center justify-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Gerenciar alocação
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
