import PublicInfo from '../components/PublicInfo.jsx';

const sections = [
  [
    'Map the whole call',
    'Record the location and retention of the carrier, proxy, application, database, speech tools, models, logs, support and backups. A database region covers only one step. Overseas processing requires a separate review.',
  ],
  [
    'Choose a lawful route',
    'Use a licensed provider and verify the inbound number, KYC, transfer destinations and recording settings. Keep outbound campaigns off. Check consent, preferences, DLT, numbering and automated-call declarations with your access provider before planning outbound calls.',
  ],
  [
    'Review privacy',
    'Provide a suitable notice before collection, establish the basis for processing and verify permissions separately. Test requests, withdrawal, incident handling, log retention and deletion across providers. Check industry rules separately for health, minors and finance.',
  ],
  [
    'Limit integrations',
    'Only enable verified WhatsApp business senders. Test opt-in, opt-out and human escalation. Do not share sensitive data through public FAQs. Review CRM access and locations separately.',
  ],
  [
    'Exercise failure cases',
    'Test simultaneous bookings, notification failures, call transfers that ring out, unavailable AI services and a staff-only fallback. Resolve exceptions before handling customer information.',
  ],
];

export default function CompliancePage() {
  return (
    <PublicInfo
      title="Before the first real call"
      intro="Deployment checklist for Indian businesses. These controls support a review. They do not certify a business, a telecom route or a deployment."
      sections={sections}
    />
  );
}
