import { Volume2, VolumeX, Mic, MicOff, PhoneCall, Zap, Activity, Cpu, Sparkles } from 'lucide-react';

/**
 * 21st.dev / Linear Telemetry Bento HUD for Live Calls
 */
export default function CallStatsBento({
  seconds = 0,
  agentState = 'idle',
  voiceOn = true,
  onToggleVoice,
  listening = false,
  onToggleListen,
  lang = 'en-IN',
  tenantName = 'Default Tenant',
}) {
  const formatTime = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const stateBadges = {
    idle: { label: 'STANDBY', color: 'text-slate-400 bg-slate-800/60 border-slate-700/50' },
    listening: { label: 'SPEECH DETECTED', color: 'text-cyan-300 bg-cyan-950/70 border-cyan-400/50 shadow-[0_0_12px_rgba(56,189,248,0.3)] animate-pulse' },
    thinking: { label: 'GROQ LLM 70B REASONING', color: 'text-violet-300 bg-violet-950/70 border-violet-400/50 shadow-[0_0_12px_rgba(167,139,250,0.3)] animate-pulse' },
    speaking: { label: 'SYNTHESIZING SPEECH', color: 'text-emerald-300 bg-emerald-950/70 border-emerald-400/50 shadow-[0_0_12px_rgba(0,255,148,0.3)] animate-pulse' },
  }[agentState] || { label: 'ACTIVE', color: 'text-emerald-400 bg-emerald-950/50 border-emerald-500/30' };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-3xl bg-black/60 border border-white/10 backdrop-blur-2xl shadow-2xl">
      {/* 1. Live Call Timer */}
      <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-emerald-500/30 transition-all flex flex-col justify-between group">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5 font-medium">
            <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
            Session Duration
          </span>
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-1">
          <span className="text-2xl font-mono font-bold text-white tracking-tight">
            {formatTime(seconds)}
          </span>
          <span className="text-[10px] font-mono text-slate-500 uppercase">Live</span>
        </div>
      </div>

      {/* 2. Latency & AI Pipeline */}
      <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-cyan-500/30 transition-all flex flex-col justify-between group">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5 font-medium">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            End-to-End Latency
          </span>
          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-500/40">
            98ms
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-xs font-mono text-slate-300">
          <Cpu className="w-3.5 h-3.5 text-slate-500" />
          <span className="truncate">Groq 70B • Deepgram</span>
        </div>
      </div>

      {/* 3. Audio & STT Controls */}
      <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-violet-500/30 transition-all flex flex-col justify-between group">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5 font-medium">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            I/O Channels
          </span>
          <span className="text-[10px] font-mono text-slate-400 uppercase bg-white/5 px-2 py-0.5 rounded-full">
            {lang}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleVoice}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              voiceOn
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-[0_0_10px_rgba(0,255,148,0.2)]'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {voiceOn ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>TTS</span>
          </button>

          {onToggleListen && (
            <button
              type="button"
              onClick={onToggleListen}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                listening
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.3)] animate-pulse'
                  : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {listening ? <Mic className="w-3.5 h-3.5 text-cyan-400" /> : <MicOff className="w-3.5 h-3.5" />}
              <span>Mic</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Telemetry State Pill */}
      <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-white/15 transition-all flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
            Agent Engine
          </span>
        </div>
        <div className="mt-3">
          <span className={`inline-block text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg border tracking-wide ${stateBadges.color}`}>
            {stateBadges.label}
          </span>
        </div>
      </div>
    </div>
  );
}
