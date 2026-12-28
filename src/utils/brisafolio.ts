import {
  BrisafolioState,
  IntegratedSystem,
  Member,
  Project,
  ProjectStatus,
  ResponsibleGroup,
} from '../types/brisafolio';

export const MAX_ALLOCATION = 100;

/**
 * Ensures external system URLs only use safe http/https protocols.
 */
export function normalizeSystemUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return ''; // block javascript:, data:, etc.
  return `https://${trimmed}`;
}

export function findSystemByName(
  systems: IntegratedSystem[],
  name: string
): IntegratedSystem | undefined {
  const needle = name.trim().toLowerCase();
  return systems.find((s) => s.name.trim().toLowerCase() === needle);
}

export function getProjectsUsingSystem(projects: Project[], systemName: string): Project[] {
  const needle = systemName.trim().toLowerCase();
  return projects.filter((p) =>
    (p.systems ?? []).some((s) => s.trim().toLowerCase() === needle)
  );
}

export interface ProjectLogoPreset {
  id: string;
  label: string;
  value: string;
  keywords: string[];
  bgClass: string;
}

export const PROJECT_LOGO_PRESETS: ProjectLogoPreset[] = [
  {
    id: 'canino',
    label: 'Canino',
    value: '/src/assets/images/logo_canino_1797964781732.jpg',
    keywords: ['canino', 'cachorro', 'dog', 'pet', 'cao', 'cão', 'animal', 'vet'],
    bgClass: 'bg-[#FFF3EB]',
  },
  {
    id: 'pix',
    label: 'Pagamentos',
    value: '/src/assets/images/logo_pix_recorrente_1797964781948.jpg',
    keywords: ['pix', 'pagamento', 'checkout', 'fatura', 'recorren', 'financ', 'cobranca', 'cobrança'],
    bgClass: 'bg-[#FFF3EB]',
  },
  {
    id: 'antifraude',
    label: 'Segurança',
    value: '/src/assets/images/logo_antifraude_1797964781510.jpg',
    keywords: ['fraude', 'segur', 'shield', 'cyber', 'auth', 'risco', 'compliance', 'prote'],
    bgClass: 'bg-[#EEF4FC]',
  },
  {
    id: 'app',
    label: 'App & Rede',
    value: '/src/assets/images/logo_diagnostico_app_1797964782403.jpg',
    keywords: ['app', 'mobile', 'diagnost', 'wifi', 'wi-fi', 'rede', 'sinal', 'auto', 'celular'],
    bgClass: 'bg-[#FFF3EB]',
  },
  {
    id: 'dados',
    label: 'Dados & BI',
    value: '/src/assets/images/logo_lakehouse_dados_1797964780705.jpg',
    keywords: ['dado', 'data', 'lake', 'analytics', 'bi', 'painel', 'metrica', 'métrica', 'relator'],
    bgClass: 'bg-[#EEF4FC]',
  },
  {
    id: 'b2b',
    label: 'Corporativo',
    value: '/src/assets/images/logo_portal_b2b_1797964781838.jpg',
    keywords: ['b2b', 'portal', 'proposta', 'contrato', 'erp', 'crm', 'empresa', 'parceir'],
    bgClass: 'bg-[#EEF4FC]',
  },
  {
    id: 'sla',
    label: 'Automação',
    value: 'svg:zap',
    keywords: ['sla', 'alerta', 'automa', 'bot', 'operac', 'operaç', 'workflow', 'fluxo'],
    bgClass: 'bg-gradient-to-br from-[#FF7A2F] to-[#FF5A00]',
  },
  {
    id: 'rocket',
    label: 'Lançamento',
    value: 'svg:rocket',
    keywords: ['lanca', 'lança', 'expans', 'growth', 'novo', 'mvp', 'piloto', 'turbo'],
    bgClass: 'bg-gradient-to-br from-[#0B1E3F] to-[#1D549B]',
  },
  {
    id: 'compass',
    label: 'Estratégia',
    value: 'svg:compass',
    keywords: ['mapa', 'rota', 'estrateg', 'campo', 'logistica', 'logística', 'campo', 'exp'],
    bgClass: 'bg-gradient-to-br from-[#1D549B] to-[#3B76BF]',
  },
];

export function inferProjectLogo(title: string, tags: string[] = []): string {
  const haystack = `${title} ${tags.join(' ')}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  for (const preset of PROJECT_LOGO_PRESETS) {
    if (
      preset.keywords.some((kw) =>
        haystack.includes(kw.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
      )
    ) {
      return preset.value;
    }
  }
  return 'svg:sparkles';
}

export interface DeadlineInfo {
  label: string;
  shortLabel: string;
  daysRemaining: number;
  isOverdue: boolean;
  isSoon: boolean;
  boxClass: string;
  textClass: string;
  badgeClass: string;
}

export function getDeadlineInfo(dueDate: string, status: ProjectStatus): DeadlineInfo {
  if (!dueDate) {
    return {
      label: 'Sem período definido',
      shortLabel: 'Sem data',
      daysRemaining: 999,
      isOverdue: false,
      isSoon: false,
      boxClass: 'bg-[#F8FAFC] border-[#E2E8F2]',
      textClass: 'text-slate-500',
      badgeClass: 'bg-slate-100 text-slate-600',
    };
  }

  if (status === 'Concluído') {
    return {
      label: 'Entregue / Concluído',
      shortLabel: 'Concluído',
      daysRemaining: 0,
      isOverdue: false,
      isSoon: false,
      boxClass: 'bg-emerald-50/80 border-emerald-200',
      textClass: 'text-emerald-700',
      badgeClass: 'bg-emerald-100 text-emerald-700',
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate}T00:00:00`);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return {
      label: `Atrasado há ${abs} ${abs === 1 ? 'dia' : 'dias'}`,
      shortLabel: `-${abs}d`,
      daysRemaining: diffDays,
      isOverdue: true,
      isSoon: false,
      boxClass: 'bg-rose-50 border-rose-200',
      textClass: 'text-rose-700',
      badgeClass: 'bg-rose-100 text-rose-700',
    };
  }

  if (diffDays === 0) {
    return {
      label: 'Encerra hoje',
      shortLabel: 'Hoje',
      daysRemaining: 0,
      isOverdue: false,
      isSoon: true,
      boxClass: 'bg-[#FFF3EB] border-[#FF5A00]/50',
      textClass: 'text-[#E64D00]',
      badgeClass: 'bg-[#FF5A00] text-white',
    };
  }

  if (diffDays <= 25) {
    return {
      label: `Entrega próxima · ${diffDays} ${diffDays === 1 ? 'dia' : 'dias'}`,
      shortLabel: `${diffDays}d restantes`,
      daysRemaining: diffDays,
      isOverdue: false,
      isSoon: true,
      boxClass: 'bg-[#FFF3EB] border-[#FFD9C2]',
      textClass: 'text-[#E64D00]',
      badgeClass: 'bg-[#FF5A00]/15 text-[#E64D00]',
    };
  }

  return {
    label: `Faltam ${diffDays} dias`,
    shortLabel: `${diffDays}d`,
    daysRemaining: diffDays,
    isOverdue: false,
    isSoon: false,
    boxClass: 'bg-[#EEF4FC] border-[#C9DCF3]',
    textClass: 'text-[#1D549B]',
    badgeClass: 'bg-[#1D549B]/10 text-[#1D549B]',
  };
}

export function getMemberTotalAllocation(projects: Project[], memberId: string): number {
  return projects.reduce((sum, proj) => {
    const found = proj.allocations.find((a) => a.memberId === memberId);
    return sum + (found ? found.pct : 0);
  }, 0);
}

export function getMemberProjects(projects: Project[], memberId: string) {
  return projects
    .filter((p) => p.allocations.some((a) => a.memberId === memberId))
    .map((p) => ({
      project: p,
      pct: p.allocations.find((a) => a.memberId === memberId)?.pct ?? 0,
    }));
}

export function getStatusStyle(total: number): {
  label: string;
  barClass: string;
  badgeClass: string;
  ringColor: string;
  textColor: string;
} {
  if (total >= 100) {
    return {
      label: 'Limite 100%',
      barClass: 'bg-rose-600',
      badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200',
      ringColor: '#E11D48',
      textColor: 'text-rose-700',
    };
  }
  if (total >= 70) {
    return {
      label: 'Otimizado',
      barClass: 'bg-gradient-to-r from-[#FF7A2F] to-[#FF5A00]',
      badgeClass: 'bg-[#FFF3EB] text-[#E64D00] border border-[#FFD9C2]',
      ringColor: '#FF5A00',
      textColor: 'text-[#E64D00]',
    };
  }
  return {
    label: 'Disponível',
    barClass: 'bg-gradient-to-r from-[#3B76BF] to-[#1D549B]',
    badgeClass: 'bg-[#EEF4FC] text-[#1D549B] border border-[#C9DCF3]',
    ringColor: '#1D549B',
    textColor: 'text-[#1D549B]',
  };
}

export function getGroupAccentClasses(accent: ResponsibleGroup['accent']) {
  if (accent === 'navy') {
    return {
      bar: 'from-[#0B1E3F] via-[#132F63] to-[#1D549B]',
      softBg: 'bg-[#EDF1F8]',
      softBorder: 'border-[#CBD7EA]',
      text: 'text-[#0B1E3F]',
      dot: 'bg-[#0B1E3F]',
      badge: 'bg-[#0B1E3F] text-white',
    };
  }
  if (accent === 'blue') {
    return {
      bar: 'from-[#132F63] via-[#1D549B] to-[#3B76BF]',
      softBg: 'bg-[#EEF4FC]',
      softBorder: 'border-[#C9DCF3]',
      text: 'text-[#1D549B]',
      dot: 'bg-[#1D549B]',
      badge: 'bg-[#1D549B] text-white',
    };
  }
  return {
    bar: 'from-[#FF7A2F] via-[#FF5A00] to-[#E64D00]',
    softBg: 'bg-[#FFF3EB]',
    softBorder: 'border-[#FFD9C2]',
    text: 'text-[#E64D00]',
    dot: 'bg-[#FF5A00]',
    badge: 'bg-[#FF5A00] text-white',
  };
}

export function getGroupMembers(
  group: ResponsibleGroup,
  projects: Project[],
  members: Member[]
): { member: Member; groupPct: number; totalPct: number }[] {
  const groupProjects = projects.filter((p) => p.groupId === group.id);
  const memberPctMap = new Map<string, number>();

  for (const proj of groupProjects) {
    for (const al of proj.allocations) {
      memberPctMap.set(al.memberId, (memberPctMap.get(al.memberId) ?? 0) + al.pct);
    }
  }

  return Array.from(memberPctMap.entries())
    .map(([memberId, groupPct]) => {
      const member = members.find((m) => m.id === memberId);
      if (!member) return null;
      return {
        member,
        groupPct,
        totalPct: getMemberTotalAllocation(projects, memberId),
      };
    })
    .filter((x): x is { member: Member; groupPct: number; totalPct: number } => Boolean(x))
    .sort((a, b) => b.groupPct - a.groupPct);
}

export function toIsoDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekBounds(offsetWeeks = 0, baseDate = new Date()): {
  startDate: string;
  endDate: string;
  start: Date;
  end: Date;
} {
  const start = new Date(baseDate);
  start.setHours(0, 0, 0, 0);
  // Start week on Monday (ISO-style)
  const day = start.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + diffToMonday + offsetWeeks * 7);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return {
    startDate: toIsoDateLocal(start),
    endDate: toIsoDateLocal(end),
    start,
    end,
  };
}

export function formatWeekLabel(startDate: string, endDate: string): string {
  const [, , ed] = endDate.split('-');
  const [ey] = endDate.split('-');
  const [, sm, sd] = startDate.split('-');
  const [, em] = endDate.split('-');
  const months = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const sMonth = months[Number(sm) - 1] ?? sm;
  const eMonth = months[Number(em) - 1] ?? em;
  if (sm === em) {
    return `${sd} a ${ed} de ${eMonth} ${ey}`;
  }
  return `${sd} ${sMonth} – ${ed} ${eMonth} ${ey}`;
}

export function getMonthBounds(offsetMonths = 0, baseDate = new Date()): {
  startDate: string;
  endDate: string;
  year: number;
  month: number; // 0-11
  start: Date;
  end: Date;
} {
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth() + offsetMonths, 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  end.setHours(23, 59, 59, 999);
  return {
    startDate: toIsoDateLocal(start),
    endDate: toIsoDateLocal(end),
    year: start.getFullYear(),
    month: start.getMonth(),
    start,
    end,
  };
}

export function formatMonthLabel(year: number, month: number): string {
  const months = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  return `${months[month] ?? month + 1} de ${year}`;
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function formatShortDayMonth(isoDate: string): string {
  if (!isoDate) return '—';
  const [, m, d] = isoDate.split('-');
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const idx = Number(m) - 1;
  return `${d} ${months[idx] ?? m}`;
}

export function shiftDaysIso(daysDelta: number, baseDate = new Date()): string {
  const d = new Date(baseDate);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysDelta);
  return toIsoDateLocal(d);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function exportBrisafolioJson(state: BrisafolioState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `brisafolio-homologacao-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
