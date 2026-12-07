// server/services/integrations/msg91.js — SMS + WhatsApp for India (DLT & template-backed)
import { config, isReal } from '../../config.js';

export async function sendSms({ to, message }) {
  if (isReal('msg91')) {
    const res = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authkey: config.msg91.key },
      body: JSON.stringify({ sender: config.msg91.sender, short_url: '0', mobiles: normalize(to), message }),
    });
    if (!res.ok) throw new Error(`MSG91 SMS error ${res.status}`);
    const data = await res.json().catch(() => ({}));
    return { provider: 'msg91', id: data.request_id || `msg91_${Date.now().toString(36)}` };
  }
  console.log(`[mock sms] -> ${to}: ${message}`);
  return { provider: 'mock', id: `sms_${Date.now().toString(36)}` };
}

export async function sendWhatsApp({ to, message, templateName }) {
  const recipient = normalize(to);
  if (isReal('msg91') && config.msg91.whatsappIntegratedNumber && recipient) {
    const res = await fetch('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authkey: config.msg91.key,
      },
      body: JSON.stringify({
        integrated_number: config.msg91.whatsappIntegratedNumber,
        content_type: 'template',
        payload: {
          to: recipient,
          type: 'template',
          template: {
            name: templateName || config.msg91.whatsappTemplate || 'appointment_confirmation',
            language: { code: 'en', policy: 'deterministic' },
            components: [
              {
                type: 'body',
                parameters: [{ type: 'text', text: String(message || '').slice(0, 500) }],
              },
            ],
          },
        },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`MSG91 WhatsApp error ${res.status}: ${errText.slice(0, 200)}`);
    }
    const data = await res.json().catch(() => ({}));
    return { provider: 'msg91', id: data.request_id || data.data?.id || `wa_${Date.now().toString(36)}` };
  }
  console.log(`[mock whatsapp] -> ${to}: ${message}`);
  return { provider: 'mock', id: `wa_${Date.now().toString(36)}` };
}

const normalize = (n) => {
  const digits = String(n || '').replace(/[^\d]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
};
