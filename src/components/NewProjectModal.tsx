import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, ApiError } from '../api';
import type { PortfolioSnapshot, PriorityLevel, ProjectStatus } from '../types';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  portfolio: PortfolioSnapshot;
  onUpdated: (next: PortfolioSnapshot) => void;
}

export function NewProjectModal({ open, onClose, portfolio, onUpdated }: NewProjectModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [groupId, setGroupId] = useState(portfolio.groups[0]?.id || '');
  const [status, setStatus] = useState<ProjectStatus>('Planejado');
  const [priority, setPriority] = useState<PriorityLevel>('Média');
  const [progress, setProgress] = useState(0);
  const [startDate, setStartDate] = useState('2027-01-05');
  const [dueDate, setDueDate] = useState('2027-04-30');
  const [logo, setLogo] = useState('svg:rocket');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const next = await api.createProject({
        title,
        description,
        groupId: groupId || portfolio.groups[0]?.id || '',
        status,
        priority,
        progress,
        startDate,
        dueDate,
        logo,
        systems: [],
        tags: [],
      });
      onUpdated(next);
      setTitle('');
      setDescription('');
      setProgress(0);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao criar projeto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="new-project-title" className="text-lg font-bold text-[#0B1E3F] dark:text-white">
            Novo Projeto
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#193156]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Nome do projeto</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Nova Jornada de Faturamento"
              className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Descrição</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Objetivo e escopo principal."
              className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Grupo responsável</label>
              <select
                value={groupId || portfolio.groups[0]?.id || ''}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              >
                {portfolio.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Ícone / Logo</label>
              <select
                value={logo}
                onChange={(e) => setLogo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              >
                <option value="svg:rocket">Foguete</option>
                <option value="svg:zap">Automação</option>
                <option value="svg:compass">Design</option>
                <option value="/assets/aistudio/logo_pix_recorrente_1797964781948_9acede71.jpg">Pix / Pagamentos</option>
                <option value="/assets/aistudio/logo_lakehouse_dados_1797964780705_ff4245a9.jpg">Dados / Lakehouse</option>
                <option value="/assets/aistudio/logo_portal_b2b_1797964781838_326991dd.jpg">Portal B2B</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              >
                <option value="Planejado">Planejado</option>
                <option value="Em andamento">Em andamento</option>
                <option value="Em revisão">Em revisão</option>
                <option value="Pausado">Pausado</option>
                <option value="Concluído">Concluído</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              >
                <option value="Alta">Alta</option>
                <option value="Média">Média</option>
                <option value="Baixa">Baixa</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Progresso (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Início</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Previsão</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] disabled:opacity-50 text-white text-sm font-semibold"
            >
              {saving ? 'Salvando...' : 'Criar Projeto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
