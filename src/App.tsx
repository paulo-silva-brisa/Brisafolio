import { useCallback, useEffect, useState } from 'react';
import { Database, LogOut, Moon, Sun, SlidersHorizontal, Plus, CalendarDays } from 'lucide-react';
import { api, ApiError, setAuthToken } from './api';
import type { AppRoute, AuthStatus, AuthUser, PortfolioSnapshot } from './types';
import { PreferencesProvider, usePreferences, type Locale } from './context/PreferencesContext';
import { AuthScreen } from './components/AuthScreen';
import { AccessibilityModal } from './components/AccessibilityModal';
import { QuickTransferModal } from './components/QuickTransferModal';
import { NewProjectModal } from './components/NewProjectModal';
import { MemberDrawer } from './components/MemberDrawer';
import { OverviewView } from './views/OverviewView';
import { ManagerHubView } from './views/ManagerHubView';
import { DashboardView } from './views/DashboardView';
import { GroupsView, MembersView, ProjectsView, SystemsView, WeeklySummaryView } from './views/CatalogViews';
import { AuthAdminView } from './views/AuthAdminView';

const ROUTE_PATHS: Record<AppRoute, string> = {
  overview: '/',
  manager: '/central',
  projects: '/projetos',
  groups: '/grupos',
  systems: '/sistemas',
  members: '/integrantes',
  weekly: '/resumo-semanal',
  dashboard: '/dashboard',
  'auth-admin': '/autenticacao',
};

function parseRouteFromPath(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = (Object.entries(ROUTE_PATHS) as Array<[AppRoute, string]>).find(([, p]) => p === clean);
  return match ? match[0] : 'overview';
}

function BrisafolioApp() {
  const { theme, toggleTheme, locale, setLocale, setA11yOpen, t } = usePreferences();

  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioSnapshot | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromPath(window.location.pathname));
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [transferState, setTransferState] = useState<{ open: boolean; memberId?: string }>({ open: false });

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const targetPath = ROUTE_PATHS[next];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ route: next }, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRouteFromPath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    api
      .authStatus()
      .then((status) => {
        if (active) setAuthStatus(status);
      })
      .catch(() => {
        if (active) setLoadError('Não foi possível conectar ao servidor SQLite.');
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadPortfolio = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await api.getPortfolio();
      setPortfolio(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setUser(null);
        setPortfolio(null);
      } else {
        setLoadError(err instanceof ApiError ? err.message : 'Erro ao carregar dados do SQLite.');
      }
    }
  }, []);

  const handleAuthenticated = async (authUser: AuthUser) => {
    setUser(authUser);
    setAuthStatus((prev) => (prev ? { ...prev, needsSetup: false, userCount: Math.max(1, prev.userCount) } : prev));
    await loadPortfolio();
    if (window.location.pathname === '/login') {
      navigate('overview');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // clear local state regardless
    }
    setAuthToken(null);
    setUser(null);
    setPortfolio(null);
    window.history.pushState({}, '', '/login');
    const status = await api.authStatus().catch(() => null);
    if (status) setAuthStatus(status);
  };

  if (loadingInit) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] dark:bg-[#060E1C] text-[#0B1E3F] dark:text-white">
        <p className="text-sm font-medium">Conectando ao banco de dados SQLite...</p>
      </div>
    );
  }

  if (!user || !authStatus) {
    if (!authStatus && loadError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F6F8FC] dark:bg-[#060E1C] p-6 text-center gap-3">
          <p className="text-base font-bold text-[#0B1E3F] dark:text-white">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-[#FF5A00] text-white text-sm font-semibold"
          >
            Tentar novamente
          </button>
        </div>
      );
    }
    return authStatus ? <AuthScreen authStatus={authStatus} onAuthenticated={handleAuthenticated} /> : null;
  }

  const isGestor = user.role === 'gestor';
  const selectedMember = portfolio?.members.find((m) => m.id === selectedMemberId) ?? null;

  const primaryNav: Array<{ id: AppRoute; label: string }> = [
    { id: 'overview', label: t('Visão Geral', 'Overview', 'Resumen') },
    { id: 'manager', label: t('Central', 'Manager', 'Central') },
    { id: 'projects', label: t('Projetos', 'Projects', 'Proyectos') },
    { id: 'groups', label: t('Grupos', 'Groups', 'Grupos') },
    { id: 'systems', label: t('Sistemas', 'Systems', 'Sistemas') },
    { id: 'members', label: t('Integrantes', 'Members', 'Integrantes') },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#060E1C] text-[#0B1E3F] dark:text-slate-100 flex flex-col">
      <a href="#main-content" className="skip-link">
        {t('Pular para o conteúdo principal', 'Skip to main content', 'Saltar al contenido principal')}
      </a>

      {/* Clean 3-Zone Dark Navy Top Bar */}
      <header className="sticky top-0 z-30 bg-[#071324] text-white border-b border-white/10">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Mark + Wordmark */}
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/brisafolio-mark_7dc31efc.png"
                alt="brisafólio"
                className="w-full h-full object-contain"
              />
            </span>
            <span className="text-xl font-extrabold tracking-tight">
              <span className="text-[#FF5A00]">brisa</span>
              <span className="text-white">fólio</span>
            </span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center gap-1 bg-white/5 p-1 rounded-full border border-white/10"
          >
            {primaryNav.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-[#FF5A00] text-white' : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {isGestor ? (
              <button
                type="button"
                onClick={() => setNewProjectOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
                {t('Novo Projeto', 'New Project', 'Nuevo Proyecto')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Dashboard
              </button>
            )}
          </div>
        </div>

        {/* Mobile scrollable nav */}
        <nav
          aria-label="Navegação mobile"
          className="lg:hidden flex items-center gap-1.5 px-4 pb-2.5 overflow-x-auto no-scrollbar"
        >
          {[
            ...primaryNav,
            { id: 'weekly' as AppRoute, label: t('Resumo Semanal', 'Weekly Summary', 'Resumen Semanal') },
            { id: 'dashboard' as AppRoute, label: 'Dashboard' },
            { id: 'auth-admin' as AppRoute, label: 'SQLite & Auth' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${
                route === item.id ? 'bg-[#FF5A00] text-white' : 'bg-white/10 text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Workspace Secondary Utility Bar (below header) */}
      <div className="bg-white dark:bg-[#0D1B32] border-b border-[#E2E8F2] dark:border-[#1F3454]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                route === 'dashboard'
                  ? 'bg-[#EEF4FC] dark:bg-[#132A4F] text-[#1D549B] dark:text-[#7CB0F0]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132544]'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('weekly')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                route === 'weekly'
                  ? 'bg-[#EEF4FC] dark:bg-[#132A4F] text-[#1D549B] dark:text-[#7CB0F0]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132544]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              {t('Resumo Semanal', 'Weekly Summary', 'Resumen Semanal')} ({portfolio?.weeklyEvents.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => navigate('auth-admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                route === 'auth-admin'
                  ? 'bg-[#EEF4FC] dark:bg-[#132A4F] text-[#1D549B] dark:text-[#7CB0F0]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132544]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              SQLite &amp; Auth
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <select
              aria-label="Idioma"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="px-2 py-1 rounded border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-xs font-medium"
            >
              <option value="pt">PT</option>
              <option value="en">EN</option>
              <option value="es">ES</option>
            </select>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Alternar modo claro/escuro"
              className="p-1.5 rounded border border-[#DCE5F2] dark:border-[#274066] text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#132544]"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setA11yOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#DCE5F2] dark:border-[#274066] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#132544] font-medium whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Alt+A
            </button>
            <span className="hidden sm:inline text-slate-400">·</span>
            <span className="hidden sm:inline font-medium text-[#0B1E3F] dark:text-slate-200 whitespace-nowrap">
              {user.name} ({isGestor ? 'Gestor' : 'Consulta'})
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#DCE5F2] dark:border-[#274066] text-slate-700 dark:text-slate-200 hover:text-rose-600 font-semibold whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('Sair', 'Sign out', 'Salir')}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main id="main-content" className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6">
        {loadError && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-200">
            {loadError}
          </div>
        )}

        {!portfolio ? (
          <div className="py-16 text-center text-sm text-slate-500">Carregando portfólio do SQLite...</div>
        ) : route === 'overview' ? (
          <OverviewView
            portfolio={portfolio}
            onNavigate={navigate}
            onSelectMember={setSelectedMemberId}
          />
        ) : route === 'manager' ? (
          <ManagerHubView
            portfolio={portfolio}
            isGestor={isGestor}
            onUpdated={setPortfolio}
            onOpenTransfer={(memberId) => setTransferState({ open: true, memberId })}
            onSelectMember={setSelectedMemberId}
          />
        ) : route === 'projects' ? (
          <ProjectsView
            portfolio={portfolio}
            isGestor={isGestor}
            onUpdated={setPortfolio}
            onOpenNewProject={() => setNewProjectOpen(true)}
          />
        ) : route === 'groups' ? (
          <GroupsView portfolio={portfolio} isGestor={isGestor} onUpdated={setPortfolio} />
        ) : route === 'systems' ? (
          <SystemsView portfolio={portfolio} isGestor={isGestor} onUpdated={setPortfolio} />
        ) : route === 'members' ? (
          <MembersView portfolio={portfolio} onSelectMember={setSelectedMemberId} />
        ) : route === 'weekly' ? (
          <WeeklySummaryView portfolio={portfolio} isGestor={isGestor} onUpdated={setPortfolio} />
        ) : route === 'dashboard' ? (
          <DashboardView portfolio={portfolio} isGestor={isGestor} onSelectMember={setSelectedMemberId} />
        ) : (
          <AuthAdminView currentUser={user} portfolio={portfolio} />
        )}
      </main>

      <footer className="border-t border-[#E2E8F2] dark:border-[#1F3454] py-4 px-4 sm:px-6 text-center text-xs text-slate-500 dark:text-slate-400">
        brisafólio · Portfólio de Squads &amp; Capacidade · Dados persistidos em SQLite
      </footer>

      <AccessibilityModal />
      {portfolio && (
        <>
          <MemberDrawer
            member={selectedMember}
            onClose={() => setSelectedMemberId(null)}
            portfolio={portfolio}
            canEdit={isGestor}
            onUpdated={setPortfolio}
            onOpenTransfer={(memberId) => setTransferState({ open: true, memberId })}
          />
          <NewProjectModal
            open={newProjectOpen}
            onClose={() => setNewProjectOpen(false)}
            portfolio={portfolio}
            onUpdated={setPortfolio}
          />
          <QuickTransferModal
            open={transferState.open}
            onClose={() => setTransferState({ open: false })}
            portfolio={portfolio}
            onUpdated={setPortfolio}
            initialMemberId={transferState.memberId}
          />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <BrisafolioApp />
    </PreferencesProvider>
  );
}
