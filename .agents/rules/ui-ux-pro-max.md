---
name: ui-ux-pro-max
description: UI/UX Pro Max design intelligence rules for Voice Agent SaaS
trigger: always_on
---

# UI/UX Pro Max Design Intelligence — Voice Agent SaaS

## Aesthetic Vision: Modern Dark Voice Console (ElevenLabs / Retell / Linear vibe)
- **Primary Canvas**: Deep Obsidian / Midnight Black (`#0a0a0f`, `#0d0d1a`, `#13131f`).
- **Primary Accent**: Neon Signal Green (`#00ff94` / `emerald-400`), signaling active voice, healthy connection, and live STT/TTS streams.
- **Secondary Accents**:
  - Electric Blue / Cyan (`#38bdf8`) for tenant telephony & network metrics.
  - Soft Violet (`#a78bfa`) for AI reasoning & tool execution (Cal.com, SMS, CRM).
  - Amber (`#fbbf24`) for warnings & pending actions.
  - Coral Red (`#f87171`) for errors & hang-ups.
- **Surface Elevation**:
  - `bg-surface-0`: `#0a0a0f` (base canvas)
  - `bg-surface-1`: `#0d0d1a` / `rgba(255,255,255,0.03)` with `border-white/10` and subtle backdrop blur
  - `bg-surface-2`: `#13131f` / `rgba(255,255,255,0.06)` with hover state highlight
- **Typography Pairing**:
  - Headings & Body: Inter / System Sans-serif (`var(--sans)`) for clean legibility.
  - Metrics, Timers, Latency & Live Transcripts: JetBrains Mono / SF Mono (`var(--mono)`) for precision technical feel.

## Voice AI UX Heuristics
1. **Live State Visual Feedback**:
   The user should always know the agent's exact state:
   - `IDLE`: Subtle breathing glow, warm standby.
   - `LISTENING`: Expanding radial ripples, green active audio ring.
   - `THINKING / PROCESSING`: Concentric rotating aura, soft violet/cyan gradient.
   - `SPEAKING`: Wave-modulated pulses, dynamic equalizer bars.
2. **Micro-interactions**:
   - Smooth entrance transitions for transcript messages (slide-up + fade-in).
   - High-contrast interactive chips for suggestion prompts with hover glow.
   - Copy-to-clipboard feedback on transcript messages and tool outputs.
3. **Information Hierarchy**:
   - Keep the live audio visualizer prominent and central during calls.
   - Keep technical diagnostics (latency, tool calls, STT confidence) accessible in a sleek collapsible bento or status pill.
