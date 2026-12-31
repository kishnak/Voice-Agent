import PublicInfo from '../components/PublicInfo.jsx';

const sections = [
  [
    'Who is responsible',
    'The business decides how to handle callers, visits and follow-ups. KishnaxAI processes those records under its instructions. We handle account administration, billing, security and business verification for our own purposes. Contact the business or write to privacy@kishnaxai.in, Prayagraj, Uttar Pradesh, India.',
  ],
  [
    'Calls and visits',
    'The desk uses phone numbers, names, call times, routing IDs, live speech, transcripts, requested service, slot, attendance and recorded payment amounts to answer enquiries, route requests and manage appointments. Staff may see summaries, earlier interactions, quality flags and lead priorities. These signals can be wrong. Seek human review before relying on them.',
  ],
  [
    'Your choices',
    'Ask for staff or end the call and contact the business directly. An opening notice alone does not grant permission. The business must obtain any required permission before processing, including for optional quality analysis. The application disables new audio archiving. Carrier handling is separate. Existing recordings may still be held.',
  ],
  [
    'WhatsApp',
    'When connected, Meta and the business handle your number, messages, identifiers, delivery status and preferences. Incoming queries can receive an approved public answer or go to staff. Send START APPOINTMENT UPDATES to request confirmations, changes and reminders from that business. Send STOP to withdraw or HUMAN for a person. Messaging is optional. Stopping updates leaves the appointment in place.',
  ],
  [
    'Accounts and website',
    'We use account names, sign-in email, password hashes, business verification references, business proof, billing identifiers and usage to operate accounts and prevent abuse. Session and workspace identifiers may be stored on your device. Hosting and network services can process IP addresses and request metadata. Keep OTPs, Aadhaar numbers, payment secrets and patient documents out of the service.',
  ],
  [
    'Providers and location',
    'Authorised staff, telephone carriers, database, hosting, speech and language model providers process data needed for their roles. An international deployment may use Render, external AI providers, Meta and CRM or spreadsheet providers outside India even with an Indian Supabase database. Ask for the business-specific provider and location list before sharing personal data. Optional exports include name, phone and sometimes contact ID.',
  ],
  [
    'Retention and security',
    'The default call-content cleanup target is 90 days after creation when the operator runs the purge. Holds, incomplete calls and unresolved recordings require review. Appointment, contact, audit, opt-out, billing, statutory and security records follow separate schedules. Copies at carriers, backups and connected systems can take additional time. Access controls and signed messaging webhooks help protect records.',
  ],
  [
    'Requests and complaints',
    'To ask for access, correction, erasure, nomination, withdrawal or a grievance review, contact the business or privacy@kishnaxai.in. Include the business name, approximate date and preferred reply method. We may request proportionate identity verification. Avoid sending ID documents in the first message. Escalate unresolved concerns to dpo@kishnaxai.in and use available statutory remedies.',
  ],
  [
    'Children and sensitive details',
    'Accounts are for authorised adults. Route requests about children, medical matters, regulated financial services and emergencies to a qualified person. This desk is unsuitable for urgent care or sending health records. Use emergency services if in danger.',
  ],
  [
    'हिंदी में जानकारी',
    'एआई सहायक सवाल और बुकिंग के लिए आपका नंबर, आवाज़ और बातचीत का टेक्स्ट प्रोसेस करता है। सेवा के अनुसार प्रोसेसिंग भारत के बाहर भी हो सकती है। स्टाफ माँगें या कॉल बंद करें। WhatsApp अपडेट रोकने के लिए STOP भेजें। जानकारी, सुधार या हटाने के लिए संबंधित व्यवसाय या privacy@kishnaxai.in से संपर्क करें।',
  ],
];

export default function PrivacyPolicy() {
  return (
    <PublicInfo
      title="Privacy notice"
      intro="KishnaxAI · 31 December 2026. This notice describes the appointment desk. Ask the business you contact for its own notice, enabled providers and retention schedule."
      sections={sections}
    />
  );
}
