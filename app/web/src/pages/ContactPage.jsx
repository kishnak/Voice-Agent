import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  Mail,
  MapPin,
  Clock,
  Phone,
  Send,
  CheckCircle2,
  HelpCircle,
  ChevronDown,
  Shield,
  Building,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';

const EMAILS = [
  { role: 'General Inquiries', email: 'hello@kishnaxai.in' },
  { role: 'Sales & Custom Plans', email: 'sales@kishnaxai.in' },
  { role: 'Technical Support', email: 'support@kishnaxai.in' },
  { role: 'Privacy & DPDP Inquiries', email: 'privacy@kishnaxai.in' },
  { role: 'Data Protection Officer (DPO)', email: 'dpo@kishnaxai.in' },
  { role: 'Founder Escalation', email: 'kishna@kishnaxai.in' },
];

const FAQS = [
  {
    q: 'How fast can our clinic or business get set up?',
    a: 'Typical setup takes less than 24 hours. We provide pre-configured templates for healthcare, salons, coaching, and real estate, so you only need to connect your calendar and approve the script.',
  },
  {
    q: 'Will callers know they are speaking to an AI agent?',
    a: 'Our voice synthesis is extremely natural and responsive (<600ms latency), but we follow ethical AI practices and identify the assistant clearly if asked.',
  },
  {
    q: 'Can the AI handle Hinglish and Indian regional accents?',
    a: 'Yes! KishnaxAI is trained on real Indian phone conversations across 14 Indian languages and handles fluid code-switching (mixing Hindi and English) effortlessly.',
  },
  {
    q: 'What happens if a patient has an urgent medical emergency?',
    a: 'Our AI receptionist does not provide medical advice. If urgent emergency keywords (e.g. chest pain, breathing distress, severe bleeding) are detected, it immediately instructs the caller to dial 108 / 112 or visit the nearest emergency hospital and triggers a staff escalation.',
  },
  {
    q: 'Where is customer call data stored?',
    a: 'Primary databases and call recording archives are hosted in Indian cloud regions (AWS Mumbai ap-south-1 / Azure Central India) with AES-256 encryption and 2-year statutory CDR metadata retention. See our Privacy Policy for full sub-processor and Privacy Mode details.',
  },
];

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', business: '', type: 'sales', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-900 selection:bg-emerald-200 selection:text-emerald-950 pb-24 relative overflow-hidden font-sans">
      {/* Background subtle grid & light glows */}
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
            <Link to="/compliance" className="hover:text-emerald-700 transition-colors">Compliance & DPDP</Link>
            <Link to="/contact" className="text-emerald-700 font-bold">Contact</Link>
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

      {/* Header */}
      <section className="pt-20 pb-10 px-4 text-center max-w-4xl mx-auto space-y-4 relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
          <Mail className="w-3.5 h-3.5" />
          <span>DIRECT SUPPORT &amp; INQUIRIES</span>
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-950 font-heading">
          We&apos;re Here to Help You <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600">Scale Your Calls</span>
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
          Reach our engineering and customer success teams directly. We typically respond within 2 to 4 hours.
        </p>
      </section>

      {/* Main Grid */}
      <div className="max-w-6xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6 relative z-10">
        {/* Contact Form */}
        <div className="lg:col-span-7 p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
          <h2 className="text-2xl font-bold text-slate-950 font-heading">Send Us a Message</h2>
          
          {submitted ? (
            <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-300 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h3 className="text-lg font-bold text-slate-950">Thank you for reaching out!</h3>
              <p className="text-xs sm:text-sm text-slate-700 max-w-md mx-auto">
                We have received your message and will respond to <strong className="text-emerald-800">{form.email}</strong> within 24 hours.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="mt-2 text-xs font-mono text-emerald-700 underline font-semibold"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-slate-700 font-mono font-medium">Your Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Dr. Rohit Sharma"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-slate-700 font-mono font-medium">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@business.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-slate-700 font-mono font-medium">Phone Number</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-slate-700 font-mono font-medium">Business / Clinic Name</label>
                  <input
                    type="text"
                    value={form.business}
                    onChange={(e) => setForm({ ...form, business: e.target.value })}
                    placeholder="e.g. Sharma Dental Clinic"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-700 font-mono font-medium">Inquiry Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-950 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                >
                  <option value="sales">Sales &amp; Enterprise Demo</option>
                  <option value="support">Technical Support</option>
                  <option value="billing">Billing &amp; Invoices</option>
                  <option value="dpdp">DPDP &amp; Privacy Request</option>
                  <option value="partnership">Agency / Reseller Partnership</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-700 font-mono font-medium">How Can We Help You? *</label>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Tell us about your call volume, current setup, or specific question..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white leading-relaxed transition-colors"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs font-mono flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-500/20"
              >
                <Send className="w-4 h-4" />
                <span>Submit Inquiry</span>
              </button>
            </form>
          )}
        </div>

        {/* Contact Info & Office */}
        <div className="lg:col-span-5 space-y-6">
          {/* Support Inboxes */}
          <div className="p-6 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-700 font-bold">Direct Email Routing</h3>
            <div className="space-y-2.5">
              {EMAILS.map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                  <span className="text-slate-700 font-medium">{item.role}</span>
                  <a href={`mailto:${item.email}`} className="font-mono text-emerald-700 font-bold hover:underline">
                    {item.email}
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Office Address */}
          <div className="p-6 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-4 text-xs">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-700 font-bold">Registered Location &amp; Support Hours</h3>
            <div className="space-y-3 text-slate-600">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>KishnaxAI (MSME Registered)<br />Prayagraj, Uttar Pradesh, India</span>
              </div>
              <div className="flex items-start gap-2.5 pt-2 border-t border-slate-100">
                <Clock className="w-4 h-4 text-cyan-600 flex-shrink-0 mt-0.5" />
                <span>AI Reception: 24×7 Automated • Human Support: Mon–Fri, 9:00 AM – 7:00 PM IST (24h response on weekends &amp; off-days)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ Accordion */}
      <section className="max-w-4xl mx-auto px-4 mt-20 space-y-6 relative z-10">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">Frequently Asked Questions</h2>
          <p className="text-xs sm:text-sm text-slate-600">Quick answers to common questions about our platform.</p>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, i) => (
            <div
              key={i}
              className="rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm overflow-hidden"
            >
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-sm text-slate-950 hover:text-emerald-700 transition-colors"
              >
                <span>{faq.q}</span>
                <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${openFaq === i ? 'rotate-180 text-emerald-600' : ''}`} />
              </button>
              {openFaq === i && (
                <div className="px-5 pb-5 text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
