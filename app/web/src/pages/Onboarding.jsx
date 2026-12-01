import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast, Logo, Spinner } from '../components/ui.jsx';

const STEPS = ['Business', 'Knowledge', 'Agent', 'Phone', 'Test', 'Go live'];

const BUSINESS_TYPES = ['Dental / Clinic', 'Restaurant', 'Salon / Spa', 'Coaching Centre', 'Real Estate', 'Other'];
const VOICES = [
  { id: 'sarvam_bulbul_v2', label: 'Bulbul — natural Indian female (Sarvam AI / Hindi & EN)' },
  { id: 'sarvam_saaras_v2', label: 'Saaras — natural Indian male (Sarvam AI / Hindi & EN)' },
  { id: 'aura-asteria-en', label: 'Asteria — warm female (Deepgram Aura / EN)' },
  { id: 'aura-luna-en', label: 'Luna — friendly female (Deepgram Aura / EN)' },
  { id: 'aura-orion-en', label: 'Orion — calm male (Deepgram Aura / EN)' },
  { id: 'el_21m00Tcm4TlvDq8ikWAM', label: 'Rachel — studio female (ElevenLabs / EN)' },
];

export default function Onboarding() {
  const { refresh } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState([]);
  const [tenant, setTenant] = useState(null);
  const [testLog, setTestLog] = useState([]);
  const [callId, setCallId] = useState(null);
  const [testInput, setTestInput] = useState('');

  const [biz, setBiz] = useState({
    name: '', business_type: 'Dental / Clinic', address: '', hours: 'Mon–Sat, 9am–7pm',
    plan: 'growth', knowledge_text: '', agent_name: 'Riya', voice: 'sarvam_bulbul_v2',
    primary_language: 'English', secondary_language: 'Hindi', greeting: '', escalation_number: '',
    public_business_number: '', byoc_carrier: 'airtel',
  });
  const [kyc, setKyc] = useState({
    pan: '', aadhaar_ref: '', aadhaar_otp_verified: false,
    business_proof_type: 'udyam', business_proof_id: '',
    website_url: '', gbp_url: '', privacy_policy_url: '',
    is_bfsi: false, accepted_aup: false,
  });
  const [forwardingInfo, setForwardingInfo] = useState(null);
  const [gateBlockedMsg, setGateBlockedMsg] = useState('');

  useEffect(() => {
    api.get('/tenants/plans').then((d) => setPlans(d.plans || [])).catch(() => {});
  }, []);

  const set = (k) => (e) => setBiz((b) => ({ ...b, [k]: e.target.value }));
  const setKycField = (k) => (e) => setKyc((prev) => ({
    ...prev,
    [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
  }));

  const loadSamplePreset = () => {
    setBiz((b) => ({
      ...b,
      name: 'BrightSmile Dental Care',
      business_type: 'Dental / Clinic',
      address: 'Civil Lines, Prayagraj, UP',
      hours: 'Mon–Sat, 10am–7pm (Closed Sun)',
      agent_name: 'Riya',
      greeting: 'Namaste! Thank you for calling BrightSmile Dental Care, this is Riya. How may I assist with your appointment today?',
      knowledge_text:
        'BrightSmile Dental Care offers Routine Dental Checkup (Rs. 400), Scaling & Polishing (Rs. 1,200), Composite Filling (Rs. 1,000), and Smile Alignment Consultation (Rs. 500).\nOpen Mon–Sat 10 AM to 7 PM. Appointments booked in 30-minute slots.',
    }));
    toast('Loaded safe reception preset (no clinical advice)', 'ok');
  };

  // Step 1+2+3: create the tenant (with pasted knowledge + agent config + Gate-2 KYC submission)
  const createBusiness = async () => {
    if (!biz.name.trim()) return toast('Enter your business name', 'err');
    const hasAnyKyc = Boolean(kyc.pan || kyc.aadhaar_ref || kyc.business_proof_id || kyc.website_url || kyc.privacy_policy_url || kyc.accepted_aup);
    if (hasAnyKyc) {
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(kyc.pan.trim())) {
        return toast('Enter a valid 10-character PAN (e.g., ABCDE1234F) to submit KYC', 'err');
      }
      if (!kyc.aadhaar_ref.trim() || !kyc.business_proof_id.trim()) {
        return toast('Aadhaar/DigiLocker reference and Business Registration ID are required for KYC', 'err');
      }
      if (!kyc.accepted_aup) {
        return toast('Accept the Inbound-Only Acceptable Use & Indemnity confirmation to submit KYC', 'err');
      }
    }
    setBusy(true);
    try {
      const { tenant: created } = await api.post('/tenants', biz);
      let latest = created;
      if (kyc.accepted_aup) {
        const kycRes = await api.post('/tenants/me/kyc', kyc).catch((err) => {
          toast(`Business created; KYC save warning: ${err.message}`, 'err');
          return null;
        });
        if (kycRes?.tenant) latest = kycRes.tenant;
      }
      setTenant(latest);
      await refresh();
      setStep(3);
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const provisionPhone = async (mode) => {
    setBusy(true);
    setGateBlockedMsg('');
    try {
      const res = await api.post('/tenants/me/phone', { mode, carrier: biz.byoc_carrier });
      setTenant(res.tenant);
      if (res.forwarding) setForwardingInfo(res.forwarding);
      await refresh();
      toast(mode === 'byoc' ? 'BYOC call forwarding codes ready' : `Bridge DID provisioned: ${res.tenant.phone_number}`, 'ok');
      setStep(4);
    } catch (err) {
      if (err.code === 'KYC_REQUIRED' || err.code === 'BFSI_160_REQUIRED' || /KYC|160-series/i.test(err.message)) {
        setGateBlockedMsg(err.message);
      }
      toast(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  // Step 5: quick test call
  const startTest = async () => {
    setBusy(true);
    try {
      const { callId, reply } = await api.post('/calls/simulate/start', { callerName: 'Test Caller' });
      setCallId(callId);
      setTestLog([{ role: 'assistant', text: reply }]);
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const sendTest = async (e) => {
    e.preventDefault();
    const text = testInput.trim();
    if (!text || !callId) return;
    setTestInput('');
    setTestLog((l) => [...l, { role: 'caller', text }]);
    try {
      const out = await api.post(`/calls/simulate/${callId}/message`, { text });
      const add = [];
      (out.toolsUsed || []).forEach((t) => add.push({ role: 'tool', text: `${t.name}: ${t.result}` }));
      add.push({ role: 'assistant', text: out.reply });
      setTestLog((l) => [...l, ...add]);
    } catch (err) {
      toast(err.message, 'err');
    }
  };

  const goLive = async () => {
    setBusy(true);
    try {
      if (callId) await api.post(`/calls/simulate/${callId}/end`, {}).catch(() => {});
      await api.post('/tenants/me/live', { live: true });
      await refresh();
      toast('You are live! 🎉', 'ok');
      nav('/app');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '32px 24px 72px' }}>
      <div className="row spread mb24">
        <Logo />
        <span className="mute" style={{ fontSize: 12 }}>Step {step + 1} of {STEPS.length}</span>
      </div>

      <div className="steps">
        {STEPS.map((s, i) => (
          <div key={s} className={`step-chip ${i < step ? 'done' : ''} ${i === step ? 'current' : ''}`}>
            {i < step ? '✓ ' : ''}{s}
          </div>
        ))}
      </div>

      <div className="card fade">
        {step === 0 && (
          <div>
            <div className="row spread mb16">
              <h2 className="face" style={{ margin: 0 }}>Tell us about your business</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={loadSamplePreset}>
                Load Sample Preset
              </button>
            </div>
            <label className="field"><label>Business name</label>
              <input className="input" value={biz.name} onChange={set('name')} placeholder="Apollo Dental Clinic" />
            </label>
            <label className="field"><label>Business type</label>
              <select className="input" value={biz.business_type} onChange={set('business_type')}>
                {BUSINESS_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="field"><label>Address</label>
              <input className="input" value={biz.address} onChange={set('address')} placeholder="MG Road, Bangalore" />
            </label>
            <label className="field"><label>Working hours</label>
              <input className="input" value={biz.hours} onChange={set('hours')} />
            </label>
            <label className="field"><label>Plan</label>
              <select className="input" value={biz.plan} onChange={set('plan')}>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — ₹{p.price_inr.toLocaleString('en-IN')}/mo</option>)}
              </select>
            </label>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" onClick={() => setStep(1)} disabled={!biz.name.trim()}>Continue →</button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 className="face" style={{ marginTop: 0 }}>Add your knowledge base</h2>
            <p className="dim" style={{ fontSize: 13 }}>Paste FAQs, services, prices, policies — anything the agent should know. You can add more later.</p>
            <label className="field">
              <textarea className="textarea" style={{ minHeight: 200 }} value={biz.knowledge_text} onChange={set('knowledge_text')}
                placeholder={'Services & prices:\n- Consultation: ₹500\n- Teeth cleaning: ₹1,500\n- Root canal: ₹6,000\n\nHours: Mon–Sat 9am–7pm, closed Sunday.\nParking available. We accept UPI and cards.'} />
            </label>
            <div className="row spread">
              <button className="btn btn-ghost" onClick={() => setStep(0)}>← Back</button>
              <button className="btn btn-primary" onClick={() => setStep(2)}>Continue →</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="face" style={{ marginTop: 0 }}>Configure your agent</h2>
            <label className="field"><label>Agent name</label>
              <input className="input" value={biz.agent_name} onChange={set('agent_name')} />
            </label>
            <label className="field"><label>Voice</label>
              <select className="input" value={biz.voice} onChange={set('voice')}>
                {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </label>
            <div className="row gap16">
              <label className="field grow"><label>Primary language</label>
                <select className="input" value={biz.primary_language} onChange={set('primary_language')}>
                  <option>English</option><option>Hindi</option>
                </select>
              </label>
              <label className="field grow"><label>Secondary language</label>
                <select className="input" value={biz.secondary_language} onChange={set('secondary_language')}>
                  <option>Hindi</option><option>English</option><option>None</option>
                </select>
              </label>
            </div>
            <label className="field"><label>Custom greeting (optional)</label>
              <input className="input" value={biz.greeting} onChange={set('greeting')} placeholder="Thank you for calling Apollo Dental, this is Riya…" />
            </label>
            <label className="field"><label>Escalation mobile (personal backup — must NOT match your Bridge DID)</label>
              <input className="input" value={biz.escalation_number} onChange={set('escalation_number')} placeholder="+91 98xxxxxxxx" />
            </label>
            <label className="field"><label>Your existing public business number (BYOC, optional)</label>
              <input className="input" value={biz.public_business_number} onChange={set('public_business_number')} placeholder="+91 98xxxxxxxx" />
            </label>

            <div className="card mt16 mb16" style={{ background: 'var(--bg-2)', padding: 14 }}>
              <div className="face" style={{ fontSize: 13, marginBottom: 6 }}>Gate 2 · Business KYC &amp; Inbound-Only AUP (Required for Live Phone DIDs)</div>
              <div className="dim" style={{ fontSize: 11, marginBottom: 10 }}>
                Gate 1 (KB &amp; Studio testing) opens immediately. Live VoiceLink DIDs unlock after Admin approves KYC + active subscription.
              </div>
              <div className="row gap16">
                <label className="field grow"><label>Business / Promoter PAN</label>
                  <input className="input" value={kyc.pan} onChange={setKycField('pan')} placeholder="AABCP1234F" />
                </label>
                <label className="field grow"><label>Aadhaar / DigiLocker Ref</label>
                  <input className="input" value={kyc.aadhaar_ref} onChange={setKycField('aadhaar_ref')} placeholder="digilocker:ref-id" />
                </label>
              </div>
              <div className="row gap16">
                <label className="field grow"><label>Business Proof Type</label>
                  <select className="input" value={kyc.business_proof_type} onChange={setKycField('business_proof_type')}>
                    <option value="udyam">Udyam MSME Certificate</option>
                    <option value="gst">GST Registration</option>
                    <option value="inc">Certificate of Incorporation</option>
                    <option value="shop_act">Shop &amp; Establishment Act</option>
                  </select>
                </label>
                <label className="field grow"><label>Business Proof ID / Number</label>
                  <input className="input" value={kyc.business_proof_id} onChange={setKycField('business_proof_id')} placeholder="UDYAM-XX-00-0000000" />
                </label>
              </div>
              <div className="row gap16">
                <label className="field grow"><label>Live Website URL</label>
                  <input className="input" value={kyc.website_url} onChange={setKycField('website_url')} placeholder="https://yourbusiness.in" />
                </label>
                <label className="field grow"><label>Privacy Policy URL</label>
                  <input className="input" value={kyc.privacy_policy_url} onChange={setKycField('privacy_policy_url')} placeholder="https://yourbusiness.in/privacy" />
                </label>
              </div>
              <label className="field"><label>Google Business Profile Link</label>
                <input className="input" value={kyc.gbp_url} onChange={setKycField('gbp_url')} placeholder="https://maps.google.com/?cid=..." />
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, marginBottom: 8 }}>
                <input type="checkbox" checked={kyc.aadhaar_otp_verified} onChange={setKycField('aadhaar_otp_verified')} />
                <span>Aadhaar / DigiLocker OTP verified</span>
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, marginBottom: 8 }}>
                <input type="checkbox" checked={kyc.is_bfsi} onChange={setKycField('is_bfsi')} />
                <span>BFSI / Financial Services entity (requires DoT/TRAI 160-series DID approval)</span>
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12 }}>
                <input type="checkbox" checked={kyc.accepted_aup} onChange={setKycField('accepted_aup')} style={{ marginTop: 2 }} />
                <span>I accept the <strong>Inbound-Only Acceptable Use Policy</strong>, DPDP Call Consent Mandate, and <strong>No Clinical / Legal / Financial Advice Indemnity</strong> (outbound automated calling is strictly prohibited).</span>
              </label>
            </div>

            <div className="row spread">
              <button className="btn btn-ghost" onClick={() => setStep(1)}>← Back</button>
              <button className="btn btn-primary" onClick={createBusiness} disabled={busy}>
                {busy ? <span className="spinner" /> : 'Create business →'}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="face" style={{ marginTop: 0 }}>Connect your phone (BYOC Recommended)</h2>
            <p className="dim" style={{ fontSize: 13 }}>
              Keep your existing Airtel / Jio / Vi / BSNL business number using Conditional Call Forwarding to your AI Forwarding Bridge Number.
            </p>
            {gateBlockedMsg && (
              <div className="card mb16" style={{ background: 'rgba(251,191,36,0.08)', borderColor: 'rgba(251,191,36,0.3)', padding: 12, fontSize: 12 }}>
                <strong>Gate 2 Locked:</strong> {gateBlockedMsg} You can still complete Step 5 (Studio Test) right now and activate live telephony after Admin approves your KYC in Settings → Phone &amp; Forwarding.
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="card" style={{ background: 'var(--bg-2)', borderColor: 'rgba(0,255,148,0.35)' }}>
                <div className="face mb8">Keep my number (BYOC · Recommended #1)</div>
                <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>
                  Forward only No-Answer (<code>*61*</code>), Busy (<code>*67*</code>), and Unreachable (<code>*62*</code>) calls to your AI Forwarding Bridge Number. Cancel anytime with <code>##002#</code>.
                </div>
                <button className="btn btn-primary btn-sm" style={{ width: '100%', marginTop: 12 }} onClick={() => provisionPhone('byoc')} disabled={busy}>
                  Get BYOC Bridge Codes
                </button>
              </div>
              <div className="card" style={{ background: 'var(--bg-2)' }}>
                <div className="face mb8">Provision AI Forwarding Bridge DID</div>
                <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>
                  Allocate a dedicated Indian inbound VoiceLink DID (unlocks after KYC approval). Keep Bridge DID internal only.
                </div>
                <button className="btn btn-sm" style={{ width: '100%', marginTop: 12 }} onClick={() => provisionPhone('new')} disabled={busy}>
                  Request Bridge DID
                </button>
              </div>
            </div>
            {forwardingInfo?.steps && (
              <div className="card mt16" style={{ background: 'var(--bg-2)', padding: 12, fontSize: 12 }}>
                {forwardingInfo.steps.map((s, idx) => <div key={idx} style={{ marginBottom: 4 }}>• {s}</div>)}
              </div>
            )}
            {tenant?.phone_number && <div className="tag pos mt16" style={{ display: 'inline-block' }}>AI BRIDGE DID: {tenant.phone_number}</div>}
            {tenant?.sip_uri && <div className="mono mt8" style={{ fontSize: 12, color: 'var(--violet)' }}>SIP: {tenant.sip_uri}</div>}
            <div className="row spread mt24">
              <button className="btn btn-ghost" onClick={() => setStep(4)}>Skip for now</button>
              <button className="btn btn-primary" onClick={() => setStep(4)} disabled={!tenant?.phone_number && !tenant?.sip_uri}>Continue →</button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="face" style={{ marginTop: 0 }}>Test your agent</h2>
            <p className="dim" style={{ fontSize: 13 }}>Type as if you were a caller. This runs the real agent against your knowledge base.</p>
            {!callId ? (
              <button className="btn btn-primary" onClick={startTest} disabled={busy}>
                {busy ? <span className="spinner" /> : '▶ Start test call'}
              </button>
            ) : (
              <div className="console" style={{ marginTop: 8 }}>
                <div className="transcript" style={{ height: 280 }}>
                  {testLog.map((m, i) => (
                    <div key={i} className={`bubble ${m.role}`}>
                      <div className="who">{m.role === 'caller' ? 'You' : m.role === 'tool' ? 'Action' : biz.agent_name}</div>
                      {m.text}
                    </div>
                  ))}
                </div>
                <form className="composer" onSubmit={sendTest}>
                  <input className="input" value={testInput} onChange={(e) => setTestInput(e.target.value)} placeholder="What are your consultation charges?" autoFocus />
                  <button className="btn btn-primary">Send</button>
                </form>
              </div>
            )}
            <div className="row spread mt24">
              <button className="btn btn-ghost" onClick={() => setStep(3)}>← Back</button>
              <button className="btn btn-primary" onClick={() => setStep(5)}>Looks good →</button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="center">
            <div style={{ fontSize: 40, marginBottom: 8 }}>
              {tenant && (tenant.kyc_status === 'approved' || tenant.internal_test_sandbox) ? '🎉' : '🛡️'}
            </div>
            <h2 className="face" style={{ marginTop: 0 }}>
              {tenant && (tenant.kyc_status === 'approved' || tenant.internal_test_sandbox)
                ? 'Ready to go live'
                : 'Workspace Ready (Gate 2 Pending KYC)'}
            </h2>
            <p className="dim">
              {tenant && (tenant.kyc_status === 'approved' || tenant.internal_test_sandbox)
                ? 'Your AI receptionist will start answering inbound calls immediately. You can pause anytime from the dashboard.'
                : 'Your Gate 1 AI Studio & Knowledge Base are ready for testing. Live phone DIDs unlock once Admin reviews your KYC + active subscription.'}
            </p>
            <div className="row gap16" style={{ justifyContent: 'center', marginTop: 20 }}>
              <button className="btn btn-ghost" onClick={() => setStep(4)}>← Back</button>
              {tenant && (tenant.kyc_status === 'approved' || tenant.internal_test_sandbox) ? (
                <button className="btn btn-primary btn-lg" onClick={goLive} disabled={busy}>
                  {busy ? <span className="spinner" /> : 'Go live →'}
                </button>
              ) : (
                <button className="btn btn-primary btn-lg" onClick={() => nav('/app')}>
                  Open Dashboard →
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
