import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, User, ArrowRight, Sparkles, PhoneCall, ShieldCheck } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { useToast, Logo } from '../components/ui.jsx';

const SHOW_DEV_LOGINS = import.meta.env.DEV && import.meta.env.VITE_HIDE_DEMO_LOGINS !== 'true';

export default function Auth({ mode }) {
  const isLogin = mode === 'login';
  const { login, signup } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await signup(form.email, form.password, form.name);
      nav('/app');
    } catch (err) {
      toast(err.message || 'Something went wrong', 'err');
    } finally {
      setBusy(false);
    }
  };

  const demo = async () => {
    if (!import.meta.env.DEV) return;
    setBusy(true);
    try {
      await login('demo@apollodental.in', 'demo1234');
      nav('/app');
    } catch (err) {
      toast('Demo login failed: ' + err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const loginAdmin = async () => {
    if (!import.meta.env.DEV) return;
    setBusy(true);
    try {
      await login('admin@voiceagent.in', 'admin1234');
      nav('/app/admin');
    } catch (err) {
      toast('Admin login failed: ' + err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfbfa] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Ambient background glows */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#e2e8f030_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f030_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-100/60 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-cyan-100/50 rounded-full blur-[80px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md relative z-10"
      >
        {/* Brand header */}
        <div className="flex justify-center mb-6">
          <Link to="/">
            <Logo size={32} />
          </Link>
        </div>

        {/* Auth Card */}
        <div className="p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-xl space-y-6">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-slate-950 tracking-tight font-heading">
              {isLogin ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="text-xs text-slate-600">
              {isLogin
                ? 'Sign in to access your AI receptionist dashboard'
                : 'Get your AI receptionist live in under 5 minutes'}
            </p>
          </div>

          {/* Quick Demo Login Pill Buttons — local dev only (stripped in production bundle) */}
          {isLogin && SHOW_DEV_LOGINS && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={demo}
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 border-2 border-emerald-300 hover:border-emerald-500 text-emerald-800 hover:text-emerald-950 flex items-center justify-center gap-2 text-xs font-bold transition-all shadow-sm group"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 group-hover:rotate-12 transition-transform" />
                <span>⚡ One-Click Demo Login (Apollo Dental)</span>
              </button>

              <button
                type="button"
                onClick={loginAdmin}
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-50 via-purple-50 to-indigo-50 border-2 border-violet-300 hover:border-violet-500 text-violet-800 hover:text-violet-950 flex items-center justify-center gap-2 text-xs font-bold transition-all shadow-sm group"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-violet-600 group-hover:scale-110 transition-transform" />
                <span>👑 One-Click Platform Admin (Voice Agent Console)</span>
              </button>
            </div>
          )}

          {isLogin && SHOW_DEV_LOGINS && (
            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-[10px] font-mono text-slate-400 uppercase tracking-widest absolute">
                Or with credentials
              </span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={submit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Your Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={form.name}
                    onChange={set('name')}
                    placeholder="Dr. Meera Nair"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Work Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="doctor@apollodental.in"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full mt-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
            >
              <span>{isLogin ? 'Sign In to Dashboard' : 'Create Account'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Footer toggle */}
          <div className="text-center pt-2">
            <span className="text-xs text-slate-600">
              {isLogin ? "Don't have an account yet?" : 'Already registered?'}
            </span>{' '}
            <Link
              to={isLogin ? '/signup' : '/login'}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 transition-colors"
            >
              {isLogin ? 'Create one for free' : 'Sign in here'}
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
