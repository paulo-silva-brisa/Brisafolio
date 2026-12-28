import { useState, type FormEvent } from 'react';
import { Lock, ShieldCheck, Database, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, setAuthToken, ApiError } from '../api';
import type { AuthStatus, AuthUser } from '../types';
import { usePreferences } from '../context/PreferencesContext';

interface AuthScreenProps {
  authStatus: AuthStatus;
  onAuthenticated: (user: AuthUser) => void;
}

type AuthMode = 'setup' | 'login' | 'register';

export function AuthScreen({ authStatus, onAuthenticated }: AuthScreenProps) {
  const { t } = usePreferences();
  const [mode, setMode] = useState<AuthMode>(authStatus.needsSetup ? 'setup' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'setup'
          ? await api.setup({ name, email, password })
          : mode === 'register'
          ? await api.register({ name, email, password })
          : await api.login({ email, password });

      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível autenticar agora.');
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'setup'
      ? t('Configuração inicial do Gestor', 'Initial Manager Setup', 'Configuración inicial del Gestor')
      : mode === 'register'
      ? t('Criar conta de consulta', 'Create viewer account', 'Crear cuenta de consulta')
      : t('Entrar no brisafólio', 'Sign in to brisafólio', 'Iniciar sesión en brisafólio');

  const subtitle =
    mode === 'setup'
      ? t(
          'Nenhum usuário encontrado no SQLite. Crie a primeira conta de Gestor para proteger o portfólio.',
          'No users found in SQLite. Create the first Manager account to protect the portfolio.',
          'No se encontraron usuarios en SQLite. Crea la primera cuenta de Gestor para proteger el portafolio.',
        )
      : mode === 'register'
      ? t(
          'Contas públicas entram com acesso Somente Consulta. Um Gestor pode promover seu perfil depois.',
          'Public accounts start as Read-Only. A Manager can promote your role later.',
          'Las cuentas públicas inician en modo Solo Consulta. Un Gestor puede cambiar tu rol después.',
        )
      : t(
          'Autenticação conectada ao banco de dados SQLite com sessão protegida.',
          'Authentication connected to the SQLite database with protected sessions.',
          'Autenticación conectada a la base de datos SQLite con sesión protegida.',
        );

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F6F8FC] dark:bg-[#060E1C] text-[#0B1E3F] dark:text-slate-100">
      {/* Left Brand Showcase */}
      <aside className="lg:col-span-5 bg-[#071324] text-white p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#FF5A00]/20 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#1D549B]/30 blur-3xl pointer-events-none"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center p-1.5 shadow-sm">
            <img
              src="/assets/aistudio/brisafolio-mark_7dc31efc.png"
              alt="brisafólio"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-2xl font-extrabold tracking-tight">
            <span className="text-[#FF5A00]">brisa</span>
            <span className="text-white">fólio</span>
          </span>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-6">
          <h1 className="text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight text-balance">
            {t(
              'Gestão unificada de squads, capacidade e entregas.',
              'Unified squad, capacity, and delivery management.',
              'Gestión unificada de squads, capacidad y entregas.',
            )}
          </h1>
          <p className="text-slate-300 text-base leading-relaxed max-w-md">
            {t(
              'Acompanhe projetos, grupos responsáveis, sistemas e tarefas em um único lugar com regra rígida de 100% garantida diretamente pelo SQLite.',
              'Track projects, owning groups, systems, and tasks in one place with a hard 100% allocation cap enforced directly by SQLite.',
              'Sigue proyectos, grupos responsables, sistemas y tareas en un solo lugar con límite estricto del 100% garantizado por SQLite.',
            )}
          </p>

          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-[#FF7A2F] shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-white">SQLite persistente (WAL)</p>
                <p className="text-slate-400">Triggers nativos impedem sobrecarga acima de 100% por integrante.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#7CB0F0] shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-white">Senhas com hash scrypt e sessões verificadas</p>
                <p className="text-slate-400">Perfis separados entre Gestor (edição completa) e Somente Consulta.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-[#FF7A2F] shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-white">Token mantido apenas em memória</p>
                <p className="text-slate-400">Sem credenciais ou tokens persistidos em localStorage.</p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          brisafólio · Portfólio de Squads &amp; Capacidade
        </p>
      </aside>

      {/* Right Auth Form */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] rounded-2xl p-7 sm:p-8 shadow-sm">
          {!authStatus.needsSetup && (
            <div className="flex items-center gap-1 p-1 bg-[#F4F7FC] dark:bg-[#132544] rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#0D1B32] text-[#0B1E3F] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1E3F] dark:hover:text-white'
                }`}
              >
                {t('Entrar', 'Sign in', 'Entrar')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 py-2 px-3 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#0D1B32] text-[#0B1E3F] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1E3F] dark:hover:text-white'
                }`}
              >
                {t('Criar conta', 'Register', 'Registrarse')}
              </button>
            </div>
          )}

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1E3F] dark:text-white">{title}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{subtitle}</p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'setup' || mode === 'register') && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1.5">
                  {t('Nome completo', 'Full name', 'Nombre completo')}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Mariana Albuquerque"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-[#0B1E3F] dark:text-white text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1.5">
                {t('E-mail corporativo', 'Work email', 'Correo corporativo')}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@empresa.com.br"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-[#0B1E3F] dark:text-white text-sm"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#0B1E3F] dark:text-slate-200 mb-1.5">
                {t('Senha', 'Password', 'Contraseña')}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? '••••••••' : 'Mínimo de 8 caracteres'}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-[#0B1E3F] dark:text-white text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0B1E3F] dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <span>
                {submitting
                  ? t('Validando...', 'Verifying...', 'Validando...')
                  : mode === 'setup'
                  ? t('Criar Gestor e entrar', 'Create Manager & sign in', 'Crear Gestor y entrar')
                  : mode === 'register'
                  ? t('Criar conta e entrar', 'Create account & sign in', 'Crear cuenta y entrar')
                  : t('Entrar no sistema', 'Sign in', 'Entrar al sistema')}
              </span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {mode === 'setup' && (
            <p className="mt-5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed border-t border-[#EEF2F8] dark:border-[#1F3454] pt-4">
              {t(
                'Após criar o primeiro Gestor, esta rota de configuração inicial é bloqueada automaticamente no servidor.',
                'Once the first Manager is created, this setup route locks automatically on the server.',
                'Una vez creado el primer Gestor, esta ruta de configuración inicial se bloquea automáticamente en el servidor.',
              )}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
