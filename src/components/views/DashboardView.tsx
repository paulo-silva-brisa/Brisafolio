import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  ExternalLink,
  FileText,
  FolderKanban,
  Gauge,
  Globe,
  Layers,
  Server,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ActiveTab, BrisafolioState } from '../../types/brisafolio';
import { ROLE_CATEGORIES } from '../../data/brisafolioData';
import {
  formatDateBR,
  formatShortDayMonth,
  getDeadlineInfo,
  getMemberTotalAllocation,
  getStatusStyle,
  getWeekBounds,
  normalizeSystemUrl,
} from '../../utils/brisafolio';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { MemberAvatar } from '../MemberAvatar';
import { usePreferences } from '../../context/PreferencesContext';

interface DashboardViewProps {
  state: BrisafolioState;
  onNavigate: (tab: ActiveTab) => void;
  onOpenMemberProfile: (memberId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onOpenMemberProfile,
}) => {
  const { t } = usePreferences();
  const stats = useMemo(() => {
    const totals = state.members.map((m) => getMemberTotalAllocation(state.projects, m.id));
    const avg =
      totals.length > 0 ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0;
    const atLimit = totals.filter((t) => t >= 100).length;
    const unassignedCount = totals.filter((t) => t === 0).length;
    const nearLimit = state.members.filter(
      (m) => getMemberTotalAllocation(state.projects, m.id) >= 85
    );
    const byStatus = {
      Planejado: state.projects.filter((p) => p.status === 'Planejado').length,
      'Em andamento': state.projects.filter((p) => p.status === 'Em andamento').length,
      'Em revisão': state.projects.filter((p) => p.status === 'Em revisão').length,
      Concluído: state.projects.filter((p) => p.status === 'Concluído').length,
    };
    return { avg, atLimit, unassignedCount, nearLimit, byStatus };
  }, [state]);

  const currentWeekEvents = useMemo(() => {
    const { startDate, endDate } = getWeekBounds(0);
    return [...(state.weeklyEvents ?? [])]
      .filter((ev) => ev.date >= startDate && ev.date <= endDate)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [state.weeklyEvents]);

  const roleCategoryStats = useMemo(() => {
    return ROLE_CATEGORIES.map((roleCategory) => {
      const count = state.members.filter((m) => (m.roleCategory ?? 'Dev') === roleCategory).length;
      const pct = state.members.length > 0 ? Math.round((count / state.members.length) * 100) : 0;
      return { roleCategory, count, pct };
    });
  }, [state.members]);

  const upcomingProjects = useMemo(() => {
    return [...state.projects]
      .filter((p) => p.status !== 'Concluído')
      .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
      .slice(0, 4);
  }, [state.projects]);

  const featuredSystems = useMemo(() => state.systems.slice(0, 6), [state.systems]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Navy-Blue Hero Banner matching GroupsView */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-52 h-52 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <Layers className="w-4 h-4" aria-hidden="true" />
              {t('dash.eyebrow')}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('dash.heroTitlePrefix')}{' '}
              <span className="text-[#0B1E3F] bg-white px-2.5 py-0.5 rounded-2xl inline-block shadow-sm">
                brisa<span className="text-[#FF5A00]">fólio</span>
              </span>
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed max-w-xl">
              {t('dash.heroDesc1')} <strong>{t('dash.heroDescGroup')}</strong>
              {t('dash.heroDesc2')} <strong>{t('dash.heroDescSystems')}</strong>{' '}
              {t('dash.heroDesc3')} <strong>{t('dash.heroDescLimit')}</strong>.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold shadow-[0_8px_20px_-6px_rgba(255,90,0,0.55)] transition-all"
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                {t('dash.openAnalytics')}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex sm:flex-row flex-col gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/20 rounded-3xl px-5 py-3.5 text-center min-w-[136px] transition-colors"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-100">
                {t('dash.activeGroups')}
              </div>
              <div className="font-display text-2xl font-bold text-white mt-0.5 tabular-nums">
                {state.groups.length}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="bg-white hover:bg-[#FFF3EB] text-[#0B1E3F] rounded-3xl px-5 py-3.5 text-center shadow-lg min-w-[136px] transition-colors"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#E64D00]">
                {t('dash.users')}
              </div>
              <div className="font-display text-2xl font-bold text-[#0B1E3F] mt-0.5 tabular-nums">
                {state.members.length}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Smart 100% Capacity Alert */}
      {stats.nearLimit.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-r from-[#FFF3EB] via-[#FFF9F5] to-[#FFF3EB] border border-[#FFD9C2] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF5A00] to-[#E64D00] text-white flex items-center justify-center shrink-0 shadow-sm">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0B1E3F]">
                {t('dash.alertTitle')}
              </h3>
              <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                {stats.nearLimit
                  .map((m) => `${m.name} (${getMemberTotalAllocation(state.projects, m.id)}%)`)
                  .join(', ')}{' '}
                {t('dash.alertSuffix')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('allocation')}
            className="px-4 py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold transition-colors shrink-0 shadow-sm"
          >
            {t('dash.manageAllocation')}
          </button>
        </div>
      )}

      {/* KPI Cards (balanced blue & orange matching GroupsView) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">{t('dash.kpiSystems')}</span>
            <div className="w-10 h-10 rounded-2xl bg-[#EEF4FC] text-[#1D549B] flex items-center justify-center">
              <Server className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="font-display text-3xl font-bold text-[#0B1E3F] tabular-nums">
            {state.systems.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('systems')}
            className="text-xs font-semibold text-[#1D549B] hover:text-[#FF5A00] mt-1 inline-flex items-center gap-1 transition-colors"
          >
            {t('app.openCatalog')} <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">{t('dash.kpiProjects')}</span>
            <div className="w-10 h-10 rounded-2xl bg-[#FFF3EB] text-[#E64D00] flex items-center justify-center">
              <FolderKanban className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="font-display text-3xl font-bold text-[#0B1E3F] tabular-nums">
            {state.projects.filter((p) => p.status !== 'Concluído').length}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {state.projects.length} {t('dash.kpiProjectsTotal')} ·{' '}
            <span className="font-semibold text-[#1D549B]">
              {stats.byStatus['Em andamento']} em andamento
            </span>{' '}
            · {stats.byStatus['Em revisão']} rev. · {stats.byStatus.Planejado} plan. ·{' '}
            {stats.byStatus.Concluído} concl.
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">{t('dash.kpiAvgAlloc')}</span>
            <div className="w-10 h-10 rounded-2xl bg-[#EEF4FC] text-[#0B1E3F] flex items-center justify-center">
              <Gauge className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-[#1D549B] tabular-nums">
              {stats.avg}%
            </span>
            <span className="text-xs font-semibold text-slate-400">/ 100%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full mt-2.5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#1D549B] to-[#FF5A00] rounded-full transition-all duration-500"
              style={{ width: `${Math.min(stats.avg, 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">{t('dash.kpiAtLimit')}</span>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="font-display text-3xl font-bold text-[#E64D00] tabular-nums">
            {stats.atLimit}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {t('dash.kpiUsersTotalPrefix')} {state.members.length} {t('dash.kpiUsersTotalSuffix')} ·{' '}
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="font-bold text-[#1D549B] hover:text-[#FF5A00] underline-offset-2 hover:underline"
            >
              {stats.unassignedCount} sem alocação (0%)
            </button>
          </p>
        </div>
      </div>

      {/* Main Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Capacidade da Equipe */}
        <div className="lg:col-span-2 bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1E3F]">
                {t('dash.teamCapacity')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('dash.teamCapacitySub')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('allocation')}
              className="text-xs font-bold text-[#FF5A00] hover:text-[#E64D00] flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              {t('app.viewAll')} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4">
            {state.members.slice(0, 7).map((m) => {
              const total = getMemberTotalAllocation(state.projects, m.id);
              const st = getStatusStyle(total);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onOpenMemberProfile(m.id)}
                  className="w-full text-left space-y-1.5 group rounded-2xl p-2 -mx-2 hover:bg-[#FFF3EB]/60 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MemberAvatar
                        member={m}
                        className="w-8 h-8 rounded-full text-[10px] shrink-0"
                      />
                      <span className="font-bold text-[#0B1E3F] group-hover:text-[#E64D00] transition-colors truncate">
                        {m.name}
                      </span>
                      <span className="text-slate-400 hidden sm:inline truncate">
                        · {m.roleCategory ?? 'Dev'}
                      </span>
                    </div>
                    <span className={`font-bold font-mono tabular-nums shrink-0 ${st.textColor}`}>
                      {total}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${st.barClass} rounded-full transition-all duration-500`}
                      style={{ width: `${Math.min(total, 100)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Side Column: Distribuição por Cargo & Resumo Semanal */}
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-[#0B1E3F] to-[#132F63] text-white rounded-[28px] shadow-[0_12px_28px_-8px_rgba(11,30,63,0.28)] p-6">
            <h2 className="font-display text-lg font-bold mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#FF7A2F]" aria-hidden="true" />
              {t('dash.roleCategoryDist')}
            </h2>
            <div className="space-y-2.5">
              {roleCategoryStats.map(({ roleCategory, count, pct }, idx) => {
                const barColors = [
                  'bg-[#FF5A00]',
                  'bg-[#60A5FA]',
                  'bg-emerald-400',
                  'bg-[#FF9F66]',
                  'bg-white',
                  'bg-sky-300',
                  'bg-amber-300',
                ];
                return (
                  <div key={roleCategory} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-200">{roleCategory}</span>
                      <span className="text-white font-bold tabular-nums">
                        {count} {t('dash.people')} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-gradient-to-br from-[#FFF3EB] to-[#FFE8D8]/60 rounded-[28px] border border-[#FFD9C2] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#E64D00] font-bold text-xs">
                <FileText className="w-4 h-4" aria-hidden="true" />
                {t('dash.weeklySummaryTitle')} ({currentWeekEvents.length})
              </div>
              <button
                type="button"
                onClick={() => onNavigate('weekly-summary')}
                className="text-xs font-bold text-[#FF5A00] hover:underline"
              >
                {t('app.viewAll')}
              </button>
            </div>

            {currentWeekEvents.length === 0 ? (
              <p className="text-xs text-slate-600">{t('dash.weeklySummaryEmpty')}</p>
            ) : (
              <div className="space-y-2.5">
                {currentWeekEvents.slice(0, 3).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onNavigate('weekly-summary')}
                    className="w-full text-left flex items-start justify-between gap-2.5 bg-white/95 hover:bg-white rounded-2xl px-3.5 py-2.5 border border-[#FFD9C2]/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1E3F] truncate">{ev.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {ev.category} · {formatShortDayMonth(ev.date)}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold shrink-0 px-2 py-0.5 rounded-full ${
                        ev.impact === 'Atenção'
                          ? 'bg-rose-100 text-rose-700'
                          : ev.impact === 'Positivo'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {ev.impact}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onNavigate('weekly-summary')}
              className="w-full py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold transition-all shadow-sm"
            >
              {t('dash.openWeeklySummary')}
            </button>
          </div>
        </div>
      </div>

      {/* Próximos Períodos de Entrega com Logo */}
      {upcomingProjects.length > 0 && (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1E3F]">
                {t('dash.upcomingDeadlines')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('dash.upcomingDeadlinesSub')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-bold text-[#FF5A00] hover:text-[#E64D00] flex items-center gap-1 whitespace-nowrap"
            >
              {t('app.viewProjects')} <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {upcomingProjects.map((p) => {
              const d = getDeadlineInfo(p.dueDate, p.status);
              const grp = state.groups.find((g) => g.id === p.groupId);
              const systems = p.systems ?? [];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="text-left rounded-3xl p-4 bg-[#FAFBFD] hover:bg-[#FFF3EB]/70 border border-[#E2E8F2] hover:border-[#FF5A00]/60 transition-all flex flex-col justify-between gap-3 group"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProjectLogoBadge logo={p.logo} title={p.title} tags={p.tags} size="sm" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0B1E3F] group-hover:text-[#E64D00] truncate transition-colors">
                          {p.title}
                        </p>
                        <p className="text-[11px] font-medium text-[#E64D00] truncate">
                          {grp?.name ?? t('dash.noGroup')}
                        </p>
                      </div>
                    </div>
                    {systems.length > 0 && (
                      <p className="text-[11px] text-slate-600 truncate">
                        {t('dash.systemsLabel')}{' '}
                        <span className="font-semibold text-[#0B1E3F]">{systems.join(' · ')}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span className={`text-[11px] font-bold tabular-nums ${d.textClass}`}>
                      {formatShortDayMonth(p.startDate)} – {formatDateBR(p.dueDate)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${d.badgeClass}`}
                    >
                      {d.shortLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sistemas Integrados Quick Links Strip */}
      {featuredSystems.length > 0 && (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B1E3F] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
                {t('dash.kpiSystems')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('dash.integratedSystemsSub')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('systems')}
              className="text-xs font-bold text-[#FF5A00] hover:text-[#E64D00] flex items-center gap-1 whitespace-nowrap"
            >
              {t('app.viewAll')} ({state.systems.length}) <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {featuredSystems.map((sys) => {
              const safeUrl = normalizeSystemUrl(sys.url);
              return (
                <a
                  key={sys.id}
                  href={safeUrl || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAFBFD] hover:bg-[#FF5A00] text-[#0B1E3F] hover:text-white border border-[#E2E8F2] hover:border-[#FF5A00] shadow-sm transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#FFF3EB] group-hover:bg-white/20 text-[#E64D00] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <Server className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{sys.name}</p>
                      <p className="text-[10px] text-slate-500 group-hover:text-orange-100 truncate">
                        {sys.category} · {sys.status}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#E64D00] group-hover:text-white shrink-0" />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
