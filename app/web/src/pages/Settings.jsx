import { useEffect, useState } from 'react';
import {
  Sliders,
  Volume2,
  VolumeX,
  Globe2,
  Building,
  PhoneCall,
  Shield,
  Sparkles,
  Play,
  Pause,
  Save,
  Check,
  RotateCcw,
  Zap,
  Clock,
  MapPin,
  MessageSquare,
  Activity,
  Layers,
  ArrowRight,
  Headphones,
  CheckCircle2,
  Cpu,
  Bot,
  UserCheck,
  Radio,
  RefreshCw,
  Send,
  AlertTriangle,
  Lock,
  Trash2,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast, Spinner } from '../components/ui.jsx';
import { VOICE_PROFILES, speakAudition, stopAudition, findBestVoice } from '../lib/voiceSynthesis.js';
import { BUSINESS_TEMPLATES } from '../lib/businessTemplates.js';
import {
  ADAPTATION_STRATEGIES,
  HINDI_MODELS,
  ENGLISH_MODELS,
  REGIONAL_INDIC_MODELS,
  SAMPLE_CUSTOMER_PROMPTS,
  simulateLanguageRouting,
} from '../lib/multilingualEngine.js';

const LANGUAGES = [
  'English',
  'Hindi',
  'Hinglish',
  'Tamil',
  'Telugu',
  'Kannada',
  'Marathi',
  'Gujarati',
  'Bengali',
  'Punjabi',
];

const SPEED_PRESETS = [
  { label: '0.85x', desc: 'Calm / Senior', value: 0.85 },
  { label: '1.0x', desc: 'Standard', value: 1.0 },
  { label: '1.15x', desc: 'Dynamic (Rec.)', value: 1.15 },
  { label: '1.30x', desc: 'Brisk / Fast', value: 1.30 },
];

export default function Settings() {
  const { tenant, setTenant, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(null);
  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('healthcare_clinic');
  const [syncDemoData, setSyncDemoData] = useState(true);

  // Advanced cadence and barge-in
  const [interruptionSensitivity, setInterruptionSensitivity] = useState('balanced');
  const [speechPace, setSpeechPace] = useState(1.0);

  // Multilingual Code-Switching Engine: Customer & Model state
  const [multilingualTab, setMultilingualTab] = useState('customer'); // 'customer' | 'model' | 'simulator'
  const [multilingualMode, setMultilingualMode] = useState('auto_mirror');
  const [hindiModel, setHindiModel] = useState('sarvam_bulbul_v2');
  const [englishModel, setEnglishModel] = useState('aura-asteria-en');
  const [regionalModel, setRegionalModel] = useState('sarvam_indic');
  const [codeSwitchSensitivity, setCodeSwitchSensitivity] = useState('balanced');

  // Interactive Customer Simulator state
  const [simInput, setSimInput] = useState('नमस्ते डॉक्टर साहब, क्या कल दोपहर में 3 बजे का अपॉइंटमेंट मिल सकता है? फीस कितनी होगी?');
  const [simResult, setSimResult] = useState(null);
  const [simPlaying, setSimPlaying] = useState(false);
  const [byocInfo, setByocInfo] = useState(null);
  const [kycForm, setKycForm] = useState({
    pan: '',
    aadhaar_ref: '',
    aadhaar_otp_verified: false,
    business_proof_type: 'udyam',
    business_proof_id: '',
    website_url: '',
    gbp_url: '',
    privacy_policy_url: '',
    is_bfsi: false,
    accepted_aup: false,
  });

  // Load and cache browser system voices (handles asynchronous onvoiceschanged in Chrome/Safari)
  useEffect(() => {
    const updateVoices = () => {
      if ('speechSynthesis' in window) {
        const vs = window.speechSynthesis.getVoices();
        setAvailableVoices(vs);
      }
    };
    updateVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
    return () => {
      stopAudition();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  useEffect(() => {
    if (tenant) {
      const pace = typeof tenant.speech_pace === 'number' ? tenant.speech_pace : 1.0;
      setSpeechPace(pace);
      if (tenant.interruption_sensitivity) {
        setInterruptionSensitivity(tenant.interruption_sensitivity);
      }
      setMultilingualMode(tenant.multilingual_mode || 'auto_mirror');
      setHindiModel(tenant.hindi_model || 'sarvam_bulbul_v2');
      setEnglishModel(tenant.english_model || 'aura-asteria-en');
      setRegionalModel(tenant.regional_model || 'sarvam_indic');
      setCodeSwitchSensitivity(tenant.code_switch_sensitivity || 'balanced');

      setForm({
        name: tenant.name || '',
        business_type: tenant.business_type || '',
        address: tenant.address || '',
        hours: tenant.hours || 'Mon–Sat: 9:00 AM – 8:00 PM',
        agent_name: tenant.agent_name || 'Riya',
        voice: tenant.voice || 'sarvam_bulbul_v2',
        speech_pace: pace,
        interruption_sensitivity: tenant.interruption_sensitivity || 'balanced',
        primary_language: tenant.primary_language || 'English',
        secondary_language: tenant.secondary_language || 'Hindi',
        greeting: tenant.greeting || '',
        escalation_number: tenant.escalation_number || '',
        public_business_number: tenant.public_business_number || '',
        byoc_carrier: tenant.byoc_carrier || 'airtel',
        call_recording: tenant.call_recording ?? 1,
        overage_enabled: tenant.overage_enabled !== false,
      });

      setKycForm({
        pan: tenant.kyc_pan || '',
        aadhaar_ref: tenant.kyc_aadhaar_ref || '',
        aadhaar_otp_verified: Boolean(tenant.kyc_aadhaar_otp_verified),
        business_proof_type: tenant.kyc_business_proof_type || 'udyam',
        business_proof_id: tenant.kyc_business_proof_id || '',
        website_url: tenant.kyc_website_url || '',
        gbp_url: tenant.kyc_gbp_url || '',
        privacy_policy_url: tenant.kyc_privacy_policy_url || '',
        is_bfsi: Boolean(tenant.is_bfsi),
        accepted_aup: Boolean(tenant.accepted_aup_at),
      });

      // Try matching current business type to template
      const matched = BUSINESS_TEMPLATES.find(
        (t) =>
          tenant.business_type &&
          t.data.business_type.toLowerCase().includes(tenant.business_type.toLowerCase())
      );
      if (matched) setSelectedTemplate(matched.id);
    }
  }, [tenant]);

  // Update simulator whenever inputs change
  useEffect(() => {
    if (simInput && simInput.trim()) {
      const res = simulateLanguageRouting(simInput, {
        multilingual_mode: multilingualMode,
        hindi_model: hindiModel,
        english_model: englishModel,
        regional_model: regionalModel,
        primary_language: form?.primary_language,
      });
      setSimResult(res);
    } else {
      setSimResult(null);
    }
  }, [simInput, multilingualMode, hindiModel, englishModel, regionalModel, form?.primary_language]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const toggleLive = async () => {
    setBusy(true);
    try {
      const { tenant: t } = await api.post('/tenants/me/live', { live: !tenant.is_live });
      setTenant(t);
      await refresh();
      toast(t.is_live ? 'Agent is now LIVE and answering phone calls' : 'Agent paused', 'ok');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const playVoiceAudition = (voiceObj, customRate = null) => {
    if (playingVoice === voiceObj.id && !customRate) {
      stopAudition();
      setPlayingVoice(null);
      return;
    }

    const rateToUse = customRate ?? speechPace;
    const res = speakAudition({
      voiceId: voiceObj.id,
      text: voiceObj.sample,
      speechPace: rateToUse,
      voices: availableVoices,
      onStart: () => {
        setPlayingVoice(voiceObj.id);
      },
      onEnd: () => {
        setPlayingVoice(null);
      },
      onError: () => {
        setPlayingVoice(null);
      },
    });

    if (!res) {
      toast('Audio preview not supported on this browser', 'err');
    }
  };

  const handlePaceChange = (newPace, autoSpeak = true) => {
    const rounded = Math.round(newPace * 100) / 100;
    setSpeechPace(rounded);
    setForm((f) => ({ ...f, speech_pace: rounded }));

    if (autoSpeak) {
      const currentVoice = VOICE_PROFILES.find((v) => v.id === form?.voice) || VOICE_PROFILES[0];
      speakAudition({
        voiceId: currentVoice.id,
        text: `Voice pace adjusted to ${rounded}x.`,
        speechPace: rounded,
        voices: availableVoices,
        onStart: () => setPlayingVoice('pace-feedback'),
        onEnd: () => setPlayingVoice(null),
      });
    }
  };

  const applyBusinessProfile = async (tmpl) => {
    setSelectedTemplate(tmpl.id);
    setForm((f) => ({
      ...f,
      name: tmpl.data.name,
      business_type: tmpl.data.business_type,
      agent_name: tmpl.data.agent_name,
      voice: tmpl.data.voice,
      speech_pace: tmpl.data.speech_pace,
      primary_language: tmpl.data.primary_language,
      secondary_language: tmpl.data.secondary_language,
      address: tmpl.data.address,
      hours: tmpl.data.hours,
      escalation_number: tmpl.data.escalation_number,
      greeting: tmpl.data.greeting,
    }));
    setSpeechPace(tmpl.data.speech_pace);

    if (syncDemoData) {
      setBusy(true);
      try {
        const { tenant: t } = await api.post('/tenants/me/apply-template', {
          template: { id: tmpl.id, ...tmpl.data },
          syncIndustryData: true,
        });
        setTenant(t);
        await refresh();
        toast(`Applied ${tmpl.title} profile & updated demo appointments & leads!`, 'ok');
      } catch {
        toast(`Applied ${tmpl.title} profile. Click 'Save Changes' to commit.`, 'ok');
      } finally {
        setBusy(false);
      }
    } else {
      toast(`Applied ${tmpl.title} profile. Click 'Save Changes' to commit.`, 'ok');
    }

    // Audible agent persona introduction
    const newVoice = VOICE_PROFILES.find((v) => v.id === tmpl.data.voice) || VOICE_PROFILES[0];
    speakAudition({
      voiceId: newVoice.id,
      text: `Hello! I am ${tmpl.data.agent_name}, virtual assistant for ${tmpl.data.name}. Ready to assist callers.`,
      speechPace: tmpl.data.speech_pace,
      voices: availableVoices,
      onStart: () => setPlayingVoice(newVoice.id),
      onEnd: () => setPlayingVoice(null),
    });
  };

  const playSimReply = () => {
    if (!simResult) return;
    if (simPlaying) {
      stopAudition();
      setSimPlaying(false);
      return;
    }
    speakAudition({
      voiceId: simResult.audioVoiceId,
      text: simResult.agentReply,
      speechPace: speechPace,
      voices: availableVoices,
      onStart: () => setSimPlaying(true),
      onEnd: () => setSimPlaying(false),
      onError: () => setSimPlaying(false),
    });
  };

  const insertVariable = (varName) => {
    setForm((f) => ({ ...f, greeting: (f.greeting || '') + ' ' + varName }));
  };

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        ...form,
        speech_pace: speechPace,
        interruption_sensitivity: interruptionSensitivity,
        multilingual_mode: multilingualMode,
        hindi_model: hindiModel,
        english_model: englishModel,
        regional_model: regionalModel,
        code_switch_sensitivity: codeSwitchSensitivity,
      };
      const { tenant: t } = await api.patch('/tenants/me', payload);
      setTenant(t);
      await refresh();
      toast('Agent settings saved successfully', 'ok');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const configureByoc = async () => {
    setBusy(true);
    try {
      const res = await api.post('/tenants/me/phone', { mode: 'byoc', carrier: form.byoc_carrier });
      setTenant(res.tenant);
      setByocInfo(res.forwarding);
      await refresh();
      toast('BYOC forwarding codes generated', 'ok');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const requestBridgeDid = async () => {
    setBusy(true);
    try {
      const res = await api.post('/tenants/me/phone', { mode: 'new' });
      setTenant(res.tenant);
      await refresh();
      toast(`Bridge DID allocated: ${res.tenant.phone_number}`, 'ok');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const submitKyc = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { tenant: t } = await api.post('/tenants/me/kyc', kycForm);
      setTenant(t);
      await refresh();
      toast('KYC submitted for Admin review', 'ok');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  const cancelSubscription = async () => {
    setBusy(true);
    try {
      const { tenant: t } = await api.post('/tenants/me/cancel', {});
      setTenant(t);
      await refresh();
      toast('Subscription cancelled & VoiceLink DID/channels released.', 'ok');
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  };

  if (!form) return <Spinner label="Loading settings…" />;

  const currentVoiceObj = VOICE_PROFILES.find((v) => v.id === form.voice) || VOICE_PROFILES[0];

  return (
    <div className="space-y-6 fade pb-16">
      {/* Top Header with Live Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/5">
        <div>
          <span className="text-[11px] font-mono tracking-widest text-emerald-400 uppercase font-semibold">
            Agent Configuration &amp; Telephony Persona
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1">
            Agent Settings
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-medium bg-black/40 border border-white/10">
            <span className={`w-2 h-2 rounded-full ${tenant.is_live ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
            <span className={tenant.is_live ? 'text-emerald-300' : 'text-slate-400'}>
              {tenant.is_live ? 'LIVE ON CALLS' : 'PAUSED'}
            </span>
          </span>
          <button
            onClick={toggleLive}
            disabled={busy}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all ${
              tenant.is_live
                ? 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30'
                : 'bg-emerald-500 text-black hover:bg-emerald-400 font-bold'
            }`}
          >
            {tenant.is_live ? 'Pause Agent' : 'Go Live'}
          </button>
          <button onClick={save} disabled={busy} className="btn btn-primary flex items-center gap-2">
            {busy ? <span className="spinner" /> : <Save className="w-4 h-4" />}
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. INDUSTRY BUSINESS TEMPLATE SELECTOR (Solves: "all dummy details are same") */}
      {/* ========================================================================= */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950/20 via-black/40 to-cyan-950/20 border border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
                <span>Industry &amp; Business Profile Presets</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  1-Click Switcher
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Instantly populate tailored business details, operating hours, agent personas, and demo CRM records
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer bg-white/5 px-3 py-1.5 rounded-xl border border-white/10 hover:border-white/20 transition-all">
            <input
              type="checkbox"
              checked={syncDemoData}
              onChange={(e) => setSyncDemoData(e.target.checked)}
              className="accent-emerald-400 w-3.5 h-3.5 rounded cursor-pointer"
            />
            <span className="text-[11px] font-medium">Sync Demo Appointments &amp; Leads</span>
          </label>
        </div>

        {/* 6 Grid Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {BUSINESS_TEMPLATES.map((tmpl) => {
            const isSelected = selectedTemplate === tmpl.id;
            return (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => applyBusinessProfile(tmpl)}
                className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all group relative overflow-hidden ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-500/60 shadow-[0_0_15px_rgba(0,255,148,0.15)] ring-1 ring-emerald-500/40'
                    : 'bg-white/[0.02] border-white/5 hover:border-white/20 hover:bg-white/[0.04]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{tmpl.emoji}</span>
                    {isSelected && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#00ff94]" />
                    )}
                  </div>
                  <div className="mt-2 font-bold text-white text-xs tracking-tight line-clamp-1">
                    {tmpl.title}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-2 leading-tight">
                    {tmpl.tagline}
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[9px] font-mono">
                  <span className={isSelected ? 'text-emerald-300 font-bold' : 'text-slate-500'}>
                    {isSelected ? 'ACTIVE' : 'APPLY'}
                  </span>
                  <ArrowRight className={`w-3 h-3 transition-transform ${isSelected ? 'text-emerald-400 translate-x-0.5' : 'text-slate-600 group-hover:translate-x-0.5'}`} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ========================================================================= */}
        {/* LEFT COLUMN: VOICE PERSONA, ACOUSTIC AUDITION & SPEED CADENCE             */}
        {/* ========================================================================= */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-5">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                    Neural Voice Persona &amp; Acoustic Engine
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    6 Distinct voice models with native timbre, regional accent &amp; pitch modulation
                  </p>
                </div>
              </div>

              {/* Master Audition Button */}
              <button
                type="button"
                onClick={() => playVoiceAudition(currentVoiceObj)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-mono flex items-center gap-1.5 transition-all ${
                  playingVoice === currentVoiceObj.id
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60 shadow-[0_0_12px_rgba(0,255,148,0.25)]'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-emerald-400'
                }`}
              >
                {playingVoice === currentVoiceObj.id ? (
                  <>
                    <Pause className="w-3.5 h-3.5 animate-pulse" />
                    <span>Stop Preview</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Audition Active Voice</span>
                  </>
                )}
              </button>
            </div>

            {/* Agent Name & Active Voice Quick Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Agent Name (Introduced to callers)</label>
                <input
                  type="text"
                  value={form.agent_name}
                  onChange={set('agent_name')}
                  placeholder="e.g. Dr. Meera / Riya"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Active Voice Model</label>
                <select
                  value={form.voice}
                  onChange={(e) => {
                    const chosen = e.target.value;
                    setForm((f) => ({ ...f, voice: chosen }));
                    const vObj = VOICE_PROFILES.find((v) => v.id === chosen);
                    if (vObj) playVoiceAudition(vObj);
                  }}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500 font-mono text-xs cursor-pointer"
                >
                  {VOICE_PROFILES.map((v) => (
                    <option key={v.id} value={v.id} className="bg-[#0b0d18] text-white">
                      {v.name} ({v.provider} • {v.accent})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 6 High-Fidelity Voice Cards (Each with Dedicated Play & Engine Badge) */}
            <div className="space-y-2 pt-1">
              <div className="text-[10px] font-mono text-slate-400 uppercase font-bold flex items-center justify-between">
                <span>Select &amp; Preview Neural Voices:</span>
                <span className="text-slate-500">Each voice features tuned acoustic pitch &amp; cadence</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {VOICE_PROFILES.map((v) => {
                  const isSelected = form.voice === v.id;
                  const isAuditioning = playingVoice === v.id;
                  const matchedSysVoice = findBestVoice(availableVoices, v);

                  return (
                    <div
                      key={v.id}
                      className={`p-3.5 rounded-2xl border text-left transition-all relative flex flex-col justify-between group ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500/50 shadow-md ring-1 ring-emerald-500/30'
                          : 'bg-white/[0.02] border-white/5 hover:border-white/15 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setForm({ ...form, voice: v.id })}
                              className="text-left font-bold text-white text-xs hover:text-emerald-300 transition-colors flex items-center gap-1.5"
                            >
                              <span>{v.name}</span>
                              {isSelected && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 inline-block" />
                              )}
                            </button>
                          </div>
                          <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/20">
                            {v.provider}
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {v.desc}
                        </div>
                      </div>

                      {/* Bottom Control Bar on each card */}
                      <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between gap-2">
                        {/* Native OS voice route indicator */}
                        <div className="text-[9px] font-mono text-slate-400 truncate max-w-[170px]" title={matchedSysVoice?.name || 'Native OS Voice'}>
                          <span className="text-emerald-400/80">⚡ </span>
                          <span>{matchedSysVoice ? matchedSysVoice.name.slice(0, 16) : v.accent}</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {/* Play Sample Button */}
                          <button
                            type="button"
                            onClick={() => playVoiceAudition(v)}
                            className={`p-1.5 rounded-lg border text-xs transition-all flex items-center gap-1 ${
                              isAuditioning
                                ? 'bg-emerald-500 text-black border-emerald-400 shadow-[0_0_10px_rgba(0,255,148,0.4)] animate-pulse'
                                : 'bg-white/5 hover:bg-white/15 text-slate-300 border-white/10 hover:text-white'
                            }`}
                            title={isAuditioning ? 'Stop voice sample' : 'Listen to voice sample'}
                          >
                            {isAuditioning ? (
                              <Pause className="w-3 h-3 text-black" />
                            ) : (
                              <Play className="w-3 h-3 text-emerald-400" />
                            )}
                          </button>

                          {/* Set Active Button */}
                          {!isSelected ? (
                            <button
                              type="button"
                              onClick={() => setForm({ ...form, voice: v.id })}
                              className="px-2 py-1 rounded-lg text-[10px] font-mono bg-white/5 hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-300 border border-white/10 transition-all"
                            >
                              Select
                            </button>
                          ) : (
                            <span className="px-2 py-1 rounded-lg text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                              Active
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ========================================================================= */}
            {/* SPEECH CADENCE & SPEED CONTROLS (Solves: "speed button is not giving result") */}
            {/* ========================================================================= */}
            <div className="pt-3 border-t border-white/5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-medium flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Speech Cadence (Voice Speed)</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-slate-400">Active Rate:</span>
                    <span className="font-mono text-emerald-400 font-bold text-sm bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                      {speechPace.toFixed(2)}x
                    </span>
                  </div>
                </div>

                {/* Instant 1-Click Speed Preset Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SPEED_PRESETS.map((p) => {
                    const isCurrent = Math.abs(speechPace - p.value) < 0.03;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => handlePaceChange(p.value, true)}
                        className={`p-2 rounded-xl text-left border transition-all ${
                          isCurrent
                            ? 'bg-emerald-500/20 border-emerald-500/60 text-white shadow-sm ring-1 ring-emerald-500/40'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <div className="font-mono font-bold text-xs text-emerald-300">{p.label}</div>
                        <div className="text-[10px] text-slate-400 truncate">{p.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Fine-Tuning Slider with live test */}
                <div className="pt-2 flex items-center gap-3">
                  <span className="text-[10px] font-mono text-slate-500">0.70x</span>
                  <input
                    type="range"
                    min="0.70"
                    max="1.50"
                    step="0.05"
                    value={speechPace}
                    onChange={(e) => handlePaceChange(parseFloat(e.target.value), false)}
                    onMouseUp={() => handlePaceChange(speechPace, true)}
                    onTouchEnd={() => handlePaceChange(speechPace, true)}
                    className="flex-1 accent-emerald-400 cursor-pointer"
                  />
                  <span className="text-[10px] font-mono text-slate-500">1.50x</span>
                  <button
                    type="button"
                    onClick={() => handlePaceChange(speechPace, true)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono hover:bg-emerald-500/25 transition-all flex items-center gap-1"
                    title="Test current speed"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Test Speed</span>
                  </button>
                </div>
              </div>

              {/* Interruption Sensitivity */}
              <div className="pt-2 border-t border-white/5 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <label className="font-medium">Barge-in / Interruption Sensitivity</label>
                  <span className="text-[10px] font-mono text-slate-400 capitalize">{interruptionSensitivity}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'low', label: 'Low', desc: 'Allows full responses' },
                    { id: 'balanced', label: 'Balanced', desc: 'Recommended standard' },
                    { id: 'high', label: 'High', desc: 'Instant cut-off on speech' },
                  ].map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        setInterruptionSensitivity(lvl.id);
                        setForm((f) => ({ ...f, interruption_sensitivity: lvl.id }));
                      }}
                      className={`p-2 rounded-xl text-left border transition-all ${
                        interruptionSensitivity === lvl.id
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                          : 'bg-white/5 text-slate-400 hover:text-white border-white/5'
                      }`}
                    >
                      <div className="font-mono text-xs">{lvl.label}</div>
                      <div className="text-[9px] text-slate-500 truncate">{lvl.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT COLUMN: GREETING & TAILORED BUSINESS PROFILE POLICY                 */}
        {/* ========================================================================= */}
        <div className="lg:col-span-5 space-y-6">
          {/* Greeting Studio */}
          <div className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                    Greeting &amp; First Response
                  </h3>
                  <p className="text-[11px] text-slate-400">Spoken immediately upon picking up the phone</p>
                </div>
              </div>
            </div>

            {/* Variable pills */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono text-slate-400 uppercase font-bold">Dynamic Variables:</div>
              <div className="flex flex-wrap gap-1.5">
                {['{business_name}', '{agent_name}', '{hours}', '{address}'].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => insertVariable(v)}
                    className="px-2 py-0.5 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 font-mono text-[10px] hover:bg-violet-500/25 transition-all"
                  >
                    + {v}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={4}
              value={form.greeting}
              onChange={set('greeting')}
              placeholder="e.g. Namaste! Welcome to our clinic. How can I help schedule your consultation today?"
              className="w-full p-3.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 leading-relaxed resize-y font-sans"
            />
          </div>

          {/* Business & Escalation Policy */}
          <div className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-4 text-xs">
            <div className="flex items-center gap-2.5 pb-2 border-b border-white/5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Building className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                  Business &amp; Escalation Policy
                </h3>
                <p className="text-[11px] text-slate-400">Operating hours and emergency warm-transfer routing</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">Business / Enterprise Name</label>
              <input
                type="text"
                value={form.name}
                onChange={set('name')}
                placeholder="e.g. Apollo Dental Clinic"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Industry Type</label>
                <input
                  type="text"
                  value={form.business_type}
                  onChange={set('business_type')}
                  placeholder="Dental Clinic / Salon / Real Estate"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Escalation Mobile (Warm Transfer)</label>
                <input
                  type="tel"
                  value={form.escalation_number}
                  onChange={set('escalation_number')}
                  placeholder="+91 98xxxxxxxx"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">Working Hours (Inbound Acceptance)</label>
              <input
                type="text"
                value={form.hours}
                onChange={set('hours')}
                placeholder="Mon–Sat: 9:00 AM – 8:00 PM (Closed Sundays)"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">Physical Location / Address</label>
              <input
                type="text"
                value={form.address}
                onChange={set('address')}
                placeholder="Sector 45, Green Park Enclave, Prayagraj, UP 211001"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1B. PHONE & FORWARDING (BYOC), RECORDING PRIVACY MODE, KYC & CANCEL       */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* BYOC Phone & Privacy Mode */}
        <div className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <PhoneCall className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                  Phone &amp; Forwarding (BYOC)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Inbound-Only Bridge DID &amp; Airtel / Jio / Vi / BSNL forwarding codes
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-white/5 border border-white/10 text-emerald-300">
              {tenant.phone_number || 'Bridge DID Pending'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">Public Business Number (Customer-Facing)</label>
              <input
                type="tel"
                value={form.public_business_number}
                onChange={set('public_business_number')}
                placeholder="+91 98xxxxxxxx (Never your Bridge DID)"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-slate-300 font-medium">Primary SIM Carrier</label>
              <select
                value={form.byoc_carrier}
                onChange={set('byoc_carrier')}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500 font-mono"
              >
                <option value="airtel" className="bg-[#0b0d18]">Airtel</option>
                <option value="jio" className="bg-[#0b0d18]">Reliance Jio</option>
                <option value="vi" className="bg-[#0b0d18]">Vi (Vodafone Idea)</option>
                <option value="bsnl" className="bg-[#0b0d18]">BSNL</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1.5 font-mono text-[11px]">
            <div className="text-emerald-300 font-bold">
              AI Forwarding Bridge Number: {tenant.phone_number || '<PROVISIONED_ON_KYC_APPROVAL>'}
            </div>
            <div className="text-slate-300">
              Dial from business SIM: No Answer <span className="text-white">*61*{String(tenant.phone_number || '<BRIDGE_DID>').replace(/\s+/g, '')}#</span> · Busy <span className="text-white">*67*...#</span> · Offline <span className="text-white">*62*...#</span> · Disable All <span className="text-rose-300">##002#</span>
            </div>
            <div className="text-amber-300 flex items-center gap-1.5 font-sans">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Anti-Loop Warning: NEVER dial *21* when Escalation Mobile matches your business SIM.</span>
            </div>
            {byocInfo?.steps && (
              <div className="pt-1 text-slate-400 font-sans">
                {byocInfo.steps.map((s, i) => <div key={i}>• {s}</div>)}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={configureByoc} disabled={busy} className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold">
              Generate BYOC Instructions
            </button>
            <button type="button" onClick={requestBridgeDid} disabled={busy} className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold">
              Provision AI Bridge DID
            </button>
          </div>

          {/* Recording Privacy Mode & Overage Controls */}
          <div className="pt-3 border-t border-white/5 space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Number(form.call_recording) === 0}
                onChange={(e) => setForm((f) => ({ ...f, call_recording: e.target.checked ? 0 : 1 }))}
                className="mt-0.5"
              />
              <span>
                <strong className="text-white">Privacy Mode (Transcript-Only / No Audio Stored)</strong> — Sets VoiceLink <code>call_recording: 0</code>. Call metadata (CDR) still locks 2 years per DoT/TRAI rules.
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.overage_enabled)}
                onChange={(e) => setForm((f) => ({ ...f, overage_enabled: e.target.checked }))}
                className="mt-0.5"
              />
              <span>
                <strong className="text-white">Enable ₹8/min Metered Overage Protection</strong> — Keep answering calls cleanly past included plan minutes (₹8/min). Uncheck to deflect at quota limit.
              </span>
            </label>
          </div>

          {/* Churn / Cancellation */}
          <div className="pt-3 border-t border-white/5 flex items-center justify-between">
            <div className="text-slate-400">
              Status: <span className="font-mono text-white uppercase">{tenant.subscription_status || 'active'}</span>
            </div>
            {tenant.subscription_status !== 'cancelled' && (
              <button
                type="button"
                onClick={cancelSubscription}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/30 text-rose-300 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Cancel Subscription &amp; Release DID</span>
              </button>
            )}
          </div>
        </div>

        {/* Gate 2 KYC Self-Serve Card */}
        <form onSubmit={submitKyc} className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-3.5 text-xs">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                  Gate 2 · Business KYC Verification
                </h3>
                <p className="text-[11px] text-slate-400">Required once to unlock live PSTN &amp; Bridge DID routing</p>
              </div>
            </div>
            <span className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase font-bold ${
              tenant.kyc_status === 'approved'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : tenant.kyc_status === 'submitted'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : tenant.kyc_status === 'rejected'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
            }`}>
              {tenant.kyc_status || 'pending'}
            </span>
          </div>

          {tenant.kyc_reject_reason && (
            <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/30 text-rose-200">
              Rejected: {tenant.kyc_reject_reason}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-slate-300">Business / Promoter PAN</label>
              <input value={kycForm.pan} onChange={(e) => setKycForm((k) => ({ ...k, pan: e.target.value }))} placeholder="AABCP1234F" className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono" />
            </div>
            <div className="space-y-1">
              <label className="text-slate-300">Aadhaar / DigiLocker Ref</label>
              <input value={kycForm.aadhaar_ref} onChange={(e) => setKycForm((k) => ({ ...k, aadhaar_ref: e.target.value }))} placeholder="digilocker:ref" className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono" />
            </div>
            <div className="space-y-1">
              <label className="text-slate-300">Business Proof Type</label>
              <select value={kycForm.business_proof_type} onChange={(e) => setKycForm((k) => ({ ...k, business_proof_type: e.target.value }))} className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white">
                <option value="udyam" className="bg-[#0b0d18]">Udyam MSME</option>
                <option value="gst" className="bg-[#0b0d18]">GST Cert</option>
                <option value="inc" className="bg-[#0b0d18]">Incorporation</option>
                <option value="shop_act" className="bg-[#0b0d18]">Shop &amp; Establishment</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-300">Business Proof Number</label>
              <input value={kycForm.business_proof_id} onChange={(e) => setKycForm((k) => ({ ...k, business_proof_id: e.target.value }))} placeholder="UDYAM-XX-00-0000000" className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white font-mono" />
            </div>
            <div className="space-y-1">
              <label className="text-slate-300">Live Website URL</label>
              <input value={kycForm.website_url} onChange={(e) => setKycForm((k) => ({ ...k, website_url: e.target.value }))} placeholder="https://clinic.in" className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white" />
            </div>
            <div className="space-y-1">
              <label className="text-slate-300">Privacy Policy URL</label>
              <input value={kycForm.privacy_policy_url} onChange={(e) => setKycForm((k) => ({ ...k, privacy_policy_url: e.target.value }))} placeholder="https://clinic.in/privacy" className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-slate-300">Google Business Profile Link</label>
            <input value={kycForm.gbp_url} onChange={(e) => setKycForm((k) => ({ ...k, gbp_url: e.target.value }))} placeholder="https://maps.google.com/?cid=..." className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white" />
          </div>
          <div className="space-y-1.5 pt-1 text-slate-300">
            <label className="flex items-center gap-2"><input type="checkbox" checked={kycForm.aadhaar_otp_verified} onChange={(e) => setKycForm((k) => ({ ...k, aadhaar_otp_verified: e.target.checked }))} /> Aadhaar / DigiLocker OTP verified</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={kycForm.is_bfsi} onChange={(e) => setKycForm((k) => ({ ...k, is_bfsi: e.target.checked }))} /> BFSI / Financial Services entity (160-series DID lock)</label>
            <label className="flex items-start gap-2"><input type="checkbox" checked={kycForm.accepted_aup} onChange={(e) => setKycForm((k) => ({ ...k, accepted_aup: e.target.checked }))} className="mt-0.5" /> Accept Inbound-Only AUP, DPDP Call Consent &amp; No Clinical/Legal Advice Indemnity</label>
          </div>
          <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold">
            {busy ? 'Submitting…' : 'Submit KYC for Admin Approval'}
          </button>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* 2. MULTILINGUAL CODE-SWITCHING ENGINE (AS PER CUSTOMER & AS PER MODEL)     */}
      {/* ========================================================================= */}
      <div className="p-6 rounded-3xl bg-black/40 border border-white/10 space-y-6">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Globe2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white font-mono uppercase tracking-wider">
                  Multilingual Code-Switching Engine
                </h3>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  DUAL-PIPELINE ORCHESTRATOR
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Configured <span className="text-emerald-400 font-semibold font-mono">As per Customer</span> (real-time dialect detection) &amp; <span className="text-cyan-400 font-semibold font-mono">As per Model</span> (neural acoustic routing).
              </p>
            </div>
          </div>

          {/* 3-Tab Navigator */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white/5 border border-white/10 text-xs font-mono">
            <button
              type="button"
              onClick={() => setMultilingualTab('customer')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all ${
                multilingualTab === 'customer'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>1. As Per Customer</span>
            </button>

            <button
              type="button"
              onClick={() => setMultilingualTab('model')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all ${
                multilingualTab === 'model'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>2. As Per Model</span>
            </button>

            <button
              type="button"
              onClick={() => setMultilingualTab('simulator')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all ${
                multilingualTab === 'simulator'
                  ? 'bg-violet-500/20 text-violet-300 border border-violet-500/40 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-violet-400" />
              <span>3. Live Simulator</span>
            </button>
          </div>
        </div>

        {/* TAB 1: AS PER CUSTOMER */}
        {multilingualTab === 'customer' && (
          <div className="space-y-5 fade">
            <div>
              <div className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                <span>Customer Adaptation Strategy</span>
                <span className="text-slate-500 text-[10px]">How the agent responds to caller dialect shifts</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {ADAPTATION_STRATEGIES.map((strat) => {
                  const isSelected = multilingualMode === strat.id;
                  return (
                    <div
                      key={strat.id}
                      onClick={() => setMultilingualMode(strat.id)}
                      className={`p-4 rounded-2xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500/50 shadow-md ring-1 ring-emerald-500/30'
                          : 'bg-white/[0.02] border-white/5 hover:border-white/15'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white text-xs">{strat.name}</span>
                          <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-white/5 text-slate-400'
                          }`}>
                            {strat.badge}
                          </span>
                        </div>
                        <div className="text-[11px] text-emerald-400 font-mono mt-1">{strat.subtitle}</div>
                        <div className="text-xs text-slate-400 mt-2 leading-relaxed">{strat.desc}</div>
                      </div>

                      <div className="mt-4 pt-2 border-t border-white/5 flex items-center gap-1.5 text-[10px] font-mono">
                        {isSelected ? (
                          <span className="text-emerald-300 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Active Strategy</span>
                          </span>
                        ) : (
                          <span className="text-slate-500">Click to Select</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Language & Sensitivity Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/5 text-xs">
              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Primary Business Spoken Language</label>
                <select
                  value={form.primary_language}
                  onChange={set('primary_language')}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500 font-mono text-xs cursor-pointer"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l} className="bg-[#0b0d18] text-white">{l}</option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500">Default greeting and standard responses</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Secondary Code-Switch Language</label>
                <select
                  value={form.secondary_language}
                  onChange={set('secondary_language')}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500 font-mono text-xs cursor-pointer"
                >
                  <option value="None" className="bg-[#0b0d18] text-white">None (Monolingual)</option>
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l} className="bg-[#0b0d18] text-white">{l}</option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500">Auto-detected during mid-sentence code-switches</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-medium">Code-Switch Detection Sensitivity</label>
                <select
                  value={codeSwitchSensitivity}
                  onChange={(e) => setCodeSwitchSensitivity(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500 font-mono text-xs cursor-pointer"
                >
                  <option value="aggressive" className="bg-[#0b0d18] text-white">Aggressive (1-Word Trigger)</option>
                  <option value="balanced" className="bg-[#0b0d18] text-white">Balanced (Sentence-Level - Rec.)</option>
                  <option value="strict" className="bg-[#0b0d18] text-white">Strict (Multi-Turn Anchor)</option>
                </select>
                <p className="text-[10px] text-slate-500">Hysteresis buffer before switching acoustic models</p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AS PER MODEL */}
        {multilingualTab === 'model' && (
          <div className="space-y-5 fade">
            <div className="flex items-center justify-between">
              <div className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider">
                Neural Acoustic &amp; Model Routing Matrix
              </div>
              <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                Automatic Dual-Pipeline Dispatch
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Hindi & Hinglish Model */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🇮🇳</span>
                    <div>
                      <div className="font-bold text-white text-xs">Hindi &amp; Hinglish Stream</div>
                      <div className="text-[10px] text-slate-400 font-mono">Devanagari &amp; Romanized</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] font-mono text-slate-400">Assigned Neural Model:</label>
                  <select
                    value={hindiModel}
                    onChange={(e) => setHindiModel(e.target.value)}
                    className="w-full bg-black/60 border border-emerald-500/30 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono cursor-pointer"
                  >
                    {HINDI_MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#0b0d18] text-white">
                        {m.name} ({m.tag})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-[11px] text-slate-400 leading-relaxed bg-black/30 p-2.5 rounded-xl border border-white/5">
                  {HINDI_MODELS.find((m) => m.id === hindiModel)?.desc}
                </div>
              </div>

              {/* English Stream */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🌐</span>
                    <div>
                      <div className="font-bold text-white text-xs">English &amp; Global Stream</div>
                      <div className="text-[10px] text-slate-400 font-mono">Indian &amp; International</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] font-mono text-slate-400">Assigned Neural Model:</label>
                  <select
                    value={englishModel}
                    onChange={(e) => setEnglishModel(e.target.value)}
                    className="w-full bg-black/60 border border-cyan-500/30 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500 font-mono cursor-pointer"
                  >
                    {ENGLISH_MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#0b0d18] text-white">
                        {m.name} ({m.tag})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-[11px] text-slate-400 leading-relaxed bg-black/30 p-2.5 rounded-xl border border-white/5">
                  {ENGLISH_MODELS.find((m) => m.id === englishModel)?.desc}
                </div>
              </div>

              {/* Regional Indic Stream */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🏛️</span>
                    <div>
                      <div className="font-bold text-white text-xs">Indic Regional Stream</div>
                      <div className="text-[10px] text-slate-400 font-mono">Tamil, Telugu, Kannada, Gujarati...</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] font-mono text-slate-400">Assigned Neural Model:</label>
                  <select
                    value={regionalModel}
                    onChange={(e) => setRegionalModel(e.target.value)}
                    className="w-full bg-black/60 border border-violet-500/30 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-violet-500 font-mono cursor-pointer"
                  >
                    {REGIONAL_INDIC_MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#0b0d18] text-white">
                        {m.name} ({m.tag})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="text-[11px] text-slate-400 leading-relaxed bg-black/30 p-2.5 rounded-xl border border-white/5">
                  {REGIONAL_INDIC_MODELS.find((m) => m.id === regionalModel)?.desc}
                </div>
              </div>
            </div>

            {/* Underlying LLM Multilingual Reasoning Pill */}
            <div className="p-3.5 rounded-2xl bg-cyan-950/20 border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <Cpu className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                <div>
                  <span className="font-bold text-white font-mono">Underlying LLM Reasoner: </span>
                  <span className="text-cyan-300">Groq Llama-3.3 70B Versatile</span>
                  <span className="text-slate-400 ml-2">(Multilingual cross-lingual RAG grounding &amp; 14-language intent classification)</span>
                </div>
              </div>
              <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 whitespace-nowrap">
                ⚡ ~280 tokens/sec
              </span>
            </div>
          </div>
        )}

        {/* TAB 3: LIVE SIMULATOR */}
        {multilingualTab === 'simulator' && (
          <div className="space-y-4 fade">
            <div className="flex items-center justify-between">
              <div className="text-xs font-mono font-bold text-slate-300 uppercase tracking-wider">
                Live Interactive Customer ➔ Model Simulator
              </div>
              <span className="text-[10px] font-mono text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">
                Click sample or enter custom inquiry
              </span>
            </div>

            {/* Quick Customer Sample Chips */}
            <div className="flex flex-wrap gap-2">
              {SAMPLE_CUSTOMER_PROMPTS.map((samp) => (
                <button
                  key={samp.lang}
                  type="button"
                  onClick={() => setSimInput(samp.text)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono border transition-all flex items-center gap-1.5 ${
                    simInput === samp.text
                      ? 'bg-violet-500/20 border-violet-500/50 text-violet-300 font-bold shadow-sm'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span>{samp.flag}</span>
                  <span>{samp.label}</span>
                </button>
              ))}
            </div>

            {/* Input Composer */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Type or paste any customer question in Hindi, Hinglish, English, or Gujarati..."
                className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 font-sans"
              />
              <button
                type="button"
                onClick={() => setSimInput('')}
                className="px-3 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white text-xs font-mono"
                title="Clear input"
              >
                Clear
              </button>
            </div>

            {/* Real-time Diagnostics Output */}
            {simResult && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0c0e1a] to-[#080910] border border-violet-500/30 space-y-4 shadow-xl">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Customer Language</div>
                    <div className="mt-1 font-bold text-white flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>{simResult.detectedLanguage}</span>
                    </div>
                    <div className="text-[9px] font-mono text-emerald-400 mt-0.5">{simResult.confidence}% confidence</div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Script &amp; Input</div>
                    <div className="mt-1 font-bold text-white truncate">{simResult.scriptType}</div>
                    <div className="text-[9px] font-mono text-slate-500 mt-0.5">Regex + Roman Lexicon</div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Strategy Applied</div>
                    <div className="mt-1 font-bold text-cyan-300 truncate">{simResult.appliedStrategy}</div>
                    <div className="text-[9px] font-mono text-slate-500 mt-0.5">As per Customer Mode</div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">Routed Neural Engine</div>
                    <div className="mt-1 font-bold text-violet-300 truncate">{simResult.routedModelName}</div>
                    <div className="text-[9px] font-mono text-violet-400 mt-0.5">As per Model Matrix</div>
                  </div>
                </div>

                {/* Simulated Agent Spoken Reply Box */}
                <div className="p-4 rounded-xl bg-black/60 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-mono text-emerald-400 font-bold">
                      <Bot className="w-4 h-4" />
                      <span>Simulated Agent Response:</span>
                    </div>
                    <button
                      type="button"
                      onClick={playSimReply}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 transition-all ${
                        simPlaying
                          ? 'bg-emerald-500 text-black border-emerald-400 shadow-[0_0_12px_rgba(0,255,148,0.4)] animate-pulse'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                      }`}
                    >
                      {simPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{simPlaying ? 'Pause Audio' : 'Audition Spoken Reply'}</span>
                    </button>
                  </div>
                  <div className="text-xs text-slate-200 leading-relaxed font-sans bg-white/[0.02] p-3 rounded-lg border border-white/5">
                    {simResult.agentReply}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
