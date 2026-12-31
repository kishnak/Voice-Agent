import PublicInfo from '../components/PublicInfo.jsx';

const sections = [
  [
    'Voice reception',
    'Use Hindi, English or Hinglish for routine questions. Test your voice provider, glossary and business hours. A transfer request and its reason stay visible for staff review.',
  ],
  [
    'Appointments',
    'Offer available half-hour slots in IST. Move or cancel a booking from the shared calendar. Track pending requests, attendance, no-shows and receipts.',
  ],
  [
    'Follow-up',
    'Review missed and unconverted calls with prior call counts and suggested priority. Optional AI labels and quality flags help staff decide what to check. No automatic outbound calls.',
  ],
  [
    'WhatsApp',
    'A connected business number can answer approved public FAQs, route unknown questions to people and send opted-in templates. Check the delivery queue before assuming a customer received an update.',
  ],
  [
    'Measured outcomes',
    'Track recorded amounts from attended visits and the subset linked to calls. Compare periods in the pricing calculator. Actual results depend on customer demand, margins and staff follow-through.',
  ],
  [
    'Connected accounts',
    'Export individual approved contacts to configured Google Sheets, Zoho CRM or LeadSquared destinations. A partner can manage the workspace display name and see usage when granted access.',
  ],
];

export default function FeaturesPage() {
  return (
    <PublicInfo
      title="One desk for calls and visits"
      intro="Start with inbound reception. Connect optional channels after verifying your business and processing locations."
      sections={sections}
    />
  );
}
