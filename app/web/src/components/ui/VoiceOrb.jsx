import { motion } from 'framer-motion';

/**
 * 21st.dev Ultra-Tier Holographic Neural Voice Orb
 * States: 'idle' | 'listening' | 'thinking' | 'speaking'
 */
export default function VoiceOrb({ state = 'idle', size = 160, onToggleListen }) {
  const isSpeaking = state === 'speaking';
  const isListening = state === 'listening';
  const isThinking = state === 'thinking';

  // State-specific atmospheric color schemes
  const colorMap = {
    idle: {
      primary: '#00ff94',
      secondary: '#38bdf8',
      glow: 'rgba(0, 255, 148, 0.3)',
      blob: 'from-emerald-500 via-teal-600 to-cyan-800',
      ring: 'border-emerald-500/30',
    },
    listening: {
      primary: '#38bdf8',
      secondary: '#00ff94',
      glow: 'rgba(56, 189, 248, 0.45)',
      blob: 'from-cyan-400 via-emerald-400 to-blue-700',
      ring: 'border-cyan-400/60',
    },
    thinking: {
      primary: '#a78bfa',
      secondary: '#f472b6',
      glow: 'rgba(167, 139, 250, 0.45)',
      blob: 'from-violet-500 via-fuchsia-600 to-indigo-900',
      ring: 'border-violet-500/50',
    },
    speaking: {
      primary: '#00ff94',
      secondary: '#10b981',
      glow: 'rgba(0, 255, 148, 0.65)',
      blob: 'from-emerald-300 via-green-500 to-teal-800',
      ring: 'border-emerald-400/80',
    },
  }[state] || {
    primary: '#00ff94',
    secondary: '#38bdf8',
    glow: 'rgba(0, 255, 148, 0.3)',
    blob: 'from-emerald-500 via-teal-600 to-cyan-800',
    ring: 'border-emerald-500/30',
  };

  return (
    <div
      className="relative flex items-center justify-center cursor-pointer select-none group"
      style={{ width: size * 1.8, height: size * 1.8 }}
      onClick={onToggleListen}
      title={isListening ? 'Microphone is active (click to mute)' : 'Click to talk / activate voice input'}
    >
      {/* Background Volumetric Glow Halo */}
      <motion.div
        className="absolute inset-0 rounded-full blur-3xl pointer-events-none"
        animate={{
          scale: isSpeaking ? [1, 1.35, 1.15, 1.4, 1] : isListening ? [1, 1.25, 1] : isThinking ? [1, 1.15, 1] : [1, 1.06, 1],
          opacity: isSpeaking ? 0.85 : isListening ? 0.7 : isThinking ? 0.65 : 0.4,
        }}
        transition={{
          duration: isSpeaking ? 1.4 : isListening ? 1.6 : 3,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        style={{
          background: `radial-gradient(circle, ${colorMap.glow} 0%, transparent 70%)`,
        }}
      />

      {/* 3D Perspective Orbital Rings */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
        style={{ perspective: 1000 }}
      >
        {/* Orbital Ring 1 */}
        <motion.div
          className={`absolute rounded-full border border-dashed ${colorMap.ring}`}
          style={{ width: size * 1.5, height: size * 1.5 }}
          animate={{
            rotateX: [65, 75, 65],
            rotateY: [15, 30, 15],
            rotateZ: [0, 360],
          }}
          transition={{
            rotateZ: { duration: isSpeaking ? 6 : isThinking ? 3 : 14, repeat: Infinity, ease: 'linear' },
            rotateX: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
            rotateY: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
          }}
        />

        {/* Orbital Ring 2 (Opposite Axis) */}
        <motion.div
          className={`absolute rounded-full border border-dotted ${colorMap.ring}`}
          style={{ width: size * 1.35, height: size * 1.35 }}
          animate={{
            rotateX: [-60, -70, -60],
            rotateY: [-20, -35, -20],
            rotateZ: [360, 0],
          }}
          transition={{
            rotateZ: { duration: isSpeaking ? 8 : isThinking ? 4 : 18, repeat: Infinity, ease: 'linear' },
            rotateX: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
            rotateY: { duration: 5.5, repeat: Infinity, ease: 'easeInOut' },
          }}
        />

        {/* Ripple Wave 1 (Active Mode) */}
        {(isSpeaking || isListening) && (
          <motion.div
            className={`absolute rounded-full border ${colorMap.ring}`}
            initial={{ width: size * 0.9, height: size * 0.9, opacity: 0.9 }}
            animate={{
              width: size * 1.7,
              height: size * 1.7,
              opacity: 0,
            }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              ease: 'easeOut',
            }}
          />
        )}
      </div>

      {/* Thinking Conic Aura */}
      {isThinking && (
        <motion.div
          className="absolute rounded-full pointer-events-none blur-sm"
          style={{
            width: size * 1.25,
            height: size * 1.25,
            background: 'conic-gradient(from 0deg, transparent 0%, rgba(167, 139, 250, 0.9) 50%, transparent 100%)',
          }}
          animate={{ rotate: 360 }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
        />
      )}

      {/* Main 3D Glass Morphing Core */}
      <motion.div
        className={`relative rounded-full bg-gradient-to-tr ${colorMap.blob} shadow-2xl flex items-center justify-center overflow-hidden border border-white/30 backdrop-blur-md`}
        style={{
          width: size,
          height: size,
          boxShadow: `0 0 45px ${colorMap.glow}, inset 0 0 25px rgba(255,255,255,0.3)`,
        }}
        animate={{
          scale: isSpeaking ? [1, 1.12, 0.96, 1.1, 1] : isListening ? [1, 1.06, 1] : [1, 1.03, 1],
          borderRadius: isSpeaking
            ? ['50% 50% 50% 50%', '45% 55% 50% 50%', '52% 48% 54% 46%', '50% 50% 50% 50%']
            : '50%',
        }}
        transition={{
          duration: isSpeaking ? 0.9 : isListening ? 1.4 : 3,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        {/* Specular 3D Lighting Curve */}
        <div className="absolute top-2 left-4 w-1/2 h-1/3 rounded-full bg-gradient-to-b from-white/70 to-transparent blur-[3px] pointer-events-none" />
        <div className="absolute bottom-2 right-4 w-1/3 h-1/4 rounded-full bg-gradient-to-t from-black/40 to-transparent blur-[2px] pointer-events-none" />

        {/* Center Reactive Core Element */}
        <div className="relative z-10 flex flex-col items-center justify-center text-white">
          {isListening ? (
            <motion.div
              animate={{ scale: [1, 1.25, 1] }}
              transition={{ repeat: Infinity, duration: 1 }}
              className="flex items-center gap-1"
            >
              <span className="w-1.5 h-6 bg-white rounded-full shadow-[0_0_8px_#fff]" />
              <span className="w-1.5 h-10 bg-white rounded-full shadow-[0_0_10px_#fff]" />
              <span className="w-1.5 h-5 bg-white rounded-full shadow-[0_0_8px_#fff]" />
            </motion.div>
          ) : isThinking ? (
            <div className="relative w-8 h-8 flex items-center justify-center">
              <span className="absolute inset-0 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              <span className="w-2 h-2 rounded-full bg-white shadow-[0_0_8px_#fff]" />
            </div>
          ) : isSpeaking ? (
            <div className="flex items-center gap-1">
              {[14, 28, 20, 34, 22, 16].map((h, i) => (
                <motion.span
                  key={i}
                  className="w-1 bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                  animate={{ height: [h * 0.35, h, h * 0.25] }}
                  transition={{
                    repeat: Infinity,
                    duration: 0.5 + (i % 3) * 0.15,
                    repeatType: 'reverse',
                  }}
                  style={{ height: h }}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <motion.div
                animate={{ opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_12px_#00ff94]"
              />
              <span className="text-[10px] font-mono tracking-widest text-emerald-200 uppercase font-bold mt-2">
                ONLINE
              </span>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
