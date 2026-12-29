import { AlertTriangle, ArrowRight, FolderKanban, Gauge, Layers, ShieldAlert } from 'lucide-react';
import type { AppRoute, PortfolioSnapshot } from '../types';
import { usePreferences } from '../context/PreferencesContext';

interface OverviewViewProps {
  portfolio: PortfolioSnapshot;
  onNavigate: (route: AppRoute) => void;
  onSelectMember: (memberId: string) => void;
}

export function OverviewView({ portfolio, onNavigate, onSelectMember }: OverviewViewProps) {
  const { t } = usePreferences();

  const activeGroups = portfolio.groups.filter((g) => g.status === 'Ativa').length;
  const activeProjects = portfolio.projects.filter((p) => p.status !== 'Concluído' && p.status !== 'Pausado').length;
  const capacityList = portfolio.memberCapacity;
  const avgAlloc =
    capacityList.length > 0
      ? Math.round(capacityList.reduce((acc, m) => acc + Number(m.totalPct), 0) / capacityList.length)
      : 0;
  const nearLimit = capacityList.filter((m) => Number(m.totalPct) >= 90);
  const atLimitCount = capacityList.filter((m) => Number(m.totalPct) >= 100).length;

  const unallocatedCount = capacityList.filter((m) => Number(m.totalPct) === 0).length;

  const ROLE_CATEGORIES = ['PO', 'Dev', 'QA', 'DB', 'Tech Lead', 'Gestor', 'Governança'];
  const roleDistribution = ROLE_CATEGORIES.map((roleCategory) => {
    const membersInRole = capacityList.filter((m) => m.roleCategory === roleCategory);
    const totalPct = membersInRole.reduce((acc, m) => acc + Number(m.totalPct), 0);
    return {
      roleCategory,
      count: membersInRole.length,
      fte: (totalPct / 100).toFixed(1),
      avg: membersInRole.length > 0 ? Math.round(totalPct / membersInRole.length) : 0,
    };
  });

  const topMembers = [...capacityList].sort((a, b) => Number(b.totalPct) - Number(a.totalPct)).slice(0, 8);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Banner matching brisafólio navy & orange identity */}
      <section className="rounded-2xl p-6 sm:p-8 bg-gradient-to-br from-[#FF5A00] via-[#D94D0C] to-[#0B1E3F] text-white shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-white/85 tracking-wide">
              {t('Portfólio Executivo · Gestão de Squads', 'Executive Portfolio · Squad Management', 'Portafolio Ejecutivo · Gestión de Squads')}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight text-balance">
              {t(
                'Gestão unificada de squads e capacidade no brisafólio',
                'Unified squad and capacity management in brisafólio',
                'Gestión unificada de squads y capacidad en brisafólio',
              )}
            </h1>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed max-w-xl">
              {t(
                'Acompanhe projetos por grupo responsável, gerencie tarefas, acesse sistemas integrados e garanta o limite rígido de 100% de alocação.',
                'Track projects by owning group, manage tasks, access integrated systems, and enforce the strict 100% allocation cap.',
                'Sigue proyectos por grupo responsable, gestiona tareas, accede a sistemas integrados y garantiza el límite del 100% de asignación.',
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl bg-white/15 backdrop-blur-sm px-5 py-4 min-w-[130px]">
              <p className="text-xs font-semibold text-white/80">{t('Grupos ativos', 'Active groups', 'Grupos activos')}</p>
              <p className="text-3xl font-extrabold mt-1 tabular-nums">{activeGroups}</p>
            </div>
            <div className="rounded-xl bg-white text-[#0B1E3F] px-5 py-4 min-w-[130px]">
              <p className="text-xs font-semibold text-[#FF5A00]">{t('Integrantes', 'Members', 'Integrantes')}</p>
              <p className="text-3xl font-extrabold mt-1 tabular-nums">{portfolio.members.length}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Alert Strip */}
      {nearLimit.length > 0 && (
        <section className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#FFD9C2] dark:border-[#6B3216] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#FFF3EB] dark:bg-[#2B1811] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-[#FF5A00]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0B1E3F] dark:text-white">
                {t('Atenção à capacidade máxima (100%)', 'Approaching maximum capacity (100%)', 'Atención a la capacidad máxima (100%)')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                {nearLimit
                  .slice(0, 4)
                  .map((m) => `${m.name} (${m.totalPct}%)`)
                  .join(', ')}
                {nearLimit.length > 4 ? ` e mais ${nearLimit.length - 4}` : ''} está(ão) próximo(s) ou no limite de 100%.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('manager')}
            className="px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            {t('Gerenciar alocação', 'Manage allocation', 'Gestionar asignación')}
          </button>
        </section>
      )}

      {/* 4-column KPI Strip */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('systems')}
          className="text-left rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 hover:border-[#FF5A00]/60 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#E64D00] dark:text-[#FF8A47]">
              {t('Sistemas integrados', 'Integrated systems', 'Sistemas integrados')}
            </span>
            <Layers className="w-4 h-4 text-[#FF5A00]" />
          </div>
          <p className="text-3xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">
            {portfolio.systems.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 inline-flex items-center gap-1">
            {t('Abrir catálogo', 'Open catalog', 'Abrir catálogo')}
            <ArrowRight className="w-3.5 h-3.5" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="text-left rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 hover:border-[#1D549B]/60 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('Projetos ativos', 'Active projects', 'Proyectos activos')}
            </span>
            <FolderKanban className="w-4 h-4 text-[#1D549B] dark:text-[#7CB0F0]" />
          </div>
          <p className="text-3xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">{activeProjects}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {portfolio.projects.length} {t('projetos no portfólio total', 'projects in total portfolio', 'proyectos en el portafolio total')}
          </p>
        </button>

        <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('Alocação média', 'Average allocation', 'Asignación media')}
            </span>
            <Gauge className="w-4 h-4 text-[#FF5A00]" />
          </div>
          <p className="text-3xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">
            {avgAlloc}% <span className="text-sm font-medium text-slate-400">/100%</span>
          </p>
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#132544] mt-3 overflow-hidden">
            <div className="h-full bg-[#FF5A00]" style={{ width: `${Math.min(100, avgAlloc)}%` }} />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('manager')}
          className="text-left rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 hover:border-rose-400 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('No limite (100%)', 'At limit (100%)', 'Al límite (100%)')}
            </span>
            <ShieldAlert className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-3xl font-extrabold text-[#FF5A00] tabular-nums">{atLimitCount}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            De {portfolio.members.length} ·{' '}
            <span className="font-semibold text-[#1D549B] dark:text-[#7CB0F0]">
              {unallocatedCount} sem alocação (0%)
            </span>
          </p>
        </button>
      </section>

      {/* Bottom Split: Capacity List & Shift Distribution */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white">
                {t('Capacidade da Equipe', 'Team Capacity', 'Capacidad del Equipo')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('Limite rígido de 100% por integrante validado automaticamente.', 'Strict 100% per-member cap enforced automatically.', 'Límite estricto del 100% por integrante validado automáticamente.')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="text-xs font-semibold text-[#FF5A00] hover:underline whitespace-nowrap"
            >
              {t('Ver todos →', 'View all →', 'Ver todos →')}
            </button>
          </div>

          <div className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454]">
            {topMembers.map((m) => {
              const pct = Number(m.totalPct);
              return (
                <button
                  key={m.memberId}
                  type="button"
                  onClick={() => onSelectMember(m.memberId)}
                  className="w-full py-3 flex items-center gap-4 text-left hover:bg-[#F8FAFC] dark:hover:bg-[#132544]/60 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0B1E3F] dark:text-white truncate">{m.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {m.role} · {m.roleCategory} · {m.projectCount} projeto(s)
                    </p>
                  </div>
                  <div className="w-32 sm:w-44 h-2 rounded-full bg-slate-100 dark:bg-[#132544] overflow-hidden shrink-0">
                    <div
                      className={`h-full ${
                        pct >= 100 ? 'bg-rose-500' : pct >= 85 ? 'bg-[#FF5A00]' : 'bg-[#1D549B]'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  <span
                    className={`w-12 text-right text-sm font-bold tabular-nums shrink-0 ${
                      pct >= 100 ? 'text-rose-600 dark:text-rose-400' : 'text-[#0B1E3F] dark:text-white'
                    }`}
                  >
                    {pct}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl bg-[#0B1E3F] text-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold">{t('Distribuição por Cargo', 'Role Distribution', 'Distribución por Cargo')}</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {t('Dedicação consolidada em FTE por categoria de atuação.', 'Consolidated FTE dedication by role category.', 'Dedicación consolidada en FTE por categoría de cargo.')}
            </p>

            <div className="mt-5 space-y-3.5">
              {roleDistribution.map((r) => (
                <div key={r.roleCategory}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-semibold">{r.roleCategory}</span>
                    <span className="text-xs text-slate-300 tabular-nums">
                      {r.count} pessoas · {r.fte} FTE
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div className="h-full bg-[#FF5A00]" style={{ width: `${Math.min(100, r.avg)}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {unallocatedCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('members')}
                className="mt-4 w-full text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-slate-200 tabular-nums transition-colors"
              >
                Sem alocação (0%): <strong className="text-white">{unallocatedCount} integrante(s)</strong> →
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="mt-6 w-full py-2.5 px-4 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-semibold transition-colors"
          >
            {t('Abrir Dashboard Analítico', 'Open Analytics Dashboard', 'Abrir Panel Analítico')}
          </button>
        </div>
      </section>
    </div>
  );
}
