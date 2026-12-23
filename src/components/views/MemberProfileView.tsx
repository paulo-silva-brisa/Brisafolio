import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Briefcase,
  CalendarDays,
  Camera,
  Cpu,
  ExternalLink,
  Github,
  KanbanSquare,
  Layers,
  Pencil,
  QrCode,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { BrisafolioState } from '../../types/brisafolio';
import {
  findSystemByName,
  formatDateBR,
  getDeadlineInfo,
  getGroupAccentClasses,
  getMemberProjects,
  getMemberTotalAllocation,
  getStatusStyle,
  getVacationDays,
  normalizeSystemUrl,
} from '../../utils/brisafolio';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { MemberAvatar } from '../MemberAvatar';
import { usePreferences } from '../../context/PreferencesContext';

interface MemberProfileViewProps {
  state: BrisafolioState;
  memberId: string;
  onBack: () => void;
  onOpenProfile: (memberId: string) => void;
  onManageAllocation: (memberId: string) => void;
  onOpenQrCode: (memberId: string) => void;
  onScheduleVacation: (memberId: string) => void;
  onEditProfile: (memberId: string) => void;
  onOpenGroupProjects?: (groupId: string) => void;
  onDeleteMember?: (memberId: string) => void;
}

export const MemberProfileView: React.FC<MemberProfileViewProps> = ({
  state,
  memberId,
  onBack,
  onOpenProfile,
  onManageAllocation,
  onOpenQrCode,
  onScheduleVacation,
  onEditProfile,
  onOpenGroupProjects,
  onDeleteMember,
}) => {
  const { t, tShift } = usePreferences();
  const [innerTab, setInnerTab] = useState<'perfil' | 'projetos' | 'ferias'>('perfil');

  const m = state.members.find((x) => x.id === memberId);
  if (!m) return null;

  const totalAlloc = getMemberTotalAllocation(state.projects, m.id);
  const st = getStatusStyle(totalAlloc);
  const memberProjs = getMemberProjects(state.projects, m.id);
  const memberVacations = state.vacations
    .filter((v) => v.memberId === m.id)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  // Groups this member belongs to (either as leader or via allocated projects)
  const memberGroupMap = new Map<
    string,
    { group: (typeof state.groups)[number]; isLead: boolean; projectCount: number; allocPct: number }
  >();
  state.groups.forEach((g) => {
    if (g.leadId === m.id) {
      memberGroupMap.set(g.id, { group: g, isLead: true, projectCount: 0, allocPct: 0 });
    }
  });
  memberProjs.forEach(({ project, pct }) => {
    const grp = state.groups.find((g) => g.id === project.groupId);
    if (!grp) return;
    const existing = memberGroupMap.get(grp.id);
    if (existing) {
      existing.projectCount += 1;
      existing.allocPct += pct;
    } else {
      memberGroupMap.set(grp.id, {
        group: grp,
        isLead: grp.leadId === m.id,
        projectCount: 1,
        allocPct: pct,
      });
    }
  });
  const memberGroups = Array.from(memberGroupMap.values());

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(totalAlloc, 100) / 100) * circumference;

  const teammateIds = new Set<string>();
  memberProjs.forEach(({ project }) => {
    project.allocations.forEach((a) => {
      if (a.memberId !== m.id) teammateIds.add(a.memberId);
    });
  });
  const teammates = Array.from(teammateIds)
    .map((id) => state.members.find((x) => x.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div className="space-y-6 animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#DCE5F2] hover:border-[#FF5A00] hover:text-[#FF5A00] text-[#0B1E3F] text-xs font-bold transition-all shadow-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para Integrantes
      </button>

      {/* Asymmetric Bento Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden flex flex-col justify-between gap-6">
          <div className="absolute -right-14 -top-14 w-64 h-64 rounded-full bg-[#FF5A00]/28 blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5">
            <button
              type="button"
              onClick={() => onEditProfile(m.id)}
              title="Trocar foto ou personalizar perfil"
              className="relative group shrink-0 self-start sm:self-center rounded-[28px] focus-visible:outline-[#FF5A00]"
            >
              <MemberAvatar
                member={m}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-[28px] font-display text-3xl sm:text-4xl ring-4 ring-white/20 shadow-xl transition-transform group-hover:scale-[1.03]"
              />
              <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white ring-2 ring-[#0B1E3F] flex items-center justify-center shadow-md transition-transform group-hover:scale-110">
                <Camera className="w-4 h-4" />
              </span>
            </button>
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-bold text-[#FF7A2F]">
                {m.department} · {tShift(m.shift)}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                {m.name}
              </h2>
              <p className="text-sm text-blue-100/90 font-medium">
                {m.role} ·{' '}
                <span className="text-[#FF7A2F] font-bold">{m.seniority ?? 'Pleno'}</span> ·{' '}
                <span className="text-white font-bold">{m.tenure} de empresa</span>
              </p>
              {m.bio && (
                <p className="text-xs text-blue-100/85 leading-relaxed max-w-xl pt-0.5">
                  {m.bio}
                </p>
              )}
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5 pt-4 border-t border-white/15">
            <a
              href={m.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-[#0B1E3F] hover:bg-[#FFF3EB] text-xs font-bold transition-all shadow-sm"
            >
              <Github className="w-4 h-4" /> GitHub
              <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
            </a>
            <a
              href={m.jira}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs font-bold transition-all shadow-[0_8px_22px_-6px_rgba(255,90,0,0.45)]"
            >
              <KanbanSquare className="w-4 h-4" /> Workspace Jira
              <ArrowUpRight className="w-3.5 h-3.5 opacity-80" />
            </a>
            <button
              type="button"
              onClick={() => onEditProfile(m.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 text-white text-xs font-bold transition-all"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" /> {t('profile.customize')}
            </button>
            <button
              type="button"
              onClick={() => onOpenQrCode(m.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-all"
            >
              <QrCode className="w-4 h-4" /> Crachá digital
            </button>
            {onDeleteMember && (
              <button
                type="button"
                onClick={() => onDeleteMember(m.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-rose-500/20 hover:bg-rose-500 border border-rose-400/40 text-white text-xs font-bold transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Excluir
              </button>
            )}
          </div>
        </div>

        {/* Capacity Gauge Card */}
        <div className="lg:col-span-4 rounded-[32px] bg-white border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Capacidade atual</span>
            <span className={`text-xs font-bold ${st.textColor}`}>{st.label}</span>
          </div>

          <div className="flex items-center gap-5 my-1">
            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r={radius} fill="none" stroke="#E8EFF9" strokeWidth="6" />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke={st.ringColor}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute font-display text-lg font-bold text-[#0B1E3F] tabular-nums">
                {totalAlloc}%
              </span>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-slate-500">Disponível para alocar</div>
              <div className="font-display text-2xl font-bold text-[#1D549B] tabular-nums">
                {Math.max(0, 100 - totalAlloc)}%
              </div>
              <div className="text-[11px] text-slate-400">
                {memberProjs.length}{' '}
                {memberProjs.length === 1 ? 'projeto ativo' : 'projetos ativos'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onManageAllocation(m.id)}
            className="w-full py-2.5 rounded-full bg-[#FFF3EB] hover:bg-[#FF5A00] hover:text-white border border-[#FFD9C2] text-xs font-bold text-[#E64D00] transition-all flex items-center justify-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Ajustar alocação
          </button>
        </div>
      </div>

      {/* Inner Segmented Tabs */}
      <div className="inline-flex p-1.5 rounded-2xl bg-white border border-[#DCE5F2] shadow-sm">
        {(
          [
            { id: 'perfil', label: t('profile.tabOverview') },
            { id: 'projetos', label: `${t('profile.tabProjects')} (${memberProjs.length})` },
            { id: 'ferias', label: `${t('profile.tabVacations')} (${memberVacations.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setInnerTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              innerTab === tab.id
                ? 'bg-[#FF5A00] text-white shadow-sm'
                : 'text-slate-500 hover:text-[#0B1E3F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Visão Geral */}
      {innerTab === 'perfil' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D549B] flex items-center gap-1.5">
                <Briefcase className="w-4 h-4" /> Trajetória
              </h3>
              <span className="font-mono text-[11px] font-semibold text-slate-500">
                #{m.matricula}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#EEF4FC] border border-[#C9DCF3]">
                <div className="text-[10px] font-bold uppercase text-slate-500">Tempo</div>
                <div className="font-display text-lg font-bold text-[#0B1E3F] mt-0.5">
                  {m.tenure}
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FFF3EB] border border-[#FFD9C2]">
                <div className="text-[10px] font-bold uppercase text-slate-500">Admissão</div>
                <div className="font-bold text-[#0B1E3F] mt-1">{m.admission}</div>
              </div>
            </div>
            <div className="space-y-2.5 text-xs pt-1">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Senioridade</span>
                <span className="font-semibold text-[#1D549B] text-right">
                  {m.seniority ?? 'Pleno'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Unidade</span>
                <span className="font-semibold text-[#0B1E3F] text-right">{m.unit}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">E-mail</span>
                <span className="font-semibold text-[#0B1E3F] truncate">{m.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Formação</span>
                <span className="font-semibold text-[#0B1E3F] text-right">{m.education}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 space-y-5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FF5A00] flex items-center gap-1.5 mb-3">
                <Cpu className="w-4 h-4" /> Competências & Stack
              </h3>
              <p className="text-sm font-medium text-[#0B1E3F] leading-relaxed">
                {m.skills.join(' · ')}
              </p>
            </div>
            <div className="pt-4 border-t border-[#EEF2F8]">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Cursos em destaque
              </h4>
              <ul className="space-y-2">
                {m.courses.map((c) => (
                  <li key={c} className="text-xs font-semibold text-[#0B1E3F]">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-white rounded-[28px] border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-6 space-y-5 md:col-span-2 lg:col-span-1">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D549B] flex items-center gap-1.5 mb-3">
                <Award className="w-4 h-4" /> Reconhecimentos
              </h3>
              {m.recognitions.length === 0 ? (
                <p className="text-xs text-slate-500">Nenhum reconhecimento registrado ainda.</p>
              ) : (
                <ul className="space-y-2">
                  {m.recognitions.map((r) => (
                    <li
                      key={r}
                      className="flex items-center gap-2 text-xs font-semibold text-[#0B1E3F]"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#FF5A00] shrink-0" />
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-4 border-t border-[#EEF2F8]">
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Conexões de equipe
                </h4>
                <span className="text-xs font-bold text-[#1D549B]">{teammates.length}</span>
              </div>
              {teammates.length === 0 ? (
                <p className="text-xs text-slate-400 italic">Sem colegas compartilhando projetos.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {teammates.map((tm) => (
                    <button
                      key={tm.id}
                      type="button"
                      onClick={() => onOpenProfile(tm.id)}
                      className="inline-flex items-center gap-2 pr-3 pl-1.5 py-1.5 rounded-full border border-[#DCE5F2] hover:border-[#FF5A00] hover:bg-[#FFF3EB] transition-all"
                    >
                      <MemberAvatar
                        member={tm}
                        className="w-6 h-6 rounded-full text-[9px]"
                      />
                      <span className="text-xs font-bold text-[#0B1E3F]">
                        {tm.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Projetos & Atividades */}
      {innerTab === 'projetos' && (
        <div className="space-y-5">
          {/* Grupos que faz parte */}
          <div className="bg-white rounded-[28px] border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#0B1E3F] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#1D549B]" />
                  Grupos que {m.name.split(' ')[0]} faz parte
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Grupos liderados ou vinculados aos projetos em que o integrante está alocado.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#EEF4FC] border border-[#C9DCF3] text-xs font-bold text-[#1D549B] shrink-0">
                {memberGroups.length} {memberGroups.length === 1 ? 'grupo' : 'grupos'}
              </span>
            </div>

            {memberGroups.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Este integrante ainda não está vinculado a nenhum grupo responsável.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {memberGroups.map(({ group, isLead, projectCount, allocPct }) => {
                  const accent = getGroupAccentClasses(group.accent);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => onOpenGroupProjects?.(group.id)}
                      className={`text-left rounded-2xl border p-4 transition-all hover:shadow-md flex flex-col justify-between gap-2 ${accent.softBg} ${accent.softBorder}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                            {group.area}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              isLead
                                ? 'bg-[#FF5A00] text-white'
                                : 'bg-white text-[#1D549B] border border-[#C9DCF3]'
                            }`}
                          >
                            {isLead ? 'Líder' : 'Integrante'}
                          </span>
                        </div>
                        <h4 className={`font-display font-bold text-sm ${accent.text} truncate`}>
                          {group.name}
                        </h4>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 pt-2 border-t border-black/5">
                        <span>
                          {projectCount} {projectCount === 1 ? 'projeto' : 'projetos'}
                        </span>
                        <span className="font-mono font-bold text-[#0B1E3F]">{allocPct}%</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#0B1E3F]">Projetos alocados</h3>
              {memberProjs.length === 0 ? (
                <div className="bg-white rounded-3xl border border-[#E2E8F2] p-6 text-sm text-slate-500">
                  Nenhum projeto alocado no momento.
                </div>
              ) : (
                memberProjs.map(({ project, pct }) => {
                  const grp = state.groups.find((g) => g.id === project.groupId);
                  const d = getDeadlineInfo(project.dueDate, project.status);
                  return (
                    <div
                      key={project.id}
                      className="bg-white rounded-3xl border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-4 sm:p-5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ProjectLogoBadge
                          logo={project.logo}
                          title={project.title}
                          tags={project.tags}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <h4 className="font-bold text-[#0B1E3F] text-sm truncate">
                            {project.title}
                          </h4>
                          <p className="text-xs text-[#1D549B] mt-0.5 font-medium truncate">
                            Grupo: <strong className="text-[#0B1E3F]">{grp?.name ?? '—'}</strong> ·{' '}
                            <span className={d.textClass}>
                              Entrega: {formatDateBR(project.startDate)} – {formatDateBR(project.dueDate)}
                            </span>
                          </p>
                          {project.systems && project.systems.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-1.5">
                              {project.systems.map((sysName) => {
                                const sysObj = findSystemByName(state.systems, sysName);
                                const safeUrl = sysObj ? normalizeSystemUrl(sysObj.url) : '';
                                if (safeUrl) {
                                  return (
                                    <a
                                      key={sysName}
                                      href={safeUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF4FC] hover:bg-[#1D549B] text-[#1D549B] hover:text-white border border-[#C9DCF3] text-[10px] font-bold transition-colors"
                                    >
                                      {sysName}
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  );
                                }
                                return (
                                  <span
                                    key={sysName}
                                    className="px-2 py-0.5 rounded-full bg-[#F4F7FC] text-slate-600 text-[10px] font-semibold"
                                  >
                                    {sysName}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="font-display font-bold font-mono text-[#E64D00] text-lg shrink-0 tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#0B1E3F]">
                Atualizações recentes
              </h3>
              {m.posts.map((post) => (
                <div
                  key={post.id}
                  className="bg-white rounded-3xl border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] p-5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-bold text-[#0B1E3F]">{m.name}</span>
                    <span>{post.date}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{post.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Férias */}
      {innerTab === 'ferias' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-[#0B1E3F]">
              Férias programadas para {m.name}
            </h3>
            <button
              type="button"
              onClick={() => onScheduleVacation(m.id)}
              className="px-4 py-2 rounded-full bg-[#1D549B] hover:bg-[#0B1E3F] text-white text-xs font-bold transition-colors"
            >
              + Agendar férias
            </button>
          </div>
          {memberVacations.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E2E8F2] p-8 text-center text-sm text-slate-500">
              Nenhuma férias registrada para {m.name}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {memberVacations.map((vac) => {
                const backup = vac.backupMemberId
                  ? state.members.find((x) => x.id === vac.backupMemberId)
                  : null;
                return (
                  <div
                    key={vac.id}
                    className="bg-white rounded-3xl border border-[#C9DCF3] p-5 space-y-2.5 shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1D549B] flex items-center gap-1.5">
                        <CalendarDays className="w-4 h-4" />
                        {formatDateBR(vac.startDate)} – {formatDateBR(vac.endDate)}
                      </span>
                      <span className="font-semibold text-slate-600">
                        {getVacationDays(vac.startDate, vac.endDate)} dias
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#0B1E3F]">Status: {vac.status}</p>
                    {backup && (
                      <p className="text-xs text-slate-600">
                        Cobertura definida: <strong>{backup.name}</strong>
                      </p>
                    )}
                    {vac.notes && <p className="text-xs text-slate-500">{vac.notes}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
