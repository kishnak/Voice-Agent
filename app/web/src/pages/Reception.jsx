import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Spinner, useToast } from '../components/ui.jsx';

const when = (date) =>
  date
    ? new Date(date).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      }) + ' IST'
    : '';
const money = (n) => '₹' + Number(n).toLocaleString('en-IN');
const active = ['open', 'blocked', 'uncertain', 'failed', 'suppressed'];
const input = 'rounded-lg border border-slate-600 p-2 text-sm bg-slate-900 text-slate-50 max-w-full';
const btn =
  'px-3 py-2 rounded-lg bg-teal-300 text-slate-950 font-semibold text-xs hover:bg-teal-200 disabled:opacity-50';
function Panel({ title, children }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-slate-950/50 p-5 space-y-4 text-sm">
      <h2 className="font-semibold text-base text-white">{title}</h2>
      {children}
    </section>
  );
}
export default function Reception() {
  const { refresh } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(),
    [s, setS] = useState(),
    [clients, setClients] = useState([]);
  const [tab, setTab] = useState('Tasks'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function load() {
    try {
      const [a, b] = await Promise.all([api.get('/reception'), api.get('/reception/clients')]);
      setData(a);
      setS({
        ...a.settings,
        booking_open: a.settings.booking_open.slice(0, 5),
        booking_close: a.settings.booking_close.slice(0, 5),
      });
      setClients(b.clients);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function save(url, body = {}, method = 'post') {
    if (busy) return;
    setBusy(true);
    try {
      const out = await api[method](url, body);
      toast(out.status || 'Saved', out.status && out.status !== 'exported' ? 'err' : 'ok');
      await load();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <div role="alert">
        {error} <button onClick={load}>Reload</button>
      </div>
    );
  if (!data || !s) return <Spinner label="Loading reception…" />;
  const { totals: t, leads, jobs, contacts, faqs } = data;
  const stats = [
    ['Inbound calls', t.calls],
    ['Missed', t.missed],
    ['Calls with bookings', t.booked],
    ['Visits attended', t.attended],
    ['Recorded receipts', money(t.paid)],
    ['Linked to calls', money(t.linkedPaid)],
  ];
  const rows = tab === 'Tasks' ? jobs.filter((j) => active.includes(j.status)) : jobs;
  return (
    <div className="space-y-5 pb-12 text-slate-300">
      <div className="flex justify-between items-center gap-3">
        <div>
          <p className="text-xs text-teal-300">{s.processing}</p>
          <h1 className="text-2xl font-bold text-white">Reception desk</h1>
        </div>
        <button className={btn} onClick={load}>
          Refresh
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {stats.map(([k, v]) => (
          <div key={k} className="border border-white/10 p-4 rounded-xl">
            <div className="text-xs">{k}</div>
            <strong className="text-white text-xl">{v}</strong>
          </div>
        ))}
      </div>
      <p className="text-xs">
        Loaded records only. Staff record receipts in{' '}
        <Link className="underline" to="/app/appointments">
          Appointments
        </Link>
        . Call links show attribution. Measuring incremental revenue requires a baseline.
      </p>
      <div className="flex flex-wrap gap-2">
        {['Tasks', 'Delivery', 'Call review', 'Calendar', 'WhatsApp', 'CRM', 'Partners'].map((k) => (
          <button
            key={k}
            aria-pressed={tab === k}
            className={tab === k ? btn : input}
            onClick={() => setTab(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {['Tasks', 'Delivery'].includes(tab) && (
        <Panel title={tab === 'Tasks' ? 'Staff follow-up' : 'Message and activity log'}>
          <p>
            Check the caller’s request and permissions before responding. No automatic outbound calls. Verify
            uncertain deliveries with the provider before taking action.
          </p>
          {!rows.length && <p>No items here.</p>}
          {rows.map((j) => {
            const lead = leads.find((l) => l.id === j.call_id);
            return (
              <div
                key={j.id}
                className="border-t border-white/10 pt-3 flex flex-wrap justify-between items-center gap-3"
              >
                <div>
                  <strong className="text-white">
                    {j.kind.replaceAll('_', ' ')} · {j.status}
                  </strong>
                  <div>
                    {j.phone || lead?.phone} {j.reason} {j.kind === 'wa_staff' && j.content} {lead?.context}
                  </div>
                  <small>
                    {when(j.run_at)}{' '}
                    {j.call_id && (
                      <Link className="underline" to={'/app/calls/' + j.call_id}>
                        Call details
                      </Link>
                    )}{' '}
                    {j.appointment_id && (
                      <Link className="underline" to="/app/appointments">
                        Appointment {j.appointment_id.slice(0, 8)}
                      </Link>
                    )}
                  </small>
                </div>
                {active.includes(j.status) && (
                  <div className="flex gap-2 flex-wrap">
                    {lead?.phone && !lead.booked && j.status === 'open' && (
                      <Link
                        className={btn}
                        to="/app/appointments"
                        state={{ source: { id: lead.id, phone: lead.phone } }}
                      >
                        Book from call
                      </Link>
                    )}
                    {j.kind === 'wa_staff' && j.status === 'open' && (
                      <button
                        className={btn}
                        onClick={() => {
                          const reply = prompt(
                            'Service reply within the customer window. No health, payment or identity details.',
                          );
                          if (reply) save('/reception/tasks/' + j.id, { reply });
                        }}
                      >
                        Queue reply
                      </button>
                    )}
                    {j.kind === 'handover' &&
                      ['connected', 'failed'].map((transfer) => (
                        <button
                          key={transfer}
                          className={btn}
                          onClick={() => save('/reception/tasks/' + j.id, { transfer })}
                        >
                          Verified {transfer}
                        </button>
                      ))}
                    <button className={input} disabled={busy} onClick={() => save('/reception/tasks/' + j.id)}>
                      Mark reviewed
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </Panel>
      )}
      {tab === 'Call review' && (
        <Panel title="Caller intent and quality checks">
          <p>
            Rule scores use booking, enquiry and repeat-call signals. Optional AI labels need human review.
            Never use a label as outreach permission.
          </p>
          {leads.length === 0 && <p>No inbound calls yet.</p>}
          {leads.map((l) => (
            <div key={l.id} className="border-t border-white/10 pt-3 space-y-1">
              <Link to={'/app/calls/' + l.id} className="text-teal-300 underline">
                {l.phone || 'Withheld'} · {when(l.at)}
              </Link>
              <div>
                {l.priority} · {l.score}/100 · {l.previous} previous calls{' '}
                {l.transfer && ' · Handover ' + l.transfer}
              </div>
              <div className="text-amber-200">{l.flags.join(' · ')}</div>
              {l.reviewed && (
                <p>
                  AI · {l.reviewed.priority} · {l.reviewed.intent} · {l.reviewed.issue}
                </p>
              )}
              {s.reviewEnabled && (
                <button disabled={busy} className={btn} onClick={() => save('/reception/review/' + l.id)}>
                  Review with AI
                </button>
              )}
            </div>
          ))}
        </Panel>
      )}
      {tab === 'Calendar' && (
        <Panel title="Booking hours in India time">
          <p>
            One shared calendar per business. Appointments take 30 minutes. Keep the hours in your knowledge
            base in sync. Changing hours leaves existing bookings in place.
          </p>
          <label className="block">
            <input
              type="checkbox"
              checked={s.booking_enabled}
              onChange={(e) => setS({ ...s, booking_enabled: e.target.checked })}
            />{' '}
            Accept bookings
          </label>
          <div className="flex flex-wrap gap-3">
            {['booking_open', 'booking_close'].map((k, i) => (
              <label key={k}>
                {i ? 'Close' : 'Open'}{' '}
                <input
                  className={input}
                  type="time"
                  step="1800"
                  value={s[k]}
                  onChange={(e) => setS({ ...s, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <div className="flex gap-3 flex-wrap">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => (
              <label key={d}>
                <input
                  type="checkbox"
                  checked={s.booking_days.includes(i + 1)}
                  onChange={(e) =>
                    setS({
                      ...s,
                      booking_days: e.target.checked
                        ? [...s.booking_days, i + 1]
                        : s.booking_days.filter((x) => x !== i + 1),
                    })
                  }
                />{' '}
                {d}
              </label>
            ))}
          </div>
          <button
            className={btn}
            onClick={() =>
              save(
                '/reception/settings',
                {
                  booking_enabled: s.booking_enabled,
                  booking_days: s.booking_days,
                  booking_open: s.booking_open,
                  booking_close: s.booking_close,
                },
                'patch',
              )
            }
          >
            Save calendar
          </button>
        </Panel>
      )}
      {tab === 'WhatsApp' && (
        <Panel title="WhatsApp Business Platform">
          <p>
            {s.waReady
              ? 'Sender configured. Verify approved templates and webhooks before enabling.'
              : 'Disabled until server-side Meta credentials, sender mapping and transfer review are configured.'}
          </p>
          <button
            className={btn}
            disabled={busy || (!s.waReady && !s.wa_enabled)}
            onClick={() => save('/reception/settings', { wa_enabled: !s.wa_enabled }, 'patch')}
          >
            {s.wa_enabled ? 'Disable messaging' : 'Enable messaging'}
          </button>
          {s.leadLink && (
            <p>
              <a className="text-teal-300 underline" href={s.leadLink}>
                Share enquiry link
              </a>{' '}
              · Sending a message starts an enquiry. It does not subscribe the sender.
            </p>
          )}
          <p>
            Offer this choice separately to each customer. “To receive WhatsApp appointment confirmations,
            changes and reminders from our business, message START APPOINTMENT UPDATES. Reply STOP to
            unsubscribe or HUMAN for staff.”
          </p>
          <p>
            Customers can send SLOTS YYYY-MM-DD, then reply directly to their current confirmation or reminder
            with CONFIRM MOVE YYYY-MM-DD HH:MM IST. Requests expire after 10 minutes. Only publish reviewed
            public facts. Answers use matching FAQ text. Unmatched or sensitive requests go to staff.
          </p>
          <form
            className="flex flex-wrap gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              save('/reception/faq', { content: e.target.elements.faq.value, approved: true });
            }}
          >
            <input
              required
              name="faq"
              placeholder="Opening hours? Monday to Friday, 9 to 5."
              className={input + ' grow'}
            />
            <button disabled={busy} className={btn}>
              Approve public FAQ
            </button>
          </form>
          {faqs.map((f) => (
            <div key={f.id}>
              {f.content}{' '}
              <button className={input} onClick={() => save('/knowledge/' + f.id, {}, 'del')}>
                Remove
              </button>
            </div>
          ))}
          <button
            className={input}
            onClick={() => {
              const phone = prompt('Stop updates for a customer who opted out elsewhere. Enter mobile.');
              if (phone) save('/reception/stop', { phone });
            }}
          >
            Record opt-out
          </button>
        </Panel>
      )}
      {tab === 'CRM' && (
        <Panel title="One-way contact export">
          <p>
            Google Sheets, Zoho CRM and LeadSquared require individual server configuration. No transcripts or
            notes are sent. Check permission and disable automated campaigns at the destination first.
          </p>
          <button
            className={btn}
            disabled={busy || (!s.crmTargets.length && !s.crm_enabled)}
            onClick={() => save('/reception/settings', { crm_enabled: !s.crm_enabled }, 'patch')}
          >
            {s.crm_enabled ? 'Disable exports' : 'Enable exports'}
          </button>
          {s.crm_enabled &&
            contacts.map((c) => (
              <div className="flex flex-wrap gap-2 items-center" key={c.id}>
                {c.name} {c.phone}
                {s.crmTargets.map((target) => (
                  <button
                    className={input}
                    key={target}
                    onClick={() => {
                      if (confirm('I have authority to send this name and number to ' + target + '.'))
                        save('/reception/export', { target, id: c.id, authorised: true });
                    }}
                  >
                    Send to {target}
                  </button>
                ))}
              </div>
            ))}
        </Panel>
      )}
      {tab === 'Partners' && (
        <Panel title="Partner branding">
          <p>
            Grant a registered partner visibility of the business name, plan, minutes and live status. They may
            set your portal display brand. They cannot access customer records.
          </p>
          <button
            className={btn}
            onClick={async () => {
              const email = s.partner ? '' : prompt('Partner account email');
              if (email !== null) {
                await save('/reception/partner', { email });
                await refresh();
              }
            }}
          >
            {s.partner ? 'Remove partner' : 'Grant access'}
          </button>
          <h3>Client workspaces</h3>
          {clients.map((c) => (
            <div key={c.id}>
              {c.name} · {c.plan} · {c.minutes} minutes · {c.live ? 'Live' : 'Offline'} · {c.brand}
              <button
                className={input}
                onClick={() => {
                  const brand = prompt('Portal display brand', c.brand || '');
                  if (brand !== null) save('/reception/clients/' + c.id, { brand }, 'patch');
                }}
              >
                Set brand
              </button>
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}
