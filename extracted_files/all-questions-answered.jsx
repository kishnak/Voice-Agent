import { useState } from "react";

const QA = [
  {
    id: "q1",
    tag: "PLAN QUESTION",
    tagColor: "#38BDF8",
    question: "Vapi (2 days) or LiveKit (2 weeks) to start?",
    answer: {
      verdict: "Start with Vapi. Migrate to LiveKit at 10+ tenants.",
      points: [
        {
          icon: "⚡",
          label: "Use Vapi first",
          detail: "Get your first 3 paying pilots live in 2 days instead of 2 weeks. Vapi handles STT + LLM + TTS pipeline, phone bridging, and tool calls out of the box. $25 free credit is enough to fully test.",
        },
        {
          icon: "🔀",
          label: "Migrate to LiveKit when scaling",
          detail: "Once you hit 10 tenants, Vapi's $0.05/min platform fee costs you ~$500/mo extra. That's when LiveKit pays off. Migration is clean — same agent logic, different runner.",
        },
        {
          icon: "💰",
          label: "Cost reality",
          detail: "Vapi: $0.05/min + infra. LiveKit: $0 + infra. At 5 tenants × 500 min = $125/mo Vapi fee. At 50 tenants = $1,250/mo. Migrate before that point.",
        },
      ],
    },
  },
  {
    id: "q2",
    tag: "PLAN QUESTION",
    tagColor: "#38BDF8",
    question: "Existing accounts — what do you have?",
    answer: {
      verdict: "Sign up in this order — all free tiers are enough to launch.",
      points: [
        { icon: "1", label: "Supabase", detail: "supabase.com — Free. Create project, note URL + anon key + service role key." },
        { icon: "2", label: "Groq", detail: "console.groq.com — Free tier. Get API key. Use llama-3.3-70b-versatile model." },
        { icon: "3", label: "Deepgram", detail: "deepgram.com — $200 free credit. Get API key. This covers your first 770 hours." },
        { icon: "4", label: "Vapi.ai", detail: "vapi.ai — $25 free credit. This is your voice orchestration layer. Get API key." },
        { icon: "5", label: "Cloudflare", detail: "cloudflare.com — Free. Create R2 bucket named voice-recordings. Get R2 credentials." },
        { icon: "6", label: "Resend", detail: "resend.com — Free (3K emails/mo). For post-call summaries to business owners." },
        { icon: "7", label: "Exotel", detail: "exotel.com — Trial credits. For India phone numbers + SIP trunking. Register with GST." },
      ],
    },
  },
  {
    id: "q3",
    tag: "PLAN QUESTION",
    tagColor: "#38BDF8",
    question: "Frontend: Next.js or something else?",
    answer: {
      verdict: "Next.js 14. No debate.",
      points: [
        { icon: "✅", label: "Next.js 14 + Vercel", detail: "Free hosting, edge functions, server components, built-in API routes. Perfect for your dashboard. Supabase Auth integrates in 10 lines." },
        { icon: "🔧", label: "UI: shadcn/ui + Tailwind", detail: "Pre-built accessible components (tables, modals, forms). Copy-paste components, not a locked library. Zero cost." },
        { icon: "📊", label: "Charts: Recharts", detail: "Free, React-native charts for your analytics dashboard. Call volume, resolution rate, busiest hours." },
      ],
    },
  },
  {
    id: "q4",
    tag: "PLAN QUESTION",
    tagColor: "#38BDF8",
    question: "Build order: agent first or full-stack top-to-bottom?",
    answer: {
      verdict: "Agent core first. Always validate the hardest part first.",
      points: [
        { icon: "🎯", label: "Week 1: Make one real call work", detail: "Vapi agent → phone number → Groq → responds intelligently. This is your proof of concept. Everything else is useless if this doesn't work." },
        { icon: "🏗️", label: "Week 2: Add the database", detail: "Supabase schema + RLS. Hook the agent to a real tenant's KB. Second real call with dynamic knowledge injection." },
        { icon: "🖥️", label: "Week 3+: Build the dashboard", detail: "Frontend only after the core pipeline is solid. Don't build UI for a product that doesn't work yet." },
      ],
    },
  },
  {
    id: "q5",
    tag: "YOUR QUESTION",
    tagColor: "#00FF94",
    question: "Voice sounds robotic. How to get a human voice?",
    answer: {
      verdict: "3 layers to fix: voice model, streaming, and filler words.",
      points: [
        {
          icon: "🎙️",
          label: "Layer 1 — Use ElevenLabs Turbo v2.5 (not Deepgram Aura)",
          detail: `Deepgram Aura is fast but robotic. ElevenLabs Turbo v2.5 sounds genuinely human — it's what the best voice agents use.

FREE option: ElevenLabs free tier = 10,000 chars/mo. Enough for testing.
PAID: $5/mo (30K chars) → $22/mo (100K chars).

Best voices for India English:
• "Priya" (Indian English accent, warm)  
• "Rachel" (clear, professional)
• "Adam" (male, neutral)

In Vapi: Settings → Voice → ElevenLabs → pick voice ID.`,
        },
        {
          icon: "🌊",
          label: "Layer 2 — Enable streaming TTS (critical for latency)",
          detail: `Without streaming: AI waits until full response is generated, THEN speaks. Sounds like a robot reading a script.

With streaming: AI starts speaking the first word as it generates the rest. Sounds natural, like a human thinking out loud.

In Vapi this is automatic. In LiveKit, set: first_sentence_timeout=0.5`,
        },
        {
          icon: "💬",
          label: "Layer 3 — Add filler words + backchannel in system prompt",
          detail: `Add to your system prompt:
"Speak naturally. Use short filler phrases like 'Sure, let me check that for you', 'Of course!', 'Just a moment' while processing. Don't say 'Processing your request'. Never sound scripted."

Also add: "If you need a moment to think, say 'Hmm, let me see...' rather than being silent."`,
        },
        {
          icon: "🇮🇳",
          label: "BONUS — Hindi / Indic voices: use Sarvam AI",
          detail: `For Hindi calls, ElevenLabs Hindi is average. Use Sarvam AI (sarvam.ai) instead:
• Bulbul-v2 TTS — most natural Hindi voice available
• Saaras v2 STT — best Hindi speech recognition
• FREE: generous API credits for Indian developers

This is your biggest differentiator over US-built competitors.`,
        },
      ],
    },
  },
  {
    id: "q6",
    tag: "YOUR QUESTION",
    tagColor: "#00FF94",
    question: "How to get a phone number?",
    answer: {
      verdict: "Two paths — new number or their existing number.",
      points: [
        {
          icon: "🆕",
          label: "Path A — Get a new number via Exotel (for businesses who need one)",
          detail: `1. You buy a number from Exotel via API
2. Assign it to the tenant's account in your platform
3. Tenant publishes this number on their Google Business, website, etc.

API call (Python):
  exotel.buy_number(area_code="080", type="local")
  → returns: +91-80-XXXXXXXX

Cost: ~₹500/mo per number (included in your plan pricing).
Tenant sees in dashboard: "Your AI number: +91-80-XXXXXXXX"`,
        },
        {
          icon: "🔄",
          label: "Path B — Connect their existing registered number (most common in India)",
          detail: `Business already has a number (Airtel/Jio/BSNL) they can't give up. Two sub-options:

Option B1 — SIP Trunking (best, seamless):
• Business calls their telecom: "Set up SIP forwarding to sip:their-slug@yourdomain.com"
• Your platform's Exotel SIP URI receives the call
• No gap, no delay, their number unchanged
• You show a config guide in the dashboard

Option B2 — Call Forwarding (easiest for non-technical businesses):
• Business dials *21*+91XXXXXXXXXX# on their phone (standard call forward)
• All calls forward to your platform number
• Takes 2 minutes, no technical knowledge
• Works on any Airtel/Jio/Vodafone number`,
        },
        {
          icon: "📱",
          label: "Path C — WhatsApp Business Number",
          detail: `Some businesses want the AI on WhatsApp too.
• Apply for WhatsApp Business API via MSG91 or Gupshup
• Same agent logic, different transport layer
• Huge in India — most SMBs already use WhatsApp for business
• Upsell: +₹1,000/mo for WhatsApp channel`,
        },
      ],
    },
  },
  {
    id: "q7",
    tag: "YOUR QUESTION",
    tagColor: "#00FF94",
    question: "How to integrate it — technical flow from zero?",
    answer: {
      verdict: "Vapi makes this 4 steps. LiveKit is longer but fully yours.",
      points: [
        {
          icon: "1",
          label: "Step 1 — Create a Vapi Assistant per tenant",
          detail: `POST https://api.vapi.ai/assistant
{
  "name": "Priya - Apollo Clinic",
  "voice": { "provider": "elevenlabs", "voiceId": "priya" },
  "model": {
    "provider": "groq",
    "model": "llama-3.3-70b-versatile",
    "systemPrompt": "{dynamic per tenant}"
  },
  "transcriber": { "provider": "deepgram", "model": "nova-2" }
}
→ returns assistant_id

Store assistant_id in your tenants table.`,
        },
        {
          icon: "2",
          label: "Step 2 — Assign a phone number to the assistant",
          detail: `POST https://api.vapi.ai/phone-number/buy
{
  "areaCode": "080",
  "assistantId": "asst_xxxx"
}
→ number is live, calls answered by your agent immediately.

For their own number: configure SIP forwarding in Exotel → 
Vapi SIP URI. Vapi supports inbound SIP natively.`,
        },
        {
          icon: "3",
          label: "Step 3 — Inject tenant KB at call start",
          detail: `Vapi sends a webhook to your backend when a call starts:
POST /webhook/call-start  { tenant_id, caller_number }

Your backend:
1. Fetch tenant config from Supabase
2. Run RAG: embed caller's first message → search pgvector
3. Build system prompt with top 5 KB chunks
4. Return: { systemPrompt: "..." } to Vapi

Vapi uses this dynamic prompt for the whole call.`,
        },
        {
          icon: "4",
          label: "Step 4 — Handle tool calls",
          detail: `When AI decides to book an appointment, it calls your tool:
POST /webhook/tool-call  
{ tool: "book_appointment", args: { date, time, name, phone } }

Your backend:
1. Check Cal.com for availability
2. Book the slot via Cal.com API
3. Send confirmation SMS via MSG91
4. Return: { result: "Booked for 3pm. SMS sent." }

Vapi reads this result and the agent speaks it to the caller.`,
        },
      ],
    },
  },
  {
    id: "q8",
    tag: "YOUR QUESTION",
    tagColor: "#00FF94",
    question: "How does a business actually use it day-to-day?",
    answer: {
      verdict: "After onboarding: zero daily effort for the business. That's the product.",
      points: [
        {
          icon: "📞",
          label: "What happens when a customer calls",
          detail: `Customer calls the business number.
Agent answers in <2 rings: "Hello! Thank you for calling Apollo Dental. I'm Priya, how can I help you today?"
Customer: "I need to book an appointment for a root canal."
Agent: "Sure! I have slots available Tuesday at 3pm or Wednesday at 11am. Which works for you?"
Customer: "Tuesday 3pm."
Agent: "Perfect, booked! You'll get an SMS with the details. Is there anything else?"

The business owner gets an email: "New appointment booked — Rajesh Kumar, Tuesday 3pm, Root Canal."
Done. No human touched this call.`,
        },
        {
          icon: "🖥️",
          label: "What the business sees in the dashboard",
          detail: `Every morning they log in and see:
• 12 calls handled yesterday
• 3 appointments booked
• 2 calls escalated to you (those needed a human)
• 1 angry caller (sentiment alert already sent to your WhatsApp)
• Recording + transcript for every call — playback in one click
• Weekly analytics: busiest hours, most common questions`,
        },
        {
          icon: "⚙️",
          label: "What they manage themselves",
          detail: `• Update KB: they upload new PDF (new menu, price change, new service)
• Change hours: holiday hours, emergency closure
• Update escalation number: if staff changes
• That's it. Most businesses touch the dashboard once a week at most.`,
        },
        {
          icon: "🔕",
          label: "After-hours handling",
          detail: `After 8pm (their set closing time):
Agent answers: "We're closed right now. Our hours are 9am-8pm. 
Would you like me to note your number and have someone call you back tomorrow?"
Customer: "Yes please."
Agent takes name + reason + books a callback slot.
Owner gets WhatsApp: "After-hours inquiry: Rohit Sharma wants to discuss teeth cleaning. Callback scheduled 10am."`,
        },
      ],
    },
  },
  {
    id: "q9",
    tag: "YOUR QUESTION",
    tagColor: "#00FF94",
    question: "How do I onboard a customer? (Your sales + setup process)",
    answer: {
      verdict: "Two tracks: self-serve (SaaS) and done-for-you (agency). Do both at start.",
      points: [
        {
          icon: "🤝",
          label: "Track A — Done-for-You (first 10 customers, high-touch)",
          detail: `You do this manually for first 10 clients. This is how you learn what breaks.

Day 1 — Discovery call (30 mins):
  • What's their main pain? (missed calls, after-hours, appointment chaos)
  • How many calls/day? What questions do callers ask?
  • Do they have an existing number?
  • What calendar do they use?

Day 2 — You set it up:
  • Create tenant in your platform
  • Write their system prompt (use their website + your call notes)
  • Upload their FAQ as KB
  • Configure their number (SIP or forward)
  • Test 5 calls with different scenarios

Day 3 — Demo + handoff:
  • Live call demo while they watch
  • Show them the dashboard
  • Hand over: "Log in here, this is your call log, recordings are here"

Charge: ₹2,999/mo + ₹2,000 one-time setup fee for this white-glove service.`,
        },
        {
          icon: "🚀",
          label: "Track B — Self-Serve (your actual SaaS product)",
          detail: `The 5-step onboarding in your dashboard. Target: business live in under 10 minutes.

Step 1 — Sign up (2 min)
  Email + password → choose plan → Razorpay checkout

Step 2 — Business profile (2 min)
  Name, type (clinic / restaurant / coaching), hours, city, language

Step 3 — Knowledge base (3 min)
  "Upload your menu, FAQ, or pricing PDF" — drag and drop
  OR: "Paste your FAQ text here" — text area
  System shows: "✅ 47 questions learned from your document"

Step 4 — Connect your number (2 min)
  Option A: "Give me a new number" → pick area code → done
  Option B: "I have my own number" → show forwarding instructions with a video
    • Video: "Open your Airtel app → Settings → Call Forward → enter this number"

Step 5 — Test call
  "Call this number right now to test your agent →  +91-80-XXXXXXXX"
  They call, hear the agent, come back impressed.
  Button: "My agent sounds good — Go Live" ✅`,
        },
        {
          icon: "📢",
          label: "How to find first customers (distribution — the hard part)",
          detail: `The product doesn't sell itself. Here's what actually works for India SMBs:

1. WhatsApp cold outreach to clinic owners:
   "Hi Dr. Sharma, I noticed your clinic misses calls after 7pm. 
   Our AI receptionist handles those 24/7 for ₹2,999/mo. 
   Free 14-day trial, no setup fees. Want a 5-min demo?"
   → 5% reply rate = 2 demos per 40 messages

2. Google My Business hack:
   Search "dental clinic Delhi" → find clinics with <4.0 rating due to 
   "never picks up phone" reviews → these are your hottest leads.

3. Partner with digital agencies:
   Local agencies build websites for SMBs but don't offer voice AI.
   Offer 30% revenue share → they refer their existing clients to you.
   One good agency = 10 clients.

4. YouTube / LinkedIn content:
   "I built an AI receptionist that answered 200 calls for a Delhi clinic" 
   → build-in-public → inbound leads.`,
        },
        {
          icon: "🔄",
          label: "What happens after they sign up — automated lifecycle",
          detail: `Day 0:  Welcome email (Resend) + Slack/WhatsApp notification to you
Day 3:  "How's your agent doing?" check-in email (auto)
Day 7:  First weekly report emailed to them (calls handled, appointments booked)
Day 14: "Your trial ends in 3 days" upgrade nudge (if on trial)
Day 30: Monthly report + "Here's what your agent saved you this month: 
         23 hours of receptionist time = ₹11,500 in savings"

Churn prevention:
• If they haven't logged in for 7 days → WhatsApp them their weekly stats
• If call volume drops → "Everything OK? Any changes to your hours?"
• If they try to cancel → "We'll pause your account and keep your data for 30 days"`,
        },
      ],
    },
  },
];

export default function AllAnswers() {
  const [open, setOpen] = useState("q5");
  const [openPoint, setOpenPoint] = useState(null);

  return (
    <div style={{
      background: "#07080F",
      minHeight: "100vh",
      color: "#CBD5E1",
      fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
    }}>
      {/* Header */}
      <div style={{
        background: "#0B0C18",
        borderBottom: "1px solid #16213A",
        padding: "24px 28px 18px",
      }}>
        <div style={{ fontSize: 10, letterSpacing: 3, color: "#3B4A6B", marginBottom: 8 }}>
          ALL QUESTIONS ANSWERED
        </div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#F1F5F9", lineHeight: 1.3 }}>
          Voice Agent SaaS
          <br />
          <span style={{ color: "#475569", fontSize: 14, fontWeight: 400 }}>
            Plan questions + your questions — complete answers
          </span>
        </h1>
        <div style={{ display: "flex", gap: 16, marginTop: 14 }}>
          <Legend color="#38BDF8" label="4 plan questions" />
          <Legend color="#00FF94" label="5 your questions" />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", minHeight: "calc(100vh - 100px)" }}>
        {/* Sidebar */}
        <div style={{
          borderRight: "1px solid #16213A",
          background: "#09090F",
          padding: "12px 0",
          overflowY: "auto",
        }}>
          {QA.map(q => (
            <button
              key={q.id}
              onClick={() => { setOpen(q.id); setOpenPoint(null); }}
              style={{
                width: "100%",
                textAlign: "left",
                background: open === q.id ? q.tagColor + "0F" : "transparent",
                border: "none",
                borderLeft: open === q.id ? `3px solid ${q.tagColor}` : "3px solid transparent",
                padding: "12px 16px",
                cursor: "pointer",
                transition: "all 0.1s",
              }}
            >
              <div style={{
                fontSize: 9, letterSpacing: 2, color: q.tagColor,
                marginBottom: 4, opacity: 0.8,
              }}>{q.tag}</div>
              <div style={{
                fontSize: 12, color: open === q.id ? "#F1F5F9" : "#64748B",
                lineHeight: 1.5, fontFamily: "inherit",
              }}>{q.question}</div>
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ padding: "28px 32px", overflowY: "auto" }}>
          {QA.filter(q => q.id === open).map(q => (
            <div key={q.id}>
              <div style={{
                display: "inline-block",
                background: q.tagColor + "15",
                border: `1px solid ${q.tagColor}30`,
                color: q.tagColor,
                fontSize: 10, letterSpacing: 2,
                padding: "3px 10px", borderRadius: 4,
                marginBottom: 12,
              }}>{q.tag}</div>

              <h2 style={{ color: "#F1F5F9", fontSize: 18, margin: "0 0 8px", fontWeight: 700, lineHeight: 1.4 }}>
                {q.question}
              </h2>

              <div style={{
                background: q.tagColor + "0D",
                border: `1px solid ${q.tagColor}25`,
                borderRadius: 8, padding: "10px 14px",
                marginBottom: 24, fontSize: 13,
                color: q.tagColor,
              }}>
                ⟶ {q.answer.verdict}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {q.answer.points.map((p, i) => (
                  <div
                    key={i}
                    style={{
                      background: openPoint === `${q.id}-${i}` ? "#111827" : "#0D0E1A",
                      border: "1px solid",
                      borderColor: openPoint === `${q.id}-${i}` ? q.tagColor + "40" : "#16213A",
                      borderRadius: 8,
                      overflow: "hidden",
                      transition: "all 0.15s",
                    }}
                  >
                    <button
                      onClick={() => setOpenPoint(openPoint === `${q.id}-${i}` ? null : `${q.id}-${i}`)}
                      style={{
                        width: "100%", textAlign: "left",
                        background: "transparent", border: "none",
                        padding: "14px 16px", cursor: "pointer",
                        display: "flex", alignItems: "center", gap: 12,
                      }}
                    >
                      <div style={{
                        width: 32, height: 32, borderRadius: 6, flexShrink: 0,
                        background: q.tagColor + "15",
                        border: `1px solid ${q.tagColor}30`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 14, color: q.tagColor,
                      }}>{p.icon}</div>
                      <span style={{ color: "#E2E8F0", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
                        {p.label}
                      </span>
                      <span style={{ marginLeft: "auto", color: "#334155", fontSize: 12 }}>
                        {openPoint === `${q.id}-${i}` ? "▲" : "▼"}
                      </span>
                    </button>

                    {openPoint === `${q.id}-${i}` && (
                      <div style={{
                        padding: "0 16px 16px 60px",
                        borderTop: `1px solid ${q.tagColor}15`,
                      }}>
                        <pre style={{
                          margin: "14px 0 0",
                          fontSize: 12, lineHeight: 1.8,
                          color: "#94A3B8",
                          whiteSpace: "pre-wrap",
                          fontFamily: "inherit",
                        }}>{p.detail}</pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Legend({ color, label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#475569" }}>
      <div style={{ width: 8, height: 8, borderRadius: 2, background: color }} />
      {label}
    </div>
  );
}
