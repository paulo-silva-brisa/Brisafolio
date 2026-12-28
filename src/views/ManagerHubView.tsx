import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRightLeft, Plus, Trash2, Lock, Unlock, CheckCircle2, Clock } from 'lucide-react';
import type { PortfolioSnapshot, PriorityLevel, ProjectStatus, TaskStatus } from '../types';
import { api, ApiError } from '../api';

interface ManagerHubViewProps {
  portfolio: PortfolioSnapshot;
  isGestor: boolean;
  onUpdated: (next: PortfolioSnapshot) => void;
  onOpenTransfer: (memberId?: string) => void;
  onSelectMember: (memberId: string) => void;
}

export function ManagerHubView({
  portfolio,
  isGestor,
  onUpdated,
  onOpenTransfer,
  onSelectMember,
}: ManagerHubViewProps) {
  const [editUnlocked, setEditUnlocked] = useState(isGestor);
  const canEdit = isGestor && editUnlocked;

  const [selectedGroup, setSelectedGroup] = useState('all');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);
  const [busyCell, setBusyCell] = useState<string | null>(null);

  // Tasks state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskProjectId, setTaskProjectId] = useState(portfolio.projects[0]?.id || '');
  const [taskAssigneeId, setTaskAssigneeId] = useState('');
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>('Média');
  const [taskDueDate, setTaskDueDate] = useState('2027-01-30');

  const visibleProjects = useMemo(() => {
    const filtered = selectedGroup === 'all'
      ? portfolio.projects
      : portfolio.projects.filter((p) => p.groupId === selectedGroup);
    return filtered.slice(0, 8);
  }, [portfolio.projects, selectedGroup]);

  const visibleMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return portfolio.members
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q))
      .slice(0, 18);
  }, [portfolio.members, search]);

  const totalPctByMember = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of portfolio.memberCapacity) {
      map.set(row.memberId, Number(row.totalPct));
    }
    return map;
  }, [portfolio.memberCapacity]);

  const handleCellSave = async (projectId: string, memberId: string, rawValue: string) => {
    if (!canEdit) return;
    const pct = Math.max(0, Math.min(100, Math.round(Number(rawValue))));
    if (!Number.isFinite(pct)) return;

    const current =
      portfolio.projects
        .find((p) => p.id === projectId)
        ?.allocations.find((a) => a.memberId === memberId)?.pct ?? 0;
    if (pct === current) return;

    const key = `${projectId}:${memberId}`;
    setBusyCell(key);
    setFeedback(null);
    try {
      const next = await api.upsertAllocation({ projectId, memberId, pct });
      onUpdated(next);
      setFeedback({ type: 'ok', text: `Alocação atualizada no SQLite (${pct}%).` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao atualizar alocação.',
      });
    } finally {
      setBusyCell(null);
    }
  };

  const handleProjectStatusChange = async (projectId: string, status: ProjectStatus) => {
    setFeedback(null);
    try {
      const next = await api.updateProject(projectId, { status });
      onUpdated(next);
      setFeedback({ type: 'ok', text: `Status do projeto atualizado para ${status}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof ApiError ? err.message : 'Erro ao atualizar status.' });
    }
  };

  const handleSystemStatusChange = async (systemId: string, status: string) => {
    setFeedback(null);
    try {
      const next = await api.updateSystem(systemId, { status: status as 'Ativo' | 'Homologação' | 'Em evolução' | 'Inativo' });
      onUpdated(next);
      setFeedback({ type: 'ok', text: `Status do sistema atualizado para ${status}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof ApiError ? err.message : 'Erro ao atualizar sistema.' });
    }
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setFeedback(null);
    try {
      const next = await api.createTask({
        projectId: taskProjectId || portfolio.projects[0]?.id || '',
        title: taskTitle.trim(),
        assigneeId: taskAssigneeId || undefined,
        priority: taskPriority,
        dueDate: taskDueDate,
      });
      onUpdated(next);
      setTaskTitle('');
      setFeedback({ type: 'ok', text: 'Tarefa criada e salva no SQLite.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof ApiError ? err.message : 'Erro ao criar tarefa.' });
    }
  };

  const handleCycleTaskStatus = async (taskId: string, current: TaskStatus) => {
    const order: TaskStatus[] = ['Pendente', 'Em andamento', 'Concluída'];
    const nextStatus = order[(order.indexOf(current) + 1) % order.length];
    try {
      const next = await api.updateTask(taskId, { status: nextStatus });
      onUpdated(next);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof ApiError ? err.message : 'Erro ao avançar tarefa.' });
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const next = await api.deleteTask(taskId);
      onUpdated(next);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof ApiError ? err.message : 'Erro ao remover tarefa.' });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">
            Central do Gestor
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Planilha editável com limite de 100% garantido por trigger SQLite, tarefas e status inline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isGestor && (
            <button
              type="button"
              onClick={() => setEditUnlocked((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap ${
                editUnlocked
                  ? 'bg-[#0B1E3F] text-white border-[#0B1E3F] dark:bg-[#FF5A00] dark:border-[#FF5A00]'
                  : 'bg-white dark:bg-[#0D1B32] text-[#0B1E3F] dark:text-white border-[#DCE5F2] dark:border-[#274066]'
              }`}
            >
              {editUnlocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              {editUnlocked ? 'Edição Gestor' : 'Somente Consulta'}
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => onOpenTransfer()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold whitespace-nowrap"
            >
              <ArrowRightLeft className="w-4 h-4" />
              Mover integrante
            </button>
          )}
        </div>
      </div>

      {!isGestor && (
        <div className="rounded-xl bg-[#EEF4FC] dark:bg-[#132A4F] border border-[#C9DCF3] dark:border-[#294978] px-4 py-3 text-sm text-[#0B1E3F] dark:text-slate-100">
          Sua conta autenticada possui perfil <strong>Somente Consulta</strong>. Alterações na planilha e tarefas exigem perfil Gestor.
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm font-medium border ${
            feedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Allocation Matrix Spreadsheet */}
      <section className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#EEF2F8] dark:border-[#1F3454] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white">
              Planilha de Alocação (Integrante × Projeto)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edite qualquer célula (%) e saia do campo para gravar. O SQLite recusa automaticamente se o total passar de 100%.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar integrante..."
              className="px-3 py-1.5 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
            />
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
            >
              <option value="all">Todos os grupos</option>
              {portfolio.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#132544] text-left text-xs font-semibold text-slate-600 dark:text-slate-300 border-b border-[#E2E8F2] dark:border-[#1F3454]">
                <th className="py-3 px-4 sticky left-0 bg-[#F8FAFC] dark:bg-[#132544] min-w-[210px]">Integrante</th>
                <th className="py-3 px-3 text-right min-w-[90px]">Total</th>
                {visibleProjects.map((p) => (
                  <th key={p.id} className="py-3 px-3 text-right min-w-[120px] max-w-[140px]">
                    <span className="block truncate" title={p.title}>
                      {p.title}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454]">
              {visibleMembers.map((member) => {
                const total = totalPctByMember.get(member.id) ?? 0;
                return (
                  <tr key={member.id} className="hover:bg-[#FAFBFD] dark:hover:bg-[#132544]/50">
                    <td className="py-2.5 px-4 sticky left-0 bg-white dark:bg-[#0D1B32]">
                      <button
                        type="button"
                        onClick={() => onSelectMember(member.id)}
                        className="text-left group"
                      >
                        <p className="font-semibold text-[#0B1E3F] dark:text-white group-hover:text-[#FF5A00]">
                          {member.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{member.role}</p>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span
                        className={`font-bold ${
                          total >= 100
                            ? 'text-rose-600 dark:text-rose-400'
                            : total >= 80
                            ? 'text-[#E64D00] dark:text-[#FF8A47]'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {total}%
                      </span>
                    </td>
                    {visibleProjects.map((project) => {
                      const val = project.allocations.find((a) => a.memberId === member.id)?.pct ?? 0;
                      const key = `${project.id}:${member.id}`;
                      return (
                        <td key={project.id} className="py-2 px-3 text-right">
                          <input
                            key={`${key}:${val}`}
                            type="number"
                            min={0}
                            max={100}
                            step={5}
                            disabled={!canEdit || busyCell === key}
                            defaultValue={val}
                            aria-label={`Alocação de ${member.name} em ${project.title}`}
                            onBlur={(e) => handleCellSave(project.id, member.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className={`w-16 text-right px-2 py-1 rounded border text-sm tabular-nums ${
                              val > 0
                                ? 'border-[#C9DCF3] dark:border-[#294978] bg-[#EEF4FC] dark:bg-[#132A4F] font-semibold text-[#0B1E3F] dark:text-white'
                                : 'border-[#E2E8F2] dark:border-[#1F3454] bg-white dark:bg-[#10203A] text-slate-400'
                            } disabled:opacity-60`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Split: Tasks & Inline Status */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white mb-1">Tarefas por projeto</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Clique no status para avançar entre Pendente, Em andamento e Concluída.
          </p>

          {canEdit && (
            <form onSubmit={handleAddTask} className="grid sm:grid-cols-12 gap-2 mb-5 pb-5 border-b border-[#EEF2F8] dark:border-[#1F3454]">
              <input
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Nova tarefa..."
                className="sm:col-span-5 px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              />
              <select
                value={taskProjectId}
                onChange={(e) => setTaskProjectId(e.target.value)}
                className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              >
                {portfolio.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <select
                value={taskAssigneeId}
                onChange={(e) => setTaskAssigneeId(e.target.value)}
                className="sm:col-span-2 px-2 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              >
                <option value="">Sem resp.</option>
                {portfolio.members.slice(0, 20).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name.split(' ')[0]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                Criar
              </button>
              <div className="sm:col-span-12 flex items-center gap-3 text-xs text-slate-500">
                <label className="inline-flex items-center gap-1.5">
                  Prioridade:
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as PriorityLevel)}
                    className="px-2 py-1 rounded border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A]"
                  >
                    <option value="Baixa">Baixa</option>
                    <option value="Média">Média</option>
                    <option value="Alta">Alta</option>
                  </select>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  Prazo:
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="px-2 py-1 rounded border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A]"
                  />
                </label>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454] max-h-[380px] overflow-y-auto">
            {portfolio.tasks.map((task) => {
              const project = portfolio.projects.find((p) => p.id === task.projectId);
              const assignee = portfolio.members.find((m) => m.id === task.assigneeId);
              return (
                <div key={task.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        task.status === 'Concluída'
                          ? 'line-through text-slate-400'
                          : 'text-[#0B1E3F] dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {project?.title || 'Projeto'} · {assignee?.name || 'Sem responsável'} · {task.priority}
                      {task.dueDate ? ` · ${task.dueDate}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => handleCycleTaskStatus(task.id, task.status)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                        task.status === 'Concluída'
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : task.status === 'Em andamento'
                          ? 'bg-[#FFF3EB] dark:bg-[#2B1811] text-[#E64D00] dark:text-[#FF8A47]'
                          : 'bg-slate-100 dark:bg-[#132544] text-slate-700 dark:text-slate-300'
                      } disabled:opacity-70`}
                    >
                      {task.status === 'Concluída' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {task.status}
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        aria-label={`Remover tarefa ${task.title}`}
                        className="p-1.5 rounded text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 space-y-6">
          <div>
            <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white mb-1">Status de projetos</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Atualização rápida salva no SQLite.</p>
            <div className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454] max-h-[200px] overflow-y-auto">
              {portfolio.projects.slice(0, 10).map((p) => (
                <div key={p.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-[#0B1E3F] dark:text-white">{p.title}</span>
                  <select
                    disabled={!canEdit}
                    value={p.status}
                    onChange={(e) => handleProjectStatusChange(p.id, e.target.value as ProjectStatus)}
                    className="px-2 py-1 rounded border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-xs disabled:opacity-60"
                  >
                    <option value="Planejado">Planejado</option>
                    <option value="Em andamento">Em andamento</option>
                    <option value="Em revisão">Em revisão</option>
                    <option value="Pausado">Pausado</option>
                    <option value="Concluído">Concluído</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EEF2F8] dark:border-[#1F3454]">
            <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white mb-1">Status de sistemas</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Controle de disponibilidade operacional.</p>
            <div className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454] max-h-[200px] overflow-y-auto">
              {portfolio.systems.slice(0, 10).map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-[#0B1E3F] dark:text-white">{s.name}</span>
                  <select
                    disabled={!canEdit}
                    value={s.status}
                    onChange={(e) => handleSystemStatusChange(s.id, e.target.value)}
                    className="px-2 py-1 rounded border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-xs disabled:opacity-60"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Homologação">Homologação</option>
                    <option value="Em evolução">Em evolução</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
