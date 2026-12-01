import { useState } from "react";

const sections = [
  {
    id: "architecture",
    label: "Architecture",
    icon: "⚡",
    color: "#00FF94",
  },
  {
    id: "stack",
    label: "Tech Stack",
    icon: "🧱",
    color: "#FF6B35",
  },
  {
    id: "database",
    label: "Database",
    icon: "🗄️",
    color: "#A78BFA",
  },
  {
    id: "phases",
    label: "Build Phases",
    icon: "🗓️",
    color: "#38BDF8",
  },
  {
    id: "costs",
    label: "Costs",
    icon: "₹",
    color: "#FBBF24",
  },
  {
    id: "onboarding",
    label: "Onboarding",
    icon: "🚀",
    color: "#F472B6",
  },
];

const flowNodes = [
  { id: 1, label: "Customer Calls", sub: "Dials business number", color: "#00FF94", icon: "📞" },
  { id: 2, label: "Telecom Layer", sub: "Exotel / SIP Trunk", color: "#FF6B35", icon: "🔗", alt: "Twilio" },
  { id: 3, label: "Voice Gateway", sub: "LiveKit Agents", color: "#A78BFA", icon: "🎙️", alt: "Vapi.ai ($0.05/min)" },
  { id: 4, label: "Speech → Text", sub: "Deepgram Nova-2", color: "#38BDF8", icon: "👂", alt: "Google STT" },
  { id: 5, label: "AI Brain", sub: "Groq + Llama 3.3", color: "#FBBF24", icon: "🧠", alt: "GPT-4o-mini" },
  { id: 6, label: "Text → Speech", sub: "Deepgram Aura", color: "#F472B6", icon: "🔊", alt: "ElevenLabs" },
  { id: 7, label: "Back to Caller", sub: "Response delivered", color: "#00FF94", icon: "✅" },
];

const toolCalls = [
  { label: "Book Appointment", icon: "📅", via: "Cal.com API", color: "#A78BFA" },
  { label: "Send SMS", icon: "💬", via: "MSG91", color: "#38BDF8" },
  { label: "Send Email", icon: "📧", via: "Resend", color: "#FBBF24" },
  { label: "Lookup Info", icon: "🔍", via: "Supabase RAG", color: "#FF6B35" },
  { label: "Escalate", icon: "👤", via: "Transfer call", color: "#F472B6" },
];

const stackLayers = [
  {
    layer: "Phone / Telephony",
    primary: { name: "Exotel", cost: "Pay-per-use ₹0.75/min", note: "India-native, SIP trunking" },
    alt: { name: "Twilio", cost: "$0.0085/min", note: "Global standard" },
    free: "Twilio trial ($15 credit)",
  },
  {
    layer: "Voice Orchestration",
    primary: { name: "LiveKit Agents", cost: "FREE (open source)", note: "Self-hosted, no platform fee" },
    alt: { name: "Vapi.ai", cost: "$0.05/min platform fee", note: "Managed, fastest setup (2 days)" },
    free: "LiveKit IS free",
  },
  {
    layer: "Speech-to-Text",
    primary: { name: "Deepgram Nova-2", cost: "$0.0043/min", note: "$200 free credit (~770 hrs)" },
    alt: { name: "Google STT", cost: "$0.016/min", note: "Better Hindi accuracy" },
    free: "$200 Deepgram credit",
  },
  {
    layer: "LLM Brain",
    primary: { name: "Groq + Llama 3.3", cost: "Free tier", note: "Fastest inference (~200ms)" },
    alt: { name: "GPT-4o-mini", cost: "$0.15/1M tokens", note: "$5 free credit" },
    free: "Groq free tier (generous)",
  },
  {
    layer: "Text-to-Speech",
    primary: { name: "Deepgram Aura", cost: "Included in credit", note: "Good quality, low latency" },
    alt: { name: "ElevenLabs Turbo", cost: "$0.50/1K chars", note: "Best quality, Hindi support" },
    free: "10K chars/mo ElevenLabs free",
  },
  {
    layer: "Database + Auth",
    primary: { name: "Supabase", cost: "Free (500MB)", note: "pgvector, RLS, Auth included" },
    alt: { name: "PlanetScale + Clerk", cost: "$25/mo + $25/mo", note: "Better at scale" },
    free: "Supabase free tier",
  },
  {
    layer: "Recording Storage",
    primary: { name: "Cloudflare R2", cost: "Free 10GB, $0.015/GB", note: "Zero egress fees" },
    alt: { name: "AWS S3", cost: "$0.023/GB + egress", note: "Industry standard" },
    free: "R2 free 10GB/mo",
  },
  {
    layer: "Frontend",
    primary: { name: "Next.js + Vercel", cost: "FREE", note: "Edge-optimized, fast deploys" },
    alt: { name: "Remix + Netlify", cost: "FREE", note: "Similar DX" },
    free: "Both free",
  },
  {
    layer: "Backend API",
    primary: { name: "FastAPI + Railway", cost: "Free tier", note: "Python, great for AI tooling" },
    alt: { name: "Express.js + Render", cost: "Free tier", note: "Node.js ecosystem" },
    free: "Railway / Render free tier",
  },
  {
    layer: "Payments",
    primary: { name: "Razorpay", cost: "2% per txn", note: "India-native, subscriptions" },
    alt: { name: "Stripe", cost: "2.9% + $0.30", note: "Global, better docs" },
    free: "Both free to integrate",
  },
];

const phases = [
  {
    phase: 1,
    title: "Core Agent",
    duration: "Weeks 1–2",
    color: "#00FF94",
    tasks: [
      "LiveKit Agents setup (or Vapi for speed)",
      "Deepgram STT streaming",
      "Groq LLM with basic system prompt",
      "Deepgram Aura TTS",
      "Single working end-to-end call",
    ],
  },
  {
    phase: 2,
    title: "Multi-Tenancy",
    duration: "Weeks 3–4",
    color: "#FF6B35",
    tasks: [
      "Supabase schema + RLS policies",
      "Supabase Auth (sign up / login)",
      "Tenant creation flow",
      "Dynamic system prompt injection",
      "RAG pipeline (upload → chunk → embed → retrieve)",
    ],
  },
  {
    phase: 3,
    title: "Integrations",
    duration: "Week 5",
    color: "#A78BFA",
    tasks: [
      "Cal.com appointment booking",
      "MSG91 SMS sending",
      "Resend email sending",
      "Escalate to human (call transfer)",
    ],
  },
  {
    phase: 4,
    title: "Recording + Post-call",
    duration: "Week 6",
    color: "#38BDF8",
    tasks: [
      "Cloudflare R2 recording storage",
      "Post-call transcript save",
      "Groq summary generation",
      "Owner email notification after each call",
    ],
  },
  {
    phase: 5,
    title: "Dashboard",
    duration: "Weeks 7–8",
    color: "#FBBF24",
    tasks: [
      "Next.js frontend",
      "Call log table + transcript viewer",
      "Knowledge base uploader",
      "Analytics charts",
      "Agent settings panel",
    ],
  },
  {
    phase: 6,
    title: "Billing + Onboarding",
    duration: "Week 9",
    color: "#F472B6",
    tasks: [
      "Razorpay subscriptions",
      "Usage metering + overage billing",
      "Self-serve 5-step onboarding",
      "Phone number provisioning (Exotel API)",
    ],
  },
  {
    phase: 7,
    title: "Launch",
    duration: "Week 10",
    color: "#00FF94",
    tasks: [
      "3 pilot businesses (free/discounted)",
      "End-to-end QA",
      "DPDP compliance check",
      "Public launch 🚀",
    ],
  },
];

const costData = [
  { label: "Exotel calls", perMin: "₹0.75", for800: "₹600" },
  { label: "Deepgram STT", perMin: "₹0.36", for800: "₹288" },
  { label: "Groq LLM", perMin: "₹0.08", for800: "₹64" },
  { label: "Deepgram TTS", perMin: "₹0.30", for800: "₹240" },
  { label: "R2 + Email + misc", perMin: "—", for800: "₹25" },
];

const onboardingSteps = [
  { step: 1, title: "Sign Up", desc: "Email + password via Supabase Auth. Choose plan → Razorpay checkout.", icon: "✉️" },
  { step: 2, title: "Business Setup", desc: "Name, type, hours, agent name, language preference.", icon: "🏢" },
  { step: 3, title: "Knowledge Base", desc: "Upload PDF/TXT or paste text. Auto-chunked + embedded.", icon: "📚" },
  { step: 4, title: "Phone Number", desc: "Get new number via Exotel API, OR forward existing number via SIP.", icon: "📞" },
  { step: 5, title: "Test Call", desc: "Hear your agent live before going live.", icon: "🔊" },
  { step: 6, title: "Go Live ✅", desc: "One toggle. Agent is live and taking calls.", icon: "🚀" },
];

export default function Blueprint() {
  const [active, setActive] = useState("architecture");
  const [expandedStack, setExpandedStack] = useState(null);
  const [expandedPhase, setExpandedPhase] = useState(null);
  const [showAlt, setShowAlt] = useState({});

  return (
    <div style={{
      background: "#0A0A0F",
      minHeight: "100vh",
      color: "#E2E8F0",
      fontFamily: "'Courier New', 'Consolas', monospace",
      padding: "0",
    }}>
      {/* Header */}
      <div style={{
        borderBottom: "1px solid #1E1E2E",
        padding: "28px 32px 20px",
        background: "linear-gradient(135deg, #0D0D1A 0%, #0A0A0F 100%)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
          <div style={{
            width: 10, height: 10, borderRadius: "50%",
            background: "#00FF94", boxShadow: "0 0 8px #00FF94",
            animation: "pulse 2s infinite"
          }} />
          <span style={{ color: "#00FF94", fontSize: 11, letterSpacing: 4, textTransform: "uppercase" }}>
            Voice Agent SaaS
          </span>
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0, color: "#F8FAFC", letterSpacing: -0.5 }}>
          Complete Build Blueprint
        </h1>
        <p style={{ color: "#64748B", fontSize: 13, margin: "6px 0 0", letterSpacing: 1 }}>
          Multi-tenant · India-first · Free to build · ₹0 launch cost
        </p>
      </div>

      {/* Nav */}
      <div style={{
        display: "flex", gap: 4, padding: "12px 32px",
        borderBottom: "1px solid #1E1E2E",
        overflowX: "auto",
        background: "#0D0D1A",
      }}>
        {sections.map(s => (
          <button key={s.id} onClick={() => setActive(s.id)} style={{
            background: active === s.id ? s.color + "18" : "transparent",
            border: active === s.id ? `1px solid ${s.color}40` : "1px solid transparent",
            color: active === s.id ? s.color : "#64748B",
            padding: "7px 14px",
            borderRadius: 6,
            cursor: "pointer",
            fontSize: 12,
            fontFamily: "inherit",
            letterSpacing: 1,
            whiteSpace: "nowrap",
            transition: "all 0.15s",
          }}>
            {s.icon} {s.label}
          </button>
        ))}
      </div>

      <div style={{ padding: "28px 32px", maxWidth: 900 }}>

        {/* ARCHITECTURE */}
        {active === "architecture" && (
          <div>
            <SectionHeader title="Call Flow Architecture" color="#00FF94" />
            <div style={{ marginBottom: 32 }}>
              {flowNodes.map((node, i) => (
                <div key={node.id} style={{ display: "flex", alignItems: "flex-start", gap: 0 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 48 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 8,
                      background: node.color + "15",
                      border: `1px solid ${node.color}40`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 18, flexShrink: 0,
                    }}>{node.icon}</div>
                    {i < flowNodes.length - 1 && (
                      <div style={{ width: 1, height: 32, background: "#1E2A1E", marginTop: 2 }} />
                    )}
                  </div>
                  <div style={{ paddingLeft: 16, paddingBottom: i < flowNodes.length - 1 ? 0 : 0, paddingTop: 8 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: node.color }}>{node.label}</div>
                    <div style={{ color: "#94A3B8", fontSize: 12, marginTop: 2 }}>{node.sub}</div>
                    {node.alt && (
                      <div style={{
                        display: "inline-block", marginTop: 4,
                        background: "#FF6B3510", border: "1px solid #FF6B3530",
                        color: "#FF6B35", fontSize: 10, padding: "2px 8px", borderRadius: 4,
                        letterSpacing: 1,
                      }}>
                        ALTERNATE: {node.alt}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 8, marginBottom: 8 }}>
              <div style={{ color: "#64748B", fontSize: 11, letterSpacing: 2, marginBottom: 12 }}>
                AI TOOL CALLS (triggered mid-conversation)
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {toolCalls.map(t => (
                  <div key={t.label} style={{
                    background: t.color + "10",
                    border: `1px solid ${t.color}30`,
                    borderRadius: 8, padding: "10px 16px",
                    minWidth: 140,
                  }}>
                    <div style={{ fontSize: 18 }}>{t.icon}</div>
                    <div style={{ color: t.color, fontSize: 12, fontWeight: 700, marginTop: 4 }}>{t.label}</div>
                    <div style={{ color: "#64748B", fontSize: 11, marginTop: 2 }}>via {t.via}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              marginTop: 28, background: "#0D1117", border: "1px solid #1E2A3A",
              borderRadius: 10, padding: 20, fontFamily: "monospace",
            }}>
              <div style={{ color: "#64748B", fontSize: 10, letterSpacing: 2, marginBottom: 12 }}>LATENCY TARGET</div>
              {[
                ["Deepgram STT", "~300ms", "#38BDF8"],
                ["Groq LLM", "~200ms", "#FBBF24"],
                ["Deepgram TTS", "~250ms", "#F472B6"],
                ["Network overhead", "~150ms", "#94A3B8"],
                ["Total end-to-end", "< 1 second ✅", "#00FF94"],
              ].map(([label, val, color]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ color: "#64748B", fontSize: 12 }}>{label}</span>
                  <span style={{ color, fontSize: 12, fontWeight: 700 }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STACK */}
        {active === "stack" && (
          <div>
            <SectionHeader title="Tech Stack — Primary + Alternates" color="#FF6B35" />
            <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
              {[
                { label: "PRIMARY", color: "#00FF94" },
                { label: "ALTERNATE", color: "#FF6B35" },
                { label: "FREE", color: "#FBBF24" },
              ].map(b => (
                <div key={b.label} style={{
                  display: "flex", alignItems: "center", gap: 6,
                  fontSize: 11, letterSpacing: 1, color: b.color,
                }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: b.color }} />
                  {b.label}
                </div>
              ))}
            </div>
            {stackLayers.map((s, i) => (
              <div key={i} style={{
                marginBottom: 10, border: "1px solid #1E1E2E",
                borderRadius: 8, overflow: "hidden",
              }}>
                <div
                  onClick={() => setExpandedStack(expandedStack === i ? null : i)}
                  style={{
                    padding: "12px 16px", cursor: "pointer",
                    background: expandedStack === i ? "#13131F" : "transparent",
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                  }}
                >
                  <span style={{ color: "#94A3B8", fontSize: 12, letterSpacing: 1 }}>{s.layer}</span>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ color: "#00FF94", fontSize: 12, fontWeight: 700 }}>{s.primary.name}</span>
                    <span style={{ color: "#334155", fontSize: 14 }}>{expandedStack === i ? "▲" : "▼"}</span>
                  </div>
                </div>
                {expandedStack === i && (
                  <div style={{ padding: "0 16px 16px", background: "#13131F" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
                      <div style={{
                        background: "#00FF9410", border: "1px solid #00FF9430",
                        borderRadius: 8, padding: 12,
                      }}>
                        <div style={{ color: "#00FF94", fontSize: 10, letterSpacing: 2, marginBottom: 6 }}>PRIMARY</div>
                        <div style={{ color: "#F8FAFC", fontSize: 14, fontWeight: 700 }}>{s.primary.name}</div>
                        <div style={{ color: "#64748B", fontSize: 11, marginTop: 4 }}>{s.primary.cost}</div>
                        <div style={{ color: "#94A3B8", fontSize: 11, marginTop: 4 }}>{s.primary.note}</div>
                      </div>
                      <div style={{
                        background: "#FF6B3510", border: "1px solid #FF6B3530",
                        borderRadius: 8, padding: 12,
                      }}>
                        <div style={{ color: "#FF6B35", fontSize: 10, letterSpacing: 2, marginBottom: 6 }}>ALTERNATE</div>
                        <div style={{ color: "#F8FAFC", fontSize: 14, fontWeight: 700 }}>{s.alt.name}</div>
                        <div style={{ color: "#64748B", fontSize: 11, marginTop: 4 }}>{s.alt.cost}</div>
                        <div style={{ color: "#94A3B8", fontSize: 11, marginTop: 4 }}>{s.alt.note}</div>
                      </div>
                    </div>
                    <div style={{
                      marginTop: 10, background: "#FBBF2410",
                      border: "1px solid #FBBF2430", borderRadius: 8, padding: 10,
                      display: "flex", alignItems: "center", gap: 8,
                    }}>
                      <span style={{ color: "#FBBF24", fontSize: 10, letterSpacing: 2 }}>FREE OPTION:</span>
                      <span style={{ color: "#94A3B8", fontSize: 12 }}>{s.free}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* DATABASE */}
        {active === "database" && (
          <div>
            <SectionHeader title="Database Schema (Supabase)" color="#A78BFA" />
            {[
              {
                table: "tenants",
                desc: "One row per business on your platform",
                fields: ["id uuid PK", "name text", "slug text UNIQUE", "owner_id → auth.users", "phone_number text", "sip_uri text", "plan text", "minutes_used int", "minutes_limit int"],
              },
              {
                table: "knowledge_chunks",
                desc: "RAG source — their FAQs, pricing, policies",
                fields: ["id uuid PK", "tenant_id → tenants", "content text", "embedding vector(1536)", "source_file text"],
              },
              {
                table: "calls",
                desc: "Every call log per tenant",
                fields: ["id uuid PK", "tenant_id → tenants", "caller_number text", "duration_sec int", "recording_url text (R2)", "transcript text", "summary text", "sentiment text", "escalated boolean"],
              },
              {
                table: "contacts",
                desc: "CRM — caller profiles per tenant",
                fields: ["id uuid PK", "tenant_id → tenants", "phone text", "name text", "email text", "notes text", "last_called timestamptz"],
              },
              {
                table: "appointments",
                desc: "Booked slots linked to calls",
                fields: ["id uuid PK", "tenant_id → tenants", "contact_id → contacts", "call_id → calls", "datetime timestamptz", "service text", "status text", "cal_event_id text"],
              },
            ].map((t, i) => (
              <div key={i} style={{
                marginBottom: 16, background: "#0D0D1A",
                border: "1px solid #A78BFA30", borderRadius: 10, overflow: "hidden",
              }}>
                <div style={{
                  background: "#A78BFA15", padding: "10px 16px",
                  borderBottom: "1px solid #A78BFA20",
                  display: "flex", justifyContent: "space-between",
                }}>
                  <span style={{ color: "#A78BFA", fontWeight: 700, fontSize: 13 }}>📋 {t.table}</span>
                  <span style={{ color: "#64748B", fontSize: 11 }}>{t.desc}</span>
                </div>
                <div style={{ padding: 14, display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {t.fields.map(f => (
                    <code key={f} style={{
                      background: "#1A1A2E", color: "#94A3B8",
                      fontSize: 11, padding: "3px 8px", borderRadius: 4,
                      border: "1px solid #2D2D4A",
                    }}>{f}</code>
                  ))}
                </div>
              </div>
            ))}
            <div style={{
              background: "#0D0D1A", border: "1px solid #00FF9430",
              borderRadius: 10, padding: 16, marginTop: 8,
            }}>
              <div style={{ color: "#00FF94", fontSize: 11, letterSpacing: 2, marginBottom: 10 }}>
                🔒 ROW LEVEL SECURITY (CRITICAL)
              </div>
              <pre style={{ color: "#64748B", fontSize: 11, margin: 0, lineHeight: 1.8, overflowX: "auto" }}>{`ALTER TABLE calls ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON calls
  USING (
    tenant_id = (
      SELECT id FROM tenants 
      WHERE owner_id = auth.uid()
    )
  );

-- Apply same policy to ALL tables
-- This ensures Business A NEVER sees Business B's data`}</pre>
            </div>
          </div>
        )}

        {/* PHASES */}
        {active === "phases" && (
          <div>
            <SectionHeader title="Build Phases — 10 Week Plan" color="#38BDF8" />
            {phases.map((p, i) => (
              <div key={i} style={{ marginBottom: 10 }}>
                <div
                  onClick={() => setExpandedPhase(expandedPhase === i ? null : i)}
                  style={{
                    background: expandedPhase === i ? p.color + "10" : "#0D0D1A",
                    border: `1px solid ${expandedPhase === i ? p.color + "40" : "#1E1E2E"}`,
                    borderRadius: 8, padding: "14px 16px",
                    cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: 6,
                      background: p.color + "20", border: `1px solid ${p.color}50`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: p.color, fontSize: 12, fontWeight: 700,
                    }}>{p.phase}</div>
                    <div>
                      <div style={{ color: "#F8FAFC", fontSize: 13, fontWeight: 700 }}>{p.title}</div>
                      <div style={{ color: "#64748B", fontSize: 11, marginTop: 2 }}>{p.duration}</div>
                    </div>
                  </div>
                  <span style={{ color: "#334155" }}>{expandedPhase === i ? "▲" : "▼"}</span>
                </div>
                {expandedPhase === i && (
                  <div style={{
                    background: p.color + "08", border: `1px solid ${p.color}20`,
                    borderTop: "none", borderRadius: "0 0 8px 8px",
                    padding: "12px 16px",
                  }}>
                    {p.tasks.map((task, j) => (
                      <div key={j} style={{ display: "flex", gap: 10, marginBottom: 8, alignItems: "flex-start" }}>
                        <div style={{
                          width: 6, height: 6, borderRadius: "50%",
                          background: p.color, marginTop: 5, flexShrink: 0,
                        }} />
                        <span style={{ color: "#94A3B8", fontSize: 12, lineHeight: 1.5 }}>{task}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* COSTS */}
        {active === "costs" && (
          <div>
            <SectionHeader title="Cost Breakdown" color="#FBBF24" />

            <div style={{ marginBottom: 24 }}>
              <div style={{ color: "#64748B", fontSize: 11, letterSpacing: 2, marginBottom: 12 }}>
                INFRA COST PER TENANT (Growth Plan: 800 min/mo)
              </div>
              <div style={{ background: "#0D0D1A", border: "1px solid #1E1E2E", borderRadius: 10, overflow: "hidden" }}>
                {costData.map((row, i) => (
                  <div key={i} style={{
                    display: "grid", gridTemplateColumns: "1fr 100px 100px",
                    padding: "10px 16px", borderBottom: "1px solid #1E1E2E",
                    fontSize: 12,
                  }}>
                    <span style={{ color: "#94A3B8" }}>{row.label}</span>
                    <span style={{ color: "#64748B", textAlign: "right" }}>{row.perMin}</span>
                    <span style={{ color: "#FBBF24", textAlign: "right" }}>{row.for800}</span>
                  </div>
                ))}
                <div style={{
                  display: "grid", gridTemplateColumns: "1fr 100px 100px",
                  padding: "12px 16px", background: "#FBBF2410", fontSize: 13, fontWeight: 700,
                }}>
                  <span style={{ color: "#F8FAFC" }}>Total infra cost</span>
                  <span />
                  <span style={{ color: "#FBBF24", textAlign: "right" }}>~₹1,217</span>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24 }}>
              <div style={{ background: "#00FF9410", border: "1px solid #00FF9430", borderRadius: 10, padding: 16 }}>
                <div style={{ color: "#00FF94", fontSize: 11, letterSpacing: 2, marginBottom: 10 }}>
                  GROWTH PLAN (₹4,999/mo)
                </div>
                <div style={{ fontSize: 12, color: "#94A3B8", lineHeight: 2 }}>
                  <div>You charge: <span style={{ color: "#00FF94", fontWeight: 700 }}>₹4,999</span></div>
                  <div>Infra cost: <span style={{ color: "#FF6B35" }}>₹1,217</span></div>
                  <div>Gross profit: <span style={{ color: "#00FF94", fontWeight: 700 }}>₹3,782</span></div>
                  <div>Margin: <span style={{ color: "#00FF94", fontWeight: 700 }}>75%</span></div>
                </div>
              </div>
              <div style={{ background: "#38BDF810", border: "1px solid #38BDF830", borderRadius: 10, padding: 16 }}>
                <div style={{ color: "#38BDF8", fontSize: 11, letterSpacing: 2, marginBottom: 10 }}>
                  SCALE PROJECTIONS
                </div>
                <div style={{ fontSize: 12, color: "#94A3B8", lineHeight: 2 }}>
                  <div>1 tenant: <span style={{ color: "#38BDF8" }}>₹3,782/mo</span></div>
                  <div>10 tenants: <span style={{ color: "#38BDF8" }}>₹37,820/mo</span></div>
                  <div>50 tenants: <span style={{ color: "#38BDF8" }}>₹1,89,100/mo</span></div>
                  <div>Break-even: <span style={{ color: "#00FF94", fontWeight: 700 }}>1 customer</span></div>
                </div>
              </div>
            </div>

            <div style={{ background: "#0D0D1A", border: "1px solid #FBBF2430", borderRadius: 10, padding: 16 }}>
              <div style={{ color: "#FBBF24", fontSize: 11, letterSpacing: 2, marginBottom: 12 }}>
                💰 FREE DEVELOPMENT BUDGET
              </div>
              {[
                ["Deepgram free credit", "$200 (~₹16,600)", "~770 hrs audio"],
                ["Groq free tier", "Free", "Covers first 50+ tenants"],
                ["Supabase free", "Free", "500MB, plenty for MVP"],
                ["Cloudflare R2 free", "Free", "10GB recordings/mo"],
                ["Vapi free credits", "$25 (~₹2,000)", "Testing only"],
                ["Vercel + Railway", "Free tier", "Frontend + backend hosting"],
                ["Total cash to launch", "≈ ₹0", "🎉"],
              ].map(([item, cost, note], i) => (
                <div key={i} style={{
                  display: "grid", gridTemplateColumns: "1fr 120px 1fr",
                  padding: "8px 0", borderBottom: i < 6 ? "1px solid #1E1E2E" : "none",
                  fontSize: 12,
                }}>
                  <span style={{ color: "#94A3B8" }}>{item}</span>
                  <span style={{ color: "#FBBF24", fontWeight: 700 }}>{cost}</span>
                  <span style={{ color: "#64748B" }}>{note}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ONBOARDING */}
        {active === "onboarding" && (
          <div>
            <SectionHeader title="Tenant Onboarding Flow" color="#F472B6" />
            <div style={{ position: "relative" }}>
              {onboardingSteps.map((s, i) => (
                <div key={i} style={{ display: "flex", gap: 0, marginBottom: 0 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 52 }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: "50%",
                      background: "#F472B620", border: "2px solid #F472B650",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 20, flexShrink: 0, zIndex: 1,
                    }}>{s.icon}</div>
                    {i < onboardingSteps.length - 1 && (
                      <div style={{ width: 2, height: 40, background: "#F472B620", flexShrink: 0 }} />
                    )}
                  </div>
                  <div style={{ paddingLeft: 16, paddingBottom: 24, paddingTop: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ color: "#F472B6", fontSize: 11, letterSpacing: 2 }}>
                        STEP {s.step}
                      </span>
                    </div>
                    <div style={{ color: "#F8FAFC", fontSize: 14, fontWeight: 700, marginTop: 2 }}>{s.title}</div>
                    <div style={{ color: "#94A3B8", fontSize: 12, marginTop: 4, lineHeight: 1.6 }}>{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{
              marginTop: 8, background: "#0D0D1A",
              border: "1px solid #F472B630", borderRadius: 10, padding: 16,
            }}>
              <div style={{ color: "#F472B6", fontSize: 11, letterSpacing: 2, marginBottom: 12 }}>
                PRICING PLANS
              </div>
              {[
                { name: "Starter", price: "₹2,999/mo", mins: "300 min", features: "1 number · Basic config · Email support" },
                { name: "Growth", price: "₹4,999/mo", mins: "800 min", features: "2 numbers · CRM · WhatsApp follow-up · Analytics" },
                { name: "Agency", price: "₹12,999/mo", mins: "Unlimited", features: "White-label · API access · Priority support · Custom voice" },
              ].map((plan, i) => (
                <div key={i} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "10px 14px", borderRadius: 8, marginBottom: 8,
                  background: i === 1 ? "#F472B615" : "#13131F",
                  border: i === 1 ? "1px solid #F472B640" : "1px solid #1E1E2E",
                }}>
                  <div>
                    <div style={{ color: "#F8FAFC", fontWeight: 700, fontSize: 13 }}>
                      {plan.name} {i === 1 && <span style={{ color: "#F472B6", fontSize: 10, marginLeft: 6 }}>★ POPULAR</span>}
                    </div>
                    <div style={{ color: "#64748B", fontSize: 11, marginTop: 2 }}>{plan.features}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ color: "#F472B6", fontWeight: 700, fontSize: 15 }}>{plan.price}</div>
                    <div style={{ color: "#64748B", fontSize: 11 }}>{plan.mins} included</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #0A0A0F; }
        ::-webkit-scrollbar-thumb { background: #1E1E2E; border-radius: 2px; }
      `}</style>
    </div>
  );
}

function SectionHeader({ title, color }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 3, height: 20, background: color, borderRadius: 2 }} />
        <h2 style={{ color: "#F8FAFC", fontSize: 18, fontWeight: 700, margin: 0 }}>{title}</h2>
      </div>
      <div style={{ height: 1, background: color + "20", marginTop: 12 }} />
    </div>
  );
}
