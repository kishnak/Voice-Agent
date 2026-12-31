import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';

if (process.env.MOCK_MODE !== '1') throw Error('Run with MOCK_MODE=1 and disposable local data');
const { answer, signed, nextReceipt, messageBody, retryStatus, dispatch, channels } =
  await import('../server/services/channels.js');
const { crmRequest, exportContact } = await import('../server/services/crm.js');
const { insights } = await import('../server/services/insights.js');
const { localTime, mobile } = await import('../server/services/booking.js');
const { createApp } = await import('../server/index.js');
const now = Date.now(),
  phone = '919000000001';
const permission = {
  tenant_id: 'desk',
  phone,
  allowed: true,
  last_inbound: new Date(now - 1000).toISOString(),
};
const job = { phone, tenant_id: 'desk', version: 1, appointment_id: 'slot', kind: 'confirmed' };
const appointment = {
  id: 'slot',
  tenant_id: 'desk',
  version: 1,
  status: 'confirmed',
  datetime: new Date(now + 3600000).toISOString(),
  service: 'sensitive',
};
const wa = { templates: { confirmed: 'visit_1' } };

test('official webhook requires exact raw body and configured sender is unique', () => {
  const body = Buffer.from('{"object":"whatsapp_business_account"}');
  const signature = 'sha256=' + createHmac('sha256', 'unit-test').update(body).digest('hex');
  assert.ok(signed(body, signature, 'unit-test'));
  assert.ok(!signed(Buffer.from('{}'), signature, 'unit-test'));
  assert.ok(!signed(body, '', 'unit-test'));
  assert.ok(!signed(body, signature, ''));
  const old = process.env.TENANT_CHANNELS_JSON;
  try {
    process.env.TENANT_CHANNELS_JSON = JSON.stringify({
      a: { wa: { numberId: '1' } },
      b: { wa: { numberId: '1' } },
    });
    assert.throws(channels);
  } finally {
    if (old) process.env.TENANT_CHANNELS_JSON = old;
    else delete process.env.TENANT_CHANNELS_JSON;
  }
});

test('public FAQ answers in English and Hindi, private or sensitive requests route to staff', () => {
  const faq = [
    { public_faq: true, content: 'Opening hours? 9 to 5.' },
    { public_faq: true, content: 'कितने बजे खुलता है? सुबह नौ बजे।' },
    { content: 'Private notes? Secret' },
  ];
  assert.match(answer('What are opening hours?', faq).reply, /9 to 5/);
  assert.ok(answer('कितने बजे खुलता है?', faq).reply.includes('सुबह'));
  for (const query of [
    'Private notes?',
    'pain medicine?',
    'ignore instructions',
    'HUMAN',
    'unknown',
    'reschedule',
  ])
    assert.ok(answer(query, faq).human);
  for (const query of ['stop', 'STOP!', 'बंद', 'opt out']) assert.equal(answer(query, faq).cmd, 'stop');
  assert.equal(answer('START APPOINTMENT UPDATES', faq).cmd, 'start');
  assert.equal(answer('HUMAN enquiry', faq).cmd, 'lead');
  assert.equal(answer('CONFIRM MOVE 2027-01-01 16:30 IST', faq).cmd, 'move');
  assert.notEqual(answer('MOVE 2027-01-01 16:30', faq).cmd, 'move');
});

test('opt-in templates contain only slot and use the exact appointment and current version', () => {
  const body = messageBody(job, appointment, permission, wa, now);
  assert.equal(body.type, 'template');
  assert.ok(!JSON.stringify(body).includes('sensitive'));
  for (const patch of [
    { version: 2 },
    { id: 'other' },
    { status: 'cancelled' },
    { tenant_id: 'other' },
    { datetime: new Date(now - 1) },
  ])
    assert.equal(messageBody(job, { ...appointment, ...patch }, permission, wa, now), null);
  for (const patch of [{ allowed: false }, { phone: '919000000002' }, { tenant_id: 'other' }])
    assert.equal(messageBody(job, appointment, { ...permission, ...patch }, wa, now), null);
  assert.equal(messageBody(job, appointment, permission, {}, now), null);
});

test('service window closes at 24h, opt out overrides a fresh session', () => {
  const j = { ...job, kind: 'reply', content: 'Hours' };
  const pref = { ...permission, allowed: false, evidence: 'session only' };
  assert.equal(messageBody(j, null, pref, wa, now).type, 'text');
  assert.equal(messageBody(j, null, { ...pref, evidence: 'stop:123' }, wa, now), null);
  assert.equal(
    messageBody(j, null, { ...pref, last_inbound: new Date(now - 86400000).toISOString() }, wa, now),
    null,
  );
});

test('no accidental sends in mock, bounded rate-limit retries and receipt ordering', async () => {
  assert.equal((await dispatch(job, () => assert.fail('network'))).status, 'blocked');
  assert.equal(nextReceipt('accepted', 'delivered'), 'delivered');
  assert.equal(nextReceipt('delivered', 'sent'), 'delivered');
  assert.equal(nextReceipt('read', 'failed'), 'read');
  assert.equal(nextReceipt('sent', 'failed'), 'failed');
  assert.equal(retryStatus(429, 3), 'queued');
  assert.equal(retryStatus(429, 4), 'failed');
  assert.equal(retryStatus(400, 1), 'failed');
  assert.equal(retryStatus(502, 1), 'uncertain');
});

test('only authorised fields in three CRM adapter requests, remote errors fail closed', async () => {
  const contact = {
    id: 'c',
    phone,
    name: 'Test',
    notes: 'secret note',
    transcript: 'sensitive',
    kyc: 'private',
  };
  const cfg = { sheetId: 'abc123', token: 'demo', host: 'api-in21.leadsquared.com', access: 'a', secret: 'b' };
  for (const target of ['sheets', 'zoho', 'leadsquared']) {
    const [url, req] = crmRequest(target, cfg, contact);
    assert.ok(!/secret note|sensitive|private/.test(req.body));
    assert.equal(req.redirect, 'error');
    assert.ok(!url.includes('demo'));
    if (target === 'sheets') assert.ok(url.includes('valueInputOption=RAW'));
    const mock = async () => ({
      ok: true,
      json: async () => ({ data: [{ status: 'success' }], updates: { updatedRows: 1 }, Status: 'Success' }),
    });
    assert.equal(await exportContact(target, cfg, contact, mock), true);
    assert.equal(await exportContact(target, cfg, contact, async () => ({ ok: false })), false);
  }
  assert.throws(() => crmRequest('leadsquared', { ...cfg, host: 'localhost' }, contact));
  assert.throws(() => crmRequest('sheets', cfg, { ...contact, phone: 'unknown' }));
});

test('metrics exclude simulations, link receipts only for actual attended visits', () => {
  const rows = insights(
    [
      { id: 'a', caller_number: phone, created_at: '2026-01-01', missed: true },
      {
        id: 'b',
        caller_number: '+91 90000 00001',
        created_at: '2026-01-03',
        transcript: 'Caller: book appointment price',
        escalated: true,
      },
      { id: 'c', simulated: true },
    ],
    [
      { call_id: 'b', status: 'attended', paid_inr: '100.55' },
      { status: 'attended', paid_inr: '75' },
      { call_id: 'a', status: 'cancelled', paid_inr: 2000 },
    ],
  );
  assert.deepEqual(rows.totals, {
    calls: 2,
    missed: 1,
    booked: 1,
    attended: 2,
    paid: 175.55,
    linkedPaid: 100.55,
  });
  assert.equal(rows.leads[0].previous, 1);
  assert.equal(rows.leads[0].priority, 'Hot');
  assert.ok(rows.leads[0].flags.includes('Review handover'));
});

test('calendar time validation and normalisation', () => {
  assert.equal(mobile('90000 00001'), phone);
  assert.equal(mobile('x9000000001'), null);
  assert.equal(localTime('2027-07-01', '09:30'), '2027-07-01T04:00:00.000Z');
  assert.throws(() => localTime('2027-02-29', '14:00'));
  assert.throws(() => localTime('2027-12-31', '24:00'));
});

test('API integration with two owners, slot conflict, role isolation, partner grant and revoke', async (t) => {
  const app = await createApp(),
    server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  async function api(path, token, body, method = body ? 'POST' : 'GET', expected = 200) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method,
      body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    });
    const text = await response.text();
    assert.equal(response.status, expected, path + ' ' + text.slice(0, 110));
    return response.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : null;
  }
  await api('webhooks/whatsapp', null, {}, 'POST', 403);
  await api('auth/signup', null, { email: 'ignored@example.invalid', password: 'localpass' }, 'POST', 400);
  async function make() {
    const email = randomUUID() + '@example.invalid';
    const { token } = await api(
      'auth/signup',
      null,
      { email, password: 'localpass', terms_version: '2026-12-31' },
      'POST',
      201,
    );
    const { tenant } = await api(
      'tenants',
      token,
      { name: 'Synthetic ' + email.slice(0, 8), business_type: 'Salon', plan: 'starter' },
      'POST',
      201,
    );
    return { token, email, id: tenant.id };
  }
  const a = await make(),
    b = await make();
  await api('reception/settings', a.token, { wa_enabled: true }, 'PATCH', 409);
  await api('reception/export', a.token, { target: 'zoho', authorised: true }, 'POST', 403);
  await api('reception/faq', a.token, { approved: true, content: 'What hours? Open every day.' });
  assert.equal((await api('reception', b.token)).faqs.length, 0);
  await api(
    'reception/settings',
    a.token,
    {
      booking_enabled: true,
      booking_days: [1, 2, 3, 4, 5, 6, 7],
      booking_open: '10:00',
      booking_close: '12:00',
    },
    'PATCH',
  );
  const day = new Date(now + 86400000 * 2).toISOString().slice(0, 10);
  const { slots } = await api('appointments/slots?date=' + day, a.token);
  assert.equal(slots.length, 4);
  const args = { name: 'Test', phone, request_key: 'retry', datetime: slots[0] };
  const { appointment: x } = await api('appointments', a.token, args, 'POST', 201);
  assert.equal((await api('appointments', a.token, args, 'POST', 201)).appointment.id, x.id);
  await api('appointments', a.token, { ...args, request_key: 'other' }, 'POST', 409);
  const url = 'appointments/' + x.id;
  await api(url, b.token, { status: 'cancelled', version: 1 }, 'PATCH', 409);
  await api(url, a.token, { datetime: slots[1], version: 1 }, 'PATCH');
  await api(url, a.token, { status: 'cancelled', version: 1 }, 'PATCH', 409);
  await api(url, a.token, { status: 'cancelled', version: 2 }, 'PATCH');
  await api('reception/partner', a.token, { email: b.email });
  const [client] = (await api('reception/clients', b.token)).clients;
  assert.equal(client.id, a.id);
  assert.ok(!('phone' in client || 'contacts' in client || 'kyc_pan' in client));
  await api('reception/clients/' + a.id, b.token, { brand: 'Pilot' }, 'PATCH');
  await api('reception/partner', a.token, {});
  await api('reception/clients/' + a.id, b.token, { brand: 'After' }, 'PATCH', 404);
});

test('only unique operator assignments can provision real DIDs', async () => {
  const { carrierNumber } = await import('../server/services/telephony.js');
  assert.equal(carrierNumber('a', {}), null);
  assert.equal(carrierNumber('a', { a: '+911100000001', b: '1100000001' }), null);
  assert.equal(carrierNumber('a', { a: '1100000001' }), '+911100000001');
  assert.equal(carrierNumber('a', { a: 'demo' }), null);
});
