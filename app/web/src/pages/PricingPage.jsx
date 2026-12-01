import { Link } from 'react-router-dom';
import { useState, useMemo } from 'react';
import {
  Check,
  Zap,
  Sparkles,
  HelpCircle,
  Calculator,
  ShieldCheck,
  ArrowRight,
  TrendingUp,
  Clock,
  PhoneCall,
  ChevronDown,
  LineChart,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';

const TIERS = [
  {
    id: 'starter',
    name: 'Starter',
    badge: 'SOLO & BOUTIQUE',
    priceMonthly: 2999,
    priceAnnual: 2699,
    outcomeFee: '₹8/min overage · Zero booking fee',
    minutes: '300 mins/mo',
    agents: '1 Concurrent Channel',
    concurrent: '1 Bridge DID (BYOC Ready)',
    desc: 'Best for single-doctor clinics and boutique salons keeping their existing Airtel / Jio / Vi / BSNL number.',
    features: [
      '300 Inbound Voice Minutes / month (₹8/min overage)',
      '1 Concurrent Voice Channel + 1 Bridge DID (BYOC)',
      '24/7 AI Reception & Cal.com / Calendar Booking',
      'Standard (Mumbai S3 Audio) or Privacy (Transcript-Only) Mode',
      'Instant WhatsApp & Email Follow-up Summary',
      'Human Support: Mon–Fri 9 AM–7 PM IST (24h off-day response)',
      'Inclusive Pricing (No hidden GST surcharge)',
    ],
    highlight: false,
    cta: 'Get Starter Plan',
  },
  {
    id: 'growth',
    name: 'Growth',
    badge: 'MOST POPULAR • BEST VALUE',
    priceMonthly: 4999,
    priceAnnual: 4499,
    outcomeFee: '₹8/min overage · Zero booking fee',
    minutes: '800 mins/mo',
    agents: '2 Concurrent Channels',
    concurrent: '1 Dedicated DID Included',
    desc: 'Best for busy clinics, multi-chair salons, and coaching centers needing simultaneous inbound call handling.',
    features: [
      '800 Inbound Voice Minutes / month (₹8/min overage)',
      '2 Concurrent Voice Channels + 1 Dedicated DID',
      'Custom Industry Knowledge Base & Hinglish Mirroring',
      'Calendar Sync + CRM Lead Pipeline',
      'WhatsApp + SMS Automated Confirmation',
      'Standard (Mumbai S3) or Privacy (Transcript-Only) Mode',
      'Extra DID +₹499/mo · Extra Channel +₹299/mo',
      'Human Support: Mon–Fri 9 AM–7 PM IST (24h off-day response)',
    ],
    highlight: true,
    cta: 'Get Growth Plan',
  },
  {
    id: 'agency',
    name: 'Agency',
    badge: 'MULTI-CLINIC & AGENCIES',
    priceMonthly: 12999,
    priceAnnual: 11699,
    outcomeFee: '₹8/min overage · Zero booking fee',
    minutes: '2,000 mins/mo',
    agents: '4 Concurrent Channels',
    concurrent: '2 Dedicated DIDs Included',
    desc: 'For multi-branch dental chains, polyclinics, and high-volume coaching institutes requiring 4 parallel lines.',
    features: [
      '2,000 Inbound Voice Minutes / month (₹8/min overage)',
      '4 Concurrent Voice Channels + 2 Dedicated DIDs',
      'Multi-Branch Knowledge & Custom Prompt Routing',
      'Full CRM & Webhook Integration',
      'DPDP Audit Trail & Request-Only Deletion Controls',
      'Standard (Mumbai S3) or Privacy (Transcript-Only) Mode',
      'Priority Onboarding: Mon–Fri 9 AM–7 PM IST (24h off-day)',
    ],
    highlight: false,
    cta: 'Get Agency Plan',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    badge: 'CUSTOM CAPACITY (5,000+ MINS)',
    priceMonthly: null,
    priceAnnual: null,
    outcomeFee: 'Custom Volume Tariff',
    minutes: '5,000+ mins/mo',
    agents: 'Custom Concurrent Channels',
    concurrent: 'BFSI 160-Series & Multi-DID Ready',
    desc: 'Custom inbound voice architecture for NBFCs, hospital networks, and multi-city operations (subject to DoT/TRAI KYC).',
    features: [
      'Custom Inbound Minute Buckets (5,000+ mins)',
      'Custom Parallel Channel Pools & BFSI 160 DID Support',
      'Multi-Region Indian AI Routing (Sarvam / Azure Central India)',
      'TRAI DLT, RBI Fair Practice & DPDP Governance',
      'Dedicated Onboarding Engineering',
      'Best-effort Telecom Carrier Availability (Zero SLA Penalties)',
    ],
    highlight: false,
    cta: 'Contact Enterprise Sales',
  },
];

const FAQS = [
  {
    q: 'Are there any per-booking outcome fees?',
    a: 'No. We eliminated ₹10–₹30 outcome fees. You pay a predictable monthly plan (₹2,999 Starter · ₹4,999 Growth · ₹12,999 Agency) plus transparent ₹8/min overage only if you exceed your included minutes.',
  },
  {
    q: 'Do you charge +18% GST on top?',
    a: 'No. KishnaxAI (MSME Registered) operates on inclusive pricing today — there is no hidden +18% GST surcharge added at checkout.',
  },
  {
    q: 'Can I keep my existing Airtel / Jio / Vi / BSNL mobile number?',
    a: 'Yes! With BYOC Conditional Call Forwarding (*61* / *67* / *62*), calls only route to your AI Forwarding Bridge Number when your staff is busy, unreachable, or misses a call.',
  },
  {
    q: 'What are your support hours & privacy options?',
    a: 'Automated AI reception runs 24×7. Human support & onboarding operate Mon–Fri, 9:00 AM – 7:00 PM IST with a 24-hour response window on weekends and off-days. You can toggle between Standard (2-yr Mumbai S3) and Privacy (Transcript-Only, zero audio storage) anytime.',
  },
  {
    q: 'Is there an uptime SLA refund guarantee?',
    a: 'KishnaxAI provides best-effort software delivery riding on licensed Indian telecom carriers, with proactive carrier outage monitoring and automatic WhatsApp alerts — without % uptime SLA refund guarantees.',
  },
];

export default function PricingPage() {
  const [annual, setAnnual] = useState(false);
  const [callsPerDay, setCallsPerDay] = useState(25);
  const [missedRate, setMissedRate] = useState(35);
  const [avgTicket, setAvgTicket] = useState(1500);
  const [openFaq, setOpenFaq] = useState(null);

  // ROI calculations
  const monthlyCalls = callsPerDay * 26;
  const missedCalls = Math.round(monthlyCalls * (missedRate / 100));
  const recoveredBookings = Math.round(missedCalls * 0.65);
  const recoveredRevenue = recoveredBookings * avgTicket;
  const cost = 4999;
  const netGain = recoveredRevenue - cost;
  const roi = (recoveredRevenue / cost).toFixed(1);

  // Break-even calculation (Day on which AI cost ₹4,999 is recovered)
  const dailyGain = recoveredRevenue / 26;
  const breakEvenDay = Math.min(26, Math.max(1, Math.ceil(cost / Math.max(1, dailyGain))));

  // Trajectory graph points (Day 1, 7, 14, 21, 28)
  const chartDays = [1, 7, 14, 21, 28];
  const maxVal = Math.max(recoveredRevenue * 1.15, cost * 2, 10000);

  // SVG dimensions for Trajectory Line Graph
  const svgW = 460;
  const svgH = 170;
  const padX = 40;
  const padY = 25;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const pointsGain = chartDays.map((day, idx) => {
    const x = padX + (idx / (chartDays.length - 1)) * plotW;
    const val = (day / 26) * recoveredRevenue;
    const y = padY + plotH - (val / maxVal) * plotH;
    return { x, y, val, day };
  });

  const pointsCost = chartDays.map((day, idx) => {
    const x = padX + (idx / (chartDays.length - 1)) * plotW;
    const y = padY + plotH - (cost / maxVal) * plotH;
    return { x, y, val: cost, day };
  });

  const pathGain = pointsGain.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`, '');
  const pathCost = pointsCost.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`, '');

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-900 font-sans selection:bg-slate-900 selection:text-white pb-24 relative overflow-hidden">
      {/* Background Precision Graph Paper Grid Lines & Ambient Glow */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#e2e8f040_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f040_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] pointer-events-none z-0" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[350px] bg-gradient-to-b from-emerald-100/60 via-teal-50/40 to-transparent blur-[140px] pointer-events-none z-0" />

      {/* Navigation Header */}
      <header className="sticky top-4 z-50 max-w-6xl mx-auto px-4 relative">
        <div className="flex items-center justify-between px-6 py-3.5 rounded-2xl bg-white/95 border-2 border-slate-200/90 backdrop-blur-2xl shadow-sm">
          <Link to="/"><Logo size={28} /></Link>
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <Link
              to="/demo"
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-mono text-[11px] font-bold border border-slate-300 transition-all shadow-sm"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
              <span>🎙️ SHOWCASE DEMO</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-emerald-500/20 text-emerald-800 border border-emerald-500/30">DEMO</span>
            </Link>
            <Link to="/features" className="hover:text-emerald-700 transition-colors">Features</Link>
            <Link to="/how-it-works" className="hover:text-emerald-700 transition-colors">How It Works</Link>
            <Link to="/pricing" className="text-emerald-700 font-bold">Pricing</Link>
            <Link to="/compare" className="hover:text-emerald-700 transition-colors">Compare</Link>
            <Link to="/compliance" className="hover:text-emerald-700 transition-colors">Compliance &amp; DPDP</Link>
            <Link to="/contact" className="hover:text-emerald-700 transition-colors">Contact</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100">
              Sign In
            </Link>
            <Link to="/signup" className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-md">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Header */}
      <section className="pt-16 pb-10 px-4 text-center max-w-4xl mx-auto space-y-4 relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
          <span>TRANSPARENT, FLAT-RATE TELEPHONY PRICING</span>
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-950 font-heading">
          Predictable Pricing. <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600">Massive ROI.</span>
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
          Pay a flat monthly fee with zero setup costs. Most Indian clinics and businesses recover their entire monthly subscription within the first 3 days.
        </p>

        {/* Monthly / Annual Toggle */}
        <div className="pt-4 flex items-center justify-center gap-3">
          <span className={`text-xs font-mono ${!annual ? 'text-slate-950 font-bold' : 'text-slate-500'}`}>Monthly</span>
          <button
            onClick={() => setAnnual(!annual)}
            className="w-12 h-6 rounded-full bg-slate-300 p-1 relative transition-colors"
          >
            <div className={`w-4 h-4 rounded-full bg-emerald-600 transition-transform ${annual ? 'translate-x-6' : ''}`} />
          </button>
          <span className={`text-xs font-mono flex items-center gap-1.5 ${annual ? 'text-slate-950 font-bold' : 'text-slate-500'}`}>
            <span>Annual</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-bold">
              10% OFF
            </span>
          </span>
        </div>
        <div className="text-xs font-mono text-emerald-700 pt-2">
          Inclusive Pricing (No hidden +18% GST surcharge) · Extra DID +₹499/mo · Extra Channel +₹299/mo
        </div>
      </section>

      {/* Pricing Cards Grid */}
      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-6 relative z-10">
        {TIERS.map((tier) => {
          const price = annual ? tier.priceAnnual : tier.priceMonthly;
          return (
            <div
              key={tier.id}
              className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all relative ${
                tier.highlight
                  ? 'bg-[#faf8f5] border-2 border-emerald-500 shadow-2xl scale-105 z-10'
                  : 'bg-white border-2 border-slate-200 hover:border-slate-400 shadow-sm'
              }`}
            >
              {tier.highlight && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#ede6d8] border border-[#d6c7b2] text-stone-900 font-mono text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                  Most Popular
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <div className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">{tier.badge}</div>
                  <h3 className="text-xl font-bold text-slate-950 font-heading mt-1">{tier.name}</h3>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl sm:text-4xl font-extrabold text-slate-950 font-mono">
                      {tier.id === 'enterprise' ? 'Custom' : `₹${price.toLocaleString('en-IN')}`}
                    </span>
                    {tier.id !== 'enterprise' && <span className="text-xs text-slate-500 font-mono">/mo</span>}
                  </div>
                  <div className="text-[11px] font-mono text-emerald-700 font-bold mt-1">{tier.outcomeFee}</div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{tier.desc}</p>

                <div className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-700">
                  <div className="font-mono text-[10px] uppercase text-slate-400 font-bold">What is included:</div>
                  {tier.features.map((f, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6">
                <Link
                  to={tier.id === 'enterprise' ? '/contact' : '/signup'}
                  className={`w-full py-3 rounded-xl text-xs font-bold font-mono transition-all flex items-center justify-center gap-2 ${
                    tier.highlight
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-bold shadow-md'
                      : 'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-300'
                  }`}
                >
                  <span>{tier.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive ROI Calculator with Dynamic Graph Line */}
      <section className="max-w-6xl mx-auto px-4 mt-24 relative z-10">
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-300 shadow-xl space-y-8">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
              <Calculator className="w-3.5 h-3.5" />
              <span>INTERACTIVE ROI SIMULATOR &amp; TRAJECTORY GRAPH</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-950 font-heading">
              Calculate Your Monthly Revenue Gain
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Adjust your daily volume below to see your break-even day and 30-day cumulative revenue trajectory graph line.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4">
            {/* Left Controls (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-600 font-bold">Daily Inbound Phone Calls</span>
                  <span className="text-slate-950 font-extrabold">{callsPerDay} calls/day</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="150"
                  value={callsPerDay}
                  onChange={(e) => setCallsPerDay(Number(e.target.value))}
                  className="w-full accent-slate-900 cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-600 font-bold">Estimated Missed Call Rate</span>
                  <span className="text-red-700 font-extrabold">{missedRate}% (Avg in India: 30-50%)</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="70"
                  value={missedRate}
                  onChange={(e) => setMissedRate(Number(e.target.value))}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-600 font-bold">Average Transaction / Booking Value</span>
                  <span className="text-cyan-700 font-extrabold">₹{avgTicket.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min="300"
                  max="15000"
                  step="100"
                  value={avgTicket}
                  onChange={(e) => setAvgTicket(Number(e.target.value))}
                  className="w-full accent-cyan-600 cursor-pointer"
                />
              </div>

              {/* Numerical Highlights */}
              <div className="grid grid-cols-2 gap-3 font-mono">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 text-[10px] uppercase font-bold">Missed Calls/Mo</div>
                  <div className="text-lg font-bold text-red-600 mt-1">{missedCalls} calls</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 text-[10px] uppercase font-bold">Recovered Bookings</div>
                  <div className="text-lg font-bold text-emerald-700 mt-1">{recoveredBookings} slots</div>
                </div>
              </div>
            </div>

            {/* Right: Dynamic Revenue Trajectory Graph Line (7 cols) */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <LineChart className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-mono font-bold text-slate-900 uppercase tracking-wider">
                    30-Day Cumulative Revenue Trajectory
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono">
                  <span className="flex items-center gap-1.5 text-emerald-700 font-bold">
                    <span className="w-2.5 h-1 bg-emerald-600 rounded-full" /> Recovered Revenue
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-500">
                    <span className="w-2.5 h-1 bg-slate-400 rounded-full border-t border-dashed" /> Plan Cost (₹4,999)
                  </span>
                </div>
              </div>

              {/* Dynamic SVG Graph Line */}
              <div className="relative bg-white rounded-xl border border-slate-200 p-2 overflow-hidden shadow-inner">
                <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 overflow-visible">
                  {/* Horizontal Grid Guidelines (Graph lines) */}
                  {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                    const y = padY + plotH * pct;
                    const val = Math.round(maxVal * (1 - pct));
                    return (
                      <g key={i}>
                        <line
                          x1={padX}
                          y1={y}
                          x2={svgW - padX}
                          y2={y}
                          stroke="#e2e8f0"
                          strokeDasharray={pct === 1 ? 'none' : '3 3'}
                          strokeWidth="1"
                        />
                        <text
                          x={padX - 6}
                          y={y + 3}
                          fontSize="9"
                          fill="#94a3b8"
                          textAnchor="end"
                          fontFamily="monospace"
                        >
                          ₹{(val / 1000).toFixed(0)}k
                        </text>
                      </g>
                    );
                  })}

                  {/* Plan Cost Baseline Line (Flat ₹4,999) */}
                  <path
                    d={pathCost}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />

                  {/* Recovered Revenue Trajectory Graph Curve (Emerald Glow) */}
                  <path
                    d={pathGain}
                    fill="none"
                    stroke="#059669"
                    strokeWidth="3"
                    strokeLinecap="round"
                    className="transition-all duration-300"
                  />

                  {/* Break-Even Marker Point */}
                  {breakEvenDay <= 26 && (
                    <g transform={`translate(${padX + ((breakEvenDay - 1) / 26) * plotW}, ${padY + plotH - (cost / maxVal) * plotH})`}>
                      <circle r="5" fill="#059669" stroke="#ffffff" strokeWidth="2" />
                      <text y="-8" fontSize="9" fontWeight="bold" fill="#059669" textAnchor="middle" fontFamily="monospace">
                        Break-even Day {breakEvenDay}
                      </text>
                    </g>
                  )}

                  {/* Data Points */}
                  {pointsGain.map((p, idx) => (
                    <g key={idx}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="4"
                        fill="#ffffff"
                        stroke="#059669"
                        strokeWidth="2.5"
                        className="hover:scale-125 transition-transform"
                      />
                      {/* X-axis Day labels */}
                      <text
                        x={p.x}
                        y={svgH - 6}
                        fontSize="9"
                        fill="#64748b"
                        textAnchor="middle"
                        fontFamily="monospace"
                      >
                        Day {p.day}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              {/* Bottom Financial Result Callout */}
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 font-mono shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-emerald-800 text-[11px] font-bold uppercase tracking-wider">
                    Net Monthly Gain After Software Cost
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-slate-950 mt-0.5">
                    +₹{netGain.toLocaleString('en-IN')}<span className="text-xs text-slate-600 font-normal"> / month</span>
                  </div>
                </div>
                <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-emerald-200 pt-2 sm:pt-0 sm:pl-4">
                  <div className="text-[11px] text-slate-600">Calculated ROI</div>
                  <div className="text-2xl font-bold text-emerald-700">{roi}x Return</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparent FAQ Accordion */}
      <section className="max-w-4xl mx-auto px-4 mt-24 space-y-6 relative z-10">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">Frequently Asked Pricing Questions</h2>
          <p className="text-xs sm:text-sm text-slate-600">Everything you need to know about our billing model.</p>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, i) => (
            <div
              key={i}
              className="rounded-2xl bg-white border-2 border-slate-200 overflow-hidden shadow-sm"
            >
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-sm text-slate-900"
              >
                <span>{faq.q}</span>
                <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${openFaq === i ? 'rotate-180 text-emerald-700' : ''}`} />
              </button>
              {openFaq === i && (
                <div className="px-5 pb-5 text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
