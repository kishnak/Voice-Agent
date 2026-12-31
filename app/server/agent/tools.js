import { db } from '../db/store.js';
import { slots, localTime, mobile, writeBooking } from '../services/booking.js';

export const toolSchemas = [
  {
    type: 'function',
    function: {
      name: 'book_appointment',
      description: 'Book an appointment for the caller once you have a date, time and their name.',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD' },
          time: { type: 'string', description: 'HH:MM 24-hour' },
          service: { type: 'string', description: 'Service requested' },
          caller_name: { type: 'string' },
          caller_phone: { type: 'string' },
        },
        required: ['date', 'time', 'caller_name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_slots',
      description: 'Read available half-hour slots before booking. Date in IST.',
      parameters: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'lookup_contact',
      description: 'Check whether this caller has contacted us before.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'escalate_to_human',
      description: 'Log a staff review with context.',
      parameters: { type: 'object', properties: { reason: { type: 'string' } } },
    },
  },
];

export async function executeTool(name, args = {}, { tenant: t, call } = {}) {
  const phone = mobile(call?.caller_number);
  try {
    if (!call || call.tenant_id !== t.id) return 'Request unavailable.';
    if (name === 'check_slots') {
      const open = await slots(t, args.date);
      return (
        'Open slots IST: ' +
        open.map((x) => new Date(Date.parse(x) + 19800000).toISOString().slice(11, 16)).join(', ')
      );
    }
    if (name === 'book_appointment') {
      if (call.simulated && db.supabase) return 'Simulation only. No booking created.';
      if (!phone || (args.caller_phone && mobile(args.caller_phone) !== phone))
        return 'Cannot verify phone. Ask for staff assistance.';
      const date = localTime(args.date, args.time);
      const a = await writeBooking(t, {
        call_id: call.id,
        phone,
        name: args.caller_name,
        service: args.service,
        request_key: call.id + ':' + date,
        datetime: date,
        status: 'confirmed',
      });
      return a.status === 'confirmed'
        ? 'Appointment confirmed for ' + args.date + ' at ' + args.time + ' IST.'
        : 'Appointment pending staff review.';
    }
    if (name === 'lookup_contact' && phone) {
      const [c] = await db.select('contacts', { where: { tenant_id: t.id, phone } });
      return c
        ? 'Returning caller. Verify identity before discussing any previous request.'
        : 'No previous contact matched.';
    }
    if (name === 'escalate_to_human') {
      await db.update('calls', call.id, {
        escalated: true,
        transfer_state: 'review',
        handover_context: String(args.reason || 'Staff requested').slice(0, 150),
      });
      return 'Staff review requested. No live transfer on this channel.';
    }
    return 'Action unavailable.';
  } catch {
    return 'Unable to verify the action. Please ask staff to check.';
  }
}
