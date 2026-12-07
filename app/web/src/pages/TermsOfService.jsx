import { Link } from 'react-router-dom';
import { ArrowLeft, FileCheck } from 'lucide-react';
import { Logo } from '../components/ui.jsx';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-800 selection:bg-emerald-200 selection:text-emerald-950 pb-24 font-sans relative overflow-hidden">
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#e2e8f030_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f030_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[350px] bg-gradient-to-b from-cyan-100/50 via-teal-50/40 to-transparent blur-[140px] pointer-events-none" />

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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-100 border border-cyan-300 text-cyan-800 text-xs font-mono font-bold">
            <FileCheck className="w-3.5 h-3.5" />
            <span>COMMERCIAL TERMS OF SERVICE &amp; ACCEPTABLE USE</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-950 font-heading">Terms of Service</h1>
          <p className="text-xs font-mono text-slate-500">
            Last Updated: December 2026 • KishnaxAI (MSME Registered) • Commercial SaaS Agreement
          </p>
        </div>

        <div className="p-8 sm:p-10 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6 text-xs sm:text-sm leading-relaxed text-slate-700">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">1. Acceptance of Terms &amp; Contracting Entity</h2>
            <p>
              By accessing, deploying, or utilizing the <strong>KishnaxAI (MSME Registered)</strong> Voice Agent SaaS platform (&quot;KishnaxAI&quot;), you agree to be legally bound by these Terms of Service. If you are accepting on behalf of a business or clinic, you represent that you possess full authority to bind such entity and have completed mandatory KYC verification before activating live telephony.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">2. Inbound-Only Description of Services &amp; Support Hours</h2>
            <p>
              KishnaxAI provides cloud-based conversational AI receptionists strictly for <strong>inbound call answering, verified FAQ inquiry handling, appointment booking, and transactional WhatsApp/SMS confirmation</strong>. Automated outbound telemarketing or cold-calling is strictly disabled.
            </p>
            <p>
              Automated AI call reception operates <strong>24×7</strong>. Human customer support operates <strong>Monday–Friday, 9:00 AM – 7:00 PM IST</strong>, with weekend and off-day ticket responses within <strong>24 hours</strong>.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">3. Acceptable Use Policy, No Clinical/Legal Advice &amp; Indemnity</h2>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-semibold text-slate-900">Customers agree and warrant that:</p>
              <ul className="list-disc pl-5 space-y-1 text-slate-600">
                <li>KishnaxAI operates strictly as an <strong>appointment desk and reception assistant</strong> and never provides medical diagnoses, prescriptions, dosages, legal opinions, or financial advice.</li>
                <li>Users are strictly prohibited from utilizing the platform for outbound spam, telemarketing, harassment, impersonation, or fraudulent claims.</li>
                <li>Banking, NBFC, and insurance entities (BFSI) may only activate live numbers after verified TRAI DLT 160-series authorization.</li>
                <li>Customer agrees to indemnify KishnaxAI against claims arising from inaccurate business knowledge-base content or unauthorized call-forwarding configurations (e.g., forwarding loops via <code>*21*</code>).</li>
              </ul>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">4. Billing, Overages, Add-Ons &amp; Tax Mode</h2>
            <p>
              Subscriptions are billed monthly or annually (10% annual discount) with zero per-booking outcome fees. Included monthly minutes are capped per plan (Starter 300 mins, Growth 800 mins, Agency 2,000 mins), with optional metered overage billed at <strong>₹8/min</strong>. Extra DID add-ons (₹499/mo) and extra channel add-ons (₹299/mo) carry a non-refundable 1-month minimum billing cycle due to upstream telecom carrier auto-renewal rules. Pricing is currently inclusive under GST-Unregistered MSME status until GSTIN verification is active.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">5. Best-Effort Availability &amp; Limitation of Liability</h2>
            <p>
              The software platform is provided on an <strong>&quot;as-is / best-effort&quot;</strong> basis subject to underlying licensed telecom carrier network availability, scheduled maintenance, and Force Majeure events, with <strong>zero uptime refund or penalty liability</strong>. In no event shall KishnaxAI&apos;s aggregate cumulative liability for any claim exceed the total subscription fees paid by the Customer in the <strong>three (3) months</strong> immediately preceding the event giving rise to liability.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-950 font-heading">6. Governing Law &amp; Exclusive Jurisdiction</h2>
            <p>
              These Terms shall be governed by and construed in accordance with the laws of India. All disputes arising hereunder shall be subject to the exclusive jurisdiction of the competent courts in <strong>Prayagraj, Uttar Pradesh, India</strong>.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
