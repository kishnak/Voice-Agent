import VisitCalculator from '../components/VisitCalculator.jsx';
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
      'Internal appointment calendar',
      'Audio archiving disabled',
      'Optional WhatsApp updates with opt-in',
      'Support: Mon–Fri 9 AM–7 PM IST (24h off-day response)',
      'Written quote before activation',
    ],
    highlight: false,
    cta: 'Get Starter Plan',
  },
  {
    id: 'growth',
    name: 'Growth',
    badge: 'BUSY DESKS',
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
      'Calendar and optional contact export',
      'Opted-in WhatsApp reminders',
      'Transcript review',
      'Extra DID +₹499/mo · Extra Channel +₹299/mo',
      'Support: Mon–Fri 9 AM–7 PM IST (24h off-day response)',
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
      'Optional one-way CRM export',
      'Call notice and erasure review',
      'Partner branding and usage overview',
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
    concurrent: 'Carrier review required',
    desc: 'Custom inbound voice architecture for NBFCs, hospital networks, and multi-city operations (subject to DoT/TRAI KYC).',
    features: [
      'Custom Inbound Minute Buckets (5,000+ mins)',
      'Carrier eligibility review',
      'Processing region review',
      'Sector onboarding assessment',
      'Dedicated Onboarding Engineering',
      'Best-effort Telecom Carrier Availability (Zero SLA Penalties)',
    ],
    highlight: false,
    cta: 'Contact Enterprise Sales',
  },
];

const FAQS = [
  {q: 'Is there a booking fee?', a: 'The listed plans have no per-booking charge. Additional minutes, carrier services, messaging and connectors may incur charges. Review the itemised order before activation.'},
  {q: 'How do we check returns?', a: 'Use actual paid visits and comparable periods in the calculator. A booking alone does not establish revenue.'},
  {q: 'What must be connected?', a: 'Inbound calls require a supported carrier. WhatsApp needs a connected business number, permissions and approved templates for proactive updates.'},
  {q: 'Can we cancel?', a: 'Use the cancellation controls in Settings. Check your order for renewal, add-on and cancellation terms.'}
];
export default function PricingPage() {
  const [annual, setAnnual] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);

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
          Choose by inbound minutes and parallel calls. Confirm carrier availability and fees before activation.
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
          Extra DID +₹499/mo · Extra channel +₹299/mo · Check taxes and provider fees in your quote.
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
                  Growth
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

      <VisitCalculator />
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
