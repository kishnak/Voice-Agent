import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { Logo } from '../components/ui.jsx';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-800 selection:bg-emerald-200 selection:text-emerald-950 pb-24 font-sans relative overflow-hidden">
      {/* Background subtle grid & light glows */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#e2e8f030_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f030_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[350px] bg-gradient-to-b from-emerald-100/60 via-teal-50/40 to-transparent blur-[140px] pointer-events-none" />

      {/* Header */}
      <header className="sticky top-4 z-50 max-w-5xl mx-auto px-4">
        <div className="flex items-center justify-between px-6 py-3.5 rounded-2xl bg-white/90 border border-slate-200/80 backdrop-blur-2xl shadow-sm">
          <Link to="/"><Logo size={28} /></Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-16 space-y-8 relative z-10">
        <div className="space-y-2 border-b border-slate-200 pb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>DPDP ACT 2023 COMPLIANT PRIVACY POLICY</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-950 font-heading">Privacy Policy</h1>
          <p className="text-xs font-mono text-slate-500">
            Last Updated: December 2026 • KishnaxAI (MSME Registered) • India Data Protection Standard
          </p>
        </div>

        <div className="p-8 sm:p-10 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">1. Preamble &amp; Inbound-Only Scope</h2>
            <p>
              <strong>KishnaxAI (MSME Registered)</strong> (&quot;KishnaxAI&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) operates an inbound-only conversational AI receptionist and appointment booking software platform. This Privacy Policy governs how personal data is collected, stored, processed, and safeguarded in accordance with the <strong>Digital Personal Data Protection Act, 2023 (India)</strong> and applicable Indian telecommunications regulations. Automated outbound telemarketing is disabled on the platform.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">2. Information We Collect</h2>
            <ul className="list-disc pl-5 space-y-1 text-slate-700">
              <li><strong>Account &amp; KYC Credentials:</strong> Authorized signatory name, business name, phone number, email address, business KYC proof, and billing records (processed securely via Razorpay).</li>
              <li><strong>Inbound Call Audio, Transcripts &amp; Consent Metadata:</strong> Mandatory Frame-1 DPDP consent timestamp (<code>dpdp_consent_at</code>), call duration, caller CLI, speech transcripts, and (when Standard Recording Mode is active) archived call audio.</li>
              <li><strong>Privacy / Transcript-Only Mode:</strong> Businesses may disable audio recording (<code>call_recording: 0</code>), storing only transcripts and statutory Call Detail Record (CDR) metadata.</li>
              <li><strong>Integration Credentials:</strong> Scheduling tokens (e.g., Cal.com) and transactional WhatsApp/SMS confirmation metadata (MSG91).</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">3. Explicit Prohibition of Data Resale</h2>
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900">
              <strong>Zero-Sale Guarantee:</strong> KishnaxAI does NOT sell, rent, monetize, or broker customer data, phone numbers, or conversation transcripts to third-party marketers or advertisers under any circumstance.
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">4. Data Storage, India Hosting &amp; Sub-Processor Disclosure</h2>
            <p>
              Primary tenant databases, knowledge-base embeddings, and archived call recordings are hosted in Indian cloud regions (<strong>AWS Mumbai <code>ap-south-1</code></strong> / <strong>Azure Central India <code>centralindia</code></strong> / <strong>GCP Mumbai <code>asia-south1</code></strong>) alongside Indian speech and telecom providers (<strong>Sarvam AI</strong>, <strong>VoiceLink</strong>, <strong>MSG91</strong>).
            </p>
            <p>
              Where an account or environment routes fallback inference, speech transcription, or transactional email through global cloud sub-processors (such as Groq, Deepgram, OpenAI, or Resend), data is transmitted strictly over <strong>encrypted TLS 1.3</strong> connections under <strong>Zero Data Retention (ZDR)</strong> and no-model-training API terms, solely for real-time call processing.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">5. Data Retention, 2-Year CDR Lock &amp; Request-Only Erasure</h2>
            <p>
              In accordance with Indian telecom CDR preservation obligations (Schedule 3 §1.10) and DPDP §8(7) &amp; §17(1)(a),(c), call metadata (CDR) and consent audit timestamps are preserved securely for <strong>730 days (2 years)</strong>. Escalated or disputed calls are automatically placed under <strong>Legal Hold</strong> and cannot be deleted while unresolved.
            </p>
            <p>
              Tenants may submit an audio deletion request via the dashboard for non-held calls. Upon Superadmin approval, the underlying audio object is permanently deleted from storage and an immutable erasure audit record is retained.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">6. Customer Rights Under DPDP Act 2023</h2>
            <p>
              Under Indian law, data principals enjoy the right to access their data, correct inaccuracies, request erasure of non-held personal recordings (&quot;Right to be Forgotten&quot; subject to statutory retention), and obtain data portability in machine-readable JSON/CSV formats.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">7. Data Protection &amp; Grievance Officer Contact</h2>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs space-y-1 text-slate-800">
              <div><strong>Entity:</strong> KishnaxAI (MSME Registered)</div>
              <div><strong>Grievance / Data Protection Officer:</strong> Kishna Kushwaha</div>
              <div><strong>Email:</strong> dpo@kishnaxai.in / privacy@kishnaxai.in</div>
              <div><strong>Location:</strong> Prayagraj, Uttar Pradesh, India</div>
              <div><strong>Support Hours:</strong> Mon–Fri, 9:00 AM – 7:00 PM IST (24h response on weekends &amp; off-days)</div>
              <div><strong>Statutory DPDP Response Window:</strong> Within 10 business days</div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
