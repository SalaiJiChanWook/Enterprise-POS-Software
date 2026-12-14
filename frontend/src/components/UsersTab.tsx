import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';
import type {
  AuditLogEntry,
  AuthUser,
  PurgeOrdersResponse,
  UserCreatePayload,
  UserRole,
} from '../types/pos';

interface UsersTabProps {
  currentUser: AuthUser;
}

export const UsersTab: React.FC<UsersTabProps> = ({ currentUser }) => {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('cashier');
  const [creating, setCreating] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const defaultCutoff = new Date(Date.now() - 30 * 86400 * 1000).toISOString().slice(0, 10);
  const [purgeBeforeDate, setPurgeBeforeDate] = useState<string>(defaultCutoff);
  const [purgeConfirm, setPurgeConfirm] = useState<string>('');
  const [purging, setPurging] = useState<boolean>(false);
  const [backingUp, setBackingUp] = useState<boolean>(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const fetchUsersAndLogs = useCallback(async () => {
    setLoadingList(true);
    try {
      const [usersRes, logsRes] = await Promise.all([
        apiClient.get<AuthUser[]>('/auth/users'),
        apiClient.get<AuditLogEntry[]>('/auth/audit-logs', { params: { limit: 50 } }),
      ]);
      setUsers(usersRes.data);
      setLogs(logsRes.data);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'Admin data ရယူရာတွင် အမှားအယွင်းရှိနေပါသည်။',
      });
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    fetchUsersAndLogs();
  }, [fetchUsersAndLogs]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setFeedback({ type: 'error', msg: 'Username သည် အနည်းဆုံး စာလုံး ၃ လုံး ရှိရပါမည်။' });
      return;
    }
    if (password.length < 6) {
      setFeedback({ type: 'error', msg: 'Password သည် အနည်းဆုံး စာလုံး ၆ လုံး ရှိရပါမည်။' });
      return;
    }

    setCreating(true);
    try {
      const payload: UserCreatePayload = { username: cleanUser, password, role };
      await apiClient.post<AuthUser>('/auth/users', payload);
      setFeedback({
        type: 'success',
        msg: `'${cleanUser}' (${role.toUpperCase()}) အကောင့်အသစ် ဖန်တီးပြီးပါပြီ။`,
      });
      setUsername('');
      setPassword('');
      setRole('cashier');
      await fetchUsersAndLogs();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'User အကောင့် ဖန်တီးရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (target: AuthUser) => {
    setFeedback(null);
    setUpdatingId(target.id);
    try {
      const nextActive = !target.is_active;
      await apiClient.patch<AuthUser>(`/auth/users/${target.id}/status`, {
        is_active: nextActive,
      });
      setFeedback({
        type: 'success',
        msg: `'${target.username}' အကောင့်ကို ${nextActive ? 'Active' : 'Inactive'} ပြောင်းလဲပြီးပါပြီ။`,
      });
      await fetchUsersAndLogs();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'Status ပြောင်းလဲရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteUser = async (target: AuthUser) => {
    setFeedback(null);
    setDeletingId(target.id);
    try {
      await apiClient.delete(`/auth/users/${target.id}`);
      setFeedback({
        type: 'success',
        msg: `'${target.username}' အကောင့်ကို ဖျက်သိမ်းပြီးပါပြီ။`,
      });
      await fetchUsersAndLogs();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'User ဖျက်သိမ်းရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadBackup = async () => {
    setFeedback(null);
    setBackingUp(true);
    try {
      const res = await apiClient.get<Blob>('/orders/backup.json', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setFeedback({ type: 'success', msg: 'System Backup JSON ဖိုင်ကို ဒေါင်းလုဒ်ဆွဲပြီးပါပြီ။' });
      await fetchUsersAndLogs();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'Backup ထုတ်ယူရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setBackingUp(false);
    }
  };

  const handlePurgeOrders = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setPurging(true);
    try {
      const res = await apiClient.post<PurgeOrdersResponse>('/orders/purge', {
        before_date: purgeBeforeDate,
        confirm_phrase: purgeConfirm.trim(),
      });
      setFeedback({ type: 'success', msg: res.data.message });
      setPurgeConfirm('');
      await fetchUsersAndLogs();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setFeedback({
        type: 'error',
        msg: axiosErr.response?.data?.detail || 'စာရင်းရှင်းလင်းရာတွင် အမှားအယွင်းရှိပါသည်။',
      });
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6 animate-tab-enter">
      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-medium flex items-center justify-between border animate-tab-enter ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-bold px-2 hover:opacity-70 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 sm:p-6">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Team Access
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 mb-4">
              User အကောင့်အသစ် ဖန်တီးရန်
            </h2>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ဥပမာ - cashier02"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Password (အနည်းဆုံး ၆ လုံး)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Role ရွေးချယ်ရန်
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 outline-none"
                >
                  <option value="cashier">Cashier (အရောင်းကောင်တာသာ သုံးခွင့်ရှိသည်)</option>
                  <option value="admin">Admin (အပြည့်အဝ စီမံခန့်ခွဲခွင့်ရှိသည်)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="btn-shimmer w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white font-semibold py-3 text-sm shadow-sm cursor-pointer"
              >
                {creating ? 'ဖန်တီးနေသည်...' : 'User အကောင့် ဖန်တီးမည်'}
              </button>
            </form>
          </div>

          {/* Backup & Old Records Purge Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 sm:p-6 space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Data Governance
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                Backup & စာရင်းဟောင်း ရှင်းလင်းရန်
              </h2>
            </div>

            <button
              type="button"
              onClick={handleDownloadBackup}
              disabled={backingUp}
              className="btn-shimmer w-full rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold py-2.5 px-4 transition cursor-pointer"
            >
              {backingUp ? 'Backup ထုတ်နေသည်...' : 'Backup ဆွဲမည် (.json)'}
            </button>

            <form
              onSubmit={handlePurgeOrders}
              className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3"
            >
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                ဤရက်မတိုင်မီ Order စာရင်းများ ဖျက်ရန်
              </label>
              <input
                type="date"
                value={purgeBeforeDate}
                onChange={(e) => setPurgeBeforeDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={purgeConfirm}
                onChange={(e) => setPurgeConfirm(e.target.value)}
                placeholder="အတည်ပြုရန် PURGE ဟု ရိုက်ထည့်ပါ"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={purging}
                className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white text-xs font-semibold py-2.5 transition cursor-pointer"
              >
                {purging ? 'ဖျက်နေသည်...' : 'စာရင်းဟောင်းများ ဖျက်မည်'}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          {/* Users Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h2 className="font-bold text-slate-900 dark:text-white">
                စနစ်အတွင်းရှိ User အကောင့်များ
              </h2>
              <button
                type="button"
                onClick={fetchUsersAndLogs}
                disabled={loadingList}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {loadingList ? 'Refresh လုပ်နေသည်...' : 'စာရင်း Refresh'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50/90 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">ID</th>
                    <th className="py-3.5 px-4">Username</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">လုပ်ဆောင်ချက်</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-400">#{u.id}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-100">
                          {u.username}{' '}
                          {isSelf && (
                            <span className="ml-1.5 text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-medium">
                              You
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              u.role === 'admin'
                                ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-600/20'
                                : 'bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 ring-1 ring-sky-600/20'
                            }`}
                          >
                            {u.role.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              u.is_active
                                ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-600/20'
                                : 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 ring-1 ring-rose-600/20'
                            }`}
                          >
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={updatingId === u.id || isSelf}
                            onClick={() => handleToggleStatus(u)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition-all ${
                              isSelf
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                : u.is_active
                                ? 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-700 dark:text-amber-300 cursor-pointer'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 cursor-pointer'
                            }`}
                          >
                            {updatingId === u.id
                              ? '...'
                              : u.is_active
                              ? 'Inactive'
                              : 'Active'}
                          </button>

                          <button
                            type="button"
                            disabled={deletingId === u.id || isSelf}
                            onClick={() => handleDeleteUser(u)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition-all ${
                              isSelf
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                : 'bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 hover:text-white text-rose-700 dark:text-rose-300 cursor-pointer'
                            }`}
                          >
                            {deletingId === u.id ? 'ဖျက်နေသည်...' : 'ဖျက်မည်'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Security Audit Logs Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <div>
                <h2 className="font-bold text-slate-900 dark:text-white">
                  Security Audit Logs (လုပ်ဆောင်ချက် မှတ်တမ်းများ)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Login၊ User ပြောင်းလဲမှု၊ Backup နှင့် စာရင်းရှင်းလင်းမှု မှတ်တမ်းများ
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400">{logs.length} logs</span>
            </div>

            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {log.actor_username} ({log.actor_role})
                      </td>
                      <td className="py-2.5 px-4 text-indigo-600 dark:text-indigo-400 font-semibold whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        {log.details || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};