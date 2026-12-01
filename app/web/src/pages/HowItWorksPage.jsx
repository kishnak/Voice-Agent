import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Calendar,
  FileCode2,
  PhoneCall,
  CheckCircle2,
  Clock,
  ArrowRight,
  Play,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';

const STEPS = [
  {
    num: '01',
    title: 'Connect Your Calendar',
    time: '2 Minutes',
    desc: 'Select your scheduling tool (Google Calendar, Outlook, Zoho, Acuity, Calendly). KishnaxAI synchronizes in real time so your availability is always 100% accurate.',
    points: ['Zero manual data entry ever needed', 'Prevents double-bookings automatically', 'Configurable buffer times between appointments'],
    icon: Calendar,
  },
  {
    num: '02',
    title: 'Define Your Call Script & FAQs',
    time: '5 Minutes',
    desc: 'Choose from pre-built verified templates for Dental Clinics, Salons, Real Estate, Coaching, or Quick-Commerce — or customize questions, consultation fees, and clinic hours.',
    points: ['Pre-tuned for Indian accent code-switching', 'Instant price-list and doctor qualification RAG', 'Safe fallback to human doctor or receptionist'],
    icon: FileCode2,
  },
  {
    num: '03',
    title: 'Go Live with 24/7 Answering',
    time: '24 Hours',
    desc: 'Connect your business number or forward unanswered calls to your dedicated KishnaxAI telephony line. All incoming calls are answered instantly, appointments booked, and WhatsApp tickets sent.',
    points: ['No hardware or landline installation required', 'Keeps your existing business phone number', 'Instant daily summary reports sent to owner email'],
    icon: PhoneCall,
  },
];

const TIMELINE = [
  { day: 'Day 1', title: 'Onboarding & Business Discovery', desc: 'We configure your account, connect your calendar, and align on business policies and language preferences.' },
  { day: 'Day 2–3', title: 'Script & Knowledge Customization', desc: 'We fine-tune the conversational flow with your custom FAQs and test with sample simulated calls.' },
  { day: 'Day 4', title: 'Live Telephony Deployment', desc: 'Your AI agent goes live on your phone number. Incoming calls are answered within 1 second.' },
  { day: 'Week 1', title: 'Continuous Accuracy Optimization', desc: 'We review call logs and refine edge-case responses to maximize your appointment booking rate.' },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-900 selection:bg-emerald-200 selection:text-emerald-950 pb-24 relative overflow-hidden font-sans">
      {/* Background subtle grid & light glows */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#e2e8f030_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f030_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[350px] bg-gradient-to-b from-emerald-100/60 via-teal-50/40 to-transparent blur-[140px] pointer-events-none" />

      {/* Navigation Header */}
      <header className="sticky top-4 z-50 max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between px-6 py-3.5 rounded-2xl bg-white/90 border border-slate-200/80 backdrop-blur-2xl shadow-sm">
          <Link to="/"><Logo size={28} /></Link>
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <Link to="/features" className="hover:text-emerald-700 transition-colors">Features</Link>
            <Link to="/how-it-works" className="text-emerald-700 font-bold">How It Works</Link>
            <Link to="/pricing" className="hover:text-emerald-700 transition-colors">Pricing</Link>
            <Link to="/compliance" className="hover:text-emerald-700 transition-colors">Compliance & DPDP</Link>
            <Link to="/contact" className="hover:text-emerald-700 transition-colors">Contact</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors">
              Sign In
            </Link>
            <Link to="/signup" className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20">
              Start Free Trial
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-20 pb-12 px-4 text-center max-w-4xl mx-auto space-y-4 relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
          <span>ZERO HEADACHES • SIMPLE 3-STEP SETUP</span>
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-950 font-heading">
          Up and Running in <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600">Under 24 Hours</span>
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
          No complex coding or phone line modifications required. Connect your calendar, choose your template, and let AI handle every call.
        </p>
      </section>

      {/* 3 Main Steps */}
      <div className="max-w-6xl mx-auto px-4 space-y-8 mt-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm hover:shadow-xl hover:border-emerald-500/50 transition-all flex flex-col justify-between space-y-6 relative overflow-hidden group">
                <div className="space-y-4">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-3xl font-extrabold text-emerald-600">{s.num}</span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold">
                      {s.time}
                    </span>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-950 font-heading">{s.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                  <ul className="space-y-2 text-xs text-slate-700 pt-3 border-t border-slate-100">
                    {s.points.map((p, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

        {/* Visual Onboarding Timeline */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-8 mt-12">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">Onboarding Timeline</h2>
            <p className="text-xs sm:text-sm text-slate-600">From initial setup to ongoing revenue optimization.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
            {TIMELINE.map((t, idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 hover:border-slate-300 transition-colors">
                <div className="text-xs font-mono font-bold text-emerald-700 uppercase">{t.day}</div>
                <div className="font-bold text-slate-950 text-sm">{t.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 60-Second Walkthrough Video Script Visualizer */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-700">
              <Play className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 font-heading">The 60-Second Customer Experience</h2>
              <p className="text-xs text-slate-600">What happens when a customer calls your business with KishnaxAI enabled.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-emerald-700 font-bold">Scene 1: Instant 1s Pickup</div>
              <p className="text-slate-600 font-sans">
                &quot;Welcome to Dr. Sharma Clinic! How can I help you today?&quot; (Bilingual Hindi/English greeting).
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-cyan-700 font-bold">Scene 2: Real-Time Availability</div>
              <p className="text-slate-600 font-sans">
                Caller asks for Friday 5 PM. AI checks doctor roster and locks slot instantly.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-violet-700 font-bold">Scene 3: WhatsApp Confirmation</div>
              <p className="text-slate-600 font-sans">
                Call ends. Instant WhatsApp confirmation ticket dispatched with token &amp; location map.
              </p>
            </div>
          </div>
        </div>

        {/* BYOC Conditional Call Forwarding Manual & Owner FAQs */}
        <div className="p-8 sm:p-10 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                BYOC Keep-Your-Number Carrier Manual
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 font-heading mt-2">
                Airtel, Jio, Vi &amp; BSNL Conditional Forwarding Codes
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500">Zero SIM swap · Zero new signage</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 font-mono">
              <div className="font-bold text-slate-900">1. Forward When Unanswered / Busy / Offline</div>
              <div className="text-slate-700">Dial each USSD code from your business SIM (replace &lt;BRIDGE_DID&gt; with your VoiceLink Bridge Number):</div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1 text-emerald-800 font-bold">
                <div>No Answer: *61*&lt;BRIDGE_DID&gt;#</div>
                <div>Line Busy: *67*&lt;BRIDGE_DID&gt;#</div>
                <div>Unreachable / Switched Off: *62*&lt;BRIDGE_DID&gt;#</div>
                <div className="text-rose-700 pt-1">Turn Off Forwarding Anytime: ##002#</div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="font-bold text-amber-950 text-sm">2. Anti-Loop Safety Warning (NEVER Dial *21*)</div>
              <p className="text-amber-900 leading-relaxed">
                <strong>Never use *21* (Unconditional Forwarding)</strong> if your emergency Escalation Mobile is the same business SIM — this creates an infinite forwarding loop. KishnaxAI automatically blocks matching escalation and bridge numbers.
              </p>
              <p className="text-amber-900 leading-relaxed">
                <strong>Caller ID rule:</strong> Keep your AI Forwarding Bridge DID internal. Continue displaying your primary business number on Google Maps, Justdial, and prescriptions.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">Does AI answer 24×7?</div>
              <p className="text-slate-600">Yes. Automated inbound AI reception operates 24×7. Human onboarding &amp; support runs Mon–Fri, 9:00 AM – 7:00 PM IST (24h response on weekends/off-days).</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">What about privacy &amp; recordings?</div>
              <p className="text-slate-600">Frame-1 bilingual DPDP disclosure plays before AI turns. Clinics can also enable <strong>Privacy Mode</strong> (no audio stored; transcripts + 2-year telecom metadata only).</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">Are overages billed clearly?</div>
              <p className="text-slate-600">Included minutes are 300 (Starter), 800 (Growth), or 2,000 (Agency), with transparent ₹8/min overage and instant quota alerts.</p>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center p-12 rounded-3xl bg-gradient-to-br from-emerald-50 via-teal-50 to-slate-100 border-2 border-emerald-200/80 shadow-md space-y-4">
          <h2 className="text-3xl font-extrabold text-slate-950 font-heading">Start Winning Customer Calls Today</h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">Configure your AI receptionist in minutes and preview an interactive sample conversation first.</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/signup" className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20">
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/demo" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white border border-slate-300 text-slate-900 font-bold text-sm hover:bg-slate-50 transition-all">
              <Play className="w-4 h-4 text-emerald-600" />
              <span>Interactive Showcase Demo</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
