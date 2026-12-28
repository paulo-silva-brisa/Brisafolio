import { useState, type FormEvent } from 'react';
import { X, Mail, MapPin, Briefcase, Send } from 'lucide-react';
import type { Member, PortfolioSnapshot } from '../types';
import { api, ApiError } from '../api';

interface MemberDrawerProps {
  member: Member | null;
  onClose: () => void;
  portfolio: PortfolioSnapshot;
  canEdit: boolean;
  onUpdated: (next: PortfolioSnapshot) => void;
  onOpenTransfer: (memberId: string) => void;
}

export function MemberDrawer({
  member,
  onClose,
  portfolio,
  canEdit,
  onUpdated,
  onOpenTransfer,
}: MemberDrawerProps) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!member) return null;

  const allocs = portfolio.projects
    .map((p) => {
      const found = p.allocations.find((a) => a.memberId === member.id);
      return found ? { project: p, pct: found.pct } : null;
    })
    .filter((x): x is { project: (typeof portfolio.projects)[number]; pct: number } => Boolean(x));

  const totalPct = allocs.reduce((sum, item) => sum + item.pct, 0);
  const freePct = Math.max(0, 100 - totalPct);

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const next = await api.addMemberPost(member.id, note.trim());
      onUpdated(next);
      setNote('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar a nota.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        className="w-full max-w-md h-full bg-white dark:bg-[#0D1B32] border-l border-[#E2E8F2] dark:border-[#1F3454] p-6 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Perfil de ${member.name}`}
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-xl ${member.avatarBg} text-white font-bold flex items-center justify-center shrink-0`}
            >
              {member.initials}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0B1E3F] dark:text-white leading-tight">{member.name}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {member.role} · {member.roleCategory}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar perfil"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#193156]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300 pb-5 border-b border-[#EEF2F8] dark:border-[#1F3454]">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {member.department} · Cargo: {member.roleCategory}
            </span>
          </div>
          {member.unit && (
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{member.unit}</span>
            </div>
          )}
          {member.email && (
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{member.email}</span>
            </div>
          )}
        </div>

        <div className="py-5 border-b border-[#EEF2F8] dark:border-[#1F3454]">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-[#0B1E3F] dark:text-white">Capacidade atual</h3>
            <span
              className={`text-sm font-bold tabular-nums ${
                totalPct >= 100
                  ? 'text-rose-600 dark:text-rose-400'
                  : totalPct >= 80
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {totalPct}% / 100%
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-[#132544] overflow-hidden">
            <div
              className={`h-full transition-all ${
                totalPct >= 100 ? 'bg-rose-500' : totalPct >= 80 ? 'bg-[#FF5A00]' : 'bg-[#1D549B]'
              }`}
              style={{ width: `${Math.min(100, totalPct)}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {freePct}% disponível para novos projetos
          </p>

          <div className="mt-4 space-y-2">
            {allocs.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Sem alocação em projetos ativos.</p>
            ) : (
              allocs.map(({ project, pct }) => (
                <div
                  key={project.id}
                  className="flex items-center justify-between py-2 border-b border-[#EEF2F8] dark:border-[#1F3454] last:border-0 text-sm"
                >
                  <div>
                    <p className="font-medium text-[#0B1E3F] dark:text-white">{project.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{project.status}</p>
                  </div>
                  <span className="font-bold text-[#0B1E3F] dark:text-white tabular-nums">{pct}%</span>
                </div>
              ))
            )}
          </div>

          {canEdit && allocs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTransfer(member.id);
              }}
              className="mt-4 w-full py-2 px-3 rounded-lg bg-[#EEF4FC] dark:bg-[#132A4F] text-[#1D549B] dark:text-[#7CB0F0] hover:bg-[#DCE7F6] dark:hover:bg-[#193156] text-sm font-semibold"
            >
              Mover dedicação para outro projeto
            </button>
          )}
        </div>

        {member.skills.length > 0 && (
          <div className="py-5 border-b border-[#EEF2F8] dark:border-[#1F3454]">
            <h3 className="text-sm font-bold text-[#0B1E3F] dark:text-white mb-2">Competências</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {member.skills.join(' · ')}
            </p>
          </div>
        )}

        <div className="py-5">
          <h3 className="text-sm font-bold text-[#0B1E3F] dark:text-white mb-3">Atualizações &amp; notas</h3>
          {canEdit && (
            <form onSubmit={handleAddNote} className="mb-4 space-y-2">
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Registrar acompanhamento no perfil..."
                className="w-full px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              />
              {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
              <button
                type="submit"
                disabled={saving || !note.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] disabled:opacity-50 text-white text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                {saving ? 'Salvando...' : 'Publicar nota'}
              </button>
            </form>
          )}
          <div className="space-y-3">
            {member.posts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Nenhuma atualização registrada.</p>
            ) : (
              member.posts.map((post) => (
                <div key={post.id} className="pb-3 border-b border-[#EEF2F8] dark:border-[#1F3454] last:border-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{post.date}</p>
                  <p className="text-sm text-[#0B1E3F] dark:text-slate-200 mt-0.5">{post.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
