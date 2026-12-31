import PublicInfo from '../components/PublicInfo.jsx';

const sections = [
  [
    'Authority and scope',
    'An adult authorised by the business may open an account. Protect sign-in credentials, manage partner permissions and keep service details, prices, calendar availability, approved answers and forwarding destinations accurate. You retain rights to your content and authorise its use to provide the service.',
  ],
  [
    'Acceptable use',
    'Use approved inbound numbers. No unsolicited campaigns, scraped lists, unauthorised dialling, impersonation, unlawful recording, fraud or unofficial messaging automation. Use approved carrier routes. Any staff follow-up must meet applicable telecom requirements, customer preferences and purpose restrictions. A missed call alone is insufficient permission for marketing.',
  ],
  [
    'Customer data',
    'Before activation, identify the business, provide notices in appropriate languages, establish a lawful purpose, document permissions and agree processors, territories, deletion, security and incident duties. The account holder cannot consent for callers. Only enable reviewed providers. Obtain approvals for sensitive, child-related or sector-regulated data before use.',
  ],
  [
    'Safety and availability',
    'This service assists with enquiries and scheduling. It cannot provide medical, legal or financial advice or emergency response. AI can err. Maintain human alternatives and verify high-impact actions. Carrier access, transfer completion, delivery and uptime depend on external providers. Keep forwarding destinations free of loops.',
  ],
  [
    'Booking and updates',
    'The internal calendar is the booking record. A confirmed save creates a staff alert and queues eligible notifications. Delivery may fail or be delayed. Review uncertain outcomes before rebooking or retrying. External diaries and CRMs require separate reconciliation.',
  ],
  [
    'Charges and cancellation',
    'Monthly or annual plans include 300, 800 or 2,000 minutes for Starter, Growth and Agency. Optional overage costs ₹8 per minute. Extra numbers at ₹499 and channels at ₹299 per month have a one-month minimum. Review your order for taxes, messaging fees and renewals. Cancel through Settings. Direct billing disputes and refund requests to the business support contact in your order. Applicable mandatory refund and consumer rights remain available.',
  ],
  [
    'Suspension and exit',
    'Unsafe or unauthorised use can lead to suspension. On exit, arrange export and deletion with the operator. Preserve only records required for applicable obligations, legal holds or justified retention. Do not assume that closing an account deletes copies at other providers.',
  ],
  [
    'Responsibility and disputes',
    'Subject to mandatory rights and the signed agreement, service is best effort. Any contractual limits on liability, refunds or indemnities apply only as permitted by law. Indian law governs. Competent courts in Prayagraj, Uttar Pradesh apply subject to mandatory jurisdiction. Contact the operator about disputes. Material changes should be reviewed before acceptance.',
  ],
];

export default function TermsOfService() {
  return (
    <PublicInfo
      title="Business terms"
      intro="KishnaxAI · 31 December 2026. These business terms cover the inbound reception software and optional integrations. Confirm the operator details, order and data-processing agreement before live use."
      sections={sections}
    />
  );
}
