import { createContext, useContext, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Waves, CheckCircle, AlertCircle, Info } from 'lucide-react';

// --- Toast ------------------------------------------------------------------
const ToastCtx = createContext(null);
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const show = useCallback((msg, kind = 'ok') => {
    setToast({ msg, kind });
    clearTimeout(show._t);
    show._t = setTimeout(() => setToast(null), 3200);
  }, []);

  return (
    <ToastCtx.Provider value={show}>
      {children}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.18 }}
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-2xl text-xs font-medium backdrop-blur-xl ${
              toast.kind === 'err'
                ? 'bg-[#180d0d]/90 border-red-500/40 text-red-300'
                : 'bg-[#0d1813]/90 border-emerald-500/40 text-emerald-300'
            }`}
          >
            {toast.kind === 'err' ? (
              <AlertCircle className="w-4 h-4 text-red-400" />
            ) : (
              <CheckCircle className="w-4 h-4 text-emerald-400" />
            )}
            <span>{toast.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx) || (() => {});

// --- Spinner ----------------------------------------------------------------
export function Spinner({ label }) {
  return (
    <div className="flex items-center justify-center gap-3 p-8 text-slate-400">
      <div className="w-4 h-4 rounded-full border-2 border-slate-700 border-t-emerald-400 animate-spin" />
      {label && <span className="text-xs font-mono">{label}</span>}
    </div>
  );
}

// --- Logo -------------------------------------------------------------------
export function Logo({ size = 26, dark = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none group cursor-pointer">
      <div
        className="rounded-xl bg-gradient-to-br from-emerald-500 via-teal-600 to-emerald-800 p-0.5 shadow-md shadow-emerald-500/20 group-hover:shadow-emerald-500/35 transition-all"
        style={{ width: size + 6, height: size + 6 }}
      >
        <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center text-emerald-400">
          <Waves className="w-4 h-4" />
        </div>
      </div>
      <div className="flex flex-col">
        <span className={`font-bold text-sm tracking-tight leading-none transition-colors ${
          dark ? 'text-white group-hover:text-emerald-300' : 'text-slate-950 group-hover:text-emerald-700'
        }`}>
          Kishnax<span className="text-emerald-600 font-extrabold">AI</span>
        </span>
        <span className="text-[9px] font-mono tracking-widest text-slate-500 uppercase leading-none mt-1">
          Voice Agent SaaS
        </span>
      </div>
    </div>
  );
}

// --- Empty state ------------------------------------------------------------
export function Empty({ icon = '—', title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center text-slate-500">
      <div className="text-3xl mb-3 opacity-60">{icon}</div>
      <div className="font-semibold text-slate-300 text-sm mb-1">{title}</div>
      {hint && <div className="text-xs text-slate-500 max-w-sm">{hint}</div>}
    </div>
  );
}

// --- Sentiment / status tags ------------------------------------------------
export function SentimentTag({ value }) {
  const map = {
    positive: ['bg-emerald-950/60 border-emerald-500/30 text-emerald-300', 'POSITIVE'],
    negative: ['bg-red-950/60 border-red-500/30 text-red-300', 'NEGATIVE'],
    neutral: ['bg-slate-800/60 border-slate-700 text-slate-300', 'NEUTRAL'],
  };
  const [cls, label] = map[value] || map.neutral;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${cls}`}>
      {label}
    </span>
  );
}

export function StatusTag({ value }) {
  const map = {
    completed: ['bg-emerald-950/60 border-emerald-500/30 text-emerald-300', 'COMPLETED'],
    active: ['bg-cyan-950/60 border-cyan-500/30 text-cyan-300 animate-pulse', 'ACTIVE'],
    missed: ['bg-red-950/60 border-red-500/30 text-red-300', 'MISSED'],
    confirmed: ['bg-emerald-950/60 border-emerald-500/30 text-emerald-300', 'CONFIRMED'],
    cancelled: ['bg-red-950/60 border-red-500/30 text-red-300', 'CANCELLED'],
    pending: ['bg-amber-950/60 border-amber-500/30 text-amber-300', 'PENDING'],
    paid: ['bg-emerald-950/60 border-emerald-500/30 text-emerald-300', 'PAID'],
  };
  const [cls, label] = map[value] || ['bg-slate-800/60 border-slate-700 text-slate-300', String(value || '').toUpperCase()];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${cls}`}>
      {label}
    </span>
  );
}

// --- Bar chart (pure SVG, refined with graph lines) -----------------------------------------
export function BarChart({ data, height = 150, color = 'var(--green)' }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="relative pt-4" style={{ height }}>
      {/* Background horizontal graph grid lines */}
      <div className="absolute inset-x-0 top-4 bottom-7 flex flex-col justify-between pointer-events-none">
        <div className="w-full border-t border-white/[0.06] border-dashed" />
        <div className="w-full border-t border-white/[0.04] border-dashed" />
        <div className="w-full border-b border-white/15" />
      </div>

      <div className="relative flex items-end gap-3 h-full">
        {data.map((d, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group z-10">
            <span className="font-mono text-[10px] text-slate-500 group-hover:text-emerald-400 transition-colors">
              {d.count}
            </span>
            <div
              title={`${d.label}: ${d.count}`}
              className="w-full rounded-t-lg transition-all duration-300 group-hover:brightness-125"
              style={{
                minHeight: 3,
                height: `${(d.count / max) * 100}%`,
                background: d.count > 0 ? 'linear-gradient(180deg, #00ff94 0%, #0d7045 100%)' : 'rgba(255,255,255,0.08)',
                boxShadow: d.count > 0 ? '0 0 12px rgba(0,255,148,0.2)' : 'none',
              }}
            />
            <span className="font-mono text-[10px] text-slate-400 truncate max-w-full">
              {d.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Donut (sentiment split) -----------------------------------------------
export function Donut({ segments, size = 130 }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="drop-shadow-lg">
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {segments.map((seg, i) => {
          const frac = seg.value / total;
          const dash = frac * c;
          const el = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={14}
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-offset}
              strokeLinecap="round"
            />
          );
          offset += dash;
          return el;
        })}
      </g>
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dy="0.35em"
        fill="#ffffff"
        fontSize="22"
        fontWeight="800"
        fontFamily="var(--mono)"
      >
        {total}
      </text>
    </svg>
  );
}
