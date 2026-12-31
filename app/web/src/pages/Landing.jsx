import VisitCalculator from '../components/VisitCalculator.jsx';
import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import {
  PhoneCall,
  CalendarCheck,
  MessageSquare,
  ArrowRight,
  Check,
  Mic,
  Play,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  Languages,
  Target,
  Calculator,
  Building2,
  GraduationCap,
  Scissors,
  Stethoscope,
  ShoppingBag,
  Landmark,
  Shield,
  Radio,
  Menu,
  X,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';
import VoiceOrb from '../components/ui/VoiceOrb.jsx';
import AudioVisualizer from '../components/ui/AudioVisualizer.jsx';
import { speakAudition, stopAudition } from '../lib/voiceSynthesis.js';

// Industry Verticals Data
const VERTICALS = [
  {
    id: 'clinics',
    name: 'Clinics & Hospitals',
    icon: Stethoscope,
    badge: 'HEALTHCARE',
    accentBg: 'bg-blue-50 text-blue-700 border-blue-200',
    headline: 'Handle appointment requests without asking for symptoms', missedCost: 'General consultation', recoveryMonthly: 'Attended visits',
    points: ['Keep health and patient details out of FAQs', 'Test escalation when an answer is unclear', 'Review unresolved calls with the team'],
  },
  {
    id: 'salons',
    name: 'Salons & Spas',
    icon: Scissors,
    badge: 'BEAUTY & WELLNESS',
    accentBg: 'bg-rose-50 text-rose-700 border-rose-200',
    headline: 'Offer a time for a visit', missedCost: 'Salon appointment', recoveryMonthly: 'Paid visits',
    points: ['Confirm service length with staff', 'Test escalation when an answer is unclear', 'Review unresolved calls with the team'],
  },
  {
    id: 'realestate',
    name: 'Real Estate Agents',
    icon: Building2,
    badge: 'PROPERTY & BROKERAGE',
    accentBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    headline: 'Route property enquiries to the right person', missedCost: 'Viewing request', recoveryMonthly: 'Completed viewings',
    points: ['Keep property documents out of chat', 'Test escalation when an answer is unclear', 'Review unresolved calls with the team'],
  },
  {
    id: 'coaching',
    name: 'Coaching Institutes',
    icon: GraduationCap,
    badge: 'EDUCATION & EDTECH',
    accentBg: 'bg-amber-50 text-amber-800 border-amber-200',
    headline: 'Help adult learners plan a visit', missedCost: 'Course enquiry', recoveryMonthly: 'Attended meetings',
    points: ['Route requests involving children to staff', 'Test escalation when an answer is unclear', 'Review unresolved calls with the team'],
  },
  {
    id: 'qcommerce',
    name: 'Quick-Commerce & D2C',
    icon: ShoppingBag,
    badge: 'E-COMMERCE & D2C',
    accentBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    headline: 'Give shoppers a human contact', missedCost: 'Service enquiry', recoveryMonthly: 'Resolved enquiries',
    points: ['Keep payments and card details out of calls', 'Test escalation when an answer is unclear', 'Review unresolved calls with the team'],
  },
  {
    id: 'finance',
    name: 'NBFC & BFSI Support Desk',
    icon: Landmark,
    badge: 'BANKING & NBFC',
    accentBg: 'bg-blue-50 text-blue-700 border-blue-200',
    headline: 'Review sector requirements before any pilot', missedCost: 'Public branch hours', recoveryMonthly: 'Correct routing',
    points: ['Require approval before processing regulated data', 'Test escalation when an answer is unclear', 'Review unresolved calls with the team'],
  },
  {
    id: 'insurance',
    name: 'Insurance & Claims Desk',
    icon: Shield,
    badge: 'INSURANCE',
    accentBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    headline: 'Limit the desk to public information', missedCost: 'Office timings', recoveryMonthly: 'Staff handovers',
    points: ['Exclude claims, policy details and financial advice', 'Test escalation when an answer is unclear', 'Review unresolved calls with the team'],
  },
];

const DEMO_TURNS = [
  { role: 'caller', text: 'Hi, I would like to book a dental checkup with Dr. Meera tomorrow.' },
  {
    role: 'assistant',
    text: 'Hello! I would be happy to help. Dr. Meera has slots available tomorrow at 11:30 AM and 5:00 PM. Which one works better for you?',
  },
  { role: 'caller', text: '5:00 PM works great. Can you confirm the consultation charges?' },
  {
    role: 'assistant',
    text: 'The consultation is ₹500. Your appointment is booked for tomorrow at 5 PM. Ask our desk about optional WhatsApp reminders.',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    tag: 'ANSWER',
    title: 'Inbound AI reception',
    desc: 'Introduce the business and explain how the call is processed before handling the enquiry.',
    accentText: 'text-emerald-700',
    accentPill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    topBar: 'bg-emerald-600',
  },
  {
    num: '02',
    tag: 'CONVERT',
    title: 'Lead Qualification & FAQs',
    desc: 'Use business FAQs and surface high-priority leads for human review.',
    accentText: 'text-blue-700',
    accentPill: 'bg-blue-50 text-blue-800 border-blue-200',
    topBar: 'bg-blue-600',
  },
  {
    num: '03',
    tag: 'CLOSE',
    title: 'Calendar Slot Lock',
    desc: 'Check a shared IST calendar and reserve a free half-hour slot. External calendars stay separate.',
    accentText: 'text-indigo-700',
    accentPill: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    topBar: 'bg-indigo-600',
  },
  {
    num: '04',
    tag: 'FOLLOW-UP',
    title: 'Optional WhatsApp updates',
    desc: 'Queue opted-in updates on a connected account and review delivery failures at the desk.',
    accentText: 'text-amber-800',
    accentPill: 'bg-amber-50 text-amber-800 border-amber-200',
    topBar: 'bg-amber-600',
  },
];

const FEATURE_CARDS = [
  {
    icon: PhoneCall,
    title: 'Inbound receptionist',
    desc: 'Handle routine enquiries during busy hours and review missed calls with your team.',
    badgeStyle: 'bg-blue-50 border-blue-200 text-blue-700',
  },
  {
    icon: Languages,
    title: 'Hindi, English and Hinglish',
    desc: 'Test voice, accent and language switching with your own call scenarios.',
    badgeStyle: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
  {
    icon: CalendarCheck,
    title: 'A shared calendar',
    desc: 'View free slots, handle changes and track attendance with your reception staff.',
    badgeStyle: 'bg-indigo-50 border-indigo-200 text-indigo-700',
  },
  {
    icon: Target,
    title: 'Lead Qualification (HOT / WARM)',
    desc: 'Automated intent scoring and structured call notes so your team prioritizes ready-to-book customers first.',
    badgeStyle: 'bg-amber-50 border-amber-200 text-amber-800',
  },
  {
    icon: MessageSquare,
    title: 'WhatsApp Business Platform',
    desc: 'Connect an authorised number for FAQ replies, opt-in updates and handover requests.',
    badgeStyle: 'bg-rose-50 border-rose-200 text-rose-700',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy controls',
    desc: 'Review processing locations, notice records and erasure requests before going live.',
    badgeStyle: 'bg-slate-100 border-slate-300 text-slate-800',
  },
];

const DEMO_STATUS_STYLES = {
  idle: 'bg-slate-100 text-slate-700 border-slate-200',
  listening: 'bg-blue-50 text-blue-800 border-blue-200',
  thinking: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  speaking: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

export default function Landing() {
  const [selectedVertical, setSelectedVertical] = useState(VERTICALS[0]);
  const [annualPricing, setAnnualPricing] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);


  // Live Demo Player State
  const [demoStep, setDemoStep] = useState(0);
  const [demoState, setDemoState] = useState('idle'); // 'idle' | 'speaking' | 'listening' | 'thinking'
  const [demoActive, setDemoActive] = useState(false);
  const [whatsappSent, setWhatsappSent] = useState(false);
  const timersRef = useRef([]);

  const clearDemoTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    return () => {
      clearDemoTimers();
      stopAudition();
    };
  }, []);


  const scheduleDemoTimeout = (fn, delay) => {
    const id = setTimeout(fn, delay);
    timersRef.current.push(id);
  };

  const runDemoTurn = (step) => {
    if (step >= DEMO_TURNS.length) {
      setDemoState('idle');
      setWhatsappSent(true);
      return;
    }
    const turn = DEMO_TURNS[step];
    if (turn.role === 'caller') {
      setDemoState('listening');
      scheduleDemoTimeout(() => {
        setDemoStep(step + 1);
        setDemoState('thinking');
        scheduleDemoTimeout(() => runDemoTurn(step + 1), 650);
      }, 1400);
    } else {
      setDemoState('speaking');
      let finished = false;
      const maxWaitMs = Math.max(15000, turn.text.length * 140);
      const fallbackId = setTimeout(() => {
        if (!finished) advance();
      }, maxWaitMs);
      timersRef.current.push(fallbackId);

      const advance = () => {
        if (finished) return;
        finished = true;
        clearTimeout(fallbackId);
        setDemoState('idle');
        if (step + 1 < DEMO_TURNS.length) {
          scheduleDemoTimeout(() => runDemoTurn(step + 1), 650);
        } else {
          setWhatsappSent(true);
        }
      };

      speakAudition({
        voiceId: 'sarvam_bulbul_v2',
        staticSampleKey: `landing/turn-${step}`,
        text: turn.text,
        speechPace: 0.98,
        onEnd: advance,
        onError: advance,
      });
    }
  };

  const startInteractiveDemo = () => {
    clearDemoTimers();
    setDemoActive(true);
    setWhatsappSent(false);
    setDemoStep(1);
    setDemoState('thinking');
    scheduleDemoTimeout(() => runDemoTurn(1), 450);
  };

  const resetInteractiveDemo = () => {
    clearDemoTimers();
    stopAudition();
    setDemoActive(false);
    setDemoStep(0);
    setDemoState('idle');
    setWhatsappSent(false);
  };

  const scrollToDemo = () => {
    const el = document.getElementById('demo');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans antialiased selection:bg-blue-600 selection:text-white">
        <style>{`
          @media (forced-colors: active) {
            a:focus-visible,
            button:focus-visible,
            input:focus-visible {
              outline: 2px solid Highlight !important;
              outline-offset: 2px !important;
            }
          }
        `}</style>

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
        >
          Skip to main content
        </a>

        {/* Full-Bleed Sticky Translucent Navigation */}
        <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-slate-200/80">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
            <Link to="/" className={`shrink-0 rounded-lg scale-90 sm:scale-100 origin-left ${FOCUS_RING}`}>
              <Logo size={24} />
            </Link>

            <nav aria-label="Primary" className="hidden xl:flex items-center gap-5 text-xs font-semibold text-slate-600">
              <Link
                to="/demo"
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100/80 text-blue-800 border border-blue-200 font-mono text-[11px] font-bold whitespace-nowrap transition-colors ${FOCUS_RING}`}
              >
                <Radio className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Showcase Demo</span>
                <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[9px] font-extrabold leading-none">
                  DEMO
                </span>
              </Link>
              <Link to="/features" className={`whitespace-nowrap hover:text-slate-950 transition-colors rounded ${FOCUS_RING}`}>
                Features
              </Link>
              <a href="#problem" className={`whitespace-nowrap hover:text-slate-950 transition-colors rounded ${FOCUS_RING}`}>
                Industries
              </a>
              <a href="#calculator" className={`whitespace-nowrap hover:text-slate-950 transition-colors rounded ${FOCUS_RING}`}>
                ROI Calculator
              </a>
              <Link to="/pricing" className={`whitespace-nowrap hover:text-slate-950 transition-colors rounded ${FOCUS_RING}`}>
                Pricing
              </Link>
              <Link to="/compare" className={`whitespace-nowrap hover:text-slate-950 transition-colors rounded ${FOCUS_RING}`}>
                Compare
              </Link>
              <Link to="/compliance" className={`whitespace-nowrap hover:text-slate-950 transition-colors rounded ${FOCUS_RING}`}>
                Compliance
              </Link>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <Link
                to="/login"
                className={`hidden sm:inline-flex px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 whitespace-nowrap transition-colors ${FOCUS_RING}`}
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className={`px-3 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap shadow-xs transition-colors ${FOCUS_RING}`}
              >
                Create Account
              </Link>
              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className={`xl:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                {mobileMenuOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Menu className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              aria-label="Mobile navigation"
              className="xl:hidden border-t border-slate-200 bg-white px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold text-slate-700"
            >
              <Link to="/demo" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[11px] font-bold">
                Showcase Demo
              </Link>
              <Link to="/features" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-slate-50">Features</Link>
              <a href="#problem" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-slate-50">Industries</a>
              <a href="#calculator" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-slate-50">ROI Calculator</a>
              <Link to="/pricing" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-slate-50">Pricing</Link>
              <Link to="/compare" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-slate-50">Compare</Link>
              <Link to="/compliance" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-slate-50">Compliance</Link>
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="sm:hidden px-3 py-2 rounded-lg hover:bg-slate-50 text-slate-900">Sign In</Link>
            </nav>
          )}
        </header>

        <main id="main-content" className="relative">
          {/* ===================================================================== */}
          {/* SECTION 1: ASYMMETRIC ABOVE-THE-FOLD HERO + LIVE TELEPHONY SIMULATOR  */}
          {/* ===================================================================== */}
          <section
            aria-labelledby="hero-heading"
            className="relative bg-white border-b border-slate-200/80 overflow-x-clip"
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(ellipse 70% 55% at 80% 0%, rgba(37, 99, 235, 0.08), transparent 65%), radial-gradient(ellipse 55% 45% at 15% 10%, rgba(16, 185, 129, 0.06), transparent 60%)',
              }}
            />

            <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-10 sm:pb-14 lg:pt-14 lg:pb-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                {/* Left Column: Value Proposition */}
                <div className="lg:col-span-6 min-w-0 space-y-5 sm:space-y-6 text-left">
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35 }}
                    className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] sm:text-[11px] font-mono font-bold text-blue-800 max-w-full"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    <span>INBOUND RECEPTION • HINDI + ENGLISH</span>
                  </motion.div>

                  <motion.h1
                    id="hero-heading"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.06 }}
                    className="text-3xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-slate-950 font-heading leading-[1.08]"
                  >
                    Stop Losing Calls.
                    <br />
                    Start Winning <span className="text-blue-600">Customers.</span>
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.12 }}
                    className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl"
                  >
                    Answer routine questions in Hindi or English, book appointments and give staff a clear list of calls to review.
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.18 }}
                    className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1"
                  >
                    <Link
                      to="/signup"
                      className={`inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-colors whitespace-nowrap ${FOCUS_RING}`}
                    >
                      <span>Get Started</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>

                    <Link
                      to="/demo"
                      className={`inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm border border-slate-300 shadow-xs transition-colors whitespace-nowrap ${FOCUS_RING}`}
                    >
                      <Mic className="w-4 h-4 text-blue-600" aria-hidden="true" />
                      <span>Preview Call Showcase</span>
                    </Link>

                    <a
                      href="#how-it-works"
                      className={`inline-flex items-center justify-center px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-950 whitespace-nowrap transition-colors ${FOCUS_RING}`}
                    >
                      See How It Works
                    </a>
                  </motion.div>

                  {/* Metrics Proof Strip */}
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200/80 font-mono">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <dt className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">Call type</dt>
                      <dd className="text-base font-extrabold text-slate-950 tabular-nums mt-0.5">Inbound</dd>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                      <dt className="text-[10px] uppercase tracking-wide text-emerald-800 font-semibold">Languages</dt>
                      <dd className="text-base font-extrabold text-emerald-800 mt-0.5">Hindi + English</dd>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                      <dt className="text-[10px] uppercase tracking-wide text-amber-800 font-semibold">Calendar</dt>
                      <dd className="text-base font-extrabold text-amber-900 tabular-nums mt-0.5">IST slots</dd>
                    </div>
                    <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80">
                      <dt className="text-[10px] uppercase tracking-wide text-indigo-800 font-semibold">Follow-up</dt>
                      <dd className="text-base font-extrabold text-indigo-900 mt-0.5">Opt-in</dd>
                    </div>
                  </dl>
                </div>

                {/* Right Column: Live Interactive Telephony Simulator */}
                <div id="demo" className="lg:col-span-6 min-w-0">
                  <div className="rounded-2xl bg-white border border-slate-200 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.12)] overflow-hidden">
                    {/* Simulator Window Chrome */}
                    <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
                        <span className="font-mono text-[11px] font-bold text-slate-900 uppercase tracking-wider truncate">
                          Live Telephony Simulator
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-600 font-semibold shrink-0">
                        Dr. Meera Clinic Desk
                      </span>
                    </div>

                    <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
                      {/* Voice Orb + Equalizer Deck */}
                      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="shrink-0">
                            <VoiceOrb state={demoState} size={84} />
                          </div>
                          <div className="space-y-1 text-left min-w-0">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-mono text-[10px] font-bold uppercase tracking-wider ${
                                DEMO_STATUS_STYLES[demoState] || DEMO_STATUS_STYLES.idle
                              }`}
                            >
                              Status: {demoState}
                            </span>
                            <div className="text-xs font-semibold text-slate-800">
                              Inbound AI Receptionist
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              en-IN / Hinglish • Slot Lock
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center w-full sm:w-auto sm:ml-auto">
                          {!demoActive ? (
                            <button
                              type="button"
                              onClick={startInteractiveDemo}
                              className={`w-full sm:w-auto px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs font-mono inline-flex items-center justify-center gap-2 transition-colors shadow-xs whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                              <span>Play Call Simulation</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={resetInteractiveDemo}
                              className={`w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-bold font-mono text-xs inline-flex items-center justify-center gap-1.5 transition-colors border border-slate-300 whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reset Demo</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Real-time Audio Waveform */}
                      <AudioVisualizer
                        active={demoState !== 'idle'}
                        mode={demoState}
                        barCount={24}
                        dark={false}
                      />

                      {/* Conversation Transcript */}
                      <div
                        className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 h-44 overflow-y-auto space-y-2.5"
                        aria-live="polite"
                        aria-label="Live simulated call transcript"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 uppercase font-bold tracking-wider">
                          <span>Sample transcript</span>
                          <span className="tabular-nums">{demoStep + 1} / {DEMO_TURNS.length} turns</span>
                        </div>
                        {DEMO_TURNS.slice(0, demoStep + 1).map((turn, i) => (
                          <div
                            key={i}
                            className={`p-3 rounded-xl max-w-[90%] text-xs leading-relaxed ${
                              turn.role === 'caller'
                                ? 'ml-auto bg-blue-50 text-slate-900 border border-blue-200 rounded-br-xs font-medium'
                                : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-2xs'
                            }`}
                          >
                            <div
                              className={`text-[9px] font-mono uppercase font-bold mb-1 ${
                                turn.role === 'caller' ? 'text-blue-700' : 'text-emerald-700'
                              }`}
                            >
                              {turn.role === 'caller' ? 'Caller (Patient)' : 'AI Receptionist'}
                            </div>
                            <div>{turn.text}</div>
                          </div>
                        ))}
                      </div>

                      {/* WhatsApp Dispatch Confirmation */}
                      {whatsappSent ? (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MessageSquare className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              <strong>WhatsApp Confirmed:</strong> Token #14 sent to +91 98765 43210
                            </span>
                          </div>
                          <span className="font-mono text-[10px] bg-emerald-700 text-white font-bold px-2 py-0.5 rounded shrink-0">
                            SIMULATION
                          </span>
                        </motion.div>
                      ) : (
                        <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-[11px] font-mono text-slate-600">
                          <span>Press Play Call Simulation to hear audio &amp; calendar lock</span>
                          <button
                            type="button"
                            onClick={scrollToDemo}
                            className="sr-only"
                          >
                            Focus simulator
                          </button>
                          <span className="text-blue-700 font-bold">Ready</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ===================================================================== */}
          {/* SECTION 2: THE PROBLEM & INDUSTRY VERTICALS                           */}
          {/* ===================================================================== */}
          <section id="problem" aria-labelledby="problem-heading" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto space-y-10">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-mono font-bold uppercase tracking-wider">
                <span>The Call That Got Away</span>
              </div>
              <h2 id="problem-heading" className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 font-heading tracking-tight">
                What happens after a missed call?
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Start with a single desk. Track each enquiry through booking, attendance and payment.
              </p>
            </div>

            {/* Industry Vertical Selector Tabs */}
            <div className="space-y-6">
              <div
                role="tablist"
                aria-label="Select business industry"
                className="flex flex-wrap items-center gap-2 justify-start sm:justify-center"
              >
                {VERTICALS.map((v) => {
                  const Icon = v.icon;
                  const active = selectedVertical.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedVertical(v)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${FOCUS_RING} ${
                        active
                          ? 'bg-blue-600 text-white shadow-xs border border-blue-600'
                          : 'bg-white text-slate-700 hover:text-slate-950 hover:bg-slate-50 border border-slate-200'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} aria-hidden="true" />
                      <span>{v.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Industry Panel */}
              <div
                role="tabpanel"
                aria-label={selectedVertical.name}
                className="p-6 sm:p-10 rounded-2xl bg-white border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              >
                <div className="lg:col-span-6 space-y-5">
                  <span
                    className={`inline-block px-3 py-1 rounded-full border font-mono text-[10px] font-bold uppercase tracking-wider ${selectedVertical.accentBg}`}
                  >
                    {selectedVertical.badge}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-bold text-slate-950 font-heading leading-tight">
                    {selectedVertical.headline}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950">
                      <span className="block text-[10px] uppercase text-rose-800 font-bold">Enquiry type</span>
                      <span className="font-bold text-sm tabular-nums mt-0.5 block">{selectedVertical.missedCost}</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                      <span className="block text-[10px] uppercase text-emerald-800 font-bold">What to measure</span>
                      <span className="font-bold text-sm tabular-nums mt-0.5 block">{selectedVertical.recoveryMonthly}</span>
                    </div>
                  </div>
                </div>

                {/* Key Capabilities Checklist */}
                <div className="lg:col-span-6 p-6 sm:p-7 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="text-xs font-mono uppercase tracking-wider font-bold text-slate-500">
                    Suggested pilot checks
                  </div>
                  <ul className="space-y-3 text-sm text-slate-700">
                    {selectedVertical.points.map((p, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" aria-hidden="true" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-3">
                    <Link
                      to="/demo"
                      className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold text-blue-700 hover:text-blue-800 ${FOCUS_RING}`}
                    >
                      <span>Hear a sample call</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ===================================================================== */}
          {/* SECTION 3: ONE AI. FOUR JOBS. ZERO MISSED OPPORTUNITIES.              */}
          {/* ===================================================================== */}
          <section id="how-it-works" aria-labelledby="workflow-heading" className="py-20 px-4 sm:px-6 bg-white border-y border-slate-200/80">
            <div className="max-w-6xl mx-auto space-y-12">
              <div className="text-center max-w-2xl mx-auto space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-mono font-bold uppercase tracking-wider">
                  <span>Enquiry workflow</span>
                </div>
                <h2 id="workflow-heading" className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 font-heading tracking-tight">
                  One AI. Four Jobs.
                  <br />
                  <span className="text-blue-600">One shared desk.</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-600">
                  Follow one enquiry from the first ring to a staff review.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {WORKFLOW_STEPS.map((step) => (
                  <div
                    key={step.num}
                    className="rounded-2xl bg-[#f8fafc] border border-slate-200 overflow-hidden flex flex-col justify-between"
                  >
                    <div className={`h-1 w-full ${step.topBar}`} />
                    <div className="p-6 space-y-3.5">
                      <div className="flex items-center justify-between font-mono">
                        <span className={`text-2xl font-extrabold tabular-nums ${step.accentText}`}>{step.num}</span>
                        <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${step.accentPill}`}>
                          {step.tag}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-950 font-heading leading-snug">{step.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ===================================================================== */}
          {/* SECTION 4: INTERACTIVE REVENUE RECOVERY CALCULATOR                    */}
          {/* ===================================================================== */}
          <VisitCalculator />

          {/* ===================================================================== */}
          {/* SECTION 5: CORE FEATURES ARCHITECTURAL GRID                           */}
          {/* ===================================================================== */}
          <section id="features" aria-labelledby="features-heading" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-mono font-bold uppercase tracking-wider">
                <span>Engineered for Telephony Accuracy</span>
              </div>
              <h2 id="features-heading" className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 font-heading tracking-tight">
                Features Built For Indian SMBs
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Test a busy slot, a missed call and a handover before launching.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all space-y-3.5"
                  >
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${card.badgeStyle}`}>
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-slate-950 font-heading">{card.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="text-center">
              <Link
                to="/features"
                className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold text-blue-700 hover:text-blue-900 underline underline-offset-4 rounded ${FOCUS_RING}`}
              >
                <span>Explore complete technical features breakdown</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* ===================================================================== */}
          {/* SECTION 6: TRANSPARENT PRICING                                        */}
          {/* ===================================================================== */}
          <section id="pricing" aria-labelledby="pricing-heading" className="py-20 px-4 sm:px-6 bg-white border-t border-slate-200/80">
            <div className="max-w-7xl mx-auto space-y-12">
              <div className="text-center max-w-2xl mx-auto space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-800 text-[11px] font-mono font-bold uppercase tracking-wider">
                  <span>Plans</span>
                </div>
                <h2 id="pricing-heading" className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 font-heading tracking-tight">
                  Simple Pricing. No Surprises.
                </h2>
                <p className="text-sm sm:text-base text-slate-600">
                  Plan for inbound minutes, overages and any connected provider fees.
                </p>

                {/* Accessible Annual / Monthly Switch */}
                <div className="pt-4 flex items-center justify-center gap-3">
                  <span className={`text-xs font-mono ${!annualPricing ? 'text-slate-950 font-bold' : 'text-slate-500'}`}>
                    Monthly
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={annualPricing}
                    aria-label="Toggle annual billing discount"
                    onClick={() => setAnnualPricing((prev) => !prev)}
                    className={`w-12 h-6 rounded-full p-1 relative transition-colors cursor-pointer ${
                      annualPricing ? 'bg-blue-600' : 'bg-slate-300'
                    } ${FOCUS_RING}`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        annualPricing ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span className={`text-xs font-mono flex items-center gap-1.5 ${annualPricing ? 'text-slate-950 font-bold' : 'text-slate-500'}`}>
                    <span>Annual</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                      10% OFF
                    </span>
                  </span>
                </div>
                <div className="text-xs font-mono text-emerald-800 mt-3">
                  Extra DID +₹499/mo · Extra channel +₹299/mo · Check taxes and messaging fees in your quote.
                </div>
              </div>

              {/* 4 Tiers */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
                {/* Starter */}
                <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">Solo &amp; Boutique</span>
                    <h3 className="text-xl font-bold text-slate-950 font-heading">Starter</h3>
                    <div className="text-3xl font-extrabold text-slate-950 font-mono tabular-nums">
                      {annualPricing ? '₹2,699' : '₹2,999'}
                      <span className="text-xs text-slate-500 font-mono">/mo</span>
                    </div>
                    <div className="text-xs font-mono text-emerald-800 font-bold">₹8/min overage · Zero booking fee</div>
                    <p className="text-xs text-slate-600">For solo clinics &amp; salons keeping their existing Airtel/Jio/Vi/BSNL number via BYOC.</p>
                    <ul className="space-y-2.5 text-xs text-slate-700 pt-3 border-t border-slate-200">
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> 300 Inbound Minutes / mo</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> 1 Channel + 1 Bridge DID (BYOC)</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Internal calendar and optional WhatsApp</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Audio archiving disabled</li>
                    </ul>
                  </div>
                  <Link
                    to="/signup"
                    className={`w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs font-mono text-center border border-slate-300 transition-colors ${FOCUS_RING}`}
                  >
                    Start Setup
                  </Link>
                </div>

                {/* Growth (Highlighted in Cobalt) */}
                <div className="p-6 rounded-2xl bg-white border-2 border-blue-600 ring-4 ring-blue-600/10 shadow-md flex flex-col justify-between space-y-6 relative">
                  <div className="absolute -top-3 left-6 px-3 py-0.5 rounded-full bg-blue-600 text-white font-mono text-[10px] font-bold uppercase tracking-wider shadow-xs">
                    Growth plan
                  </div>
                  <div className="space-y-4">
                    <span className="text-[10px] font-mono font-bold text-blue-700 uppercase tracking-wider">Best Value For SMBs</span>
                    <h3 className="text-xl font-bold text-slate-950 font-heading">Growth</h3>
                    <div className="text-3xl font-extrabold text-slate-950 font-mono tabular-nums">
                      {annualPricing ? '₹4,499' : '₹4,999'}
                      <span className="text-xs text-slate-500 font-mono">/mo</span>
                    </div>
                    <div className="text-xs font-mono text-emerald-800 font-bold">₹8/min overage · Zero booking fee</div>
                    <p className="text-xs text-slate-600">For busy clinics, salons &amp; academies needing 2 concurrent voice channels.</p>
                    <ul className="space-y-2.5 text-xs text-slate-800 pt-3 border-t border-slate-200 font-medium">
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" /> 800 Inbound Minutes / mo</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" /> 2 Channels + 1 Dedicated DID</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" /> Calendar + optional CRM export</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" /> Opt-in WhatsApp templates</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" /> Support: Mon–Fri 9 AM–7 PM IST</li>
                    </ul>
                  </div>
                  <Link
                    to="/signup"
                    className={`w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs font-mono text-center shadow-xs transition-colors ${FOCUS_RING}`}
                  >
                    Choose Growth
                  </Link>
                </div>

                {/* Agency */}
                <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">Multi-Branch</span>
                    <h3 className="text-xl font-bold text-slate-950 font-heading">Agency</h3>
                    <div className="text-3xl font-extrabold text-slate-950 font-mono tabular-nums">
                      {annualPricing ? '₹11,699' : '₹12,999'}
                      <span className="text-xs text-slate-500 font-mono">/mo</span>
                    </div>
                    <div className="text-xs font-mono text-emerald-800 font-bold">₹8/min overage · Zero booking fee</div>
                    <p className="text-xs text-slate-600">For hospital chains, coaching centers &amp; multi-branch desks.</p>
                    <ul className="space-y-2.5 text-xs text-slate-700 pt-3 border-t border-slate-200">
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> 2,000 Inbound Minutes / mo</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> 4 Concurrent Channels Included</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> 2 Dedicated DID Numbers</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Custom scripts and call review</li>
                    </ul>
                  </div>
                  <Link
                    to="/signup"
                    className={`w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs font-mono text-center border border-slate-300 transition-colors ${FOCUS_RING}`}
                  >
                    Choose Agency
                  </Link>
                </div>

                {/* Enterprise */}
                <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">Custom Capacity</span>
                    <h3 className="text-xl font-bold text-slate-950 font-heading">Enterprise</h3>
                    <div className="text-3xl font-extrabold text-slate-950 font-mono">Custom</div>
                    <div className="text-xs font-mono text-slate-600 font-semibold tabular-nums">5,000+ inbound mins/mo</div>
                    <p className="text-xs text-slate-600">For BFSI entities, multi-city clinics, and regulated institutions.</p>
                    <ul className="space-y-2.5 text-xs text-slate-700 pt-3 border-t border-slate-200">
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Custom Channels &amp; Minute Pools</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Carrier and sector review required</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Best-Effort Carrier Architecture</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Mon–Fri 9 AM–7 PM IST Onboarding</li>
                    </ul>
                  </div>
                  <Link
                    to="/contact"
                    className={`w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs font-mono text-center border border-slate-300 transition-colors ${FOCUS_RING}`}
                  >
                    Contact Sales
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* ===================================================================== */}
          {/* SECTION 7: HIGH-CONTRAST STUDIO CTA ANCHOR BAND                       */}
          {/* ===================================================================== */}
          <section aria-labelledby="cta-heading" className="py-16 px-4 sm:px-6 max-w-5xl mx-auto">
            <div className="relative rounded-3xl bg-slate-950 text-white p-8 sm:p-12 border border-slate-800 shadow-xl overflow-hidden text-center space-y-5">
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(ellipse 60% 60% at 20% 0%, rgba(37, 99, 235, 0.25), transparent 60%), radial-gradient(ellipse 60% 60% at 85% 100%, rgba(16, 185, 129, 0.16), transparent 60%)',
                }}
              />
              <div className="relative space-y-4">
                <h2 id="cta-heading" className="text-3xl sm:text-4xl font-extrabold text-white font-heading tracking-tight">
                  Put your front desk to the test
                </h2>
                <p className="text-sm text-slate-300 max-w-lg mx-auto">
                  Try a sample enquiry. Live use requires a carrier, approved processing locations and business verification.
                </p>
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                  <Link
                    to="/signup"
                    className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs font-mono shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    Create Account
                  </Link>
                  <Link
                    to="/demo"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs font-mono border border-white/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <Mic className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Interactive Showcase Demo</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* ===================================================================== */}
        {/* SECTION 8: COMPLETE FOOTER                                            */}
        {/* ===================================================================== */}
        <footer className="border-t border-slate-200 pt-16 pb-12 bg-white text-xs font-sans text-slate-600">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-2 md:grid-cols-6 gap-8 mb-12">
            {/* Col 1 */}
            <div className="col-span-2 space-y-4">
              <Logo size={26} />
              <p className="text-slate-600 leading-relaxed max-w-sm">
                KishnaxAI helps Indian businesses manage incoming calls and appointments.
              </p>
            </div>

            {/* Col 2 */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-900 font-bold">Product</div>
              <ul className="space-y-2 font-medium">
                <li><Link to="/features" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Features</Link></li>
                <li><Link to="/how-it-works" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>How It Works</Link></li>
                <li><Link to="/pricing" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Pricing &amp; ROI</Link></li>
                <li><Link to="/compare" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Competitor Benchmark</Link></li>
                <li><Link to="/demo" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Showcase Demo</Link></li>
              </ul>
            </div>

            {/* Col 3: COMPARE */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-900 font-bold">Compare</div>
              <ul className="space-y-1.5 font-medium text-[11px]">
                <li><Link to="/compare/myoperator" className={`text-blue-700 font-bold hover:underline rounded ${FOCUS_RING}`}>KishnaxAI vs MyOperator</Link></li>
                <li><Link to="/compare/exotel" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Exotel</Link></li>
                <li><Link to="/compare/wati" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Wati</Link></li>
                <li><Link to="/compare/gallabox" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Gallabox</Link></li>
                <li><Link to="/compare/knowlarity" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Knowlarity</Link></li>
                <li><Link to="/compare/interakt" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Interakt</Link></li>
                <li><Link to="/compare/tata-tele" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Tata Tele</Link></li>
                <li><Link to="/compare/phone-com" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Phone.com</Link></li>
                <li><Link to="/compare/ozonetel" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Ozonetel</Link></li>
                <li><Link to="/compare/grasshopper" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs Grasshopper</Link></li>
                <li><Link to="/compare/elevenlabs" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>KishnaxAI vs ElevenLabs</Link></li>
              </ul>
            </div>

            {/* Col 4 */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-900 font-bold">Compliance</div>
              <ul className="space-y-2 font-medium">
                <li><Link to="/compliance" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>DPDP Act 2023</Link></li>
                <li><Link to="/compliance" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Sector review</Link></li>
                <li><Link to="/compliance" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>TRAI DLT &amp; DND</Link></li>
                <li><Link to="/privacy" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Privacy Policy</Link></li>
                <li><Link to="/terms" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Terms of Service</Link></li>
              </ul>
            </div>

            {/* Col 5 */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-900 font-bold">Company &amp; Support</div>
              <ul className="space-y-2 font-medium">
                <li><Link to="/contact" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>Contact Us</Link></li>
                <li><a href="mailto:support@kishnaxai.in" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>support@kishnaxai.in</a></li>
                <li><a href="mailto:dpo@kishnaxai.in" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>dpo@kishnaxai.in (DPO)</a></li>
                <li><a href="mailto:sales@kishnaxai.in" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>sales@kishnaxai.in</a></li>
              </ul>
            </div>
          </div>

          <div className="max-w-6xl mx-auto px-4 sm:px-6 border-t border-slate-200 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-mono text-slate-500">
            <div>© 2026 KishnaxAI (MSME Registered). All rights reserved.</div>
            <div className="flex items-center gap-4">
              <Link to="/privacy" className={`hover:text-slate-900 rounded ${FOCUS_RING}`}>Privacy Policy</Link>
              <span>•</span>
              <Link to="/terms" className={`hover:text-slate-900 rounded ${FOCUS_RING}`}>Terms</Link>
              <span>•</span>
              <Link to="/compliance" className={`hover:text-slate-900 rounded ${FOCUS_RING}`}>Data rights</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
