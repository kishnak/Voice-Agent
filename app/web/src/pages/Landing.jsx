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
  Quote,
  Radio,
  Star,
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
    headline: 'Fill 30% More Appointment Slots & Stop Losing Patient Calls',
    missedCost: '₹2,000–₹5,000 lost per missed call',
    recoveryMonthly: '₹60,000–₹150,000 / month gain',
    points: [
      'Empty consultation slots due to missed patient calls eliminated',
      'Automated WhatsApp appointment reminders cut no-shows by 40%',
      'Saves 2 hours/day of receptionist manual follow-up phone time',
      '100% DPDP Act 2023 compliant patient data confidentiality',
    ],
    testimonial: {
      quote:
        'We were losing 30–40 patient calls a day during surgery hours. The AI now answers instantly, books the slot, and sends WhatsApp confirmation. We added 4 slots a day — that is ₹2 lakh extra revenue every month.',
      author: 'Dr. Priya Sharma',
      title: 'Delhi Dental Clinic',
      rating: '4.8 Google Rating',
    },
  },
  {
    id: 'salons',
    name: 'Salons & Spas',
    icon: Scissors,
    badge: 'BEAUTY & WELLNESS',
    accentBg: 'bg-rose-50 text-rose-700 border-rose-200',
    headline: 'Never Miss a Booking During Peak Weekend Styling Hours',
    missedCost: '₹500–₹2,000 lost per missed call',
    recoveryMonthly: '₹50,000–₹120,000 / month gain',
    points: [
      'Staff cannot answer calls while servicing clients; AI books them seamlessly',
      'Intelligent upsell prompts ("Would you like to add a hair spa treatment?")',
      'Reduces front-desk phone time by 80%',
      'Real-time Google/Zoho calendar lock with automated token dispatch',
    ],
    testimonial: {
      quote:
        'Staff spent 3 hours a day just answering calls and rescheduling. The AI does it all automatically. No-shows dropped by 40% with WhatsApp confirmations.',
      author: 'Ravi Patel',
      title: 'Salon 360, Mumbai',
      rating: '4.9 Trustpilot Rating',
    },
  },
  {
    id: 'realestate',
    name: 'Real Estate Agents',
    icon: Building2,
    badge: 'PROPERTY & BROKERAGE',
    accentBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    headline: 'Qualify High-Intent Buyers Before Booking Property Site Visits',
    missedCost: '₹5,000–₹25,000 per lost hot lead',
    recoveryMonthly: '₹100,000–₹350,000 / month gain',
    points: [
      'Filters tire-kickers by asking budget, location preference, and purchase timeline',
      'Scores leads (HOT / WARM / COLD) and instantly notifies sales brokers',
      'Schedules property visits directly onto agent calendar',
      'Reduces lead follow-up cycle by 70%',
    ],
    testimonial: {
      quote:
        'Lead qualification is a game-changer. The AI tells me which leads have budget approved and want to see the villa this weekend. I close 3–4 more sales every month.',
      author: 'Ankita Singh',
      title: 'Singh Properties, Bangalore',
    },
  },
  {
    id: 'coaching',
    name: 'Coaching Institutes',
    icon: GraduationCap,
    badge: 'EDUCATION & EDTECH',
    accentBg: 'bg-amber-50 text-amber-800 border-amber-200',
    headline: 'Handle 200+ Course Inquiries During Busy Class Hours',
    missedCost: '₹2,000–₹10,000 per missed student',
    recoveryMonthly: '₹80,000–₹200,000 / month gain',
    points: [
      'Handles high-volume admission season inquiry calls 24/7 without extra staff',
      'Answers course fees, faculty qualifications, batch timings, and syllabus FAQs',
      'Books demo classes and dispatches syllabus brochures on WhatsApp',
      'Increases admission conversion rates by 25%',
    ],
    testimonial: {
      quote:
        'During admission season, our counselors were drowning in 200+ calls/day. KishnaxAI handled 80% of inquiries, qualified the students, and boosted enrollments by 25%.',
      author: 'Raj Kumar',
      title: 'IIT Academy Delhi',
    },
  },
  {
    id: 'qcommerce',
    name: 'Quick-Commerce & D2C',
    icon: ShoppingBag,
    badge: 'E-COMMERCE & D2C',
    accentBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    headline: 'Confirm Cash-on-Delivery Orders & Slash Return-to-Origin (RTO)',
    missedCost: '₹200–₹500 per cancelled order',
    recoveryMonthly: '₹6,000–₹15,000 / day saved',
    points: [
      'Answers inbound COD order verification & delivery queries automatically in Hindi and English',
      'Handles delivery rescheduling and address confirmation in real time',
      'Answers order tracking and refund status without human agent queues',
      'Scales inbound customer support seamlessly during festive sales',
    ],
    testimonial: {
      quote:
        'Our COD order inquiries and delivery reschedules are resolved 30% faster. Callers confirm slots naturally in their preferred language.',
      author: 'Vikas Mehra',
      title: 'Operations Head, UrbanD2C',
    },
  },
  {
    id: 'finance',
    name: 'NBFC & BFSI Support Desk',
    icon: Landmark,
    badge: 'BANKING & NBFC',
    accentBg: 'bg-blue-50 text-blue-700 border-blue-200',
    headline: 'Compliant Inbound Customer Reception with DLT 160-Series Readiness',
    missedCost: 'Missed inbound loan & EMI queries',
    recoveryMonthly: '24/7 compliant inbound support',
    points: [
      'Strictly inbound reception with DLT 160-series KYC gating for BFSI accounts',
      'Full dispute, Legal Hold & complaint audit trails for regulatory inspections',
      'Answers branch hours, document checklists & escalates disputes to staff',
      'Reduces front-desk call wait overhead by 40%',
    ],
    testimonial: {
      quote:
        'Inbound EMI query wait times dropped to zero while maintaining complete consent logs and 2-year CDR compliance.',
      author: 'Amit Desai',
      title: 'Operations Manager, LendFast Finance',
    },
  },
  {
    id: 'insurance',
    name: 'Insurance & Claims Desk',
    icon: Shield,
    badge: 'INSURANCE',
    accentBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    headline: 'Handle Inbound Policy & Claim Queries 24/7 with Built-In Compliance',
    missedCost: 'Lost inbound renewal & claim inquiries',
    recoveryMonthly: '10–15% faster query resolution',
    points: [
      'Reads mandatory Frame-1 DPDP consent & routes callers to verified policy FAQs',
      'Schedules advisor callbacks and dispatches policy checklist tickets on WhatsApp',
      'Reduces claim desk phone wait times by 50%',
      'Maintains encrypted CDR records and Legal Hold audit readiness',
    ],
    testimonial: {
      quote:
        'Policy renewals are up 12% and we have zero compliance headaches. Disclaimers are read accurately on every single call.',
      author: 'Sanjay Singhal',
      title: 'Director, ShieldLife Insurance Advisors',
    },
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
    text: 'The consultation is ₹500. I have locked your slot for tomorrow at 5:00 PM and sent the confirmation ticket to your WhatsApp. See you tomorrow!',
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    tag: 'ANSWER',
    title: 'Instant Pickup in 14 Languages',
    desc: 'Answers within 1 second in your caller’s preferred language (Hindi, English, Hinglish, Tamil, and more) with zero hold queues.',
    accentText: 'text-emerald-700',
    accentPill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    topBar: 'bg-emerald-600',
  },
  {
    num: '02',
    tag: 'CONVERT',
    title: 'Lead Qualification & FAQs',
    desc: 'Answers doctor fees, branch timings, and service pricing accurately while scoring caller intent (HOT / WARM / COLD).',
    accentText: 'text-blue-700',
    accentPill: 'bg-blue-50 text-blue-800 border-blue-200',
    topBar: 'bg-blue-600',
  },
  {
    num: '03',
    tag: 'CLOSE',
    title: 'Calendar Slot Lock',
    desc: 'Blocks confirmed appointments directly inside Google Calendar or your CRM with zero double-bookings or manual entry.',
    accentText: 'text-indigo-700',
    accentPill: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    topBar: 'bg-indigo-600',
  },
  {
    num: '04',
    tag: 'FOLLOW-UP',
    title: 'Instant WhatsApp Ticket',
    desc: 'Dispatches an automated WhatsApp confirmation with Google Maps location and 1-click reschedule link to cut no-shows by 40%.',
    accentText: 'text-amber-800',
    accentPill: 'bg-amber-50 text-amber-800 border-amber-200',
    topBar: 'bg-amber-600',
  },
];

const FEATURE_CARDS = [
  {
    icon: PhoneCall,
    title: '24/7 AI Receptionist',
    desc: 'Answers calls at 3 AM, during surgical procedures, on weekends, and during festival spikes with zero hold time.',
    badgeStyle: 'bg-blue-50 border-blue-200 text-blue-700',
  },
  {
    icon: Languages,
    title: '14 Languages & Hinglish',
    desc: 'Natural conversational code-switching tuned on Indian cellular audio with sub-600ms turn latency.',
    badgeStyle: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
  {
    icon: CalendarCheck,
    title: 'Calendar Sync & Lock',
    desc: 'Real-time slot checking and locking across Google Calendar, Outlook, Zoho, Calendly, and Salesforce.',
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
    title: 'WhatsApp & SMS Dispatch',
    desc: 'Instant appointment token, Google Maps directions, and 1-click reschedule links sent straight to caller WhatsApp.',
    badgeStyle: 'bg-rose-50 border-rose-200 text-rose-700',
  },
  {
    icon: ShieldCheck,
    title: 'DPDP & Inbound Telecom Compliance',
    desc: 'Primary India hosting, mandatory Frame-1 bilingual DPDP consent, 2-year CDR lock, and optional transcript-only Privacy Mode.',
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

  // Interactive ROI Calculator State
  const [calcCalls, setCalcCalls] = useState(30);
  const [calcMissedRate, setCalcMissedRate] = useState(35);
  const [calcTicket, setCalcTicket] = useState(1500);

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

  // ROI Math
  const monthlyCalls = calcCalls * 26;
  const missedCalls = Math.round(monthlyCalls * (calcMissedRate / 100));
  const recoveredBookings = Math.round(missedCalls * 0.65);
  const recoveredRevenue = recoveredBookings * calcTicket;
  const subscriptionCost = 4999;
  const netGain = recoveredRevenue - subscriptionCost;
  const roiMultiplier = (recoveredRevenue / subscriptionCost).toFixed(1);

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
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        let finished = false;
        let fallbackId = null;
        const startedAt = Date.now();
        const maxWaitMs = Math.max(15000, turn.text.length * 140);

        const advance = () => {
          if (finished) return;
          finished = true;
          if (fallbackId) clearTimeout(fallbackId);
          setDemoState('idle');
          if (step + 1 < DEMO_TURNS.length) {
            scheduleDemoTimeout(() => runDemoTurn(step + 1), 750);
          } else {
            setWhatsappSent(true);
          }
        };

        // Poll so long paragraphs are never cut off mid-sentence, while muted/headless browsers still advance
        const scheduleWatchdog = () => {
          fallbackId = setTimeout(() => {
            if (finished) return;
            const elapsed = Date.now() - startedAt;
            if (window.speechSynthesis.speaking && elapsed < maxWaitMs) {
              scheduleWatchdog();
            } else {
              advance();
            }
          }, 1500);
          timersRef.current.push(fallbackId);
        };

        speakAudition({
          voiceId: 'azure_neerja',
          text: turn.text,
          speechPace: 0.98,
          onEnd: advance,
          onError: advance,
        });
        scheduleWatchdog();
      } else {
        scheduleDemoTimeout(() => {
          setDemoState('idle');
          if (step + 1 < DEMO_TURNS.length) {
            scheduleDemoTimeout(() => runDemoTurn(step + 1), 1000);
          } else {
            setWhatsappSent(true);
          }
        }, 2500);
      }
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
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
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
                    <span>50K+ CALLS/MO • 14 LANGUAGES • ₹0 SETUP</span>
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
                    Your inbound AI answering service working <strong className="text-slate-900">24/7 in 14 Indian languages</strong>. Answer every ring within 1 second, qualify leads, lock calendar slots, and dispatch WhatsApp tickets automatically.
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
                      <dt className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">Monthly Calls</dt>
                      <dd className="text-base font-extrabold text-slate-950 tabular-nums mt-0.5">50,000+</dd>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                      <dt className="text-[10px] uppercase tracking-wide text-emerald-800 font-semibold">Languages</dt>
                      <dd className="text-base font-extrabold text-emerald-800 mt-0.5">14 + Hinglish</dd>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                      <dt className="text-[10px] uppercase tracking-wide text-amber-800 font-semibold">Go-Live Time</dt>
                      <dd className="text-base font-extrabold text-amber-900 tabular-nums mt-0.5">&lt;24 Hours</dd>
                    </div>
                    <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80">
                      <dt className="text-[10px] uppercase tracking-wide text-indigo-800 font-semibold">Compliance</dt>
                      <dd className="text-base font-extrabold text-indigo-900 mt-0.5">DPDP &amp; TRAI</dd>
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
                          <span>Live Call Transcript</span>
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
                            DISPATCHED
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
                In India, Businesses Miss <span className="text-rose-700 tabular-nums">30%–50%</span> of Inbound Calls
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                You&apos;re busy with a patient, stuck in traffic, or handling another customer. When a phone rings unanswered, callers book your competitor — costing ₹2,000–₹10,000 in lost revenue on a single missed call.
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
                <div className="lg:col-span-7 space-y-5">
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
                      <span className="block text-[10px] uppercase text-rose-800 font-bold">Lost Revenue Per Missed Call</span>
                      <span className="font-bold text-sm tabular-nums mt-0.5 block">{selectedVertical.missedCost}</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                      <span className="block text-[10px] uppercase text-emerald-800 font-bold">Monthly Recovered Gain</span>
                      <span className="font-bold text-sm tabular-nums mt-0.5 block">{selectedVertical.recoveryMonthly}</span>
                    </div>
                  </div>
                  <ul className="space-y-2.5 text-sm text-slate-700 pt-1">
                    {selectedVertical.points.map((p, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1" aria-hidden="true" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Testimonial Quote */}
                <div className="lg:col-span-5 p-6 sm:p-7 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <Quote className="w-6 h-6 text-blue-600/80" aria-hidden="true" />
                  <blockquote className="text-sm text-slate-700 leading-relaxed font-normal">
                    &ldquo;{selectedVertical.testimonial.quote}&rdquo;
                  </blockquote>
                  <div className="border-t border-slate-200 pt-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-950 text-sm">{selectedVertical.testimonial.author}</div>
                      <div className="text-xs font-mono text-slate-600">{selectedVertical.testimonial.title}</div>
                    </div>
                    {selectedVertical.testimonial.rating && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-mono text-[10px] font-bold shrink-0">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-600" aria-hidden="true" />
                        <span>{selectedVertical.testimonial.rating}</span>
                      </span>
                    )}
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
                  <span>Full Loop Automation</span>
                </div>
                <h2 id="workflow-heading" className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 font-heading tracking-tight">
                  One AI. Four Jobs.
                  <br />
                  <span className="text-blue-600">Zero Missed Opportunities.</span>
                </h2>
                <p className="text-sm sm:text-base text-slate-600">
                  How KishnaxAI turns every incoming phone ring into a confirmed paying customer.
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
          <section id="calculator" aria-labelledby="calculator-heading" className="py-20 px-4 sm:px-6 max-w-5xl mx-auto space-y-10">
            <div className="text-center max-w-xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-mono font-bold uppercase tracking-wider">
                <Calculator className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                <span>Interactive ROI Simulator</span>
              </div>
              <h2 id="calculator-heading" className="text-3xl sm:text-4xl font-extrabold text-slate-950 font-heading tracking-tight">
                How Much Revenue Are You Leaving on the Table?
              </h2>
              <p className="text-sm text-slate-600">
                Move the sliders to calculate your monthly recovered profit after your plan fee.
              </p>
            </div>

            <div className="p-6 sm:p-10 rounded-2xl bg-white border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
              {/* Slider Inputs */}
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex justify-between items-baseline gap-2 text-xs font-mono">
                    <label htmlFor="roi-calls" className="text-slate-700 font-bold">
                      Daily Inbound Phone Calls
                    </label>
                    <span className="text-slate-950 font-extrabold tabular-nums">{calcCalls} calls / day</span>
                  </div>
                  <input
                    id="roi-calls"
                    type="range"
                    min="5"
                    max="150"
                    value={calcCalls}
                    onChange={(e) => setCalcCalls(Number(e.target.value))}
                    className={`w-full h-2 accent-blue-600 cursor-pointer rounded-lg ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-baseline gap-2 text-xs font-mono">
                    <label htmlFor="roi-missed" className="text-slate-700 font-bold">
                      Estimated Missed Call %
                    </label>
                    <span className="text-rose-700 font-extrabold tabular-nums">{calcMissedRate}% (India Avg: 35%)</span>
                  </div>
                  <input
                    id="roi-missed"
                    type="range"
                    min="10"
                    max="60"
                    value={calcMissedRate}
                    onChange={(e) => setCalcMissedRate(Number(e.target.value))}
                    className={`w-full h-2 accent-rose-600 cursor-pointer rounded-lg ${FOCUS_RING}`}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-baseline gap-2 text-xs font-mono">
                    <label htmlFor="roi-ticket" className="text-slate-700 font-bold">
                      Average Consultation / Transaction
                    </label>
                    <span className="text-indigo-700 font-extrabold tabular-nums">₹{calcTicket.toLocaleString('en-IN')}</span>
                  </div>
                  <input
                    id="roi-ticket"
                    type="range"
                    min="300"
                    max="10000"
                    step="100"
                    value={calcTicket}
                    onChange={(e) => setCalcTicket(Number(e.target.value))}
                    className={`w-full h-2 accent-indigo-600 cursor-pointer rounded-lg ${FOCUS_RING}`}
                  />
                </div>
              </div>

              {/* Calculator Output Card */}
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="grid grid-cols-2 gap-3 font-mono">
                  <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                    <div className="text-slate-500 text-[10px] uppercase font-bold">Missed Calls / Mo</div>
                    <div className="text-lg font-extrabold text-rose-700 tabular-nums mt-1">{missedCalls} calls</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white border border-slate-200">
                    <div className="text-slate-500 text-[10px] uppercase font-bold">Recovered Slots</div>
                    <div className="text-lg font-extrabold text-emerald-700 tabular-nums mt-1">{recoveredBookings} bookings</div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 font-mono">
                  <div className="text-emerald-900 text-xs font-bold uppercase">Estimated Monthly Recovered Revenue</div>
                  <div className="text-3xl sm:text-4xl font-extrabold text-slate-950 tabular-nums mt-1">
                    ₹{recoveredRevenue.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-slate-700 mt-1 tabular-nums">
                    Net profit gain after Growth plan:{' '}
                    <span className="text-emerald-800 font-bold">+₹{netGain.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-mono text-slate-600 pt-2 border-t border-slate-200 tabular-nums">
                  <span>
                    ROI Multiplier: <strong className="text-blue-700 font-bold text-sm">{roiMultiplier}x</strong>
                  </span>
                  <span>
                    Staff time saved: <strong className="text-slate-950 font-bold">~45 hrs/mo</strong>
                  </span>
                </div>
              </div>
            </div>
          </section>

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
                From fluid Hindi-English code-switching to instant calendar blocking and DPDP compliance.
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
                  <span>No Hidden Charges</span>
                </div>
                <h2 id="pricing-heading" className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-950 font-heading tracking-tight">
                  Simple Pricing. No Surprises.
                </h2>
                <p className="text-sm sm:text-base text-slate-600">
                  Pay a flat monthly fee plus a small outcome fee only when your AI confirms an appointment.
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
                  Inclusive Pricing (No hidden +18% GST surcharge) · Simple ₹8/min overage · Extra DID +₹499/mo · Extra Channel +₹299/mo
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
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Calendar Sync &amp; WhatsApp</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Standard or Privacy Recording Mode</li>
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
                    Most Popular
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
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" /> Calendar + CRM Sync</li>
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" /> WhatsApp + SMS Confirmations</li>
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
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> Custom Scripts &amp; DPDP Vault</li>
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
                      <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" /> BFSI 160-Series DID Support</li>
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
                  Join 50,000+ Calls Handled Seamlessly Across India
                </h2>
                <p className="text-sm text-slate-300 max-w-lg mx-auto">
                  Go live with your inbound AI receptionist in under 24 hours. No hardware. No training. ₹0 setup fee.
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
                KishnaxAI Voice Agent SaaS — AI That Answers. Converts. Closes. Built specifically for Indian clinics, salons, real estate, and enterprises in 14 Indian languages.
              </p>
              <div className="font-mono text-[11px] text-slate-500 font-semibold">
                Built in Prayagraj, Uttar Pradesh, India.
              </div>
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
                <li><Link to="/compare/exotel?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Exotel</Link></li>
                <li><Link to="/compare/wati?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Wati</Link></li>
                <li><Link to="/compare/gallabox?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Gallabox</Link></li>
                <li><Link to="/compare/knowlarity?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Knowlarity</Link></li>
                <li><Link to="/compare/interakt?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Interakt</Link></li>
                <li><Link to="/compare/tata-tele?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Tata Tele</Link></li>
                <li><Link to="/compare/phone-com?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Phone.com</Link></li>
                <li><Link to="/compare/ozonetel?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Ozonetel</Link></li>
                <li><Link to="/compare/grasshopper?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs Grasshopper</Link></li>
                <li><Link to="/compare/elevenlabs?mode=myoperator" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>MyOperator vs ElevenLabs</Link></li>
              </ul>
            </div>

            {/* Col 4 */}
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-900 font-bold">Compliance</div>
              <ul className="space-y-2 font-medium">
                <li><Link to="/compliance" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>DPDP Act 2023</Link></li>
                <li><Link to="/compliance" className={`hover:text-blue-700 transition-colors rounded ${FOCUS_RING}`}>RBI Fair Practices</Link></li>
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
            <div>© 2026 KishnaxAI (MSME Registered) • Prayagraj, Uttar Pradesh, India. All rights reserved.</div>
            <div className="flex items-center gap-4">
              <Link to="/privacy" className={`hover:text-slate-900 rounded ${FOCUS_RING}`}>Privacy Policy</Link>
              <span>•</span>
              <Link to="/terms" className={`hover:text-slate-900 rounded ${FOCUS_RING}`}>Terms</Link>
              <span>•</span>
              <Link to="/compliance" className={`hover:text-slate-900 rounded ${FOCUS_RING}`}>DPDP Consent Portal</Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
