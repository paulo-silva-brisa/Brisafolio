import { useEffect, useState, type FormEvent } from 'react';
import { FolderKanban, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { api, ApiError } from '../api';
import type { AdminSummary, AuthUser, PortfolioSnapshot, UserRole } from '../types';

interface AuthAdminViewProps {
  currentUser: AuthUser;
  portfolio: PortfolioSnapshot;
}

export function AuthAdminView({ currentUser, portfolio }: AuthAdminViewProps) {
  const isGestor = currentUser.role === 'gestor';
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [loading, setLoading] = useState(isGestor);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('consulta');

  useEffect(() => {
    if (!isGestor) return;
    let active = true;
    Promise.all([api.listUsers(), api.getAdminSummary()])
      .then(([usersRes, summaryRes]) => {
        if (!active) return;
        setUsers(usersRes.users);
        setSummary(summaryRes.summary);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Erro ao carregar dados de administração.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isGestor]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    try {
      const res = await api.createUser({ name, email, password, role });
      setUsers(res.users);
      setSummary((prev) => (prev ? { ...prev, users: res.users.length } : prev));
      setName('');
      setEmail('');
      setPassword('');
      setRole('consulta');
      setOkMsg('Usuário cadastrado com sucesso.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao criar usuário.');
    }
  };

  const handleRoleChange = async (id: string, nextRole: UserRole) => {
    setError(null);
    setOkMsg(null);
    try {
      const res = await api.updateUserRole(id, nextRole);
      setUsers(res.users);
      setOkMsg('Perfil de acesso atualizado.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao atualizar perfil.');
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    setOkMsg(null);
    try {
      const res = await api.deleteUser(id);
      setUsers(res.users);
      setSummary((prev) => (prev ? { ...prev, users: res.users.length } : prev));
      setOkMsg('Usuário removido com sucesso.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir usuário.');
    }
  };

  const activeProjects = portfolio.projects.filter((p) => p.status !== 'Concluído' && p.status !== 'Pausado').length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">
          Administração &amp; Acessos
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Gerencie contas, permissões de Gestor e Somente Consulta e acompanhe os indicadores gerais de acesso.
        </p>
      </div>

      {isGestor ? (
        <>
          <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Contas cadastradas</span>
                <Users className="w-4 h-4 text-[#FF5A00]" />
              </div>
              <p className="text-2xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">
                {summary?.users ?? users.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Acesso controlado por perfil</p>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Sessões ativas</span>
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="text-2xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">
                {summary?.activeSessions ?? '—'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Expiração automática em 24h</p>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Projetos ativos</span>
                <FolderKanban className="w-4 h-4 text-[#1D549B] dark:text-[#7CB0F0]" />
              </div>
              <p className="text-2xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">{activeProjects}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {portfolio.projects.length} no portfólio total
              </p>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Integrantes</p>
              <p className="text-2xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">
                {portfolio.members.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {portfolio.groups.length} grupos · {portfolio.systems.length} sistemas
              </p>
            </div>
          </section>

          <section className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#FF5A00]" />
                Usuários e permissões
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Novos cadastros públicos iniciam em modo Somente Consulta até serem promovidos por um Gestor.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}
            {okMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-800 dark:text-emerald-200">
                {okMsg}
              </div>
            )}

            <form
              onSubmit={handleCreateUser}
              className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 pb-5 border-b border-[#EEF2F8] dark:border-[#1F3454]"
            >
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome"
                className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-mail"
                className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              />
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha (mín. 8)"
                className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm"
              >
                <option value="consulta">Somente Consulta</option>
                <option value="gestor">Gestor (Edição)</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FF5A00] hover:bg-[#E64D00] text-white text-sm font-semibold"
              >
                Adicionar
              </button>
            </form>

            {loading ? (
              <p className="text-sm text-slate-500">Carregando usuários...</p>
            ) : (
              <div className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454]">
                {users.map((u) => (
                  <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm text-[#0B1E3F] dark:text-white">
                        {u.name} {u.id === currentUser.id ? '(você)' : ''}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {u.email} · criado em {u.createdAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-xs font-medium"
                      >
                        <option value="gestor">Gestor</option>
                        <option value="consulta">Consulta</option>
                      </select>
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => handleDelete(u.id)}
                          aria-label={`Remover usuário ${u.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <section className="rounded-xl bg-[#EEF4FC] dark:bg-[#132A4F] border border-[#C9DCF3] dark:border-[#294978] p-5 text-sm text-[#0B1E3F] dark:text-slate-100">
          Você está conectado como <strong>{currentUser.name}</strong> ({currentUser.email}) com perfil{' '}
          <strong>Somente Consulta</strong>. Peça a um Gestor caso precise alterar permissões ou editar dados.
        </section>
      )}
    </div>
  );
}
