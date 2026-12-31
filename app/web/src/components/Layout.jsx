import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PhoneCall,
  Radio,
  Calendar,
  Users,
  BookOpen,
  Sliders,
  CreditCard,
  ShieldCheck,
  LogOut,
  Phone,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { apiUrl } from '../api.js';
import { Logo } from './ui.jsx';

const NAV = [
  { to: '/app', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/app/reception', icon: Phone, label: 'Reception desk' },
  { to: '/app/calls', icon: PhoneCall, label: 'Calls' },
  { to: '/app/test', icon: Radio, label: 'Voice Studio', highlight: true, badge: 'PORTAL' },
  { to: '/app/appointments', icon: Calendar, label: 'Appointments' },
  { to: '/app/contacts', icon: Users, label: 'Contacts' },
  { to: '/app/knowledge', icon: BookOpen, label: 'Knowledge' },
  { to: '/app/settings', icon: Sliders, label: 'Agent Settings' },
  { to: '/app/billing', icon: CreditCard, label: 'Billing' },
];

export default function Layout({ children }) {
  const { user, tenant, logout } = useAuth();
  const nav = useNavigate();
  const [telephonyHealth, setTelephonyHealth] = useState(null);

  useEffect(() => {
    let active = true;
    const poll = () => {
      fetch(apiUrl('/api/health/telephony'))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d) setTelephonyHealth(d);
        })
        .catch(() => {});
    };
    poll();
    const id = setInterval(poll, 60_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand mb-4">
          {tenant?.brand?<strong className='text-lg break-words'>{tenant.brand}</strong>:<Logo />}
        </div>

        <nav className="space-y-1">
          {user?.role === 'admin' && (
            <NavLink
              to="/app/admin"
              className={({ isActive }) =>
                `nav-link flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold mb-2 transition-all ${
                  isActive
                    ? 'active bg-violet-500/20 text-violet-300 border border-violet-500/40 shadow-sm shadow-violet-500/20'
                    : 'text-violet-300 bg-violet-950/40 hover:bg-violet-900/50 border border-violet-500/20 hover:text-white'
                }`
              }
            >
              <ShieldCheck className="w-4 h-4 text-violet-400" />
              <span>Platform Admin</span>
              <span className="ml-auto px-1.5 py-0.2 rounded text-[8px] font-mono font-bold bg-violet-500/30 text-violet-200 border border-violet-500/40">
                CONSOLE
              </span>
            </NavLink>
          )}

          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `nav-link flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'active bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm'
                      : n.highlight
                      ? 'text-emerald-300/90 hover:bg-emerald-500/5 hover:text-emerald-200'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`
                }
              >
                <Icon className={`w-4 h-4 ${n.highlight ? 'text-emerald-400' : ''}`} />
                <span>{n.label}</span>
                {n.badge && (
                  <span className="px-1.5 py-0.2 rounded text-[8px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    {n.badge}
                  </span>
                )}
                {n.highlight && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </NavLink>
            );
          })}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: 20 }}>
          {tenant && (
            <div className="p-3 mb-3 rounded-xl bg-black/40 border border-white/10 backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                  <span className={`w-1.5 h-1.5 rounded-full ${tenant.is_live ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
                  {tenant.is_live ? 'LIVE' : 'PAUSED'}
                </span>
                {user?.role === 'admin' && (
                  <span className="text-[9px] font-mono text-violet-400 uppercase font-semibold">
                    Viewing
                  </span>
                )}
              </div>
              <div className="font-semibold text-xs text-white mt-2 truncate">{tenant.name}</div>
              <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1 mt-0.5">
                <Phone className="w-3 h-3 text-slate-500" />
                <span>{tenant.phone_number || 'No number yet'}</span>
              </div>
            </div>
          )}

          <div className="text-[11px] text-slate-500 px-2 pb-2 truncate">
            {user?.role === 'admin' ? `👑 ${user?.email}` : user?.email}
          </div>
          <button
            className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
            onClick={() => {
              logout();
              nav('/');
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main">
        {telephonyHealth?.degraded && (
          <div className="mb-5 p-3.5 rounded-2xl bg-amber-950/60 border border-amber-500/40 backdrop-blur-md flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2.5 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong className="text-amber-300">Upstream Telecom Carrier Degradation</strong> — Calls redirecting / instant missed-call WhatsApp alerts active.
                {telephonyHealth.reason ? ` (${telephonyHealth.reason})` : ''}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded font-mono text-[10px] uppercase font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
              Carrier Alert
            </span>
          </div>
        )}
        {user?.role === 'admin' && tenant && window.location.pathname !== '/app/admin' && (
          <div className="mb-6 p-3 rounded-2xl bg-gradient-to-r from-violet-950/70 via-purple-950/50 to-indigo-950/70 border border-violet-500/30 backdrop-blur-md flex items-center justify-between gap-4 shadow-lg shadow-violet-950/40">
            <div className="flex items-center gap-2.5">
              <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-violet-500/30 text-violet-300 border border-violet-500/40 tracking-wider">
                👑 ADMIN INSPECTING
              </span>
              <span className="text-xs text-slate-300">
                You are currently viewing business <strong className="text-white">{tenant.name}</strong> ({tenant.slug})
              </span>
            </div>
            <button
              onClick={() => nav('/app/admin')}
              className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs shadow-sm transition-all"
            >
              Return to Admin Console →
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
