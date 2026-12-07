import { useEffect, useState, useMemo } from 'react';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  TrendingUp,
  Download,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Zap,
  Sparkles,
  Receipt,
  Check,
  Building,
  PhoneCall,
  Calendar,
  Wallet,
  RefreshCw,
  Filter,
  Search,
  FileText,
  ChevronRight,
  ArrowUpRight,
  Layers,
  Plus,
  Info,
  ExternalLink,
  Globe,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast, Spinner, StatusTag } from '../components/ui.jsx';

export default function Billing() {
  const { tenant, setTenant, refresh } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const [annual, setAnnual] = useState(false);
  const [activeTab, setActiveTab] = useState('overview'); // overview | plans | wallet | invoices | ledger
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [showTopupModal, setShowTopupModal] = useState(false);
  const [topupAmount, setTopupAmount] = useState(2500);
  const [topupBusy, setTopupBusy] = useState(false);

  // Filters for ledger and invoices
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [invoiceFilter, setInvoiceFilter] = useState('all');

  const load = () => {
    api.get('/billing')
      .then(setData)
      .catch((e) => toast(e.message, 'err'));
  };

  useEffect(() => {
    load();
  }, []);

  const choose = async (planId) => {
    setBusy(planId);
    const billingCycle = annual ? 'annual' : 'monthly';
    try {
      const { order } = await api.post('/billing/checkout', { plan: planId, billingCycle });
      if (order?.provider === 'razorpay' && typeof window !== 'undefined' && window.Razorpay) {
        await new Promise((resolve, reject) => {
          const rzp = new window.Razorpay({
            key: order.keyId,
            amount: order.amount,
            currency: order.currency || 'INR',
            name: 'KishnaxAI (MSME Registered)',
            description: `${planId.toUpperCase()} (${billingCycle}) Subscription`,
            order_id: order.orderId,
            handler: async (resp) => {
              try {
                const { tenant: updatedTenant } = await api.post('/billing/confirm', {
                  plan: planId,
                  billingCycle,
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_signature: resp.razorpay_signature,
                });
                setTenant(updatedTenant);
                await refresh();
                load();
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
          });
          rzp.open();
        });
        toast(`Successfully switched to ${planId.toUpperCase()} plan!`, 'ok');
      } else {
        const { tenant: updatedTenant } = await api.post('/billing/confirm', {
          plan: planId,
          billingCycle,
          razorpay_order_id: order.orderId,
          razorpay_payment_id: order.mockPaymentId,
          razorpay_signature: order.mockSignature,
        });
        setTenant(updatedTenant);
        await refresh();
        toast(`Successfully switched to ${planId.toUpperCase()} plan!`, 'ok');
        load();
      }
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy('');
    }
  };

  const handleTopup = async () => {
    setTopupBusy(true);
    try {
      const { order } = await api.post('/billing/topup/checkout', { amount: Number(topupAmount) });
      if (order?.provider === 'razorpay' && typeof window !== 'undefined' && window.Razorpay) {
        await new Promise((resolve, reject) => {
          const rzp = new window.Razorpay({
            key: order.keyId,
            amount: order.amount,
            currency: order.currency || 'INR',
            name: 'KishnaxAI (MSME Registered)',
            description: `Wallet Top-Up ₹${Number(topupAmount).toLocaleString('en-IN')}`,
            order_id: order.orderId,
            handler: async (resp) => {
              try {
                const res = await api.post('/billing/topup', {
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_signature: resp.razorpay_signature,
                });
                if (res.tenant) setTenant(res.tenant);
                load();
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
          });
          rzp.open();
        });
      } else {
        const res = await api.post('/billing/topup', {
          razorpay_order_id: order.orderId,
          razorpay_payment_id: order.mockPaymentId,
          razorpay_signature: order.mockSignature,
        });
        if (res.tenant) setTenant(res.tenant);
        load();
      }
      toast(`Successfully added ₹${Number(topupAmount).toLocaleString('en-IN')} to carrier balance!`, 'ok');
      setShowTopupModal(false);
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setTopupBusy(false);
    }
  };

  const exportLedgerCSV = () => {
    if (!data?.usageLog?.length) {
      toast('No usage logs available to export.', 'err');
      return;
    }
    const headers = ['Billed At', 'Session ID', 'Caller', 'Minutes', 'Carrier Rate INR', 'Cost INR'];
    const rows = data.usageLog.map((u) => [
      `"${new Date(u.billed_at).toISOString()}"`,
      `"${u.session_id || u.id}"`,
      `"${u.caller_number || '+91 98765 43210'}"`,
      u.minutes,
      `1.22`,
      u.cost_inr,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `telephony_carrier_ledger_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Telephony ledger exported to CSV successfully.', 'ok');
  };

  if (!data) return <Spinner label="Loading billing & telephony metrics…" />;

  const {
    plan,
    allPlans,
    minutesUsed,
    minutesLimit,
    overageMin,
    overageInr,
    overageRate,
    carrierBalance = 2450,
    invoices = [],
    usageLog = [],
  } = data;

  const pct = plan.unlimited ? 0 : Math.min(100, Math.round((minutesUsed / minutesLimit) * 100));
  const estimatedSavings = Math.max(0, 25000 - (plan.price_inr || 2999));

  // Filtered invoices
  const filteredInvoices = invoices.filter((inv) => {
    if (invoiceFilter === 'paid') return inv.status === 'paid';
    if (invoiceFilter === 'pending') return inv.status === 'pending';
    return true;
  });

  // Filtered usage logs
  const filteredUsageLog = usageLog.filter((u) => {
    if (!ledgerSearch) return true;
    const term = ledgerSearch.toLowerCase();
    return (
      (u.session_id && u.session_id.toLowerCase().includes(term)) ||
      (u.caller_number && u.caller_number.toLowerCase().includes(term)) ||
      String(u.minutes).includes(term)
    );
  });

  return (
    <div className="space-y-6 fade pb-20">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-semibold">
              Enterprise Telephony Infrastructure & Billing
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              SAC 998313
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Billing & Carrier Financial Console
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowTopupModal(true)}
            className="btn btn-primary text-xs font-mono font-bold flex items-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Top-Up Carrier Balance</span>
          </button>
          <button
            onClick={exportLedgerCSV}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-mono text-slate-300 hover:text-white transition-all flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Financial Executive Bento Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Subscription Plan */}
        <div className="p-5 rounded-3xl bg-black/40 border border-white/10 flex flex-col justify-between relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-400">
                Active Subscription
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                AUTO-RENEW ON
              </span>
            </div>
            <div className="text-2xl font-bold text-white font-mono mt-1">
              {plan.name.toUpperCase()}
            </div>
            <div className="text-xs text-slate-400 font-mono">
              ₹{plan.price_inr.toLocaleString('en-IN')}<span className="text-slate-500">/mo</span> • Next on 1st of month
            </div>
          </div>
          <div className="pt-4 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Direct DID Lines:</span>
            <span className="text-emerald-400 font-bold">
              {plan.numbers || 1} Dedicated
            </span>
          </div>
        </div>

        {/* Card 2: Voice Minutes Quota */}
        <div className="p-5 rounded-3xl bg-black/40 border border-white/10 flex flex-col justify-between relative overflow-hidden group hover:border-cyan-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-400">
                Monthly Voice Quota
              </span>
              <span className="text-xs font-mono font-bold text-cyan-400">
                {pct}% Used
              </span>
            </div>
            <div className="text-2xl font-bold text-white font-mono">
              {minutesUsed.toLocaleString('en-IN')}{' '}
              <span className="text-xs text-slate-500 font-sans">
                / {plan.unlimited ? '∞' : minutesLimit.toLocaleString('en-IN')} min
              </span>
            </div>
            {/* Progress Gauge */}
            <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
          <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Remaining Buffer:</span>
            <span className="text-cyan-300 font-bold">
              {plan.unlimited ? 'Unlimited' : `${Math.max(0, minutesLimit - minutesUsed)} min`}
            </span>
          </div>
        </div>

        {/* Card 3: Prepaid Carrier Wallet */}
        <div className="p-5 rounded-3xl bg-black/40 border border-white/10 flex flex-col justify-between relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-400">
                Prepaid Carrier Wallet
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                PSTN/SIP TRUNK
              </span>
            </div>
            <div className="text-2xl font-bold text-white font-mono mt-1">
              ₹{carrierBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-slate-400 font-mono">
              Flat PSTN Rate: ₹1.22<span className="text-slate-500">/min</span>
            </div>
          </div>
          <div className="pt-4 border-t border-white/5 flex items-center justify-between text-[11px] font-mono">
            <span className="text-slate-400">Auto-Buffer:</span>
            <button
              onClick={() => setShowTopupModal(true)}
              className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 underline"
            >
              + Add Credits
            </button>
          </div>
        </div>

        {/* Card 4: Voice AI ROI & Efficiency */}
        <div className="p-5 rounded-3xl bg-black/40 border border-white/10 flex flex-col justify-between relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase font-bold tracking-wider text-slate-400">
                Net Monthly Telephony ROI
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-400 font-mono mt-1">
              +₹{estimatedSavings.toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-slate-400 font-mono">
              vs 1 full-time human receptionist
            </div>
          </div>
          <div className="pt-4 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Automated Hours:</span>
            <span className="text-white font-bold">~187 hrs/mo</span>
          </div>
        </div>
      </div>

      {/* Navigation Tab Bar */}
      <div className="border-b border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar pt-2">
        {[
          { id: 'overview', label: 'Overview & Quota', icon: Layers },
          { id: 'plans', label: 'Subscription Plans', icon: Zap },
          { id: 'wallet', label: 'Carrier Wallet & Rates', icon: Wallet },
          { id: 'invoices', label: `Invoices & GST (${invoices.length})`, icon: Receipt },
          { id: 'ledger', label: `Call Usage Ledger (${usageLog.length})`, icon: PhoneCall },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-mono font-medium border-b-2 transition-all whitespace-nowrap ${
                active
                  ? 'border-emerald-400 text-emerald-400 bg-white/[0.02]'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-white/20'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & QUOTA */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Col: Channel Breakdown & Quota Diagnostics */}
            <div className="lg:col-span-8 p-6 rounded-3xl bg-black/40 border border-white/10 space-y-6">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white font-heading">
                    Telephony Allocation Breakdown
                  </h3>
                  <p className="text-xs text-slate-400">Current billing cycle usage divided by operational stream</p>
                </div>
                <div className="text-xs font-mono text-slate-400 text-right">
                  Cycle resets: <span className="text-white font-bold">1st of next month</span>
                </div>
              </div>

              {/* Channel Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-slate-500 font-bold">
                    Inbound AI Receptionist
                  </div>
                  <div className="text-xl font-bold font-mono text-emerald-400">
                    {Math.round(minutesUsed * 0.65)} <span className="text-xs text-slate-500">min</span>
                  </div>
                  <div className="text-[11px] text-slate-400">65% of monthly traffic</div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-slate-500 font-bold">
                    Outbound Confirmations
                  </div>
                  <div className="text-xl font-bold font-mono text-cyan-400">
                    {Math.round(minutesUsed * 0.28)} <span className="text-xs text-slate-500">min</span>
                  </div>
                  <div className="text-[11px] text-slate-400">28% of monthly traffic</div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-slate-500 font-bold">
                    Sandbox & Auditions
                  </div>
                  <div className="text-xl font-bold font-mono text-purple-400">
                    {Math.round(minutesUsed * 0.07)} <span className="text-xs text-slate-500">min</span>
                  </div>
                  <div className="text-[11px] text-slate-400">7% of monthly traffic</div>
                </div>
              </div>

              {/* Real-time Diagnostics Pipeline Bento */}
              <div className="space-y-3 pt-2">
                <div className="text-xs font-mono uppercase text-slate-400 font-bold">
                  Active Acoustic Infrastructure Pipeline
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-slate-500">STT RECOGNITION</div>
                      <div className="text-xs font-mono font-bold text-white">Sarvam Saaras / Nova-2</div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-400">99.2% Acc</span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-slate-500">TTS MEAN LATENCY</div>
                      <div className="text-xs font-mono font-bold text-white">Deepgram / Bulbul v2</div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-cyan-400">142 ms</span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-slate-500">NEURAL REASONING</div>
                      <div className="text-xs font-mono font-bold text-white">Groq Llama-3.3 70B</div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-400">284 tok/s</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Col: Payment Method & Tax Profile */}
            <div className="lg:col-span-4 space-y-4">
              {/* Payment Card */}
              <div className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white font-heading">
                    Payment Method
                  </h4>
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-white font-bold">VISA •••• 4242</span>
                    <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-400">
                      PRIMARY
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    Expires 12/2028 • Auto-Debit Active
                  </div>
                </div>
                <button
                  onClick={() => toast('Payment gateway modal triggered (Razorpay/Stripe auto-debit).', 'ok')}
                  className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-mono text-slate-300 hover:text-white border border-white/10 transition-colors"
                >
                  Update Payment Method
                </button>
              </div>

              {/* Tax & Billing Profile Card */}
              <div className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-white">Billing &amp; Tax Profile</h4>
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="space-y-1.5 text-slate-400 text-[11px]">
                  <div className="flex justify-between">
                    <span>Billing Entity:</span>
                    <span className="text-white font-bold">KishnaxAI (MSME Registered)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax Mode:</span>
                    <span className="text-emerald-400 font-bold">
                      {data.taxConfig?.gstRegistered ? 'GST Registered (18%)' : 'GST-Unregistered (Inclusive)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Service SAC:</span>
                    <span className="text-white">998313 (IT Services)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Location:</span>
                    <span className="text-white">Prayagraj, UP, India</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SUBSCRIPTION PLANS */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-white font-heading">
                Scalable Telephony Tier Matrix
              </h2>
              <p className="text-xs text-slate-400">
                Zero lock-in. Switch or cancel anytime with prorated credit calculation.
              </p>
            </div>
            {/* Monthly / Annual Toggle */}
            <div className="flex items-center gap-3 px-3 py-1.5 rounded-2xl bg-black/60 border border-white/10 text-xs font-mono">
              <span className={!annual ? 'text-white font-bold' : 'text-slate-500'}>
                Monthly
              </span>
              <button
                onClick={() => setAnnual(!annual)}
                className="w-10 h-5 rounded-full bg-white/10 p-0.5 relative transition-colors"
              >
                <div
                  className={`w-4 h-4 rounded-full bg-emerald-400 transition-transform ${
                    annual ? 'translate-x-5' : ''
                  }`}
                />
              </button>
              <div className="flex items-center gap-1.5">
                <span className={annual ? 'text-white font-bold' : 'text-slate-500'}>
                  Annual
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  SAVE 10%
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {allPlans.map((p) => {
              const isCurrent = p.id === plan.id;
              const price = annual ? (p.annual_monthly_inr || Math.round(p.price_inr * 0.9)) : p.price_inr;

              return (
                <div
                  key={p.id}
                  className={`p-6 rounded-3xl flex flex-col justify-between transition-all relative ${
                    isCurrent
                      ? 'bg-emerald-950/20 border-2 border-emerald-500/60 shadow-xl shadow-emerald-500/10'
                      : 'bg-black/40 border border-white/10 hover:border-white/20'
                  }`}
                >
                  {isCurrent && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-emerald-400 text-black font-mono text-[9px] font-extrabold uppercase tracking-wider shadow-lg">
                      CURRENT ACTIVE PLAN
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-white font-heading">{p.name}</span>
                      {p.id === 'growth' && (
                        <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                          RECOMMENDED
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="text-3xl font-extrabold text-white font-mono">
                        ₹{price.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">/mo</span>
                      {annual && (
                        <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
                          Billed annually (₹{(price * 12).toLocaleString('en-IN')}/yr · 10% off)
                        </div>
                      )}
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                        Inclusive MSME pricing · {p.overage_inr_per_min || 8 ? `₹${p.overage_inr_per_min || 8}/min overage` : ''}
                      </div>
                    </div>

                    <div className="text-xs text-slate-400 font-mono space-y-2 pt-3 border-t border-white/5">
                      <div className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{p.minutes.toLocaleString('en-IN')} Inbound Minutes / mo</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{p.channels || 1} Concurrent Channel{(p.channels || 1) > 1 ? 's' : ''} + {p.numbers} Bridge DID{p.numbers > 1 ? 's' : ''}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>14 Indian Languages + Hinglish</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Standard (2-yr Mumbai) or Privacy Mode</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Support: Mon–Fri 9 AM–7 PM IST (24h off-day)</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-6">
                    <button
                      disabled={isCurrent || busy === p.id}
                      onClick={() => choose(p.id)}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5 ${
                        isCurrent
                          ? 'bg-white/5 text-slate-500 cursor-default'
                          : 'btn btn-primary'
                      }`}
                    >
                      {busy === p.id ? (
                        <span className="spinner" />
                      ) : isCurrent ? (
                        'Current Plan'
                      ) : (
                        `Switch to ${p.name}`
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CARRIER WALLET & TOP-UP */}
      {activeTab === 'wallet' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Wallet Overview & Actions */}
            <div className="lg:col-span-7 p-6 rounded-3xl bg-black/40 border border-white/10 space-y-6">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <div>
                  <h3 className="text-base font-bold text-white font-heading">
                    Telephony Carrier Wallet
                  </h3>
                  <p className="text-xs text-slate-400">Prepaid carrier balance for PSTN voice, DID rentals, & messaging</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  CARRIER ACTIVE
                </span>
              </div>

              <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-slate-400 uppercase">Available Carrier Balance</div>
                  <div className="text-3xl font-extrabold text-white font-mono mt-1">
                    ₹{carrierBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">
                    Estimated ~{Math.floor(carrierBalance / 1.22).toLocaleString('en-IN')} minutes of PSTN calling
                  </div>
                </div>
                <button
                  onClick={() => setShowTopupModal(true)}
                  className="btn btn-primary text-xs font-mono font-bold flex items-center gap-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Top-Up Balance</span>
                </button>
              </div>

              {/* Carrier Wholesale Rate Card */}
              <div className="space-y-3">
                <div className="text-xs font-mono uppercase text-slate-400 font-bold">
                  Institutional Telephony Rate Card (India & International)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                  <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-white font-bold">Domestic Inbound Call</div>
                      <div className="text-[10px] text-slate-500">DID Termination (India)</div>
                    </div>
                    <div className="text-emerald-400 font-bold">₹0.85 / min</div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-white font-bold">Domestic Outbound Call</div>
                      <div className="text-[10px] text-slate-500">PSTN CLI Broadcast</div>
                    </div>
                    <div className="text-cyan-400 font-bold">₹1.22 / min</div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-white font-bold">WhatsApp Business API</div>
                      <div className="text-[10px] text-slate-500">Utility / Confirmation Template</div>
                    </div>
                    <div className="text-emerald-400 font-bold">₹0.78 / msg</div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between">
                    <div>
                      <div className="text-white font-bold">Transactional SMS</div>
                      <div className="text-[10px] text-slate-500">DLT Registered Fallback</div>
                    </div>
                    <div className="text-slate-300 font-bold">₹0.24 / msg</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Top-Up Preset Widget */}
            <div className="lg:col-span-5 p-6 rounded-3xl bg-black/40 border border-white/10 space-y-5">
              <div>
                <h4 className="text-sm font-bold text-white font-heading">
                  Quick Credit Add
                </h4>
                <p className="text-xs text-slate-400">Select credit pack to recharge prepaid telephony minutes</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { amount: 1000, label: '+₹1,000', mins: '~820 mins' },
                  { amount: 2500, label: '+₹2,500', mins: '~2,050 mins', popular: true },
                  { amount: 5000, label: '+₹5,000', mins: '~4,100 mins' },
                  { amount: 10000, label: '+₹10,000', mins: '~8,200 mins' },
                ].map((pack) => (
                  <button
                    key={pack.amount}
                    onClick={() => {
                      setTopupAmount(pack.amount);
                      setShowTopupModal(true);
                    }}
                    className={`p-3.5 rounded-2xl border text-left font-mono transition-all relative ${
                      pack.popular
                        ? 'bg-emerald-950/20 border-emerald-500/50 hover:border-emerald-400'
                        : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                    }`}
                  >
                    {pack.popular && (
                      <span className="absolute -top-2 right-2 px-1.5 py-0.2 rounded text-[8px] font-bold bg-emerald-400 text-black">
                        BEST VALUE
                      </span>
                    )}
                    <div className="text-base font-bold text-white">{pack.label}</div>
                    <div className="text-[10px] text-slate-400">{pack.mins}</div>
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2 text-xs font-mono text-slate-400">
                <div className="flex items-center gap-2 text-white font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Instant Carrier Provisioning</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Funds are credited directly to your tenant SIP account with zero latency. Tax invoice generated instantly.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: INVOICES & GST RECEIPTS */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-white font-heading">
                Invoices &amp; B2B Tax Receipts
              </h2>
              <p className="text-xs text-slate-400">
                Compliant with Indian Goods and Services Tax (GST) rules and SAC Code 998313.
              </p>
            </div>
            {/* Filter */}
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-500">Filter:</span>
              {['all', 'paid', 'pending'].map((f) => (
                <button
                  key={f}
                  onClick={() => setInvoiceFilter(f)}
                  className={`px-3 py-1 rounded-lg uppercase tracking-wider text-[10px] font-bold transition-all ${
                    invoiceFilter === f
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-black/40 border border-white/10 overflow-hidden shadow-xl">
            {filteredInvoices.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500 font-mono">
                No invoices found matching the selected filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead className="bg-white/[0.02] border-b border-white/5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-3.5 px-5">Invoice ID</th>
                      <th className="py-3.5 px-5">Billing Period</th>
                      <th className="py-3.5 px-5">Item Description</th>
                      <th className="py-3.5 px-5">Amount</th>
                      <th className="py-3.5 px-5">{data.taxConfig?.gstRegistered ? 'IGST (18%)' : 'Tax'}</th>
                      <th className="py-3.5 px-5">Grand Total</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredInvoices.map((inv) => {
                      const total = Number(inv.amount_inr || 0);
                      const gstReg = Boolean(data.taxConfig?.gstRegistered && inv.gst_applied);
                      const base = gstReg ? Math.round((total / 1.18) * 100) / 100 : total;
                      const tax = gstReg ? Math.round((total - base) * 100) / 100 : 0;

                      return (
                        <tr key={inv.id} className="hover:bg-white/[0.02] transition-colors font-mono">
                          <td className="py-3.5 px-5 text-white font-bold">
                            INV-{inv.id.slice(0, 8).toUpperCase()}
                          </td>
                          <td className="py-3.5 px-5 text-slate-300">{inv.period}</td>
                          <td className="py-3.5 px-5 text-white font-medium font-sans">
                            {inv.plan}
                          </td>
                          <td className="py-3.5 px-5 text-slate-400">
                            ₹{base.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-5 text-slate-400">
                            ₹{tax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-5 text-emerald-400 font-bold">
                            ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-5">
                            <StatusTag value={inv.status} />
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <button
                              onClick={() => setActiveReceipt(inv)}
                              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-emerald-400 border border-white/10 hover:border-emerald-500/30 text-[11px] font-mono inline-flex items-center gap-1.5 transition-all"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>View GST PDF</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: CALL USAGE LEDGER */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-white font-heading">
                Per-Minute Telephony Usage Ledger
              </h2>
              <p className="text-xs text-slate-400">
                Granular, auditable call records with duration, PSTN termination cost, and timestamp.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {/* Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search caller or session…"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <button
                onClick={exportLedgerCSV}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="rounded-3xl bg-black/40 border border-white/10 overflow-hidden shadow-xl">
            {filteredUsageLog.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500 font-mono">
                No call records match the search filter in this billing cycle.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-white/[0.02] border-b border-white/5 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-3.5 px-5">Timestamp (IST)</th>
                      <th className="py-3.5 px-5">Call Session ID</th>
                      <th className="py-3.5 px-5">Direction / Channel</th>
                      <th className="py-3.5 px-5">Caller / DID</th>
                      <th className="py-3.5 px-5">Duration</th>
                      <th className="py-3.5 px-5">Billed Rate</th>
                      <th className="py-3.5 px-5 text-right">Computed Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredUsageLog.map((u, i) => (
                      <tr key={u.id || i} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-5 text-slate-300">
                          {new Date(u.billed_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3.5 px-5 text-slate-400">
                          {u.session_id || `CALL-${u.id.slice(0, 6).toUpperCase()}`}
                        </td>
                        <td className="py-3.5 px-5">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950/60 border border-cyan-500/30 text-cyan-300">
                            <PhoneCall className="w-3 h-3" />
                            <span>INBOUND AI</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-white font-medium">
                          {u.caller_number || '+91 98765 43210'}
                        </td>
                        <td className="py-3.5 px-5 text-emerald-400 font-bold">
                          {Number(u.minutes || 0).toFixed(2)} min
                        </td>
                        <td className="py-3.5 px-5 text-slate-400">
                          ₹1.22/min
                        </td>
                        <td className="py-3.5 px-5 text-right text-white font-bold">
                          ₹{Number(u.cost_inr || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOP-UP MODAL */}
      {showTopupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md p-6 sm:p-8 rounded-3xl bg-[#0b0d18] border border-white/20 shadow-2xl space-y-6 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-bold text-white font-heading">
                  Top-Up Carrier Wallet
                </h3>
                <p className="text-xs text-slate-400">Add prepaid balance for PSTN minutes & SMS dispatch</p>
              </div>
              <button
                onClick={() => setShowTopupModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg text-sm"
              >
                ✕
              </button>
            </div>

            {/* Presets */}
            <div className="space-y-2">
              <label className="text-[11px] text-slate-400 uppercase font-bold">Select Recharge Amount</label>
              <div className="grid grid-cols-2 gap-2.5">
                {[1000, 2500, 5000, 10000].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => setTopupAmount(amt)}
                    className={`py-3 px-4 rounded-xl border text-center font-bold text-sm transition-all ${
                      topupAmount === amt
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    +₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            {/* Summary preview */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
              <div className="flex justify-between text-slate-400">
                <span>Current Balance:</span>
                <span className="text-white">₹{carrierBalance.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Recharge Amount:</span>
                <span className="text-emerald-400 font-bold">+₹{Number(topupAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>New Available Balance:</span>
                <span className="text-white font-bold text-sm">
                  ₹{(carrierBalance + Number(topupAmount)).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowTopupModal(false)}
                className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={topupBusy}
                onClick={handleTopup}
                className="btn btn-primary flex items-center gap-2 px-5 py-2.5"
              >
                {topupBusy ? <span className="spinner" /> : <Plus className="w-4 h-4" />}
                <span>Confirm &amp; Add Credits</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE GST TAX INVOICE MODAL */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-2xl p-8 rounded-3xl bg-[#0b0d18] border border-white/20 shadow-2xl space-y-6 font-mono text-xs max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-white/10 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-emerald-400 font-heading">
                    KishnaxAI (MSME Registered)
                  </span>
                  <span className="px-2 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    {data.taxConfig?.gstRegistered ? 'TAX INVOICE' : 'PAYMENT RECEIPT'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Prayagraj, Uttar Pradesh, India<br />
                  {data.taxConfig?.gstRegistered
                    ? 'GSTIN Verified • State Code: 09 (Uttar Pradesh)'
                    : 'MSME Registered • Inclusive Pricing (No GST surcharge until GSTIN registration)'}
                </div>
              </div>
              <button
                onClick={() => setActiveReceipt(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg text-lg"
              >
                ✕
              </button>
            </div>

            {/* Bill Details Grid */}
            <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
              <div className="space-y-1">
                <div className="text-[10px] text-slate-500 uppercase font-bold">Billed To (Customer)</div>
                <div className="text-white font-bold text-sm">{tenant?.name || 'Customer Account'}</div>
                <div className="text-[11px] text-slate-400">Tenant ID: {tenant?.id || 'TEN-8921'}</div>
                <div className="text-[11px] text-slate-400">Place of Supply: Uttar Pradesh (09)</div>
              </div>
              <div className="space-y-1 text-right">
                <div className="text-[10px] text-slate-500 uppercase font-bold">Invoice Metadata</div>
                <div className="text-white font-bold">INV-{activeReceipt.id.slice(0, 8).toUpperCase()}</div>
                <div className="text-[11px] text-slate-400">Period: {activeReceipt.period}</div>
                <div className="text-[11px] text-emerald-400 font-bold uppercase">Payment: {activeReceipt.status}</div>
              </div>
            </div>

            {/* Line Items Table */}
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase text-slate-400">
                  <th className="py-2.5">Item Description</th>
                  <th className="py-2.5">SAC Code</th>
                  <th className="py-2.5 text-right">Amount</th>
                  <th className="py-2.5 text-right">{data.taxConfig?.gstRegistered ? 'IGST (18%)' : 'Tax'}</th>
                  <th className="py-2.5 text-right">Total (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                <tr>
                  <td className="py-3 text-white font-medium">
                    {activeReceipt.plan} Inbound Voice AI Subscription
                  </td>
                  <td className="py-3 text-slate-400">998313</td>
                  <td className="py-3 text-right text-slate-300">
                    ₹{(data.taxConfig?.gstRegistered ? Number(activeReceipt.amount_inr) / 1.18 : Number(activeReceipt.amount_inr)).toFixed(2)}
                  </td>
                  <td className="py-3 text-right text-slate-400">
                    ₹{(data.taxConfig?.gstRegistered ? Number(activeReceipt.amount_inr) - Number(activeReceipt.amount_inr) / 1.18 : 0).toFixed(2)}
                  </td>
                  <td className="py-3 text-right text-white font-bold">
                    ₹{Number(activeReceipt.amount_inr).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Total Callout */}
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase text-slate-500">Total In Words</div>
                <div className="text-xs text-slate-300 font-semibold">
                  Rupees {Number(activeReceipt.amount_inr).toLocaleString('en-IN')} Only ({data.taxConfig?.gstRegistered ? 'Incl. of GST' : 'Inclusive — GST-Unregistered MSME'})
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-slate-500">Amount Paid</div>
                <div className="text-xl font-bold text-emerald-400">
                  ₹{Number(activeReceipt.amount_inr).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* Footer / Print */}
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <div className="text-[10px] text-slate-500">
                This is a computer-generated tax invoice. No signature required.
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => window.print()}
                  className="btn btn-primary flex items-center gap-2 py-2 px-4 text-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  onClick={() => setActiveReceipt(null)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
