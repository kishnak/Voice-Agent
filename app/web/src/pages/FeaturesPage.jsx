import { Link } from 'react-router-dom';
import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  PhoneCall,
  Languages,
  CalendarCheck,
  Target,
  MessageSquare,
  ShieldCheck,
  BarChart3,
  Split,
  Building2,
  Database,
  Users2,
  Smile,
  CheckCircle2,
  Volume2,
  ArrowRight,
  TrendingUp,
  Activity,
  LineChart,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';

const INDIAN_LANGS = [
  { name: 'Hindi', phrase: 'नमस्ते! मैं आपकी क्या सहायता कर सकता हूँ?', script: 'Devanagari' },
  { name: 'Hinglish', phrase: 'Haan ji, Dr. Meera ke saath 5 PM ka slot book kar diya hai.', script: 'Code-Switching' },
  { name: 'English (Indian)', phrase: 'Hello! I can help you schedule a consultation with our specialist.', script: 'Latin' },
  { name: 'Tamil', phrase: 'வணக்கம்! உங்கள் முன்பதிவு வெற்றிகரமாக முடிந்தது.', script: 'Tamil' },
  { name: 'Telugu', phrase: 'నమస్కారం! మీ అపాయింట్‌మెంట్ ధృవీకరించబడింది.', script: 'Telugu' },
  { name: 'Kannada', phrase: 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.', script: 'Kannada' },
  { name: 'Malayalam', phrase: 'നമസ്കാരം! നിങ്ങളുടെ അപ്പോയിന്റ്മെന്റ് സ്ഥിരീകരിച്ചു.', script: 'Malayalam' },
  { name: 'Marathi', phrase: 'नमस्कार! तुमची अपॉइंटमेंट निश्चित झाली आहे.', script: 'Devanagari' },
  { name: 'Gujarati', phrase: 'નમસ્તે! તમારી એપોઇન્ટમેન્ટ બુક થઈ ગઈ છે.', script: 'Gujarati' },
  { name: 'Bengali', phrase: 'নমস্কার! আপনার অ্যাপয়েন্টমেন্ট নিশ্চিত করা হয়েছে।', script: 'Bengali' },
  { name: 'Punjabi', phrase: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਡੀ ਮੁਲਾਕਾਤ ਬੁੱਕ ਹੋ ਗਈ ਹੈ।', script: 'Gurmukhi' },
];

export default function FeaturesPage() {
  const [activeLang, setActiveLang] = useState(INDIAN_LANGS[1]);
  const [activeGraphTab, setActiveGraphTab] = useState('hourly'); // hourly | conversion

  const speakPhrase = (phrase) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(phrase);
      u.lang = 'hi-IN';
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    }
  };

  // Hourly volume and conversion data points for Feature 06 Graph
  const hourlyData = [
    { time: '9 AM', calls: 14, rate: 82 },
    { time: '11 AM', calls: 38, rate: 91 },
    { time: '1 PM', calls: 24, rate: 85 },
    { time: '3 PM', calls: 29, rate: 88 },
    { time: '5 PM', calls: 42, rate: 94 },
    { time: '7 PM', calls: 31, rate: 89 },
    { time: '9 PM', calls: 18, rate: 86 },
  ];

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
            <Link to="/features" className="text-emerald-700 font-bold">Features</Link>
            <Link to="/how-it-works" className="hover:text-emerald-700 transition-colors">How It Works</Link>
            <Link to="/pricing" className="hover:text-emerald-700 transition-colors">Pricing</Link>
            <Link to="/compare" className="hover:text-emerald-700 transition-colors">Compare</Link>
            <Link to="/compliance" className="hover:text-emerald-700 transition-colors">Compliance &amp; DPDP</Link>
            <Link to="/contact" className="hover:text-emerald-700 transition-colors">Contact</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100">
              Sign In
            </Link>
            <Link to="/signup" className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-md">
              Start Free Trial
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-16 pb-12 px-4 text-center max-w-4xl mx-auto space-y-4 relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
          <span>BUILT SPECIFICALLY FOR INDIAN SMBS</span>
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-950 font-heading">
          Every Feature Built to <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600">Convert Inbound Calls</span>
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          No fluff. No bloated software. Just the exact voice telephony intelligence Indian businesses need to pick up 100% of calls, schedule appointments, and grow revenue.
        </p>
      </section>

      {/* Deep-Dive Features Grid */}
      <div className="max-w-6xl mx-auto px-4 space-y-16 mt-6 relative z-10">
        {/* Feature 01: 24/7 AI Answering */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-300 shadow-xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-center text-emerald-700">
              <PhoneCall className="w-6 h-6" />
            </div>
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-700 font-bold">Feature 01</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">Never Miss Another Call. Even at 3 AM.</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Your AI voice agent answers within 1 second. No frustrating IVR menus (&quot;press 1 for English&quot;), no hold music, and no queues. Just a natural, human-like voice ready to assist.
            </p>
            <ul className="space-y-2 text-xs text-slate-700 font-mono font-medium">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Answers 100% of calls vs 50% industry average</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Covers weekends, nights &amp; festival rush without overtime pay</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Handles multi-line spikes simultaneously with zero dropped calls</li>
            </ul>
          </div>
          <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 font-mono text-xs space-y-3">
            <div className="text-slate-500 text-[10px] uppercase font-bold">Live Telephony Pipeline Simulation</div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-1">
              <div className="text-emerald-700 font-bold">1. Inbound Ring Detected: +91 98765 43210</div>
              <div className="text-slate-600">Pickup Latency: 320ms (PSTN Carrier Handshake)</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-1">
              <div className="text-cyan-700 font-bold">2. Conversational Intent Classification</div>
              <div className="text-slate-600">&quot;I need to book a dental checkup with Dr. Meera tomorrow at 5pm.&quot;</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-1">
              <div className="text-violet-700 font-bold">3. Action Executed &amp; Synced</div>
              <div className="text-slate-600">Calendar Slot: Booked | WhatsApp Ticket: Dispatched</div>
            </div>
          </div>
        </div>

        {/* Feature 02: 14 Indian Languages + Hinglish */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-300 shadow-xl space-y-6">
          <div className="max-w-2xl space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-cyan-50 border border-cyan-300 flex items-center justify-center text-cyan-700">
              <Languages className="w-6 h-6" />
            </div>
            <span className="text-xs font-mono uppercase tracking-wider text-cyan-700 font-bold">Feature 02</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">14 Indian Languages + Hinglish Code-Switching</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Indian callers naturally switch languages mid-sentence (&quot;Haan mujhe 3 baje ka slot book karna hai&quot;). Our models are fine-tuned on cellular phone audio across India to understand mixed accents with sub-600ms latency.
            </p>
          </div>

          {/* Interactive Language Tester */}
          <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 space-y-4">
            <div className="text-xs font-mono text-slate-600 font-bold">Select a language to test sample voice utterance:</div>
            <div className="flex flex-wrap gap-2">
              {INDIAN_LANGS.map((l) => (
                <button
                  key={l.name}
                  onClick={() => setActiveLang(l)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-all ${
                    activeLang.name === l.name
                      ? 'bg-[#ede6d8] text-stone-950 border-2 border-[#d6c7b2] font-bold shadow-sm'
                      : 'bg-white border border-stone-200 text-stone-700 hover:bg-[#faf7f2]'
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
              <div className="space-y-1">
                <div className="text-xs font-mono text-cyan-800 font-bold uppercase">{activeLang.name} • {activeLang.script}</div>
                <div className="text-sm font-sans text-slate-900 font-medium">{activeLang.phrase}</div>
              </div>
              <button
                onClick={() => speakPhrase(activeLang.phrase)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition-all flex-shrink-0 shadow-sm"
              >
                <Volume2 className="w-4 h-4 text-slate-950" />
                <span>Play Sample Audio</span>
              </button>
            </div>
          </div>
        </div>

        {/* Feature 03: Smart Calendar Booking & Integrations */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-300 shadow-xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-300 flex items-center justify-center text-violet-700">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <span className="text-xs font-mono uppercase tracking-wider text-violet-700 font-bold">Feature 03</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">Smart Appointment Booking &amp; Calendar Sync</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Direct integration with Google Calendar, Outlook, Zoho, Calendly, Acuity, HubSpot, and Salesforce. The AI checks real-time slot availability during the phone call and blocks it instantly without double-booking.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono text-slate-700 font-medium pt-2">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">✓ Google Calendar</div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">✓ Microsoft Outlook</div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">✓ Zoho Bookings</div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">✓ HubSpot &amp; Salesforce</div>
            </div>
          </div>
          <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 space-y-3 font-mono text-xs">
            <div className="text-slate-500 text-[10px] uppercase font-bold">Real-Time Calendar Lock Engine</div>
            <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
              <span className="text-slate-600">04:00 PM</span>
              <span className="text-red-600 font-bold">OCCUPIED</span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
              <span className="text-slate-600">04:30 PM</span>
              <span className="text-red-600 font-bold">OCCUPIED</span>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center justify-between text-emerald-900 font-bold shadow-sm">
              <span>05:00 PM (Dr. Meera)</span>
              <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px]">AI LOCKED</span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
              <span className="text-slate-600">05:30 PM</span>
              <span className="text-cyan-700 font-bold">AVAILABLE</span>
            </div>
          </div>
        </div>

        {/* Feature 04: Built-In Lead Qualification & Scoring */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-300 shadow-xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-center text-amber-700">
              <Target className="w-6 h-6" />
            </div>
            <span className="text-xs font-mono uppercase tracking-wider text-amber-700 font-bold">Feature 04</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">Built-In Lead Qualification &amp; Scoring</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Not all leads are equal. The AI asks key qualification questions (timeline, budget, urgency) and assigns a score so your sales team contacts high-intent leads first.
            </p>
            <div className="space-y-2 font-mono text-xs">
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900">
                <span className="font-bold">HOT (Priority):</span> Ready to buy this week, budget approved ➔ Immediate callback
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                <span className="font-bold">WARM (Follow-up):</span> Comparing quotes, 1-month timeline ➔ Automated nurture
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                <span className="font-bold">COLD (Long-term):</span> General inquiry / price shopping
              </div>
            </div>
          </div>
          <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 space-y-4 font-sans text-xs">
            <div className="font-mono text-slate-500 text-[10px] uppercase font-bold">Lead Intelligence Feed</div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between font-mono">
                <span className="font-bold text-slate-950">Rohit Sharma</span>
                <span className="px-2 py-0.5 rounded bg-red-600 text-white font-bold text-[9px]">HOT LEAD • 94%</span>
              </div>
              <div className="text-slate-600">Property Inquiry: 3 BHK in Whitefield, Bangalore. Ready for site visit on Saturday. Budget: ₹1.4 Cr.</div>
              <div className="text-[10px] font-mono text-emerald-700 font-bold">✓ Auto-synced to Salesforce &amp; SMS sent to agent</div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between font-mono">
                <span className="font-bold text-slate-950">Ananya Verma</span>
                <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-bold text-[9px]">WARM • 68%</span>
              </div>
              <div className="text-slate-600">Coaching Inquiry: NEET 2027 foundation batch. Requested syllabus PDF on WhatsApp.</div>
              <div className="text-[10px] font-mono text-slate-500 font-bold">✓ WhatsApp Brochure Dispatched</div>
            </div>
          </div>
        </div>

        {/* Feature 05: Automated WhatsApp & SMS Dispatch */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-300 shadow-xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-center text-emerald-700">
              <MessageSquare className="w-6 h-6" />
            </div>
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-700 font-bold">Feature 05</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">Automated WhatsApp &amp; SMS Dispatch</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              When the phone call concludes, the AI automatically dispatches a branded WhatsApp confirmation with the date/time, Google Maps directions, token number, and 1-click reschedule link. Reduces no-shows by 40%.
            </p>
          </div>
          <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 flex justify-center">
            <div className="w-full max-w-sm rounded-2xl bg-white border border-emerald-300 p-4 font-sans text-xs space-y-3 shadow-lg">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <div className="w-6 h-6 rounded-full bg-emerald-600 flex items-center justify-center text-white font-bold text-[10px]">✓</div>
                <div>
                  <div className="font-bold text-slate-950">Dr. Meera Clinic Official</div>
                  <div className="text-[10px] text-emerald-700 font-mono font-bold">Verified Business Account</div>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-slate-800 space-y-2">
                <div className="font-bold text-emerald-900">✅ Appointment Confirmed!</div>
                <div>Dear Rohit, your dental consultation is booked with <span className="font-bold text-slate-950">Dr. Meera</span>.</div>
                <div className="font-mono text-[11px] text-slate-700 space-y-0.5">
                  <div>⏰ Tomorrow @ 5:00 PM</div>
                  <div>🎟️ Token: #14 (Direct Entry)</div>
                  <div>📍 Location: Green Park Enclave</div>
                </div>
                <div className="text-[10px] text-slate-500 border-t border-emerald-200 pt-1">
                  Need to reschedule? Click here: <span className="text-cyan-700 underline font-bold">https://clinic.app/r/14</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature 06: Real-Time Telephony Analytics & Conversion Graphs */}
        <div className="p-8 sm:p-12 rounded-3xl bg-white border-2 border-slate-300 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-300 flex items-center justify-center text-teal-700">
                <BarChart3 className="w-6 h-6" />
              </div>
              <span className="text-xs font-mono uppercase tracking-wider text-teal-700 font-bold">Feature 06</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">
                Real-Time Telephony Analytics &amp; Conversion Graphs
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                Track every call turn with precision graphs: hourly call distribution peaks, conversation duration, sentiment ratios, and automated appointment conversion velocity.
              </p>
            </div>

            {/* Toggle Graph Mode */}
            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-100 border border-slate-200 font-mono text-xs self-start sm:self-center">
              <button
                onClick={() => setActiveGraphTab('hourly')}
                className={`px-3 py-1.5 rounded-lg transition-all font-bold ${
                  activeGraphTab === 'hourly'
                    ? 'bg-white text-emerald-800 shadow-sm border border-slate-300'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Hourly Call Spikes
              </button>
              <button
                onClick={() => setActiveGraphTab('conversion')}
                className={`px-3 py-1.5 rounded-lg transition-all font-bold ${
                  activeGraphTab === 'conversion'
                    ? 'bg-white text-emerald-800 shadow-sm border border-slate-300'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Conversion Rate Curve
              </button>
            </div>
          </div>

          {/* Interactive Graph Box */}
          <div className="p-6 rounded-2xl bg-[#f8fafc] border border-slate-200 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-slate-900">
                {activeGraphTab === 'hourly' ? 'Hourly Call Volume Distribution (India Peak Times)' : 'Appointment Booking Conversion % Over Working Hours'}
              </span>
              <span className="text-emerald-700 font-bold">Live Stream Active</span>
            </div>

            {/* SVG Visual Graph Lines & Bars */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-inner">
              <svg viewBox="0 0 540 180" className="w-full h-44 overflow-visible">
                {/* Horizontal Graph Guidelines */}
                {[0, 0.33, 0.66, 1].map((p, i) => (
                  <g key={i}>
                    <line
                      x1="40"
                      y1={20 + 120 * p}
                      x2="520"
                      y2={20 + 120 * p}
                      stroke="#e2e8f0"
                      strokeDasharray={p === 1 ? 'none' : '4 4'}
                      strokeWidth="1"
                    />
                    <text
                      x="34"
                      y={24 + 120 * p}
                      fontSize="9"
                      fill="#94a3b8"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {activeGraphTab === 'hourly' ? `${Math.round(50 * (1 - p))} calls` : `${Math.round(100 * (1 - p))}%`}
                    </text>
                  </g>
                ))}

                {/* Graph Bars */}
                {hourlyData.map((d, i) => {
                  const x = 70 + i * 65;
                  const barH = (d.calls / 50) * 120;
                  const y = 140 - barH;
                  return (
                    <g key={i} className="group">
                      <rect
                        x={x - 14}
                        y={y}
                        width="28"
                        height={barH}
                        rx="6"
                        fill="url(#gradBar)"
                        className="transition-all duration-300 hover:brightness-110"
                      />
                      <text
                        x={x}
                        y={y - 6}
                        fontSize="9"
                        fontWeight="bold"
                        fill="#059669"
                        textAnchor="middle"
                        fontFamily="monospace"
                      >
                        {d.calls}
                      </text>
                      <text
                        x={x}
                        y="160"
                        fontSize="9"
                        fill="#64748b"
                        textAnchor="middle"
                        fontFamily="monospace"
                      >
                        {d.time}
                      </text>
                    </g>
                  );
                })}

                {/* Gradient Definitions */}
                <defs>
                  <linearGradient id="gradBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#047857" />
                  </linearGradient>
                </defs>

                {/* Connecting Graph Line (Conversion Trendline) */}
                <path
                  d={hourlyData.reduce((acc, d, i) => {
                    const x = 70 + i * 65;
                    const y = 140 - ((d.rate - 60) / 40) * 120;
                    return `${acc} ${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                  }, '')}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Data Points on Line */}
                {hourlyData.map((d, i) => {
                  const x = 70 + i * 65;
                  const y = 140 - ((d.rate - 60) / 40) * 120;
                  return (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r="3.5"
                      fill="#ffffff"
                      stroke="#0284c7"
                      strokeWidth="2"
                    />
                  );
                })}
              </svg>
            </div>

            {/* Metrics Footer */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 font-mono text-xs">
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-slate-500 text-[10px] uppercase font-bold">Mean Telephony Latency</div>
                <div className="text-lg font-bold text-emerald-700 mt-0.5">320 ms</div>
                <div className="text-[10px] text-slate-500">PSTN carrier to neural response</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-slate-500 text-[10px] uppercase font-bold">Appointment Conversion</div>
                <div className="text-lg font-bold text-cyan-700 mt-0.5">88.4%</div>
                <div className="text-[10px] text-slate-500">Confirmed calendar booking rate</div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-slate-200">
                <div className="text-slate-500 text-[10px] uppercase font-bold">Dropped Call Ratio</div>
                <div className="text-lg font-bold text-emerald-700 mt-0.5">0.00%</div>
                <div className="text-[10px] text-slate-500">Zero callers put on wait music</div>
              </div>
            </div>
          </div>
        </div>

        {/* CTA Banner */}
        <div className="text-center p-12 rounded-3xl bg-[#f5f0e8] border-2 border-[#e6ddd0] text-stone-900 space-y-4 shadow-xl">
          <h2 className="text-3xl font-extrabold text-stone-950 font-heading">Ready to Experience Zero Missed Calls?</h2>
          <p className="text-sm text-stone-600 max-w-lg mx-auto">Configure your inbound AI receptionist in minutes, or preview our interactive call showcase right away.</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/signup" className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-all shadow-md">
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/demo" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white hover:bg-stone-100 text-stone-900 border border-stone-300 font-bold text-sm transition-all">
              <span>Interactive Showcase</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
