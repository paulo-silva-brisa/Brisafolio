import { useMemo, useState, type FormEvent } from 'react';
import { ExternalLink, Plus, Trash2, CalendarDays, Copy, Check } from 'lucide-react';
import type { PortfolioSnapshot, ProjectStatus, WeeklyEventCategory, WeeklyEventImpact } from '../types';
import { api, ApiError } from '../api';
import { ProjectLogo } from '../components/ProjectLogo';

interface SharedViewProps {
  portfolio: PortfolioSnapshot;
  isGestor: boolean;
  onUpdated: (next: PortfolioSnapshot) => void;
}

export function ProjectsView({
  portfolio,
  isGestor,
  onUpdated,
  onOpenNewProject,
}: SharedViewProps & { onOpenNewProject: () => void }) {
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [err, setErr] = useState<string | null>(null);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return portfolio.projects.filter((p) => {
      if (groupFilter !== 'all' && p.groupId !== groupFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [portfolio.projects, search, groupFilter]);

  const handleStatusChange = async (id: string, status: ProjectStatus) => {
    setErr(null);
    try {
      onUpdated(await api.updateProject(id, { status }));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Erro ao atualizar projeto.');
    }
  };

  const handleDelete = async (id: string) => {
    setErr(null);
    try {
      onUpdated(await api.deleteProject(id));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Erro ao remover projeto.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">Projetos</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {items.length} projeto(s) exibido(s) no portfólio SQLite.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar projeto..."
            className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
          />
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
          >
            <option value="all">Todos os grupos</option>
            {portfolio.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          {isGestor && (
            <button
              type="button"
              onClick={onOpenNewProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Novo Projeto
            </button>
          )}
        </div>
      </div>

      {err && <p className="text-sm text-rose-600 dark:text-rose-400">{err}</p>}

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {items.map((p) => {
          const group = portfolio.groups.find((g) => g.id === p.groupId);
          const fte = (p.allocations.reduce((s, a) => s + a.pct, 0) / 100).toFixed(1);
          return (
            <article
              key={p.id}
              className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ProjectLogo logo={p.logo} title={p.title} />
                    <div className="min-w-0">
                      <h2 className="font-bold text-[#0B1E3F] dark:text-white leading-snug truncate">{p.title}</h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {group?.name || 'Sem grupo'} · {p.priority}
                      </p>
                    </div>
                  </div>
                  {isGestor && (
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      aria-label={`Excluir projeto ${p.title}`}
                      className="p-1.5 rounded text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                  {p.description}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#EEF2F8] dark:border-[#1F3454]">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>Progresso {p.progress}%</span>
                  <span>
                    {p.allocations.length} pessoas · {fte} FTE
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#132544] overflow-hidden">
                  <div className="h-full bg-[#FF5A00]" style={{ width: `${Math.min(100, p.progress)}%` }} />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    Prazo: {p.dueDate || 'Não definido'}
                  </span>
                  <select
                    disabled={!isGestor}
                    value={p.status}
                    onChange={(e) => handleStatusChange(p.id, e.target.value as ProjectStatus)}
                    className="px-2 py-1 rounded border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-xs font-medium disabled:opacity-70"
                  >
                    <option value="Planejado">Planejado</option>
                    <option value="Em andamento">Em andamento</option>
                    <option value="Em revisão">Em revisão</option>
                    <option value="Pausado">Pausado</option>
                    <option value="Concluído">Concluído</option>
                  </select>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function GroupsView({ portfolio, isGestor, onUpdated }: SharedViewProps) {
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [mission, setMission] = useState('');
  const [leadId, setLeadId] = useState(portfolio.members[0]?.id || '');
  const [accent, setAccent] = useState<'orange' | 'blue' | 'navy'>('blue');
  const [showForm, setShowForm] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const next = await api.createGroup({ name, area, mission, leadId, status: 'Ativa', accent });
    onUpdated(next);
    setName('');
    setArea('');
    setMission('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-2xl bg-[#0B1E3F] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#FF7A2F]">Governança &amp; Estrutura de Squads</p>
          <h1 className="text-2xl font-extrabold mt-1">Grupos responsáveis pelas entregas</h1>
          <p className="text-sm text-slate-300 mt-1 max-w-xl">
            Organize frentes de negócio, líderes de referência e acompanhe quais projetos e sistemas pertencem a cada grupo.
          </p>
        </div>
        {isGestor && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Novo grupo
          </button>
        )}
      </div>

      {showForm && isGestor && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do grupo" className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm" />
          <input required value={area} onChange={(e) => setArea(e.target.value)} placeholder="Área" className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm" />
          <input value={mission} onChange={(e) => setMission(e.target.value)} placeholder="Missão resumida" className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm" />
          <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm">
            {portfolio.members.slice(0, 20).map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <select value={accent} onChange={(e) => setAccent(e.target.value as 'orange' | 'blue' | 'navy')} className="px-2 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm">
              <option value="orange">Laranja</option>
              <option value="blue">Azul</option>
              <option value="navy">Marinho</option>
            </select>
            <button type="submit" className="flex-1 px-3 py-2 rounded-lg bg-[#FF5A00] text-white text-sm font-semibold">Salvar</button>
          </div>
        </form>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {portfolio.groups.map((g) => {
          const lead = portfolio.members.find((m) => m.id === g.leadId);
          const groupProjects = portfolio.projects.filter((p) => p.groupId === g.id);
          const groupSystems = portfolio.systems.filter((s) => s.ownerGroupId === g.id);
          const fte = (
            groupProjects.reduce((sum, p) => sum + p.allocations.reduce((a, x) => a + x.pct, 0), 0) / 100
          ).toFixed(1);
          const headerBg =
            g.accent === 'orange' ? 'bg-[#FF5A00]' : g.accent === 'navy' ? 'bg-[#0B1E3F]' : 'bg-[#1D549B]';

          return (
            <article key={g.id} className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] overflow-hidden flex flex-col">
              <div className={`${headerBg} text-white px-5 py-4`}>
                <p className="text-xs text-white/80">{g.area} · {g.status}</p>
                <h2 className="text-lg font-extrabold mt-0.5">{g.name}</h2>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{g.mission}</p>
                  <div className="text-sm">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Líder responsável</p>
                    <p className="font-semibold text-[#0B1E3F] dark:text-white mt-0.5">{lead?.name || 'Não definido'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#EEF2F8] dark:border-[#1F3454] text-center tabular-nums">
                  <div>
                    <p className="text-lg font-extrabold text-[#0B1E3F] dark:text-white">{groupProjects.length}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Projetos</p>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-[#0B1E3F] dark:text-white">{groupSystems.length}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Sistemas</p>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold text-[#FF5A00]">{fte}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">FTE</p>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function SystemsView({ portfolio, isGestor, onUpdated }: SharedViewProps) {
  const [search, setSearch] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const items = portfolio.systems.filter((s) => {
    const q = search.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
  });

  const handleStatusChange = async (id: string, status: string) => {
    setErr(null);
    try {
      onUpdated(
        await api.updateSystem(id, { status: status as 'Ativo' | 'Homologação' | 'Em evolução' | 'Inativo' }),
      );
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Erro ao atualizar sistema.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">Sistemas Integrados</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {items.length} sistema(s) catalogados com links diretos e status operacional.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar sistema ou categoria..."
          className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
        />
      </div>

      {err && <p className="text-sm text-rose-600 dark:text-rose-400">{err}</p>}

      <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] dark:bg-[#132544] text-left text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-[#E2E8F2] dark:border-[#1F3454]">
              <th className="py-3 px-4">Sistema</th>
              <th className="py-3 px-4">Categoria</th>
              <th className="py-3 px-4">Grupo responsável</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Acesso</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454]">
            {items.map((s) => {
              const group = portfolio.groups.find((g) => g.id === s.ownerGroupId);
              const safeUrl = s.url.startsWith('https://') || s.url.startsWith('http://') ? s.url : '';
              return (
                <tr key={s.id} className="hover:bg-[#FAFBFD] dark:hover:bg-[#132544]/50">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#0B1E3F] dark:text-white">{s.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md truncate">{s.description}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{s.category}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{group?.name || '—'}</td>
                  <td className="py-3 px-4">
                    <select
                      disabled={!isGestor}
                      value={s.status}
                      onChange={(e) => handleStatusChange(s.id, e.target.value)}
                      className="px-2 py-1 rounded border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-xs disabled:opacity-70"
                    >
                      <option value="Ativo">Ativo</option>
                      <option value="Homologação">Homologação</option>
                      <option value="Em evolução">Em evolução</option>
                      <option value="Inativo">Inativo</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D549B] dark:text-[#7CB0F0] hover:underline whitespace-nowrap"
                      >
                        Abrir
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MembersView({
  portfolio,
  onSelectMember,
}: {
  portfolio: PortfolioSnapshot;
  onSelectMember: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [roleCategory, setRoleCategory] = useState('all');
  const [onlyUnallocated, setOnlyUnallocated] = useState(false);

  const capacityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of portfolio.memberCapacity) map.set(c.memberId, Number(c.totalPct));
    return map;
  }, [portfolio.memberCapacity]);

  const unallocatedCount = portfolio.members.filter((m) => (capacityMap.get(m.id) ?? 0) === 0).length;

  const items = portfolio.members.filter((m) => {
    const total = capacityMap.get(m.id) ?? 0;
    if (roleCategory !== 'all' && m.roleCategory !== roleCategory) return false;
    if (onlyUnallocated && total > 0) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q) ||
      m.department.toLowerCase().includes(q) ||
      m.roleCategory.toLowerCase().includes(q) ||
      m.skills.some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">Integrantes</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {items.length} pessoa(s) · {unallocatedCount} sem alocação (0%).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, papel ou skill..."
            className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
          />
          <select
            value={roleCategory}
            onChange={(e) => setRoleCategory(e.target.value)}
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
          <button
            type="button"
            onClick={() => setOnlyUnallocated((v) => !v)}
            className={`px-3 py-2 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap ${
              onlyUnallocated
                ? 'bg-[#1D549B] text-white border-[#1D549B]'
                : 'bg-white dark:bg-[#10203A] text-[#0B1E3F] dark:text-slate-200 border-[#DCE5F2] dark:border-[#274066]'
            }`}
          >
            Sem alocação (0%)
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {items.map((m) => {
          const total = capacityMap.get(m.id) ?? 0;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMember(m.id)}
              className="text-left rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-4 hover:border-[#FF5A00]/60 transition-colors"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-lg ${m.avatarBg} text-white font-bold text-sm flex items-center justify-center shrink-0`}>
                  {m.initials}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#0B1E3F] dark:text-white truncate">{m.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{m.role}</p>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                {m.department} · {m.roleCategory}
              </p>
              <div className="flex items-center justify-between text-xs mb-1 tabular-nums">
                <span className="text-slate-500 dark:text-slate-400">Alocação</span>
                <span
                  className={`font-bold ${
                    total >= 100
                      ? 'text-rose-600 dark:text-rose-400'
                      : total === 0
                      ? 'text-[#1D549B] dark:text-[#7CB0F0]'
                      : 'text-[#0B1E3F] dark:text-white'
                  }`}
                >
                  {total}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#132544] overflow-hidden">
                <div
                  className={`h-full ${total >= 100 ? 'bg-rose-500' : total >= 80 ? 'bg-[#FF5A00]' : 'bg-[#1D549B]'}`}
                  style={{ width: `${Math.min(100, total)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const EVENT_CATEGORIES: WeeklyEventCategory[] = ['Alocação', 'Risco', 'Projeto', 'Sistema', 'Pessoa', 'Task', 'Squad'];
const EVENT_IMPACTS: WeeklyEventImpact[] = ['Positivo', 'Atenção', 'Neutro'];

export function WeeklySummaryView({ portfolio, isGestor, onUpdated }: SharedViewProps) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<WeeklyEventCategory>('Projeto');
  const [impact, setImpact] = useState<WeeklyEventImpact>('Positivo');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [memberId, setMemberId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [impactFilter, setImpactFilter] = useState('all');
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const filteredEvents = useMemo(() => {
    return portfolio.weeklyEvents.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (impactFilter !== 'all' && ev.impact !== impactFilter) return false;
      return true;
    });
  }, [portfolio.weeklyEvents, categoryFilter, impactFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, typeof filteredEvents>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEvents]);

  const positiveCount = filteredEvents.filter((e) => e.impact === 'Positivo').length;
  const attentionCount = filteredEvents.filter((e) => e.impact === 'Atenção').length;

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const next = await api.createWeeklyEvent({
        date,
        category,
        impact,
        title,
        description,
        memberId: memberId || null,
        projectId: projectId || null,
      });
      onUpdated(next);
      setTitle('');
      setDescription('');
      setMemberId('');
      setProjectId('');
      setShowForm(false);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Erro ao registrar evento semanal.');
    }
  };

  const handleCopySummary = async () => {
    const lines = [
      'Resumo Semanal do Gestor — brisafólio',
      `Total: ${filteredEvents.length} evento(s) (${positiveCount} positivo(s), ${attentionCount} atenção)`,
      '',
      ...filteredEvents.map((ev) => `- [${ev.date}] (${ev.category} · ${ev.impact}) ${ev.title}${ev.description ? `: ${ev.description}` : ''}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr('Não foi possível copiar o resumo automaticamente.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">
            Resumo Semanal do Gestor
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {portfolio.weeklyEvents.length} evento(s) persistido(s) no SQLite · {positiveCount} positivo(s) · {attentionCount} ponto(s) de atenção.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#0D1B32] text-sm font-semibold text-[#0B1E3F] dark:text-white hover:bg-[#F4F7FC] dark:hover:bg-[#193156]"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado' : 'Copiar resumo'}
          </button>
          {isGestor && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Registrar evento
            </button>
          )}
        </div>
      </div>

      {err && <p className="text-sm text-rose-600 dark:text-rose-400">{err}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filtrar por categoria"
          className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
        >
          <option value="all">Todas as categorias</option>
          {EVENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={impactFilter}
          onChange={(e) => setImpactFilter(e.target.value)}
          aria-label="Filtrar por impacto"
          className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
        >
          <option value="all">Todos os impactos</option>
          {EVENT_IMPACTS.map((i) => (
            <option key={i} value={i}>{i}</option>
          ))}
        </select>
      </div>

      {showForm && isGestor && (
        <form onSubmit={handleAdd} className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm" />
          <select value={category} onChange={(e) => setCategory(e.target.value as WeeklyEventCategory)} className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm">
            {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={impact} onChange={(e) => setImpact(e.target.value as WeeklyEventImpact)} className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm">
            {EVENT_IMPACTS.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título do evento" className="sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição executiva resumida" className="sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm" />
          <select value={memberId} onChange={(e) => setMemberId(e.target.value)} className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm">
            <option value="">Sem integrante vinculado</option>
            {portfolio.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm">
            <option value="">Sem projeto vinculado</option>
            {portfolio.projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <button type="submit" className="px-3 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold">
            Salvar no SQLite
          </button>
        </form>
      )}

      {groupedByDate.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-8 text-center text-sm text-slate-500">
          Nenhum evento semanal encontrado para os filtros selecionados.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([eventDate, events]) => (
            <section key={eventDate} className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] overflow-hidden">
              <div className="px-5 py-2.5 bg-[#F8FAFC] dark:bg-[#132544] border-b border-[#EEF2F8] dark:border-[#1F3454] flex items-center gap-2 text-xs font-bold text-[#0B1E3F] dark:text-slate-200 tabular-nums">
                <CalendarDays className="w-3.5 h-3.5 text-[#1D549B] dark:text-[#7CB0F0]" />
                {eventDate}
              </div>
              <div className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454]">
                {events.map((ev) => {
                  const member = ev.memberId ? portfolio.members.find((m) => m.id === ev.memberId) : null;
                  const project = ev.projectId ? portfolio.projects.find((p) => p.id === ev.projectId) : null;
                  const impactClass =
                    ev.impact === 'Positivo'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : ev.impact === 'Atenção'
                      ? 'text-[#E64D00] dark:text-[#FF8A47]'
                      : 'text-slate-500 dark:text-slate-400';
                  return (
                    <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#1D549B] dark:text-[#7CB0F0]">{ev.category}</span>
                          <span className="text-slate-300 dark:text-slate-600">·</span>
                          <span className={`font-semibold ${impactClass}`}>{ev.impact}</span>
                          {project && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600">·</span>
                              <span className="text-slate-600 dark:text-slate-300">{project.title}</span>
                            </>
                          )}
                          {member && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600">·</span>
                              <span className="text-slate-500 dark:text-slate-400">{member.name}</span>
                            </>
                          )}
                        </div>
                        <p className="font-semibold text-sm text-[#0B1E3F] dark:text-white">{ev.title}</p>
                        {ev.description && (
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{ev.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isGestor && (
                          <>
                            <select
                              value={ev.impact}
                              onChange={async (e) => {
                                try {
                                  onUpdated(await api.updateWeeklyEvent(ev.id, { impact: e.target.value }));
                                } catch (error) {
                                  setErr(error instanceof ApiError ? error.message : 'Erro ao atualizar impacto.');
                                }
                              }}
                              className="px-2 py-1 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-xs font-medium"
                            >
                              {EVENT_IMPACTS.map((i) => <option key={i} value={i}>{i}</option>)}
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  onUpdated(await api.deleteWeeklyEvent(ev.id));
                                } catch (error) {
                                  setErr(error instanceof ApiError ? error.message : 'Erro ao remover evento.');
                                }
                              }}
                              aria-label="Excluir evento semanal"
                              className="p-1.5 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
