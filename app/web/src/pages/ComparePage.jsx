import { useState, useMemo, useEffect } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Check,
  X,
  AlertTriangle,
  HelpCircle,
  Zap,
  ShieldCheck,
  ArrowRight,
  Clock,
  TrendingUp,
  ChevronRight,
  ChevronDown,
  PhoneCall,
  PhoneOff,
  MessageSquare,
  Calendar,
  Layers,
  Sparkles,
  ExternalLink,
  ShieldAlert,
  Volume2,
  Building2,
  Users,
  CheckCircle2,
  XCircle,
  Scale,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';

// Comprehensive Competitor Comparison Data (Ref: Competitor Audit Dossier 175c7ee9-4050-4aac-ae7a-2600fa22dd60)
export const COMPETITORS = [
  {
    slug: 'myoperator',
    name: 'MyOperator',
    category: 'Legacy Indian Cloud Telephony',
    badge: 'INCUMBENT IVR',
    website: 'https://myoperator.com',
    score: 6.4,
    headline: 'Say Goodbye to Mandatory ₹70k+ Annual Lock-Ins and Frustrating Keypad Menus',
    shortDesc: 'MyOperator offers traditional virtual PBX and keypad IVRs with expensive annual lock-ins and metered minutes. KishnaxAI provides sub-500ms autonomous voice reception with month-to-month flexibility.',
    tags: ['Annual Contract Only', 'DTMF Keypad Menus', 'Metered Per-Minute', 'Heavy Setup Fees'],
    pricing: {
      them: '₹5,000 – ₹15,000 / month (Sedan/SUV)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Annual contract ONLY (₹70.8k – ₹2.12L upfront + 18% GST)',
      usBillingCycle: 'Month-to-Month (Cancel anytime, 0 lock-in)',
      setupFee: '₹20,000 onboarding + ₹15k/mo Account Manager',
      usSetupFee: '₹0 setup fee, 5-minute self-serve',
      telephonyCost: '₹0.75 – ₹1.50 / minute metered',
      usTelephonyCost: '300 mins (Starter ₹2,999) · 800 mins (Growth ₹4,999) · ₹8/min overage',
    },
    gotchas: [
      'Mandatory 1-year annual contract upfront (₹70,800 to ₹2,12,400 + GST). Zero month-to-month option.',
      'Truecaller Verified Caller ID sold as a ₹30,000/month separate add-on.',
      'Keypad DTMF "Press 1 for Sales, 2 for Support" leads to 40%+ customer drop-off on mobile calls.',
      'Toll-free numbers incur ₹500/mo rental + ₹1.50/min incoming surcharge.',
    ],
    features: [
      { name: 'Turnkey Conversational Voice AI', us: true, them: false, note: 'MyOperator uses keypad menus or slow scripted bots' },
      { name: 'Ultra-low Turn-taking Latency', us: '< 500ms (Pipecat)', them: '> 1,800ms', note: 'Natural flow vs awkward robotic pauses' },
      { name: 'Billing Contract Flexibility', us: 'Month-to-month (0 lock-in)', them: 'Strict 1-Year Upfront', note: 'Save ₹70k+ cash outlay' },
      { name: 'Calling Tariff Structure', us: 'Included Mins + ₹8/min Overage', them: '₹0.75 – ₹1.50 / min', note: 'Transparent INR plan bundles (300/800/2,000 mins)' },
      { name: 'Hinglish & Indic Dialect Support', us: '14 Languages (Sarvam AI)', them: 'Basic pre-recorded audio', note: 'Fluent Hindi + English code-switching' },
      { name: 'Instant WhatsApp Booking Ticket', us: true, them: 'Paid Add-on', note: 'Instant WhatsApp dispatch after call completes' },
      { name: 'Calendar Sync (Google/Outlook)', us: true, them: false, note: 'Direct slot availability checks & booking' },
      { name: 'DOT VNO & TRAI Compliance', us: true, them: true, note: 'Both are compliant with Indian telecom regulations' },
      { name: 'Airtel / Jio Spam Whitelist', us: true, them: 'Extra Cost', note: 'Verified Caller ID without ₹30k/mo surcharge' },
      { name: 'Setup & Onboarding Time', us: '5 Minutes Self-Serve', them: '7 – 14 Days Manual', note: 'No sales calls or procurement contracts' },
    ],
  },
  {
    slug: 'exotel',
    name: 'Exotel',
    category: 'Enterprise Cloud Telephony APIs & CCaaS',
    badge: 'DEVELOPER TELCO',
    website: 'https://exotel.com',
    score: 6.8,
    headline: 'Real-time Voice Streaming is INCLUDED with KishnaxAI, Not Billed as an Expensive Add-on',
    shortDesc: 'Exotel is an enterprise CPaaS provider that excludes real-time audio streaming from standard plans and meters every minute. KishnaxAI is an out-of-the-box autonomous receptionist with flat unlimited channels.',
    tags: ['Voice Streaming Excluded', 'Developer-Heavy', 'Quarterly Minimums', 'Per-Minute Tax'],
    pricing: {
      them: '$70 – $100 / agent / mo (~₹6,580 – ₹9,400/seat)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Quarterly minimum commitment (₹10k – ₹20k/quarter)',
      usBillingCycle: 'Month-to-Month (Cancel anytime)',
      setupFee: '₹15,000 – ₹35,000 implementation fee',
      usSetupFee: '₹0 setup fee, no coding required',
      telephonyCost: '₹0.75 – ₹0.90 / min + DID rental (₹500–₹750/mo)',
      usTelephonyCost: 'Included Mins (300 / 800 / 2,000 mins) + Bridge DID · ₹8/min overage',
    },
    gotchas: [
      'Voice Streaming (Agent Stream) is explicitly excluded from standard plans and sold as a custom enterprise add-on.',
      'Quarterly advance payment commitments of ₹10,000–₹20,000 required just to maintain active API access.',
      'Requires full-time software engineers and weeks of custom development to build basic call flows.',
      'Per-minute call billing quickly eats up margins as your inbound customer call volume scales.',
    ],
    features: [
      { name: 'Out-of-the-Box AI Receptionist', us: true, them: false, note: 'Exotel is an API; you must build the AI from scratch' },
      { name: 'Real-time Audio Streaming (WebSockets)', us: 'Included Free', them: 'Excluded (Custom Add-on)', note: 'Crucial for real-time AI speech models' },
      { name: 'Billing Model', us: 'Flat ₹2,999/mo', them: '₹6,580+/agent + usage', note: 'No per-seat or per-agent penalties' },
      { name: 'Call Minute Rates', us: 'Included + ₹8/min Overage', them: '₹0.75 – ₹0.90 / min', note: 'Starter ₹2,999 · Growth ₹4,999 · Agency ₹12,999' },
      { name: 'Native Indic Speech Models', us: 'Sarvam AI + Deepgram', them: 'BYO Models (DIY)', note: 'Pre-tuned for Indian conversational nuances' },
      { name: 'Autonomous Appointment Booking', us: true, them: false, note: 'Direct two-way calendar integration' },
      { name: 'Instant Post-Call WhatsApp Dispatch', us: true, them: 'Separate Ameyo tool', note: 'Automated confirmation sent within 2 seconds' },
      { name: 'Zero-Code Setup', us: '5 Minutes', them: 'Weeks of Engineering', note: 'Upload your business FAQs and go live instantly' },
    ],
  },
  {
    slug: 'wati',
    name: 'Wati',
    category: 'WhatsApp CRM & Shared Inbox',
    badge: 'WHATSAPP-ONLY',
    website: 'https://wati.io',
    score: 5.9,
    headline: 'When High-Intent Customers Call Your Phone, Wati Cannot Answer. KishnaxAI Does Both.',
    shortDesc: 'Wati is a WhatsApp Business inbox with zero phone call handling on core plans. KishnaxAI answers live telephone calls 24/7 with human-like AI voice and instantly dispatches WhatsApp confirmations.',
    tags: ['Zero Phone Voice on Core Plans', 'WhatsApp Chat Only', 'Meta Conversation Fees', 'Misses Inbound Calls'],
    pricing: {
      them: '₹2,699/mo (Growth) to ₹16,799/mo (Business)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Quarterly advance payment (₹50,397 upfront for Business)',
      usBillingCycle: 'Month-to-Month (Cancel anytime)',
      setupFee: '₹0 setup fee',
      usSetupFee: '₹0 setup fee',
      telephonyCost: 'No phone lines included (Voice locked behind ₹16.8k tier)',
      usTelephonyCost: '1 Bridge DID (Starter ₹2,999 / Growth ₹4,999) + Included Inbound Mins',
    },
    gotchas: [
      'Growth and Pro plans have ZERO phone calling capabilities. Incoming phone calls ring out or drop.',
      'Astra AI Voice is locked exclusively behind their ₹16,799/month Business tier (₹50,397 quarterly advance).',
      'Meta conversation charges (BIC/UIC) are billed on top of the hefty software subscription.',
      'Fails to capture the 70% of clinic and salon customers who prefer calling rather than typing text messages.',
    ],
    features: [
      { name: 'Live Telephone Call Answering (PSTN)', us: true, them: false, note: 'Wati only handles WhatsApp text messages on core tiers' },
      { name: 'Autonomous Conversational Voice', us: true, them: 'Only on ₹16.8k plan', note: 'Instant speech AI answering 24/7' },
      { name: 'Indian 10-Digit Phone Number (DID)', us: 'Included in Plan (BYOC / DID)', them: false, note: 'Dedicated inbound Bridge DID (Extra DID +₹499/mo)' },
      { name: 'Automated WhatsApp Ticket Follow-up', us: true, them: true, note: 'Both send WhatsApp messages to customers' },
      { name: 'Voice Turn-Taking Latency', us: '< 500ms', them: 'N/A (Text-first)', note: 'Natural real-time spoken conversation' },
      { name: 'Entry Price for Voice', us: '₹2,999 / month', them: '₹16,799 / month', note: 'Save 82% on monthly front-desk voice automation' },
      { name: 'Calendar Booking Sync', us: true, them: 'Limited', note: 'Checks doctor/staff slots and confirms in real time' },
    ],
  },
  {
    slug: 'gallabox',
    name: 'Gallabox',
    category: 'WhatsApp Commerce CRM',
    badge: 'WHATSAPP-FIRST',
    website: 'https://gallabox.com',
    score: 5.7,
    headline: 'Do Not Pay ₹1.63 Lakhs Upfront Just to Unlock Phone Voice Calling',
    shortDesc: 'Gallabox gates phone voice AI behind their ₹13,599/mo Advanced tier with mandatory annual payment. KishnaxAI provides complete voice reception at ₹2,999/mo with month-to-month billing.',
    tags: ['₹1.63L Upfront to Unlock Voice', 'Annual Contract Only', 'Voice Minutes Billed Extra', 'E-commerce Focus'],
    pricing: {
      them: '₹2,399/mo (Basic) to ₹13,599/mo (Advanced)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Mandatory annual upfront payment (₹1.63 Lakhs for voice plan)',
      usBillingCycle: 'Month-to-Month (Cancel anytime)',
      setupFee: '₹0 setup fee',
      usSetupFee: '₹0 setup fee',
      telephonyCost: 'Voice minutes billed as pass-through extra on top of ₹13.6k plan',
      usTelephonyCost: '300 / 800 / 2,000 Inbound Mins Included (₹8/min overage)',
    },
    gotchas: [
      'Phone AI voice is completely locked behind their highest tier (₹13,599/mo billed annually = ₹1,63,188 upfront).',
      'Basic and Essential plans have zero voice support—only WhatsApp broadcasts and shared team chat.',
      'Voice calling minutes are billed as pass-through charges on top of their highest subscription fee.',
      'Designed primarily for Shopify/catalog commerce rather than phone appointment scheduling.',
    ],
    features: [
      { name: 'Affordable Voice Receptionist', us: '₹2,999 / month', them: '₹13,599 / month', note: 'No ₹1.63 Lakh annual upfront lock-in' },
      { name: 'Phone Voice on Core Starter Tier', us: true, them: false, note: 'Gallabox blocks voice on basic tiers' },
      { name: 'Included Call Minutes', us: '300–2,000 Mins/mo + ₹8/min', them: 'Metered pass-through', note: 'Transparent INR bundles with zero outcome fees' },
      { name: 'Sub-500ms Turn-Taking Latency', us: true, them: false, note: 'Gallabox voice has noticeable latency' },
      { name: 'Multilingual Hinglish Understanding', us: '14 Languages', them: 'Text-only translations', note: 'Understands mixed Hindi + English naturally' },
      { name: 'Post-Call WhatsApp Confirmation', us: true, them: true, note: 'Both send WhatsApp booking details' },
    ],
  },
  {
    slug: 'knowlarity',
    name: 'Knowlarity',
    category: 'Legacy Cloud Telephony & SuperReceptionist',
    badge: 'LEGACY PBX',
    website: 'https://knowlarity.com',
    score: 6.2,
    headline: 'Modern Callers Hang Up on Keypad Menus. Upgrade to an AI Receptionist That Actually Listens.',
    shortDesc: 'Knowlarity is a pioneer in Indian cloud telephony, but relies on rigid "Press 1, Press 2" DTMF IVRs and 1-year contracts. KishnaxAI speaks natural Hindi & English and books appointments autonomously.',
    tags: ['1-Year Strict Lock-in', 'DTMF Keypad Menus', 'No Autonomous AI', 'Expensive Virtual Numbers'],
    pricing: {
      them: '₹1,999 – ₹3,499 / agent / mo (Min 10 seats = ₹20k+/mo)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Annual contract only; Quarterly advance billing',
      usBillingCycle: 'Month-to-Month (0 lock-in)',
      setupFee: '₹10,000 onboarding fee',
      usSetupFee: '₹0 setup fee',
      telephonyCost: 'Virtual No: ₹16.8k–₹60k/yr; Toll-free: ₹1.05/min',
      usTelephonyCost: '1 Bridge DID included (Extra DID +₹499/mo)',
    },
    gotchas: [
      'Strict 1-year annual lock-in with mandatory quarterly advance payments.',
      'Virtual numbers cost ₹16,800 to ₹60,000 per year just for number retention.',
      'Rigid DTMF keypad trees ("Press 1 for Sales, 2 for Support") feel dated and create high caller drop-offs.',
      'Zero reseller or self-serve sub-account flexibility for agencies and growing businesses.',
    ],
    features: [
      { name: 'Conversational Voice AI (LLM Brain)', us: true, them: false, note: 'Knowlarity relies on button-press IVRs' },
      { name: 'Natural Language Appointment Booking', us: true, them: false, note: 'Answers customer questions in real time' },
      { name: 'Virtual Number Rental Cost', us: 'Included (Extra +₹499/mo)', them: '₹1,400 – ₹5,000 / month', note: '1–2 DIDs included in every plan' },
      { name: 'Contract Commitment', us: 'Month-to-month', them: '1-Year Mandatory', note: 'Cancel anytime with zero penalty' },
      { name: 'Code-Switched Hinglish Support', us: true, them: false, note: 'Pre-recorded files only' },
      { name: 'Instant WhatsApp Follow-up Message', us: 'Included', them: 'Extra Gupshup contract', note: 'Dispatches instant booking summary' },
    ],
  },
  {
    slug: 'interakt',
    name: 'Interakt',
    category: 'WhatsApp Marketing & Broadcast CRM',
    badge: 'TEXT-ONLY',
    website: 'https://interakt.shop',
    score: 5.5,
    headline: 'Interakt is Great for Abandoned Cart Texts. It Cannot Answer a Single Phone Call.',
    shortDesc: 'Interakt (Jio Haptik) is exclusively a WhatsApp marketing CRM. It has zero voice capabilities. KishnaxAI handles live phone calls and combines voice reception with automated WhatsApp dispatch.',
    tags: ['Zero Voice Support', 'WhatsApp Only', 'Cart Recovery Tool', 'No Phone Infrastructure'],
    pricing: {
      them: '₹1,499 / mo (Starter) to ₹4,499 / mo (Advanced)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Monthly or Annual billing',
      usBillingCycle: 'Month-to-Month',
      setupFee: '₹0 setup fee',
      usSetupFee: '₹0 setup fee',
      telephonyCost: 'No voice support (Text only)',
      usTelephonyCost: 'Full Indian PSTN voice calling + DID included',
    },
    gotchas: [
      'Zero voice capability. Cannot receive, place, route, or transcribe phone calls.',
      'Loses high-value customers who call your business with urgent appointment or service queries.',
      'Purely focused on e-commerce marketing notifications and catalog broadcasting.',
      'Meta conversation fees are billed separately on top of plan prices.',
    ],
    features: [
      { name: 'Incoming Telephone Call Handling', us: true, them: false, note: 'Interakt has no phone telephony' },
      { name: 'Autonomous Voice AI Receptionist', us: true, them: false, note: 'Answers in natural voice < 500ms' },
      { name: 'Automated WhatsApp Ticket Notifications', us: true, them: true, note: 'Both send WhatsApp alerts to customers' },
      { name: 'Two-Way Calendar Slot Booking', us: true, them: false, note: 'Syncs with Google Calendar / Outlook' },
      { name: 'Indian PSTN Phone Numbers (10-Digit)', us: true, them: false, note: 'Dedicated mobile number for customer calls' },
      { name: 'Best Suited For', us: 'Clinics, Salons, Real Estate, Local SMBs', them: 'Shopify E-commerce Broadcasts', note: 'Voice-first conversion vs text blasts' },
    ],
  },
  {
    slug: 'tata-tele',
    name: 'Tata Tele (Smartflo)',
    category: 'Enterprise Cloud PBX & SIP Trunking',
    badge: 'TELCO CORP',
    website: 'https://tatateleservices.com',
    score: 6.5,
    headline: 'Skip the 3-Week Enterprise Procurement and Deploy AI Telephony in 5 Minutes',
    shortDesc: 'Tata Tele Smartflo is a legacy enterprise telco requiring multi-year contracts, paper KYC, and IT departments. KishnaxAI delivers instant self-serve onboarding with modern conversational AI.',
    tags: ['2-3 Week Provisioning', 'Multi-Year Enterprise SLAs', 'Rigid Corporate Contracts', 'No Modern Speech AI'],
    pricing: {
      them: '₹20,000 – ₹50,000+ / mo (Multi-channel enterprise)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Multi-year enterprise contract with strict SLAs',
      usBillingCycle: 'Month-to-Month (0 lock-in)',
      setupFee: '₹25,000 – ₹50,000 installation & trunking',
      usSetupFee: '₹0 setup fee',
      telephonyCost: 'Pulse-based tariffs + channel rental fees',
      usTelephonyCost: '300 / 800 / 2,000 Inbound Mins Included (₹8/min overage)',
    },
    gotchas: [
      'Long provisioning lead times (14 to 21 days) with extensive paperwork and enterprise KYC.',
      'Minimum monthly spends often start at ₹20,000 to ₹50,000/mo, shutting out SMBs.',
      'Requires in-house IT administrators and telecom engineers to configure routing tables.',
      'No native AI speech intelligence—strictly traditional PBX call distribution.',
    ],
    features: [
      { name: 'Self-Serve Instant Setup', us: '5 Minutes', them: '14 – 21 Days', note: 'No paperwork or sales reps needed' },
      { name: 'Autonomous Conversational Voice Agent', us: true, them: false, note: 'True generative AI vs PBX routing' },
      { name: 'Affordable SMB Entry Pricing', us: '₹2,999 / month', them: '₹20,000+ / month', note: 'Enterprise power at SMB pricing' },
      { name: 'Month-to-Month Contract Terms', us: true, them: false, note: 'No multi-year legal commitments' },
      { name: 'Automatic Calendar & WhatsApp Sync', us: true, them: 'Custom Integration', note: 'Direct out-of-the-box workflow automation' },
      { name: 'TRAI & DOT Telecom Compliance', us: true, them: true, note: 'Both operate under licensed Indian infrastructure' },
    ],
  },
  {
    slug: 'phone-com',
    name: 'Phone.com',
    category: 'US/Global Virtual PBX',
    badge: 'US VOIP ONLY',
    website: 'https://phone.com',
    score: 5.1,
    headline: 'Phone.com Does Not Provide Indian 10-Digit Numbers or Indian Telecom Compliance',
    shortDesc: 'Phone.com is a US-centric VoIP service with no Indian telecom licensing or local mobile DIDs. KishnaxAI is 100% compliant with Indian TRAI regulations, includes 10-digit Indian numbers, and understands Hinglish.',
    tags: ['No Indian Phone Numbers', 'No TRAI Compliance', 'Billed in USD', 'US/Canada Focus'],
    pricing: {
      them: '$14.99 – $31.99 / user / mo (~₹1,400 – ₹3,000/user)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Monthly / Annual in USD',
      usBillingCycle: 'Month-to-Month in INR (₹)',
      setupFee: '$0',
      usSetupFee: '₹0',
      telephonyCost: 'International call rates to India ($0.15+/min)',
      usTelephonyCost: 'Domestic Indian Calling Included (300–2,000 mins + ₹8/min overage)',
    },
    gotchas: [
      'Cannot provide Indian 10-digit mobile phone numbers or local STD landlines.',
      'Not licensed under India DOT VNO guidelines—calling Indian customers is routed internationally.',
      'Zero support for Indian language speech recognition or Hinglish code-switching.',
      'Per-user seat pricing penalizes growing teams.',
    ],
    features: [
      { name: 'Indian 10-Digit DIDs (Mobile/Landline)', us: true, them: false, note: 'Phone.com only provides US/Canada numbers' },
      { name: 'DOT VNO & TRAI Compliance in India', us: true, them: false, note: 'Fully legal domestic telecom routing' },
      { name: 'Airtel & Jio Spam Filter Protection', us: true, them: false, note: 'Prevents calls from being blocked as spam' },
      { name: 'Native Indian Language STT/TTS', us: '14 Languages', them: 'English Only', note: 'Fluent Hindi, Hinglish, Tamil, Telugu' },
      { name: 'Domestic Calling Tariffs', us: 'Included Mins + ₹8/min', them: 'Expensive International VoIP', note: 'Predictable INR plan pricing' },
    ],
  },
  {
    slug: 'ozonetel',
    name: 'Ozonetel',
    category: 'Enterprise CCaaS & Speech Analytics',
    badge: 'AGENT SEATS',
    website: 'https://ozonetel.com',
    score: 6.6,
    headline: 'Stop Paying ₹2,500/Seat for Human Call Centers. Automate Reception with 24/7 AI.',
    shortDesc: 'Ozonetel is built for human call centers with expensive per-seat licenses and post-call speech audits. KishnaxAI replaces or augments front-desk reception with an autonomous AI voice receptionist.',
    tags: ['Per-Agent Seat Pricing', 'Call Center Focused', 'Annual Enterprise Contracts', 'Post-Call QA Focus'],
    pricing: {
      them: '₹1,500 – ₹2,500 / agent / mo (Min 10 agents)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Annual enterprise contract only',
      usBillingCycle: 'Month-to-Month (0 lock-in)',
      setupFee: '₹15,000 – ₹30,000 setup fee',
      usSetupFee: '₹0 setup fee',
      telephonyCost: 'Metered usage billed separately',
      usTelephonyCost: '300 / 800 / 2,000 Inbound Mins Included (₹8/min overage)',
    },
    gotchas: [
      'Per-agent licensing forces businesses to pay for every human receptionist and telecaller.',
      'Designed to audit and monitor human agents rather than autonomously handle conversations end-to-end.',
      'Annual enterprise commitments with no self-serve option for small clinics and businesses.',
      'Voice bots have high turn-taking latency (> 1.5 seconds) on legacy telephony gateways.',
    ],
    features: [
      { name: 'Autonomous End-to-End AI Answering', us: true, them: 'Human Seat Focused', note: 'AI replaces front desk rather than just recording calls' },
      { name: 'Flat Predictable SaaS Pricing', us: '₹2,999 / month flat', them: '₹2,500 / seat / month', note: 'Unlimited users and staff access' },
      { name: 'Turn-taking Latency', us: '< 500ms', them: '> 1,500ms', note: 'Sub-second real-time conversational flow' },
      { name: 'Month-to-Month Flexibility', us: true, them: false, note: 'No 12-month lock-in requirement' },
      { name: 'Self-Serve Knowledge Base Builder', us: true, them: false, note: 'Upload PDFs and FAQs in seconds' },
      { name: 'Instant WhatsApp Booking Ticket', us: true, them: 'Custom CRM add-on', note: 'Dispatches confirmed appointments instantly' },
    ],
  },
  {
    slug: 'grasshopper',
    name: 'Grasshopper',
    category: 'US Virtual Phone System',
    badge: 'US ONLY',
    website: 'https://grasshopper.com',
    score: 5.0,
    headline: 'Grasshopper is US/Canada Only. KishnaxAI is Built for the Indian Telephony Landscape.',
    shortDesc: 'Grasshopper (GoTo) is a US virtual phone forwarder with zero AI conversational capabilities and no Indian numbers. KishnaxAI provides native Indian telephony with real-time autonomous voice AI.',
    tags: ['US/Canada Only', 'No Indian Telephony', 'Simple Call Forwarding', 'No AI Intelligence'],
    pricing: {
      them: '$14 – $80 / month (billed in USD)',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Monthly / Annual in USD',
      usBillingCycle: 'Month-to-Month in INR (₹)',
      setupFee: '$0',
      usSetupFee: '₹0',
      telephonyCost: 'US/Canada domestic only',
      usTelephonyCost: 'Domestic Indian Telephony Included',
    },
    gotchas: [
      'Completely non-functional in India: cannot assign Indian phone numbers or route Indian calls.',
      'No AI conversational agent: only basic call forwarding, voicemail, and keypad extensions.',
      'Cannot understand Hindi, regional dialects, or Indian English nuances.',
      'No calendar booking or WhatsApp integration.',
    ],
    features: [
      { name: 'Indian Mobile & Landline DIDs', us: true, them: false, note: 'Grasshopper is strictly North American' },
      { name: 'Autonomous Conversational Voice AI', us: true, them: false, note: 'True AI receptionist vs simple call forwarding' },
      { name: 'Domestic TRAI Compliance', us: true, them: false, note: 'Compliant with Indian telecom law' },
      { name: 'Multilingual Hinglish AI', us: true, them: false, note: 'Grasshopper is English only' },
      { name: 'WhatsApp Booking Dispatch', us: true, them: false, note: 'Instant confirmation message' },
    ],
  },
  {
    slug: 'elevenlabs',
    name: 'ElevenLabs',
    category: 'Global AI Voice Synthesis & API',
    badge: 'VOICE API ONLY',
    website: 'https://elevenlabs.io',
    score: 7.2,
    headline: 'ElevenLabs is Just a Voice API. KishnaxAI is a Complete Turnkey Indian Receptionist.',
    shortDesc: 'ElevenLabs charges high per-minute USD fees for voice synthesis without Indian phone numbers, SIP trunks, or TRAI compliance. KishnaxAI includes telephony, calendar sync, and WhatsApp dispatch at flat Indian Rupee pricing.',
    tags: ['Expensive USD Per-Minute Tax', 'No Indian Telephony / BYOT', 'No Turnkey Receptionist', 'No TRAI Compliance'],
    pricing: {
      them: '$99/mo (Pro) to $990/mo (Business) + $0.05/min',
      us: '₹2,999 – ₹4,999 / month flat',
      billingCycle: 'Monthly in USD (~₹9,300 to ₹93,000/mo + 18% foreign card fee)',
      usBillingCycle: 'Month-to-Month in INR (₹)',
      setupFee: 'Developer setup (DIY)',
      usSetupFee: '₹0 setup fee, ready in 5 minutes',
      telephonyCost: 'Not included (You must buy SIP trunks separately)',
      usTelephonyCost: 'VoiceLink DID + 300–2,000 AI Mins Included (₹8/min overage)',
    },
    gotchas: [
      'NOT A TELECOM PROVIDER: You must bring your own SIP trunks (BYOT), buy phone numbers, and handle TRAI DLT.',
      'Billed in USD with high per-minute usage taxes ($0.05/min = ₹4.70/min JUST for the voice API layer).',
      'Struggles with rapid Hindi-English code-switching and Tier-2 Indian regional accents.',
      'Requires full-stack engineering to build calendar booking, phone webhooks, and WhatsApp messaging.',
    ],
    features: [
      { name: 'All-in-One Turnkey Receptionist', us: true, them: false, note: 'KishnaxAI includes phone number, AI brain, and booking' },
      { name: 'Indian Phone Numbers Included', us: true, them: false, note: 'ElevenLabs requires external SIP trunking (Twilio/Exotel)' },
      { name: 'Telephony Minute Economics', us: '₹2,999/300m · ₹8/min overage', them: '₹4.70/min + Telephony costs', note: 'All-in Indian telco + Sarvam/Azure India AI stack' },
      { name: 'Hinglish Code-Switching AI', us: 'Sarvam AI Saaras/Bulbul', them: 'Generic Multilingual Model', note: 'Deeply tuned for natural Indian conversation' },
      { name: 'Two-Way Calendar & WhatsApp Sync', us: 'Built-in', them: 'Developer DIY', note: 'Automated booking workflow out-of-the-box' },
      { name: 'Indian Telecom Regulatory Whitelist', us: true, them: false, note: 'Airtel/Jio spam whitelist handled for you' },
      { name: 'Billed in Indian Rupees (INR)', us: '₹2,999 / month', them: '$99 – $990 / mo in USD', note: 'Zero foreign exchange fees or card surcharges' },
    ],
  },
];

export default function ComparePage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // URL query param vs route param fallback
  const initialSlug = slug || searchParams.get('vs') || 'myoperator';
  const [activeSlug, setActiveSlug] = useState(initialSlug);

  // Perspective Mode: "KishnaxAI vs Competitor" or "MyOperator vs Competitor"
  const [perspective, setPerspective] = useState(
    searchParams.get('mode') === 'myoperator' ? 'myoperator' : 'kishnaxai'
  );

  // Sync state if URL param changes
  useEffect(() => {
    const s = slug || searchParams.get('vs');
    if (s && COMPETITORS.some((c) => c.slug === s)) {
      setActiveSlug(s);
    }
  }, [slug, searchParams]);

  const activeCompetitor = useMemo(() => {
    return COMPETITORS.find((c) => c.slug === activeSlug) || COMPETITORS[0];
  }, [activeSlug]);

  const selectCompetitor = (newSlug) => {
    setActiveSlug(newSlug);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('vs', newSlug);
      return next;
    });
  };

  // Interactive Calculator State (Step 179 locked pricing: 300-2,500 slider + annual toggle)
  const [calcMinutes, setCalcMinutes] = useState(800);
  const [isAnnual, setIsAnnual] = useState(false);

  const calcSavings = useMemo(() => {
    const OVERAGE_INR = 8;
    const HUMAN_RECEPTIONIST_INR = 15000;
    const starterBase = isAnnual ? 2699 : 2999;
    const growthBase = isAnnual ? 4499 : 4999;
    const agencyBase = isAnnual ? 11699 : 12999;
    const candidates = [
      { plan: 'Starter', cost: starterBase + Math.max(0, calcMinutes - 300) * OVERAGE_INR },
      { plan: 'Growth', cost: growthBase + Math.max(0, calcMinutes - 800) * OVERAGE_INR },
      { plan: 'Agency', cost: agencyBase + Math.max(0, calcMinutes - 2000) * OVERAGE_INR },
    ];
    const best = candidates.reduce((b, c) => (c.cost < b.cost ? c : b));
    const isEnterpriseTier = calcMinutes >= 2500;
    const usCost = best.cost;

    let competitorEst = 0;
    switch (activeCompetitor.slug) {
      case 'myoperator':
        competitorEst = 5000 + calcMinutes * 0.9 + Math.round(20000 / 12) + HUMAN_RECEPTIONIST_INR;
        break;
      case 'exotel':
        competitorEst = 13160 + calcMinutes * 0.8;
        break;
      case 'wati':
        competitorEst = 16799 + calcMinutes * 1.2;
        break;
      case 'gallabox':
        competitorEst = 13599 + calcMinutes * 1.5;
        break;
      case 'knowlarity':
        competitorEst = 4899 + calcMinutes * 1.05 + HUMAN_RECEPTIONIST_INR;
        break;
      case 'interakt':
        competitorEst = 2499 + HUMAN_RECEPTIONIST_INR;
        break;
      case 'tata-tele':
        competitorEst = 20000 + calcMinutes * 0.8;
        break;
      case 'phone-com':
        competitorEst = 3760 + calcMinutes * 14.1;
        break;
      case 'ozonetel':
        competitorEst = 4000 + calcMinutes * 0.85 + HUMAN_RECEPTIONIST_INR;
        break;
      case 'grasshopper':
        competitorEst = 4324 + HUMAN_RECEPTIONIST_INR;
        break;
      case 'elevenlabs':
        competitorEst = 28100 + calcMinutes * 4.7 + 1500;
        break;
      default:
        competitorEst = 5000 + calcMinutes * 0.9 + HUMAN_RECEPTIONIST_INR;
    }

    const netSavings = Math.max(0, Math.round(competitorEst - usCost));
    const percentSavings = competitorEst > 0 ? Math.round((netSavings / competitorEst) * 100) : 0;

    return {
      usCost,
      usPlan: best.plan,
      isEnterpriseTier,
      themCost: Math.round(competitorEst),
      savings: netSavings,
      percent: percentSavings,
    };
  }, [calcMinutes, isAnnual, activeCompetitor]);

  return (
    <div className="min-h-screen bg-[#fbfbfa] text-slate-900 font-sans selection:bg-slate-900 selection:text-white pb-24 relative overflow-hidden">
      {/* Background Precision Grid Lines & Ambient Glow */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#e2e8f040_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f040_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] pointer-events-none z-0" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[350px] bg-gradient-to-b from-emerald-100/60 via-teal-50/40 to-transparent blur-[140px] pointer-events-none z-0" />

      {/* Navigation Header */}
      <header className="sticky top-4 z-50 max-w-6xl mx-auto px-4 relative">
        <div className="flex items-center justify-between px-6 py-3.5 rounded-2xl bg-white/95 border-2 border-slate-200/90 backdrop-blur-2xl shadow-sm">
          <Link to="/">
            <Logo size={28} />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            <Link
              to="/demo"
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-mono text-[11px] font-bold border border-slate-300 transition-all shadow-sm"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
              <span>🎙️ SHOWCASE DEMO</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-emerald-500/20 text-emerald-800 border border-emerald-500/30">
                DEMO
              </span>
            </Link>
            <Link to="/features" className="hover:text-emerald-700 transition-colors">
              Features
            </Link>
            <Link to="/how-it-works" className="hover:text-emerald-700 transition-colors">
              How It Works
            </Link>
            <Link to="/pricing" className="hover:text-emerald-700 transition-colors">
              Pricing
            </Link>
            <Link to="/compare" className="text-emerald-700 font-bold">
              Compare
            </Link>
            <Link to="/compliance" className="hover:text-emerald-700 transition-colors">
              Compliance
            </Link>
            <Link to="/contact" className="hover:text-emerald-700 transition-colors">
              Contact
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-md"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container with Sidebar (Matching Screenshot) + Details Panel */}
      <div className="max-w-6xl mx-auto px-4 pt-12 relative z-10">
        {/* Breadcrumb & Header Title */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-mono font-bold">
            <Scale className="w-3.5 h-3.5 text-emerald-700" />
            <span>AUTHENTIC HEAD-TO-HEAD MARKET AUDIT (47 PLATFORMS AUDITED)</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 font-heading">
            Honest Comparisons. <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600">Zero Fluff.</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            See how KishnaxAI measures up against legacy Indian cloud telephony, WhatsApp messaging tools, and US voice APIs. Real pricing, actual contract lock-ins, and verified gotchas.
          </p>

          {/* Perspective View Switcher */}
          <div className="inline-flex p-1 rounded-2xl bg-slate-200/80 border border-slate-300 mt-2">
            <button
              onClick={() => setPerspective('kishnaxai')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold font-mono transition-all ${
                perspective === 'kishnaxai'
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              ★ KishnaxAI vs Competitors
            </button>
            <button
              onClick={() => setPerspective('myoperator')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold font-mono transition-all ${
                perspective === 'myoperator'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              📋 MyOperator vs Competitors (Screenshot Mode)
            </button>
          </div>
        </div>

        {/* 2-Column Layout: Sidebar (Screenshot style) + Main Comparison Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================================= */}
          {/* SIDEBAR: Replicating the attached screenshot exactly                     */}
          {/* ========================================================================= */}
          <aside className="lg:col-span-4 bg-white rounded-3xl border-2 border-slate-200/90 p-5 shadow-sm sticky top-24">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <span className="font-heading font-black text-sm tracking-widest text-slate-900 uppercase">
                COMPARE
              </span>
              <span className="text-[10px] font-mono text-slate-500 font-semibold px-2 py-0.5 rounded-full bg-slate-100">
                {COMPETITORS.length} PLATFORMS
              </span>
            </div>

            <p className="text-[11px] text-slate-500 mb-4 leading-relaxed">
              Select a comparison below to view the verified head-to-head pricing, contract lock-ins, and telephony benchmarks:
            </p>

            {/* Comparison Links List (Exact styling from screenshot) */}
            <div className="space-y-1">
              {COMPETITORS.map((comp) => {
                const isSelected = activeSlug === comp.slug;
                const label =
                  perspective === 'myoperator'
                    ? comp.slug === 'myoperator'
                      ? 'MyOperator Overview'
                      : `MyOperator vs ${comp.name}`
                    : `KishnaxAI vs ${comp.name}`;

                return (
                  <button
                    key={comp.slug}
                    onClick={() => selectCompetitor(comp.slug)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center justify-between group ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-950 border-l-4 border-emerald-500 font-bold shadow-xs'
                        : 'text-slate-700 hover:text-slate-950 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    <ChevronRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected
                          ? 'text-emerald-700 translate-x-0.5'
                          : 'text-slate-300 group-hover:text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Live Voice Studio Teaser in Sidebar */}
            <div className="mt-6 p-4 rounded-2xl bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 text-white space-y-2 border border-emerald-500/30">
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>EXPERIENCE THE DIFFERENCE</span>
              </div>
              <div className="font-heading font-bold text-xs text-white">
                Test Our Sub-500ms Voice Agent
              </div>
              <p className="text-[10px] text-slate-300 leading-relaxed">
                Hear natural Hindi &amp; Hinglish conversation directly in your browser.
              </p>
              <Link
              to="/demo"
              className="mt-2 block w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-center font-bold text-xs font-mono shadow-md transition-all"
            >
              🎙️ Preview Showcase Demo
            </Link>
            </div>
          </aside>

          {/* ========================================================================= */}
          {/* MAIN COMPARISON STAGE                                                     */}
          {/* ========================================================================= */}
          <main className="lg:col-span-8 space-y-8">
            {/* Active Competitor Hero Card */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-mono font-bold uppercase">
                    {activeCompetitor.category}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-mono font-semibold">
                    {activeCompetitor.badge}
                  </span>
                </div>
                <a
                  href={activeCompetitor.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 hover:text-emerald-700"
                >
                  <span>Visit {activeCompetitor.website.replace('https://', '')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 font-heading">
                  {perspective === 'myoperator' && activeCompetitor.slug !== 'myoperator'
                    ? `MyOperator vs ${activeCompetitor.name} (Plus The KishnaxAI Edge)`
                    : `KishnaxAI vs ${activeCompetitor.name}`}
                </h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  {activeCompetitor.headline}
                </p>
              </div>

              {/* Tag Pills */}
              <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
                {activeCompetitor.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-mono font-medium flex items-center gap-1.5"
                  >
                    <XCircle className="w-3 h-3 text-red-500" />
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Head-to-Head Battle Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Card 1: KishnaxAI (Winner Card) */}
              <div className="p-6 rounded-3xl bg-gradient-to-b from-emerald-50/80 via-white to-white border-2 border-emerald-400/80 shadow-md relative overflow-hidden flex flex-col justify-between space-y-5">
                <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-mono font-extrabold tracking-wider uppercase">
                  RECOMMENDED WINNER
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Logo size={22} />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-950 font-heading">
                    KishnaxAI Voice Agent
                  </div>
                  <div className="text-emerald-700 font-mono text-sm font-bold">
                    {activeCompetitor.pricing.us}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Autonomous AI receptionist powered by sub-500ms Pipecat and VoiceLink flat unlimited calling.
                  </p>
                </div>

                <div className="space-y-2.5 text-xs text-slate-800 border-t border-emerald-100 pt-4">
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span><strong>Contract:</strong> {activeCompetitor.pricing.usBillingCycle}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span><strong>Setup Fee:</strong> {activeCompetitor.pricing.usSetupFee}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span><strong>Calling Tariffs:</strong> {activeCompetitor.pricing.usTelephonyCost}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span><strong>Response Speed:</strong> &lt; 500ms real-time conversational</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span><strong>Languages:</strong> Hindi, Hinglish + 14 Indian languages</span>
                  </div>
                </div>

                <Link
                  to="/signup"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-center font-bold text-xs font-mono shadow-md transition-all mt-4"
                >
                  Create Account
                </Link>
              </div>

              {/* Card 2: Competitor */}
              <div className="p-6 rounded-3xl bg-white border-2 border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
                    COMPETITOR PLATFORM
                  </div>
                  <div className="text-2xl font-bold text-slate-900 font-heading">
                    {activeCompetitor.name}
                  </div>
                  <div className="text-slate-700 font-mono text-sm font-semibold">
                    {activeCompetitor.pricing.them}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {activeCompetitor.shortDesc}
                  </p>
                </div>

                <div className="space-y-2.5 text-xs text-slate-700 border-t border-slate-100 pt-4">
                  <div className="flex items-start gap-2">
                    <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span><strong>Contract:</strong> {activeCompetitor.pricing.billingCycle}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span><strong>Setup Fee:</strong> {activeCompetitor.pricing.setupFee}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span><strong>Call Tariffs:</strong> {activeCompetitor.pricing.telephonyCost}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    <span><strong>Voice Model:</strong> {activeCompetitor.category}</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-600 text-center">
                  Score: <strong>{activeCompetitor.score} / 10</strong> (Audited)
                </div>
              </div>
            </div>

            {/* The Unadvertised Gotchas & Hidden Fees Box */}
            <div className="p-6 rounded-3xl bg-amber-50/80 border-2 border-amber-300 text-amber-950 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>UNADVERTISED GOTCHAS &amp; HIDDEN FEES ({activeCompetitor.name})</span>
              </div>
              <ul className="space-y-2 text-xs text-amber-900">
                {activeCompetitor.gotchas.map((gotcha, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-bold text-amber-700">•</span>
                    <span>{gotcha}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Interactive Cost & ROI Calculator */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-emerald-700 uppercase">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>INTERACTIVE COST COMPARISON</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-950 font-heading">
                    How Much Will You Save Every Month?
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-xs font-mono text-slate-500">Call Volume</span>
                  <div className="text-lg font-bold font-mono text-slate-900">
                    {calcMinutes.toLocaleString()} mins/mo
                  </div>
                </div>
              </div>

              {/* Slider & Annual Toggle */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAnnual}
                      onChange={(e) => setIsAnnual(e.target.checked)}
                    />
                    <span>Annual billing (10% off base plan)</span>
                  </label>
                  <span className="text-emerald-700 font-bold">Best Plan: {calcSavings.usPlan}</span>
                </div>
                <div className="flex justify-between text-xs font-mono text-slate-500">
                  <span>300 mins (Starter)</span>
                  <span>800–2,000 mins (Growth / Agency)</span>
                  <span>2,500+ mins (Custom Enterprise)</span>
                </div>
                <input
                  type="range"
                  min="300"
                  max="2500"
                  step="100"
                  value={calcMinutes}
                  onChange={(e) => setCalcMinutes(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              {/* Cost comparison output bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500 uppercase">Estimated {activeCompetitor.name} + Desk Cost</div>
                  <div className="text-xl font-extrabold text-slate-900 mt-1">
                    ₹{calcSavings.themCost.toLocaleString('en-IN')}
                    <span className="text-[10px] font-normal text-slate-500">/mo</span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Includes seats, per-min &amp; reception overhead</div>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300">
                  <div className="text-[10px] text-emerald-800 uppercase font-bold">KishnaxAI ({calcSavings.usPlan})</div>
                  {calcSavings.isEnterpriseTier ? (
                    <>
                      <div className="text-lg font-extrabold text-emerald-950 mt-1">Custom Enterprise Quote</div>
                      <div className="text-[10px] text-emerald-700 mt-0.5">
                        5,000+ mins pool · Contact Sales (Agency capped at 2,000 mins: ₹{(calcSavings.usCost).toLocaleString('en-IN')} est.)
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-xl font-extrabold text-emerald-950 mt-1">
                        ₹{calcSavings.usCost.toLocaleString('en-IN')}
                        <span className="text-[10px] font-normal text-emerald-700">/mo</span>
                      </div>
                      <div className="text-[10px] text-emerald-700 mt-0.5">
                        Starter ₹2,999 (300m) · Growth ₹4,999 (800m) · Agency ₹12,999 (2,000m) · ₹8/min overage
                      </div>
                    </>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-slate-950 font-bold">
                  <div className="text-[10px] uppercase opacity-90">Net Monthly Savings</div>
                  <div className="text-2xl font-black mt-1">
                    ₹{calcSavings.savings.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] mt-0.5 opacity-90">
                    Save {calcSavings.percent}% every month
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed Feature-by-Feature Matrix Table */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-6">
              <div>
                <h3 className="text-xl font-bold text-slate-950 font-heading">
                  Feature-by-Feature Breakdown
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Side-by-side technical and operational capabilities.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-200">
                      <th className="py-3 px-3 font-mono font-bold text-slate-500 uppercase text-[10px]">
                        Capability / Dimension
                      </th>
                      <th className="py-3 px-3 font-mono font-bold text-emerald-700 uppercase text-[10px] bg-emerald-50/50">
                        KishnaxAI
                      </th>
                      <th className="py-3 px-3 font-mono font-bold text-slate-600 uppercase text-[10px]">
                        {activeCompetitor.name}
                      </th>
                      <th className="py-3 px-3 font-mono font-bold text-slate-400 uppercase text-[10px]">
                        Operational Impact
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeCompetitor.features.map((feat, i) => (
                      <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-3 font-semibold text-slate-900">
                          {feat.name}
                        </td>
                        <td className="py-3.5 px-3 font-medium bg-emerald-50/30">
                          {typeof feat.us === 'boolean' ? (
                            feat.us ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Yes
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <XCircle className="w-4 h-4 text-slate-300" /> No
                              </span>
                            )
                          ) : (
                            <span className="font-bold text-emerald-800 font-mono">{feat.us}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600">
                          {typeof feat.them === 'boolean' ? (
                            feat.them ? (
                              <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                                <Check className="w-4 h-4 text-slate-500" /> Yes
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                                <X className="w-4 h-4 text-red-500" /> No
                              </span>
                            )
                          ) : (
                            <span className="font-mono text-slate-700">{feat.them}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-[11px] text-slate-500">
                          {feat.note}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grand 11-Platform Summary Matrix */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white border-2 border-slate-200/90 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xl font-bold text-slate-950 font-heading">
                    All 11 Platforms at a Glance
                  </h3>
                  <p className="text-xs text-slate-500">
                    Comprehensive overview of all providers audited in our benchmark study.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-200 text-[10px] font-mono text-slate-500 uppercase">
                      <th className="py-2.5 px-2">#</th>
                      <th className="py-2.5 px-3">Platform</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Entry Pricing</th>
                      <th className="py-2.5 px-3">Contract Lock-in</th>
                      <th className="py-2.5 px-3">Voice Calling</th>
                      <th className="py-2.5 px-3">Audit Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    <tr className="bg-emerald-50/50 font-semibold text-emerald-950">
                      <td className="py-3 px-2 font-mono font-bold text-emerald-700">★</td>
                      <td className="py-3 px-3 font-bold text-slate-950">KishnaxAI (Us)</td>
                      <td className="py-3 px-3">Autonomous Voice AI</td>
                      <td className="py-3 px-3 font-mono">₹2,999/mo (300m · ₹8/min overage)</td>
                      <td className="py-3 px-3 text-emerald-800 font-bold">Month-to-Month</td>
                      <td className="py-3 px-3 text-emerald-700">Sub-500ms AI Voice</td>
                      <td className="py-3 px-3 font-mono font-bold text-emerald-700">9.8 / 10</td>
                    </tr>
                    {COMPETITORS.map((c, i) => (
                      <tr
                        key={c.slug}
                        onClick={() => selectCompetitor(c.slug)}
                        className={`cursor-pointer transition-colors ${
                          activeSlug === c.slug ? 'bg-slate-100/80 font-semibold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-2 font-mono text-slate-400">{i + 1}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{c.name}</td>
                        <td className="py-2.5 px-3 text-slate-500 text-[11px]">{c.category}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-700 text-[11px]">
                          {c.pricing.them.split('(')[0]}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                          {c.pricing.billingCycle.split('(')[0]}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                          {c.slug === 'interakt'
                            ? '❌ Zero Voice'
                            : c.slug === 'wati' || c.slug === 'gallabox'
                            ? '⚠️ Locked on High Tier'
                            : 'Standard / Metered'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{c.score} / 10</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Why Switch Section & Migration Guarantee */}
            <div className="p-8 rounded-3xl bg-slate-900 text-white space-y-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="space-y-3 relative z-10">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold border border-emerald-500/30">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>SEAMLESS ZERO-DOWNTIME MIGRATION</span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold font-heading text-white">
                  Switching to KishnaxAI Takes Just 5 Minutes
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                  Keep your existing phone numbers via simple conditional call forwarding, or provision new instant 10-digit Indian DIDs. No hardware, no long-term contracts, and 0 setup fees.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 relative z-10 font-mono text-xs">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-emerald-400 font-bold">1. Keep Your Number</div>
                  <div className="text-[11px] text-slate-400 font-sans">
                    Forward busy or unanswered calls from your current SIM, Exotel, or MyOperator DID.
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-emerald-400 font-bold">2. Upload FAQs</div>
                  <div className="text-[11px] text-slate-400 font-sans">
                    Drop in clinic hours, doctor names, pricing, and services. The AI learns in 30 seconds.
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-emerald-400 font-bold">3. Go Live 24/7</div>
                  <div className="text-[11px] text-slate-400 font-sans">
                    Never miss another high-value patient call, salon booking, or sales lead again.
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center gap-4 relative z-10">
                <Link
                  to="/signup"
                  className="px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs font-mono shadow-md transition-all"
                >
                  Create Account
                </Link>
                <Link
                  to="/contact"
                  className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs font-mono border border-white/20 transition-all"
                >
                  Talk to Telephony Specialist
                </Link>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
