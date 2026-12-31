import { db } from '../db/store.js';

export const mobile = (raw) => {
  const digits = String(raw ?? '')
    .replace(/[\s()+-]/g, '')
    .replace(/^(?:91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? '91' + digits : null;
};
function fail(message = 'Slot unavailable or changed. Refresh and try again.', status = 409) {
  throw Object.assign(new Error(message), { status });
}
export function localTime(date, time) {
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    new Date(date + 'T00:00:00Z').toJSON()?.slice(0, 10) !== date
  )
    fail('Use a valid date and IST time', 400);
  return new Date(date + 'T' + time + ':00+05:30').toISOString();
}

export async function slots(t, day) {
  localTime(day, '00:00');
  if (db.supabase) {
    const { data, error } = await db.supabase.rpc('reception_slots', { p_tenant: t.id, p_date: day });
    if (error) fail('Calendar unavailable', 503);
    return data.map((r) => new Date(r.slot).toISOString());
  }
  if (
    t.booking_enabled === false ||
    !(t.booking_days || [1, 2, 3, 4, 5, 6, 7]).includes(new Date(day).getUTCDay() || 7)
  )
    return [];
  const appointments = await db.select('appointments', {
    where: { tenant_id: t.id, status: ['confirmed', 'pending'] },
  });
  const result = [];
  const end = Date.parse(localTime(day, (t.booking_close || '19:00').slice(0, 5)));
  for (
    let ms = Date.parse(localTime(day, (t.booking_open || '09:00').slice(0, 5)));
    ms + 1800000 <= end;
    ms += 1800000
  ) {
    if (
      ms > Date.now() &&
      ms < Date.now() + 180 * 86400000 &&
      !appointments.some((a) => Math.abs(Date.parse(a.datetime) - ms) < 1800000)
    )
      result.push(new Date(ms).toISOString());
  }
  return result;
}

// Mock writes serialize for local tests. Only PostgreSQL may serve live bookings.
let sequence = Promise.resolve();
export async function writeBooking(t, input) {
  const p = { ...input };
  if (p.call_id && !db.supabase) {
    const call = await db.getById('calls', p.call_id);
    if (
      call?.tenant_id !== t.id ||
      call.scrubbed_at ||
      !mobile(p.phone) ||
      mobile(call.caller_number) !== mobile(p.phone)
    )
      fail();
  }
  if (p.datetime != null) {
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:00(\.000)?)?(Z|[+-]\d\d:\d\d)$/.test(p.datetime))
      fail('Expected timezone and minute precision', 400);
    localTime(p.datetime.slice(0, 10), p.datetime.slice(11, 16));
    p.datetime = new Date(p.datetime).toJSON();
    if (!p.datetime) fail('Invalid date', 400);
  }
  if (p.phone != null) p.phone = mobile(p.phone);
  if (
    !p.id &&
    (!p.request_key ||
      p.request_key.length > 150 ||
      !p.datetime ||
      (!p.contact_id && (!p.phone || !p.name?.trim())))
  )
    fail('Name, Indian mobile, time and request key required', 400);
  if (p.paid_inr != null && (!Number.isFinite(p.paid_inr) || p.paid_inr < 0 || p.paid_inr > 9999999999))
    fail('Invalid amount', 400);
  if (db.supabase) {
    const { data, error } = await db.supabase.rpc('reception_write', { p_tenant: t.id, p_input: p });
    if (error || !data?.id) {
      if (['P0001', 'P0002', '23505', '22P02'].includes(error?.code)) fail();
      fail('Booking unverified. Check the calendar before retrying with the same request key.', 503);
    }
    return data;
  }
  const task = sequence.then(() => mockWrite(t, p));
  sequence = task.catch(() => {});
  return task;
}

async function mockWrite(t, p) {
  const prior = p.id ? await db.getById('appointments', p.id) : null;
  if (
    p.id &&
    (prior?.tenant_id !== t.id ||
      prior.version !== p.version ||
      !['pending', 'confirmed'].includes(prior.status))
  )
    fail();
  if (!prior) {
    const [seen] = await db.select('appointments', { where: { tenant_id: t.id, request_key: p.request_key } });
    if (seen) {
      const c = await db.getById('contacts', seen.contact_id);
      if (
        seen.datetime !== p.datetime ||
        seen.call_id !== p.call_id ||
        seen.service !== p.service ||
        seen.status !== p.status ||
        !(p.contact_id === seen.contact_id || c?.phone === p.phone)
      )
        fail();
      return seen;
    }
  }
  const dt = p.datetime || prior?.datetime;
  if (
    !(prior ? ['cancelled', 'confirmed', 'attended', 'no-show'] : ['pending', 'confirmed']).includes(p.status)
  )
    fail();
  if (
    ['attended', 'no-show'].includes(p.status) &&
    (Date.parse(dt) > Date.now() || prior?.status !== 'confirmed')
  )
    fail();
  if (prior && p.status !== 'confirmed' && dt !== prior.datetime) fail();
  if (
    dt !== prior?.datetime &&
    !(await slots(t, new Date(Date.parse(dt) + 19800000).toISOString().slice(0, 10))).includes(dt)
  )
    fail();
  let cid = prior?.contact_id || p.contact_id;
  if (cid && (await db.getById('contacts', cid))?.tenant_id !== t.id) fail();
  if (!cid && !prior) {
    const [c] = await db.select('contacts', { where: { tenant_id: t.id, phone: p.phone } });
    cid = c?.id || (await db.insert('contacts', { tenant_id: t.id, phone: p.phone, name: p.name })).id;
  }
  const row = {
    datetime: dt,
    status: p.status,
    paid_inr: p.status === 'attended' ? p.paid_inr || 0 : 0,
    version: (prior?.version || 0) + 1,
  };
  const a = prior
    ? await db.update('appointments', prior.id, row)
    : await db.insert('appointments', {
        ...row,
        tenant_id: t.id,
        service: p.service,
        contact_id: cid,
        request_key: p.request_key,
        call_id: p.call_id,
        origin: p.call_id ? 'call' : 'staff',
      });
  await db.insert('reception_jobs', {
    tenant_id: t.id,
    appointment_id: a.id,
    version: a.version,
    kind: 'desk_' + p.status,
    job_key: a.id + ':' + a.version,
    status: 'open',
  });
  return a;
}
