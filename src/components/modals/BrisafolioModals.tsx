import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  ExternalLink,
  FolderKanban,
  Layers,
  Plus,
  QrCode,
  Search,
  Server,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BrisafolioState,
  Department,
  GroupStatus,
  IntegratedSystem,
  Member,
  Project,
  ProjectAllocation,
  ProjectPriority,
  ProjectStatus,
  ResponsibleGroup,
  Seniority,
  Shift,
  SystemCategory,
  SystemStatus,
  VacationEntry,
  VacationStatus,
} from '../../types/brisafolio';
import { DEPARTMENTS, SYSTEM_CATEGORIES } from '../../data/brisafolioData';
import {
  getDeadlineInfo,
  getGroupAccentClasses,
  getMemberTotalAllocation,
  getVacationDays,
  inferProjectLogo,
  MAX_ALLOCATION,
  normalizeSystemUrl,
  PROJECT_LOGO_PRESETS,
} from '../../utils/brisafolio';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { MemberAvatar } from '../MemberAvatar';

/* ============================================================
   Shared Modal Shell
   ============================================================ */
interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-xl',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1E3F]/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col bg-white rounded-[32px] border border-[#DCE5F2] shadow-[0_24px_64px_-16px_rgba(11,30,63,0.4)] overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#EEF2F8] flex items-center justify-between gap-3 shrink-0 bg-gradient-to-r from-[#FFF8F4] via-white to-[#F4F8FE]">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="w-10 h-10 rounded-2xl bg-[#FFF3EB] border border-[#FFD9C2] text-[#FF5A00] flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold text-[#0B1E3F] truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-9 h-9 rounded-2xl bg-[#F4F7FC] hover:bg-[#E6EEF9] text-slate-500 hover:text-[#0B1E3F] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
};

/* ============================================================
   1. Edit Allocation Modal (strict <= 100% cap)
   ============================================================ */
interface EditAllocationModalProps {
  open: boolean;
  memberId: string | null;
  state: BrisafolioState;
  onClose: () => void;
  onSave: (memberId: string, allocationsByProject: Record<string, number>) => void;
}

export const EditAllocationModal: React.FC<EditAllocationModalProps> = ({
  open,
  memberId,
  state,
  onClose,
  onSave,
}) => {
  const member = useMemo(
    () => state.members.find((m) => m.id === memberId) ?? null,
    [state.members, memberId]
  );

  const [values, setValues] = useState<Record<string, number>>({});
  const [addProjectId, setAddProjectId] = useState('');

  useEffect(() => {
    if (!open || !memberId) return;
    const next: Record<string, number> = {};
    state.projects.forEach((p) => {
      const al = p.allocations.find((a) => a.memberId === memberId);
      if (al) next[p.id] = al.pct;
    });
    setValues(next);
    setAddProjectId('');
  }, [open, memberId, state.projects]);

  const allocatedProjects = useMemo(
    () => state.projects.filter((p) => Object.prototype.hasOwnProperty.call(values, p.id)),
    [state.projects, values]
  );

  const unallocatedProjects = useMemo(
    () => state.projects.filter((p) => !Object.prototype.hasOwnProperty.call(values, p.id)),
    [state.projects, values]
  );

  const total = useMemo(
    () => Object.values(values).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0),
    [values]
  );
  const overLimit = total > MAX_ALLOCATION;
  const excess = Math.max(0, total - MAX_ALLOCATION);
  const remaining = Math.max(0, MAX_ALLOCATION - total);

  if (!member) return null;

  const updatePct = (projectId: string, raw: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(raw || 0)));
    setValues((prev) => ({ ...prev, [projectId]: clamped }));
  };

  const handleRemoveProject = (projectId: string) => {
    setValues((prev) => {
      const copy = { ...prev };
      delete copy[projectId];
      return copy;
    });
  };

  const handleAddProject = () => {
    if (!addProjectId) return;
    setValues((prev) => ({ ...prev, [addProjectId]: Math.min(20, remaining) || 10 }));
    setAddProjectId('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (overLimit) return;
    onSave(member.id, values);
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`Alocação de ${member.name}`}
      subtitle={`${member.role} · Turno ${member.shift}`}
      icon={<SlidersHorizontal className="w-5 h-5" />}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Live 100% Cap Readout */}
        <div
          className={`rounded-3xl p-4 border transition-colors ${
            overLimit
              ? 'bg-rose-50 border-rose-200'
              : total === 100
                ? 'bg-[#FFF3EB] border-[#FFD9C2]'
                : 'bg-[#EEF4FC] border-[#C9DCF3]'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold mb-2">
            <span className={overLimit ? 'text-rose-700' : 'text-[#0B1E3F]'}>
              {overLimit
                ? `Limite excedido em ${excess}%`
                : `Saldo livre disponível: ${remaining}%`}
            </span>
            <span
              className={`font-mono text-sm tabular-nums ${
                overLimit ? 'text-rose-700' : total >= 70 ? 'text-[#E64D00]' : 'text-[#1D549B]'
              }`}
            >
              {total}% / 100%
            </span>
          </div>
          <div className="w-full h-3 bg-white/80 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                overLimit
                  ? 'bg-rose-600'
                  : total >= 70
                    ? 'bg-gradient-to-r from-[#FF7A2F] to-[#FF5A00]'
                    : 'bg-gradient-to-r from-[#3B76BF] to-[#1D549B]'
              }`}
              style={{ width: `${Math.min(total, 100)}%` }}
            />
          </div>
        </div>

        {overLimit && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              A soma das alocações não pode ultrapassar 100%. Reduza {excess}% para liberar o
              salvamento.
            </span>
          </div>
        )}

        {/* Active Projects Sliders */}
        <div className="space-y-3">
          {allocatedProjects.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6 bg-[#F6F8FC] rounded-2xl border border-dashed border-[#CBD7EA]">
              Nenhum projeto vinculado. Adicione um projeto abaixo para alocar horas.
            </p>
          ) : (
            allocatedProjects.map((proj) => {
              const grp = state.groups.find((g) => g.id === proj.groupId);
              const val = values[proj.id] ?? 0;
              return (
                <div
                  key={proj.id}
                  className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F2] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0B1E3F] truncate">{proj.title}</p>
                      <p className="text-[11px] font-semibold text-[#1D549B] truncate">
                        Grupo: {grp?.name ?? 'Sem grupo'} · {proj.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveProject(proj.id)}
                      title="Remover deste projeto"
                      aria-label={`Remover ${proj.title}`}
                      className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={val}
                      onChange={(e) => updatePct(proj.id, Number(e.target.value))}
                      className="flex-1 cursor-pointer"
                      aria-label={`Percentual em ${proj.title}`}
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={5}
                        value={val}
                        onChange={(e) => updatePct(proj.id, Number(e.target.value))}
                        className="w-16 px-2.5 py-1.5 rounded-xl bg-white border border-[#DCE5F2] text-xs font-mono font-bold text-center text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Add another project */}
        {unallocatedProjects.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#EEF2F8]">
            <select
              value={addProjectId}
              onChange={(e) => setAddProjectId(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="">Adicionar em outro projeto...</option>
              {unallocatedProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddProject}
              disabled={!addProjectId}
              className="px-4 py-2.5 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] hover:text-white disabled:opacity-40 text-[#1D549B] text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Incluir
            </button>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EEF2F8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={overLimit}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-[0_8px_22px_-6px_rgba(255,90,0,0.4)] transition-all"
          >
            Salvar alocação
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================
   2. Project Modal (create/edit, Grupo Responsável, 2-5 members, <=100%)
   ============================================================ */
interface ProjectModalProps {
  open: boolean;
  editingProject: Project | null;
  defaultGroupId?: string;
  state: BrisafolioState;
  onClose: () => void;
  onSave: (projectData: Omit<Project, 'id'>, editingId?: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  editingProject,
  defaultGroupId,
  state,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [logo, setLogo] = useState<string>('');
  const [manualLogo, setManualLogo] = useState(false);
  const [groupId, setGroupId] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Planejado');
  const [priority, setPriority] = useState<ProjectPriority>('Média');
  const [progress, setProgress] = useState(0);
  const [startDate, setStartDate] = useState('2026-12-22');
  const [dueDate, setDueDate] = useState('2027-02-28');
  const [systemsText, setSystemsText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [selectedAllocs, setSelectedAllocs] = useState<Record<string, number>>({});
  const [memberSearch, setMemberSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const logoUploadRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editingProject) {
      setTitle(editingProject.title);
      setDescription(editingProject.description);
      setLogo(editingProject.logo || inferProjectLogo(editingProject.title, editingProject.tags));
      setManualLogo(Boolean(editingProject.logo));
      setGroupId(editingProject.groupId);
      setStatus(editingProject.status);
      setPriority(editingProject.priority ?? 'Média');
      setProgress(editingProject.progress);
      setStartDate(editingProject.startDate);
      setDueDate(editingProject.dueDate);
      setSystemsText((editingProject.systems ?? []).join(', '));
      setTagsText(editingProject.tags.join(', '));
      const map: Record<string, number> = {};
      editingProject.allocations.forEach((a) => {
        map[a.memberId] = a.pct;
      });
      setSelectedAllocs(map);
    } else {
      setTitle('');
      setDescription('');
      setLogo('svg:sparkles');
      setManualLogo(false);
      setGroupId(defaultGroupId || state.groups[0]?.id || '');
      setStatus('Planejado');
      setPriority('Média');
      setProgress(10);
      setStartDate('2026-12-22');
      setDueDate('2027-02-28');
      setSystemsText('');
      setTagsText('');
      setSelectedAllocs({});
    }
    setMemberSearch('');
    setErrorMsg(null);
  }, [open, editingProject, defaultGroupId, state.groups]);

  const knownSystems = useMemo(() => {
    const set = new Set<string>();
    state.systems.forEach((s) => set.add(s.name));
    state.projects.forEach((p) => (p.systems ?? []).forEach((s) => set.add(s)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state.systems, state.projects]);

  const handleToggleSuggestedSystem = (sys: string) => {
    const current = systemsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.some((s) => s.toLowerCase() === sys.toLowerCase());
    const next = exists
      ? current.filter((s) => s.toLowerCase() !== sys.toLowerCase())
      : [...current, sys];
    setSystemsText(next.join(', '));
  };

  // Automatically suggest matching logo when typing project name or tags (e.g. "canino" -> dog logo)
  useEffect(() => {
    if (!open || manualLogo) return;
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    setLogo(inferProjectLogo(title, tags));
  }, [open, title, tagsText, manualLogo]);

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Selecione um arquivo de imagem válido (PNG, JPG ou SVG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogo(reader.result);
        setManualLogo(true);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const deadlinePreview = useMemo(() => getDeadlineInfo(dueDate, status), [dueDate, status]);

  const otherProjects = useMemo(
    () => state.projects.filter((p) => p.id !== editingProject?.id),
    [state.projects, editingProject]
  );

  const selectedCount = Object.keys(selectedAllocs).length;

  const toggleMember = (m: Member) => {
    setSelectedAllocs((prev) => {
      if (Object.prototype.hasOwnProperty.call(prev, m.id)) {
        const copy = { ...prev };
        delete copy[m.id];
        return copy;
      }
      const otherUsed = getMemberTotalAllocation(otherProjects, m.id);
      const free = Math.max(0, MAX_ALLOCATION - otherUsed);
      return { ...prev, [m.id]: free >= 20 ? 20 : free };
    });
    setErrorMsg(null);
  };

  const handlePctChange = (memberId: string, raw: number) => {
    const val = Math.max(5, Math.min(100, Math.round(raw || 0)));
    setSelectedAllocs((prev) => ({ ...prev, [memberId]: val }));
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Informe o nome do projeto.');
      return;
    }
    if (!groupId) {
      setErrorMsg('Selecione um grupo responsável para o projeto.');
      return;
    }
    if (selectedCount < 2 || selectedCount > 5) {
      setErrorMsg('Por favor selecione entre 2 e 5 integrantes para compor a equipe do projeto.');
      return;
    }
    if (!dueDate) {
      setErrorMsg('Defina a data final do período de entrega.');
      return;
    }
    if (startDate && dueDate < startDate) {
      setErrorMsg('O fim do período de entrega não pode ser anterior ao início.');
      return;
    }

    const allocations: ProjectAllocation[] = [];
    for (const [memberId, pct] of Object.entries(selectedAllocs)) {
      const m = state.members.find((x) => x.id === memberId);
      const otherUsed = getMemberTotalAllocation(otherProjects, memberId);
      if (pct <= 0) {
        setErrorMsg(`Defina um percentual válido (mín. 5%) para ${m?.name ?? 'o integrante'}.`);
        return;
      }
      if (otherUsed + pct > MAX_ALLOCATION) {
        setErrorMsg(
          `${m?.name ?? 'Integrante'} ficaria com ${otherUsed + pct}% (acima do limite de 100%). Reduza para até ${Math.max(0, MAX_ALLOCATION - otherUsed)}%.`
        );
        return;
      }
      allocations.push({ memberId, pct });
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const systems = systemsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave(
      {
        title: title.trim(),
        description: description.trim() || 'Projeto cadastrado no portfólio de squads.',
        logo: logo || inferProjectLogo(title, tags),
        groupId,
        status,
        priority,
        progress: Math.max(0, Math.min(100, Math.round(progress))),
        startDate,
        dueDate,
        systems,
        tags: tags.length > 0 ? tags : ['Squad'],
        allocations,
        tasks: editingProject?.tasks,
      },
      editingProject?.id
    );
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editingProject ? 'Editar projeto' : 'Novo projeto'}
      subtitle="Defina o grupo responsável e aloque de 2 a 5 pessoas (teto 100%)"
      icon={<FolderKanban className="w-5 h-5" />}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Nome do projeto *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Projeto Canino, Renovação do Portal..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white"
            />
          </div>

          {/* Logo do Projeto Picker */}
          <div className="sm:col-span-2 rounded-3xl bg-[#F8FAFC] border border-[#DCE5F2] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <ProjectLogoBadge logo={logo} title={title || 'Projeto'} size="md" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B1E3F]">Logo do projeto</p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#FF5A00] shrink-0" />
                    {manualLogo
                      ? 'Logo selecionada manualmente'
                      : 'Sugerida automaticamente pelo nome (ex: "canino" → cachorro)'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {manualLogo && (
                  <button
                    type="button"
                    onClick={() => setManualLogo(false)}
                    className="px-3 py-1.5 rounded-full bg-white border border-[#DCE5F2] text-[11px] font-bold text-[#1D549B] hover:border-[#1D549B]"
                  >
                    Auto
                  </button>
                )}
                <input
                  ref={logoUploadRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadLogo}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoUploadRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] hover:text-white border border-[#C9DCF3] text-[11px] font-bold text-[#1D549B] flex items-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3 h-3" /> Enviar logo
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {PROJECT_LOGO_PRESETS.map((preset) => {
                const active = logo === preset.value;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setLogo(preset.value);
                      setManualLogo(true);
                    }}
                    className={`flex flex-col items-center gap-1 p-1.5 rounded-2xl border-2 shrink-0 transition-all ${
                      active
                        ? 'border-[#FF5A00] bg-[#FFF3EB] shadow-sm'
                        : 'border-transparent bg-white hover:border-[#C9DCF3]'
                    }`}
                  >
                    <ProjectLogoBadge logo={preset.value} title={preset.label} size="sm" />
                    <span className="text-[10px] font-bold text-[#0B1E3F] whitespace-nowrap">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Descrição executiva
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resuma o objetivo e o valor entregue pelo projeto..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Grupo responsável *
            </label>
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#EEF4FC] border border-[#C9DCF3] text-xs font-bold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              {state.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {g.area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            >
              <option value="Planejado">Planejado</option>
              <option value="Em andamento">Em andamento</option>
              <option value="Em revisão">Em revisão</option>
              <option value="Concluído">Concluído</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Prioridade</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Alta', 'Média', 'Baixa'] as ProjectPriority[]).map((prio) => {
                const active = priority === prio;
                const activeCls =
                  prio === 'Alta'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : prio === 'Média'
                      ? 'bg-[#FF5A00] text-white border-[#FF5A00]'
                      : 'bg-[#1D549B] text-white border-[#1D549B]';
                return (
                  <button
                    key={prio}
                    type="button"
                    onClick={() => setPriority(prio)}
                    className={`py-2 rounded-2xl border text-xs font-bold transition-all ${
                      active
                        ? activeCls
                        : 'bg-[#F6F8FC] border-[#DCE5F2] text-[#0B1E3F] hover:border-[#FF5A00]'
                    }`}
                  >
                    {prio}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Período de entrega · Início
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Período de entrega · Fim *
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF8F4] border border-[#FFD9C2] text-xs font-bold text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            />
            <p className={`text-[10px] font-bold mt-1 ${deadlinePreview.textClass}`}>
              {deadlinePreview.label}
            </p>
          </div>

          {/* Sistemas Field */}
          <div className="sm:col-span-2 rounded-3xl bg-[#F6F9FE] border border-[#DCE7F6] p-4 space-y-2.5">
            <label className="text-xs font-bold text-[#1D549B] flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5" />
              Sistemas atendidos (separados por vírgula)
            </label>
            <input
              type="text"
              value={systemsText}
              onChange={(e) => setSystemsText(e.target.value)}
              placeholder="Ex: App Cliente, ERP Financeiro, Portal RH"
              className="w-full px-4 py-2.5 rounded-2xl bg-white border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            />
            {knownSystems.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {knownSystems.slice(0, 8).map((sys) => {
                  const selected = systemsText
                    .split(',')
                    .map((x) => x.trim().toLowerCase())
                    .includes(sys.toLowerCase());
                  return (
                    <button
                      key={sys}
                      type="button"
                      onClick={() => handleToggleSuggestedSystem(sys)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${
                        selected
                          ? 'bg-[#1D549B] text-white'
                          : 'bg-white border border-[#C9DCF3] text-[#1D549B] hover:border-[#1D549B]'
                      }`}
                    >
                      {selected ? `✓ ${sys}` : `+ ${sys}`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="flex justify-between text-xs font-bold text-[#0B1E3F] mb-1.5">
              <span>Progresso atual</span>
              <span className="font-mono text-[#E64D00]">{progress}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full mt-2 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Tags (separadas por vírgula)
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="API, Mobile, Pagamentos"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
        </div>

        {/* Member Allocation Picker */}
        <div className="space-y-2.5 pt-2 border-t border-[#EEF2F8]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B1E3F]">
              Equipe alocada ({selectedCount}/5 · mínimo 2)
            </span>
            <span className="text-[11px] font-semibold text-[#1D549B]">
              Soma individual ≤ 100%
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Filtrar pessoa por nome, papel ou habilidade..."
              className="w-full pl-9 pr-3 py-2 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
            {state.members
              .filter((m) => {
                const q = memberSearch.trim().toLowerCase();
                if (!q) return true;
                if (Object.prototype.hasOwnProperty.call(selectedAllocs, m.id)) return true;
                return (
                  m.name.toLowerCase().includes(q) ||
                  m.role.toLowerCase().includes(q) ||
                  m.skills.some((s) => s.toLowerCase().includes(q))
                );
              })
              .map((m) => {
              const checked = Object.prototype.hasOwnProperty.call(selectedAllocs, m.id);
              const otherUsed = getMemberTotalAllocation(otherProjects, m.id);
              const free = Math.max(0, MAX_ALLOCATION - otherUsed);
              const newTotal = checked ? otherUsed + (selectedAllocs[m.id] ?? 0) : otherUsed;
              const willExceed = checked && newTotal > MAX_ALLOCATION;

              return (
                <div
                  key={m.id}
                  className={`p-3 rounded-2xl border transition-all ${
                    willExceed
                      ? 'bg-rose-50 border-rose-300'
                      : checked
                        ? 'bg-[#FFF3EB] border-[#FFD9C2]'
                        : 'bg-[#F8FAFC] border-[#E2E8F2] hover:border-[#C9DCF3]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleMember(m)}
                      className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#FF5A00] border-[#FF5A00] text-white'
                          : 'bg-white border-[#CBD7EA] text-transparent'
                      }`}
                      aria-label={`Selecionar ${m.name}`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleMember(m)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="text-xs font-bold text-[#0B1E3F] truncate">{m.name}</p>
                      <p className="text-[10px] text-slate-500 tabular-nums">
                        Atual {otherUsed}% ·{' '}
                        <span className={free === 0 ? 'text-rose-600 font-bold' : 'text-[#1D549B] font-semibold'}>
                          Livre {free}%
                        </span>
                      </p>
                    </button>
                  </div>

                  {checked && (
                    <div className="mt-2.5 pt-2 border-t border-[#FFD9C2]/70 flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold tabular-nums ${
                          willExceed ? 'text-rose-700' : 'text-[#0B1E3F]'
                        }`}
                      >
                        Total final: {newTotal}%
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={5}
                          max={100}
                          step={5}
                          value={selectedAllocs[m.id] ?? 0}
                          onChange={(e) => handlePctChange(m.id, Number(e.target.value))}
                          className={`w-16 px-2 py-1 rounded-xl bg-white border text-xs font-mono font-bold text-center focus:outline-none ${
                            willExceed
                              ? 'border-rose-400 text-rose-700'
                              : 'border-[#FFD9C2] text-[#0B1E3F] focus:border-[#FF5A00]'
                          }`}
                        />
                        <span className="text-[11px] font-bold text-slate-500">%</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EEF2F8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-xs font-bold shadow-[0_8px_22px_-6px_rgba(255,90,0,0.4)] transition-all"
          >
            {editingProject ? 'Salvar alterações' : 'Criar projeto'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================
   3. Responsible Group Modal
   ============================================================ */
interface GroupModalProps {
  open: boolean;
  editingGroup: ResponsibleGroup | null;
  members: Member[];
  onClose: () => void;
  onSave: (groupData: Omit<ResponsibleGroup, 'id'>, editingId?: string) => void;
}

export const GroupModal: React.FC<GroupModalProps> = ({
  open,
  editingGroup,
  members,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [mission, setMission] = useState('');
  const [leadId, setLeadId] = useState('');
  const [status, setStatus] = useState<GroupStatus>('Ativa');
  const [accent, setAccent] = useState<ResponsibleGroup['accent']>('blue');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingGroup) {
      setName(editingGroup.name);
      setArea(editingGroup.area);
      setMission(editingGroup.mission);
      setLeadId(editingGroup.leadId);
      setStatus(editingGroup.status ?? 'Ativa');
      setAccent(editingGroup.accent);
    } else {
      setName('');
      setArea('');
      setMission('');
      setLeadId(members[0]?.id ?? '');
      setStatus('Ativa');
      setAccent('blue');
    }
    setErrorMsg(null);
  }, [open, editingGroup, members]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Informe o nome do grupo responsável.');
      return;
    }
    if (!area.trim()) {
      setErrorMsg('Informe a área ou frente de atuação.');
      return;
    }
    onSave(
      {
        name: name.trim(),
        area: area.trim(),
        mission: mission.trim() || 'Grupo responsável pela execução e entrega dos projetos vinculados.',
        leadId: leadId || members[0]?.id || '',
        status,
        accent,
      },
      editingGroup?.id
    );
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editingGroup ? 'Editar grupo responsável' : 'Novo grupo responsável'}
      subtitle="Organize frentes de entrega e defina um líder de referência"
      icon={<Layers className="w-5 h-5" />}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Nome do grupo *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Experiência Residencial"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Área / Frente de negócio *
          </label>
          <input
            type="text"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="Ex: Atendimento & Retenção"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Missão do grupo</label>
          <textarea
            rows={2}
            value={mission}
            onChange={(e) => setMission(e.target.value)}
            placeholder="Descreva o propósito e as entregas principais..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Líder responsável</label>
            <select
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.role}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Status da squad</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as GroupStatus)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="Ativa">Ativa</option>
              <option value="Pausada">Pausada</option>
              <option value="Encerrada">Encerrada</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-2">Cor de destaque</label>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'orange', label: 'Laranja' },
                { id: 'blue', label: 'Azul brisa' },
                { id: 'navy', label: 'Azul marinho' },
              ] as const
            ).map((opt) => {
              const cls = getGroupAccentClasses(opt.id);
              const active = accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAccent(opt.id)}
                  className={`p-3 rounded-2xl border-2 text-xs font-bold flex items-center gap-2 transition-all ${
                    active
                      ? 'border-[#0B1E3F] bg-white shadow-sm'
                      : 'border-[#E2E8F2] bg-[#F8FAFC] hover:border-[#C9DCF3]'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full ${cls.dot} shrink-0`} />
                  <span className="text-[#0B1E3F] truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EEF2F8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#0B1E3F] to-[#1D549B] hover:brightness-110 text-white text-xs font-bold shadow-[0_8px_22px_-6px_rgba(29,84,155,0.38)] transition-all"
          >
            {editingGroup ? 'Salvar grupo' : 'Criar grupo'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================
   4. Vacation Modal (Férias Programadas)
   ============================================================ */
interface VacationModalProps {
  open: boolean;
  editingVacation: VacationEntry | null;
  defaultMemberId?: string;
  members: Member[];
  onClose: () => void;
  onSave: (vacData: Omit<VacationEntry, 'id'>, editingId?: string) => void;
}

export const VacationModal: React.FC<VacationModalProps> = ({
  open,
  editingVacation,
  defaultMemberId,
  members,
  onClose,
  onSave,
}) => {
  const [memberId, setMemberId] = useState('');
  const [startDate, setStartDate] = useState('2027-01-15');
  const [endDate, setEndDate] = useState('2027-01-29');
  const [backupMemberId, setBackupMemberId] = useState('');
  const [status, setStatus] = useState<VacationStatus>('Confirmada');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingVacation) {
      setMemberId(editingVacation.memberId);
      setStartDate(editingVacation.startDate);
      setEndDate(editingVacation.endDate);
      setBackupMemberId(editingVacation.backupMemberId ?? '');
      setStatus(editingVacation.status);
      setNotes(editingVacation.notes ?? '');
    } else {
      setMemberId(defaultMemberId || members[0]?.id || '');
      setStartDate('2027-01-15');
      setEndDate('2027-01-29');
      setBackupMemberId('');
      setStatus('Em aprovação');
      setNotes('');
    }
    setErrorMsg(null);
  }, [open, editingVacation, defaultMemberId, members]);

  const totalDays = getVacationDays(startDate, endDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId) {
      setErrorMsg('Selecione o integrante.');
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      setErrorMsg('A data final deve ser igual ou posterior à data inicial.');
      return;
    }
    onSave(
      {
        memberId,
        startDate,
        endDate,
        backupMemberId: backupMemberId || null,
        status,
        notes: notes.trim() || undefined,
      },
      editingVacation?.id
    );
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editingVacation ? 'Editar período de férias' : 'Agendar férias programadas'}
      subtitle="Defina datas, status e a pessoa responsável pela cobertura"
      icon={<CalendarClock className="w-5 h-5" />}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Integrante *</label>
          <select
            value={memberId}
            onChange={(e) => {
              const next = e.target.value;
              setMemberId(next);
              if (backupMemberId === next) setBackupMemberId('');
            }}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.department}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Data de início *</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Data de retorno *</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#EEF4FC] border border-[#C9DCF3] px-4 py-2.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-[#1D549B]">Duração calculada</span>
          <span className="font-display font-bold text-[#0B1E3F] tabular-nums">
            {totalDays > 0 ? `${totalDays} ${totalDays === 1 ? 'dia' : 'dias'}` : '—'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Cobertura / Backup
            </label>
            <select
              value={backupMemberId}
              onChange={(e) => setBackupMemberId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="">Pendente de definição</option>
              {members
                .filter((m) => m.id !== memberId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as VacationStatus)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="Confirmada">Confirmada</option>
              <option value="Em aprovação">Em aprovação</option>
              <option value="Em andamento">Em andamento</option>
              <option value="Concluída">Concluída</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Observações de passagem de bastão
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Entregas prioritárias concluídas antes da saída..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F6F8FC] border border-[#DCE5F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EEF2F8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-xs font-bold shadow-[0_8px_22px_-6px_rgba(255,90,0,0.4)] transition-all"
          >
            {editingVacation ? 'Salvar alterações' : 'Agendar férias'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================
   5. QR Code / Digital Badge Modal
   ============================================================ */
interface QrCodeModalProps {
  open: boolean;
  member: Member | null;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({ open, member, onClose }) => {
  if (!member) return null;

  // Deterministic visual QR matrix seeded from member matricula
  const seed = member.matricula.replace(/\D/g, '') || '123456';
  const size = 9;
  const cells: { r: number; c: number; fill: string }[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (isCorner) continue;
      const hash = ((r * 31 + c * 17 + Number(seed[(r + c) % seed.length])) * 7) % 11;
      if (hash < 6) {
        cells.push({
          r,
          c,
          fill: hash === 0 ? '#FF5A00' : hash % 3 === 0 ? '#1D549B' : '#0B1E3F',
        });
      }
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Crachá digital"
      subtitle="Identificação corporativa · brisafólio"
      icon={<QrCode className="w-5 h-5" />}
      maxWidthClass="max-w-sm"
    >
      <div className="rounded-[28px] overflow-hidden border border-[#DCE5F2] shadow-sm">
        <div className="h-20 bg-gradient-to-r from-[#0B1E3F] via-[#1D549B] to-[#FF5A00] flex items-end justify-between px-5 pb-3 text-white">
          <span className="font-display font-bold text-sm tracking-tight">brisafólio</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            Homologação
          </span>
        </div>

        <div className="bg-white p-5 flex flex-col items-center text-center space-y-4">
          <MemberAvatar
            member={member}
            className="-mt-12 w-16 h-16 rounded-3xl font-display text-xl ring-4 ring-white shadow-md"
          />

          <div>
            <h4 className="font-display text-lg font-bold text-[#0B1E3F]">{member.name}</h4>
            <p className="text-xs font-semibold text-[#1D549B]">{member.role}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{member.unit}</p>
          </div>

          <div className="p-3.5 rounded-3xl bg-[#F6F8FC] border border-[#DCE5F2]">
            <svg viewBox="0 0 90 90" className="w-36 h-36" aria-label="Código QR corporativo">
              {/* Finder squares */}
              <rect x="2" y="2" width="24" height="24" rx="5" fill="none" stroke="#0B1E3F" strokeWidth="4" />
              <rect x="9" y="9" width="10" height="10" rx="2" fill="#FF5A00" />
              <rect x="64" y="2" width="24" height="24" rx="5" fill="none" stroke="#0B1E3F" strokeWidth="4" />
              <rect x="71" y="9" width="10" height="10" rx="2" fill="#1D549B" />
              <rect x="2" y="64" width="24" height="24" rx="5" fill="none" stroke="#0B1E3F" strokeWidth="4" />
              <rect x="9" y="71" width="10" height="10" rx="2" fill="#0B1E3F" />
              {cells.map((cell) => (
                <rect
                  key={`${cell.r}-${cell.c}`}
                  x={cell.c * 10 + 1}
                  y={cell.r * 10 + 1}
                  width="8"
                  height="8"
                  rx="2"
                  fill={cell.fill}
                />
              ))}
            </svg>
          </div>

          <div className="w-full pt-3 border-t border-[#EEF2F8] flex items-center justify-between text-[11px]">
            <span className="text-slate-400 font-semibold">Matrícula</span>
            <span className="font-mono font-bold text-[#0B1E3F]">#{member.matricula}</span>
          </div>
          <div className="w-full text-[11px] flex items-center justify-between">
            <span className="text-slate-400 font-semibold">E-mail</span>
            <span className="font-semibold text-[#0B1E3F] truncate max-w-[190px]">
              {member.email}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full mt-4 py-2.5 rounded-full bg-[#0B1E3F] hover:bg-[#1D549B] text-white text-xs font-bold transition-colors"
      >
        Fechar crachá
      </button>
    </ModalShell>
  );
};

/* ============================================================
   6. Confirm Modal (replaces window.confirm)
   ============================================================ */
interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirmar exclusão',
  onCancel,
  onConfirm,
}) => {
  return (
    <ModalShell
      open={open}
      onClose={onCancel}
      title={title}
      icon={<AlertCircle className="w-5 h-5" />}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors shadow-sm"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ============================================================
   7. Integrated System Modal (CRUD with URL link)
   ============================================================ */
interface SystemModalProps {
  open: boolean;
  editingSystem: IntegratedSystem | null;
  groups: ResponsibleGroup[];
  onClose: () => void;
  onSave: (systemData: Omit<IntegratedSystem, 'id'>, editingId?: string) => void;
}

export const SystemModal: React.FC<SystemModalProps> = ({
  open,
  editingSystem,
  groups,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SystemCategory>('Portal Web');
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState<SystemStatus>('Homologação');
  const [ownerGroupId, setOwnerGroupId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSystem) {
      setName(editingSystem.name);
      setDescription(editingSystem.description);
      setCategory(editingSystem.category);
      setUrl(editingSystem.url);
      setStatus(editingSystem.status);
      setOwnerGroupId(editingSystem.ownerGroupId ?? groups[0]?.id ?? '');
    } else {
      setName('');
      setDescription('');
      setCategory('Portal Web');
      setUrl('https://');
      setStatus('Homologação');
      setOwnerGroupId(groups[0]?.id ?? '');
    }
    setErrorMsg(null);
  }, [open, editingSystem, groups]);

  const previewUrl = normalizeSystemUrl(url);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Informe o nome do sistema.');
      return;
    }
    const cleanUrl = url.trim();
    const safeUrl = cleanUrl ? normalizeSystemUrl(cleanUrl) : '';
    if (cleanUrl && !safeUrl) {
      setErrorMsg('Informe um link válido iniciando com https:// ou http://.');
      return;
    }
    onSave(
      {
        name: name.trim(),
        description:
          description.trim() || 'Sistema integrado ao portfólio de squads.',
        category,
        url: safeUrl,
        status,
        ownerGroupId: ownerGroupId || undefined,
      },
      editingSystem?.id
    );
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editingSystem ? 'Editar sistema integrado' : 'Novo sistema integrado'}
      subtitle="Cadastre o link de acesso e vincule ao grupo responsável"
      icon={<Server className="w-5 h-5" />}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Nome do sistema *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Portal de Atendimento"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Link de acesso (URL)
          </label>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://sistema.homolog.brisafolio.com.br"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
          />
          {previewUrl && previewUrl !== 'https://' && (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#1D549B] hover:text-[#FF5A00]"
            >
              Testar link <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SystemCategory)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              {SYSTEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as SystemStatus)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="Ativo">Ativo</option>
              <option value="Em evolução">Em evolução</option>
              <option value="Homologação">Homologação</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Grupo responsável
          </label>
          <select
            value={ownerGroupId}
            onChange={(e) => setOwnerGroupId(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
          >
            <option value="">Sem grupo definido</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} · {g.area}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Descrição</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descreva a finalidade deste sistema..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EEF2F8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#0B1E3F] to-[#1D549B] hover:brightness-110 text-white text-xs font-bold shadow-[0_8px_22px_-6px_rgba(29,84,155,0.4)] transition-all"
          >
            {editingSystem ? 'Salvar sistema' : 'Cadastrar sistema'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================
   8. Edit Member Profile Modal (photo upload + personalization)
   ============================================================ */
const AVATAR_COLOR_OPTIONS: { label: string; value: string }[] = [
  { label: 'Laranja', value: 'bg-gradient-to-br from-[#FF5A00] to-[#E64D00]' },
  { label: 'Azul-marinho', value: 'bg-gradient-to-br from-[#0B1E3F] to-[#132F63]' },
  { label: 'Azul Logo', value: 'bg-gradient-to-br from-[#1D549B] to-[#3B76BF]' },
  { label: 'Laranja & Azul', value: 'bg-gradient-to-br from-[#FF5A00] to-[#1D549B]' },
  { label: 'Esmeralda', value: 'bg-gradient-to-br from-emerald-600 to-teal-700' },
  { label: 'Índigo', value: 'bg-gradient-to-br from-indigo-600 to-[#0B1E3F]' },
];

function computeInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler imagem'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido'));
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Não foi possível processar a imagem'));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const PRESET_UNIT_OPTIONS: string[] = [
  'Fortaleza · Sede Aldeota',
  'Pereiro · Matriz',
  'Juazeiro do Norte',
  'Natal · Escritório',
  'Recife · Hub',
  'Mossoró',
  'Maceió · Hub',
  'Campina Grande',
  'João Pessoa',
  'Remoto / Home Office',
];

const SENIORITY_OPTIONS: Seniority[] = ['Júnior', 'Pleno', 'Sênior', 'Especialista'];

interface UnitComboboxProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  options: string[];
  placeholder?: string;
}

const UnitCombobox: React.FC<UnitComboboxProps> = ({
  id,
  value,
  onChange,
  options,
  placeholder = 'Selecione ou digite a unidade...',
}) => {
  const [openList, setOpenList] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const mergedOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const opt of [...options, ...PRESET_UNIT_OPTIONS]) {
      const clean = opt.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    }
    return list;
  }, [options]);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return mergedOptions;
    const matches = mergedOptions.filter((opt) => opt.toLowerCase().includes(q));
    return matches.length > 0 ? matches : mergedOptions;
  }, [mergedOptions, value]);

  useEffect(() => {
    if (!openList) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenList(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openList]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpenList(true);
          }}
          onFocus={() => setOpenList(true)}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={openList}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          className="w-full pl-3.5 pr-9 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
        />
        <button
          type="button"
          onClick={() => setOpenList((prev) => !prev)}
          aria-label="Abrir lista de unidades"
          tabIndex={-1}
          className="absolute right-1.5 w-7 h-7 rounded-xl text-slate-500 hover:text-[#1D549B] hover:bg-[#EEF4FC] flex items-center justify-center transition-colors"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${openList ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {openList && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1.5 max-h-48 overflow-y-auto rounded-2xl bg-white border border-[#C9DCF3] shadow-[0_14px_32px_-8px_rgba(11,30,63,0.22)] py-1.5"
        >
          {filtered.map((opt) => {
            const active = opt.toLowerCase() === value.trim().toLowerCase();
            return (
              <li key={opt} role="option" aria-selected={active}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(opt);
                    setOpenList(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-[#FFF3EB] text-[#E64D00] font-bold'
                      : 'text-[#0B1E3F] hover:bg-[#EEF4FC] font-medium'
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

interface EditMemberProfileModalProps {
  open: boolean;
  member: Member | null;
  unitOptions?: string[];
  onClose: () => void;
  onSave: (memberId: string, patch: Partial<Member>) => void;
}

export const EditMemberProfileModal: React.FC<EditMemberProfileModalProps> = ({
  open,
  member,
  unitOptions = [],
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState<Department>('Desenvolvimento');
  const [seniority, setSeniority] = useState<Seniority>('Pleno');
  const [shift, setShift] = useState<Shift>('Manhã');
  const [unit, setUnit] = useState('');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [avatarBg, setAvatarBg] = useState(AVATAR_COLOR_OPTIONS[0].value);
  const [photoUrl, setPhotoUrl] = useState('');
  const [github, setGithub] = useState('');
  const [jira, setJira] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open || !member) return;
    setName(member.name);
    setRole(member.role);
    setDepartment(member.department);
    setSeniority(member.seniority ?? 'Pleno');
    setShift(member.shift);
    setUnit(member.unit);
    setBio(member.bio ?? '');
    setSkillsText(member.skills.join(', '));
    setAvatarBg(member.avatarBg);
    setPhotoUrl(member.photoUrl ?? '');
    setGithub(member.github);
    setJira(member.jira);
    setErrorMsg(null);
    setUploading(false);
  }, [open, member]);

  if (!member) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('A imagem deve ter no máximo 8 MB.');
      return;
    }
    try {
      setUploading(true);
      setErrorMsg(null);
      const dataUrl = await resizeImageFile(file);
      setPhotoUrl(dataUrl);
    } catch {
      setErrorMsg('Não foi possível processar a imagem selecionada.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Informe o nome do integrante.');
      return;
    }
    const cleanPhoto = photoUrl.trim();
    if (
      cleanPhoto &&
      !/^(https?:\/\/|data:image\/(jpeg|jpg|png|webp|gif);base64,)/i.test(cleanPhoto)
    ) {
      setErrorMsg('Use uma foto enviada do computador ou um link iniciando com https://.');
      return;
    }
    const parsedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave(member.id, {
      name: name.trim(),
      initials: computeInitials(name),
      role: role.trim() || member.role,
      department,
      seniority,
      shift,
      unit: unit.trim() || member.unit,
      bio: bio.trim() || undefined,
      skills: parsedSkills.length > 0 ? parsedSkills : member.skills,
      avatarBg,
      photoUrl: cleanPhoto || undefined,
      github: github.trim() ? normalizeSystemUrl(github.trim()) || member.github : member.github,
      jira: jira.trim() ? normalizeSystemUrl(jira.trim()) || member.jira : member.jira,
    });
    onClose();
  };

  const previewMember = {
    name: name || member.name,
    initials: computeInitials(name || member.name),
    avatarBg,
    photoUrl: photoUrl || undefined,
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Personalizar perfil"
      subtitle="Atualize foto, cor do avatar, bio e informações profissionais"
      icon={<UserCog className="w-5 h-5" />}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
          </div>
        )}

        {/* Photo + Avatar Color Picker */}
        <div className="rounded-3xl bg-[#F6F8FC] border border-[#DCE5F2] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="relative shrink-0 mx-auto sm:mx-0">
            <MemberAvatar
              member={previewMember}
              className="w-20 h-20 rounded-[24px] font-display text-2xl ring-4 ring-white shadow-md"
            />
            <label
              title="Enviar foto"
              className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white flex items-center justify-center shadow-md cursor-pointer transition-colors"
            >
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex-1 space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B1E3F] hover:bg-[#1D549B] text-white text-xs font-bold cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Processando...' : 'Escolher foto'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl('')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remover foto
                </button>
              )}
            </div>

            <input
              type="text"
              value={photoUrl.startsWith('data:') ? '' : photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder={
                photoUrl.startsWith('data:')
                  ? 'Foto carregada do dispositivo (digite URL para substituir)'
                  : 'Ou cole o link de uma foto (https://...)'
              }
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DCE5F2] text-[11px] font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            />

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase text-slate-400">
                Cor sem foto:
              </span>
              {AVATAR_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  onClick={() => setAvatarBg(opt.value)}
                  className={`w-6 h-6 rounded-full ${opt.value} transition-transform ${
                    avatarBg === opt.value
                      ? 'ring-2 ring-offset-2 ring-[#FF5A00] scale-110'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Name & Role */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Nome *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Cargo</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
        </div>

        {/* Department, Seniority, Shift & Unit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Área</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as Department)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Senioridade</label>
            <select
              value={seniority}
              onChange={(e) => setSeniority(e.target.value as Seniority)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              {SENIORITY_OPTIONS.map((sen) => (
                <option key={sen} value={sen}>
                  {sen}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Turno</label>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value as Shift)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="Manhã">Manhã</option>
              <option value="Tarde">Tarde</option>
              <option value="Noite">Noite</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="edit-profile-unit"
              className="block text-xs font-bold text-[#0B1E3F] mb-1.5"
            >
              Unidade <span className="font-medium text-slate-400">(escolha ou digite)</span>
            </label>
            <UnitCombobox
              id="edit-profile-unit"
              value={unit}
              onChange={setUnit}
              options={unitOptions}
              placeholder="Selecione ou digite..."
            />
          </div>
        </div>

        {/* Bio */}
        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Apresentação / Sobre mim
          </label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Ex: Apaixonado por arquitetura escalável, café e resolver problemas em squad..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white resize-none"
          />
        </div>

        {/* Skills */}
        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Competências & Stack (separadas por vírgula)
          </label>
          <input
            type="text"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="Ex: React, TypeScript, Node.js, Design Systems"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
          />
        </div>

        {/* Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">GitHub</label>
            <input
              type="text"
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Jira</label>
            <input
              type="text"
              value={jira}
              onChange={(e) => setJira(e.target.value)}
              placeholder="https://jira..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EEF2F8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            style={{ fontVariantLigatures: 'none', fontFeatureSettings: '"liga" 0, "clig" 0' }}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-[13px] leading-snug tracking-[0.01em] font-bold shadow-[0_8px_22px_-6px_rgba(255,90,0,0.45)] transition-all"
          >
            Salvar perfil
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ============================================================
   9. New Member Modal (Full Pessoas CRUD required by Hackathon MVP)
   ============================================================ */
interface NewMemberModalProps {
  open: boolean;
  unitOptions?: string[];
  onClose: () => void;
  onCreate: (memberData: Omit<Member, 'id'>) => void;
}

export const NewMemberModal: React.FC<NewMemberModalProps> = ({
  open,
  unitOptions = [],
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState<Department>('Desenvolvimento');
  const [seniority, setSeniority] = useState<Seniority>('Pleno');
  const [shift, setShift] = useState<Shift>('Manhã');
  const [unit, setUnit] = useState('Fortaleza · Sede Aldeota');
  const [email, setEmail] = useState('');
  const [matricula, setMatricula] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [education, setEducation] = useState('');
  const [bio, setBio] = useState('');
  const [avatarBg, setAvatarBg] = useState(AVATAR_COLOR_OPTIONS[2].value);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setRole('');
    setDepartment('Desenvolvimento');
    setSeniority('Pleno');
    setShift('Manhã');
    setUnit('Fortaleza · Sede Aldeota');
    setEmail('');
    setMatricula('');
    setSkillsText('');
    setEducation('');
    setBio('');
    setAvatarBg(AVATAR_COLOR_OPTIONS[Math.floor(Math.random() * AVATAR_COLOR_OPTIONS.length)].value);
    setErrorMsg(null);
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanRole = role.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || cleanName.length < 3) {
      setErrorMsg('Informe o nome completo do integrante (mínimo 3 caracteres).');
      return;
    }
    if (!cleanRole) {
      setErrorMsg('Informe o papel ou cargo do integrante (ex: Dev Front-end, QA, PO).');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Informe um e-mail fictício válido (ex: nome@exemplo.com.br).');
      return;
    }
    const parsedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsedSkills.length === 0) {
      setErrorMsg('Adicione pelo menos uma habilidade (separadas por vírgula).');
      return;
    }

    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();

    onCreate({
      name: cleanName,
      role: cleanRole,
      department,
      seniority,
      shift,
      initials: computeInitials(cleanName),
      avatarBg,
      bio: bio.trim() || undefined,
      company: 'Brisafólio Lab (Demo)',
      unit: unit.trim() || 'Fortaleza · Sede Aldeota',
      email: cleanEmail,
      admission: `${dd}/${mm}/${yyyy}`,
      tenure: 'Recente',
      matricula: matricula.trim() || `9${Math.floor(10000 + Math.random() * 89999)}`,
      github: 'https://github.com/brisafolio-demo',
      jira: 'https://atlassian.net/jira',
      education: education.trim() || 'Formação em andamento',
      courses: [],
      skills: parsedSkills,
      recognitions: [],
      highlightProfile: true,
      posts: [
        {
          id: `pt-new-${Date.now()}`,
          date: `${dd} ${['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][today.getMonth()]}, ${yyyy}`,
          text: 'Cadastro criado no portfólio de squads.',
        },
      ],
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Novo integrante"
      subtitle="Cadastre uma pessoa fictícia com papel, senioridade e habilidades"
      icon={<UserPlus className="w-5 h-5" />}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Nome completo *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Sofia Nascimento"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Papel / Cargo *
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Ex: Dev Front-end, QA, PO, Design"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Área *</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as Department)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Senioridade *</label>
            <select
              value={seniority}
              onChange={(e) => setSeniority(e.target.value as Seniority)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              {SENIORITY_OPTIONS.map((sen) => (
                <option key={sen} value={sen}>
                  {sen}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Turno</label>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value as Shift)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-semibold text-[#0B1E3F] focus:outline-none focus:border-[#1D549B]"
            >
              <option value="Manhã">Manhã</option>
              <option value="Tarde">Tarde</option>
              <option value="Noite">Noite</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="new-member-unit"
              className="block text-xs font-bold text-[#0B1E3F] mb-1.5"
            >
              Unidade <span className="font-medium text-slate-400">(escolha ou digite)</span>
            </label>
            <UnitCombobox
              id="new-member-unit"
              value={unit}
              onChange={setUnit}
              options={unitOptions}
              placeholder="Selecione ou digite..."
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              E-mail fictício (LGPD) *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com.br"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
              Matrícula (opcional)
            </label>
            <input
              type="text"
              value={matricula}
              onChange={(e) => setMatricula(e.target.value)}
              placeholder="Gerada automaticamente"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">
            Habilidades * (separadas por vírgula)
          </label>
          <input
            type="text"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="Ex: React, TypeScript, Playwright, SQL"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Formação</label>
            <input
              type="text"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              placeholder="Ex: ADS, Ciência da Computação"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Cor do avatar</label>
            <div className="flex items-center gap-2 pt-1.5">
              {AVATAR_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.label}
                  aria-label={opt.label}
                  onClick={() => setAvatarBg(opt.value)}
                  className={`w-7 h-7 rounded-full ${opt.value} transition-transform ${
                    avatarBg === opt.value
                      ? 'ring-2 ring-offset-2 ring-[#FF5A00] scale-110'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1E3F] mb-1.5">Resumo / Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Breve descrição da atuação..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F8FE] border border-[#C9DCF3] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#1D549B] focus:bg-white resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EEF2F8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-[#F4F7FC] hover:bg-[#E6EEF9] text-[#0B1E3F] text-xs font-bold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-[13px] leading-snug tracking-[0.01em] font-bold shadow-[0_8px_22px_-6px_rgba(255,90,0,0.45)] transition-all"
          >
            Cadastrar integrante
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
