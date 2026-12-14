import React, { useState } from 'react';
import { apiClient, tokenStorage } from '../api/client';
import type { AuthUser, LoginResponse } from '../types/pos';

interface LoginModalProps {
  onLoginSuccess: (user: AuthUser) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError('Username နှင့် Password ဖြည့်သွင်းပါ။');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post<LoginResponse>('/auth/login', {
        username: username.trim(),
        password,
      });
      tokenStorage.set(res.data.access_token);
      setPassword('');
      onLoginSuccess(res.data.user);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } } };
      setError(axiosErr.response?.data?.detail || 'Login ဝင်ရောက်ရာတွင် အမှားအယွင်းရှိနေပါသည်။');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/60 to-teal-50/60 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient Calm Orbs */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-200/40 rounded-full blur-3xl pointer-events-none animate-float-slow" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-teal-200/40 rounded-full blur-3xl pointer-events-none animate-float-slow" />

      <div className="relative w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-3xl overflow-hidden shadow-[0_20px_60px_-15px_rgba(15,23,42,0.12)] border border-white bg-white/90 backdrop-blur-xl animate-modal-enter">
        {/* Left Brand Panel */}
        <div className="hidden md:flex md:col-span-5 flex-col justify-between bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 text-white p-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-teal-300 text-[11px] font-semibold tracking-wider uppercase border border-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
              Enterprise POS
            </div>
            <h2 className="text-2xl font-bold tracking-tight mt-6 leading-snug text-white">
              စနစ်ကျပြီး မြန်ဆန်အေးချမ်းသော အရောင်းကောင်တာ
            </h2>
            <p className="text-slate-400 text-xs mt-3 leading-relaxed">
              Barcode scan စနစ်၊ တိကျသော Stock ထိန်းချုပ်မှုနှင့် နေ့စဉ်/လစဉ် အရောင်းအစီရင်ခံစာများကို တစ်နေရာတည်းတွင် စီမံခန့်ခွဲပါ။
            </p>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-xs text-slate-300 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Demo Accounts
            </div>
            <div className="flex justify-between font-mono text-[11px] bg-white/5 px-2.5 py-1.5 rounded-lg">
              <span className="text-teal-300">Admin</span>
              <span>admin / Admin@123</span>
            </div>
            <div className="flex justify-between font-mono text-[11px] bg-white/5 px-2.5 py-1.5 rounded-lg">
              <span className="text-indigo-300">Cashier</span>
              <span>cashier / Cashier@123</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Welcome Back
            </span>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">အကောင့်ဝင်ရောက်ပါ</h1>
            <p className="text-xs text-slate-500 mt-1">
              Cashier သို့မဟုတ် Admin အကောင့်ဖြင့် ဆက်လက်လုပ်ဆောင်ပါ
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 text-xs font-medium animate-tab-enter">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin သို့မဟုတ် cashier"
                autoFocus
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all duration-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all duration-200"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-700 hover:to-indigo-600 active:scale-[0.98] disabled:from-slate-300 disabled:to-slate-300 text-white font-semibold py-3.5 text-sm shadow-md shadow-indigo-600/20 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed mt-2"
            >
              {loading ? 'စစ်ဆေးနေပါသည်...' : 'Login ဝင်မည်'}
            </button>
          </form>

          <div className="md:hidden mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-500 flex justify-between font-mono">
            <span>admin / Admin@123</span>
            <span>cashier / Cashier@123</span>
          </div>
        </div>
      </div>
    </div>
  );
};