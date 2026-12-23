import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Download,
  FolderKanban,
  Gauge,
  Info,
  Layers,
  LayoutDashboard,
  Plus,
  RotateCcw,
  Server,
  ShieldCheck,
  Upload,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  ActiveTab,
  BrisafolioState,
  IntegratedSystem,
  Member,
  Project,
  ProjectStatus,
  ProjectTask,
  ResponsibleGroup,
  SystemStatus,
  TaskStatus,
  ToastItem,
  VacationEntry,
} from './types/brisafolio';
import { BRISAFOLIO_STORAGE_KEY, createHomologState } from './data/brisafolioData';
import {
  exportBrisafolioJson,
  generateId,
  getMemberTotalAllocation,
  inferProjectLogo,
  MAX_ALLOCATION,
} from './utils/brisafolio';
import { BrisafolioLogo } from './components/BrisafolioLogo';
import { DashboardView } from './components/views/DashboardView';
import { ManagerHubView } from './components/views/ManagerHubView';
import { AnalyticsDashboardView } from './components/views/AnalyticsDashboardView';
import { AllocationView } from './components/views/AllocationView';
import { ProjectsView } from './components/views/ProjectsView';
import { GroupsView } from './components/views/GroupsView';
import { GroupDetailView } from './components/views/GroupDetailView';
import { SystemsView } from './components/views/SystemsView';
import { MembersDirectoryView } from './components/views/MembersDirectoryView';
import { MemberProfileView } from './components/views/MemberProfileView';
import { VacationsView } from './components/views/VacationsView';
import { QuickTransferModal } from './components/modals/QuickTransferModal';
import { usePreferences } from './context/PreferencesContext';
import {
  AccessibilityDrawer,
  AccessibilityHeaderButton,
  LanguageHeaderSwitcher,
  ReadingGuideOverlay,
  ScreenReaderAnnouncer,
  ThemeHeaderButton,
} from './components/AccessibilityDrawer';
import { TranslationKey } from './i18n/translations';
import {
  ConfirmModal,
  EditAllocationModal,
  EditMemberProfileModal,
  GroupModal,
  NewMemberModal,
  ProjectModal,
  QrCodeModal,
  SystemModal,
  VacationModal,
} from './components/modals/BrisafolioModals';

function ensureSeedTasks(projects: Project[]): Project[] {
  return projects.map((p, idx) => {
    if (Array.isArray(p.tasks) && p.tasks.length > 0) return p;
    const firstAssignee = p.allocations[0]?.memberId;
    const secondAssignee = p.allocations[1]?.memberId ?? firstAssignee;
    return {
      ...p,
      tasks: [
        {
          id: `tsk-${p.id}-1`,
          title: `Validar escopo e integrações (${p.systems?.[0] ?? 'core'})`,
          assigneeId: firstAssignee,
          status: p.status === 'Concluído' ? 'Concluída' : 'Em andamento',
          priority: idx % 2 === 0 ? 'Alta' : 'Média',
        },
        {
          id: `tsk-${p.id}-2`,
          title: `Revisar capacidade e entrega (${p.dueDate || 'sprint'})`,
          assigneeId: secondAssignee,
          status: p.status === 'Concluído' ? 'Concluída' : 'A fazer',
          priority: 'Média',
        },
      ],
    };
  });
}

function loadInitialState(): BrisafolioState {
  try {
    const raw = localStorage.getItem(BRISAFOLIO_STORAGE_KEY);
    if (!raw) {
      const seed = createHomologState();
      return { ...seed, projects: ensureSeedTasks(seed.projects) };
    }
    const parsed = JSON.parse(raw) as Partial<BrisafolioState>;
    if (
      Array.isArray(parsed.members) &&
      Array.isArray(parsed.groups) &&
      Array.isArray(parsed.projects) &&
      Array.isArray(parsed.vacations) &&
      parsed.groups.length > 0
    ) {
      const seed = createHomologState();
      return {
        version: 6,
        environmentLabel: 'Homologação',
        members: parsed.members.map((m) => ({
          ...m,
          seniority: m.seniority ?? 'Pleno',
        })),
        groups: parsed.groups.map((g) => ({
          ...g,
          status: g.status ?? 'Ativa',
        })),
        systems: Array.isArray(parsed.systems) ? parsed.systems : seed.systems,
        projects: ensureSeedTasks(
          parsed.projects.map((p) => ({
            ...p,
            priority: p.priority ?? 'Média',
            logo: p.logo || inferProjectLogo(p.title, p.tags),
          }))
        ),
        vacations: parsed.vacations,
        updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      };
    }
  } catch {
    // Fallback cleanly to homologation seed
  }
  const seed = createHomologState();
  return { ...seed, projects: ensureSeedTasks(seed.projects) };
}

const NAV_ITEMS: {
  id: Exclude<ActiveTab, 'profile' | 'group-detail'>;
  labelKey: TranslationKey;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { id: 'hub', labelKey: 'nav.hub', icon: ShieldCheck },
  { id: 'analytics', labelKey: 'nav.analytics', icon: BarChart3 },
  { id: 'allocation', labelKey: 'nav.allocation', icon: Gauge },
  { id: 'projects', labelKey: 'nav.projects', icon: FolderKanban },
  { id: 'groups', labelKey: 'nav.groups', icon: Layers },
  { id: 'systems', labelKey: 'nav.systems', icon: Server },
  { id: 'members', labelKey: 'nav.members', icon: Users },
  { id: 'vacations', labelKey: 'nav.vacations', icon: CalendarClock },
];

const HEADER_KEYS: Record<ActiveTab, { title: TranslationKey; subtitle: TranslationKey }> = {
  dashboard: { title: 'header.dashboard.title', subtitle: 'header.dashboard.subtitle' },
  hub: { title: 'header.hub.title', subtitle: 'header.hub.subtitle' },
  analytics: { title: 'header.analytics.title', subtitle: 'header.analytics.subtitle' },
  allocation: { title: 'header.allocation.title', subtitle: 'header.allocation.subtitle' },
  projects: { title: 'header.projects.title', subtitle: 'header.projects.subtitle' },
  groups: { title: 'header.groups.title', subtitle: 'header.groups.subtitle' },
  systems: { title: 'header.systems.title', subtitle: 'header.systems.subtitle' },
  members: { title: 'header.members.title', subtitle: 'header.members.subtitle' },
  vacations: { title: 'header.vacations.title', subtitle: 'header.vacations.subtitle' },
  profile: { title: 'header.profile.title', subtitle: 'header.profile.subtitle' },
  'group-detail': { title: 'header.group-detail.title', subtitle: 'header.group-detail.subtitle' },
};

export default function App() {
  const { t, announce } = usePreferences();
  const [state, setState] = useState<BrisafolioState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [projectsGroupFilter, setProjectsGroupFilter] = useState<string>('all');
  const [projectsSearchFilter, setProjectsSearchFilter] = useState<string>('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modal states
  const [allocMemberId, setAllocMemberId] = useState<string | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [defaultProjectGroupId, setDefaultProjectGroupId] = useState<string | undefined>();

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ResponsibleGroup | null>(null);

  const [systemModalOpen, setSystemModalOpen] = useState(false);
  const [editingSystem, setEditingSystem] = useState<IntegratedSystem | null>(null);

  const [vacationModalOpen, setVacationModalOpen] = useState(false);
  const [editingVacation, setEditingVacation] = useState<VacationEntry | null>(null);
  const [defaultVacationMemberId, setDefaultVacationMemberId] = useState<string | undefined>();

  const [qrMemberId, setQrMemberId] = useState<string | null>(null);
  const [editProfileMemberId, setEditProfileMemberId] = useState<string | null>(null);
  const [newMemberModalOpen, setNewMemberModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferMemberId, setTransferMemberId] = useState<string | undefined>();
  const [transferFromProjectId, setTransferFromProjectId] = useState<string | undefined>();
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BRISAFOLIO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [state]);

  const notify = (text: string, type: ToastItem['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    announce(text);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((tItem) => tItem.id !== id));
    }, 3600);
  };

  const openMemberProfile = (memberId: string) => {
    setSelectedMemberId(memberId);
    setSelectedGroupId(null);
    setActiveTab('profile');
  };

  const openGroupDetail = (groupId: string) => {
    setSelectedGroupId(groupId);
    setSelectedMemberId(null);
    setActiveTab('group-detail');
  };

  const handleNavigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab !== 'profile') setSelectedMemberId(null);
    if (tab !== 'group-detail') setSelectedGroupId(null);
    if (tab !== 'projects') {
      setProjectsGroupFilter('all');
      setProjectsSearchFilter('');
    }
  };

  const handleOpenGroupProjects = (groupId: string) => {
    setProjectsGroupFilter(groupId);
    setProjectsSearchFilter('');
    setActiveTab('projects');
  };

  const handleOpenProjectSearch = (query: string) => {
    setProjectsGroupFilter('all');
    setProjectsSearchFilter(query);
    setActiveTab('projects');
  };

  /* -------------------- Allocation CRUD -------------------- */
  const handleSaveAllocation = (
    memberId: string,
    allocationsByProject: Record<string, number>
  ) => {
    const sum = Object.values(allocationsByProject).reduce((a, b) => a + b, 0);
    if (sum > MAX_ALLOCATION) {
      notify(`Alocação bloqueada: soma de ${sum}% excede o limite de 100%.`, 'error');
      return;
    }

    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      projects: prev.projects.map((p) => {
        const hasNew = Object.prototype.hasOwnProperty.call(allocationsByProject, p.id);
        const newPct = allocationsByProject[p.id] ?? 0;
        const others = p.allocations.filter((a) => a.memberId !== memberId);
        if (hasNew && newPct > 0) {
          return { ...p, allocations: [...others, { memberId, pct: newPct }] };
        }
        return { ...p, allocations: others };
      }),
    }));

    const member = state.members.find((m) => m.id === memberId);
    notify(`Alocação de ${member?.name ?? 'integrante'} atualizada para ${sum}%.`);
  };

  /* -------------------- Quick Transfer, Inline Status & Tasks -------------------- */
  const openQuickTransfer = (memberId?: string, fromProjectId?: string) => {
    setTransferMemberId(memberId);
    setTransferFromProjectId(fromProjectId);
    setTransferModalOpen(true);
  };

  const handleQuickTransfer = ({
    memberId,
    fromProjectId,
    toProjectId,
    pct,
    moveAll,
  }: {
    memberId: string;
    fromProjectId: string;
    toProjectId: string;
    pct: number;
    moveAll: boolean;
  }) => {
    setState((prev) => {
      const nextProjects = prev.projects.map((p) => {
        const current = p.allocations.find((a) => a.memberId === memberId)?.pct ?? 0;
        const others = p.allocations.filter((a) => a.memberId !== memberId);
        if (p.id === fromProjectId && fromProjectId) {
          const remaining = moveAll ? 0 : Math.max(0, current - pct);
          return {
            ...p,
            allocations: remaining > 0 ? [...others, { memberId, pct: remaining }] : others,
          };
        }
        if (p.id === toProjectId) {
          const nextPct = current + pct;
          return { ...p, allocations: [...others, { memberId, pct: nextPct }] };
        }
        return p;
      });
      return { ...prev, updatedAt: new Date().toISOString(), projects: nextProjects };
    });
    const mem = state.members.find((m) => m.id === memberId);
    const dst = state.projects.find((p) => p.id === toProjectId);
    notify(`${mem?.name ?? 'Integrante'} movido(a) para "${dst?.title ?? 'projeto'}" (${pct}%).`);
  };

  const handleUpdateProjectStatus = (projectId: string, status: ProjectStatus) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? { ...p, status, progress: status === 'Concluído' ? 100 : p.progress }
          : p
      ),
    }));
    const pr = state.projects.find((p) => p.id === projectId);
    notify(`Status de "${pr?.title ?? 'projeto'}" atualizado para ${status}.`);
  };

  const handleUpdateSystemStatus = (systemId: string, status: SystemStatus) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      systems: prev.systems.map((s) => (s.id === systemId ? { ...s, status } : s)),
    }));
    const sys = state.systems.find((s) => s.id === systemId);
    notify(`Status de "${sys?.name ?? 'sistema'}" atualizado para ${status}.`);
  };

  const handleUpdateAllocationCell = (memberId: string, projectId: string, pct: number) => {
    const otherTotal = getMemberTotalAllocation(
      state.projects.filter((p) => p.id !== projectId),
      memberId
    );
    if (otherTotal + pct > MAX_ALLOCATION) {
      notify(
        `Bloqueado: soma ficaria em ${otherTotal + pct}% (máximo permitido: 100%).`,
        'error'
      );
      return;
    }
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const others = p.allocations.filter((a) => a.memberId !== memberId);
        return {
          ...p,
          allocations: pct > 0 ? [...others, { memberId, pct }] : others,
        };
      }),
    }));
    const mem = state.members.find((m) => m.id === memberId);
    notify(`Planilha atualizada: ${mem?.name.split(' ')[0] ?? 'integrante'} em ${pct}%.`);
  };

  const handleAddTask = (projectId: string, task: Omit<ProjectTask, 'id'>) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? { ...p, tasks: [{ ...task, id: generateId('tsk') }, ...(p.tasks ?? [])] }
          : p
      ),
    }));
    notify(`Task "${task.title}" adicionada.`);
  };

  const handleToggleTaskStatus = (projectId: string, taskId: string, nextStatus: TaskStatus) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              tasks: (p.tasks ?? []).map((tk) =>
                tk.id === taskId ? { ...tk, status: nextStatus } : tk
              ),
            }
          : p
      ),
    }));
  };

  const handleDeleteTask = (projectId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? { ...p, tasks: (p.tasks ?? []).filter((tk) => tk.id !== taskId) }
          : p
      ),
    }));
    notify('Task removida.');
  };

  /* -------------------- Member CRUD & Profile Personalization -------------------- */
  const handleSaveMemberProfile = (memberId: string, patch: Partial<Member>) => {
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      members: prev.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)),
    }));
    notify('Perfil personalizado salvo com sucesso.');
  };

  const handleCreateMember = (memberData: Omit<Member, 'id'>) => {
    const emailNorm = memberData.email.trim().toLowerCase();
    if (
      emailNorm &&
      state.members.some((m) => m.email.trim().toLowerCase() === emailNorm)
    ) {
      notify('Já existe um integrante cadastrado com este e-mail.', 'error');
      return;
    }
    const newMember: Member = {
      ...memberData,
      id: generateId('mem'),
      seniority: memberData.seniority ?? 'Pleno',
    };
    setState((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      members: [newMember, ...prev.members],
    }));
    notify(`Integrante "${newMember.name}" adicionado com sucesso.`);
  };

  const handleDeleteMember = (memberId: string) => {
    if (state.members.length <= 1) {
      notify('Mantenha pelo menos um integrante cadastrado.', 'error');
      return;
    }
    const target = state.members.find((m) => m.id === memberId);
    if (!target) return;
    const fallbackLeadId = state.members.find((m) => m.id !== memberId)?.id ?? '';
    const allocCount = state.projects.filter((p) =>
      p.allocations.some((a) => a.memberId === memberId)
    ).length;

    setConfirmState({
      title: 'Excluir integrante',
      description:
        allocCount > 0
          ? `Deseja remover "${target.name}"? As alocações em ${allocCount} projeto(s) e férias vinculadas também serão removidas.`
          : `Deseja remover "${target.name}" do diretório de pessoas?`,
      confirmLabel: 'Excluir integrante',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          members: prev.members.filter((m) => m.id !== memberId),
          groups: prev.groups.map((g) =>
            g.leadId === memberId ? { ...g, leadId: fallbackLeadId } : g
          ),
          projects: prev.projects.map((p) => ({
            ...p,
            allocations: p.allocations.filter((a) => a.memberId !== memberId),
          })),
          vacations: prev.vacations.filter((v) => v.memberId !== memberId),
        }));
        if (selectedMemberId === memberId) {
          setSelectedMemberId(null);
          setActiveTab('members');
        }
        notify(`Integrante "${target.name}" removido.`);
      },
    });
  };

  /* -------------------- Project CRUD -------------------- */
  const handleOpenNewProject = (defaultGroupId?: string) => {
    setEditingProject(null);
    setDefaultProjectGroupId(defaultGroupId);
    setProjectModalOpen(true);
  };

  const handleSaveProject = (projectData: Omit<Project, 'id'>, editingId?: string) => {
    const otherProjects = state.projects.filter((p) => p.id !== editingId);
    for (const al of projectData.allocations) {
      const otherSum = getMemberTotalAllocation(otherProjects, al.memberId);
      if (otherSum + al.pct > MAX_ALLOCATION) {
        notify('Não foi possível salvar: um integrante ultrapassaria 100%.', 'error');
        return;
      }
    }

    setState((prev) => {
      if (editingId) {
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          projects: prev.projects.map((p) =>
            p.id === editingId ? { ...projectData, id: editingId } : p
          ),
        };
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        projects: [{ ...projectData, id: generateId('prj') }, ...prev.projects],
      };
    });

    notify(editingId ? 'Projeto atualizado com sucesso.' : 'Novo projeto adicionado ao portfólio.');
  };

  const handleDeleteProject = (projectId: string) => {
    const target = state.projects.find((p) => p.id === projectId);
    if (!target) return;
    setConfirmState({
      title: 'Excluir projeto',
      description: `Deseja remover "${target.title}"? A capacidade alocada dos integrantes será liberada automaticamente.`,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          projects: prev.projects.filter((p) => p.id !== projectId),
        }));
        notify(`Projeto "${target.title}" removido.`);
      },
    });
  };

  /* -------------------- Group CRUD -------------------- */
  const handleSaveGroup = (groupData: Omit<ResponsibleGroup, 'id'>, editingId?: string) => {
    setState((prev) => {
      if (editingId) {
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          groups: prev.groups.map((g) =>
            g.id === editingId ? { ...groupData, id: editingId } : g
          ),
        };
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        groups: [...prev.groups, { ...groupData, id: generateId('grp') }],
      };
    });
    notify(editingId ? 'Grupo responsável atualizado.' : 'Novo grupo responsável criado.');
  };

  const handleDeleteGroup = (groupId: string) => {
    if (state.groups.length <= 1) {
      notify('Mantenha pelo menos um grupo responsável cadastrado.', 'error');
      return;
    }
    const target = state.groups.find((g) => g.id === groupId);
    if (!target) return;
    const fallbackGroup = state.groups.find((g) => g.id !== groupId)!;
    const linkedCount = state.projects.filter((p) => p.groupId === groupId).length;

    setConfirmState({
      title: 'Excluir grupo responsável',
      description:
        linkedCount > 0
          ? `O grupo "${target.name}" possui ${linkedCount} projeto(s). Ao excluir, eles serão transferidos para "${fallbackGroup.name}".`
          : `Deseja remover o grupo "${target.name}"?`,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          groups: prev.groups.filter((g) => g.id !== groupId),
          projects: prev.projects.map((p) =>
            p.groupId === groupId ? { ...p, groupId: fallbackGroup.id } : p
          ),
        }));
        notify(`Grupo "${target.name}" removido.`);
        if (selectedGroupId === groupId) {
          setSelectedGroupId(null);
          setActiveTab('groups');
        }
      },
    });
  };

  /* -------------------- Vacation CRUD -------------------- */
  const handleOpenNewVacation = (memberId?: string) => {
    setEditingVacation(null);
    setDefaultVacationMemberId(memberId);
    setVacationModalOpen(true);
  };

  const handleSaveVacation = (vacData: Omit<VacationEntry, 'id'>, editingId?: string) => {
    setState((prev) => {
      if (editingId) {
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          vacations: prev.vacations.map((v) =>
            v.id === editingId ? { ...vacData, id: editingId } : v
          ),
        };
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        vacations: [...prev.vacations, { ...vacData, id: generateId('vac') }],
      };
    });
    notify(editingId ? 'Período de férias atualizado.' : 'Férias programadas registradas.');
  };

  /* -------------------- Integrated Systems CRUD -------------------- */
  const handleSaveSystem = (systemData: Omit<IntegratedSystem, 'id'>, editingId?: string) => {
    setState((prev) => {
      if (editingId) {
        const previous = prev.systems.find((s) => s.id === editingId);
        const renamed =
          previous && previous.name.trim().toLowerCase() !== systemData.name.trim().toLowerCase();
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          systems: prev.systems.map((s) =>
            s.id === editingId ? { ...systemData, id: editingId } : s
          ),
          projects: renamed
            ? prev.projects.map((p) => ({
                ...p,
                systems: (p.systems ?? []).map((name) =>
                  name.trim().toLowerCase() === previous.name.trim().toLowerCase()
                    ? systemData.name
                    : name
                ),
              }))
            : prev.projects,
        };
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        systems: [{ ...systemData, id: generateId('sys') }, ...prev.systems],
      };
    });
    notify(editingId ? 'Sistema atualizado com sucesso.' : 'Novo sistema integrado cadastrado.');
  };

  const handleDeleteSystem = (systemId: string) => {
    const target = state.systems.find((s) => s.id === systemId);
    if (!target) return;
    setConfirmState({
      title: 'Excluir sistema integrado',
      description: `Deseja remover "${target.name}" do catálogo de sistemas?`,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          systems: prev.systems.filter((s) => s.id !== systemId),
        }));
        notify(`Sistema "${target.name}" removido.`);
      },
    });
  };

  const handleDeleteVacation = (vacId: string) => {
    setConfirmState({
      title: 'Remover agendamento de férias',
      description: 'Tem certeza de que deseja excluir este período de férias da agenda?',
      confirmLabel: 'Remover período',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          vacations: prev.vacations.filter((v) => v.id !== vacId),
        }));
        notify('Agendamento de férias removido.');
      },
    });
  };

  /* -------------------- Backup / Import / Reset -------------------- */
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<BrisafolioState>;
        if (
          !Array.isArray(parsed.members) ||
          !Array.isArray(parsed.groups) ||
          !Array.isArray(parsed.projects) ||
          !Array.isArray(parsed.vacations) ||
          parsed.groups.length === 0
        ) {
          throw new Error('Estrutura inválida');
        }
        const seed = createHomologState();
        setState({
          version: 6,
          environmentLabel: 'Homologação',
          members: parsed.members.map((m) => ({
            ...m,
            seniority: m.seniority ?? 'Pleno',
          })),
          groups: parsed.groups.map((g) => ({
            ...g,
            status: g.status ?? 'Ativa',
          })),
          systems: Array.isArray(parsed.systems) ? parsed.systems : seed.systems,
          projects: ensureSeedTasks(
            parsed.projects.map((p) => ({
              ...p,
              priority: p.priority ?? 'Média',
              logo: p.logo || inferProjectLogo(p.title, p.tags),
            }))
          ),
          vacations: parsed.vacations,
          updatedAt: new Date().toISOString(),
        });
        notify('Base de homologação importada com sucesso.');
      } catch {
        notify('Arquivo JSON inválido. Verifique o backup selecionado.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetSeed = () => {
    setConfirmState({
      title: 'Restaurar dados de homologação',
      description:
        'Todas as alterações locais serão substituídas pelos dados iniciais de homologação.',
      confirmLabel: 'Restaurar dados',
      onConfirm: () => {
        setState(createHomologState());
        setActiveTab('dashboard');
        setSelectedMemberId(null);
        notify('Dados iniciais de homologação restaurados.', 'info');
      },
    });
  };

  const nextUpcomingVacationCount = state.vacations.filter((v) => v.status !== 'Concluída').length;
  const headerKeys = HEADER_KEYS[activeTab];
  const headerInfo = { title: t(headerKeys.title), subtitle: t(headerKeys.subtitle) };
  const qrMember = state.members.find((m) => m.id === qrMemberId) ?? null;
  const unitOptions = Array.from(
    new Set(state.members.map((m) => m.unit).filter((u): u is string => Boolean(u && u.trim())))
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return (
    <div className="min-h-screen bg-[#F6F8FC] text-[#0B1E3F] flex flex-col">
      {/* Skip Navigation Link for Keyboard & Screen Reader Users */}
      <a href="#main-content" className="skip-link">
        {t('skip.main')}
      </a>
      <ScreenReaderAnnouncer />
      <ReadingGuideOverlay />

      {/* Hidden JSON import input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Dark Navy Top Navigation Bar */}
      <header className="bg-[#071324] text-white border-b border-white/10 shadow-[0_10px_28px_-12px_rgba(7,19,36,0.55)] sticky top-0 z-30">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-[72px] flex items-center justify-between gap-3">
            {/* Brand */}
            <div className="hidden sm:block shrink-0">
              <BrisafolioLogo dark onClick={() => handleNavigate('dashboard')} />
            </div>
            <div className="sm:hidden shrink-0">
              <BrisafolioLogo compact dark onClick={() => handleNavigate('dashboard')} />
            </div>

            {/* Center Capsule Navigation (Desktop xl+) */}
            <nav
              aria-label={t('nav.mainAria')}
              className="hidden xl:flex items-center gap-1 p-1.5 rounded-full bg-white/[0.05] border border-white/10"
            >
              {NAV_ITEMS.map((item) => {
                const isActive =
                  activeTab === item.id ||
                  (activeTab === 'profile' && item.id === 'members') ||
                  (activeTab === 'group-detail' && item.id === 'groups');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-[#FF5A00] text-white shadow-[0_6px_16px_-4px_rgba(255,90,0,0.55)]'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    {t(item.labelKey)}
                  </button>
                );
              })}
            </nav>

            {/* Right Status, Language, Theme, Accessibility, Backup Actions & Primary CTA */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageHeaderSwitcher />
              <ThemeHeaderButton />
              <AccessibilityHeaderButton />

              <span className="hidden 2xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                {t('app.environment')}
              </span>

              <div className="hidden md:flex items-center gap-0.5 p-1 rounded-full bg-white/[0.05] border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    exportBrisafolioJson(state);
                    notify(t('toast.backupExported'));
                  }}
                  title={t('app.backupExport')}
                  aria-label={t('app.backupExport')}
                  className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={t('app.backupImport')}
                  aria-label={t('app.backupImport')}
                  className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleResetSeed}
                  title={t('app.resetSeed')}
                  aria-label={t('app.resetSeed')}
                  className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-[#FF5A00] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleOpenNewProject()}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-xs sm:text-[13px] font-bold shadow-[0_8px_22px_-6px_rgba(255,90,0,0.55)] transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t('app.newProject')}</span>
                <span className="sm:hidden">{t('app.newProjectShort')}</span>
              </button>
            </div>
          </div>

          {/* Scrollable Navigation Row (below xl) */}
          <nav
            aria-label={t('nav.secondaryAria')}
            className="xl:hidden flex items-center gap-1.5 pb-3 pt-0.5 overflow-x-auto no-scrollbar"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id ||
                (activeTab === 'profile' && item.id === 'members') ||
                (activeTab === 'group-detail' && item.id === 'groups');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-[#FF5A00] text-white shadow-[0_6px_14px_-4px_rgba(255,90,0,0.5)]'
                      : 'bg-white/[0.06] text-slate-300 border border-white/10 hover:text-white hover:bg-white/[0.12]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {t(item.labelKey)}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6 focus:outline-none"
        >
          {/* Clean Page Context Subheader */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-[#0B1E3F] truncate">
                {headerInfo.title}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">{headerInfo.subtitle}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex md:hidden items-center gap-1 p-1 rounded-full bg-white border border-[#E2E8F2] shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    exportBrisafolioJson(state);
                    notify('Backup JSON exportado.');
                  }}
                  title="Exportar backup JSON"
                  aria-label="Exportar backup JSON"
                  className="p-1.5 rounded-full text-slate-500 hover:text-[#0B1E3F]"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Importar backup JSON"
                  aria-label="Importar backup JSON"
                  className="p-1.5 rounded-full text-slate-500 hover:text-[#0B1E3F]"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetSeed}
                  title="Restaurar dados iniciais"
                  aria-label="Restaurar dados iniciais"
                  className="p-1.5 rounded-full text-slate-500 hover:text-[#FF5A00]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleNavigate('vacations')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-[#FFF3EB] border border-[#E2E8F2] hover:border-[#FFD9C2] text-[#0B1E3F] hover:text-[#E64D00] text-xs font-bold shadow-sm transition-colors whitespace-nowrap"
              >
                <CalendarClock className="w-3.5 h-3.5 text-[#FF5A00]" aria-hidden="true" />
                {t('app.vacationsCount')} ({nextUpcomingVacationCount})
              </button>
            </div>
          </div>
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={handleNavigate}
              onOpenMemberProfile={openMemberProfile}
            />
          )}

          {activeTab === 'hub' && (
            <ManagerHubView
              state={state}
              onQuickTransfer={openQuickTransfer}
              onUpdateProjectStatus={handleUpdateProjectStatus}
              onUpdateSystemStatus={handleUpdateSystemStatus}
              onUpdateAllocationCell={handleUpdateAllocationCell}
              onAddTask={handleAddTask}
              onToggleTaskStatus={handleToggleTaskStatus}
              onDeleteTask={handleDeleteTask}
              onOpenMemberProfile={openMemberProfile}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsDashboardView
              state={state}
              onOpenMemberProfile={openMemberProfile}
              onOpenGroupDetail={openGroupDetail}
              onManageAllocation={(id) => setAllocMemberId(id)}
              onNotify={(text) => notify(text)}
            />
          )}

          {activeTab === 'allocation' && (
            <AllocationView
              state={state}
              onManageAllocation={(id) => setAllocMemberId(id)}
              onOpenMemberProfile={openMemberProfile}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              state={state}
              initialGroupFilter={projectsGroupFilter}
              initialSearchFilter={projectsSearchFilter}
              onClearGroupFilter={() => setProjectsGroupFilter('all')}
              onNewProject={handleOpenNewProject}
              onEditProject={(proj) => {
                setEditingProject(proj);
                setDefaultProjectGroupId(proj.groupId);
                setProjectModalOpen(true);
              }}
              onDeleteProject={handleDeleteProject}
              onNavigateAllocation={() => handleNavigate('allocation')}
              onNavigateGroups={() => handleNavigate('groups')}
              onOpenMemberProfile={openMemberProfile}
              onUpdateStatus={handleUpdateProjectStatus}
              onQuickTransfer={(fromProjId) => openQuickTransfer(undefined, fromProjId)}
            />
          )}

          {activeTab === 'groups' && (
            <GroupsView
              state={state}
              onNewGroup={() => {
                setEditingGroup(null);
                setGroupModalOpen(true);
              }}
              onEditGroup={(grp) => {
                setEditingGroup(grp);
                setGroupModalOpen(true);
              }}
              onDeleteGroup={handleDeleteGroup}
              onNewProjectInGroup={handleOpenNewProject}
              onOpenGroupProjects={handleOpenGroupProjects}
              onOpenGroupDetail={openGroupDetail}
              onOpenMemberProfile={openMemberProfile}
            />
          )}

          {activeTab === 'group-detail' && selectedGroupId && (
            <GroupDetailView
              state={state}
              groupId={selectedGroupId}
              onBack={() => handleNavigate('groups')}
              onEditGroup={(grp) => {
                setEditingGroup(grp);
                setGroupModalOpen(true);
              }}
              onDeleteGroup={handleDeleteGroup}
              onNewProjectInGroup={handleOpenNewProject}
              onEditProject={(proj) => {
                setEditingProject(proj);
                setDefaultProjectGroupId(proj.groupId);
                setProjectModalOpen(true);
              }}
              onDeleteProject={handleDeleteProject}
              onOpenGroupProjects={handleOpenGroupProjects}
              onOpenMemberProfile={openMemberProfile}
              onManageAllocation={(id) => setAllocMemberId(id)}
            />
          )}

          {activeTab === 'systems' && (
            <SystemsView
              state={state}
              onNewSystem={() => {
                setEditingSystem(null);
                setSystemModalOpen(true);
              }}
              onEditSystem={(sys) => {
                setEditingSystem(sys);
                setSystemModalOpen(true);
              }}
              onDeleteSystem={handleDeleteSystem}
              onOpenProjectSearch={handleOpenProjectSearch}
              onUpdateStatus={handleUpdateSystemStatus}
            />
          )}

          {activeTab === 'members' && (
            <MembersDirectoryView
              state={state}
              onOpenProfile={openMemberProfile}
              onNewMember={() => setNewMemberModalOpen(true)}
              onDeleteMember={handleDeleteMember}
            />
          )}

          {activeTab === 'vacations' && (
            <VacationsView
              state={state}
              onNewVacation={() => handleOpenNewVacation()}
              onEditVacation={(vac) => {
                setEditingVacation(vac);
                setDefaultVacationMemberId(vac.memberId);
                setVacationModalOpen(true);
              }}
              onDeleteVacation={handleDeleteVacation}
              onOpenMemberProfile={openMemberProfile}
            />
          )}

          {activeTab === 'profile' && selectedMemberId && (
            <MemberProfileView
              state={state}
              memberId={selectedMemberId}
              onBack={() => handleNavigate('members')}
              onOpenProfile={openMemberProfile}
              onManageAllocation={(id) => setAllocMemberId(id)}
              onOpenQrCode={(id) => setQrMemberId(id)}
              onScheduleVacation={(id) => handleOpenNewVacation(id)}
              onEditProfile={(id) => setEditProfileMemberId(id)}
              onOpenGroupProjects={handleOpenGroupProjects}
              onDeleteMember={handleDeleteMember}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <EditAllocationModal
        open={Boolean(allocMemberId)}
        memberId={allocMemberId}
        state={state}
        onClose={() => setAllocMemberId(null)}
        onSave={handleSaveAllocation}
      />

      <ProjectModal
        open={projectModalOpen}
        editingProject={editingProject}
        defaultGroupId={defaultProjectGroupId}
        state={state}
        onClose={() => setProjectModalOpen(false)}
        onSave={handleSaveProject}
      />

      <GroupModal
        open={groupModalOpen}
        editingGroup={editingGroup}
        members={state.members}
        onClose={() => setGroupModalOpen(false)}
        onSave={handleSaveGroup}
      />

      <SystemModal
        open={systemModalOpen}
        editingSystem={editingSystem}
        groups={state.groups}
        onClose={() => setSystemModalOpen(false)}
        onSave={handleSaveSystem}
      />

      <VacationModal
        open={vacationModalOpen}
        editingVacation={editingVacation}
        defaultMemberId={defaultVacationMemberId}
        members={state.members}
        onClose={() => setVacationModalOpen(false)}
        onSave={handleSaveVacation}
      />

      <QrCodeModal
        open={Boolean(qrMemberId)}
        member={qrMember}
        onClose={() => setQrMemberId(null)}
      />

      <EditMemberProfileModal
        open={Boolean(editProfileMemberId)}
        member={state.members.find((m) => m.id === editProfileMemberId) ?? null}
        unitOptions={unitOptions}
        onClose={() => setEditProfileMemberId(null)}
        onSave={handleSaveMemberProfile}
      />

      <NewMemberModal
        open={newMemberModalOpen}
        unitOptions={unitOptions}
        onClose={() => setNewMemberModalOpen(false)}
        onCreate={handleCreateMember}
      />

      <QuickTransferModal
        open={transferModalOpen}
        state={state}
        defaultMemberId={transferMemberId}
        defaultFromProjectId={transferFromProjectId}
        onClose={() => setTransferModalOpen(false)}
        onTransfer={handleQuickTransfer}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.onConfirm()}
      />

      {/* Accessibility & Language Drawer */}
      <AccessibilityDrawer />

      {/* Toast Notifications */}
      <div
        className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((tItem) => (
          <div
            key={tItem.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#0B1E3F] text-white text-xs font-semibold shadow-[0_14px_32px_-8px_rgba(11,30,63,0.45)] border ${
              tItem.type === 'error'
                ? 'border-rose-400'
                : tItem.type === 'info'
                  ? 'border-[#3B76BF]'
                  : 'border-[#FF5A00]'
            } animate-fade-in`}
          >
            {tItem.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            ) : tItem.type === 'info' ? (
              <Info className="w-4 h-4 text-[#7CB0F0] shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#FF7A2F] shrink-0" aria-hidden="true" />
            )}
            <span className="flex-1">{tItem.text}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== tItem.id))}
              aria-label={t('app.closeToast')}
              className="text-white/60 hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
