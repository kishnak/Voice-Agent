import { useEffect, useRef, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Bot,
  User,
  Wrench,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Languages,
  Activity,
  Zap,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../components/ui.jsx';
import VoiceOrb from '../components/ui/VoiceOrb.jsx';
import AudioVisualizer from '../components/ui/AudioVisualizer.jsx';
import CallStatsBento from '../components/ui/CallStatsBento.jsx';
import { speakAudition, stopAudition, VOICE_PROFILES } from '../lib/voiceSynthesis.js';
import { BUSINESS_TEMPLATES } from '../lib/businessTemplates.js';

function speak(text, { voiceId, speechPace = 1.0, enabled, onStart, onEnd }) {
  if (!enabled || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return;
  }
  speakAudition({
    voiceId: voiceId || 'sarvam_bulbul_v2',
    text,
    speechPace,
    onStart,
    onEnd,
    onError: onEnd,
  });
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

export default function TestCall() {
  const { tenant, setTenant } = useAuth();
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
  const [selectedLang, setSelectedLang] = useState('en-IN');

  const scrollRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const defaultLang = (tenant?.primary_language || 'English').toLowerCase().startsWith('hindi') ? 'hi-IN' : 'en-IN';
    setSelectedLang(defaultLang);
  }, [tenant]);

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
      stopAudition();
    };
  }, []);

  const suggestions = useMemo(() => {
    const type = (tenant?.business_type || '').toLowerCase();
    if (type.includes('salon') || type.includes('spa') || type.includes('beauty')) {
      return [
        'What packages do you have for bridal makeup?',
        'Book a haircut and styling slot for tomorrow at 4 PM',
        'What are your salon opening timings on weekends?',
        'How much does a hydra-facial treatment cost?',
      ];
    }
    if (type.includes('real estate') || type.includes('property')) {
      return [
        'What is the starting price for 3 BHK in Prestige Green Meadows?',
        'Can I schedule a site visit this Saturday at 11 AM?',
        'Are these apartments RERA approved?',
        'Can you send the complete project brochure on WhatsApp?',
      ];
    }
    if (type.includes('coaching') || type.includes('edtech') || type.includes('academy')) {
      return [
        'What is the fee structure for NEET 2027 foundation batch?',
        'Can I book a free demo class for tomorrow afternoon?',
        'Who are the main faculty members teaching physics?',
        'Where is your coaching center located in the city?',
      ];
    }
    return [
      'What are your root canal consultation charges?',
      'Book an appointment with Dr. Meera for tomorrow at 5pm',
      'What are your clinic opening hours on Sunday?',
      'Can I speak directly to the doctor? It is urgent.',
    ];
  }, [tenant?.business_type]);

  const applyTemplate = async (templateId) => {
    try {
      const res = await api.post('/tenants/me/apply-template', { templateId });
      if (res.tenant) {
        setTenant(res.tenant);
        toast(`Switched Demo Persona to ${res.tenant.business_name}!`, 'ok');
      }
    } catch (e) {
      toast(e.message, 'err');
    }
  };

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const start = async () => {
    setBusy(true);
    setEnded(null);
    try {
      const { callId, reply } = await api.post('/calls/simulate/start', { callerName: 'You (Test Caller)' });
      setCallId(callId);
      setLog([{ role: 'assistant', text: reply }]);

      speak(reply, {
        voiceId: tenant?.voice,
        speechPace: tenant?.speech_pace || 1.0,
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
        voiceId: tenant?.voice,
        speechPace: tenant?.speech_pace || 1.0,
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
    const r = getRecognizer(selectedLang);
    if (!r) return toast('Speech input needs Chrome or Edge browser', 'err');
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
    stopAudition();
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

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Demo Sandbox Persona Switcher Strip */}
      <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            DEMO SANDBOX
          </span>
          <span className="text-slate-400">Switch Industry Persona:</span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {BUSINESS_TEMPLATES.slice(0, 4).map((tpl) => {
            const isActive = (tenant?.business_type || '').toLowerCase().includes(tpl.id.split('_')[0]);
            return (
              <button
                key={tpl.id}
                onClick={() => applyTemplate(tpl.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                }`}
              >
                <span>{tpl.emoji}</span>
                <span>{tpl.title.split('&')[0].trim()}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-bold">
              Neural Telephony Studio • Live Demo
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#00ff94]" />
            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-extrabold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              DEMO
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white mt-1 font-heading">
            Live Voice Agent Console
          </h1>
        </div>

        {/* Channel Controls */}
        <div className="flex items-center gap-2.5">
          {/* Language Selector */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-xs font-mono text-slate-300">
            <Languages className="w-3.5 h-3.5 text-cyan-400" />
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="bg-transparent border-none text-xs text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="en-IN" className="bg-[#0b0d14]">English (IN)</option>
              <option value="hi-IN" className="bg-[#0b0d14]">Hindi (हिन्दी)</option>
            </select>
          </div>

          {/* Voice Audio Toggle */}
          <button
            type="button"
            onClick={() => setVoiceOn(!voiceOn)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              voiceOn
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-[0_0_12px_rgba(0,255,148,0.2)]'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {voiceOn ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>Voice Audio</span>
          </button>
        </div>
      </div>

      {/* Main Neural Stage Card */}
      <div className="relative overflow-hidden rounded-3xl p-8 sm:p-10 bg-gradient-to-b from-[#0f1322] via-[#090b14] to-[#05060a] border border-white/15 shadow-[0_25px_80px_-20px_rgba(0,0,0,0.9),0_0_50px_rgba(0,255,148,0.08)] backdrop-blur-2xl flex flex-col items-center justify-center text-center">
        {/* Background ambient radial glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />

        {/* Holographic Voice Orb */}
        <div className="my-2">
          <VoiceOrb
            state={agentState}
            size={150}
            onToggleListen={callId ? listen : undefined}
          />
        </div>

        {/* Live Persona & Status */}
        <div className="mt-3 space-y-1">
          <div className="text-base font-bold text-white tracking-wide font-heading">
            {tenant?.agent_name || 'AI Medical Receptionist'}
          </div>
          <div className="text-xs font-mono text-emerald-400 flex items-center justify-center gap-2">
            {callId ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>
                  {agentState === 'speaking'
                    ? 'Synthesizing voice response...'
                    : agentState === 'listening'
                    ? 'Listening to microphone input...'
                    : agentState === 'thinking'
                    ? 'Groq 70B RAG Knowledge retrieval...'
                    : 'Channel ready — speak or type'}
                </span>
              </>
            ) : (
              <span className="text-slate-400 font-sans">Ready to initiate live session</span>
            )}
          </div>
        </div>

        {/* 28-Bar Fluid Audio Visualizer */}
        <div className="w-full max-w-md mt-6">
          <AudioVisualizer
            active={callId !== null}
            mode={agentState}
            barCount={28}
          />
        </div>

        {/* Action Button */}
        <div className="mt-7">
          {!callId ? (
            <button
              onClick={start}
              disabled={busy}
              className="group relative inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-black font-extrabold text-sm transition-all shadow-[0_0_30px_rgba(0,255,148,0.4)] hover:scale-105 active:scale-95 disabled:opacity-50"
            >
              <PhoneCall className="w-4 h-4 text-black group-hover:rotate-12 transition-transform" />
              <span>{ended ? 'Start Another Test Session' : 'Start Live Test Session'}</span>
            </button>
          ) : (
            <button
              onClick={end}
              disabled={busy}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-2xl bg-red-500/20 border border-red-500/50 text-red-300 font-bold text-xs hover:bg-red-500/30 active:scale-95 transition-all shadow-[0_0_20px_rgba(248,113,113,0.2)]"
            >
              <PhoneOff className="w-4 h-4 text-red-400" />
              <span>End Call Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Diagnostics Bento HUD */}
      {callId && (
        <CallStatsBento
          seconds={seconds}
          agentState={agentState}
          voiceOn={voiceOn}
          onToggleVoice={() => setVoiceOn(!voiceOn)}
          listening={listening}
          onToggleListen={listen}
          lang={selectedLang}
          tenantName={tenant?.business_name || tenant?.agent_name}
        />
      )}

      {/* Live Stream Transcript Console */}
      <div className="rounded-3xl bg-[#090b14]/80 border border-white/15 overflow-hidden shadow-2xl backdrop-blur-2xl">
        {/* Transcript Header */}
        <div className="px-6 py-4 bg-white/[0.02] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className={`w-2.5 h-2.5 rounded-full ${callId ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#00ff94]' : 'bg-slate-600'}`} />
            <span className="text-xs font-bold font-mono tracking-wider text-slate-200 uppercase">
              Real-time Dialogue Stream
            </span>
          </div>
          <span className="text-xs font-mono text-slate-400 bg-white/5 px-2.5 py-0.5 rounded-full border border-white/10">
            {log.length} message turns
          </span>
        </div>

        {/* Messages Feed */}
        <div
          ref={scrollRef}
          className="p-6 h-96 overflow-y-auto space-y-4 font-sans text-sm"
        >
          {log.length === 0 && !ended && (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400">
                <Bot className="w-6 h-6" />
              </div>
              <div className="text-white font-semibold text-sm">Waiting for Call Session</div>
              <p className="text-xs text-slate-400 max-w-sm">
                Click &quot;Start Live Test Session&quot; above to initiate a simulated phone conversation with knowledge base grounding.
              </p>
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
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center justify-center my-3"
                  >
                    <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-violet-950/60 border border-violet-500/40 text-violet-300 text-xs font-mono shadow-[0_0_15px_rgba(167,139,250,0.15)]">
                      <Wrench className="w-3.5 h-3.5 text-violet-400" />
                      <span>{m.text}</span>
                    </div>
                  </motion.div>
                );
              }

              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex gap-3 ${isCaller ? 'justify-end' : 'justify-start'}`}
                >
                  {!isCaller && (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400/20 to-teal-500/10 border border-emerald-500/40 flex items-center justify-center flex-shrink-0 text-emerald-400 shadow-sm">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`group relative max-w-[82%] sm:max-w-[75%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed shadow-md ${
                      isCaller
                        ? 'bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/40 text-emerald-100 rounded-br-none'
                        : 'bg-white/[0.04] border border-white/10 text-slate-100 rounded-bl-none'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-1.5 text-[10px] font-mono tracking-wider uppercase text-slate-400">
                      <span className="font-bold">{isCaller ? 'Caller (You)' : tenant?.agent_name || 'AI Receptionist'}</span>
                      {isAssistant && (
                        <button
                          type="button"
                          onClick={() => handleCopy(m.text, i)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-white"
                          title="Copy text"
                        >
                          {copiedIndex === i ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                    <div>{m.text}</div>
                  </div>

                  {isCaller && (
                    <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center flex-shrink-0 text-cyan-300 shadow-sm">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {busy && callId && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 text-slate-400 text-xs italic pl-11"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Groq Llama-3.3 70B reasoning over knowledge base...</span>
            </motion.div>
          )}
        </div>

        {/* Input Composer */}
        {callId ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="p-3.5 bg-black/60 border-t border-white/10 flex items-center gap-2.5"
          >
            <button
              type="button"
              onClick={listen}
              disabled={busy}
              className={`p-3 rounded-2xl border transition-all ${
                listening
                  ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200 shadow-[0_0_15px_rgba(56,189,248,0.4)] animate-pulse'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
              title="Speak via Microphone (STT)"
            >
              {listening ? <Mic className="w-4 h-4 text-cyan-300" /> : <MicOff className="w-4 h-4 text-slate-400" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Speak via mic or type a question as a caller..."
              className="flex-1 bg-white/[0.04] border border-white/10 rounded-2xl px-5 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/70 transition-all font-sans"
              autoFocus
            />

            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="px-5 py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-black font-bold text-xs flex items-center gap-2 disabled:opacity-40 transition-all shadow-[0_0_15px_rgba(0,255,148,0.3)] hover:scale-105 active:scale-95"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        ) : null}
      </div>

      {/* Suggested Questions */}
      {callId && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Click to test knowledge retrieval &amp; booking tools:</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                disabled={busy}
                className="text-xs px-4 py-2 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-emerald-500/50 text-slate-300 hover:text-emerald-300 transition-all hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Post-Call Summary Card */}
      {ended && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-[#0d101c]/90 border border-emerald-500/40 p-6 space-y-4 shadow-2xl backdrop-blur-2xl"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-mono uppercase tracking-widest text-emerald-400 font-bold">
              Post-Call Intelligence Summary
            </div>
            <span className="text-xs font-mono text-slate-400">{ended.duration_sec}s total duration</span>
          </div>

          <div className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed bg-black/50 p-5 rounded-2xl border border-white/10 font-sans">
            {ended.summary || 'Call conversation completed successfully.'}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            {ended.sentiment && (
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-950/80 border border-emerald-500/50 text-emerald-300">
                Sentiment: {ended.sentiment}
              </span>
            )}
            {ended.escalated && (
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-950/80 border border-amber-500/50 text-amber-300">
                Escalated to Staff
              </span>
            )}
            {ended.resolved && (
              <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">
                Resolved by AI
              </span>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
