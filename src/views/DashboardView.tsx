import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { Download } from 'lucide-react';
import type { PortfolioSnapshot } from '../types';
import { api } from '../api';

interface DashboardViewProps {
  portfolio: PortfolioSnapshot;
  isGestor: boolean;
  onSelectMember: (memberId: string) => void;
}

const STATUS_COLORS: Record<string, string> = {
  'Em andamento': '#FF5A00',
  'Em revisão': '#1D549B',
  Concluído: '#16A34A',
  Planejado: '#64748B',
  Pausado: '#D97706',
};

export function DashboardView({ portfolio, isGestor, onSelectMember }: DashboardViewProps) {
  const [groupFilter, setGroupFilter] = useState('all');
  const [roleCategoryFilter, setRoleCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [exportErr, setExportErr] = useState<string | null>(null);

  const filteredProjects = useMemo(() => {
    return portfolio.projects.filter((p) => {
      if (groupFilter !== 'all' && p.groupId !== groupFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      return true;
    });
  }, [portfolio.projects, groupFilter, statusFilter]);

  const unallocatedCount = useMemo(() => {
    return portfolio.memberCapacity.filter(
      (m) => Number(m.totalPct) === 0 && (roleCategoryFilter === 'all' || m.roleCategory === roleCategoryFilter),
    ).length;
  }, [portfolio.memberCapacity, roleCategoryFilter]);

  const memberBarData = useMemo(() => {
    const projectIds = new Set(filteredProjects.map((p) => p.id));
    return portfolio.members
      .filter((m) => roleCategoryFilter === 'all' || m.roleCategory === roleCategoryFilter)
      .map((m) => {
        const total = portfolio.projects
          .filter((p) => projectIds.has(p.id))
          .reduce((sum, p) => sum + (p.allocations.find((a) => a.memberId === m.id)?.pct ?? 0), 0);
        return {
          memberId: m.id,
          name: m.name.split(' ')[0],
          fullName: m.name,
          pct: total,
        };
      })
      .filter((x) => x.pct > 0)
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 12);
  }, [portfolio.members, portfolio.projects, filteredProjects, roleCategoryFilter]);

  const statusPieData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of filteredProjects) {
      counts.set(p.status, (counts.get(p.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredProjects]);

  const projectFteData = useMemo(() => {
    return filteredProjects
      .map((p) => {
        const pct = p.allocations.reduce((sum, a) => sum + a.pct, 0);
        return { name: p.title.slice(0, 20), fte: Number((pct / 100).toFixed(2)), progress: p.progress };
      })
      .sort((a, b) => b.fte - a.fte)
      .slice(0, 10);
  }, [filteredProjects]);

  const totalFte = projectFteData.reduce((s, p) => s + p.fte, 0).toFixed(1);

  const handleExportCsv = async () => {
    setExportErr(null);
    try {
      await api.downloadCsv();
    } catch {
      setExportErr('Não foi possível baixar o CSV agora.');
    }
  };

  const handleExportJson = async () => {
    setExportErr(null);
    try {
      await api.downloadJson();
    } catch {
      setExportErr('Não foi possível baixar o backup JSON.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">
            Dashboard Analítico
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Indicadores consolidados de capacidade e entregas (clique em uma barra para abrir o integrante).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#0D1B32] text-sm font-semibold text-[#0B1E3F] dark:text-white hover:bg-[#F4F7FC] dark:hover:bg-[#193156]"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          {isGestor && (
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B1E3F] dark:bg-[#FF5A00] text-white text-sm font-semibold"
            >
              <Download className="w-4 h-4" />
              Backup JSON
            </button>
          )}
        </div>
      </div>

      {exportErr && (
        <p className="text-sm text-rose-600 dark:text-rose-400">{exportErr}</p>
      )}

      {/* Cross-Filters */}
      <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-4 flex flex-wrap items-center gap-3">
        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          aria-label="Filtrar por grupo"
          className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
        >
          <option value="all">Todos os grupos</option>
          {portfolio.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>

        <select
          value={roleCategoryFilter}
          onChange={(e) => setRoleCategoryFilter(e.target.value)}
          aria-label="Filtrar por cargo"
          className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
        >
          <option value="all">Todos os cargos</option>
          <option value="PO">PO</option>
          <option value="Dev">Dev</option>
          <option value="QA">QA</option>
          <option value="DB">DB</option>
          <option value="Tech Lead">Tech Lead</option>
          <option value="Gestor">Gestor</option>
          <option value="Governança">Governança</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filtrar por status"
          className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
        >
          <option value="all">Todos os status</option>
          <option value="Planejado">Planejado</option>
          <option value="Em andamento">Em andamento</option>
          <option value="Em revisão">Em revisão</option>
          <option value="Pausado">Pausado</option>
          <option value="Concluído">Concluído</option>
        </select>

        <span className="ml-auto text-sm text-slate-600 dark:text-slate-300 tabular-nums">
          {filteredProjects.length} projeto(s) · {totalFte} FTE · {unallocatedCount} sem alocação (0%)
        </span>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white mb-1">Carga por integrante (%)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Top 12 alocados no recorte selecionado.</p>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberBarData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F2" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(val) => [`${String(val)}%`, 'Alocação']}
                  labelFormatter={(_, payload) => (payload?.[0]?.payload?.fullName as string) || ''}
                />
                <Bar
                  dataKey="pct"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as { memberId?: string } | undefined;
                    if (payload?.memberId) onSelectMember(payload.memberId);
                  }}
                >
                  {memberBarData.map((entry) => (
                    <Cell
                      key={entry.memberId}
                      fill={entry.pct >= 100 ? '#DC2626' : entry.pct >= 80 ? '#FF5A00' : '#1D549B'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white mb-1">Status dos projetos</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Distribuição no recorte atual.</p>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusPieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {statusPieData.map((entry) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748B'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {statusPieData.map((entry) => (
              <div key={entry.name} className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span
                    className="w-2.5 h-2.5 rounded-sm inline-block"
                    style={{ backgroundColor: STATUS_COLORS[entry.name] || '#64748B' }}
                  />
                  {entry.name}
                </span>
                <span className="font-bold text-[#0B1E3F] dark:text-white tabular-nums">{entry.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-12 rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white mb-1">Capacidade alocada por projeto (FTE)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">1,0 FTE equivale a 100% de uma pessoa dedicada.</p>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectFteData} margin={{ top: 8, right: 16, left: -10, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F2" />
                <XAxis dataKey="name" angle={-15} textAnchor="end" height={60} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => [`${String(val)} FTE`, 'Capacidade']} />
                <Bar dataKey="fte" fill="#1D549B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
