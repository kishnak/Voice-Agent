import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  ShieldCheck,
  Download,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';

export default function CompliancePage() {
  const [downloadMsg, setDownloadMsg] = useState('');

  const handleDownload = (doc) => {
    setDownloadMsg(`Compliance summary (${doc}) is included in your tenant onboarding kit.`);
    setTimeout(() => setDownloadMsg(''), 3000);
  };

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-900 selection:bg-emerald-200 selection:text-emerald-950 pb-24 relative overflow-hidden font-sans">
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#e2e8f030_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f030_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[350px] bg-gradient-to-b from-emerald-100/60 via-teal-50/40 to-transparent blur-[140px] pointer-events-none" />

      {/* Navigation Header */}
      <header className="sticky top-4 z-50 max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between px-6 py-3.5 rounded-2xl bg-white/90 border border-slate-200/80 backdrop-blur-2xl shadow-sm">
          <Link to="/"><Logo size={28} /></Link>
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <Link to="/features" className="hover:text-emerald-700 transition-colors">Features</Link>
            <Link to="/how-it-works" className="hover:text-emerald-700 transition-colors">How It Works</Link>
            <Link to="/pricing" className="hover:text-emerald-700 transition-colors">Pricing</Link>
            <Link to="/compliance" className="text-emerald-700 font-bold">Compliance &amp; DPDP</Link>
            <Link to="/contact" className="hover:text-emerald-700 transition-colors">Contact</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors">
              Sign In
            </Link>
            <Link to="/signup" className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20">
              Start Free Trial
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-20 pb-12 px-4 text-center max-w-4xl mx-auto space-y-4 relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>INDIAN REGULATORY &amp; DATA PROTECTION COMPLIANCE</span>
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-950 font-heading">
          Built For India&apos;s <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600">Privacy &amp; Inbound Telecom Rules</span>
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
          From mandatory Frame-1 DPDP Act 2023 bilingual consent and 2-year CDR preservation to KYC-gated VoiceLink DIDs and DLT 160-series readiness for BFSI — compliance is built into every inbound call.
        </p>
      </section>

      {downloadMsg && (
        <div className="max-w-md mx-auto mb-6 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-mono text-center shadow-sm relative z-10">
          {downloadMsg}
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 space-y-8 mt-6 relative z-10">
        {/* DPDP Act 2023 */}
        <div className="p-8 sm:p-10 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold">
                1
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-950 font-heading">Digital Personal Data Protection (DPDP) Act, 2023</h2>
                <p className="text-xs text-slate-600">Programmatic consent, legal-hold protection, and request-only erasure workflows.</p>
              </div>
            </div>
            <button
              onClick={() => handleDownload('DPDP_Compliance_Checklist.pdf')}
              className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-mono text-slate-800 font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>DPDP Checklist Info</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-emerald-700 font-bold">1. Frame-1 Bilingual Consent</div>
              <p className="text-slate-600 font-sans">Programmatic Hindi + English notice spoken before AI turns begin, with immutable <code>dpdp_consent_at</code> timestamp stored per call.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-cyan-700 font-bold">2. 2-Year CDR Lock &amp; Privacy Mode</div>
              <p className="text-slate-600 font-sans">CDR metadata retained 730 days under Indian telecom rules; optional Privacy Mode (<code>call_recording: 0</code>) stores transcripts with zero audio files.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-violet-700 font-bold">3. Legal Hold &amp; Audited Erasure</div>
              <p className="text-slate-600 font-sans">Disputed/escalated calls enter Legal Hold. Non-held audio erasure runs via Admin-approved requests with immutable audit logs.</p>
            </div>
          </div>
        </div>

        {/* Inbound-Only & Clinical/Legal Safety Guardrails */}
        <div className="p-8 sm:p-10 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center justify-center text-cyan-700 font-bold">
                2
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-950 font-heading">3-Layer Reception Guardrails &amp; Inbound-Only Scope</h2>
                <p className="text-xs text-slate-600">Appointment desk and verified FAQ responses only — automated outbound dialing is disabled.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-emerald-700 font-bold">Zero Medical / Legal Advice</div>
              <p className="text-slate-600 font-sans">Immutable safety policy + deterministic post-LLM filter block prescriptions, dosages, diagnoses, or financial/legal counsel before audio synthesis.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-cyan-700 font-bold">108 / 112 Emergency Deflection</div>
              <p className="text-slate-600 font-sans">Acute emergency triggers immediately instruct callers to dial 108/112 or visit nearest ER and escalate to clinic staff.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-violet-700 font-bold">2-Gate KYC &amp; BFSI 160 Lock</div>
              <p className="text-slate-600 font-sans">Live DIDs are gated behind mandatory business KYC approval, and BFSI entities require verified TRAI DLT 160-series routing.</p>
            </div>
          </div>
        </div>

        {/* TRAI DLT & Transactional Alerts */}
        <div className="p-8 sm:p-10 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-center text-violet-700 font-bold">
                3
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-950 font-heading">TRAI Telecom &amp; DLT Transactional Messaging</h2>
                <p className="text-xs text-slate-600">Strict inbound call answering (`for_outbound_call = 4`) + DLT-approved appointment confirmations.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-emerald-700 font-bold">Inbound-Only VoiceLink DIDs</div>
              <p className="text-slate-600 font-sans">Every VoiceLink routing profile is locked to answer-only inbound traffic with BYOC conditional forwarding (`*61*`/`*67*`/`*62*`).</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-cyan-700 font-bold">Anti-Loop Protection</div>
              <p className="text-slate-600 font-sans">Backend validation blocks identical forwarding and escalation numbers to prevent telecom loop storms.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="text-violet-700 font-bold">Approved MSG91 Templates</div>
              <p className="text-slate-600 font-sans">Appointment confirmation SMS/WhatsApp alerts dispatch strictly via DLT-compliant templates.</p>
            </div>
          </div>
        </div>

        {/* Data Architecture & Sub-Processor Transparency */}
        <div className="p-8 sm:p-10 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 font-bold">
              4
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-950 font-heading">India-Resident Infrastructure &amp; Encrypted Sub-Processors</h2>
              <p className="text-xs text-slate-600">Primary India hosting (Mumbai ap-south-1 &amp; Pune centralindia) with TLS 1.3 + Zero Data Retention disclosures.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="text-slate-950 font-bold">Encryption, Mumbai Storage &amp; ZDR</div>
              <p className="text-slate-600 font-sans">Call recordings and vector databases live in Mumbai (ap-south-1) with AES-256 encryption at rest. Optional global fallback inference APIs operate strictly under TLS 1.3 and Zero Data Retention (ZDR) terms.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="text-slate-950 font-bold">DPO Contact &amp; Support</div>
              <p className="text-slate-600 font-sans">KishnaxAI (MSME Registered) • Prayagraj, Uttar Pradesh, India. Grievance Officer reachable at <strong className="text-emerald-700">dpo@kishnaxai.in</strong> (10-business-day DPDP response window). Support: Mon–Fri, 9 AM–7 PM IST.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
