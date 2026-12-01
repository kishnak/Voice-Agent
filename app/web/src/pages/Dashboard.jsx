import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  Activity,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast, Spinner, BarChart, Donut } from '../components/ui.jsx';

export default function Dashboard() {
  const { tenant, setTenant, refresh } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/dashboard').then(setData).catch((e) => toast(e.message, 'err'));
  }, []);

  const toggleLive = async () => {
    setBusy(true);
    try {
      const { tenant: t } = await api.post('/tenants/me/live', { live: !tenant.is_live });
      setTenant(t);
      await refresh();
      toast(t.is_live ? 'Agent is live' : 'Agent paused', 'ok');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <Spinner label="Loading dashboard…" />;
  const { stats, charts, recentEvents, plan } = data;
  const sentiment = [
    { label: 'Positive', value: charts.sentiment.positive, color: 'var(--green)' },
    { label: 'Neutral', value: charts.sentiment.neutral, color: 'var(--txt-mute)' },
    { label: 'Negative', value: charts.sentiment.negative, color: 'var(--red)' },
  ];

  return (
    <div className="space-y-6 fade pb-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-semibold">
            Overview
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            {tenant.name}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-medium bg-black/40 border border-white/10">
            <span className={`w-2 h-2 rounded-full ${tenant.is_live ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
            <span className={tenant.is_live ? 'text-emerald-300' : 'text-slate-400'}>
              {tenant.is_live ? 'AGENT LIVE' : 'AGENT PAUSED'}
            </span>
          </span>
          <button
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all shadow-sm ${
              tenant.is_live
                ? 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30'
                : 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-emerald-500/20'
            }`}
            onClick={toggleLive}
            disabled={busy}
          >
            {tenant.is_live ? 'Pause Agent' : 'Go Live'}
          </button>
        </div>
      </div>

      {/* Modern Bento Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {/* Card 1 */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Total Calls</span>
            <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono text-white tracking-tight">
            {stats.totalCalls}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Handled by AI</div>
        </div>

        {/* Card 2 */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Resolution</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono text-white tracking-tight">
            {stats.resolutionRate}%
          </div>
          <div className="mt-1 text-[11px] text-emerald-400/90 font-mono">Completed without drop</div>
        </div>

        {/* Card 3 */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Escalated</span>
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono text-white tracking-tight">
            {stats.escalated}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Transferred to staff</div>
        </div>

        {/* Card 4 */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Avg Duration</span>
            <Clock className="w-3.5 h-3.5 text-violet-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono text-white tracking-tight">
            {Math.round(stats.avgDurationSec)}s
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Per conversation</div>
        </div>

        {/* Card 5 */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-white/20 transition-all col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Upcoming Appts</span>
            <Calendar className="w-3.5 h-3.5 text-pink-400" />
          </div>
          <div className="mt-3 text-2xl font-bold font-mono text-white tracking-tight">
            {stats.upcomingAppointments}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Booked via Cal.com</div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Calls Bar Chart */}
        <div className="md:col-span-2 p-5 rounded-2xl bg-black/40 border border-white/10">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Call Volume · Last 7 Days
            </span>
          </div>
          <BarChart data={charts.callsPerDay} />
        </div>

        {/* Sentiment Donut */}
        <div className="p-5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
          <div className="text-sm font-semibold text-white mb-2">Caller Sentiment</div>
          <div className="flex justify-center py-2">
            <Donut segments={sentiment} />
          </div>
          <div className="space-y-1.5 pt-2 border-t border-white/5">
            {sentiment.map((s) => (
              <div key={s.label} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="font-mono text-slate-400">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Usage & Activity Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Usage Card */}
        <div className="p-5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-white">Billing Cycle Usage</span>
              <Link
                to="/app/billing"
                className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
              >
                Manage <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-300 font-mono">
                {stats.minutesUsed} / {plan.unlimited ? '∞' : stats.minutesLimit} minutes
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/5 border border-white/10 text-slate-300">
                {plan.name}
              </span>
            </div>
            <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all"
                style={{ width: `${Math.min(100, stats.minutesPct)}%` }}
              />
            </div>
          </div>
          {stats.overageMin > 0 && (
            <div className="mt-4 text-xs font-mono px-3 py-1.5 rounded-lg bg-amber-950/60 border border-amber-500/30 text-amber-300">
              OVERAGE: {stats.overageMin} min · ₹{stats.overageInr}
            </div>
          )}
        </div>

        {/* Activity Card */}
        <div className="p-5 rounded-2xl bg-black/40 border border-white/10">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              Live Activity Stream
            </span>
          </div>
          {recentEvents.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">No recent activity logged.</div>
          ) : (
            <div className="space-y-2.5">
              {recentEvents.slice(0, 5).map((e) => (
                <div key={e.id} className="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-0">
                  <span className="text-slate-300 truncate max-w-[70%]">{e.message}</span>
                  <span className="font-mono text-slate-500 text-[11px]">
                    {new Date(e.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
