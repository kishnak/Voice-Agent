import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Square,
  Volume2,
  ShieldCheck,
  CalendarCheck,
  Sparkles,
  ArrowRight,
  Clock,
  PhoneIncoming,
  CheckCircle2,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';
import { speakAudition, stopAudition } from '../lib/voiceSynthesis.js';

// 100% static showcase scenarios — zero backend API requests, zero AI/PSTN token spend.
const SCENARIOS = {
  dental: {
    id: 'dental',
    badge: 'Dental Clinic Reception',
    business: 'BrightSmile Dental Care (Koramangala)',
    agent: 'Riya · Sarvam Bulbul-v2',
    language: 'Hindi + English (Hinglish)',
    duration: '0:42',
    turns: [
      {
        role: 'system',
        label: 'Frame-1 DPDP Disclosure (Auto-Played Before LLM)',
        text: 'Namaste, yeh call appointment booking aur quality ke liye record ki ja sakti hai. Sehmat na hone par aap call kaat sakte hain. This call may be recorded for booking and quality.',
        speak: true,
      },
      {
        role: 'assistant',
        label: 'Riya (AI Receptionist)',
        text: 'Namaste! Welcome to BrightSmile Dental Care. I am Riya. How may I assist with your appointment today?',
        speak: true,
      },
      {
        role: 'caller',
        label: 'Inbound Caller',
        text: 'Hi, mujhe teeth cleaning ke charges pata karne the aur kal subah 11 baje ka slot chahiye.',
        speak: false,
      },
      {
        role: 'assistant',
        label: 'Riya (AI Receptionist · RAG Verified)',
        text: 'Scaling and polishing (teeth cleaning) is Rs. 1,200. Tomorrow at 11:00 AM is available with Dr. Meera. May I confirm under your name and phone number?',
        speak: true,
      },
      {
        role: 'tool',
        label: 'Tool Executed · book_appointment + send_whatsapp',
        text: 'Booked slot: Tomorrow 11:00 AM · Teeth Cleaning (Rs. 1,200) · WhatsApp ticket queued.',
        speak: false,
      },
      {
        role: 'assistant',
        label: 'Riya (AI Receptionist)',
        text: 'Done! Your slot for tomorrow at 11:00 AM is confirmed. We have sent clinic directions on WhatsApp.',
        speak: true,
      },
    ],
  },
  salon: {
    id: 'salon',
    badge: 'Salon & Aesthetic Studio',
    business: 'Luxe Hair & Skin Studio (Civil Lines)',
    agent: 'Ananya · Azure / Sarvam Blended',
    language: 'English + Hinglish',
    duration: '0:38',
    turns: [
      {
        role: 'system',
        label: 'Frame-1 DPDP Disclosure (Auto-Played Before LLM)',
        text: 'Namaste, yeh call appointment booking aur quality ke liye record ki ja sakti hai. This call may be recorded for booking and quality.',
        speak: true,
      },
      {
        role: 'assistant',
        label: 'Ananya (AI Receptionist)',
        text: 'Thank you for calling Luxe Hair and Skin Studio, this is Ananya! How can I help you today?',
        speak: true,
      },
      {
        role: 'caller',
        label: 'Inbound Caller',
        text: 'Do you do keratin treatment and what are the Sunday timings?',
        speak: false,
      },
      {
        role: 'assistant',
        label: 'Ananya (AI Receptionist · RAG Verified)',
        text: 'Yes! Hair spa starts at Rs. 1,500 and keratin treatment starts at Rs. 3,999. We are open 10 AM to 8 PM all days including Sunday. Shall I book a stylist for you?',
        speak: true,
      },
      {
        role: 'tool',
        label: 'Tool Executed · book_appointment',
        text: 'Confirmed Sunday 4:00 PM slot · Keratin Consultation · Booking confirmation queued.',
        speak: false,
      },
      {
        role: 'assistant',
        label: 'Ananya (AI Receptionist)',
        text: 'You are booked for Sunday at 4 PM with senior stylist Zoya. See you then!',
        speak: true,
      },
    ],
  },
};

export default function ShowcaseDemo() {
  const [scenarioId, setScenarioId] = useState('dental');
  const [playing, setPlaying] = useState(false);
  const [visibleCount, setVisibleCount] = useState(SCENARIOS.dental.turns.length);
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const [demoBooked, setDemoBooked] = useState(false);
  const timerRef = useRef(null);

  const scenario = SCENARIOS[scenarioId];

  const stopPlayback = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
    stopAudition();
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
    return () => stopPlayback();
  }, []);

  const startPlayback = (targetScenario = scenario) => {
    stopPlayback();
    setPlaying(true);

    const playTurn = (idx) => {
      if (idx >= targetScenario.turns.length) {
        stopPlayback();
        return;
      }
      const turn = targetScenario.turns[idx];
      setVisibleCount(idx + 1);

      const next = () => {
        timerRef.current = setTimeout(() => playTurn(idx + 1), 650);
      };

      if (turn?.speak && speechEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        let done = false;
        const finishTurn = () => {
          if (done) return;
          done = true;
          next();
        };
        speakAudition({
          voiceId: 'sarvam_bulbul_v2',
          text: turn.text,
          speechPace: 0.98,
          onEnd: finishTurn,
          onError: finishTurn,
        });
      } else {
        timerRef.current = setTimeout(() => playTurn(idx + 1), 1800);
      }
    };

    playTurn(0);
  };

  const selectScenario = (id) => {
    stopPlayback();
    setScenarioId(id);
    setVisibleCount(SCENARIOS[id].turns.length);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white font-sans selection:bg-[#00ff94] selection:text-black">
      {/* Header */}
      <header className="max-w-6xl mx-auto px-4 pt-5 pb-4 flex items-center justify-between border-b border-white/10">
        <Link to="/">
          <Logo size={28} />
        </Link>
        <div className="flex items-center gap-3 text-xs">
          <Link to="/pricing" className="text-slate-300 hover:text-white">Pricing</Link>
          <Link to="/how-it-works" className="text-slate-300 hover:text-white">BYOC Guide</Link>
          <Link to="/login" className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 font-semibold">
            Customer Portal Login
          </Link>
          <Link to="/signup" className="px-4 py-2 rounded-xl bg-[#00ff94] text-black font-bold hover:bg-emerald-300">
            Create Account
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-12 space-y-12">
        {/* Hero */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[#00ff94] font-mono text-xs uppercase font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            Interactive Inbound Reception Showcase (Zero Server Load)
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Hear How KishnaxAI Answers Customers in Hindi &amp; English
          </h1>
          <p className="text-sm text-slate-400">
            Preview realistic inbound reception flows with Frame-1 DPDP consent, grounded fee quotes, and instant booking confirmations. Live telephony &amp; custom KB testing run inside your isolated Customer Portal after signup.
          </p>
        </div>

        {/* Scenario Switcher */}
        <div className="flex flex-wrap justify-center gap-3">
          {Object.values(SCENARIOS).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => selectScenario(s.id)}
              className={`px-4 py-2.5 rounded-2xl border text-xs font-mono font-bold transition-all ${
                scenarioId === s.id
                  ? 'bg-emerald-500/20 border-[#00ff94] text-[#00ff94]'
                  : 'bg-[#0d0d1a] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              {s.badge} · {s.business}
            </button>
          ))}
        </div>

        {/* Console Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Animated Voice Orb Card */}
          <div className="lg:col-span-5 p-6 rounded-3xl bg-[#0d0d1a] border border-white/10 flex flex-col justify-between space-y-6">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span>{scenario.agent}</span>
                <span>{scenario.duration}</span>
              </div>
              <div className="text-lg font-bold text-white">{scenario.business}</div>
              <div className="text-xs text-cyan-300 font-mono">{scenario.language}</div>
            </div>

            <div className="flex flex-col items-center justify-center py-6">
              <div
                className={`w-36 h-36 rounded-full flex items-center justify-center transition-all duration-500 ${
                  playing
                    ? 'bg-emerald-500/20 border-2 border-[#00ff94] shadow-[0_0_50px_rgba(0,255,148,0.45)] animate-pulse'
                    : 'bg-white/5 border border-white/15'
                }`}
              >
                <div
                  className={`w-20 h-20 rounded-full flex items-center justify-center ${
                    playing ? 'bg-[#00ff94] text-black' : 'bg-white/10 text-[#00ff94]'
                  }`}
                >
                  <PhoneIncoming className="w-8 h-8" />
                </div>
              </div>
              <div className="mt-4 text-xs font-mono text-slate-300">
                {playing ? 'PLAYING SIMULATED INBOUND CALL…' : 'READY · CLICK PLAY PREVIEW'}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (playing ? stopPlayback() : startPlayback(scenario))}
                  className="flex-1 py-3 px-4 rounded-2xl bg-[#00ff94] hover:bg-emerald-300 text-black font-bold text-xs font-mono flex items-center justify-center gap-2 transition-all"
                >
                  {playing ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{playing ? 'Stop Showcase' : 'Play Animated Call'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSpeechEnabled((v) => !v)}
                  className={`p-3 rounded-2xl border text-xs ${
                    speechEnabled
                      ? 'bg-white/10 border-emerald-500/40 text-[#00ff94]'
                      : 'bg-white/5 border-white/10 text-slate-500'
                  }`}
                  title="Toggle browser voice audio"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <div className="text-[11px] font-mono text-slate-500 text-center">
                Strictly inbound reception · Booking &amp; verified info only
              </div>
            </div>
          </div>

          {/* Live Transcript Replay */}
          <div className="lg:col-span-7 p-6 rounded-3xl bg-[#0d0d1a] border border-white/10 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-300 font-bold">
                Call Transcript &amp; Tool Timeline
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-[#00ff94] border border-emerald-500/30 font-mono text-[10px]">
                NO BACKEND TOKENS USED
              </span>
            </div>

            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {scenario.turns.slice(0, visibleCount).map((t, i) => (
                <div
                  key={i}
                  className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                    t.role === 'system'
                      ? 'bg-amber-950/30 border-amber-500/30 text-amber-100'
                      : t.role === 'tool'
                      ? 'bg-violet-950/35 border-violet-500/30 text-violet-200 font-mono'
                      : t.role === 'caller'
                      ? 'bg-white/[0.04] border-white/10 text-slate-200 ml-6'
                      : 'bg-emerald-950/25 border-emerald-500/30 text-white mr-6'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-400">
                    {t.label}
                  </div>
                  <div className="leading-relaxed">{t.text}</div>
                </div>
              ))}
            </div>

            {/* Book 10-Min Live Custom Demo CTA */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/50 to-cyan-950/50 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-white">Want to hear your own business prompt live?</div>
                <div className="text-xs text-slate-300">
                  Book a 10-min custom live call demo or sign up to test inside your own portal.
                </div>
              </div>
              {demoBooked ? (
                <div className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500/20 text-[#00ff94] font-mono text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Slot request ready — see Contact page</span>
                </div>
              ) : (
                <Link
                  to="/contact"
                  onClick={() => setDemoBooked(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00ff94] hover:bg-emerald-300 text-black font-bold text-xs shrink-0"
                >
                  <span>Book 10-Min Live Custom Demo</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* How It Works & Pricing Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-5 rounded-2xl bg-[#0d0d1a] border border-white/10 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#00ff94]" />
            <div className="font-bold text-sm">3-Layer Safety + DPDP Frame-1 Consent</div>
            <p className="text-slate-400 leading-relaxed">
              Every call starts with mandatory bilingual recording notice. Zero clinical diagnoses, dosages, or unverified legal advice — plus 108/112 emergency deflection.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-[#0d0d1a] border border-white/10 space-y-2">
            <CalendarCheck className="w-5 h-5 text-cyan-400" />
            <div className="font-bold text-sm">BYOC Keep-Your-Number + Cal.com Booking</div>
            <p className="text-slate-400 leading-relaxed">
              Forward unanswered/busy calls from Airtel, Jio, Vi, or BSNL (*61*/*67*/*62*) directly to your AI Forwarding Bridge DID.
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-[#0d0d1a] border border-white/10 space-y-2">
            <Clock className="w-5 h-5 text-violet-400" />
            <div className="font-bold text-sm">Transparent Plans · Starting ₹2,999/mo</div>
            <p className="text-slate-400 leading-relaxed">
              Starter ₹2,999 (300 mins) · Growth ₹4,999 (800 mins) · Agency ₹12,999 (2,000 mins). Simple ₹8/min overage, 10% off annual, inclusive MSME pricing.
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-500 font-mono">
        KishnaxAI (MSME Registered) · Prayagraj, Uttar Pradesh, India · AI reception 24×7 · Human support Mon–Fri 9:00 AM–7:00 PM IST (24h response on off-days)
      </footer>
    </div>
  );
}
