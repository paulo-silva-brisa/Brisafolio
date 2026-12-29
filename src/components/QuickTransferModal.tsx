import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRightLeft, X } from 'lucide-react';
import type { PortfolioSnapshot } from '../types';
import { api, ApiError } from '../api';

interface QuickTransferModalProps {
  open: boolean;
  onClose: () => void;
  portfolio: PortfolioSnapshot;
  onUpdated: (next: PortfolioSnapshot) => void;
  initialMemberId?: string;
}

export function QuickTransferModal({
  open,
  onClose,
  portfolio,
  onUpdated,
  initialMemberId,
}: QuickTransferModalProps) {
  const allocatedMembers = useMemo(
    () =>
      portfolio.members.filter((m) =>
        portfolio.projects.some((p) => p.allocations.some((a) => a.memberId === m.id && a.pct > 0)),
      ),
    [portfolio],
  );

  const [memberId, setMemberId] = useState(initialMemberId || allocatedMembers[0]?.id || '');
  const sourceProjects = useMemo(
    () =>
      portfolio.projects.filter((p) =>
        p.allocations.some((a) => a.memberId === memberId && a.pct > 0),
      ),
    [portfolio.projects, memberId],
  );
  const [fromProjectId, setFromProjectId] = useState(sourceProjects[0]?.id || '');
  const [toProjectId, setToProjectId] = useState(
    portfolio.projects.find((p) => p.id !== sourceProjects[0]?.id)?.id || '',
  );
  const [pct, setPct] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const currentSourceAlloc =
    portfolio.projects
      .find((p) => p.id === fromProjectId)
      ?.allocations.find((a) => a.memberId === memberId)?.pct ?? 0;

  const handleMemberChange = (nextMemberId: string) => {
    setMemberId(nextMemberId);
    const nextSources = portfolio.projects.filter((p) =>
      p.allocations.some((a) => a.memberId === nextMemberId && a.pct > 0),
    );
    const src = nextSources[0]?.id || '';
    setFromProjectId(src);
    setToProjectId(portfolio.projects.find((p) => p.id !== src)?.id || '');
    const maxSrc = nextSources[0]?.allocations.find((a) => a.memberId === nextMemberId)?.pct ?? 10;
    setPct(Math.min(20, maxSrc));
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const next = await api.transferAllocation({
        memberId,
        fromProjectId,
        toProjectId,
        pct,
      });
      onUpdated(next);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao transferir dedicação.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-[#FF5A00]" />
            <h2 id="transfer-modal-title" className="text-lg font-bold text-[#0B1E3F] dark:text-white">
              Mover integrante
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#193156]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
          Transfere dedicação entre projetos mantendo o limite máximo de 100% por integrante.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">Integrante</label>
            <select
              value={memberId}
              onChange={(e) => handleMemberChange(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
            >
              {allocatedMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">
              Projeto de origem
            </label>
            <select
              value={fromProjectId}
              onChange={(e) => {
                setFromProjectId(e.target.value);
                if (e.target.value === toProjectId) {
                  setToProjectId(portfolio.projects.find((p) => p.id !== e.target.value)?.id || '');
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
            >
              {sourceProjects.map((p) => {
                const alloc = p.allocations.find((a) => a.memberId === memberId)?.pct ?? 0;
                return (
                  <option key={p.id} value={p.id}>
                    {p.title} ({alloc}% atual)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1">
              Projeto de destino
            </label>
            <select
              value={toProjectId}
              onChange={(e) => setToProjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
            >
              {portfolio.projects
                .filter((p) => p.id !== fromProjectId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-medium text-[#0B1E3F] dark:text-slate-200">Percentual a mover</label>
              <span className="text-sm font-bold text-[#FF5A00] tabular-nums">{pct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={Math.max(5, currentSourceAlloc)}
              step={5}
              value={Math.min(pct, Math.max(5, currentSourceAlloc))}
              onChange={(e) => setPct(Number(e.target.value))}
              className="w-full"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Disponível na origem: {currentSourceAlloc}%
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-sm font-semibold text-slate-700 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !fromProjectId || !toProjectId || currentSourceAlloc === 0}
              className="px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] disabled:opacity-50 text-white text-sm font-semibold"
            >
              {saving ? 'Movendo...' : 'Transferir'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
