import { useState } from "react";
const USD_TO_INR = 83;
const stacks = [
  { id: "vapi_default", name: "Vapi (Default Stack)", tag: "FAST BUT EXPENSIVE", tagColor: "#F59E0B", color: "#F59E0B", description: "Vapi manages everything. Deepgram + OpenAI + ElevenLabs.", orchestrator: { name: "Vapi.ai", cost_per_min_inr: 4.15, note: "$0.05/min — confirmed vapi.ai/pricing" }, stt: { name: "Deepgram Nova-2", cost_per_min_inr: 0.83, note: "$0.0099/min pass-through" }, llm: { name: "OpenAI GPT-4o", cost_per_min_inr: 2.49, note: "$0.03/min avg — pass-through" }, tts: { name: "ElevenLabs", cost_per_min_inr: 1.66, note: "$0.02/min avg — pass-through" }, phone: { name: "Exotel", cost_per_min_inr: 0.75, note: "India calls" }, misc: { name: "R2 + Email", cost_per_min_inr: 0.04, note: "Negligible" }, total_per_min: 9.92, setup_days: 2, note: "Vapi calculator confirms: 1,000 min = $82–$129 total (~₹6,800–₹10,700)" },
  { id: "vapi_sarvam", name: "Vapi + Groq + Sarvam", tag: "VAPI OPTIMISED", tagColor: "#38BDF8", color: "#38BDF8", description: "Vapi orchestrator, swap to cheaper India-friendly models.", orchestrator: { name: "Vapi.ai", cost_per_min_inr: 4.15, note: "$0.05/min — unavoidable with Vapi" }, stt: { name: "Sarvam Saaras v2", cost_per_min_inr: 0.50, note: "₹30/hr = ₹0.50/min (from screenshot)" }, llm: { name: "Groq Llama 3.3 70B", cost_per_min_inr: 0.08, note: "Free tier" }, tts: { name: "Sarvam Bulbul-v2", cost_per_min_inr: 2.25, note: "₹3/1000 chars × 750 chars/min" }, phone: { name: "Exotel", cost_per_min_inr: 0.75, note: "India calls" }, misc: { name: "R2 + Email", cost_per_min_inr: 0.04, note: "Negligible" }, total_per_min: 7.77, setup_days: 3, note: "Saves ₹2.15/min vs Vapi default but ₹4.15 Vapi fee still applies." },
  { id: "pipecat_sarvam", name: "Pipecat + Sarvam", tag: "✅ RECOMMENDED", tagColor: "#00FF94", color: "#00FF94", description: "Open source. Zero platform fee. Best for India Hindi+English.", orchestrator: { name: "Pipecat (open source)", cost_per_min_inr: 0, note: "₹0 forever. Railway free tier." }, stt: { name: "Sarvam Saaras v2", cost_per_min_inr: 0.50, note: "₹30/hr = ₹0.50/min" }, llm: { name: "Groq Llama 3.3 70B", cost_per_min_inr: 0.08, note: "Free tier" }, tts: { name: "Sarvam Bulbul-v2", cost_per_min_inr: 2.25, note: "₹3/1000 chars × 750 chars/min" }, phone: { name: "Exotel", cost_per_min_inr: 0.75, note: "India calls" }, misc: { name: "R2 + Email", cost_per_min_inr: 0.04, note: "Negligible" }, total_per_min: 3.62, setup_days: 7, note: "Saves ₹6.30/min vs Vapi default. At 5,000 min/mo = ₹31,500/mo saved." },
  { id: "pipecat_deepgram", name: "Pipecat + Deepgram", tag: "PREMIUM ENGLISH", tagColor: "#A78BFA", color: "#A78BFA", description: "Best English voice. No platform fee. For English-first clients.", orchestrator: { name: "Pipecat (open source)", cost_per_min_inr: 0, note: "₹0 forever." }, stt: { name: "Deepgram Nova-2", cost_per_min_inr: 0.36, note: "$0.0043/min = ₹0.36/min" }, llm: { name: "Groq Llama 3.3 70B", cost_per_min_inr: 0.08, note: "Free tier" }, tts: { name: "ElevenLabs Turbo v2.5", cost_per_min_inr: 1.66, note: "$0.02/min avg" }, phone: { name: "Exotel", cost_per_min_inr: 0.75, note: "India calls" }, misc: { name: "R2 + Email", cost_per_min_inr: 0.04, note: "Negligible" }, total_per_min: 2.89, setup_days: 7, note: "$200 Deepgram free credit = ~460 hours. Best English voice quality." },
  { id: "livekit_sarvam", name: "LiveKit + Sarvam", tag: "ALTERNATE", tagColor: "#F472B6", color: "#F472B6", description: "Same cost as Pipecat+Sarvam. Choose if you need WebRTC/video later.", orchestrator: { name: "LiveKit (open source)", cost_per_min_inr: 0, note: "₹0 platform fee. Self-hosted." }, stt: { name: "Sarvam Saaras v2", cost_per_min_inr: 0.50, note: "₹0.50/min" }, llm: { name: "Groq Llama 3.3 70B", cost_per_min_inr: 0.08, note: "Free tier" }, tts: { name: "Sarvam Bulbul-v2", cost_per_min_inr: 2.25, note: "₹2.25/min" }, phone: { name: "Exotel", cost_per_min_inr: 0.75, note: "India calls" }, misc: { name: "R2 + Email", cost_per_min_inr: 0.04, note: "Negligible" }, total_per_min: 3.62, setup_days: 14, note: "Same cost as Pipecat. 2-week setup vs 1 week. Pick LiveKit for video features later." },
];
const plans = [
  { name: "Starter", price: 2999, mins: 300 },
  { name: "Growth", price: 4999, mins: 800 },
  { name: "Agency", price: 12999, mins: 2500 },
];
const nvidiaSTT = [
  { name: "Riva Parakeet-RNNT-XXL-1.1B", langs: "25 languages (multilingual)", type: "Self-hosted GPU", free: false, note: "Downloadable only. Need your own GPU or NVIDIA AI Enterprise." },
  { name: "Riva Parakeet-CTC-XL-0.6B", langs: "Mandarin + English", type: "Self-hosted GPU", free: false, note: "Mandarin-English code-switching. Not India-relevant." },
  { name: "Riva Parakeet-CTC-XXL-1.1B (Telephony)", langs: "English — phone tuned", type: "Self-hosted GPU", free: false, note: "Best English telephony STT! Fine-tuned for calls. But needs GPU." },
  { name: "NVIDIA Build LLMs (36 models)", langs: "Various LLMs", type: "Free API endpoint", free: true, note: "LLMs only — Nemotron, Llama, Mistral etc. No STT/TTS in free tier." },
];
export default function RealPricing() {
  const [activeStack, setActiveStack] = useState("pipecat_sarvam");
  const [tenants, setTenants] = useState(10);
  const [selectedPlan, setSelectedPlan] = useState(1);
  const [tab, setTab] = useState("stacks");
  const stack = stacks.find(s => s.id === activeStack);
  const plan = plans[selectedPlan];
  const totalMins = tenants * plan.mins;
  const totalInfraCost = Math.round(totalMins * stack.total_per_min);
  const totalRevenue = tenants * plan.price;
  const profit = totalRevenue - totalInfraCost;
  const margin = Math.round((profit / totalRevenue) * 100);
  const vapiDefaultCost = Math.round(totalMins * 9.92);
  const saving = vapiDefaultCost - totalInfraCost;
  return (
    <div style={{ background: "#07080F", minHeight: "100vh", color: "#CBD5E1", fontFamily: "'SF Mono','Courier New',monospace" }}>
      <div style={{ padding: "20px 24px 14px", borderBottom: "1px solid #0F1929", background: "#080C18" }}>
        <div style={{ fontSize: 9, letterSpacing: 4, color: "#1E3A5F", marginBottom: 6 }}>REAL NUMBERS · SEPT 2026</div>
        <h1 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#F0F6FF" }}>Accurate Pricing & Profit Table</h1>
        <p style={{ margin: "4px 0 0", color: "#334155", fontSize: 11 }}>Vapi actual · Sarvam screenshot · NVIDIA NGC · Pipecat open source</p>
      </div>
      <div style={{ display: "flex", borderBottom: "1px solid #0F1929" }}>
        {[{ id: "stacks", label: "📊 Stacks" }, { id: "profit", label: "💰 Profit Calc" }, { id: "nvidia", label: "🟢 NVIDIA" }, { id: "sarvam", label: "🇮🇳 Sarvam" }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ background: "transparent", border: "none", borderBottom: tab === t.id ? "2px solid #3B82F6" : "2px solid transparent", color: tab === t.id ? "#93C5FD" : "#334155", padding: "10px 16px", cursor: "pointer", fontSize: 11, fontFamily: "inherit", whiteSpace: "nowrap" }}>{t.label}</button>
        ))}
      </div>
      <div style={{ padding: "20px 24px" }}>
        {tab === "stacks" && (
          <div>
            <p style={{ color: "#475569", fontSize: 11, marginTop: 0 }}>All numbers verified from actual pricing pages. Lower cost/min = more profit for you.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 20 }}>
              {stacks.map(s => (
                <div key={s.id} onClick={() => setActiveStack(s.id)} style={{ background: activeStack === s.id ? s.color + "12" : "#0B0F1A", border: `1px solid ${activeStack === s.id ? s.color + "50" : "#0F1929"}`, borderRadius: 8, padding: "12px 14px", cursor: "pointer" }}>
                  <div style={{ fontSize: 9, letterSpacing: 2, color: s.tagColor, marginBottom: 4 }}>{s.tag}</div>
                  <div style={{ color: "#E2E8F0", fontSize: 11, fontWeight: 700, marginBottom: 8 }}>{s.name}</div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <div><div style={{ color: "#475569", fontSize: 9 }}>COST/MIN</div><div style={{ color: s.color, fontSize: 20, fontWeight: 800 }}>₹{s.total_per_min.toFixed(2)}</div></div>
                    <div style={{ textAlign: "right" }}><div style={{ color: "#475569", fontSize: 9 }}>SETUP</div><div style={{ color: "#64748B", fontSize: 12 }}>{s.setup_days}d</div></div>
                  </div>
                </div>
              ))}
            </div>
            {stack && (
              <div style={{ background: "#0B0F1A", border: `1px solid ${stack.color}30`, borderRadius: 10, overflow: "hidden" }}>
                <div style={{ background: stack.color + "12", padding: "12px 16px", borderBottom: `1px solid ${stack.color}20`, display: "flex", justifyContent: "space-between" }}>
                  <div><div style={{ color: stack.color, fontSize: 12, fontWeight: 700 }}>{stack.name}</div><div style={{ color: "#475569", fontSize: 11, marginTop: 2 }}>{stack.description}</div></div>
                  <div style={{ textAlign: "right" }}><div style={{ color: "#475569", fontSize: 9 }}>TOTAL/MIN</div><div style={{ color: stack.color, fontSize: 22, fontWeight: 800 }}>₹{stack.total_per_min.toFixed(2)}</div></div>
                </div>
                {[["Orchestrator", stack.orchestrator], ["STT (Ears)", stack.stt], ["LLM (Brain)", stack.llm], ["TTS (Voice)", stack.tts], ["Phone", stack.phone], ["Misc", stack.misc]].map(([label, item], i, arr) => (
                  <div key={label} style={{ display: "grid", gridTemplateColumns: "120px 1fr 70px", padding: "10px 16px", borderBottom: i < arr.length - 1 ? "1px solid #0F1929" : "none", gap: 12, alignItems: "center" }}>
                    <div style={{ color: "#475569", fontSize: 11 }}>{label}</div>
                    <div><div style={{ color: "#94A3B8", fontSize: 12 }}>{item.name}</div><div style={{ color: "#334155", fontSize: 10, marginTop: 2 }}>{item.note}</div></div>
                    <div style={{ color: item.cost_per_min_inr === 0 ? "#4ADE80" : "#FBBF24", fontSize: 12, fontWeight: 700, textAlign: "right" }}>{item.cost_per_min_inr === 0 ? "₹0 🎉" : `₹${item.cost_per_min_inr.toFixed(2)}`}</div>
                  </div>
                ))}
                <div style={{ padding: "10px 16px", background: "#080C18", borderTop: "1px solid #0F1929" }}>
                  <div style={{ color: "#64748B", fontSize: 10 }}>📌 {stack.note}</div>
                </div>
              </div>
            )}
            <div style={{ marginTop: 20 }}>
              <div style={{ color: "#334155", fontSize: 9, letterSpacing: 2, marginBottom: 10 }}>RANKED BY COST/MIN (LOWEST = BEST)</div>
              {[...stacks].sort((a, b) => a.total_per_min - b.total_per_min).map((s, i) => (
                <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "7px 0", borderBottom: "1px solid #0F1929" }}>
                  <div style={{ width: 20, color: "#334155", fontSize: 11 }}>#{i + 1}</div>
                  <div style={{ flex: 1, fontSize: 12, color: "#94A3B8" }}>{s.name}</div>
                  <div style={{ width: 100, height: 4, background: "#0F1929", borderRadius: 2, overflow: "hidden" }}>
                    <div style={{ height: 4, borderRadius: 2, width: `${(s.total_per_min / 9.92) * 100}%`, background: s.color }} />
                  </div>
                  <div style={{ color: i === 0 ? "#4ADE80" : i >= 3 ? "#F59E0B" : s.color, fontSize: 14, fontWeight: 800, width: 55, textAlign: "right" }}>₹{s.total_per_min.toFixed(2)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === "profit" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 20 }}>
              <div style={{ background: "#0B0F1A", border: "1px solid #0F1929", borderRadius: 8, padding: 12 }}>
                <div style={{ color: "#475569", fontSize: 9, letterSpacing: 2, marginBottom: 8 }}>SELECT STACK</div>
                {stacks.map(s => (<button key={s.id} onClick={() => setActiveStack(s.id)} style={{ display: "block", width: "100%", textAlign: "left", background: activeStack === s.id ? s.color + "15" : "transparent", border: `1px solid ${activeStack === s.id ? s.color + "40" : "transparent"}`, color: activeStack === s.id ? s.color : "#475569", padding: "5px 8px", borderRadius: 4, marginBottom: 3, cursor: "pointer", fontSize: 10, fontFamily: "inherit" }}>{s.name}</button>))}
              </div>
              <div style={{ background: "#0B0F1A", border: "1px solid #0F1929", borderRadius: 8, padding: 12 }}>
                <div style={{ color: "#475569", fontSize: 9, letterSpacing: 2, marginBottom: 8 }}>TENANTS</div>
                {[1, 5, 10, 25, 50].map(n => (<button key={n} onClick={() => setTenants(n)} style={{ background: tenants === n ? "#3B82F620" : "transparent", border: `1px solid ${tenants === n ? "#3B82F640" : "transparent"}`, color: tenants === n ? "#93C5FD" : "#475569", padding: "5px 10px", borderRadius: 4, marginBottom: 4, marginRight: 4, cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>{n}</button>))}
              </div>
              <div style={{ background: "#0B0F1A", border: "1px solid #0F1929", borderRadius: 8, padding: 12 }}>
                <div style={{ color: "#475569", fontSize: 9, letterSpacing: 2, marginBottom: 8 }}>PLAN</div>
                {plans.map((p, i) => (<button key={p.name} onClick={() => setSelectedPlan(i)} style={{ display: "block", width: "100%", textAlign: "left", background: selectedPlan === i ? "#A78BFA15" : "transparent", border: `1px solid ${selectedPlan === i ? "#A78BFA40" : "transparent"}`, color: selectedPlan === i ? "#A78BFA" : "#475569", padding: "5px 8px", borderRadius: 4, marginBottom: 3, cursor: "pointer", fontSize: 10, fontFamily: "inherit" }}>{p.name} ₹{p.price.toLocaleString("en-IN")}/mo ({p.mins}min)</button>))}
              </div>
            </div>
            <div style={{ background: "#0B0F1A", border: `1px solid ${stack.color}30`, borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
              <div style={{ background: stack.color + "10", padding: "10px 16px", borderBottom: `1px solid ${stack.color}20`, fontSize: 11, color: stack.color }}>{stack.name} · {tenants} tenants · {plan.name} · {totalMins.toLocaleString("en-IN")} min/mo</div>
              {[
                { label: "Monthly revenue", val: `₹${totalRevenue.toLocaleString("en-IN")}`, color: "#4ADE80", big: false },
                { label: "Your infra cost", val: `₹${totalInfraCost.toLocaleString("en-IN")}`, color: "#F59E0B", big: false },
                { label: "Gross profit", val: `₹${profit.toLocaleString("en-IN")}`, color: margin > 60 ? "#4ADE80" : "#FBBF24", big: true },
                { label: "Margin", val: `${margin}%`, color: margin > 60 ? "#4ADE80" : "#FBBF24", big: true },
                { label: "If you used Vapi default instead", val: `₹${vapiDefaultCost.toLocaleString("en-IN")}/mo cost`, color: "#F87171", big: false },
                { label: "You save vs Vapi default", val: `₹${saving.toLocaleString("en-IN")}/mo`, color: "#4ADE80", big: false },
              ].map((row, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "11px 16px", borderBottom: i < 5 ? "1px solid #0F1929" : "none" }}>
                  <span style={{ color: "#64748B", fontSize: 12 }}>{row.label}</span>
                  <span style={{ color: row.color, fontSize: row.big ? 16 : 13, fontWeight: row.big ? 800 : 600 }}>{row.val}</span>
                </div>
              ))}
            </div>
            <div style={{ color: "#334155", fontSize: 9, letterSpacing: 2, marginBottom: 10 }}>PROFIT AT SCALE — {stack.name.toUpperCase()}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 8 }}>
              {[1, 5, 10, 25, 50].map(n => {
                const rev = n * plan.price; const cost = Math.round(n * plan.mins * stack.total_per_min); const p = rev - cost; const m = Math.round((p / rev) * 100);
                return (<div key={n} style={{ background: n === tenants ? stack.color + "12" : "#0B0F1A", border: `1px solid ${n === tenants ? stack.color + "40" : "#0F1929"}`, borderRadius: 8, padding: 12, textAlign: "center" }}>
                  <div style={{ color: "#475569", fontSize: 10 }}>{n} client{n > 1 ? "s" : ""}</div>
                  <div style={{ color: stack.color, fontSize: 14, fontWeight: 800, margin: "4px 0" }}>{p >= 100000 ? `₹${(p / 100000).toFixed(1)}L` : `₹${Math.round(p / 1000)}K`}</div>
                  <div style={{ color: "#334155", fontSize: 10 }}>{m}% margin</div>
                </div>);
              })}
            </div>
          </div>
        )}
        {tab === "nvidia" && (
          <div>
            <div style={{ background: "#0A1628", border: "1px solid #1E3A5F", borderRadius: 8, padding: 14, marginBottom: 20 }}>
              <div style={{ color: "#93C5FD", fontSize: 11, marginBottom: 8, fontWeight: 700 }}>⚠️ KEY FINDING — NVIDIA for Voice Agents</div>
              <div style={{ color: "#64748B", fontSize: 12, lineHeight: 1.8 }}>
                NGC Catalog STT filter: shows <strong style={{ color: "#94A3B8" }}>3 models</strong> — all Riva Parakeet. All downloadable/self-hosted. No free API.<br />
                NVIDIA Build free endpoints: <strong style={{ color: "#94A3B8" }}>36 models, LLMs only</strong> — Nemotron, Llama, Mistral etc. No STT or TTS.<br />
                <strong style={{ color: "#F59E0B" }}>Bottom line: NVIDIA ≠ useful for voice pipeline today unless you own a GPU server.</strong>
              </div>
            </div>
            {nvidiaSTT.map((m, i) => (
              <div key={i} style={{ background: "#0B0F1A", border: "1px solid #0F1929", borderRadius: 8, padding: 14, marginBottom: 8, display: "grid", gridTemplateColumns: "1fr 120px", gap: 12 }}>
                <div>
                  <div style={{ color: "#94A3B8", fontSize: 12, fontWeight: 700 }}>{m.name}</div>
                  <div style={{ color: "#475569", fontSize: 11, marginTop: 2 }}>{m.langs}</div>
                  <div style={{ color: "#334155", fontSize: 11, marginTop: 4 }}>{m.note}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ background: m.free ? "#14532D20" : "#1C110820", color: m.free ? "#4ADE80" : "#F59E0B", fontSize: 10, padding: "3px 8px", borderRadius: 4, display: "inline-block" }}>{m.type}</div>
                </div>
              </div>
            ))}
            <div style={{ background: "#052e1615", border: "1px solid #14532D40", borderRadius: 8, padding: 14, marginTop: 4 }}>
              <div style={{ color: "#4ADE80", fontSize: 11, marginBottom: 8 }}>✅ How to use NVIDIA for FREE right now</div>
              <div style={{ color: "#64748B", fontSize: 12, lineHeight: 1.8 }}>
                • <strong style={{ color: "#86EFAC" }}>LLM: build.nvidia.com</strong> → Use Nemotron-Ultra or Llama 3.3 as your brain. Free API.<br />
                • <strong style={{ color: "#86EFAC" }}>STT testing: Google Colab + T4 GPU</strong> → Run Parakeet-CTC-XXL (telephony) free on Colab. Best English phone STT.<br />
                • <strong style={{ color: "#86EFAC" }}>Production STT: Use Sarvam/Deepgram API</strong> → Don't self-host GPU for STT unless 100k+ min/mo.
              </div>
            </div>
          </div>
        )}
        {tab === "sarvam" && (
          <div>
            <div style={{ background: "#0B0F1A", border: "1px solid #0F1929", borderRadius: 10, overflow: "hidden", marginBottom: 20 }}>
              <div style={{ background: "#1E3A5F20", padding: "10px 16px", borderBottom: "1px solid #0F1929" }}>
                <div style={{ color: "#93C5FD", fontSize: 11, letterSpacing: 2 }}>🇮🇳 SARVAM AI — VERIFIED FROM YOUR SCREENSHOT</div>
              </div>
              <div style={{ padding: "14px 16px", borderBottom: "1px solid #0F1929" }}>
                <div style={{ color: "#A78BFA", fontSize: 10, letterSpacing: 2, marginBottom: 10 }}>TTS (BULBUL-V2)</div>
                {[["Real-time", "₹3.00 / 1,000 chars", "≈ ₹2.25/min (750 chars/min avg AI speech)"], ["Streaming", "₹3.00 / 1,000 chars", "Same price. Use this for voice agents."]].map(([t, p, n], i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "100px 160px 1fr", padding: "7px 0", borderBottom: "1px solid #0F1929", fontSize: 12, gap: 12 }}>
                    <span style={{ color: "#475569" }}>{t}</span><span style={{ color: "#FBBF24", fontWeight: 700 }}>{p}</span><span style={{ color: "#334155" }}>{n}</span>
                  </div>
                ))}
              </div>
              <div style={{ padding: "14px 16px", borderBottom: "1px solid #0F1929" }}>
                <div style={{ color: "#38BDF8", fontSize: 10, letterSpacing: 2, marginBottom: 10 }}>STT (SAARAS V2)</div>
                {[["Real-time", "₹30.00 / hr", "₹0.50/min — Use for voice calls"], ["Streaming", "₹30.00 / hr", "₹0.50/min — streaming mode"], ["Batch", "₹30.00 / hr", "₹0.50/min — post-call transcript"], ["+ Diarization", "₹45.00 / hr", "₹0.75/min — not needed for single-caller agent"]].map(([t, p, n], i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "120px 120px 1fr", padding: "7px 0", borderBottom: "1px solid #0F1929", fontSize: 12, gap: 12 }}>
                    <span style={{ color: "#475569" }}>{t}</span><span style={{ color: "#FBBF24", fontWeight: 700 }}>{p}</span><span style={{ color: "#334155" }}>{n}</span>
                  </div>
                ))}
              </div>
              <div style={{ padding: "14px 16px" }}>
                <div style={{ color: "#4ADE80", fontSize: 10, letterSpacing: 2, marginBottom: 10 }}>LLM MODELS</div>
                {[["Sarvam 105B", "₹29.28 / ₹10.98 / ₹73.20", "cheapest, India-tuned LLM"], ["Gemma-4 31B", "₹36.60 / ₹13.73 / ₹91.50", "per 1M input/cached/output"], ["GLM 5.2", "₹128.10 / ₹23.79 / ₹402.60", "most expensive on Sarvam"]].map(([m, p, n], i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "120px 240px 1fr", padding: "7px 0", borderBottom: i < 2 ? "1px solid #0F1929" : "none", fontSize: 12, gap: 12 }}>
                    <span style={{ color: "#475569" }}>{m}</span><span style={{ color: "#FBBF24", fontWeight: 700 }}>{p}</span><span style={{ color: "#334155" }}>{n}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ color: "#334155", fontSize: 9, letterSpacing: 2, marginBottom: 10 }}>SARVAM VS DEEPGRAM — PICK THE RIGHT ONE</div>
            {[
              { item: "STT price/min", sarvam: "₹0.50", deepgram: "₹0.36", winner: "deepgram" },
              { item: "Hindi STT quality", sarvam: "⭐⭐⭐⭐⭐ Best", deepgram: "⭐⭐⭐ OK", winner: "sarvam" },
              { item: "English STT quality", sarvam: "⭐⭐⭐⭐ Good", deepgram: "⭐⭐⭐⭐⭐ Best", winner: "deepgram" },
              { item: "TTS Hindi quality", sarvam: "⭐⭐⭐⭐⭐ Best", deepgram: "⭐⭐ Robotic", winner: "sarvam" },
              { item: "TTS price/min", sarvam: "₹2.25", deepgram: "₹0.90", winner: "deepgram" },
              { item: "India-tuned LLM", sarvam: "✅ Sarvam 105B", deepgram: "❌", winner: "sarvam" },
              { item: "Free credits", sarvam: "✅ Indian devs", deepgram: "$200 credit", winner: "tie" },
            ].map((row, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "150px 1fr 1fr", padding: "9px 12px", fontSize: 11, gap: 12, background: i % 2 === 0 ? "#0B0F1A" : "#080C18", borderBottom: "1px solid #0F1929" }}>
                <span style={{ color: "#475569" }}>{row.item}</span>
                <span style={{ color: row.winner === "sarvam" ? "#4ADE80" : "#64748B", fontWeight: row.winner === "sarvam" ? 700 : 400 }}>{row.sarvam}</span>
                <span style={{ color: row.winner === "deepgram" ? "#4ADE80" : "#64748B", fontWeight: row.winner === "deepgram" ? 700 : 400 }}>{row.deepgram}</span>
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 1fr", padding: "4px 12px", fontSize: 9, color: "#1E3A5F", letterSpacing: 1 }}>
              <span></span><span>SARVAM</span><span>DEEPGRAM</span>
            </div>
            <div style={{ marginTop: 14, background: "#052e1615", border: "1px solid #14532D40", borderRadius: 8, padding: 14 }}>
              <div style={{ color: "#4ADE80", fontSize: 11, marginBottom: 6 }}>✅ Smart Strategy — Use Both</div>
              <div style={{ color: "#64748B", fontSize: 12, lineHeight: 1.8 }}>
                <strong style={{ color: "#86EFAC" }}>Detect language in first 3 seconds</strong> of the call.<br />
                <strong style={{ color: "#86EFAC" }}>Hindi caller → route to Sarvam</strong> STT + Bulbul TTS. Sounds local, natural.<br />
                <strong style={{ color: "#86EFAC" }}>English caller → route to Deepgram</strong> + ElevenLabs. Cheaper + better quality.<br />
                This dual-pipeline is your biggest edge vs any competitor.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
