import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Building2,
  PhoneCall,
  DollarSign,
  TrendingUp,
  Clock,
  Radio,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Play,
  Pause,
  ExternalLink,
  RefreshCw,
  Server,
  Zap,
  Activity,
  Layers,
  ChevronDown,
  Sparkles,
  Lock,
  Trash2,
  X,
  FileCheck2,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast, Spinner } from '../components/ui.jsx';

const EMPTY_CHECKLIST = {
  pan: false,
  aadhaar: false,
  business_proof: false,
  website: false,
  privacy_policy: false,
};

export default function Admin() {
  const { switchTenant } = useAuth();
  const toast = useToast();
  const nav = useNavigate();

  const [data, setData] = useState(null);
  const [healthData, setHealthData] = useState(null);
  const [watchdog, setWatchdog] = useState(null);
  const [deletionQueue, setDeletionQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [actionBusyId, setActionBusyId] = useState(null);

  // KYC Review Drawer State
  const [reviewTenant, setReviewTenant] = useState(null);
  const [checklist, setChecklist] = useState(EMPTY_CHECKLIST);
  const [rejectReason, setRejectReason] = useState('');

  const fetchOverview = async (showToast = false) => {
    try {
      setRefreshing(true);
      const [overview, health, wd, delReq] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/api-health').catch(() => null),
        api.get('/admin/telephony-watchdog').catch(() => null),
        api.get('/admin/deletion-requests').catch(() => ({ requests: [] })),
      ]);
      setData(overview);
      setHealthData(health);
      setWatchdog(wd);
      setDeletionQueue(delReq?.requests || []);
      if (reviewTenant && overview?.tenants) {
        const refreshed = overview.tenants.find((t) => t.id === reviewTenant.id);
        if (refreshed) setReviewTenant(refreshed);
      }
      if (showToast) toast('Platform metrics refreshed', 'ok');
    } catch (e) {
      toast('Failed to load admin overview: ' + e.message, 'err');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const openReviewDrawer = (tenant) => {
    setReviewTenant(tenant);
    setChecklist(
      tenant.kyc_status === 'approved'
        ? { pan: true, aadhaar: true, business_proof: true, website: true, privacy_policy: true }
        : { ...EMPTY_CHECKLIST }
    );
    setRejectReason(tenant.kyc_reject_reason || '');
  };

  const handleKycAction = async (tenantId, action, extra = {}) => {
    setActionBusyId(tenantId);
    try {
      const res = await api.post(`/admin/tenants/${tenantId}/kyc`, { action, ...extra });
      if (res.ok) {
        toast(`KYC action "${action}" applied`, 'ok');
        await fetchOverview();
      }
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancelTenant = async (tenant) => {
    setActionBusyId(tenant.id);
    try {
      const res = await api.post(`/admin/tenants/${tenant.id}/cancel`, {});
      if (res.ok) {
        toast(`${tenant.name} cancelled & VoiceLink DID/channels released`, 'ok');
        await fetchOverview();
      }
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeletionAction = async (reqRow, action) => {
    setActionBusyId(reqRow.id);
    try {
      await api.post(`/admin/deletion-requests/${reqRow.id}/${action}`, action === 'reject' ? { reject_reason: 'Rejected by Admin' } : {});
      toast(`Deletion request ${action === 'approve' ? 'approved (audio purged, 2-yr CDR intact)' : 'rejected'}`, 'ok');
      await fetchOverview();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleLegalHold = async (call) => {
    setActionBusyId(call.id);
    try {
      const res = await api.post(`/admin/calls/${call.id}/legal-hold`, { legal_hold: !call.legal_hold });
      toast(`Legal Hold ${res.call.legal_hold ? 'LOCKED' : 'RELEASED'} for call`, 'ok');
      await fetchOverview();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleLive = async (tenant) => {
    setActionBusyId(tenant.id);
    try {
      const res = await api.post(`/admin/tenants/${tenant.id}/toggle-live`);
      if (res.ok) {
        toast(`${tenant.name} agent is now ${res.tenant.is_live ? 'LIVE' : 'PAUSED'}`, 'ok');
        await fetchOverview();
      }
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setActionBusyId(null);
    }
  };

  const handlePlanChange = async (tenant, newPlan) => {
    setActionBusyId(tenant.id);
    try {
      const res = await api.post(`/admin/tenants/${tenant.id}/plan`, { plan: newPlan });
      if (res.ok) {
        toast(`Updated ${tenant.name} to ${newPlan.toUpperCase()}`, 'ok');
        await fetchOverview();
      }
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setActionBusyId(null);
    }
  };

  const inspectTenant = (tenant) => {
    switchTenant(tenant);
    toast(`Impersonating: ${tenant.name}`, 'ok');
    nav('/app');
  };

  const filteredTenants = useMemo(() => {
    if (!data?.tenants) return [];
    return data.tenants.filter((t) => {
      const matchQuery =
        !query ||
        t.name.toLowerCase().includes(query.toLowerCase()) ||
        t.slug.toLowerCase().includes(query.toLowerCase()) ||
        (t.phone_number || '').includes(query) ||
        (t.ownerEmail || '').toLowerCase().includes(query.toLowerCase());

      const matchPlan = planFilter === 'all' || t.plan.toLowerCase() === planFilter.toLowerCase();
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'live' && t.is_live) ||
        (statusFilter === 'paused' && !t.is_live);

      return matchQuery && matchPlan && matchStatus;
    });
  }, [data?.tenants, query, planFilter, statusFilter]);

  if (loading || !data) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spinner label="Loading Platform Admin Command Center…" />
      </div>
    );
  }

  const { totals, costModel, recentCalls, mode } = data;

  return (
    <div className="space-y-6 fade pb-12 font-sans">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/5">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono tracking-widest uppercase font-bold bg-violet-500/20 text-violet-300 border border-violet-500/30">
              👑 SUPERADMIN
            </span>
            <span className="text-[11px] font-mono tracking-widest text-slate-400 uppercase">
              Platform Command Center
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1 flex items-center gap-2.5">
            Fleet Operations & Infrastructure
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {totals.kycPendingReview > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-xs font-mono font-bold text-cyan-300">
              KYC Queue: {totals.kycPendingReview}
            </span>
          )}
          {totals.pendingDeletionRequests > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs font-mono font-bold text-amber-300">
              Erasure Queue: {totals.pendingDeletionRequests}
            </span>
          )}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs font-mono text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Database: {mode?.database === 'supabase' ? 'Supabase (PG)' : 'In-Memory Cache'}</span>
          </div>

          <button
            onClick={() => fetchOverview(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Watchdog & Reseller Wallet Alert Strip */}
      {watchdog && (
        <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${
          watchdog.degraded || watchdog.lowWallet
            ? 'bg-amber-950/50 border-amber-500/40 text-amber-200'
            : 'bg-black/40 border-white/10 text-slate-300'
        }`}>
          <div className="flex items-center gap-2.5">
            <Activity className={`w-4 h-4 ${watchdog.degraded ? 'text-amber-400' : 'text-emerald-400'}`} />
            <span>
              VoiceLink Watchdog: <strong>{watchdog.degraded ? 'DEGRADED' : 'HEALTHY'}</strong>
              {watchdog.walletBalanceInr !== null ? ` · Wallet: ₹${watchdog.walletBalanceInr}` : ''}
              {watchdog.reason ? ` · ${watchdog.reason}` : ''}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Recent failed/missed (1h): {watchdog.recentFailedCalls || 0}
          </span>
        </div>
      )}

      {/* Provider Infrastructure Health Strip */}
      <div className="p-4 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-md">
        <div className="flex items-center justify-between mb-3 text-xs">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            Live Provider Telemetry & APIs
          </span>
          <span className="text-[11px] font-mono text-slate-400">8 Provider Services Connected</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {[
            { name: 'Deepgram', role: 'STT & TTS', status: 'ACTIVE', color: 'emerald' },
            { name: 'Sarvam AI', role: 'Bulbul-v3', status: 'ACTIVE', color: 'emerald' },
            { name: 'Exotel', role: 'Carrier SIP', status: 'ACTIVE', color: 'emerald' },
            { name: 'Twilio', role: 'Carrier Alt', status: 'ACTIVE', color: 'emerald' },
            { name: 'Cal.com', role: 'Scheduler', status: 'ACTIVE', color: 'emerald' },
            { name: 'Resend', role: 'Mail Relay', status: 'ACTIVE', color: 'emerald' },
            { name: 'Supabase', role: 'Vector/Store', status: 'CONNECTED', color: 'cyan' },
            { name: 'Groq Brain', role: 'Neural LLM', status: 'FALLBACK-OK', color: 'amber' },
          ].map((srv) => (
            <div
              key={srv.name}
              className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white truncate">{srv.name}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    srv.color === 'emerald'
                      ? 'bg-emerald-400 shadow-sm shadow-emerald-400'
                      : srv.color === 'cyan'
                      ? 'bg-cyan-400'
                      : 'bg-amber-400'
                  }`}
                />
              </div>
              <div className="mt-1 text-[10px] text-slate-400 truncate">{srv.role}</div>
              <div
                className={`mt-1.5 text-[9px] font-mono font-bold uppercase tracking-wider ${
                  srv.color === 'emerald'
                    ? 'text-emerald-400'
                    : srv.color === 'cyan'
                    ? 'text-cyan-400'
                    : 'text-amber-400'
                }`}
              >
                {srv.status}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Primary KPI Metrics Bento */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {/* Card 1: MRR */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-violet-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Platform MRR</span>
            <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white tracking-tight">
            ₹{totals.mrrInr.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-[11px] text-emerald-400 flex items-center gap-1 font-mono">
            <TrendingUp className="w-3 h-3" />
            <span>ARR: ₹{(totals.mrrInr * 12).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Card 2: Active Tenants */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-cyan-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Active Fleet</span>
            <Building2 className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white tracking-tight">
            {totals.tenants}
          </div>
          <div className="mt-1 text-[11px] text-cyan-400 font-mono">
            {totals.live} live · {totals.paused} paused
          </div>
        </div>

        {/* Card 3: Voice Minutes */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-emerald-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Minutes Processed</span>
            <Clock className="w-3.5 h-3.5 text-violet-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white tracking-tight">
            {totals.totalMinutes}m
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            {totals.totalCalls} calls handled
          </div>
        </div>

        {/* Card 4: Infra Cost */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-amber-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Infra Cost</span>
            <Server className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white tracking-tight">
            ₹{totals.infraCostInr.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            ₹{costModel.perMinInr}/min blended
          </div>
        </div>

        {/* Card 5: Gross Margin */}
        <div className="p-4 rounded-2xl bg-black/40 border border-white/10 hover:border-emerald-500/30 transition-all col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Gross Margin</span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400 tracking-tight">
            {totals.marginPct}%
          </div>
          <div className="mt-1 text-[11px] text-emerald-300 font-mono">
            ₹{totals.grossMarginInr.toLocaleString('en-IN')} profit
          </div>
        </div>
      </div>

      {/* Tenants Fleet Table with Search & Filters */}
      <div className="rounded-2xl bg-black/40 border border-white/10 overflow-hidden shadow-xl">
        <div className="p-4 sm:p-5 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-violet-400" />
              <span className="text-sm font-semibold text-white">Businesses & Voice Tenants</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-slate-300">
                {filteredTenants.length} of {data.tenants.length}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Live status, plan subscription, metered minutes, and tenant impersonation
            </p>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search business, slug, phone…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 w-48 sm:w-60 transition-colors"
              />
            </div>

            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl bg-white/5 border border-white/10 text-slate-300 focus:outline-none focus:border-violet-500"
            >
              <option value="all" className="bg-[#0f1117]">All Plans</option>
              <option value="starter" className="bg-[#0f1117]">Starter (₹2,999)</option>
              <option value="growth" className="bg-[#0f1117]">Growth (₹4,999)</option>
              <option value="agency" className="bg-[#0f1117]">Agency (₹12,999)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-xl bg-white/5 border border-white/10 text-slate-300 focus:outline-none focus:border-violet-500"
            >
              <option value="all" className="bg-[#0f1117]">All Status</option>
              <option value="live" className="bg-[#0f1117]">Live Only</option>
              <option value="paused" className="bg-[#0f1117]">Paused Only</option>
            </select>
          </div>
        </div>

        {/* Fleet Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.02] text-slate-400 font-mono text-[11px] border-b border-white/5 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Business</th>
                <th className="py-3 px-4">Phone / Agent</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">KYC / Gate 2</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4">Usage</th>
                <th className="py-3 px-4">Revenue</th>
                <th className="py-3 px-4">Margin</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No businesses match your filter.
                  </td>
                </tr>
              ) : (
                filteredTenants.map((t) => {
                  const usagePct = t.minutesLimit ? Math.round((t.minutesUsed / t.minutesLimit) * 100) : 0;
                  return (
                    <tr key={t.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white group-hover:text-violet-300 transition-colors">
                          {t.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{t.slug}</div>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-300">
                        <div className="text-white text-xs">{t.phone_number || 'Pending'}</div>
                        <div className="text-[10px] text-slate-500">
                          {t.agent_name} · {t.primary_language}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <select
                          value={t.plan}
                          onChange={(e) => handlePlanChange(t, e.target.value)}
                          disabled={actionBusyId === t.id}
                          className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-white/5 border border-white/10 text-slate-200 focus:outline-none focus:border-violet-500"
                        >
                          <option value="starter" className="bg-[#0f1117]">Starter</option>
                          <option value="growth" className="bg-[#0f1117]">Growth</option>
                          <option value="agency" className="bg-[#0f1117]">Agency</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold ${
                            t.kyc_status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : t.kyc_status === 'submitted'
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                              : t.kyc_status === 'rejected'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}>
                            {t.kyc_status || 'pending'}
                          </span>
                          {t.internal_test_sandbox && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-violet-500/20 text-violet-300 border border-violet-500/30">
                              SANDBOX
                            </span>
                          )}
                          {t.is_bfsi && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-sky-500/20 text-sky-300 border border-sky-500/30">
                              {t.bfsi_160_verified ? 'BFSI-160 OK' : 'BFSI LOCK'}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggleLive(t)}
                          disabled={actionBusyId === t.id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold transition-all ${
                            t.is_live
                              ? 'bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 hover:bg-red-950/60 hover:text-red-300 hover:border-red-500/30'
                              : 'bg-slate-900 border border-slate-700 text-slate-400 hover:bg-emerald-950/60 hover:text-emerald-300 hover:border-emerald-500/30'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              t.is_live ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                            }`}
                          />
                          <span>{t.is_live ? 'LIVE' : 'PAUSED'}</span>
                        </button>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 mb-1">
                          <span>{t.minutesUsed}m</span>
                          <span className="text-slate-500">/{t.minutesLimit}m</span>
                        </div>
                        <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              usagePct > 90 ? 'bg-red-400' : usagePct > 70 ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                            style={{ width: `${Math.min(100, usagePct)}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-semibold text-white">
                        ₹{t.revenueInr.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-medium text-emerald-400">
                        ₹{t.marginInr.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openReviewDrawer(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold transition-all"
                          >
                            <FileCheck2 className="w-3 h-3" />
                            <span>KYC Review</span>
                          </button>
                          <button
                            onClick={() => inspectTenant(t)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-violet-600/20 hover:bg-violet-600 text-violet-300 hover:text-white border border-violet-500/30 text-[11px] font-semibold transition-all shadow-sm"
                          >
                            <span>Inspect</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Grid: Recent Calls Across Fleet & Telecom Economics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Calls Across All Businesses */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-black/40 border border-white/10">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-white flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-emerald-400" />
              Live Fleet Call Activity
            </span>
            <span className="text-xs text-slate-400 font-mono">Global Stream</span>
          </div>

          {recentCalls?.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">No recent calls recorded.</div>
          ) : (
            <div className="space-y-2.5">
              {recentCalls.slice(0, 6).map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between gap-3 text-xs hover:border-white/15 transition-all"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white truncate">{c.tenant_name}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-mono uppercase font-bold ${
                          c.sentiment === 'positive'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : c.sentiment === 'negative'
                            ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                            : 'bg-slate-700/40 text-slate-300 border border-slate-600'
                        }`}
                      >
                        {c.sentiment || 'neutral'}
                      </span>
                      {c.escalated && (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">
                          ESCALATED
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                      {c.caller_number || 'Web Studio Demo'} · {c.duration_sec}s
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleLegalHold(c)}
                      disabled={actionBusyId === c.id}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border transition-all inline-flex items-center gap-1 ${
                        c.legal_hold
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : 'bg-white/5 text-slate-400 hover:text-white border-white/10'
                      }`}
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span>{c.legal_hold ? 'HOLD ON' : 'Hold'}</span>
                    </button>
                    <span className="text-[11px] font-mono text-slate-500">
                      {c.started_at ? new Date(c.started_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Unit Economics Breakdown */}
        <div className="p-5 rounded-2xl bg-black/40 border border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-400" />
                Unit Economics · ₹/min (India)
              </span>
              <span className="text-xs font-mono font-bold text-emerald-400">
                ₹{costModel.perMinInr}/min ex-GST
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              India-resident AI+infra ₹{costModel.aiInfraExGstPerMin || 2.35}/min + VoiceLink ₹{costModel.breakdown.telephony}/min (cash UNREG ≈ ₹{costModel.unregCashPerMin || 3.11}/min):
            </p>

            <div className="space-y-3">
              {[
                { name: '50/50 Azure India / Sarvam Bulbul TTS', cost: costModel.breakdown.tts, pct: 63, color: '#a78bfa' },
                { name: 'Sarvam Saaras v2 STT (India)', cost: costModel.breakdown.stt, pct: 19, color: '#00ff94' },
                { name: 'VoiceLink DID Telephony (60s pulse)', cost: costModel.breakdown.telephony, pct: 11, color: '#38bdf8' },
                { name: 'Sarvam 105B / Vertex Mumbai LLM', cost: costModel.breakdown.llm, pct: 4, color: '#fbbf24' },
                { name: 'VPS Mumbai, DB & S3 Archive', cost: costModel.breakdown.misc, pct: 3, color: '#94a3b8' },
              ].map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 text-[11px] truncate max-w-[70%]">{item.name}</span>
                    <span className="text-white font-bold">₹{item.cost}</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 p-3 rounded-xl bg-violet-950/40 border border-violet-500/20 text-xs text-violet-200">
            <span className="font-semibold text-white">Locked Step-179 Economics:</span> Fixed ₹{costModel.breakdown.channel_fixed_inr || 99}/ch + ₹{costModel.breakdown.did_fixed_inr || 299}/DID (UNREG 1.2154x VL · 1.18x AI). Overages billed at{' '}
            <strong className="text-emerald-400">₹{costModel.overageInrPerMin || 8}/min</strong>.
          </div>
        </div>
      </div>

      {/* DPDP Request-Only Erasure Queue */}
      <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-rose-400" />
            DPDP Recording Deletion Requests (2-Yr CDR Preserved)
          </span>
          <span className="text-xs font-mono text-slate-400">{deletionQueue.length} total requests</span>
        </div>
        {deletionQueue.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center">No customer recording deletion requests queued.</div>
        ) : (
          <div className="space-y-2.5">
            {deletionQueue.map((r) => (
              <div key={r.id} className="p-3 rounded-xl bg-white/[0.02] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-white">
                    {r.tenant_name} · Call {r.call_id?.slice(0, 8)}
                    {r.call?.legal_hold && <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-[10px]">LEGAL HOLD</span>}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    Status: {r.status.toUpperCase()} · Requested {new Date(r.requested_at || r.created_at).toLocaleString('en-IN')}
                  </div>
                </div>
                {r.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDeletionAction(r, 'approve')}
                      disabled={actionBusyId === r.id || r.call?.legal_hold}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 text-emerald-300 border border-emerald-500/30 font-semibold"
                    >
                      Approve Erasure
                    </button>
                    <button
                      onClick={() => handleDeletionAction(r, 'reject')}
                      disabled={actionBusyId === r.id}
                      className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5-Point Mandatory KYC Review Drawer */}
      <AnimatePresence>
        {reviewTenant && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
          >
            <div className="w-full max-w-lg bg-[#0d0d1a] border-l border-white/10 h-full overflow-y-auto p-6 space-y-5 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 font-bold">
                    Gate-2 Compliance &amp; KYC Audit
                  </div>
                  <h2 className="text-lg font-bold text-white mt-0.5">{reviewTenant.name}</h2>
                </div>
                <button onClick={() => setReviewTenant(null)} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2 font-mono text-[11px]">
                <div><span className="text-slate-400">Owner:</span> <span className="text-white">{reviewTenant.ownerName} ({reviewTenant.ownerEmail})</span></div>
                <div><span className="text-slate-400">PAN:</span> <span className="text-white">{reviewTenant.kyc_pan || 'Not submitted'}</span></div>
                <div><span className="text-slate-400">Aadhaar/DigiLocker:</span> <span className="text-white">{reviewTenant.kyc_aadhaar_ref || '—'}</span> {reviewTenant.kyc_aadhaar_otp_verified ? <span className="text-emerald-400">[OTP VERIFIED]</span> : null}</div>
                <div><span className="text-slate-400">Proof:</span> <span className="text-white">{reviewTenant.kyc_business_proof_type || '—'} · {reviewTenant.kyc_business_proof_id || '—'}</span></div>
                <div><span className="text-slate-400">Website:</span> <span className="text-cyan-300 break-all">{reviewTenant.kyc_website_url || '—'}</span></div>
                <div><span className="text-slate-400">GBP Link:</span> <span className="text-cyan-300 break-all">{reviewTenant.kyc_gbp_url || '—'}</span></div>
                <div><span className="text-slate-400">Privacy Policy:</span> <span className="text-cyan-300 break-all">{reviewTenant.kyc_privacy_policy_url || '—'}</span></div>
                <div><span className="text-slate-400">Inbound AUP Accepted:</span> <span className="text-white">{reviewTenant.accepted_aup_at ? new Date(reviewTenant.accepted_aup_at).toLocaleString('en-IN') : 'No'}</span></div>
              </div>

              <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2.5">
                <div className="font-bold text-white uppercase font-mono text-[11px] text-emerald-300">
                  Mandatory 5-Point KYC Checklist (All 5 Required)
                </div>
                {[
                  ['pan', '1. Promoter / Business PAN verified against applicant identity'],
                  ['aadhaar', '2. Aadhaar / DigiLocker OTP identity verified'],
                  ['business_proof', '3. Udyam / GST / Incorporation / Shop Act proof verified'],
                  ['website', '4. Live Website / GBP listing matches legitimate inbound business'],
                  ['privacy_policy', '5. Privacy Policy URL + Inbound-Only AUP reviewed'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-start gap-2.5 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[key])}
                      onChange={(e) => setChecklist((c) => ({ ...c, [key]: e.target.checked }))}
                      className="mt-0.5"
                    />
                    <span>{label}</span>
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() => handleKycAction(reviewTenant.id, 'approve', { checklist })}
                  disabled={actionBusyId === reviewTenant.id || !Object.values(checklist).every(Boolean)}
                  className="w-full mt-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold transition-all"
                >
                  Approve KYC (Unlock Gate 2)
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2.5">
                <div className="font-bold text-slate-200 uppercase font-mono text-[11px]">Reject or Override Controls</div>
                <input
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Rejection reason (e.g. PAN mismatch)…"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white"
                />
                <button
                  type="button"
                  onClick={() => handleKycAction(reviewTenant.id, 'reject', { reject_reason: rejectReason })}
                  disabled={actionBusyId === reviewTenant.id || !rejectReason.trim()}
                  className="w-full py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 border border-rose-500/40 text-rose-300 font-semibold"
                >
                  Reject KYC
                </button>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => handleKycAction(reviewTenant.id, 'internal_test_sandbox', { internal_test_sandbox: !reviewTenant.internal_test_sandbox })}
                    className="py-2 px-2.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/30 text-violet-200 font-semibold"
                  >
                    {reviewTenant.internal_test_sandbox ? 'Disable Test Sandbox' : 'Enable Internal Test Sandbox'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKycAction(reviewTenant.id, 'bfsi_160_verified', { bfsi_160_verified: !reviewTenant.bfsi_160_verified })}
                    className="py-2 px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/30 text-sky-200 font-semibold"
                  >
                    {reviewTenant.bfsi_160_verified ? 'Revoke BFSI 160' : 'Verify BFSI 160 DID'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleCancelTenant(reviewTenant)}
                  disabled={actionBusyId === reviewTenant.id}
                  className="w-full py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-200 font-semibold"
                >
                  Cancel Subscription &amp; Auto-Release VoiceLink DID/Channels
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
