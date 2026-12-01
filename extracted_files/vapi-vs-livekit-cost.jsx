import { useState } from "react";

const tools = [
  {
    role: "📞 Phone / Call Routing",
    job: "Receives calls, routes to your AI",
    primary: { name: "Exotel", cost: "₹0.75/min", free: false, note: "India-native, best SIP support" },
    free: { name: "Twilio (trial)", cost: "$15 free credit", note: "~333 mins free. Then $0.0085/min (~₹0.72)" },
    alternatives: [
      { name: "Plivo", cost: "₹0.50/min", note: "Cheaper than Exotel, good India coverage" },
      { name: "Servetel", cost: "₹0.40/min", note: "India-only, very cheap" },
      { name: "Twilio", cost: "₹0.72/min", note: "Global, best docs, slightly pricier" },
    ],
  },
  {
    role: "🎙️ STT — Ears (Voice → Text)",
    job: "Converts what caller says into text",
    primary: { name: "Deepgram Nova-2", cost: "$0.0043/min (₹0.36)", free: true, note: "$200 free = 770 hours" },
    free: { name: "Deepgram free credit", cost: "$200 (~₹16,600)", note: "Enough for your entire first 6 months of testing" },
    alternatives: [
      { name: "Sarvam Saaras v2", cost: "Free for Indian devs", note: "BEST for Hindi/Indic languages. Apply at sarvam.ai" },
      { name: "Google STT", cost: "$0.016/min (₹1.33)", free: true, note: "$300 credit (90 days). Best Hindi accuracy." },
      { name: "AssemblyAI", cost: "$0.012/min (₹1.00)", free: true, note: "$50 free credit. Good quality." },
      { name: "Whisper (OpenAI)", cost: "$0.006/min (₹0.50)", free: false, note: "Cheaper but higher latency. Not good for real-time." },
    ],
  },
  {
    role: "🧠 LLM — Brain (Thinking)",
    job: "Reads text, decides what to reply",
    primary: { name: "Groq + Llama 3.3", cost: "FREE tier", free: true, note: "Fastest inference. Free tier covers 50+ tenants." },
    free: { name: "Groq free tier", cost: "Free", note: "6,000 tokens/min. More than enough for voice calls." },
    alternatives: [
      { name: "GPT-4o-mini", cost: "$0.15/1M tokens", free: true, note: "$5 free credit. Slower than Groq but very capable." },
      { name: "Gemini 1.5 Flash", cost: "Free tier (generous)", free: true, note: "Google AI Studio. 1M tokens/day free. Good quality." },
      { name: "Together AI", cost: "$0.20/1M tokens", free: true, note: "$25 free credit. Llama 3 hosted, faster than self-host." },
      { name: "Ollama (self-host)", cost: "₹0 forever", free: true, note: "Run Llama 3 on your own server. Free but needs a GPU server." },
    ],
  },
  {
    role: "🔊 TTS — Voice (Text → Speech)",
    job: "Converts AI reply into human-sounding audio",
    primary: { name: "ElevenLabs Turbo v2.5", cost: "$5/mo (30K chars)", free: true, note: "Most human-sounding. Free: 10K chars/mo" },
    free: { name: "ElevenLabs free tier", cost: "10,000 chars/mo", note: "About 15-20 minutes of speech. Enough for testing." },
    alternatives: [
      { name: "Sarvam Bulbul-v2", cost: "Free for Indian devs", note: "BEST Hindi/Indic TTS. Apply at sarvam.ai. Use for Hindi callers." },
      { name: "Deepgram Aura", cost: "Included in $200 credit", free: true, note: "Fast, decent quality. Not as human as ElevenLabs." },
      { name: "Google TTS", cost: "Included in $300 credit", free: true, note: "OK quality. Good Hindi support." },
      { name: "OpenAI TTS", cost: "$0.015/1K chars", free: true, note: "$5 free credit. Natural voices (alloy, nova, shimmer)." },
    ],
  },
  {
    role: "🔗 Orchestration — The Connector",
    job: "Connects STT + LLM + TTS in real-time during a call",
    primary: { name: "Vapi.ai", cost: "$0.05/min PLATFORM FEE + infra", free: true, note: "$25 free credit. Fastest setup (2 days)." },
    free: { name: "Vapi $25 credit", cost: "~500 mins free", note: "After that: $0.05/min on top of your STT/LLM/TTS costs." },
    alternatives: [
      { name: "LiveKit Agents", cost: "₹0 forever (open source)", free: true, note: "Self-hosted. No platform fee. 2-week setup." },
      { name: "Retell AI", cost: "$0.07/min platform fee", free: true, note: "$10 free credit. Similar to Vapi, slightly more expensive." },
      { name: "Bolna", cost: "Free tier available", free: true, note: "Indian startup. Good for India use case. Early stage." },
      { name: "Pipecat (Daily.co)", cost: "₹0 (open source)", free: true, note: "Open source like LiveKit. Python-based. Less popular." },
    ],
  },
  {
    role: "🗄️ Database",
    job: "Stores all your data — tenants, calls, contacts, KB",
    primary: { name: "Supabase", cost: "Free (500MB)", free: true, note: "Postgres + pgvector + Auth + Storage. All-in-one." },
    free: { name: "Supabase free tier", cost: "Free forever (up to 500MB)", note: "Easily handles first 50 tenants. Upgrade at $25/mo when needed." },
    alternatives: [
      { name: "PlanetScale", cost: "Free tier", free: true, note: "MySQL-based. No pgvector (need separate vector DB)." },
      { name: "Neon", cost: "Free tier", free: true, note: "Serverless Postgres. Supports pgvector. Good alternative." },
      { name: "Firebase", cost: "Free tier (Spark plan)", free: true, note: "NoSQL. Easier but no vector search. Google ecosystem." },
    ],
  },
  {
    role: "📁 Recording Storage",
    job: "Stores call audio files (MP3/WAV)",
    primary: { name: "Cloudflare R2", cost: "Free 10GB/mo", free: true, note: "ZERO egress fees. Best deal for audio files." },
    free: { name: "R2 free tier", cost: "10GB free/mo", note: "At ~1MB per call, that's 10,000 calls/mo free." },
    alternatives: [
      { name: "Supabase Storage", cost: "Free 1GB", free: true, note: "Already in your stack. Use for small volume." },
      { name: "Backblaze B2", cost: "$0.006/GB", free: false, note: "Cheapest paid option. S3-compatible." },
      { name: "AWS S3", cost: "$0.023/GB + egress fees", free: true, note: "12 months free (5GB). Egress fees add up fast." },
    ],
  },
  {
    role: "✉️ Email",
    job: "Sends post-call summaries to business owners",
    primary: { name: "Resend", cost: "Free 3,000/mo", free: true, note: "Best developer experience. Clean API." },
    free: { name: "Resend free tier", cost: "3,000 emails/mo free", note: "At 1 email per call, covers 3,000 calls/mo free." },
    alternatives: [
      { name: "SendGrid", cost: "Free 100/day", free: true, note: "Reliable. 100 emails/day free forever." },
      { name: "Brevo (Sendinblue)", cost: "Free 300/day", free: true, note: "Good free tier. India-friendly." },
      { name: "Nodemailer + Gmail", cost: "Free", free: true, note: "Use your Gmail for very low volume. Not for production." },
    ],
  },
  {
    role: "💬 SMS / WhatsApp",
    job: "Sends booking confirmations, alerts to callers + owners",
    primary: { name: "MSG91", cost: "₹0.15/SMS, ₹0.30/WhatsApp msg", free: true, note: "India-native. Trial credits available." },
    free: { name: "MSG91 trial", cost: "Free trial credits", note: "Enough for testing. Then very cheap per message." },
    alternatives: [
      { name: "Twilio SMS", cost: "$0.0079/SMS", free: true, note: "Included in $15 trial credit." },
      { name: "Gupshup", cost: "Free WhatsApp sandbox", free: true, note: "Good WhatsApp Business API for India." },
      { name: "Kaleyra", cost: "Trial available", free: true, note: "India-native. Competitive pricing." },
    ],
  },
  {
    role: "📅 Appointments",
    job: "Books calendar slots when AI makes an appointment",
    primary: { name: "Cal.com (self-hosted)", cost: "Free forever", free: true, note: "Open source. Host on Railway free tier." },
    free: { name: "Cal.com self-hosted", cost: "Free", note: "Full API. Connects to Google Calendar, Outlook." },
    alternatives: [
      { name: "Cal.com Cloud", cost: "$12/mo per user", free: true, note: "15-day free trial. Easier setup, no self-hosting." },
      { name: "Google Calendar API", cost: "Free", free: true, note: "If businesses use Google Workspace. Direct API." },
      { name: "Calendly API", cost: "$8/mo", free: false, note: "No self-host option. Easier for non-technical clients." },
    ],
  },
  {
    role: "💳 Payments",
    job: "Collects monthly subscription from your clients",
    primary: { name: "Razorpay", cost: "2% per transaction", free: true, note: "India-native. Subscriptions + UPI + cards." },
    free: { name: "Razorpay", cost: "No monthly fee. Pay per transaction.", note: "Best for India. Supports INR subscriptions natively." },
    alternatives: [
      { name: "Stripe", cost: "2.9% + ₹25 per txn", free: false, note: "Better for international clients. Higher fees in India." },
      { name: "Cashfree", cost: "1.75% per txn", free: false, note: "Cheaper than Razorpay. Good India alternative." },
      { name: "PayU", cost: "2% per txn", free: false, note: "Popular in India. Similar to Razorpay." },
    ],
  },
  {
    role: "🖥️ Frontend Hosting",
    job: "Hosts your dashboard website",
    primary: { name: "Vercel", cost: "Free tier", free: true, note: "Best for Next.js. Auto-deploy from GitHub." },
    free: { name: "Vercel free tier", cost: "Free forever for hobby/startup", note: "Unlimited deploys. Edge CDN. Custom domain." },
    alternatives: [
      { name: "Netlify", cost: "Free tier", free: true, note: "Similar to Vercel. Good free tier." },
      { name: "Cloudflare Pages", cost: "Free tier", free: true, note: "Fastest CDN. Unlimited bandwidth free." },
    ],
  },
  {
    role: "⚙️ Backend Hosting",
    job: "Hosts your FastAPI server",
    primary: { name: "Railway", cost: "Free tier ($5 credit/mo)", free: true, note: "Easiest deployment. Docker support." },
    free: { name: "Railway free tier", cost: "$5 credit/mo free", note: "Enough for light load. Upgrade at $20/mo when needed." },
    alternatives: [
      { name: "Render", cost: "Free tier (sleeps after 15min)", free: true, note: "Free but slow cold starts. OK for low traffic." },
      { name: "Fly.io", cost: "Free tier", free: true, note: "Better performance than Render. More complex setup." },
      { name: "Google Cloud Run", cost: "Free tier (2M requests/mo)", free: true, note: "Scales to zero. Good for sporadic traffic." },
    ],
  },
];

const vapiCost = {
  scenario: "10 tenants × 500 min/mo each = 5,000 min/mo",
  breakdown: [
    { item: "Vapi platform fee", calc: "5,000 min × $0.05", inr: "₹20,800", note: "The biggest cost. This is Vapi's charge, not API costs." },
    { item: "Exotel (calls)", calc: "5,000 min × ₹0.75", inr: "₹3,750", note: "Per-minute call routing" },
    { item: "Deepgram STT", calc: "5,000 min × ₹0.36", inr: "₹1,800", note: "After $200 free credit is used" },
    { item: "Groq LLM", calc: "5,000 min × ₹0.08", inr: "₹400", note: "Usually free tier covers this" },
    { item: "ElevenLabs TTS", calc: "5,000 min × ₹0.50", inr: "₹2,500", note: "At $5/mo plan with 30K chars" },
    { item: "R2 + Email + misc", calc: "—", inr: "₹500", note: "Negligible at this scale" },
  ],
  total: "~₹29,750/mo",
  revenue: "10 × ₹4,999 = ₹49,990/mo",
  profit: "₹20,240/mo (~40% margin)",
  verdict: "Vapi eats 42% of your revenue at scale. Fine for first 3 months. Painful after.",
};

const livekitCost = {
  scenario: "10 tenants × 500 min/mo each = 5,000 min/mo",
  breakdown: [
    { item: "LiveKit platform fee", calc: "5,000 min × ₹0", inr: "₹0", note: "Open source. You pay nothing to LiveKit." },
    { item: "Exotel (calls)", calc: "5,000 min × ₹0.75", inr: "₹3,750", note: "Same as Vapi" },
    { item: "Deepgram STT", calc: "5,000 min × ₹0.36", inr: "₹1,800", note: "Same as Vapi" },
    { item: "Groq LLM", calc: "5,000 min × ₹0.08", inr: "₹400", note: "Same as Vapi" },
    { item: "ElevenLabs TTS", calc: "5,000 min × ₹0.50", inr: "₹2,500", note: "Same as Vapi" },
    { item: "LiveKit Cloud (optional)", calc: "Self-hosted = ₹0", inr: "₹0–₹1,600", note: "Self-host on Railway ₹0. Or LiveKit Cloud ~$20/mo." },
    { item: "R2 + Email + misc", calc: "—", inr: "₹500", note: "Same as Vapi" },
  ],
  total: "~₹8,950/mo",
  revenue: "10 × ₹4,999 = ₹49,990/mo",
  profit: "₹41,040/mo (~82% margin)",
  verdict: "LiveKit saves you ₹20,800/mo at 10 tenants. That's ₹2.5L/year back in your pocket.",
};

const decision = [
  { phase: "Weeks 1–4", tenants: "0–3 clients", use: "Vapi", why: "Ship fast. Validate. Don't waste 2 weeks on infra before you know anyone will pay.", cost: "~₹0 (free credits)" },
  { phase: "Month 2–3", tenants: "3–10 clients", use: "Vapi still", why: "You're still learning what breaks. Let Vapi handle the infra headaches.", cost: "~₹8,000–25,000/mo" },
  { phase: "Month 4+", tenants: "10+ clients", use: "Migrate to LiveKit", why: "Vapi fee now costs ₹20K+/mo. LiveKit migration saves you ₹2.5L/year.", cost: "~₹9,000/mo (infra only)" },
];

export default function CostComparison() {
  const [tab, setTab] = useState("tools");
  const [expanded, setExpanded] = useState(null);
  const [altOpen, setAltOpen] = useState(null);

  return (
    <div style={{
      background: "#060910",
      minHeight: "100vh",
      color: "#CBD5E1",
      fontFamily: "'SF Mono', 'Fira Code', 'Courier New', monospace",
    }}>
      {/* Header */}
      <div style={{
        padding: "24px 28px 16px",
        borderBottom: "1px solid #0F1929",
        background: "linear-gradient(180deg, #080C18 0%, #060910 100%)",
      }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: "#1E3A5F", marginBottom: 8 }}>
          COST ANALYSIS
        </div>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#F0F6FF", letterSpacing: -0.5 }}>
          Vapi vs LiveKit
          <span style={{ color: "#1E4D8C", fontWeight: 400 }}> — what it actually costs you</span>
        </h1>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 0, borderBottom: "1px solid #0F1929" }}>
        {[
          { id: "tools", label: "🛠 All Tools + Free Alternatives" },
          { id: "vapi", label: "⚡ Vapi Cost" },
          { id: "livekit", label: "🔓 LiveKit Cost" },
          { id: "decision", label: "✅ When to Switch" },
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            background: tab === t.id ? "#0A1628" : "transparent",
            border: "none",
            borderBottom: tab === t.id ? "2px solid #3B82F6" : "2px solid transparent",
            color: tab === t.id ? "#93C5FD" : "#334155",
            padding: "12px 16px",
            cursor: "pointer",
            fontSize: 11,
            fontFamily: "inherit",
            letterSpacing: 0.5,
            whiteSpace: "nowrap",
          }}>{t.label}</button>
        ))}
      </div>

      <div style={{ padding: "24px 28px" }}>

        {/* TOOLS TAB */}
        {tab === "tools" && (
          <div>
            <p style={{ color: "#475569", fontSize: 12, marginTop: 0, marginBottom: 20 }}>
              Every tool you need. Click any row to see free alternatives. 🟢 = has free tier
            </p>
            {tools.map((tool, i) => (
              <div key={i} style={{ marginBottom: 8 }}>
                {/* Main row */}
                <div
                  onClick={() => setExpanded(expanded === i ? null : i)}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "200px 1fr 140px 28px",
                    gap: 12,
                    padding: "12px 14px",
                    background: expanded === i ? "#0A1628" : "#0B0F1A",
                    border: `1px solid ${expanded === i ? "#1E3A5F" : "#0F1929"}`,
                    borderRadius: expanded === i ? "8px 8px 0 0" : 8,
                    cursor: "pointer",
                    alignItems: "center",
                    transition: "all 0.1s",
                  }}
                >
                  <div>
                    <div style={{ color: "#93C5FD", fontSize: 11, fontWeight: 700 }}>{tool.role}</div>
                    <div style={{ color: "#334155", fontSize: 10, marginTop: 2 }}>{tool.job}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ color: "#F0F6FF", fontSize: 12, fontWeight: 600 }}>{tool.primary.name}</span>
                    {tool.primary.free && (
                      <span style={{
                        background: "#14532D20", border: "1px solid #14532D60",
                        color: "#4ADE80", fontSize: 9, padding: "1px 6px", borderRadius: 3,
                        letterSpacing: 1,
                      }}>FREE TIER</span>
                    )}
                  </div>
                  <div style={{ color: "#FBBF24", fontSize: 11, textAlign: "right" }}>{tool.primary.cost}</div>
                  <div style={{ color: "#334155", textAlign: "right" }}>
                    {expanded === i ? "▲" : "▼"}
                  </div>
                </div>

                {/* Expanded alternatives */}
                {expanded === i && (
                  <div style={{
                    background: "#080C18",
                    border: "1px solid #1E3A5F",
                    borderTop: "none",
                    borderRadius: "0 0 8px 8px",
                    overflow: "hidden",
                  }}>
                    {/* Free option highlight */}
                    <div style={{
                      background: "#052e1620",
                      borderBottom: "1px solid #0F2910",
                      padding: "10px 14px",
                      display: "flex", alignItems: "center", gap: 12,
                    }}>
                      <span style={{ color: "#4ADE80", fontSize: 10, letterSpacing: 2, whiteSpace: "nowrap" }}>🟢 FREE OPTION</span>
                      <span style={{ color: "#86EFAC", fontSize: 12, fontWeight: 700 }}>{tool.free.name}</span>
                      <span style={{ color: "#166534", fontSize: 11, marginLeft: "auto" }}>{tool.free.cost}</span>
                    </div>
                    <div style={{ padding: "6px 14px 6px 14px" }}>
                      <div style={{ color: "#1D4ED8", fontSize: 9, letterSpacing: 2, padding: "8px 0 6px" }}>
                        ALL ALTERNATIVES
                      </div>
                      {tool.alternatives.map((alt, j) => (
                        <div key={j} style={{
                          display: "grid", gridTemplateColumns: "160px 120px 1fr",
                          padding: "7px 0",
                          borderBottom: j < tool.alternatives.length - 1 ? "1px solid #0F1929" : "none",
                          gap: 12, alignItems: "center",
                        }}>
                          <span style={{ color: "#94A3B8", fontSize: 12 }}>{alt.name}</span>
                          <span style={{ color: "#FBBF24", fontSize: 11 }}>{alt.cost}</span>
                          <span style={{ color: "#475569", fontSize: 11 }}>{alt.note}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{
                      padding: "8px 14px",
                      background: "#0A0F1A",
                      borderTop: "1px solid #0F1929",
                    }}>
                      <span style={{ color: "#334155", fontSize: 10 }}>Note: </span>
                      <span style={{ color: "#475569", fontSize: 10 }}>{tool.primary.note}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* VAPI TAB */}
        {tab === "vapi" && (
          <div>
            <div style={{
              background: "#1C1108", border: "1px solid #92400E40",
              borderRadius: 10, padding: 16, marginBottom: 24,
            }}>
              <div style={{ color: "#F59E0B", fontSize: 11, letterSpacing: 2, marginBottom: 6 }}>⚠️ THE VAPI TAX</div>
              <div style={{ color: "#FDE68A", fontSize: 14, fontWeight: 700 }}>
                Vapi charges $0.05/min (~₹4.15/min) on top of ALL your other API costs.
              </div>
              <div style={{ color: "#92400E", fontSize: 12, marginTop: 6 }}>
                This is their platform fee for connecting STT + LLM + TTS for you. You pay this forever.
              </div>
            </div>

            <div style={{ color: "#475569", fontSize: 11, letterSpacing: 2, marginBottom: 12 }}>
              SCENARIO: {vapiCost.scenario}
            </div>

            <div style={{
              background: "#0B0F1A", border: "1px solid #0F1929",
              borderRadius: 10, overflow: "hidden", marginBottom: 20,
            }}>
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 120px 80px",
                padding: "8px 16px", background: "#080C18",
                borderBottom: "1px solid #0F1929",
                fontSize: 10, letterSpacing: 2, color: "#1E3A5F",
              }}>
                <span>COST ITEM</span><span style={{ textAlign: "right" }}>CALCULATION</span>
                <span style={{ textAlign: "right" }}>TOTAL</span>
              </div>
              {vapiCost.breakdown.map((row, i) => (
                <div key={i} style={{
                  display: "grid", gridTemplateColumns: "1fr 120px 80px",
                  padding: "11px 16px",
                  borderBottom: i < vapiCost.breakdown.length - 1 ? "1px solid #0F1929" : "none",
                  background: row.item === "Vapi platform fee" ? "#1C110820" : "transparent",
                  alignItems: "center",
                }}>
                  <div>
                    <div style={{ color: row.item === "Vapi platform fee" ? "#F59E0B" : "#94A3B8", fontSize: 12 }}>
                      {row.item === "Vapi platform fee" ? "⚡ " : ""}{row.item}
                    </div>
                    <div style={{ color: "#334155", fontSize: 10, marginTop: 2 }}>{row.note}</div>
                  </div>
                  <div style={{ color: "#475569", fontSize: 11, textAlign: "right" }}>{row.calc}</div>
                  <div style={{
                    color: row.item === "Vapi platform fee" ? "#F59E0B" : "#FBBF24",
                    fontSize: 12, fontWeight: 700, textAlign: "right",
                  }}>{row.inr}</div>
                </div>
              ))}
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 120px 80px",
                padding: "12px 16px",
                background: "#0A0F1A", borderTop: "2px solid #0F1929",
              }}>
                <span style={{ color: "#F0F6FF", fontSize: 13, fontWeight: 700 }}>Total infra cost/mo</span>
                <span />
                <span style={{ color: "#F59E0B", fontSize: 14, fontWeight: 800, textAlign: "right" }}>{vapiCost.total}</span>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 20 }}>
              {[
                { label: "Revenue (10 tenants)", val: vapiCost.revenue, color: "#4ADE80" },
                { label: "Infra cost", val: vapiCost.total, color: "#F59E0B" },
                { label: "Profit / margin", val: vapiCost.profit, color: "#A78BFA" },
              ].map(s => (
                <div key={s.label} style={{
                  background: "#0B0F1A", border: "1px solid #0F1929",
                  borderRadius: 8, padding: 14, textAlign: "center",
                }}>
                  <div style={{ color: "#334155", fontSize: 10, marginBottom: 6 }}>{s.label}</div>
                  <div style={{ color: s.color, fontSize: 14, fontWeight: 800 }}>{s.val}</div>
                </div>
              ))}
            </div>

            <div style={{
              background: "#1C1108", border: "1px solid #92400E40",
              borderRadius: 8, padding: 14,
            }}>
              <div style={{ color: "#F59E0B", fontSize: 12 }}>📊 Bottom line: {vapiCost.verdict}</div>
            </div>
          </div>
        )}

        {/* LIVEKIT TAB */}
        {tab === "livekit" && (
          <div>
            <div style={{
              background: "#052e1620", border: "1px solid #14532D40",
              borderRadius: 10, padding: 16, marginBottom: 24,
            }}>
              <div style={{ color: "#4ADE80", fontSize: 11, letterSpacing: 2, marginBottom: 6 }}>✅ THE LIVEKIT ADVANTAGE</div>
              <div style={{ color: "#86EFAC", fontSize: 14, fontWeight: 700 }}>
                LiveKit charges ₹0 platform fee. You only pay the underlying APIs.
              </div>
              <div style={{ color: "#166534", fontSize: 12, marginTop: 6 }}>
                Open source. Self-hosted. You control everything. Setup takes ~2 weeks instead of 2 days.
              </div>
            </div>

            <div style={{ color: "#475569", fontSize: 11, letterSpacing: 2, marginBottom: 12 }}>
              SCENARIO: {livekitCost.scenario}
            </div>

            <div style={{
              background: "#0B0F1A", border: "1px solid #0F1929",
              borderRadius: 10, overflow: "hidden", marginBottom: 20,
            }}>
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 160px 80px",
                padding: "8px 16px", background: "#080C18",
                borderBottom: "1px solid #0F1929",
                fontSize: 10, letterSpacing: 2, color: "#1E3A5F",
              }}>
                <span>COST ITEM</span><span style={{ textAlign: "right" }}>CALCULATION</span>
                <span style={{ textAlign: "right" }}>TOTAL</span>
              </div>
              {livekitCost.breakdown.map((row, i) => (
                <div key={i} style={{
                  display: "grid", gridTemplateColumns: "1fr 160px 80px",
                  padding: "11px 16px",
                  borderBottom: i < livekitCost.breakdown.length - 1 ? "1px solid #0F1929" : "none",
                  background: row.item === "LiveKit platform fee" ? "#05291620" : "transparent",
                  alignItems: "center",
                }}>
                  <div>
                    <div style={{ color: row.item === "LiveKit platform fee" ? "#4ADE80" : "#94A3B8", fontSize: 12 }}>
                      {row.item === "LiveKit platform fee" ? "✅ " : ""}{row.item}
                    </div>
                    <div style={{ color: "#334155", fontSize: 10, marginTop: 2 }}>{row.note}</div>
                  </div>
                  <div style={{ color: "#475569", fontSize: 11, textAlign: "right" }}>{row.calc}</div>
                  <div style={{
                    color: row.item === "LiveKit platform fee" ? "#4ADE80" : "#FBBF24",
                    fontSize: 12, fontWeight: 700, textAlign: "right",
                  }}>{row.inr}</div>
                </div>
              ))}
              <div style={{
                display: "grid", gridTemplateColumns: "1fr 160px 80px",
                padding: "12px 16px",
                background: "#0A0F1A", borderTop: "2px solid #0F1929",
              }}>
                <span style={{ color: "#F0F6FF", fontSize: 13, fontWeight: 700 }}>Total infra cost/mo</span>
                <span />
                <span style={{ color: "#4ADE80", fontSize: 14, fontWeight: 800, textAlign: "right" }}>{livekitCost.total}</span>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 20 }}>
              {[
                { label: "Revenue (10 tenants)", val: livekitCost.revenue, color: "#4ADE80" },
                { label: "Infra cost", val: livekitCost.total, color: "#4ADE80" },
                { label: "Profit / margin", val: livekitCost.profit, color: "#A78BFA" },
              ].map(s => (
                <div key={s.label} style={{
                  background: "#0B0F1A", border: "1px solid #0F1929",
                  borderRadius: 8, padding: 14, textAlign: "center",
                }}>
                  <div style={{ color: "#334155", fontSize: 10, marginBottom: 6 }}>{s.label}</div>
                  <div style={{ color: s.color, fontSize: 14, fontWeight: 800 }}>{s.val}</div>
                </div>
              ))}
            </div>

            {/* Savings callout */}
            <div style={{
              background: "#052e1620", border: "1px solid #14532D40",
              borderRadius: 8, padding: 14, marginBottom: 16,
            }}>
              <div style={{ color: "#4ADE80", fontSize: 12 }}>💰 {livekitCost.verdict}</div>
            </div>

            {/* LiveKit stack */}
            <div style={{ color: "#334155", fontSize: 10, letterSpacing: 2, marginBottom: 12 }}>
              LIVEKIT FULL STACK (what you need to set up yourself)
            </div>
            {[
              ["LiveKit server", "Self-host on Railway free tier OR LiveKit Cloud ($20/mo)", "#4ADE80"],
              ["livekit-agents Python SDK", "pip install livekit-agents. Your agent code runs here.", "#4ADE80"],
              ["Deepgram plugin", "livekit.plugins.deepgram — STT integration", "#4ADE80"],
              ["Groq via OpenAI-compatible API", "livekit.plugins.openai with groq base_url", "#4ADE80"],
              ["ElevenLabs plugin", "livekit.plugins.elevenlabs — TTS", "#4ADE80"],
              ["Exotel SIP bridge", "Connect Exotel calls to LiveKit via SIP URI", "#FBBF24"],
              ["FastAPI webhooks", "Your backend handles call events, tool calls", "#4ADE80"],
            ].map(([name, desc, color], i) => (
              <div key={i} style={{
                display: "flex", gap: 12, padding: "9px 14px",
                background: "#0B0F1A", borderRadius: 6, marginBottom: 6,
                border: "1px solid #0F1929",
              }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: color, marginTop: 5, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#94A3B8", fontSize: 12, fontWeight: 600 }}>{name}</div>
                  <div style={{ color: "#475569", fontSize: 11, marginTop: 2 }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* DECISION TAB */}
        {tab === "decision" && (
          <div>
            <div style={{ marginBottom: 24 }}>
              {decision.map((d, i) => (
                <div key={i} style={{
                  display: "grid", gridTemplateColumns: "100px 100px 120px 1fr",
                  gap: 16, padding: 16,
                  background: i === 2 ? "#052e1615" : "#0B0F1A",
                  border: `1px solid ${i === 2 ? "#14532D40" : "#0F1929"}`,
                  borderRadius: 8, marginBottom: 8, alignItems: "start",
                }}>
                  <div>
                    <div style={{ color: "#475569", fontSize: 10, marginBottom: 4 }}>TIMELINE</div>
                    <div style={{ color: "#94A3B8", fontSize: 12 }}>{d.phase}</div>
                  </div>
                  <div>
                    <div style={{ color: "#475569", fontSize: 10, marginBottom: 4 }}>TENANTS</div>
                    <div style={{ color: "#94A3B8", fontSize: 12 }}>{d.tenants}</div>
                  </div>
                  <div>
                    <div style={{ color: "#475569", fontSize: 10, marginBottom: 4 }}>USE</div>
                    <div style={{ color: i === 2 ? "#4ADE80" : "#F59E0B", fontSize: 13, fontWeight: 800 }}>{d.use}</div>
                    <div style={{ color: "#334155", fontSize: 10, marginTop: 2 }}>{d.cost}</div>
                  </div>
                  <div>
                    <div style={{ color: "#475569", fontSize: 10, marginBottom: 4 }}>WHY</div>
                    <div style={{ color: "#64748B", fontSize: 12, lineHeight: 1.5 }}>{d.why}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Head to head */}
            <div style={{ color: "#334155", fontSize: 10, letterSpacing: 2, marginBottom: 12 }}>
              VAPI VS LIVEKIT — HEAD TO HEAD
            </div>
            {[
              ["Setup time", "2 days", "2 weeks"],
              ["Platform fee", "$0.05/min (~₹4.15)", "₹0"],
              ["Cost at 10 tenants/5K min", "~₹29,750/mo", "~₹8,950/mo"],
              ["Your margin at 10 tenants", "~40%", "~82%"],
              ["Savings vs Vapi (10 tenants)", "—", "₹20,800/mo saved"],
              ["Annual saving at 10 tenants", "—", "₹2,49,600/yr saved"],
              ["Infra management", "Vapi manages", "You manage"],
              ["Multi-tenant support", "Native (sub-accounts)", "Build yourself"],
              ["Best for", "Pilot + validation", "Scale + profit"],
            ].map(([attr, vapi, livekit], i) => (
              <div key={i} style={{
                display: "grid", gridTemplateColumns: "180px 1fr 1fr",
                padding: "10px 14px",
                background: i % 2 === 0 ? "#0B0F1A" : "#080C18",
                borderBottom: "1px solid #0F1929",
                fontSize: 12,
              }}>
                <span style={{ color: "#475569" }}>{attr}</span>
                <span style={{ color: "#F59E0B" }}>{vapi}</span>
                <span style={{ color: "#4ADE80", fontWeight: attr.includes("Savings") || attr.includes("margin") ? 700 : 400 }}>{livekit}</span>
              </div>
            ))}

            <div style={{
              marginTop: 20, padding: 16,
              background: "#080C18", border: "1px solid #1E3A5F",
              borderRadius: 10,
            }}>
              <div style={{ color: "#3B82F6", fontSize: 11, letterSpacing: 2, marginBottom: 10 }}>
                🎯 THE ACTUAL RECOMMENDATION
              </div>
              {[
                "Month 1: Build on Vapi. Ship. Get your first paying client.",
                "Month 2: Get 3 clients. ₹15,000/mo revenue. Still profitable on Vapi.",
                "Month 3-4: Hit 10 clients. Vapi now costs ₹20K+/mo. Time to migrate.",
                "Month 4: Move agent code to LiveKit. Margin jumps from 40% → 82%.",
                "Month 5+: Scale aggressively. You now keep ₹41K of every ₹50K revenue.",
              ].map((line, i) => (
                <div key={i} style={{
                  display: "flex", gap: 10, marginBottom: 8, alignItems: "flex-start",
                }}>
                  <div style={{
                    width: 18, height: 18, borderRadius: 4,
                    background: "#1E3A5F", color: "#93C5FD",
                    fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0, fontWeight: 700,
                  }}>{i + 1}</div>
                  <span style={{ color: "#64748B", fontSize: 12, lineHeight: 1.5 }}>{line}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
