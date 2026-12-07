import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
  ArrowLeft,
  Activity,
  Compass,
  Check,
  Copy,
  Wrench,
  Bot,
  User,
  Sliders,
  PhoneIncoming,
  PhoneForwarded,
  Layers,
  FileText,
  Radio,
  Phone,
  Calendar,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast, Logo } from '../components/ui.jsx';

function speak(text, { lang = 'en-IN', enabled, onStart, onEnd }) {
  if (!enabled || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 1.02;
    u.pitch = 1.0;
    if (onStart) u.onstart = onStart;
    if (onEnd) u.onend = onEnd;
    u.onerror = onEnd;
    window.speechSynthesis.speak(u);
  } catch {
    if (onEnd) onEnd();
  }
}

function getRecognizer(lang) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const r = new SR();
  r.lang = lang;
  r.interimResults = false;
  r.maxAlternatives = 1;
  return r;
}

const SUGGESTIONS = [
  'What are your consultation charges?',
  'I want to book an appointment with Dr. Meera for tomorrow at 5pm',
  'What are your Sunday opening hours?',
  'Can I speak directly to someone? It is urgent.',
];

const LIFECYCLE_STEPS = [
  {
    step: '01',
    title: 'Inbound Ring & Pickup',
    subtitle: 'Zero delay pickup (<0.4s)',
    desc: 'Customer dials your business number. AI answers instantly without hold times.',
    icon: PhoneIncoming,
    color: 'emerald',
    badge: 'INSTANT ANSWER',
  },
  {
    step: '02',
    title: 'Natural Bilingual Voice',
    subtitle: 'Human-like dialogue',
    desc: 'Converses fluently in English, Hindi, or Hinglish with realistic cadence and tone.',
    icon: Mic,
    color: 'blue',
    badge: 'FULL DUPLEX',
  },
  {
    step: '03',
    title: 'Live Intelligence & FAQs',
    subtitle: 'Real-time schedule check',
    desc: 'Instantly checks live doctor availability, clinic timings, pricing, and services.',
    icon: Bot,
    color: 'violet',
    badge: 'SMART RAG',
  },
  {
    step: '04',
    title: 'Booking & WhatsApp SMS',
    subtitle: 'Autonomous execution',
    desc: 'Locks the calendar slot and dispatches instant WhatsApp/SMS confirmation with token.',
    icon: MessageSquare,
    color: 'emerald',
    badge: 'AUTO ACTION',
  },
  {
    step: '05',
    title: 'Warm Call Transfer',
    subtitle: 'Human escalation',
    desc: 'If the caller has an emergency or requests a human, seamlessly warm-transfers to staff.',
    icon: PhoneForwarded,
    color: 'amber',
    badge: 'ZERO DROP',
  },
];

export default function Test3Engineering() {
  const { tenant } = useAuth();
  const toast = useToast();
  const [callId, setCallId] = useState(null);
  const [log, setLog] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [ended, setEnded] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [sketchOpacity, setSketchOpacity] = useState(0.8);

  const scrollRef = useRef(null);
  const timerRef = useRef(null);
  const lang = (tenant?.primary_language || 'English').toLowerCase().startsWith('hindi') ? 'hi-IN' : 'en-IN';

  const agentState = !callId
    ? 'idle'
    : listening
    ? 'listening'
    : busy
    ? 'thinking'
    : agentSpeaking
    ? 'speaking'
    : 'idle';

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [log, busy]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const start = async () => {
    setBusy(true);
    setEnded(null);
    try {
      const { callId, reply } = await api.post('/calls/simulate/start', { callerName: 'Live Caller' });
      setCallId(callId);
      setLog([{ role: 'assistant', text: reply }]);

      speak(reply, {
        lang,
        enabled: voiceOn,
        onStart: () => setAgentSpeaking(true),
        onEnd: () => setAgentSpeaking(false),
      });

      setSeconds(0);
      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const send = async (textArg) => {
    const text = (textArg ?? input).trim();
    if (!text || !callId || busy) return;
    setInput('');
    setLog((l) => [...l, { role: 'caller', text }]);
    setBusy(true);
    try {
      const out = await api.post(`/calls/simulate/${callId}/message`, { text });
      const add = [];
      (out.toolsUsed || []).forEach((t) =>
        add.push({ role: 'tool', text: `${t.name} → ${t.result}` })
      );
      add.push({ role: 'assistant', text: out.reply });
      setLog((l) => [...l, ...add]);

      speak(out.reply, {
        lang,
        enabled: voiceOn,
        onStart: () => setAgentSpeaking(true),
        onEnd: () => setAgentSpeaking(false),
      });
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const listen = () => {
    const r = getRecognizer(lang);
    if (!r) return toast('Speech input requires Chrome or Edge', 'err');
    setListening(true);
    r.onresult = (ev) => {
      const said = ev.results[0][0].transcript;
      setListening(false);
      send(said);
    };
    r.onerror = () => setListening(false);
    r.onend = () => setListening(false);
    r.start();
  };

  const end = async () => {
    if (!callId) return;
    setBusy(true);
    clearInterval(timerRef.current);
    window.speechSynthesis?.cancel();
    setAgentSpeaking(false);
    setListening(false);
    try {
      const { call } = await api.post(`/calls/simulate/${callId}/end`, { durationSec: seconds });
      setEnded(call);
      setCallId(null);
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const formatTime = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-900 font-sans relative overflow-x-hidden selection:bg-slate-900 selection:text-white pb-16">
      {/* ========================================================================= */}
      {/* BACKGROUND: TECHNICAL PHONE & CALL WORKFLOW GRAPHITE PENCIL SKETCHES     */}
      {/* ========================================================================= */}
      
      {/* Precision Drafting Graph Paper Grid */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-60"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(148, 163, 184, 0.22) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(148, 163, 184, 0.22) 1px, transparent 1px),
            linear-gradient(to right, rgba(148, 163, 184, 0.07) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(148, 163, 184, 0.07) 1px, transparent 1px)
          `,
          backgroundSize: '90px 90px, 90px 90px, 18px 18px, 18px 18px',
        }}
      />

      {/* Hand-drawn Graphite Pencil Sketches SVG Layer */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-none z-0 transition-opacity duration-300"
        style={{ opacity: sketchOpacity }}
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="pencilGraphite" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>

        <g filter="url(#pencilGraphite)" stroke="#334155" fill="none" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.6">
          
          {/* ===================================================================== */}
          {/* SKETCH 1 (TOP-LEFT): SMARTPHONE INCOMING CALL SCREEN DRAFT            */}
          {/* ===================================================================== */}
          <g transform="translate(45, 80)">
            {/* Phone Outer Chassis */}
            <rect x="0" y="0" width="200" height="340" rx="28" strokeWidth="1.6" stroke="#0f172a" />
            {/* Inner Screen Bezel */}
            <rect x="8" y="8" width="184" height="324" rx="20" strokeWidth="0.8" strokeDasharray="3 2" />
            {/* Dynamic Island / Speaker Notch */}
            <rect x="75" y="16" width="50" height="12" rx="6" strokeWidth="1.2" fill="#0f172a" />
            
            {/* Incoming Call Header */}
            <text x="100" y="52" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" textAnchor="middle" stroke="none" fontWeight="bold">
              INCOMING PHONE CALL...
            </text>
            
            {/* Caller Name & Subtitle */}
            <text x="100" y="74" fontFamily="JetBrains Mono" fontSize="11" fill="#0f172a" textAnchor="middle" stroke="none" fontWeight="bold">
              Dr. Meera Reception
            </text>
            <text x="100" y="89" fontFamily="JetBrains Mono" fontSize="8" fill="#059669" textAnchor="middle" stroke="none">
              AI ASSISTANT (ACTIVE)
            </text>
            <text x="100" y="103" fontFamily="JetBrains Mono" fontSize="7.5" fill="#64748b" textAnchor="middle" stroke="none">
              +91 98765 43210
            </text>

            {/* Pulsing Acoustic Voice Rings */}
            <circle cx="100" cy="160" r="38" strokeWidth="0.8" stroke="#0284c7" strokeDasharray="4 3" />
            <circle cx="100" cy="160" r="28" strokeWidth="1" stroke="#0284c7" />
            <circle cx="100" cy="160" r="18" strokeWidth="1.4" stroke="#0f172a" />
            {/* Phone Icon in center */}
            <path d="M 94 154 C 94 162, 106 166, 106 158" strokeWidth="1.6" stroke="#0284c7" />

            {/* Accept & Decline Call Buttons */}
            {/* Decline Button (Red) */}
            <circle cx="50" cy="275" r="20" strokeWidth="1.2" stroke="#dc2626" />
            <line x1="42" y1="275" x2="58" y2="275" strokeWidth="2" stroke="#dc2626" />
            <text x="50" y="306" fontFamily="JetBrains Mono" fontSize="7" fill="#dc2626" textAnchor="middle" stroke="none" fontWeight="bold">
              DECLINE
            </text>

            {/* Accept Button (Green) */}
            <circle cx="150" cy="275" r="20" strokeWidth="1.4" stroke="#059669" />
            <path d="M 144 274 C 144 280, 156 280, 156 274" strokeWidth="2" stroke="#059669" />
            <text x="150" y="306" fontFamily="JetBrains Mono" fontSize="7" fill="#059669" textAnchor="middle" stroke="none" fontWeight="bold">
              ANSWER
            </text>

            {/* Dimension Callout */}
            <line x1="205" y1="60" x2="265" y2="60" strokeWidth="0.8" strokeDasharray="2 2" />
            <text x="270" y="58" fontFamily="JetBrains Mono" fontSize="8.5" fill="#0f172a" stroke="none" fontWeight="bold">
              0-HOLD INBOUND SIP ROUTE
            </text>
            <text x="270" y="70" fontFamily="JetBrains Mono" fontSize="7.5" fill="#64748b" stroke="none">
              Latency: &lt;400ms pickup
            </text>
          </g>

          {/* ===================================================================== */}
          {/* SKETCH 2 (TOP-RIGHT): WHATSAPP / SMS INSTANT CONFIRMATION BUBBLE     */}
          {/* ===================================================================== */}
          <g transform="translate(1080, 80)">
            <text x="0" y="0" fontFamily="JetBrains Mono" fontSize="10" fill="#0f172a" stroke="none" fontWeight="bold">
              INSTANT WHATSAPP / SMS DISPATCH
            </text>
            <text x="0" y="14" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">
              AUTOMATED POST-CALL CONFIRMATION TICKET
            </text>

            {/* Chat Frame Container */}
            <g transform="translate(0, 30)">
              <rect x="0" y="0" width="290" height="210" rx="16" strokeWidth="1.2" stroke="#0f172a" />
              {/* Chat Header Bar */}
              <line x1="0" y1="36" x2="290" y2="36" strokeWidth="0.8" />
              <circle cx="22" cy="18" r="9" strokeWidth="1" stroke="#059669" />
              <text x="40" y="16" fontFamily="JetBrains Mono" fontSize="9" fill="#0f172a" stroke="none" fontWeight="bold">
                Dr. Meera Clinic Official
              </text>
              <text x="40" y="27" fontFamily="JetBrains Mono" fontSize="7" fill="#059669" stroke="none">
                Verified Business Account ✓
              </text>

              {/* Message Bubble */}
              <g transform="translate(16, 50)">
                <rect x="0" y="0" width="258" height="135" rx="12" strokeWidth="1.2" stroke="#059669" strokeDasharray="4 2" fill="#ffffff" />
                
                <text x="14" y="20" fontFamily="JetBrains Mono" fontSize="8.5" fill="#059669" stroke="none" fontWeight="bold">
                  ✅ APPOINTMENT CONFIRMED
                </text>
                <text x="14" y="38" fontFamily="JetBrains Mono" fontSize="8" fill="#0f172a" stroke="none">
                  Patient: <tspan fontWeight="bold">Rohit Sharma</tspan>
                </text>
                <text x="14" y="52" fontFamily="JetBrains Mono" fontSize="8" fill="#0f172a" stroke="none">
                  Doctor: <tspan fontWeight="bold">Dr. Meera (General Med)</tspan>
                </text>
                <text x="14" y="66" fontFamily="JetBrains Mono" fontSize="8" fill="#0f172a" stroke="none">
                  Date/Time: <tspan fontWeight="bold" fill="#0284c7">Tomorrow @ 5:00 PM</tspan>
                </text>
                <text x="14" y="80" fontFamily="JetBrains Mono" fontSize="8" fill="#0f172a" stroke="none">
                  Token No: <tspan fontWeight="bold">#14 (Direct Entry)</tspan>
                </text>
                
                <line x1="14" y1="92" x2="244" y2="92" strokeWidth="0.6" strokeDasharray="2 2" />
                <text x="14" y="105" fontFamily="JetBrains Mono" fontSize="7" fill="#64748b" stroke="none">
                  📍 Location: Green Park Medical Enclave
                </text>
                
                {/* Time & Double Tick */}
                <text x="210" y="123" fontFamily="JetBrains Mono" fontSize="7" fill="#64748b" stroke="none">
                  17:02
                </text>
                <path d="M 234 120 L 238 124 L 246 116" strokeWidth="1" stroke="#0284c7" />
                <path d="M 238 120 L 242 124 L 250 116" strokeWidth="1" stroke="#0284c7" />
              </g>
            </g>

            {/* Note Callout */}
            <text x="0" y="260" fontFamily="JetBrains Mono" fontSize="7.5" fill="#64748b" stroke="none">
              • TRIGGERED IMMEDIATELY WHEN CALLER SAYS "BOOK IT"
            </text>
            <text x="0" y="272" fontFamily="JetBrains Mono" fontSize="7.5" fill="#64748b" stroke="none">
              • CALENDAR SYNCED &amp; CONFIRMATION SENT IN 1.2 SECONDS
            </text>
          </g>

          {/* ===================================================================== */}
          {/* SKETCH 3 (BOTTOM-LEFT): CALENDAR APPOINTMENT BOOKING SLOT GRID        */}
          {/* ===================================================================== */}
          <g transform="translate(45, 530)">
            <text x="0" y="0" fontFamily="JetBrains Mono" fontSize="10" fill="#0f172a" stroke="none" fontWeight="bold">
              REAL-TIME CALENDAR SLOT ALLOCATION
            </text>
            <text x="0" y="14" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">
              SYNCHRONOUS AVAILABILITY CHECK &amp; LOCK
            </text>

            {/* Calendar Ledger Table */}
            <g transform="translate(0, 30)">
              <rect x="0" y="0" width="310" height="210" rx="12" strokeWidth="1.2" stroke="#0f172a" />
              {/* Header */}
              <line x1="0" y1="32" x2="310" y2="32" strokeWidth="0.8" />
              <text x="12" y="20" fontFamily="JetBrains Mono" fontSize="8.5" fill="#0f172a" stroke="none" fontWeight="bold">
                DR. MEERA • DAILY CONSULTATION ROSTER
              </text>

              {/* Slot Rows */}
              {/* Row 1 */}
              <g transform="translate(10, 42)">
                <rect x="0" y="0" width="290" height="32" rx="6" strokeWidth="0.8" stroke="#cbd5e1" fill="#f8fafc" />
                <text x="10" y="18" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">04:00 PM</text>
                <text x="80" y="18" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">Ananya Patel</text>
                <text x="210" y="18" fontFamily="JetBrains Mono" fontSize="7.5" fill="#dc2626" stroke="none" fontWeight="bold">[OCCUPIED]</text>
              </g>

              {/* Row 2 */}
              <g transform="translate(10, 78)">
                <rect x="0" y="0" width="290" height="32" rx="6" strokeWidth="0.8" stroke="#cbd5e1" fill="#f8fafc" />
                <text x="10" y="18" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">04:30 PM</text>
                <text x="80" y="18" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">Vikram Sethi</text>
                <text x="210" y="18" fontFamily="JetBrains Mono" fontSize="7.5" fill="#dc2626" stroke="none" fontWeight="bold">[OCCUPIED]</text>
              </g>

              {/* Row 3: AI Booked Slot (Highlighted) */}
              <g transform="translate(10, 114)">
                <rect x="0" y="0" width="290" height="36" rx="6" strokeWidth="1.6" stroke="#059669" fill="#ffffff" />
                <text x="10" y="21" fontFamily="JetBrains Mono" fontSize="8.5" fill="#059669" stroke="none" fontWeight="bold">05:00 PM</text>
                <text x="80" y="21" fontFamily="JetBrains Mono" fontSize="8.5" fill="#0f172a" stroke="none" fontWeight="bold">Rohit Sharma</text>
                <text x="195" y="21" fontFamily="JetBrains Mono" fontSize="8" fill="#059669" stroke="none" fontWeight="bold">✓ AI BOOKED</text>
              </g>

              {/* Row 4 */}
              <g transform="translate(10, 154)">
                <rect x="0" y="0" width="290" height="32" rx="6" strokeWidth="0.8" strokeDasharray="3 2" stroke="#94a3b8" fill="#f8fafc" />
                <text x="10" y="18" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">05:30 PM</text>
                <text x="80" y="18" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">Open Time Slot</text>
                <text x="210" y="18" fontFamily="JetBrains Mono" fontSize="7.5" fill="#0284c7" stroke="none" fontWeight="bold">[AVAILABLE]</text>
              </g>
            </g>
          </g>

          {/* ===================================================================== */}
          {/* SKETCH 4 (BOTTOM-RIGHT): WARM CALL TRANSFER TO DOCTOR MOBILE         */}
          {/* ===================================================================== */}
          <g transform="translate(1070, 530)">
            <text x="0" y="0" fontFamily="JetBrains Mono" fontSize="10" fill="#0f172a" stroke="none" fontWeight="bold">
              LIVE WARM CALL TRANSFER / ESCALATION
            </text>
            <text x="0" y="14" fontFamily="JetBrains Mono" fontSize="8" fill="#64748b" stroke="none">
              SEAMLESS SMART HANDOFF TO DOCTOR&apos;S DIRECT MOBILE
            </text>

            {/* Transfer Diagram Box */}
            <g transform="translate(0, 30)">
              <rect x="0" y="0" width="300" height="210" rx="14" strokeWidth="1.2" stroke="#0f172a" />
              
              {/* Agent Node */}
              <g transform="translate(20, 20)">
                <rect x="0" y="0" width="90" height="48" rx="8" strokeWidth="1.2" stroke="#0f172a" />
                <text x="45" y="20" fontFamily="JetBrains Mono" fontSize="8" fill="#0f172a" textAnchor="middle" stroke="none" fontWeight="bold">
                  AI AGENT
                </text>
                <text x="45" y="34" fontFamily="JetBrains Mono" fontSize="7" fill="#059669" textAnchor="middle" stroke="none">
                  Analyzing Query
                </text>
              </g>

              {/* Transfer Bridge Arrow */}
              <g transform="translate(115, 36)">
                <line x1="0" y1="8" x2="65" y2="8" strokeWidth="1.4" stroke="#b45309" strokeDasharray="3 2" />
                <path d="M 60 4 L 68 8 L 60 12" strokeWidth="1.4" stroke="#b45309" fill="none" />
                <text x="32" y="2" fontFamily="JetBrains Mono" fontSize="6.5" fill="#b45309" textAnchor="middle" stroke="none" fontWeight="bold">
                  TRANSFER
                </text>
              </g>

              {/* Doctor Mobile Node */}
              <g transform="translate(190, 20)">
                <rect x="0" y="0" width="95" height="48" rx="8" strokeWidth="1.4" stroke="#b45309" />
                <text x="47" y="20" fontFamily="JetBrains Mono" fontSize="8" fill="#b45309" textAnchor="middle" stroke="none" fontWeight="bold">
                  DOCTOR MOBILE
                </text>
                <text x="47" y="34" fontFamily="JetBrains Mono" fontSize="7" fill="#0f172a" textAnchor="middle" stroke="none">
                  Dr. Meera Direct
                </text>
              </g>

              {/* Status Note on Transfer */}
              <g transform="translate(20, 85)">
                <rect x="0" y="0" width="265" height="105" rx="8" strokeWidth="0.8" strokeDasharray="3 3" fill="#f8fafc" />
                <text x="12" y="22" fontFamily="JetBrains Mono" fontSize="8" fill="#0f172a" stroke="none" fontWeight="bold">
                  TRANSFER PROTOCOL CRITERIA:
                </text>
                <text x="12" y="40" fontFamily="JetBrains Mono" fontSize="7.5" fill="#64748b" stroke="none">
                  1. Explicit caller request for human doctor
                </text>
                <text x="12" y="56" fontFamily="JetBrains Mono" fontSize="7.5" fill="#64748b" stroke="none">
                  2. Medical emergencies or critical urgency
                </text>
                <text x="12" y="72" fontFamily="JetBrains Mono" fontSize="7.5" fill="#64748b" stroke="none">
                  3. Unresolved multi-turn inquiries
                </text>
                <text x="12" y="92" fontFamily="JetBrains Mono" fontSize="7.5" fill="#059669" stroke="none" fontWeight="bold">
                  ✓ ZERO CALL DROPS • WARM CONTEXT BRIEFING
                </text>
              </g>
            </g>
          </g>

          {/* Technical Corner Framing Brackets */}
          <path d="M 25 45 L 25 25 L 45 25" strokeWidth="1.6" />
          <path d="M 1415 45 L 1415 25 L 1395 25" strokeWidth="1.6" />
          <path d="M 25 855 L 25 875 L 45 875" strokeWidth="1.6" />
          <path d="M 1415 855 L 1415 875 L 1395 875" strokeWidth="1.6" />

          {/* Center Blueprint Drafting Crosshairs */}
          <circle cx="720" cy="450" r="280" strokeWidth="0.6" strokeDasharray="4 8" stroke="#cbd5e1" opacity="0.4" />
          <line x1="420" y1="450" x2="1020" y2="450" strokeWidth="0.5" strokeDasharray="6 6" stroke="#94a3b8" opacity="0.3" />
          <line x1="720" y1="150" x2="720" y2="750" strokeWidth="0.5" strokeDasharray="6 6" stroke="#94a3b8" opacity="0.3" />
        </g>
      </svg>

      {/* ========================================================================= */}
      {/* FOREGROUND: INTERACTIVE TEST 3 STUDIO & ACOUSTIC CONSOLE                  */}
      {/* ========================================================================= */}

      <div className="relative z-10 max-w-6xl mx-auto px-4 py-8 space-y-8">
        {/* Navigation Bar */}
        <header className="flex items-center justify-between p-4 rounded-2xl bg-white/95 border-2 border-slate-300 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-4">
            <Link
              to="/app/test"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Studio</span>
            </Link>
            <div className="h-4 w-px bg-slate-300" />
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-[#ede6d8] text-stone-900 border border-[#d6c7b2] font-mono text-[10px] font-bold uppercase tracking-wider">
                TEST 3 EDITION
              </span>
              <span className="text-xs font-mono font-bold text-slate-800 hidden sm:inline">
                Phone Call Lifecycle &amp; Receptionist Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Sketch opacity slider */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-600">
              <Compass className="w-3.5 h-3.5 text-slate-500" />
              <span>Drafting Lines:</span>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.05"
                value={sketchOpacity}
                onChange={(e) => setSketchOpacity(parseFloat(e.target.value))}
                className="w-20 accent-slate-900 cursor-pointer"
              />
            </div>

            <Link
              to="/"
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors"
            >
              Home
            </Link>
          </div>
        </header>

        {/* ========================================================================= */}
        {/* TOP SHOWCASE: FULL AUTONOMOUS VOICE AGENT CALL LIFECYCLE                  */}
        {/* ========================================================================= */}
        <section className="p-6 sm:p-8 rounded-3xl bg-white/95 border-2 border-slate-300 shadow-xl backdrop-blur-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-mono font-bold uppercase tracking-wider mb-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>COMPLETE END-TO-END TELEPHONY WORKFLOW</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading tracking-tight">
                Autonomous Voice Agent Call Lifecycle
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-sans mt-1">
                How every incoming customer phone call is received, understood, booked, and escalated seamlessly.
              </p>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-700 font-bold">Live 24/7 Availability</span>
            </div>
          </div>

          {/* 5-Step Visual Lifecycle Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 relative">
            {LIFECYCLE_STEPS.map((s, idx) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.step}
                  className="relative p-5 rounded-2xl bg-[#fafaf9] border-2 border-slate-200 hover:border-slate-800 hover:shadow-md transition-all group flex flex-col justify-between"
                >
                  <div>
                    {/* Step badge & Number */}
                    <div className="flex items-center justify-between mb-3 font-mono">
                      <span className="text-xs font-extrabold text-slate-400 group-hover:text-slate-900 transition-colors">
                        STEP {s.step}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold tracking-wider ${
                        s.color === 'emerald'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : s.color === 'blue'
                          ? 'bg-blue-100 text-blue-800 border border-blue-300'
                          : s.color === 'violet'
                          ? 'bg-purple-100 text-purple-800 border border-purple-300'
                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                      }`}>
                        {s.badge}
                      </span>
                    </div>

                    {/* Step Icon */}
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-300 shadow-sm flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                      <Icon className="w-5 h-5 text-slate-800" />
                    </div>

                    {/* Step Title & Details */}
                    <h3 className="text-sm font-bold text-slate-950 font-heading leading-tight mb-1">
                      {s.title}
                    </h3>
                    <div className="text-[11px] font-mono text-slate-500 font-medium mb-2">
                      {s.subtitle}
                    </div>
                    <p className="text-xs text-slate-600 font-sans leading-relaxed">
                      {s.desc}
                    </p>
                  </div>

                  {/* Flow Arrow for larger screens */}
                  {idx < LIFECYCLE_STEPS.length - 1 && (
                    <div className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 z-20">
                      <div className="w-6 h-6 rounded-full bg-white border border-slate-300 shadow-sm flex items-center justify-center text-slate-400">
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Hero Architectural Header */}
        <div className="text-center space-y-2 pt-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-100 border border-slate-300 text-xs font-mono font-bold text-slate-800">
            <PhoneIncoming className="w-3.5 h-3.5 text-emerald-600" />
            <span>INTERACTIVE CALL SIMULATOR • TEST VOICE &amp; TOOLS</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-tight font-heading">
            AI Phone Receptionist Studio
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto font-mono">
            Test the live receptionist voice engine in real time. Speak into your microphone or pick a test question below.
          </p>
        </div>

        {/* Technical Central Resonator Card */}
        <div className="relative rounded-3xl p-8 bg-white/95 border-2 border-slate-300 shadow-xl backdrop-blur-md flex flex-col items-center justify-center text-center overflow-hidden">
          {/* Technical Corner Drafting Marks */}
          <span className="absolute top-3 left-4 font-mono text-[10px] text-slate-400">
            TEL-NODE [PSTN / SIP V-4]
          </span>
          <span className="absolute top-3 right-4 font-mono text-[10px] text-slate-400">
            CHANNELS: 2-WAY FULL DUPLEX
          </span>

          {/* Pencil-Sketch Voice Resonator Orb */}
          <div className="my-3 relative flex items-center justify-center">
            {/* Outer Pencil Drafting Rings */}
            <motion.div
              className="absolute rounded-full border border-slate-400 border-dashed"
              style={{ width: 220, height: 220 }}
              animate={{
                rotate: 360,
                scale: agentState === 'speaking' ? [1, 1.08, 1] : 1,
              }}
              transition={{
                rotate: { duration: agentState === 'speaking' ? 8 : 20, repeat: Infinity, ease: 'linear' },
                scale: { duration: 1.2, repeat: Infinity },
              }}
            />

            <motion.div
              className="absolute rounded-full border-2 border-slate-300 border-dotted"
              style={{ width: 190, height: 190 }}
              animate={{
                rotate: -360,
                scale: agentState === 'listening' ? [1, 1.06, 1] : 1,
              }}
              transition={{
                rotate: { duration: 25, repeat: Infinity, ease: 'linear' },
                scale: { duration: 1, repeat: Infinity },
              }}
            />

            {/* Main Center Graphite Core */}
            <motion.div
              className={`relative z-10 w-36 h-36 rounded-full flex flex-col items-center justify-center cursor-pointer transition-all shadow-xl ${
                agentState === 'speaking'
                  ? 'bg-gradient-to-br from-emerald-600 to-teal-800 text-white shadow-emerald-600/30'
                  : agentState === 'listening'
                  ? 'bg-gradient-to-br from-cyan-600 to-blue-800 text-white shadow-cyan-600/30'
                  : agentState === 'thinking'
                  ? 'bg-gradient-to-br from-violet-600 to-purple-800 text-white shadow-violet-600/30'
                  : 'bg-gradient-to-br from-[#ede6d8] to-[#dfd5c4] text-stone-800 border-2 border-[#d0c2ad] shadow-md'
              }`}
              animate={{
                scale: agentState === 'speaking' ? [1, 1.08, 0.96, 1.06, 1] : [1, 1.02, 1],
              }}
              transition={{
                duration: agentState === 'speaking' ? 0.9 : 3,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              onClick={callId ? listen : start}
              title="Click to activate voice input"
            >
              <div className={`font-mono text-[10px] tracking-widest uppercase font-bold mb-1 ${agentState === 'idle' ? 'text-stone-600' : 'text-slate-300'}`}>
                {agentState === 'speaking'
                  ? 'SPEAKING'
                  : agentState === 'listening'
                  ? 'CALLER SPEAKING'
                  : agentState === 'thinking'
                  ? 'REASONING'
                  : 'READY'}
              </div>

              {agentState === 'speaking' ? (
                <div className="flex items-center gap-1">
                  {[12, 24, 16, 30, 18].map((h, idx) => (
                    <motion.span
                      key={idx}
                      className="w-1 bg-white rounded-full"
                      animate={{ height: [h * 0.4, h, h * 0.3] }}
                      transition={{ repeat: Infinity, duration: 0.6 + idx * 0.1, repeatType: 'reverse' }}
                      style={{ height: h }}
                    />
                  ))}
                </div>
              ) : agentState === 'listening' ? (
                <Mic className="w-7 h-7 text-white animate-pulse" />
              ) : agentState === 'thinking' ? (
                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Phone className="w-7 h-7 text-white" />
              )}
            </motion.div>
          </div>

          {/* Status announcement */}
          <div className="mt-4 space-y-1">
            <div className="text-base font-bold text-slate-900 font-heading">
              {tenant?.agent_name || 'AI Phone Receptionist (Dr. Meera)'}
            </div>
            <div className="text-xs font-mono text-slate-600 flex items-center justify-center gap-2">
              <span className={`w-2 h-2 rounded-full ${callId ? 'bg-emerald-600 animate-ping' : 'bg-slate-400'}`} />
              <span>
                {callId
                  ? agentState === 'speaking'
                    ? 'Transmitting phone audio response...'
                    : agentState === 'listening'
                    ? 'Capturing caller voice input...'
                    : agentState === 'thinking'
                    ? 'Searching knowledge base & deciding tools...'
                    : 'Call connected — speak via mic or type below'
                  : 'Ready to connect — click button below'}
              </span>
            </div>
          </div>

          {/* Pencil-Sketch Equalizer Bars */}
          <div className="w-full max-w-md mt-6 p-3 rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-center gap-1 h-14">
            {Array.from({ length: 32 }).map((_, i) => {
              const centerDist = Math.abs(i - 16) / 16;
              const peakH = Math.max(4, Math.round(32 * (1 - centerDist * 0.6)));
              const isSpk = agentState === 'speaking';
              const isLst = agentState === 'listening';

              return (
                <motion.div
                  key={i}
                  className={`w-1 rounded-sm ${
                    isSpk
                      ? 'bg-emerald-600'
                      : isLst
                      ? 'bg-cyan-600'
                      : 'bg-slate-300'
                  }`}
                  animate={{
                    height: isSpk || isLst ? [4, peakH, 6, peakH * 0.8, 4] : 4,
                  }}
                  transition={{
                    duration: 0.4 + (i % 5) * 0.12,
                    repeat: Infinity,
                    delay: (i * 0.03) % 0.4,
                  }}
                  style={{ height: 4 }}
                />
              );
            })}
          </div>

          {/* Session Trigger Button */}
          <div className="mt-6 flex items-center gap-3">
            {!callId ? (
              <button
                onClick={start}
                disabled={busy}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md hover:scale-105 active:scale-95 transition-all"
              >
                <PhoneCall className="w-4 h-4 text-slate-950" />
                <span>{ended ? 'Start Another Test Phone Call' : 'Start Simulated Phone Call'}</span>
              </button>
            ) : (
              <button
                onClick={end}
                disabled={busy}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md transition-all active:scale-95"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Hang Up Call</span>
              </button>
            )}
          </div>
        </div>

        {/* Blueprint Telemetry Bento */}
        {callId && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-2xl bg-white border-2 border-slate-300 shadow-sm font-mono text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 text-[10px] uppercase">Call Duration</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{formatTime(seconds)}</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 text-[10px] uppercase">Telephony Latency</div>
              <div className="text-lg font-bold text-emerald-700 mt-1">~92ms (Real-time)</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 text-[10px] uppercase">Audio Output</div>
              <div className="mt-1 flex items-center gap-2">
                <button
                  onClick={() => setVoiceOn(!voiceOn)}
                  className={`px-2 py-1 rounded text-[11px] font-bold border ${voiceOn ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-200 text-slate-600 border-slate-300'}`}
                >
                  VOICE: {voiceOn ? 'ENABLED' : 'MUTED'}
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 text-[10px] uppercase">Call Channel</div>
              <div className="text-sm font-bold text-slate-900 mt-1 uppercase">{lang}</div>
            </div>
          </div>
        )}

        {/* Technical Transcript Console */}
        <div className="rounded-3xl bg-white border-2 border-slate-300 shadow-lg overflow-hidden">
          <div className="px-6 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between font-mono text-xs">
            <span className="font-bold text-slate-700 flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-500" />
              LIVE TELEPHONE CONVERSATION TRANSCRIPT
            </span>
            <span className="text-slate-500">{log.length} records</span>
          </div>

          <div
            ref={scrollRef}
            className="p-6 h-80 overflow-y-auto space-y-3 font-sans text-xs bg-[#fafaf9]"
          >
            {log.length === 0 && !ended && (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 font-mono text-center">
                <PhoneCall className="w-8 h-8 text-slate-300 mb-2 animate-bounce" />
                <div>No active phone call in progress</div>
                <div className="text-[10px] text-slate-400 mt-1">Click &quot;Start Simulated Phone Call&quot; above</div>
              </div>
            )}

            <AnimatePresence initial={false}>
              {log.map((m, i) => {
                const isAssistant = m.role === 'assistant';
                const isCaller = m.role === 'caller';
                const isTool = m.role === 'tool';

                if (isTool) {
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex justify-center my-2"
                    >
                      <span className="px-3 py-1 rounded-md bg-amber-50 border border-amber-300 text-amber-900 font-mono text-[10px] flex items-center gap-1.5">
                        <Wrench className="w-3 h-3" />
                        <span>ACTION: {m.text}</span>
                      </span>
                    </motion.div>
                  );
                }

                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex gap-2.5 ${isCaller ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isCaller && (
                      <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center justify-center text-[10px] font-mono font-bold flex-shrink-0">
                        AI
                      </div>
                    )}
                    <div
                      className={`max-w-[75%] p-3.5 rounded-2xl leading-relaxed shadow-sm font-sans ${
                        isCaller
                          ? 'bg-[#ede7dc] text-stone-900 border border-[#ded4c3] rounded-br-none font-medium'
                          : 'bg-white border border-slate-300 text-slate-800 rounded-bl-none'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[9px] font-mono uppercase text-slate-400 mb-1">
                        <span>{isCaller ? 'Caller (Customer)' : tenant?.agent_name || 'AI Receptionist'}</span>
                        {isAssistant && (
                          <button
                            type="button"
                            onClick={() => handleCopy(m.text, i)}
                            className="text-slate-400 hover:text-slate-700"
                          >
                            {copiedIndex === i ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                        )}
                      </div>
                      <div className="text-xs">{m.text}</div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {busy && callId && (
              <div className="text-slate-500 font-mono text-[10px] pl-8 italic">
                AI Voice Agent reasoning &amp; checking knowledge base...
              </div>
            )}
          </div>

          {/* Input Box */}
          {callId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
            >
              <button
                type="button"
                onClick={listen}
                disabled={busy}
                className={`p-2.5 rounded-xl border transition-all ${
                  listening
                    ? 'bg-cyan-100 border-cyan-400 text-cyan-800 animate-pulse'
                    : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                }`}
                title="Speak microphone"
              >
                <Mic className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Speak via mic or type a question as a customer..."
                className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900 font-sans"
              />

              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-40 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          )}
        </div>

        {/* Suggestion Chips */}
        {callId && (
          <div className="space-y-2">
            <div className="text-[11px] font-mono text-slate-500">Suggested customer test questions:</div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  disabled={busy}
                  className="text-xs px-3.5 py-1.5 rounded-full bg-white border border-slate-300 hover:border-slate-800 text-slate-700 hover:text-slate-950 font-sans shadow-sm transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Post-Call Technical Card */}
        {ended && (
          <div className="p-6 rounded-3xl bg-white border-2 border-slate-300 shadow-md space-y-3 font-mono">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 uppercase">Call Intelligence Summary</span>
              <span className="text-slate-500">{ended.duration_sec}s duration</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-sans leading-relaxed">
              {ended.summary || 'Call session completed successfully.'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
