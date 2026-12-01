import { motion } from 'framer-motion';

/**
 * 21st.dev Fluid Audio Equalizer & Waveform Bar Visualizer
 */
export default function AudioVisualizer({
  active = false,
  mode = 'speaking', // 'speaking' | 'listening' | 'idle'
  barCount = 28,
  dark = false,
}) {
  const isSpeaking = active && mode === 'speaking';
  const isListening = active && mode === 'listening';
  const isThinking = active && mode === 'thinking';

  return (
    <div className={`relative flex items-center justify-center gap-1 h-14 px-5 py-2.5 rounded-2xl backdrop-blur-xl shadow-inner overflow-hidden border ${
      dark ? 'bg-black/50 border-white/10' : 'bg-slate-100/90 border-slate-200/80 shadow-slate-200/50'
    }`}>
      {/* Subtle background glow */}
      {(isSpeaking || isListening) && (
        <motion.div
          className="absolute inset-0 opacity-25 pointer-events-none blur-xl"
          animate={{
            background: isSpeaking
              ? 'radial-gradient(circle, rgba(0,255,148,0.5) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(56,189,248,0.5) 0%, transparent 70%)',
          }}
        />
      )}

      {Array.from({ length: barCount }).map((_, i) => {
        // Natural Gaussian curve distribution
        const centerDist = Math.abs(i - barCount / 2) / (barCount / 2);
        const peakHeight = Math.max(6, Math.round(36 * Math.cos(centerDist * 1.3)));

        const minH = isSpeaking || isListening ? 6 : isThinking ? 5 : 3;
        const maxH = isSpeaking
          ? peakHeight
          : isListening
          ? peakHeight * 0.75
          : isThinking
          ? 12
          : 4;

        return (
          <motion.div
            key={i}
            className={`w-1 rounded-full ${
              isSpeaking
                ? 'bg-gradient-to-t from-emerald-600 via-teal-500 to-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                : isListening
                ? 'bg-gradient-to-t from-cyan-600 via-sky-400 to-blue-300 shadow-[0_0_8px_rgba(14,165,233,0.5)]'
                : isThinking
                ? 'bg-gradient-to-t from-violet-600 via-purple-400 to-indigo-300 shadow-[0_0_8px_rgba(139,92,246,0.5)]'
                : dark ? 'bg-white/15' : 'bg-slate-300'
            }`}
            animate={{
              height: isSpeaking || isListening || isThinking
                ? [minH, maxH, minH * 1.4, maxH * 0.7, minH]
                : minH,
              opacity: isSpeaking || isListening ? [0.7, 1, 0.8, 1, 0.7] : 0.45,
            }}
            transition={{
              duration: isThinking ? 0.8 : 0.45 + (i % 4) * 0.12,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: (i * 0.035) % 0.4,
            }}
            style={{
              height: minH,
            }}
          />
        );
      })}
    </div>
  );
}
