import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Gauge,
  Layers,
  RotateCcw,
  Server,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  BrisafolioState,
  Department,
  ProjectStatus,
  RoleCategory,
} from '../../types/brisafolio';
import { DEPARTMENTS, ROLE_CATEGORIES } from '../../data/brisafolioData';
import {
  getDeadlineInfo,
  getMemberProjects,
  getMemberTotalAllocation,
  getStatusStyle,
  MAX_ALLOCATION,
} from '../../utils/brisafolio';
import { MemberAvatar } from '../MemberAvatar';
import { usePreferences } from '../../context/PreferencesContext';

interface AnalyticsDashboardViewProps {
  state: BrisafolioState;
  onOpenMemberProfile: (memberId: string) => void;
  onOpenGroupDetail: (groupId: string) => void;
  onManageAllocation: (memberId: string) => void;
  onNotify?: (text: string) => void;
}

type CapacityFilter = 'all' | 'unassigned' | 'free' | 'balanced' | 'limit';
type SortKey = 'pct-desc' | 'pct-asc' | 'name' | 'projects';

const STATUS_COLORS: Record<ProjectStatus, string> = {
  Planejado: '#3B76BF',
  'Em andamento': '#FF5A00',
  'Em revisão': '#1D549B',
  Concluído: '#10B981',
};

const PROJECT_STATUSES: ProjectStatus[] = [
  'Planejado',
  'Em andamento',
  'Em revisão',
  'Concluído',
];

function getBarColor(pct: number): string {
  if (pct >= 100) return '#E11D48'; // rose-600
  if (pct >= 70) return '#FF5A00'; // logo orange
  return '#1D549B'; // logo blue
}

export const AnalyticsDashboardView: React.FC<AnalyticsDashboardViewProps> = ({
  state,
  onOpenMemberProfile,
  onOpenGroupDetail,
  onManageAllocation,
  onNotify,
}) => {
  const { t, tProjectStatus } = usePreferences();
  const [groupFilter, setGroupFilter] = useState<'all' | string>('all');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [roleCategoryFilter, setRoleCategoryFilter] = useState<'all' | RoleCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [capacityFilter, setCapacityFilter] = useState<CapacityFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('pct-desc');

  const hasActiveFilters =
    groupFilter !== 'all' ||
    deptFilter !== 'all' ||
    roleCategoryFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setGroupFilter('all');
    setDeptFilter('all');
    setRoleCategoryFilter('all');
    setStatusFilter('all');
    setCapacityFilter('all');
  };

  /* -------------------- Filtered Core Data -------------------- */
  const filteredProjects = useMemo(() => {
    return state.projects.filter((p) => {
      if (groupFilter !== 'all' && p.groupId !== groupFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      return true;
    });
  }, [state.projects, groupFilter, statusFilter]);

  const filteredMembers = useMemo(() => {
    const memberIdsInGroup =
      groupFilter === 'all'
        ? null
        : (() => {
            const set = new Set<string>();
            const grp = state.groups.find((g) => g.id === groupFilter);
            if (grp) set.add(grp.leadId);
            for (const p of state.projects) {
              if (p.groupId === groupFilter) {
                for (const al of p.allocations) set.add(al.memberId);
              }
            }
            return set;
          })();

    return state.members.filter((m) => {
      if (memberIdsInGroup && !memberIdsInGroup.has(m.id)) return false;
      if (deptFilter !== 'all' && m.department !== deptFilter) return false;
      if (roleCategoryFilter !== 'all' && (m.roleCategory ?? 'Dev') !== roleCategoryFilter) return false;
      return true;
    });
  }, [state.members, state.groups, state.projects, groupFilter, deptFilter, roleCategoryFilter]);

  /* -------------------- Dynamic KPIs -------------------- */
  const kpis = useMemo(() => {
    const totals = filteredMembers.map((m) => getMemberTotalAllocation(state.projects, m.id));
    const allocatedPctSum = totals.reduce((a, b) => a + b, 0);
    const allocatedFte = allocatedPctSum / 100;
    const totalFte = filteredMembers.length;
    const avgAlloc = totals.length > 0 ? Math.round(allocatedPctSum / totals.length) : 0;
    const freeFte =
      totals.reduce((sum, t) => sum + Math.max(0, MAX_ALLOCATION - t), 0) / 100;
    const atLimit = totals.filter((t) => t >= 100).length;
    const overLimitMembers = filteredMembers
      .map((m) => ({ member: m, total: getMemberTotalAllocation(state.projects, m.id) }))
      .filter((x) => x.total > MAX_ALLOCATION)
      .sort((a, b) => b.total - a.total);
    const highRisk = totals.filter((t) => t >= 85).length;
    const unassignedCount = totals.filter((t) => t === 0).length;
    const avgProgress =
      filteredProjects.length > 0
        ? Math.round(
            filteredProjects.reduce((sum, p) => sum + p.progress, 0) / filteredProjects.length
          )
        : 0;
    const overdueProjects = filteredProjects.filter((p) => {
      const info = getDeadlineInfo(p.dueDate, p.status);
      return p.status !== 'Concluído' && info.isOverdue;
    }).length;
    const urgentProjects = filteredProjects.filter((p) => {
      const info = getDeadlineInfo(p.dueDate, p.status);
      return p.status !== 'Concluído' && !info.isOverdue && info.daysRemaining <= 25;
    }).length;

    const activeSquads = state.groups.filter((g) => (g.status ?? 'Ativa') === 'Ativa').length;
    const pausedSquads = state.groups.filter((g) => g.status === 'Pausada').length;
    const closedSquads = state.groups.filter((g) => g.status === 'Encerrada').length;

    let tasksTotal = 0;
    let tasksDone = 0;
    let tasksDoing = 0;
    let tasksTodo = 0;
    filteredProjects.forEach((p) => {
      (p.tasks ?? []).forEach((task) => {
        tasksTotal += 1;
        if (task.status === 'Concluída') tasksDone += 1;
        else if (task.status === 'Em andamento') tasksDoing += 1;
        else tasksTodo += 1;
      });
    });

    const sysActive = state.systems.filter((s) => s.status === 'Ativo').length;
    const sysEvolving = state.systems.filter((s) => s.status === 'Em evolução').length;
    const sysHomolog = state.systems.filter((s) => s.status === 'Homologação').length;

    return {
      avgAlloc,
      allocatedFte,
      totalFte,
      freeFte,
      atLimit,
      overLimitMembers,
      highRisk,
      unassignedCount,
      avgProgress,
      overdueProjects,
      urgentProjects,
      activeSquads,
      pausedSquads,
      closedSquads,
      tasksTotal,
      tasksDone,
      tasksDoing,
      tasksTodo,
      sysActive,
      sysEvolving,
      sysHomolog,
    };
  }, [filteredMembers, filteredProjects, state.projects, state.groups, state.systems]);

  /* -------------------- Chart Datasets -------------------- */
  const memberChartData = useMemo(() => {
    return filteredMembers
      .map((m) => {
        const total = getMemberTotalAllocation(state.projects, m.id);
        return {
          id: m.id,
          shortName: m.name.split(' ')[0],
          fullName: m.name,
          role: m.role,
          department: m.department,
          pct: total,
          free: Math.max(0, 100 - total),
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [filteredMembers, state.projects]);

  const statusChartData = useMemo(() => {
    const baseProjects =
      groupFilter === 'all'
        ? state.projects
        : state.projects.filter((p) => p.groupId === groupFilter);
    return PROJECT_STATUSES.map((st) => ({
      name: st,
      value: baseProjects.filter((p) => p.status === st).length,
      color: STATUS_COLORS[st],
    })).filter((d) => d.value > 0);
  }, [state.projects, groupFilter]);

  const groupChartData = useMemo(() => {
    return state.groups.map((g) => {
      const projs = state.projects.filter(
        (p) => p.groupId === g.id && (statusFilter === 'all' || p.status === statusFilter)
      );
      const totalFte =
        Math.round(
          (projs.reduce((sum, p) => sum + p.allocations.reduce((s, a) => s + a.pct, 0), 0) /
            100) *
            10
        ) / 10;
      const memberSet = new Set<string>([g.leadId]);
      projs.forEach((p) => p.allocations.forEach((a) => memberSet.add(a.memberId)));
      return {
        id: g.id,
        name: g.name.length > 16 ? `${g.name.slice(0, 15)}…` : g.name,
        fullName: g.name,
        fte: totalFte,
        projetos: projs.length,
        pessoas: memberSet.size,
      };
    });
  }, [state.groups, state.projects, statusFilter]);

  const deptChartData = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const members = state.members.filter(
        (m) => m.department === dept && (roleCategoryFilter === 'all' || (m.roleCategory ?? 'Dev') === roleCategoryFilter)
      );
      const avg =
        members.length > 0
          ? Math.round(
              members.reduce((sum, m) => sum + getMemberTotalAllocation(state.projects, m.id), 0) /
                members.length
            )
          : 0;
      const freeFte =
        Math.round(
          (members.reduce(
            (sum, m) => sum + Math.max(0, 100 - getMemberTotalAllocation(state.projects, m.id)),
            0
          ) /
            100) *
            10
        ) / 10;
      return {
        name: dept === 'Produto & Gestão' ? 'Produto' : dept === 'Dados & Analytics' ? 'Dados' : dept === 'Desenvolvimento' ? 'Dev' : dept === 'Infraestrutura' ? 'Infra' : dept,
        fullName: dept,
        media: avg,
        livre: freeFte,
        pessoas: members.length,
      };
    }).filter((d) => d.pessoas > 0);
  }, [state.members, state.projects, roleCategoryFilter]);

  const projectProgressData = useMemo(() => {
    return [...filteredProjects]
      .sort((a, b) => a.progress - b.progress)
      .map((p) => {
        const d = getDeadlineInfo(p.dueDate, p.status);
        return {
          id: p.id,
          name: p.title.length > 18 ? `${p.title.slice(0, 17)}…` : p.title,
          fullName: p.title,
          progresso: p.progress,
          status: p.status,
          prazo: d.shortLabel,
          color: STATUS_COLORS[p.status],
        };
      });
  }, [filteredProjects]);

  const roleCategoryChartData = useMemo(() => {
    const colors: Record<RoleCategory, string> = {
      PO: '#FF5A00',
      Dev: '#1D549B',
      QA: '#10B981',
      DB: '#0EA5E9',
      'Tech Lead': '#0B1E3F',
      Gestor: '#8B5CF6',
      Governança: '#F59E0B',
    };
    return ROLE_CATEGORIES.map((cat) => {
      const mems = state.members.filter((m) => {
        if ((m.roleCategory ?? 'Dev') !== cat) return false;
        if (deptFilter !== 'all' && m.department !== deptFilter) return false;
        return true;
      });
      const avgPct =
        mems.length > 0
          ? Math.round(
              mems.reduce((s, m) => s + getMemberTotalAllocation(state.projects, m.id), 0) /
                mems.length
            )
          : 0;
      const freeCount = mems.filter(
        (m) => getMemberTotalAllocation(state.projects, m.id) === 0
      ).length;
      return {
        category: cat,
        pessoas: mems.length,
        media: avgPct,
        livres: freeCount,
        color: colors[cat],
      };
    }).filter((d) => d.pessoas > 0);
  }, [state.members, state.projects, deptFilter]);

  const priorityChartData = useMemo(() => {
    return (
      [
        { name: 'Alta', color: '#E11D48' },
        { name: 'Média', color: '#FF5A00' },
        { name: 'Baixa', color: '#1D549B' },
      ] as const
    ).map((item) => ({
      name: item.name,
      value: filteredProjects.filter((p) => (p.priority ?? 'Média') === item.name).length,
      color: item.color,
    }));
  }, [filteredProjects]);

  const atRiskProjects = useMemo(() => {
    return filteredProjects
      .filter((p) => p.status !== 'Concluído')
      .map((p) => {
        const deadline = getDeadlineInfo(p.dueDate, p.status);
        const fte = p.allocations.reduce((s, a) => s + a.pct, 0) / 100;
        const group = state.groups.find((g) => g.id === p.groupId);
        const isRisk =
          deadline.isOverdue ||
          (deadline.daysRemaining <= 25 && p.progress < 80) ||
          ((p.priority ?? 'Média') === 'Alta' && p.allocations.length < 3);
        return { project: p, deadline, fte, group, isRisk };
      })
      .filter((x) => x.isRisk)
      .sort((a, b) => a.deadline.daysRemaining - b.deadline.daysRemaining)
      .slice(0, 6);
  }, [filteredProjects, state.groups]);

  const topSkills = useMemo(() => {
    const counts = new Map<string, number>();
    filteredMembers.forEach((m) => {
      m.skills.forEach((sk) => {
        const clean = sk.trim();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [filteredMembers]);

  const unassignedMembers = useMemo(() => {
    return filteredMembers
      .filter((m) => getMemberTotalAllocation(state.projects, m.id) === 0)
      .slice(0, 8);
  }, [filteredMembers, state.projects]);

  /* -------------------- Actionable Capacity Table -------------------- */
  const tableRows = useMemo(() => {
    const rows = filteredMembers.map((m) => {
      const totalPct = getMemberTotalAllocation(state.projects, m.id);
      const projList = getMemberProjects(state.projects, m.id);
      const groupNames = Array.from(
        new Set(
          [
            ...state.groups.filter((g) => g.leadId === m.id).map((g) => g.name),
            ...projList
              .map(({ project }) => state.groups.find((g) => g.id === project.groupId)?.name)
              .filter((x): x is string => Boolean(x)),
          ]
        )
      );
      return {
        member: m,
        totalPct,
        freePct: Math.max(0, 100 - totalPct),
        projectCount: projList.length,
        groupNames,
      };
    });

    const filtered = rows.filter((r) => {
      if (capacityFilter === 'unassigned') return r.totalPct === 0;
      if (capacityFilter === 'free') return r.totalPct < 70;
      if (capacityFilter === 'balanced') return r.totalPct >= 70 && r.totalPct < 100;
      if (capacityFilter === 'limit') return r.totalPct >= 100;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortKey === 'pct-desc') return b.totalPct - a.totalPct;
      if (sortKey === 'pct-asc') return a.totalPct - b.totalPct;
      if (sortKey === 'projects') return b.projectCount - a.projectCount;
      return a.member.name.localeCompare(b.member.name);
    });

    return filtered;
  }, [filteredMembers, state.projects, state.groups, capacityFilter, sortKey]);

  /* -------------------- Real CSV Export -------------------- */
  const handleExportCsv = () => {
    const headers = [
      'Nome',
      'Cargo',
      'Area',
      'Categoria',
      'Alocacao (%)',
      'Saldo Livre (%)',
      'Projetos',
      'Grupos',
    ];
    const escapeCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csvLines = [
      headers.map(escapeCell).join(';'),
      ...tableRows.map((r) =>
        [
          r.member.name,
          r.member.role,
          r.member.department,
          r.member.roleCategory ?? 'Dev',
          r.totalPct,
          r.freePct,
          r.projectCount,
          r.groupNames.join(' | ') || '—',
        ]
          .map(escapeCell)
          .join(';')
      ),
    ];
    const blob = new Blob([`\uFEFF${csvLines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `brisafolio-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.(t('ana.csvDone'));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Navy-Blue Executive Hero */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-52 h-52 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              {t('ana.eyebrow')}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('ana.heroTitle')}
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              {t('ana.heroDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                {t('app.clearFilters')}
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-xs sm:text-sm font-bold shadow-[0_10px_24px_-6px_rgba(255,90,0,0.45)] transition-all"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {t('ana.exportCsv')}
            </button>
          </div>
        </div>
      </div>

      {/* Live Interactive Filters Toolbar */}
      <div className="bg-white rounded-[28px] border border-[#DCE7F6] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D549B] shrink-0">
            <Filter className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              aria-label={t('ana.group')}
              className="px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="all">{t('ana.allGroups')} ({state.groups.length})</option>
              {state.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as 'all' | Department)}
              aria-label={t('ana.area')}
              className="px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="all">{t('ana.allAreas')}</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={roleCategoryFilter}
              onChange={(e) => setRoleCategoryFilter(e.target.value as 'all' | RoleCategory)}
              aria-label={t('ana.roleCategory')}
              className="px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="all">{t('ana.allRoleCategories')}</option>
              {ROLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
              aria-label={t('ana.projectStatus')}
              className="px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="all">{t('ana.allStatuses')}</option>
              {PROJECT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {tProjectStatus(st)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Live KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5">
        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t('ana.kpiAvgAlloc')}</span>
            <div className="w-10 h-10 rounded-2xl bg-[#EEF4FC] text-[#1D549B] flex items-center justify-center">
              <Gauge className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-[#0B1E3F] tabular-nums">
              {kpis.avgAlloc}%
            </span>
            <span className="text-xs font-semibold text-slate-400">/ 100%</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {filteredMembers.length} {t('dash.people')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCapacityFilter('unassigned');
            document.getElementById('capacity-table')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className={`text-left bg-white rounded-3xl p-5 border shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] transition-all ${
            capacityFilter === 'unassigned'
              ? 'border-[#1D549B] ring-2 ring-[#1D549B]/20'
              : 'border-[#C9DCF3] hover:border-[#1D549B]'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Sem alocação (0%)</span>
            <div className="w-10 h-10 rounded-2xl bg-sky-50 text-[#1D549B] flex items-center justify-center">
              <UserMinus className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="font-display text-3xl font-bold text-[#1D549B] tabular-nums">
            {kpis.unassignedCount}
          </div>
          <p className="text-xs text-[#1D549B] font-semibold mt-1">
            Ver pessoas livres →
          </p>
        </button>

        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t('ana.kpiFreeCap')}</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <UserCheck className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="font-display text-3xl font-bold text-emerald-600 tabular-nums">
            {kpis.freeFte.toFixed(1).replace('.', ',')} FTE
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {t('ana.filterFree')}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t('ana.kpiHighLoad')}</span>
            <div className="w-10 h-10 rounded-2xl bg-[#FFF3EB] text-[#E64D00] flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="font-display text-3xl font-bold text-[#E64D00] tabular-nums">
            {kpis.highRisk}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.atLimit} · {t('ana.filterLimit')} (100%)
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">{t('ana.kpiAvgProgress')}</span>
            <div className="w-10 h-10 rounded-2xl bg-[#EEF4FC] text-[#0B1E3F] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="font-display text-3xl font-bold text-[#1D549B] tabular-nums">
            {kpis.avgProgress}%
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {filteredProjects.length} {t('nav.projects').toLowerCase()}
          </p>
        </div>
      </div>

      {/* Over-100% alert banner if any person exceeds capacity */}
      {kpis.overLimitMembers.length > 0 && (
        <div
          role="alert"
          className="rounded-3xl bg-rose-50 border border-rose-300 p-4 sm:p-5 flex items-start gap-3 text-rose-800 shadow-sm"
        >
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-sm text-rose-800">
              Erro de alocação: {kpis.overLimitMembers.length}{' '}
              {kpis.overLimitMembers.length === 1 ? 'pessoa excede' : 'pessoas excedem'} 100%
            </p>
            <p className="text-rose-700">
              {kpis.overLimitMembers
                .map((x) => `${x.member.name} (${x.total}% · +${x.total - MAX_ALLOCATION}%)`)
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* Secondary Executive Strip: FTE Utilizado, Squads, Tasks, Sistemas & Prazos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-4 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.05)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">Capacidade alocada (FTE)</span>
            <Briefcase className="w-4 h-4 text-[#1D549B]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0B1E3F] tabular-nums">
            {kpis.allocatedFte.toFixed(1).replace('.', ',')}{' '}
            <span className="text-xs font-semibold text-slate-400">
              / {kpis.totalFte.toFixed(1).replace('.', ',')} FTE
            </span>
          </p>
          <div className="w-full h-2 bg-[#EEF2F8] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1D549B] to-[#FF5A00] transition-all"
              style={{
                width: `${kpis.totalFte > 0 ? Math.min(100, Math.round((kpis.allocatedFte / kpis.totalFte) * 100)) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-4 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.05)] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">Squads no portfólio</span>
            <Layers className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0B1E3F] tabular-nums">
            {state.groups.length}
          </p>
          <p className="text-[11px] text-slate-500 flex flex-wrap gap-x-2 gap-y-0.5">
            <span className="text-emerald-700 font-bold">{kpis.activeSquads} ativas</span>
            <span>{kpis.pausedSquads} pausadas</span>
            {kpis.closedSquads > 0 && <span>{kpis.closedSquads} encerradas</span>}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-4 border border-emerald-200 shadow-[0_6px_24px_-4px_rgba(11,30,63,0.05)] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">Tasks dos projetos</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {kpis.tasksDone}
            <span className="text-xs font-semibold text-slate-400"> / {kpis.tasksTotal}</span>
          </p>
          <p className="text-[11px] text-slate-500">
            {kpis.tasksTotal > 0 ? Math.round((kpis.tasksDone / kpis.tasksTotal) * 100) : 0}%
            concluídas · {kpis.tasksDoing} em andamento
          </p>
        </div>

        <div className="bg-white rounded-3xl p-4 border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.05)] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">Sistemas & prazos</span>
            <Server className="w-4 h-4 text-[#E64D00]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0B1E3F] tabular-nums">
            {state.systems.length}{' '}
            <span className="text-xs font-semibold text-emerald-700">({kpis.sysActive} ativos)</span>
          </p>
          <p className="text-[11px] flex flex-wrap gap-x-2">
            <span className={kpis.overdueProjects > 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
              {kpis.overdueProjects} atrasados
            </span>
            <span className="text-[#E64D00] font-semibold">
              {kpis.urgentProjects} em até 25d
            </span>
          </p>
        </div>
      </div>

      {/* Charts Row 1: Alocação por Integrante + Status dos Projetos */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B1E3F]">
                {t('ana.chartMemberTitle')}
              </h3>
              <p className="text-xs text-slate-500">
                Clique em qualquer barra ou no nome da pessoa para abrir o perfil.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 text-[#1D549B]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1D549B]" /> Folga
              </span>
              <span className="inline-flex items-center gap-1 text-[#E64D00]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF5A00]" /> Otimizado
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Limite
              </span>
            </div>
          </div>

          {memberChartData.length === 0 ? (
            <div className="h-[300px] flex items-center justify-center text-sm text-slate-400">
              Nenhum integrante corresponde aos filtros atuais.
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <div
                className="h-[320px]"
                style={{ minWidth: `${Math.max(600, memberChartData.length * 36)}px` }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={memberChartData}
                    margin={{ top: 12, right: 16, left: -12, bottom: 26 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EFF9" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      height={54}
                      tick={(tickProps) => {
                        const x = Number(tickProps.x ?? 0);
                        const y = Number(tickProps.y ?? 0);
                        const idx = typeof tickProps.index === 'number' ? tickProps.index : -1;
                        const label = String(tickProps.payload?.value ?? '');
                        const entry =
                          (idx >= 0 ? memberChartData[idx] : undefined) ??
                          memberChartData.find((item) => item.shortName === label);
                        if (!entry) return <g />;

                        return (
                          <g
                            transform={`translate(${x},${y})`}
                            className="chart-member-tick cursor-pointer focus:outline-none"
                            role="link"
                            tabIndex={0}
                            aria-label={`Abrir perfil de ${entry.fullName}`}
                            onClick={() => onOpenMemberProfile(entry.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onOpenMemberProfile(entry.id);
                              }
                            }}
                          >
                            <title>{`Abrir perfil de ${entry.fullName} (${entry.pct}%)`}</title>
                            <text
                              x={0}
                              y={0}
                              dy={12}
                              textAnchor="end"
                              transform="rotate(-35)"
                              className="chart-member-tick-label"
                              fontSize={10.5}
                              fontWeight={600}
                            >
                              {label}
                            </text>
                          </g>
                        );
                      }}
                    />
                    <YAxis
                      domain={[0, 110]}
                      ticks={[0, 25, 50, 75, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#EEF4FC', opacity: 0.6 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload as (typeof memberChartData)[number];
                        return (
                          <div className="rounded-2xl bg-[#0B1E3F] text-white p-3 shadow-xl border border-white/10 text-xs space-y-1">
                            <p className="font-bold">{d.fullName}</p>
                            <p className="text-blue-200 text-[11px]">
                              {d.role} · {d.department}
                            </p>
                            <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/15">
                              <span>Alocado:</span>
                              <span className="font-mono font-bold text-[#FF7A2F]">{d.pct}%</span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span>Saldo livre:</span>
                              <span className="font-mono font-bold text-emerald-300">{d.free}%</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <ReferenceLine
                      y={100}
                      stroke="#E11D48"
                      strokeDasharray="5 5"
                      strokeWidth={1.5}
                      label={{
                        value: 'Teto 100%',
                        position: 'insideTopRight',
                        fill: '#E11D48',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    />
                    <Bar
                      dataKey="pct"
                      radius={[10, 10, 4, 4]}
                      maxBarSize={32}
                      cursor="pointer"
                      onClick={(data) => {
                        if (data && typeof data.id === 'string') {
                          onOpenMemberProfile(data.id);
                        }
                      }}
                    >
                      {memberChartData.map((entry) => (
                        <Cell key={entry.id} fill={getBarColor(entry.pct)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {/* Status PieChart */}
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0B1E3F]">
              {t('ana.chartStatusTitle')}
            </h3>
            <p className="text-xs text-slate-500">
              Clique em uma fatia para filtrar por status.
            </p>
          </div>

          {statusChartData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-sm text-slate-400">
              Sem projetos neste grupo.
            </div>
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={90}
                    paddingAngle={4}
                    cursor="pointer"
                    onClick={(slice) => {
                      if (slice && typeof slice.name === 'string') {
                        const target = slice.name as ProjectStatus;
                        setStatusFilter((prev) => (prev === target ? 'all' : target));
                      }
                    }}
                  >
                    {statusChartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        stroke={statusFilter === entry.name ? '#0B1E3F' : '#ffffff'}
                        strokeWidth={statusFilter === entry.name ? 3 : 2}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof statusChartData)[number];
                      return (
                        <div className="rounded-2xl bg-[#0B1E3F] text-white px-3 py-2 text-xs shadow-xl">
                          <span className="font-bold">{d.name}:</span> {d.value}{' '}
                          {d.value === 1 ? 'projeto' : 'projetos'}
                        </div>
                      );
                    }}
                  />
                  <Legend
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11px', fontWeight: 600 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="mt-2 w-full py-2 rounded-full bg-[#EEF4FC] hover:bg-[#DCE7F6] text-xs font-bold text-[#1D549B] transition-colors"
            >
              Mostrando apenas: {statusFilter} (limpar)
            </button>
          )}
        </div>
      </div>

      {/* Charts Row 2: Grupos (FTE vs Projetos) + Carga por Área */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B1E3F]">
              {t('ana.chartGroupTitle')}
            </h3>
            <p className="text-xs text-slate-500">
              Compare o esforço alocado e clique na barra para abrir o grupo.
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={groupChartData}
                margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EFF9" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#475569', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#EEF4FC', opacity: 0.6 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof groupChartData)[number];
                    return (
                      <div className="rounded-2xl bg-[#0B1E3F] text-white p-3 shadow-xl text-xs space-y-1">
                        <p className="font-bold">{d.fullName}</p>
                        <p>FTE alocados: <strong className="text-[#FF7A2F]">{d.fte}</strong></p>
                        <p>Projetos: <strong>{d.projetos}</strong></p>
                        <p>Integrantes: <strong>{d.pessoas}</strong></p>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                <Bar
                  dataKey="fte"
                  name="FTE alocados"
                  fill="#1D549B"
                  radius={[8, 8, 4, 4]}
                  maxBarSize={36}
                  cursor="pointer"
                  onClick={(data) => {
                    if (data && typeof data.id === 'string') {
                      onOpenGroupDetail(data.id);
                    }
                  }}
                />
                <Bar
                  dataKey="projetos"
                  name="Projetos"
                  fill="#FF5A00"
                  radius={[8, 8, 4, 4]}
                  maxBarSize={36}
                  cursor="pointer"
                  onClick={(data) => {
                    if (data && typeof data.id === 'string') {
                      onOpenGroupDetail(data.id);
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Avg Allocation by Department */}
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B1E3F]">
              {t('ana.chartDeptTitle')}
            </h3>
            <p className="text-xs text-slate-500">
              Identifique rapidamente departamentos sobrecarregados ou com folga.
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={deptChartData}
                layout="vertical"
                margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EFF9" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={68}
                  tick={{ fontSize: 11, fill: '#0B1E3F', fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#FFF3EB', opacity: 0.6 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof deptChartData)[number];
                    return (
                      <div className="rounded-2xl bg-[#0B1E3F] text-white p-3 shadow-xl text-xs space-y-1">
                        <p className="font-bold">{d.fullName}</p>
                        <p>Média alocada: <strong className="text-[#FF7A2F]">{d.media}%</strong></p>
                        <p>Folga disponível: <strong className="text-emerald-300">{d.livre} FTE</strong></p>
                        <p>Pessoas na área: <strong>{d.pessoas}</strong></p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="media" name="Média %" radius={[0, 10, 10, 0]} maxBarSize={28}>
                  {deptChartData.map((entry) => (
                    <Cell key={entry.fullName} fill={getBarColor(entry.media)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Project Progress Horizontal Chart */}
      {projectProgressData.length > 0 && (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-lg font-bold text-[#0B1E3F]">
              {t('ana.chartProgressTitle')}
            </h3>
            <p className="text-xs text-slate-500">
              Percentual de execução de cada entrega com prazo e status no tooltip.
            </p>
          </div>
          <div className="overflow-x-auto pb-2">
            <div
              className="h-[290px]"
              style={{ minWidth: `${Math.max(640, projectProgressData.length * 76)}px` }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={projectProgressData}
                  margin={{ top: 8, right: 16, left: -12, bottom: 32 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EFF9" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#475569', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={56}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#EEF4FC', opacity: 0.6 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof projectProgressData)[number];
                      return (
                        <div className="rounded-2xl bg-[#0B1E3F] text-white p-3 shadow-xl text-xs space-y-1">
                          <p className="font-bold">{d.fullName}</p>
                          <p>Status: <strong>{d.status}</strong></p>
                          <p>Progresso: <strong className="text-[#FF7A2F]">{d.progresso}%</strong></p>
                          <p>Período: <strong className="text-blue-200">{d.prazo}</strong></p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="progresso" radius={[10, 10, 4, 4]} maxBarSize={42}>
                    {projectProgressData.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Charts Row 3: Distribuição & Carga por Cargo + Prioridade & Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B1E3F]">
                Pessoas e média de alocação por cargo
              </h3>
              <p className="text-xs text-slate-500">
                Clique em uma barra para filtrar o Dashboard por cargo (PO, Dev, QA, DB, Tech Lead, Gestor, Governança).
              </p>
            </div>
            {roleCategoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setRoleCategoryFilter('all')}
                className="px-3 py-1 rounded-full bg-[#EEF4FC] text-[#1D549B] text-[11px] font-bold hover:bg-[#DCE7F6]"
              >
                Cargo: {roleCategoryFilter} (limpar)
              </button>
            )}
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={roleCategoryChartData}
                margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EFF9" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#EEF4FC', opacity: 0.6 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof roleCategoryChartData)[number];
                    return (
                      <div className="rounded-2xl bg-[#0B1E3F] text-white p-3 shadow-xl text-xs space-y-1">
                        <p className="font-bold">{d.category}</p>
                        <p>Integrantes: <strong>{d.pessoas}</strong></p>
                        <p>Média alocada: <strong className="text-[#FF7A2F]">{d.media}%</strong></p>
                        <p>Sem alocação (0%): <strong className="text-emerald-300">{d.livres}</strong></p>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                <Bar
                  dataKey="media"
                  name="Média alocada (%)"
                  radius={[8, 8, 4, 4]}
                  maxBarSize={36}
                  cursor="pointer"
                  onClick={(data) => {
                    const cat = (data?.payload as { category?: RoleCategory } | undefined)?.category;
                    if (cat) {
                      setRoleCategoryFilter((prev) => (prev === cat ? 'all' : cat));
                    }
                  }}
                >
                  {roleCategoryChartData.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={entry.color}
                      stroke={roleCategoryFilter === entry.category ? '#0B1E3F' : 'none'}
                      strokeWidth={2}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="pessoas"
                  name="Qtd. pessoas"
                  fill="#94A3B8"
                  radius={[8, 8, 4, 4]}
                  maxBarSize={24}
                  cursor="pointer"
                  onClick={(data) => {
                    const cat = (data?.payload as { category?: RoleCategory } | undefined)?.category;
                    if (cat) {
                      setRoleCategoryFilter((prev) => (prev === cat ? 'all' : cat));
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Prioridade dos Projetos & Execução de Tasks */}
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0B1E3F]">
                Prioridade dos projetos
              </h3>
              <p className="text-xs text-slate-500">
                Distribuição entre Alta, Média e Baixa prioridade.
              </p>
            </div>
            <div className="space-y-2.5">
              {priorityChartData.map((item) => {
                const pct =
                  filteredProjects.length > 0
                    ? Math.round((item.value / filteredProjects.length) * 100)
                    : 0;
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-[#0B1E3F]">{item.name}</span>
                      <span className="text-slate-500 tabular-nums">
                        {item.value} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#EEF2F8] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EEF2F8] space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-[#0B1E3F]">Execução das tasks</h4>
              <span className="text-xs font-mono font-bold text-emerald-700">
                {kpis.tasksTotal > 0 ? Math.round((kpis.tasksDone / kpis.tasksTotal) * 100) : 0}%
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
              {kpis.tasksTotal > 0 && (
                <>
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${(kpis.tasksDone / kpis.tasksTotal) * 100}%` }}
                    title={`Concluídas: ${kpis.tasksDone}`}
                  />
                  <div
                    className="h-full bg-[#FF5A00]"
                    style={{ width: `${(kpis.tasksDoing / kpis.tasksTotal) * 100}%` }}
                    title={`Em andamento: ${kpis.tasksDoing}`}
                  />
                  <div
                    className="h-full bg-[#94A3B8]"
                    style={{ width: `${(kpis.tasksTodo / kpis.tasksTotal) * 100}%` }}
                    title={`A fazer: ${kpis.tasksTodo}`}
                  />
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> {kpis.tasksDone} concluídas
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#FF5A00]" /> {kpis.tasksDoing} em andamento
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#94A3B8]" /> {kpis.tasksTodo} a fazer
              </span>
            </div>

            <div className="pt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {kpis.sysActive} sist. ativos
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#EEF4FC] text-[#1D549B] border border-[#C9DCF3]">
                {kpis.sysEvolving} em evolução
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF3EB] text-[#E64D00] border border-[#FFD9C2]">
                {kpis.sysHomolog} homologação
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Radar do Gestor: Projetos em Risco + Pessoas Livres + Top Habilidades */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-[28px] border border-rose-200 shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#0B1E3F] flex items-center gap-2">
            <Clock className="w-4 h-4 text-rose-600" aria-hidden="true" />
            Projetos em risco / prazo crítico
          </h3>
          {atRiskProjects.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Nenhum projeto atrasado ou em risco crítico no filtro atual.
            </p>
          ) : (
            <div className="space-y-2">
              {atRiskProjects.map(({ project, deadline, fte, group }) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => group && onOpenGroupDetail(group.id)}
                  className="w-full text-left p-3 rounded-2xl bg-[#FAFBFD] hover:bg-rose-50/70 border border-[#E2E8F2] hover:border-rose-200 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B1E3F] truncate">
                      {project.title}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${deadline.badgeClass}`}
                    >
                      {deadline.shortLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {group?.name ?? 'Sem squad'} · {project.progress}% ·{' '}
                    {fte.toFixed(1).replace('.', ',')} FTE · Prioridade {project.priority ?? 'Média'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-[28px] border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#0B1E3F] flex items-center gap-2">
            <UserMinus className="w-4 h-4 text-[#1D549B]" aria-hidden="true" />
            Pessoas disponíveis (0%)
          </h3>
          {unassignedMembers.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Todo o time filtrado está alocado em pelo menos um projeto.
            </p>
          ) : (
            <div className="space-y-2">
              {unassignedMembers.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenMemberProfile(m.id)}
                    className="flex items-center gap-2.5 min-w-0 text-left group"
                  >
                    <MemberAvatar member={m} className="w-8 h-8 rounded-full text-[10px] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1E3F] group-hover:text-[#FF5A00] truncate">
                        {m.name}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {m.roleCategory ?? 'Dev'} · {m.department}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onManageAllocation(m.id)}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-[#FF5A00] text-[#E64D00] hover:text-white border border-[#FFD9C2] text-[10px] font-bold transition-colors shrink-0"
                  >
                    Alocar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-[28px] border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#0B1E3F] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
            Top habilidades do time
          </h3>
          {topSkills.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Nenhuma habilidade cadastrada.</p>
          ) : (
            <div className="space-y-2">
              {topSkills.map(({ skill, count }) => {
                const maxCount = topSkills[0]?.count || 1;
                return (
                  <div key={skill} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#0B1E3F] truncate">{skill}</span>
                      <span className="text-slate-500 tabular-nums shrink-0">
                        {count} {count === 1 ? 'pessoa' : 'pessoas'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#FFF3EB] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FF7A2F] to-[#FF5A00]"
                        style={{ width: `${Math.round((count / maxCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Actionable Capacity Distribution Table ("Onde falta ou sobra gente") */}
      <div
        id="capacity-table"
        className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] overflow-hidden scroll-mt-24"
      >
        <div className="p-5 sm:p-6 border-b border-[#EEF2F8] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0B1E3F] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1D549B]" aria-hidden="true" />
              {t('ana.matrixTitle')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ordene e filtre por disponibilidade para redistribuir demandas sem passar de 100%.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: t('ana.filterAll') },
                { id: 'unassigned', label: `Sem alocação (${kpis.unassignedCount})` },
                { id: 'free', label: t('ana.filterFree') },
                { id: 'balanced', label: t('ana.filterOptimal') },
                { id: 'limit', label: t('ana.filterLimit') },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCapacityFilter(btn.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                  capacityFilter === btn.id
                    ? 'bg-[#FF5A00] text-white shadow-sm'
                    : 'bg-[#F4F7FC] text-[#0B1E3F] border border-[#DCE5F2] hover:border-[#FF5A00]'
                }`}
              >
                {btn.label}
              </button>
            ))}

            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF4FC] border border-[#C9DCF3] text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#1D549B]" />
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Ordenar tabela"
                className="bg-transparent font-bold text-[#0B1E3F] focus:outline-none text-xs"
              >
                <option value="pct-desc">Maior alocação</option>
                <option value="pct-asc">Maior folga</option>
                <option value="projects">Mais projetos</option>
                <option value="name">Nome (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-[#F6F8FC] text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-[#EEF2F8]">
                <th className="px-5 py-3">Integrante</th>
                <th className="px-4 py-3">Grupos</th>
                <th className="px-4 py-3">Alocação</th>
                <th className="px-4 py-3">Saldo livre</th>
                <th className="px-4 py-3">Projetos</th>
                <th className="px-5 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F8] text-xs">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    Nenhum integrante encontrado com os filtros selecionados.
                  </td>
                </tr>
              ) : (
                tableRows.map(({ member, totalPct, freePct, projectCount, groupNames }) => {
                  const rowSt = getStatusStyle(totalPct);
                  return (
                    <tr
                      key={member.id}
                      className="hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenMemberProfile(member.id)}
                          className="flex items-center gap-3 text-left group"
                        >
                          <MemberAvatar
                            member={member}
                            className="w-9 h-9 rounded-full text-[10px] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-[#0B1E3F] group-hover:text-[#FF5A00] truncate">
                              {member.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {member.department} · {member.roleCategory ?? 'Dev'}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="px-4 py-3.5 max-w-[200px]">
                        <p className="text-[11px] font-semibold text-[#1D549B] truncate">
                          {groupNames.join(' · ') || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 w-[170px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${rowSt.barClass} rounded-full`}
                              style={{ width: `${Math.min(totalPct, 100)}%` }}
                            />
                          </div>
                          <span className={`font-mono font-bold tabular-nums ${rowSt.textColor}`}>
                            {totalPct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            freePct > 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {freePct}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#0B1E3F] tabular-nums">
                        {projectCount}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onManageAllocation(member.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF3EB] hover:bg-[#FF5A00] text-[#E64D00] hover:text-white border border-[#FFD9C2] text-[11px] font-bold transition-colors whitespace-nowrap"
                        >
                          <SlidersHorizontal className="w-3 h-3" aria-hidden="true" /> {t('app.adjust')}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
