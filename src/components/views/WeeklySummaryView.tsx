import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  FileText,
  FolderKanban,
  Gauge,
  Layers,
  Plus,
  Search,
  Server,
  Sparkles,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  BrisafolioState,
  WeeklyEventCategory,
  WeeklyEventImpact,
  WeeklySummaryEvent,
} from '../../types/brisafolio';
import {
  formatDateBR,
  formatMonthLabel,
  formatWeekLabel,
  getDeadlineInfo,
  getMemberTotalAllocation,
  getMonthBounds,
  getWeekBounds,
} from '../../utils/brisafolio';
import { usePreferences } from '../../context/PreferencesContext';

interface WeeklySummaryViewProps {
  state: BrisafolioState;
  onAddNote: (note: {
    date: string;
    category: WeeklyEventCategory;
    title: string;
    description: string;
    impact: WeeklyEventImpact;
    groupId?: string;
    projectId?: string;
    memberId?: string;
  }) => void;
  onDeleteEvent: (eventId: string) => void;
  onOpenMemberProfile: (memberId: string) => void;
  onOpenGroupDetail: (groupId: string) => void;
  onOpenProjects: () => void;
  onNotify: (text: string) => void;
}

const CATEGORIES: WeeklyEventCategory[] = [
  'Alocação',
  'Projeto',
  'Squad',
  'Pessoa',
  'Sistema',
  'Task',
  'Risco',
];

const IMPACTS: WeeklyEventImpact[] = ['Positivo', 'Neutro', 'Atenção'];

function getCategoryMeta(cat: WeeklyEventCategory) {
  switch (cat) {
    case 'Alocação':
      return {
        icon: ArrowLeftRight,
        bg: 'bg-[#FFF3EB] text-[#E64D00] border-[#FFD9C2]',
        bar: 'bg-[#FF5A00]',
      };
    case 'Projeto':
      return {
        icon: FolderKanban,
        bg: 'bg-[#EEF4FC] text-[#1D549B] border-[#C9DCF3]',
        bar: 'bg-[#1D549B]',
      };
    case 'Squad':
      return {
        icon: Layers,
        bg: 'bg-[#EDF1F8] text-[#0B1E3F] border-[#CBD7EA]',
        bar: 'bg-[#0B1E3F]',
      };
    case 'Pessoa':
      return {
        icon: Users,
        bg: 'bg-sky-50 text-sky-700 border-sky-200',
        bar: 'bg-sky-600',
      };
    case 'Sistema':
      return {
        icon: Server,
        bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        bar: 'bg-indigo-600',
      };
    case 'Task':
      return {
        icon: CheckCircle2,
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        bar: 'bg-emerald-600',
      };
    case 'Risco':
      return {
        icon: AlertTriangle,
        bg: 'bg-rose-50 text-rose-700 border-rose-200',
        bar: 'bg-rose-600',
      };
  }
}

function getImpactBadge(impact: WeeklyEventImpact) {
  switch (impact) {
    case 'Positivo':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Atenção':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-[#F4F7FC] text-slate-600 border-[#DCE5F2]';
  }
}

function formatEventTime(timestamp: string): string {
  try {
    const dt = new Date(timestamp);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const WeeklySummaryView: React.FC<WeeklySummaryViewProps> = ({
  state,
  onAddNote,
  onDeleteEvent,
  onOpenMemberProfile,
  onOpenGroupDetail,
  onOpenProjects,
  onNotify,
}) => {
  const { managerMode } = usePreferences();
  const [periodMode, setPeriodMode] = useState<'weekly' | 'monthly'>('weekly');
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<'Todas' | WeeklyEventCategory>('Todas');
  const [impactFilter, setImpactFilter] = useState<'Todos' | WeeklyEventImpact>('Todos');
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  // Manual highlight form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDescription, setNoteDescription] = useState('');
  const [noteCategory, setNoteCategory] = useState<WeeklyEventCategory>('Projeto');
  const [noteImpact, setNoteImpact] = useState<WeeklyEventImpact>('Positivo');
  const [noteGroupId, setNoteGroupId] = useState('');
  const [noteProjectId, setNoteProjectId] = useState('');
  const [noteMemberId, setNoteMemberId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const isMonthly = periodMode === 'monthly';
  const week = useMemo(() => getWeekBounds(weekOffset), [weekOffset]);
  const month = useMemo(() => getMonthBounds(monthOffset), [monthOffset]);
  const weekLabel = useMemo(
    () => formatWeekLabel(week.startDate, week.endDate),
    [week.startDate, week.endDate]
  );
  const monthLabel = useMemo(
    () => formatMonthLabel(month.year, month.month),
    [month.year, month.month]
  );
  const activeBounds = isMonthly ? month : week;
  const activeLabel = isMonthly ? monthLabel : weekLabel;
  const activeOffset = isMonthly ? monthOffset : weekOffset;

  const weekEvents = useMemo(() => {
    return [...(state.weeklyEvents ?? [])]
      .filter((ev) => ev.date >= activeBounds.startDate && ev.date <= activeBounds.endDate)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [state.weeklyEvents, activeBounds.startDate, activeBounds.endDate]);

  const filteredEvents = useMemo(() => {
    const q = search.toLowerCase().trim();
    return weekEvents.filter((ev) => {
      if (categoryFilter !== 'Todas' && ev.category !== categoryFilter) return false;
      if (impactFilter !== 'Todos' && ev.impact !== impactFilter) return false;
      if (q) {
        const memberName = ev.memberId
          ? state.members.find((m) => m.id === ev.memberId)?.name ?? ''
          : '';
        const projectTitle = ev.projectId
          ? state.projects.find((p) => p.id === ev.projectId)?.title ?? ''
          : '';
        const groupName = ev.groupId
          ? state.groups.find((g) => g.id === ev.groupId)?.name ?? ''
          : '';
        const hay = `${ev.title} ${ev.description} ${ev.category} ${memberName} ${projectTitle} ${groupName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [weekEvents, categoryFilter, impactFilter, search, state.members, state.projects, state.groups]);

  // Weekly metrics
  const metrics = useMemo(() => {
    const allocations = weekEvents.filter((e) => e.category === 'Alocação').length;
    const deliveries = weekEvents.filter(
      (e) => (e.category === 'Projeto' || e.category === 'Task') && e.impact === 'Positivo'
    ).length;
    const attention = weekEvents.filter(
      (e) => e.impact === 'Atenção' || e.category === 'Risco'
    ).length;

    const totals = state.members.map((m) => getMemberTotalAllocation(state.projects, m.id));
    const unassignedCount = totals.filter((t) => t === 0).length;
    const atLimitCount = totals.filter((t) => t >= 100).length;
    const overdueProjects = state.projects.filter(
      (p) => p.status !== 'Concluído' && getDeadlineInfo(p.dueDate, p.status).isOverdue
    ).length;
    const activeSquads = state.groups.filter((g) => (g.status ?? 'Ativa') === 'Ativa').length;

    return {
      total: weekEvents.length,
      allocations,
      deliveries,
      attention,
      unassignedCount,
      atLimitCount,
      overdueProjects,
      activeSquads,
    };
  }, [weekEvents, state.members, state.projects, state.groups]);

  const categoryBreakdown = useMemo(() => {
    return CATEGORIES.map((cat) => ({
      cat,
      count: weekEvents.filter((e) => e.category === cat).length,
    }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [weekEvents]);

  const activeGroupsThisWeek = useMemo(() => {
    const counts = new Map<string, number>();
    weekEvents.forEach((e) => {
      if (e.groupId) counts.set(e.groupId, (counts.get(e.groupId) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([groupId, count]) => ({
        group: state.groups.find((g) => g.id === groupId),
        count,
      }))
      .filter((x): x is { group: NonNullable<typeof x.group>; count: number } => Boolean(x.group))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [weekEvents, state.groups]);

  const monthlyWeeklyBreakdown = useMemo(() => {
    if (!isMonthly) return [];
    const daysInMonth = month.end.getDate();
    const buckets: { label: string; range: string; count: number }[] = [];
    for (let startDay = 1; startDay <= daysInMonth; startDay += 7) {
      const endDay = Math.min(daysInMonth, startDay + 6);
      const sIso = `${month.year}-${String(month.month + 1).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`;
      const eIso = `${month.year}-${String(month.month + 1).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
      const count = weekEvents.filter((e) => e.date >= sIso && e.date <= eIso).length;
      buckets.push({
        label: `Semana ${buckets.length + 1}`,
        range: `${String(startDay).padStart(2, '0')}–${String(endDay).padStart(2, '0')}`,
        count,
      });
    }
    return buckets;
  }, [isMonthly, month, weekEvents]);

  // Plain-language weekly / monthly executive summary narrative
  const executiveNarrative = useMemo(() => {
    const periodTitle = isMonthly
      ? monthOffset === 0
        ? 'Neste mês'
        : monthOffset === -1
          ? 'No mês passado'
          : `Em ${monthLabel}`
      : weekOffset === 0
        ? 'Nesta semana'
        : weekOffset === -1
          ? 'Na semana passada'
          : `Na semana de ${weekLabel}`;

    if (weekEvents.length === 0) {
      return `${periodTitle} (${activeLabel}) ainda não há movimentações registradas. Todas as alterações em squads, projetos, tarefas e alocações feitas no sistema serão registradas automaticamente aqui para o gestor.`;
    }

    const parts: string[] = [
      `${periodTitle} foram registradas ${weekEvents.length} ${weekEvents.length === 1 ? 'movimentação' : 'movimentações'} no portfólio`,
    ];
    if (metrics.deliveries > 0) {
      parts.push(
        `com ${metrics.deliveries} ${metrics.deliveries === 1 ? 'avanço ou entrega positiva' : 'avanços ou entregas positivas'}`
      );
    }
    if (metrics.allocations > 0) {
      parts.push(
        `${metrics.allocations} ${metrics.allocations === 1 ? 'ajuste de alocação' : 'ajustes de alocação'}`
      );
    }
    if (metrics.attention > 0) {
      parts.push(
        `e ${metrics.attention} ${metrics.attention === 1 ? 'ponto de atenção' : 'pontos de atenção'}`
      );
    }
    return `${parts.join(', ')}. Hoje o portfólio conta com ${metrics.activeSquads} squads ativas, ${metrics.atLimitCount} pessoa(s) no limite de 100%, ${metrics.unassignedCount} sem alocação (0%) e ${metrics.overdueProjects} projeto(s) atrasado(s).`;
  }, [isMonthly, monthOffset, monthLabel, weekOffset, weekLabel, activeLabel, weekEvents.length, metrics]);

  const handleCopySummary = async () => {
    const lines = [
      `${isMonthly ? 'RESUMO MENSAL DO GESTOR' : 'RESUMO SEMANAL DO GESTOR'} — brisafólio`,
      `Período: ${activeLabel}`,
      '',
      executiveNarrative,
      '',
      `Eventos ${isMonthly ? 'do mês' : 'da semana'} (${weekEvents.length}):`,
      ...weekEvents.map(
        (ev) => `- [${formatDateBR(ev.date)}] (${ev.category} · ${ev.impact}) ${ev.title}: ${ev.description}`
      ),
    ];
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotify(
        isMonthly
          ? 'Resumo mensal copiado para a área de transferência.'
          : 'Resumo semanal copiado para a área de transferência.'
      );
    } catch {
      onNotify('Não foi possível copiar automaticamente. Selecione o texto do resumo.');
    }
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) {
      setFormError(`Informe um título curto para o registro ${isMonthly ? 'mensal' : 'semanal'}.`);
      return;
    }
    if (!noteDescription.trim()) {
      setFormError('Descreva o que aconteceu ou qual decisão foi tomada.');
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    const targetDate =
      activeOffset === 0 && todayIso >= activeBounds.startDate && todayIso <= activeBounds.endDate
        ? todayIso
        : activeBounds.startDate;

    onAddNote({
      date: targetDate,
      category: noteCategory,
      title: noteTitle.trim(),
      description: noteDescription.trim(),
      impact: noteImpact,
      groupId: noteGroupId || undefined,
      projectId: noteProjectId || undefined,
      memberId: noteMemberId || undefined,
    });
    setNoteTitle('');
    setNoteDescription('');
    setNoteCategory('Projeto');
    setNoteImpact('Positivo');
    setNoteGroupId('');
    setNoteProjectId('');
    setNoteMemberId('');
    setFormError(null);
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Executive Navy Hero */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <FileText className="w-4 h-4" aria-hidden="true" />
              {isMonthly
                ? 'Acompanhamento Mensal · Visão do Gestor'
                : 'Acompanhamento Semanal · Visão do Gestor'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {isMonthly
                ? 'Resumo do mês: o que aconteceu no portfólio'
                : 'Resumo da semana: o que aconteceu no portfólio'}
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Movimentações de pessoas, avanços de projetos, status de sistemas, riscos e decisões
              registradas automaticamente e manualmente em cada{' '}
              {isMonthly ? 'mês' : 'semana'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Period Mode Switcher (Semanal / Mensal) */}
            <div
              className="inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm"
              role="tablist"
              aria-label="Periodicidade do resumo"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isMonthly}
                onClick={() => setPeriodMode('weekly')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  !isMonthly ? 'bg-[#FF5A00] text-white shadow-sm' : 'text-blue-100 hover:bg-white/15'
                }`}
              >
                Semanal
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isMonthly}
                onClick={() => setPeriodMode('monthly')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  isMonthly ? 'bg-[#FF5A00] text-white shadow-sm' : 'text-blue-100 hover:bg-white/15'
                }`}
              >
                Mensal
              </button>
            </div>

            {/* Week / Month Switcher */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm">
              <button
                type="button"
                onClick={() =>
                  isMonthly ? setMonthOffset((m) => m - 1) : setWeekOffset((w) => w - 1)
                }
                aria-label={isMonthly ? 'Mês anterior' : 'Semana anterior'}
                className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => (isMonthly ? setMonthOffset(0) : setWeekOffset(0))}
                className="px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap hover:bg-white/15 transition-colors"
              >
                {activeOffset === 0
                  ? `${isMonthly ? 'Este mês' : 'Esta semana'} · ${activeLabel}`
                  : activeLabel}
              </button>
              <button
                type="button"
                onClick={() =>
                  isMonthly
                    ? setMonthOffset((m) => Math.min(0, m + 1))
                    : setWeekOffset((w) => Math.min(0, w + 1))
                }
                disabled={activeOffset >= 0}
                aria-label={isMonthly ? 'Próximo mês' : 'Próxima semana'}
                className="w-8 h-8 rounded-full hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Copiar resumo
            </button>

            {managerMode && (
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-xs font-bold shadow-[0_10px_24px_-6px_rgba(255,90,0,0.45)] transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Registrar destaque
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Add Manual Weekly Note Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmitNote}
          className="bg-white rounded-[28px] border border-[#FFD9C2] shadow-[0_10px_28px_-8px_rgba(255,90,0,0.16)] p-5 sm:p-6 space-y-4 animate-fade-in"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1E3F] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FF5A00]" />
                Registrar acontecimento ou decisão {isMonthly ? 'do mês' : 'da semana'}
              </h3>
              <p className="text-xs text-slate-500">
                Será salvo {isMonthly ? 'no mês selecionado' : 'na semana selecionada'} (
                {activeLabel}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Fechar formulário"
              className="w-8 h-8 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-slate-500 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-[#0B1E3F] mb-1">Título *</label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Ex: Prioridade redefinida para entrega do Portal B2B"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0B1E3F] mb-1">Categoria</label>
              <select
                value={noteCategory}
                onChange={(e) => setNoteCategory(e.target.value as WeeklyEventCategory)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0B1E3F] mb-1">Impacto</label>
              <select
                value={noteImpact}
                onChange={(e) => setNoteImpact(e.target.value as WeeklyEventImpact)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
              >
                {IMPACTS.map((imp) => (
                  <option key={imp} value={imp}>
                    {imp}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1">
              O que aconteceu / Decisão tomada *
            </label>
            <textarea
              rows={2}
              value={noteDescription}
              onChange={(e) => setNoteDescription(e.target.value)}
              placeholder="Detalhe o contexto, quem foi impactado e o próximo passo..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <select
              value={noteGroupId}
              onChange={(e) => setNoteGroupId(e.target.value)}
              aria-label="Vincular squad"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="">Squad (opcional)</option>
              {state.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              value={noteProjectId}
              onChange={(e) => setNoteProjectId(e.target.value)}
              aria-label="Vincular projeto"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="">Projeto (opcional)</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <select
              value={noteMemberId}
              onChange={(e) => setNoteMemberId(e.target.value)}
              aria-label="Vincular integrante"
              className="px-3.5 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="">Integrante (opcional)</option>
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#EEF2F8]">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-5 py-2 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-xs font-bold shadow-sm"
            >
              Salvar no resumo
            </button>
          </div>
        </form>
      )}

      {/* Executive Auto-Synthesis Card */}
      <div className="rounded-[28px] bg-gradient-to-r from-[#FFF3EB] via-[#FFF9F5] to-[#EEF4FC] border border-[#FFD9C2] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FF5A00] to-[#E64D00] text-white flex items-center justify-center shrink-0 shadow-sm">
            <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#E64D00]">
              Síntese automática para o gestor
            </p>
            <p className="text-sm text-[#0B1E3F] font-medium leading-relaxed">
              {executiveNarrative}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenProjects}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#0B1E3F] hover:text-white border border-[#DCE5F2] text-[#0B1E3F] text-xs font-bold transition-colors shrink-0"
        >
          Ver projetos <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Eventos na semana</span>
            <FileText className="w-4 h-4 text-[#1D549B]" />
          </div>
          <div className="font-display text-3xl font-bold text-[#0B1E3F] tabular-nums">
            {metrics.total}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{weekLabel}</p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Alocações & trocas</span>
            <ArrowLeftRight className="w-4 h-4 text-[#FF5A00]" />
          </div>
          <div className="font-display text-3xl font-bold text-[#E64D00] tabular-nums">
            {metrics.allocations}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">Limite 100% mantido</p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-emerald-200 shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Avanços & entregas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display text-3xl font-bold text-emerald-700 tabular-nums">
            {metrics.deliveries}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">Impacto positivo</p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-rose-200 shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Pontos de atenção</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-display text-3xl font-bold text-rose-600 tabular-nums">
            {metrics.attention}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {metrics.atLimitCount} no limite 100%
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">Sem alocação (0%)</span>
            <UserMinus className="w-4 h-4 text-[#1D549B]" />
          </div>
          <div className="font-display text-3xl font-bold text-[#1D549B] tabular-nums">
            {metrics.unassignedCount}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">Disponíveis agora</p>
        </div>
      </div>

      {/* Main Content Grid: Timeline + Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Timeline Feed */}
        <div className="lg:col-span-8 space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-[28px] p-4 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#FF5A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por título, squad, projeto ou integrante..."
                  className="w-full pl-10 pr-4 py-2 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white"
                />
              </div>
              <select
                value={impactFilter}
                onChange={(e) => setImpactFilter(e.target.value as 'Todos' | WeeklyEventImpact)}
                aria-label="Filtrar por impacto"
                className="px-3.5 py-2 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
              >
                <option value="Todos">Impacto: Todos</option>
                {IMPACTS.map((imp) => (
                  <option key={imp} value={imp}>
                    {imp}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['Todas', ...CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                    categoryFilter === cat
                      ? 'bg-[#FF5A00] text-white shadow-sm'
                      : 'bg-[#F4F7FC] text-[#0B1E3F] border border-[#DCE5F2] hover:border-[#FF5A00]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Events List */}
          {filteredEvents.length === 0 ? (
            <div className="bg-white rounded-[28px] border border-[#E2E8F2] p-12 text-center space-y-2">
              <p className="text-sm font-bold text-[#0B1E3F]">
                Nenhum acontecimento encontrado {isMonthly ? 'neste mês' : 'nesta semana'} com os
                filtros atuais.
              </p>
              <p className="text-xs text-slate-500">
                Use as setas no topo para navegar para {isMonthly ? 'meses' : 'semanas'} anteriores
                ou registre um destaque manual.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEvents.map((ev: WeeklySummaryEvent) => {
                const meta = getCategoryMeta(ev.category);
                const Icon = meta.icon;
                const member = ev.memberId
                  ? state.members.find((m) => m.id === ev.memberId)
                  : undefined;
                const group = ev.groupId
                  ? state.groups.find((g) => g.id === ev.groupId)
                  : undefined;
                const project = ev.projectId
                  ? state.projects.find((p) => p.id === ev.projectId)
                  : undefined;
                const timeStr = formatEventTime(ev.timestamp);

                return (
                  <article
                    key={ev.id}
                    className="bg-white rounded-[26px] border border-[#E2E8F2] hover:border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.05)] p-4 sm:p-5 flex gap-4 transition-all"
                  >
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${meta.bg}`}
                    >
                      <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.bg}`}
                            >
                              {ev.category}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getImpactBadge(ev.impact)}`}
                            >
                              {ev.impact}
                            </span>
                            {ev.manual && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0B1E3F] text-white">
                                Nota do gestor
                              </span>
                            )}
                            <span className="text-[11px] font-semibold text-slate-400">
                              {formatDateBR(ev.date)}
                              {timeStr ? ` · ${timeStr}` : ''}
                            </span>
                          </div>
                          <h4 className="font-display font-bold text-sm sm:text-base text-[#0B1E3F] leading-snug">
                            {ev.title}
                          </h4>
                        </div>
                        {managerMode && (
                          <button
                            type="button"
                            onClick={() => onDeleteEvent(ev.id)}
                            aria-label={`Remover evento ${ev.title}`}
                            className="w-8 h-8 rounded-xl text-slate-300 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                        {ev.description}
                      </p>

                      {(member || group || project) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {group && (
                            <button
                              type="button"
                              onClick={() => onOpenGroupDetail(group.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F7FC] hover:bg-[#1D549B] hover:text-white border border-[#DCE5F2] text-[11px] font-bold text-[#1D549B] transition-colors"
                            >
                              <Layers className="w-3 h-3" /> {group.name}
                            </button>
                          )}
                          {member && (
                            <button
                              type="button"
                              onClick={() => onOpenMemberProfile(member.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF3EB] hover:bg-[#FF5A00] hover:text-white border border-[#FFD9C2] text-[11px] font-bold text-[#E64D00] transition-colors"
                            >
                              <Users className="w-3 h-3" /> {member.name}
                            </button>
                          )}
                          {project && (
                            <button
                              type="button"
                              onClick={onOpenProjects}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF4FC] hover:bg-[#0B1E3F] hover:text-white border border-[#C9DCF3] text-[11px] font-bold text-[#0B1E3F] transition-colors"
                            >
                              <FolderKanban className="w-3 h-3" /> {project.title}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Breakdown Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          {/* Distribution by Category */}
          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0B1E3F] flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#1D549B]" />
              Atividade por categoria
            </h3>
            {categoryBreakdown.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                Sem dados {isMonthly ? 'neste mês' : 'nesta semana'}.
              </p>
            ) : (
              <div className="space-y-3">
                {categoryBreakdown.map(({ cat, count }) => {
                  const meta = getCategoryMeta(cat);
                  const pct = weekEvents.length > 0 ? Math.round((count / weekEvents.length) * 100) : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-[#0B1E3F]">{cat}</span>
                        <span className="text-slate-500 tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#EEF2F8] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${meta.bar} transition-all`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Most Active Squads This Week */}
          <div className="bg-white rounded-[28px] border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0B1E3F] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#FF5A00]" />
              Squads com mais movimento
            </h3>
            {activeGroupsThisWeek.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                Nenhum evento vinculado a squads {isMonthly ? 'neste mês' : 'nesta semana'}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeGroupsThisWeek.map(({ group, count }) => (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => onOpenGroupDetail(group.id)}
                    className="w-full flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#F6F8FC] hover:bg-[#EEF4FC] border border-[#E2E8F2] transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1E3F] truncate">{group.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {group.area} · {group.status ?? 'Ativa'}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#C9DCF3] text-[11px] font-bold text-[#1D549B] shrink-0">
                      {count} {count === 1 ? 'evento' : 'eventos'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Distribuição semanal dentro do mês (apenas modo Mensal) */}
          {isMonthly && (
            <div className="bg-white rounded-[28px] border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0B1E3F]">
                Movimento por semana do mês
              </h3>
              <div className="space-y-2.5">
                {monthlyWeeklyBreakdown.map((bucket) => {
                  const pct =
                    weekEvents.length > 0 ? Math.round((bucket.count / weekEvents.length) * 100) : 0;
                  return (
                    <div key={bucket.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-[#0B1E3F]">
                          {bucket.label}{' '}
                          <span className="text-[11px] font-medium text-slate-400">
                            (dias {bucket.range})
                          </span>
                        </span>
                        <span className="text-[#E64D00] tabular-nums">{bucket.count}</span>
                      </div>
                      <div className="w-full h-2 bg-[#FFF3EB] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#FF5A00] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Weeks / Months Selector */}
          <div className="rounded-[28px] bg-gradient-to-br from-[#0B1E3F] to-[#132F63] text-white p-5 sm:p-6 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#FF7A2F]">
              {isMonthly ? 'Navegação rápida por mês' : 'Navegação rápida por semana'}
            </h3>
            <div className="space-y-2">
              {[0, -1, -2].map((off) => {
                const bounds = isMonthly ? getMonthBounds(off) : getWeekBounds(off);
                const count = (state.weeklyEvents ?? []).filter(
                  (e) => e.date >= bounds.startDate && e.date <= bounds.endDate
                ).length;
                const active = activeOffset === off;
                const label = isMonthly
                  ? off === 0
                    ? 'Este mês'
                    : off === -1
                      ? 'Mês passado'
                      : formatMonthLabel(
                          getMonthBounds(off).year,
                          getMonthBounds(off).month
                        )
                  : off === 0
                    ? 'Esta semana'
                    : off === -1
                      ? 'Semana passada'
                      : 'Há 2 semanas';
                return (
                  <button
                    key={off}
                    type="button"
                    onClick={() => (isMonthly ? setMonthOffset(off) : setWeekOffset(off))}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#FF5A00] text-white shadow-sm'
                        : 'bg-white/10 hover:bg-white/20 text-blue-100'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="font-mono text-[11px] opacity-90">{count} eventos</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
