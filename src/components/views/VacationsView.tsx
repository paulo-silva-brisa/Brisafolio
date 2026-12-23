import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CalendarPlus,
  Pencil,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { BrisafolioState, VacationEntry, VacationStatus } from '../../types/brisafolio';
import {
  formatDateBR,
  getMemberProjects,
  getMonthLabel,
  getVacationDays,
  vacationOverlapsMonth,
} from '../../utils/brisafolio';
import { MemberAvatar } from '../MemberAvatar';
import { usePreferences } from '../../context/PreferencesContext';

interface VacationsViewProps {
  state: BrisafolioState;
  onNewVacation: () => void;
  onEditVacation: (vac: VacationEntry) => void;
  onDeleteVacation: (vacId: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
}

const MONTH_OPTIONS = [
  { id: 'all', label: 'Todos (2027)' },
  { id: '2027-01', label: 'Jan 2027' },
  { id: '2027-02', label: 'Fev 2027' },
  { id: '2027-03', label: 'Mar 2027' },
  { id: '2027-04', label: 'Abr 2027' },
];

export const VacationsView: React.FC<VacationsViewProps> = ({
  state,
  onNewVacation,
  onEditVacation,
  onDeleteVacation,
  onOpenMemberProfile,
}) => {
  const { t } = usePreferences();
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'Todos' | VacationStatus>('Todos');

  const filtered = useMemo(() => {
    return state.vacations
      .filter((v) => vacationOverlapsMonth(v, selectedMonth))
      .filter((v) => statusFilter === 'Todos' || v.status === statusFilter)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [state.vacations, selectedMonth, statusFilter]);

  const impactedGroupsCount = useMemo(() => {
    const gIds = new Set<string>();
    filtered.forEach((v) => {
      getMemberProjects(state.projects, v.memberId).forEach(({ project }) => {
        gIds.add(project.groupId);
      });
    });
    return gIds.size;
  }, [filtered, state.projects]);

  const coveredCount = filtered.filter((v) => Boolean(v.backupMemberId)).length;
  const totalDays = filtered.reduce(
    (sum, v) => sum + getVacationDays(v.startDate, v.endDate),
    0
  );

  const statusTextColor = (st: VacationStatus) => {
    if (st === 'Confirmada') return 'text-emerald-700';
    if (st === 'Em aprovação') return 'text-[#E64D00]';
    if (st === 'Em andamento') return 'text-[#1D549B]';
    return 'text-slate-500';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Blue-Navy-Orange Header Banner */}
      <div className="rounded-[32px] bg-gradient-to-r from-[#132F63] via-[#1D549B] to-[#0B1E3F] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(29,84,155,0.3)] relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-60 h-60 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <CalendarClock className="w-4 h-4" />
              Planejamento de Capacidade & Cobertura
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('vacations.heroTitle')} · {getMonthLabel(selectedMonth)}
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Antecipe ausências, veja quais grupos responsáveis são impactados e garanta que
              exista uma pessoa de cobertura antes do início de cada período.
            </p>
          </div>
          <button
            type="button"
            onClick={onNewVacation}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-sm font-bold shadow-[0_10px_24px_-6px_rgba(255,90,0,0.45)] transition-all shrink-0"
          >
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            {t('vacations.newVacation')}
          </button>
        </div>
      </div>

      {/* Period Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Períodos no recorte</p>
            <p className="font-display text-3xl font-bold text-[#0B1E3F] mt-1 tabular-nums">
              {filtered.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{totalDays} dias somados</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#1D549B] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Grupos impactados</p>
            <p className="font-display text-3xl font-bold text-[#E64D00] mt-1 tabular-nums">
              {impactedGroupsCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Com integrantes em férias</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3EB] text-[#FF5A00] flex items-center justify-center">
            <CalendarClock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Com cobertura definida</p>
            <p className="font-display text-3xl font-bold text-[#0B1E3F] mt-1 tabular-nums">
              {coveredCount}/{filtered.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Passagem de bastão planejada</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {MONTH_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedMonth(opt.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                selectedMonth === opt.id
                  ? 'bg-[#1D549B] text-white shadow-sm'
                  : 'bg-[#F4F7FC] text-[#0B1E3F] hover:bg-[#E6EEF9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'Todos' | VacationStatus)}
          aria-label="Filtrar por status das férias"
          className="px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
        >
          <option value="Todos">Status: Todos</option>
          <option value="Confirmada">Confirmada</option>
          <option value="Em aprovação">Em aprovação</option>
          <option value="Em andamento">Em andamento</option>
          <option value="Concluída">Concluída</option>
        </select>
      </div>

      {/* Scheduled Vacations Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] p-12 text-center">
          <p className="text-sm font-semibold text-[#0B1E3F]">
            Nenhuma férias programada para {getMonthLabel(selectedMonth)}.
          </p>
          <button
            type="button"
            onClick={onNewVacation}
            className="mt-4 px-5 py-2.5 rounded-full bg-[#FF5A00] text-white text-xs font-bold hover:bg-[#E64D00]"
          >
            Agendar primeiro período
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((vac) => {
            const member = state.members.find((m) => m.id === vac.memberId);
            if (!member) return null;
            const backup = vac.backupMemberId
              ? state.members.find((m) => m.id === vac.backupMemberId)
              : null;
            const memberProjs = getMemberProjects(state.projects, member.id);
            const groupNames = Array.from(
              new Set(
                memberProjs
                  .map(({ project }) => state.groups.find((g) => g.id === project.groupId)?.name)
                  .filter(Boolean)
              )
            );
            const days = getVacationDays(vac.startDate, vac.endDate);

            return (
              <article
                key={vac.id}
                className="bg-white rounded-[30px] border border-[#E2E8F2] hover:border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 space-y-4 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenMemberProfile(member.id)}
                    className="flex items-center gap-3 text-left min-w-0 group"
                  >
                    <MemberAvatar
                      member={member}
                      className="w-12 h-12 rounded-2xl font-display text-sm shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-[#0B1E3F] text-base group-hover:text-[#FF5A00] transition-colors truncate">
                        {member.name}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {member.role} · {member.department}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditVacation(vac)}
                      aria-label={`Editar férias de ${member.name}`}
                      className="w-8 h-8 rounded-xl text-slate-400 hover:text-[#0B1E3F] hover:bg-[#F4F7FC] flex items-center justify-center transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteVacation(vac.id)}
                      aria-label={`Remover férias de ${member.name}`}
                      className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Dates Strip */}
                <div className="rounded-2xl bg-[#EEF4FC] border border-[#C9DCF3] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#0B1E3F] tabular-nums">
                    {formatDateBR(vac.startDate)} → {formatDateBR(vac.endDate)}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="text-[#1D549B] tabular-nums">{days} dias</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className={statusTextColor(vac.status)}>{vac.status}</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-600">
                  <p>
                    <strong className="text-[#0B1E3F]">Cobertura:</strong>{' '}
                    {backup ? (
                      <button
                        type="button"
                        onClick={() => onOpenMemberProfile(backup.id)}
                        className="font-semibold text-[#1D549B] hover:underline"
                      >
                        {backup.name}
                      </button>
                    ) : (
                      <span className="text-[#E64D00] font-semibold">Pendente de definição</span>
                    )}
                  </p>
                  {groupNames.length > 0 && (
                    <p>
                      <strong className="text-[#0B1E3F]">Grupos impactados:</strong>{' '}
                      {groupNames.join(' · ')}
                    </p>
                  )}
                  {vac.notes && <p className="text-slate-500 leading-relaxed">{vac.notes}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
