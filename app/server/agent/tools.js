// server/agent/tools.js — function-calling tools (blueprint Part 5) + executors.
// Each executor performs the real side effect (DB write + integration call +
// activity event) and returns a short string that is fed back to the LLM.
import { db } from '../db/store.js';
import { bookAppointment as calBook } from '../services/integrations/calcom.js';
import { sendSms as msg91Sms } from '../services/integrations/msg91.js';
import { sendEmail as resendEmail } from '../services/integrations/resend.js';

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
      name: 'send_sms',
      description: 'Send an SMS to the caller with information they requested.',
      parameters: {
        type: 'object',
        properties: { phone: { type: 'string' }, message: { type: 'string' } },
        required: ['phone', 'message'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_email',
      description: 'Email the caller information they requested.',
      parameters: {
        type: 'object',
        properties: { email: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' } },
        required: ['email', 'body'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'lookup_contact',
      description: "Look up a caller's existing record by phone number.",
      parameters: {
        type: 'object',
        properties: { phone: { type: 'string' } },
        required: ['phone'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'escalate_to_human',
      description: 'Transfer the call to a human agent when the caller is upset or you cannot help.',
      parameters: { type: 'object', properties: {} },
    },
  },
];

async function upsertContact(tenantId, { phone, name, email }) {
  const existing = phone ? (await db.select('contacts', { where: { tenant_id: tenantId, phone } }))[0] : null;
  if (existing) {
    return db.update('contacts', existing.id, {
      name: name || existing.name,
      email: email || existing.email,
      last_called: new Date().toISOString(),
    });
  }
  return db.insert('contacts', { tenant_id: tenantId, phone: phone || '', name: name || '', email: email || '', notes: '', last_called: new Date().toISOString() });
}

const logEvent = (tenantId, type, message, meta) => db.insert('events', { tenant_id: tenantId, type, message, meta: meta || null });

/**
 * Execute a tool call. Returns a short human-readable result string.
 * @param {string} name
 * @param {object} args
 * @param {{tenant:object, call:object}} ctx
 */
export async function executeTool(name, args = {}, ctx = {}) {
  const { tenant, call } = ctx;
  try {
    switch (name) {
      case 'book_appointment': {
        const phone = args.caller_phone || call?.caller_number || '';
        const contact = await upsertContact(tenant.id, { phone, name: args.caller_name });
        const datetime = toDateTime(args.date, args.time);
        const cal = await calBook({ datetime, service: args.service, name: args.caller_name, phone });
        await db.insert('appointments', {
          tenant_id: tenant.id,
          contact_id: contact?.id || null,
          call_id: call?.id || null,
          datetime,
          service: args.service || 'Consultation',
          status: 'confirmed',
          cal_event_id: cal.eventId,
        });
        await logEvent(tenant.id, 'appointment', `Booked: ${args.service || 'Consultation'} (${args.caller_name})`, { datetime });
        return `Booked ${args.service || 'consultation'} for ${args.caller_name} on ${args.date} at ${args.time}.`;
      }
      case 'send_sms': {
        await msg91Sms({ to: args.phone, message: args.message });
        await logEvent(tenant.id, 'sms', `SMS sent to ${args.phone}`, { message: args.message });
        return `SMS sent to ${args.phone}.`;
      }
      case 'send_email': {
        await resendEmail({ to: args.email, subject: args.subject || `Info from ${tenant.name}`, text: args.body });
        await logEvent(tenant.id, 'email', `Email sent to ${args.email}`, { subject: args.subject });
        return `Email sent to ${args.email}.`;
      }
      case 'lookup_contact': {
        const c = (await db.select('contacts', { where: { tenant_id: tenant.id, phone: args.phone } }))[0];
        return c ? `Found ${c.name || 'caller'} — notes: ${c.notes || 'none'}.` : 'No prior record for this number.';
      }
      case 'escalate_to_human': {
        if (call?.id) await db.update('calls', call.id, { escalated: true });
        await logEvent(tenant.id, 'escalation', 'Call escalated to a human agent');
        return `Escalated to a human agent${tenant.escalation_number ? ` at ${tenant.escalation_number}` : ''}.`;
      }
      default:
        return `Unknown tool: ${name}`;
    }
  } catch (err) {
    return `Tool ${name} failed: ${err.message}`;
  }
}

function toDateTime(date, time) {
  const t = /^\d{1,2}:\d{2}$/.test(String(time)) ? time : '10:00';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? date : new Date().toISOString().slice(0, 10);
  return new Date(`${d}T${t}:00`).toISOString();
}
