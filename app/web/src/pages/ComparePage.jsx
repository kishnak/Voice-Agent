import { Link, useParams, useSearchParams } from 'react-router-dom';
import PublicInfo from '../components/PublicInfo.jsx';

export const COMPETITORS = [
  {
    slug: 'myoperator',
    name: 'MyOperator',
  },
  {
    slug: 'exotel',
    name: 'Exotel',
  },
  {
    slug: 'wati',
    name: 'Wati',
  },
  {
    slug: 'gallabox',
    name: 'Gallabox',
  },
  {
    slug: 'knowlarity',
    name: 'Knowlarity',
  },
  {
    slug: 'interakt',
    name: 'Interakt',
  },
  {
    slug: 'tata-tele',
    name: 'Tata Tele (Smartflo)',
  },
  {
    slug: 'phone-com',
    name: 'Phone.com',
  },
  {
    slug: 'ozonetel',
    name: 'Ozonetel',
  },
  {
    slug: 'grasshopper',
    name: 'Grasshopper',
  },
  {
    slug: 'elevenlabs',
    name: 'ElevenLabs',
  },
];

export default function ComparePage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const candidate = COMPETITORS.find((c) => c.slug === (slug || params.get('vs'))) || COMPETITORS[0];
  return (
    <PublicInfo
      title={'Compare with ' + candidate.name}
      intro="Ask both teams to demonstrate the same scenarios with test data. These are evaluation criteria. Verify each vendor’s current features, total price and terms directly."
      sections={[
        [
          'Handling two callers',
          'Ask both for the same slot. Our internal calendar accepts one reservation. Verify the competing caller hears a safe fallback and receives no confirmation.',
        ],
        [
          'Hinglish and handover',
          'Switch languages mid-call. Request staff, let the transfer ring out and look for a review task. Our supported live transfer path uses VoiceLink.',
        ],
        [
          'WhatsApp',
          'Test opt-out, unapproved questions and delivery errors. Our optional Cloud API uses reviewed public answers and opt-in templates.',
        ],
        [
          'Integrations',
          'We provide one-way contact export and a shared internal calendar. Check whether you need two-way CRM or external calendar sync.',
        ],
        [
          'Cost per visit',
          'Compare subscription, overage, carrier, templates, setup and staff time per paid visit. Ask for evidence from a pilot of similar size.',
        ],
        [
          'Data location',
          'Request a processor list, log locations, deletion evidence and carrier terms. Our restricted mode requires a reviewed India runtime. International services require separate review.',
        ],
      ]}
    >
      <div className="flex flex-wrap gap-2">
        {COMPETITORS.map((c) => (
          <Link
            key={c.slug}
            to={'/compare/' + c.slug}
            className={
              'rounded-full border px-3 py-2 text-sm ' +
              (c === candidate ? 'bg-blue-700 text-white' : 'bg-white text-slate-800')
            }
          >
            {c.name}
          </Link>
        ))}
      </div>
    </PublicInfo>
  );
}
