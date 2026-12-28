import { useEffect, useState, type FormEvent } from 'react';
import { Database, RefreshCw, ShieldCheck, Table2, Trash2, UserPlus } from 'lucide-react';
import { api, ApiError } from '../api';
import type { AuthUser, PortfolioSnapshot, UserRole } from '../types';

interface AuthAdminViewProps {
  currentUser: AuthUser;
  portfolio: PortfolioSnapshot;
}

const EXPLORABLE_TABLES = [
  'allocations',
  'projects',
  'members',
  'tasks',
  'systems',
  'groups',
  'weekly_events',
  'users',
  'sessions',
  'vw_member_capacity',
  'vw_project_capacity',
];

export function AuthAdminView({ currentUser, portfolio }: AuthAdminViewProps) {
  const isGestor = currentUser.role === 'gestor';
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(isGestor);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('consulta');

  const [selectedTable, setSelectedTable] = useState('allocations');
  const [tableData, setTableData] = useState<{
    label: string;
    total: number;
    columns: string[];
    rows: Array<Record<string, unknown>>;
  } | null>(null);
  const [tableLoading, setTableLoading] = useState(false);
  const [tableError, setTableError] = useState<string | null>(null);

  useEffect(() => {
    if (!isGestor) return;
    let active = true;
    api
      .listUsers()
      .then((res) => {
        if (active) setUsers(res.users);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Erro ao listar usuários.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isGestor]);

  const loadTable = async (tableName: string) => {
    setTableLoading(true);
    setTableError(null);
    try {
      const res = await api.getTableRows(tableName, 100);
      setTableData({ label: res.label, total: res.total, columns: res.columns, rows: res.rows });
    } catch (err) {
      setTableError(err instanceof ApiError ? err.message : 'Erro ao consultar tabela.');
    } finally {
      setTableLoading(false);
    }
  };

  useEffect(() => {
    if (!isGestor) return;
    void loadTable(selectedTable);
  }, [isGestor, selectedTable]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    try {
      const res = await api.createUser({ name, email, password, role });
      setUsers(res.users);
      setName('');
      setEmail('');
      setPassword('');
      setRole('consulta');
      setOkMsg('Usuário cadastrado com sucesso no SQLite.');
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
      setOkMsg('Usuário removido do SQLite.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao excluir usuário.');
    }
  };

  const { dbStats } = portfolio;
  const triggers = dbStats.schemaObjects.filter((o) => o.type === 'trigger');
  const views = dbStats.schemaObjects.filter((o) => o.type === 'view');

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1E3F] dark:text-white">
          Banco SQLite &amp; Autenticação
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Gerencie contas autenticadas, permissões de Gestor/Consulta e consulte a estrutura ativa do banco SQLite.
        </p>
      </div>

      {/* SQLite Status Cards */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Engine</span>
            <Database className="w-4 h-4 text-[#FF5A00]" />
          </div>
          <p className="text-base font-bold text-[#0B1E3F] dark:text-white">{dbStats.engine}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Modo {dbStats.journalMode} · FK ativas</p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Arquivo do banco</p>
          <p className="text-sm font-mono font-semibold text-[#0B1E3F] dark:text-white truncate">{dbStats.file}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {dbStats.counts.projects} projetos · {dbStats.counts.members} integrantes
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Usuários &amp; sessões</p>
          <p className="text-2xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">{dbStats.counts.users}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {dbStats.counts.activeSessions} sessão(ões) ativa(s)
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Regras no banco</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-[#0B1E3F] dark:text-white tabular-nums">
            {triggers.length} / {views.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Triggers 100% / Views SQL</p>
        </div>
      </section>

      {/* Schema details */}
      <section className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 grid md:grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-bold text-[#0B1E3F] dark:text-white mb-2">Triggers de integridade (teto de 100%)</h2>
          <ul className="space-y-1.5 text-xs font-mono text-slate-600 dark:text-slate-300">
            {triggers.map((tr) => (
              <li key={tr.name}>{tr.name}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-bold text-[#0B1E3F] dark:text-white mb-2">Views analíticas &amp; rotas protegidas</h2>
          <ul className="space-y-1.5 text-xs font-mono text-slate-600 dark:text-slate-300">
            {views.map((v) => (
              <li key={v.name}>{v.name}</li>
            ))}
            <li className="text-slate-500 font-sans pt-1">
              Rotas de API protegidas por Authorization: Bearer (hash SHA-256 salvo na tabela sessions).
            </li>
          </ul>
        </div>
      </section>

      {/* Users CRUD (Gestor Only) */}
      {isGestor ? (
        <section className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] p-5 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#FF5A00]" />
              Usuários cadastrados no SQLite
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Senhas armazenadas com hash scrypt + salt exclusivo por usuário.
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

          <form onSubmit={handleCreateUser} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 pb-5 border-b border-[#EEF2F8] dark:border-[#1F3454]">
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
      ) : (
        <section className="rounded-xl bg-[#EEF4FC] dark:bg-[#132A4F] border border-[#C9DCF3] dark:border-[#294978] p-5 text-sm text-[#0B1E3F] dark:text-slate-100">
          Você está conectado como <strong>{currentUser.name}</strong> ({currentUser.email}) com perfil{' '}
          <strong>Somente Consulta</strong>. Peça a um Gestor caso precise alterar permissões ou editar dados.
        </section>
      )}
      {/* SQLite Table Explorer (Gestor Only) */}
      {isGestor && (
        <section className="rounded-xl bg-white dark:bg-[#0D1B32] border border-[#E2E8F2] dark:border-[#1F3454] overflow-hidden">
          <div className="p-5 border-b border-[#EEF2F8] dark:border-[#1F3454] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0B1E3F] dark:text-white flex items-center gap-2">
                <Table2 className="w-4 h-4 text-[#FF5A00]" />
                Explorador de Tabelas SQLite
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visualização direta em modo somente leitura. Campos sensíveis (hashes de senha e sessão) ficam ocultos.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                aria-label="Selecionar tabela SQLite"
                className="px-3 py-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] bg-white dark:bg-[#10203A] text-sm font-mono"
              >
                {EXPLORABLE_TABLES.map((tbl) => (
                  <option key={tbl} value={tbl}>
                    {tbl}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void loadTable(selectedTable)}
                aria-label="Atualizar tabela"
                className="p-2 rounded-lg border border-[#DCE5F2] dark:border-[#274066] text-slate-600 dark:text-slate-200 hover:bg-[#F4F7FC] dark:hover:bg-[#193156]"
              >
                <RefreshCw className={`w-4 h-4 ${tableLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {tableError && (
            <div className="m-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-200">
              {tableError}
            </div>
          )}

          {tableLoading && !tableData ? (
            <p className="p-6 text-sm text-slate-500">Consultando registros no SQLite...</p>
          ) : tableData && tableData.rows.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">Nenhum registro encontrado nesta tabela.</p>
          ) : tableData ? (
            <>
              <div className="px-5 py-2 bg-[#F8FAFC] dark:bg-[#132544] border-b border-[#EEF2F8] dark:border-[#1F3454] text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {tableData.label} · exibindo {tableData.rows.length} de {tableData.total} registro(s)
              </div>
              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#F8FAFC] dark:bg-[#132544] border-b border-[#E2E8F2] dark:border-[#1F3454]">
                    <tr className="text-left font-semibold text-slate-600 dark:text-slate-300">
                      {tableData.columns.map((col) => (
                        <th key={col} className="py-2.5 px-3 font-mono whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F8] dark:divide-[#1F3454]">
                    {tableData.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#FAFBFD] dark:hover:bg-[#132544]/50">
                        {tableData.columns.map((col) => (
                          <td
                            key={col}
                            className="py-2 px-3 font-mono text-[#0B1E3F] dark:text-slate-200 whitespace-nowrap max-w-[260px] truncate tabular-nums"
                            title={String(row[col] ?? '')}
                          >
                            {row[col] === null || row[col] === undefined || row[col] === '' ? '—' : String(row[col])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </section>
      )}
    </div>
  );
}
