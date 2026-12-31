import { mobile } from './booking.js';

// One-way, owner-initiated export. No transcript, notes, diagnosis, KYC or address.
export function crmRequest(target, credentials, contact) {
  const number = mobile(contact.phone);
  if (!number || !credentials) throw Error('Account or contact not configured');
  const name = String(contact.name || 'Enquiry').slice(0, 80);
  const headers = { 'content-type': 'application/json' };
  let url, body;
  if (target === 'sheets' && credentials.token && /^[\w-]+$/.test(credentials.sheetId || '')) {
    url =
      'https://sheets.googleapis.com/v4/spreadsheets/' +
      credentials.sheetId +
      '/values/Leads!A:C:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS';
    headers.authorization = 'Bearer ' + credentials.token;
    body = { values: [[contact.id, name, number]] };
  } else if (target === 'zoho' && credentials.token) {
    url = 'https://www.zohoapis.in/crm/v8/Leads/upsert';
    headers.authorization = 'Zoho-oauthtoken ' + credentials.token;
    body = { data: [{ Last_Name: name, Phone: '+' + number }], duplicate_check_fields: ['Phone'], trigger: [] };
  } else if (
    target === 'leadsquared' &&
    credentials.access &&
    credentials.secret &&
    /^api(?:-[a-z0-9-]+)?\.leadsquared\.com$/.test(credentials.host)
  ) {
    url = 'https://' + credentials.host + '/v2/LeadManagement.svc/Lead.Capture';
    headers['x-LSQ-AccessKey'] = credentials.access;
    headers['x-LSQ-SecretKey'] = credentials.secret;
    body = [
      { Attribute: 'SearchBy', Value: 'Phone' },
      { Attribute: 'Phone', Value: '+' + number },
      { Attribute: 'FirstName', Value: name },
    ];
  } else throw Error('Unsupported CRM or credentials');
  return [
    url,
    {
      headers,
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify(body),
    },
  ];
}
export async function exportContact(target, credentials, contact, post = fetch) {
  const r = await post(...crmRequest(target, credentials, contact));
  if (!r.ok) return false;
  const d = await r.json();
  return target === 'zoho'
    ? d.data?.[0]?.status === 'success'
    : target === 'sheets'
      ? d.updates?.updatedRows === 1
      : d.Status === 'Success';
}
