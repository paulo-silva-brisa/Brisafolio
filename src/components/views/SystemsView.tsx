import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ExternalLink,
  FolderKanban,
  Globe,
  Link2,
  Pencil,
  Plus,
  Search,
  Server,
  Trash2,
} from 'lucide-react';
import {
  BrisafolioState,
  IntegratedSystem,
  SystemCategory,
  SystemStatus,
} from '../../types/brisafolio';
import { SYSTEM_CATEGORIES } from '../../data/brisafolioData';
import {
  getProjectsUsingSystem,
  normalizeSystemUrl,
} from '../../utils/brisafolio';
import { ProjectLogoBadge } from '../ProjectLogoBadge';
import { usePreferences } from '../../context/PreferencesContext';

interface SystemsViewProps {
  state: BrisafolioState;
  onNewSystem: () => void;
  onEditSystem: (system: IntegratedSystem) => void;
  onDeleteSystem: (systemId: string) => void;
  onOpenProjectSearch: (systemName: string) => void;
  onUpdateStatus?: (systemId: string, status: SystemStatus) => void;
}

const SYSTEM_STATUSES: SystemStatus[] = ['Ativo', 'Em evolução', 'Homologação'];

export const SystemsView: React.FC<SystemsViewProps> = ({
  state,
  onNewSystem,
  onEditSystem,
  onDeleteSystem,
  onOpenProjectSearch,
  onUpdateStatus,
}) => {
  const { t, managerMode } = usePreferences();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | SystemCategory>('Todos');

  const filteredSystems = useMemo(() => {
    const q = search.toLowerCase().trim();
    return state.systems
      .filter((s) => categoryFilter === 'Todos' || s.category === categoryFilter)
      .filter((s) => {
        if (!q) return true;
        const grp = state.groups.find((g) => g.id === s.ownerGroupId);
        return (
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.url.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          (grp?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.systems, state.groups, categoryFilter, search]);

  const linkedCount = useMemo(
    () => state.systems.filter((s) => getProjectsUsingSystem(state.projects, s.name).length > 0).length,
    [state.systems, state.projects]
  );

  const statusStyle = (status: SystemStatus) => {
    if (status === 'Ativo') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    if (status === 'Em evolução') return 'bg-[#EEF4FC] text-[#1D549B] border border-[#C9DCF3]';
    return 'bg-[#FFF3EB] text-[#E64D00] border border-[#FFD9C2]';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Navy-Blue Banner matching GroupsView */}
      <div className="rounded-[32px] bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B] text-white p-6 sm:p-8 shadow-[0_12px_30px_-8px_rgba(11,30,63,0.3)] relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-[#FF5A00]/25 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-16 w-48 h-48 rounded-full bg-[#3B76BF]/30 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2F]">
              <Server className="w-4 h-4" />
              Catálogo Integrado · Links & Projetos
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('systems.heroTitle')}
            </h2>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Acesse diretamente o link de cada sistema, veja quais projetos atuam em cada
              plataforma e mantenha a governança por grupo responsável.
            </p>
          </div>

          {managerMode && (
            <button
              type="button"
              onClick={onNewSystem}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#FF5A00] to-[#E64D00] hover:brightness-105 text-white text-sm font-bold shadow-[0_10px_24px_-6px_rgba(255,90,0,0.45)] transition-all shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('systems.newSystem')}
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip (balanced blue & orange matching GroupsView) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Sistemas cadastrados</p>
            <p className="font-display text-3xl font-bold text-[#0B1E3F] mt-1 tabular-nums">
              {state.systems.length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Links prontos para acesso</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#1D549B] flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#FFD9C2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Vinculados a projetos</p>
            <p className="font-display text-3xl font-bold text-[#E64D00] mt-1 tabular-nums">
              {linkedCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Integrados ao portfólio</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3EB] text-[#FF5A00] flex items-center justify-center">
            <Link2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#C9DCF3] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">Projetos conectados</p>
            <p className="font-display text-3xl font-bold text-[#1D549B] mt-1 tabular-nums">
              {state.projects.filter((p) => (p.systems?.length ?? 0) > 0).length}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">De {state.projects.length} projetos</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0B1E3F] flex items-center justify-center">
            <FolderKanban className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-[28px] p-4 sm:p-5 border border-[#E2E8F2] shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#FF5A00] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar sistema, URL, categoria ou grupo..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F2] text-xs font-medium text-[#0B1E3F] focus:outline-none focus:border-[#FF5A00] focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {(['Todos', ...SYSTEM_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#FF5A00] text-white shadow-sm'
                    : 'bg-[#FFF3EB] text-[#0B1E3F] border border-[#FFD9C2] hover:border-[#FF5A00]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Systems Grid */}
      {filteredSystems.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-[#E2E8F2] p-12 text-center">
          <p className="text-sm font-semibold text-[#0B1E3F]">
            Nenhum sistema encontrado para o filtro selecionado.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredSystems.map((sys) => {
            const safeUrl = normalizeSystemUrl(sys.url);
            const linkedProjects = getProjectsUsingSystem(state.projects, sys.name);
            const ownerGroup = state.groups.find((g) => g.id === sys.ownerGroupId);

            return (
              <article
                key={sys.id}
                className="bg-white rounded-[30px] border border-[#E2E8F2] hover:border-[#FF5A00]/60 shadow-[0_6px_24px_-4px_rgba(11,30,63,0.06)] hover:shadow-[0_14px_32px_-6px_rgba(255,90,0,0.14)] overflow-hidden flex flex-col justify-between transition-all"
              >
                <div className="h-2 bg-gradient-to-r from-[#0B1E3F] via-[#1D549B] to-[#3B76BF]" />

                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-[#FFF3EB] border border-[#FFD9C2] text-[#E64D00] flex items-center justify-center shrink-0">
                          <Server className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-[#0B1E3F] text-base truncate">
                            {sys.name}
                          </h3>
                          <p className="text-[11px] font-semibold text-[#E64D00] truncate">
                            {sys.category}
                          </p>
                        </div>
                      </div>

                      {managerMode && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditSystem(sys)}
                            aria-label={`Editar ${sys.name}`}
                            className="w-8 h-8 rounded-xl text-slate-400 hover:text-[#0B1E3F] hover:bg-[#FFF3EB] flex items-center justify-center transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSystem(sys.id)}
                            aria-label={`Excluir ${sys.name}`}
                            className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{sys.description}</p>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                      {onUpdateStatus && managerMode ? (
                        <select
                          value={sys.status}
                          aria-label={`Atualizar status de ${sys.name}`}
                          onChange={(e) =>
                            onUpdateStatus(sys.id, e.target.value as SystemStatus)
                          }
                          className={`px-2.5 py-1 rounded-full focus:outline-none cursor-pointer ${statusStyle(sys.status)}`}
                        >
                          {SYSTEM_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-white text-[#0B1E3F]">
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`px-2.5 py-0.5 rounded-full ${statusStyle(sys.status)}`}>
                          {sys.status}
                        </span>
                      )}
                      {ownerGroup && (
                        <span className="text-slate-500">
                          Grupo: <strong className="text-[#0B1E3F]">{ownerGroup.name}</strong>
                        </span>
                      )}
                    </div>

                    {/* Direct Link Box */}
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FFF3EB] hover:bg-[#FF5A00] text-[#E64D00] hover:text-white border border-[#FFD9C2] hover:border-[#FF5A00] text-xs font-bold transition-all group"
                      >
                        <span className="truncate flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          {safeUrl.replace(/^https?:\/\//i, '')}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80 group-hover:translate-x-0.5 transition-transform" />
                      </a>
                    ) : (
                      <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-400">
                        Link ainda não configurado
                      </div>
                    )}

                    {/* Linked Projects */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold text-slate-400">
                          Projetos vinculados ({linkedProjects.length})
                        </p>
                        {linkedProjects.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenProjectSearch(sys.name)}
                            className="text-[11px] font-bold text-[#FF5A00] hover:underline flex items-center gap-0.5"
                          >
                            Ver <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {linkedProjects.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-1">
                          Nenhum projeto conectado ainda.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {linkedProjects.map((pr) => (
                            <button
                              key={pr.id}
                              type="button"
                              onClick={() => onOpenProjectSearch(pr.title)}
                              className="w-full flex items-center justify-between gap-2 text-left bg-[#F8FAFC] hover:bg-[#FFF3EB] border border-[#E6ECF5] hover:border-[#FF5A00]/60 rounded-2xl px-3 py-1.5 transition-colors group"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <ProjectLogoBadge
                                  logo={pr.logo}
                                  title={pr.title}
                                  tags={pr.tags}
                                  size="xs"
                                />
                                <span className="text-xs font-semibold text-[#0B1E3F] group-hover:text-[#E64D00] truncate transition-colors">
                                  {pr.title}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono font-bold text-[#E64D00] shrink-0">
                                {pr.progress}%
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
