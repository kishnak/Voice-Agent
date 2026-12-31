import PublicInfo from '../components/PublicInfo.jsx';

const sections = [
  [
    'Define one service',
    'Set up the business, approved answers, intake limits and staff handover number. Use a separate destination that does not forward back to the AI.',
  ],
  [
    'Open the calendar',
    'Under Reception, choose IST hours and days for one shared desk. In Appointments, test a free slot, a competing request and a move. Reconcile any other calendar manually.',
  ],
  [
    'Check privacy and routing',
    'Verify the operator, carrier, notice, lawful processing, locations and human alternative. Ask the carrier to test busy, no-answer, rejected transfer and dropped-call cases.',
  ],
  [
    'Connect optional messaging',
    'Use an authorised business number. Approve public FAQs and utility templates. Test HUMAN, STOP, rescheduling, delivery failures and expired reply windows.',
  ],
  [
    'Review the pilot',
    'At the end of each day, clear staff alerts, compare confirmed visits to attendance, record receipts and check quality flags. Include total costs in the pilot comparison.',
  ],
];

export default function HowItWorksPage() {
  return (
    <PublicInfo
      title="Set up a pilot"
      intro="Use a test business and synthetic caller data until you have approved the live route."
      sections={sections}
    />
  );
}
