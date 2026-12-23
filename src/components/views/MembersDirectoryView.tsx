import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock,
  Github,
  KanbanSquare,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { BrisafolioState, Department } from '../../types/brisafolio';
import { DEPARTMENTS } from '../../data/brisafolioData';
import {
  formatShortDayMonth,
  getMemberNextVacation,
  getMemberTotalAllocation,
  getStatusStyle,
} from '../../utils/brisafolio';
import { MemberAvatar } from '../MemberAvatar';
import { usePreferences } from '../../context/PreferencesContext';

interface MembersDirectoryViewProps {
  state: BrisafolioState;
  onOpenProfile: (memberId: string) => void;
  onNewMember?: () => void;
  onDeleteMember?: (memberId: string) => void;
}

export const MembersDirectoryView: React.FC<MembersDirectoryViewProps> = ({
  state,
  onOpenProfile,
  onNewMember,
  onDeleteMember,
}) => {
  const { t } = usePreferences();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<'Todos' | Department>('Todos');
  const [groupFilter, setGroupFilter] = useState('Todos');
  const [roleFilter, setRoleFilter] = useState('Todos');
  const [skillFilter, setSkillFilter] = useState('Todos');
  const [shiftFilter, setShiftFilter] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState('Todos');

  const availableCount = useMemo(
    () =>
      state.members.filter((m) => getMemberTotalAllocation(state.projects, m.id) < 100).length,
    [state.members, state.projects]
  );

  const unassignedCount = useMemo(
    () =>
      state.members.filter((m) => getMemberTotalAllocation(state.projects, m.id) === 0).length,
    [state.members, state.projects]
  );

  const roleOptions = useMemo(
    () =>
      Array.from(
        new Set(
          state.members
            .map((m) => m.role.trim())
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [state.members]
  );

  const skillOptions = useMemo(
    () =>
      Array.from(
        new Set(
          state.members.flatMap((m) => m.skills.map((s) => s.trim()).filter(Boolean))
        )
      ).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [state.members]
  );

  const memberGroupIdsMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    state.members.forEach((m) => map.set(m.id, new Set()));
    state.groups.forEach((g) => {
      if (g.leadId) map.get(g.leadId)?.add(g.id);
    });
    state.projects.forEach((p) => {
      p.allocations.forEach((a) => {
        if (a.pct > 0) map.get(a.memberId)?.add(p.groupId);
      });
    });
    return map;
  }, [state.members, state.groups, state.projects]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return state.members.filter((m) => {
      const total = getMemberTotalAllocation(state.projects, m.id);
      const matchQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (m.seniority ?? '').toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.skills.some((s) => s.toLowerCase().includes(q));
      const matchDept = deptFilter === 'Todos' || m.department === deptFilter;
      const matchGroup =
        groupFilter === 'Todos' ||
        (groupFilter === 'sem-squad'
          ? (memberGroupIdsMap.get(m.id)?.size ?? 0) === 0
          : Boolean(memberGroupIdsMap.get(m.id)?.has(groupFilter)));
      const matchRole = roleFilter === 'Todos' || m.role === roleFilter;
      const matchSkill = skillFilter === 'Todos' || m.skills.includes(skillFilter);
      const matchShift = shiftFilter === 'Todos' || m.shift === shiftFilter;
      const matchStatus =
        statusFilter === 'Todos' ||
        (statusFilter === 'Sem alocação' && total === 0) ||
        (statusFilter === 'Disponível' && total < 100) ||
        (statusFilter === 'Limite 100%' && total >= 100);
      return (
        matchQuery &&
        matchDept &&
        matchGroup &&
        matchRole &&
        matchSkill &&
        matchShift &&
        matchStatus
      );
    });
  }, [
    state.members,
    state.projects,
    memberGroupIdsMap,
    search,
    deptFilter,
    groupFilter,
    roleFilter,
    skillFilter,
    shiftFilter,
    statusFilter,
  ]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Navy-to-Blue Hero Header with Subtle Orange Glow */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-bold text-[#FF7A2F] uppercase tracking-wider mb-1.5">
              Diretório de Talentos · brisafólio
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('members.heroTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/90 mt-1.5 max-w-xl leading-relaxed">
              Consulte especialidades, capacidade disponível em tempo real, férias agendadas e
              acesso rápido ao GitHub e Jira de cada integrante.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-3xl px-4 py-3 text-center">
                <div className="font-display text-2xl font-bold text-white tabular-nums">
                  {state.members.length}
                </div>
                <div className="text-[10px] text-blue-100 font-semibold uppercase">Pessoas</div>
              </div>
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-3xl px-4 py-3 text-center">
                <div className="font-display text-2xl font-bold text-emerald-300 tabular-nums">
                  {availableCount}
                </div>
                <div className="text-[10px] text-blue-100 font-semibold uppercase">Livres</div>
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter('Sem alocação')}
                title="Filtrar pessoas sem alocação (0%)"
                className="bg-[#FF5A00] hover:bg-[#E64D00] border border-white/20 rounded-3xl px-4 py-3 text-center shadow-[0_8px_22px_-6px_rgba(255,90,0,0.45)] transition-colors"
              >
                <div className="font-display text-2xl font-bold text-white tabular-nums">
                  {unassignedCount}
                </div>
                <div className="text-[10px] text-orange-100 font-semibold uppercase">
                  Sem aloc.
                </div>
              </button>
            </div>
            {onNewMember && (
              <button
                type="button"
                onClick={onNewMember}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full bg-white text-[#0B1E3F] hover:bg-[#FFF3EB] hover:text-[#E64D00] text-xs font-bold shadow-md transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Novo integrante
              </button>
            )}
          </div>
        </div>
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
              placeholder="Buscar por nome, cargo ou habilidade (ex: React, Figma)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white transition-colors"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap items-center gap-2">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              aria-label="Filtrar por squad"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="Todos">Squad: Todas</option>
              <option value="sem-squad">Sem squad</option>
              {state.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filtrar por papel"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] max-w-[190px]"
            >
              <option value="Todos">Papel: Todos</option>
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              aria-label="Filtrar por habilidade"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] max-w-[180px]"
            >
              <option value="Todos">Habilidade: Todas</option>
              {skillOptions.map((sk) => (
                <option key={sk} value={sk}>
                  {sk}
                </option>
              ))}
            </select>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              aria-label="Filtrar por turno"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="Todos">Turno: Todos</option>
              <option value="Manhã">Manhã</option>
              <option value="Tarde">Tarde</option>
              <option value="Noite">Noite</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar por disponibilidade"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="Todos">Alocação: Todas</option>
              <option value="Sem alocação">Sem alocação (0%)</option>
              <option value="Disponível">Com saldo (&lt; 100%)</option>
              <option value="Limite 100%">No limite (100%)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {(['Todos', ...DEPARTMENTS] as const).map((dept) => {
            const active = deptFilter === dept;
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setDeptFilter(dept)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#FF5A00] text-white shadow-sm'
                    : 'bg-[#F4F7FC] border border-[#DCE5F2] text-[#0B1E3F] hover:border-[#FF5A00]'
                }`}
              >
                {dept}
              </button>
            );
          })}
        </div>
      </div>

      {/* Directory Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] p-12 text-center text-sm text-slate-500">
          Nenhum integrante encontrado com os filtros atuais.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((m) => {
            const total = getMemberTotalAllocation(state.projects, m.id);
            const st = getStatusStyle(total);
            const nextVac = getMemberNextVacation(state.vacations, m.id);
            const radius = 18;
            const circumference = 2 * Math.PI * radius;
            const offset = circumference - (Math.min(total, 100) / 100) * circumference;

            return (
              <article
                key={m.id}
                onClick={() => onOpenProfile(m.id)}
                className="bg-white rounded-[30px] border border-[#E2E8F2] hover:border-[#FF5A00] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] hover:shadow-[0_14px_32px_-6px_rgba(255,90,0,0.14)] overflow-hidden flex flex-col justify-between cursor-pointer transition-all duration-300 group"
              >
                {/* Badge Top Ribbon in Navy→Blue→Orange gradient */}
                <div className="h-[68px] bg-gradient-to-r from-[#0B1E3F] via-[#1D549B] to-[#FF5A00]/90 relative px-5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/95 truncate pr-2">
                    {m.department}
                  </span>
                  <span className="text-[11px] font-bold text-white/90 flex items-center gap-1 shrink-0">
                    <Clock className="w-3 h-3" /> {m.shift}
                  </span>
                </div>

                <div className="px-5 pb-5 -mt-8 flex-1 flex flex-col justify-between gap-4 relative z-10">
                  <div>
                    <div className="flex items-end justify-between gap-3 mb-3">
                      <div className="relative">
                        <MemberAvatar
                          member={m}
                          className="w-16 h-16 rounded-3xl font-display text-xl shadow-md ring-4 ring-white group-hover:scale-105 transition-transform"
                        />
                        {m.highlightProfile && (
                          <span
                            title="Perfil completo"
                            className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white ring-2 ring-white flex items-center justify-center"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>

                      {/* Circular SVG Allocation Ring */}
                      <div className="flex items-center gap-2 bg-[#F8FAFC] border border-[#DCE5F2] rounded-2xl px-3 py-1.5">
                        <div className="relative w-10 h-10 flex items-center justify-center">
                          <svg className="w-10 h-10 -rotate-90" viewBox="0 0 44 44">
                            <circle
                              cx="22"
                              cy="22"
                              r={radius}
                              fill="none"
                              stroke="#E4ECF7"
                              strokeWidth="4"
                            />
                            <circle
                              cx="22"
                              cy="22"
                              r={radius}
                              fill="none"
                              stroke={st.ringColor}
                              strokeWidth="4"
                              strokeLinecap="round"
                              strokeDasharray={circumference}
                              strokeDashoffset={offset}
                              className="transition-all duration-500"
                            />
                          </svg>
                          <span className="absolute text-[9px] font-extrabold font-mono text-[#0B1E3F]">
                            {total}%
                          </span>
                        </div>
                        <div className="leading-tight pr-0.5">
                          <div className="text-[9px] font-bold uppercase text-slate-400">
                            Uso
                          </div>
                          <div className={`text-[10px] font-bold ${st.textColor}`}>
                            {st.label}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold text-[#0B1E3F] text-base group-hover:text-[#FF5A00] transition-colors leading-tight">
                        {m.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-[#EEF4FC] border border-[#C9DCF3] text-[10px] font-bold text-[#1D549B] shrink-0">
                        {m.seniority ?? 'Pleno'}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                      {m.role} · <span className="text-[#0B1E3F] font-semibold">{m.tenure}</span>
                    </p>

                    <p className="text-xs text-[#1D549B] font-medium mt-2.5 truncate">
                      {m.skills.slice(0, 3).join(' · ')}
                    </p>

                    {nextVac && (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                        <CalendarDays className="w-3.5 h-3.5 text-[#1D549B]" />
                        Férias: {formatShortDayMonth(nextVac.startDate)} –{' '}
                        {formatShortDayMonth(nextVac.endDate)}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EEF2F8] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={m.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title="Abrir GitHub"
                        aria-label={`GitHub de ${m.name}`}
                        className="w-9 h-9 rounded-2xl bg-[#EEF4FC] hover:bg-[#0B1E3F] hover:text-white text-[#0B1E3F] flex items-center justify-center transition-colors"
                      >
                        <Github className="w-4 h-4" />
                      </a>
                      <a
                        href={m.jira}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title="Abrir Jira"
                        aria-label={`Jira de ${m.name}`}
                        className="w-9 h-9 rounded-2xl bg-[#FFF3EB] hover:bg-[#FF5A00] hover:text-white text-[#E64D00] flex items-center justify-center transition-colors"
                      >
                        <KanbanSquare className="w-4 h-4" />
                      </a>
                      {onDeleteMember && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteMember(m.id);
                          }}
                          title="Excluir integrante"
                          aria-label={`Excluir ${m.name}`}
                          className="w-9 h-9 rounded-2xl bg-[#F6F8FC] hover:bg-rose-50 hover:text-rose-600 text-slate-400 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenProfile(m.id);
                      }}
                      className="flex-1 py-2.5 px-3 rounded-full bg-[#FFF3EB] group-hover:bg-gradient-to-r group-hover:from-[#FF5A00] group-hover:to-[#E64D00] group-hover:text-white text-xs font-bold text-[#E64D00] transition-all flex items-center justify-center gap-1.5"
                    >
                      Ver perfil
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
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
