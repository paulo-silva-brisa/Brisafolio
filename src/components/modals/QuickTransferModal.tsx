import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeftRight, ArrowRight, CheckCircle2, X } from 'lucide-react';
import { BrisafolioState } from '../../types/brisafolio';
import { getMemberTotalAllocation, MAX_ALLOCATION } from '../../utils/brisafolio';
import { MemberAvatar } from '../MemberAvatar';

interface QuickTransferModalProps {
  open: boolean;
  state: BrisafolioState;
  defaultMemberId?: string;
  defaultFromProjectId?: string;
  onClose: () => void;
  onTransfer: (payload: {
    memberId: string;
    fromProjectId: string; // '' when adding directly without removing from another
    toProjectId: string;
    pct: number;
    moveAll: boolean;
  }) => void;
}

export const QuickTransferModal: React.FC<QuickTransferModalProps> = ({
  open,
  state,
  defaultMemberId,
  defaultFromProjectId,
  onClose,
  onTransfer,
}) => {
  const [memberId, setMemberId] = useState<string>('');
  const [fromProjectId, setFromProjectId] = useState<string>('');
  const [toProjectId, setToProjectId] = useState<string>('');
  const [pct, setPct] = useState<number>(25);
  const [moveAll, setMoveAll] = useState<boolean>(true);

  useEffect(() => {
    if (!open) return;
    const initMember = defaultMemberId || state.members[0]?.id || '';
    setMemberId(initMember);

    const memberProjects = state.projects.filter((p) =>
      p.allocations.some((a) => a.memberId === initMember)
    );
    const initFrom =
      defaultFromProjectId && memberProjects.some((p) => p.id === defaultFromProjectId)
        ? defaultFromProjectId
        : memberProjects[0]?.id || '';
    setFromProjectId(initFrom);

    const initFromAlloc =
      state.projects
        .find((p) => p.id === initFrom)
        ?.allocations.find((a) => a.memberId === initMember)?.pct ?? 25;
    setPct(initFromAlloc);
    setMoveAll(true);

    const candidateTarget = state.projects.find((p) => p.id !== initFrom);
    setToProjectId(candidateTarget?.id || '');
  }, [open, defaultMemberId, defaultFromProjectId, state.members, state.projects]);

  const member = state.members.find((m) => m.id === memberId) ?? null;

  const memberCurrentProjects = useMemo(() => {
    if (!memberId) return [];
    return state.projects
      .map((p) => ({
        project: p,
        pct: p.allocations.find((a) => a.memberId === memberId)?.pct ?? 0,
      }))
      .filter((x) => x.pct > 0);
  }, [state.projects, memberId]);

  const fromAlloc = useMemo(() => {
    if (!fromProjectId || !memberId) return 0;
    return (
      state.projects
        .find((p) => p.id === fromProjectId)
        ?.allocations.find((a) => a.memberId === memberId)?.pct ?? 0
    );
  }, [state.projects, fromProjectId, memberId]);

  const effectivePct = fromProjectId && moveAll ? fromAlloc : pct;
  const totalBefore = memberId ? getMemberTotalAllocation(state.projects, memberId) : 0;
  const removedPct = fromProjectId ? Math.min(effectivePct, fromAlloc) : 0;
  const targetExisting = toProjectId
    ? state.projects
        .find((p) => p.id === toProjectId)
        ?.allocations.find((a) => a.memberId === memberId)?.pct ?? 0
    : 0;
  const totalAfter = fromProjectId
    ? totalBefore - removedPct + effectivePct
    : totalBefore + effectivePct;
  const valid =
    Boolean(memberId) &&
    Boolean(toProjectId) &&
    toProjectId !== fromProjectId &&
    effectivePct >= 5 &&
    totalAfter <= MAX_ALLOCATION &&
    (!fromProjectId || fromAlloc > 0);

  if (!open) return null;

  const handleMemberChange = (nextId: string) => {
    setMemberId(nextId);
    const projs = state.projects.filter((p) => p.allocations.some((a) => a.memberId === nextId));
    const nextFrom = projs[0]?.id || '';
    setFromProjectId(nextFrom);
    const nextFromPct =
      state.projects
        .find((p) => p.id === nextFrom)
        ?.allocations.find((a) => a.memberId === nextId)?.pct ?? 20;
    setPct(nextFromPct);
    const nextTarget = state.projects.find((p) => p.id !== nextFrom);
    if (nextTarget) setToProjectId(nextTarget.id);
  };

  const handleFromChange = (nextFrom: string) => {
    setFromProjectId(nextFrom);
    if (nextFrom) {
      const fPct =
        state.projects
          .find((p) => p.id === nextFrom)
          ?.allocations.find((a) => a.memberId === memberId)?.pct ?? 20;
      setPct(fPct);
    }
    if (toProjectId === nextFrom) {
      const alt = state.projects.find((p) => p.id !== nextFrom);
      setToProjectId(alt?.id || '');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onTransfer({
      memberId,
      fromProjectId,
      toProjectId,
      pct: effectivePct,
      moveAll: Boolean(fromProjectId && moveAll),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-transfer-title"
    >
      <button
        type="button"
        aria-label="Fechar modal"
        onClick={onClose}
        className="absolute inset-0 bg-[#071324]/60 backdrop-blur-[2px] cursor-default"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg rounded-[30px] bg-white text-[#0B1E3F] border border-[#E2E8F2] shadow-2xl overflow-hidden animate-fade-in"
      >
        <div className="bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white px-6 py-5 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FF7A2F]">
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              Realocação rápida · Limite 100%
            </p>
            <h2 id="quick-transfer-title" className="font-display text-xl font-bold leading-tight">
              Mover integrante entre projetos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Member */}
          <div className="space-y-1.5">
            <label htmlFor="qt-member" className="text-xs font-bold text-slate-600 block">
              Integrante
            </label>
            <div className="flex items-center gap-3">
              {member && (
                <MemberAvatar member={member} className="w-10 h-10 rounded-full text-xs shrink-0" />
              )}
              <select
                id="qt-member"
                value={memberId}
                onChange={(e) => handleMemberChange(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-bold text-[#0B1E3F]"
              >
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.role} ({getMemberTotalAllocation(state.projects, m.id)}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* From -> To */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="qt-from" className="text-xs font-bold text-slate-600 block">
                Projeto de origem
              </label>
              <select
                id="qt-from"
                value={fromProjectId}
                onChange={(e) => handleFromChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F]"
              >
                <option value="">Somente adicionar (sem remover)</option>
                {memberCurrentProjects.map(({ project, pct: pPct }) => (
                  <option key={project.id} value={project.id}>
                    {project.title} ({pPct}%)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="qt-to" className="text-xs font-bold text-slate-600 block">
                Projeto de destino
              </label>
              <select
                id="qt-to"
                value={toProjectId}
                onChange={(e) => setToProjectId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl bg-[#FFF3EB] border border-[#FFD9C2] text-xs font-semibold text-[#0B1E3F]"
              >
                {state.projects
                  .filter((p) => p.id !== fromProjectId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.status})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Percentage Controls */}
          <div className="rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] p-4 space-y-3">
            {fromProjectId && (
              <label className="flex items-center gap-2 text-xs font-bold text-[#0B1E3F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={moveAll}
                  onChange={(e) => setMoveAll(e.target.checked)}
                  className="rounded accent-[#FF5A00]"
                />
                Transferir toda a dedicação da origem ({fromAlloc}%)
              </label>
            )}

            {(!fromProjectId || !moveAll) && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-600">Percentual a transferir/alocar</span>
                  <span className="font-mono text-[#FF5A00]">{effectivePct}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={fromProjectId ? Math.max(5, fromAlloc) : 100}
                  step={5}
                  value={effectivePct}
                  onChange={(e) => setPct(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}

            {/* Live Impact Summary */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F2] text-xs">
              <div className="flex items-center gap-2 font-bold">
                <span className="text-slate-500">Carga atual:</span>
                <span className="font-mono">{totalBefore}%</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                <span
                  className={`font-mono ${
                    totalAfter > MAX_ALLOCATION ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {totalAfter}%
                </span>
              </div>
              {totalAfter > MAX_ALLOCATION ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
                  <AlertCircle className="w-3.5 h-3.5" /> Acima de 100%
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saldo: {MAX_ALLOCATION - totalAfter}%
                </span>
              )}
            </div>
            {targetExisting > 0 && (
              <p className="text-[11px] text-slate-500">
                No destino, este integrante já possui {targetExisting}% (passará para{' '}
                <strong>{targetExisting + effectivePct}%</strong>).
              </p>
            )}
            {totalAfter > MAX_ALLOCATION && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-300 text-[11px] font-semibold text-rose-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Alocação bloqueada: {member?.name ?? 'este integrante'} ficaria com{' '}
                  <strong>{totalAfter}%</strong>, excedendo o limite de 100% em{' '}
                  <strong>{totalAfter - MAX_ALLOCATION}%</strong>. Reduza o percentual ou escolha um
                  projeto de origem.
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 bg-[#FAFBFD] border-t border-[#E2E8F2] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-white border border-[#E2E8F2] text-xs font-bold text-[#0B1E3F] hover:border-[#1D549B]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="px-5 py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition-all"
          >
            Confirmar movimentação
          </button>
        </div>
      </form>
    </div>
  );
};
