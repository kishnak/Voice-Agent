// server/services/integrations/resend.js — transactional email (blueprint Layer 7)
import { config, isReal } from '../../config.js';

export async function sendEmail({ to, subject, text, html }) {
  if (isReal('resend')) {
    try {
      const recipient = to.endsWith('@example.com') ? 'delivered@resend.dev' : to;
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${config.resend.key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: config.resend.from,
          to: [recipient],
          subject,
          text: text || '',
          html: html || `<pre style="font:14px/1.5 -apple-system,system-ui,sans-serif;white-space:pre-wrap">${text || ''}</pre>`,
        }),
      });
      if (!res.ok) {
        console.warn(`[resend] Warning ${res.status}: ${await res.text().catch(() => '')}`);
        return { provider: 'resend', id: null };
      }
      const data = await res.json();
      return { provider: 'resend', id: data.id };
    } catch (err) {
      console.warn(`[resend] Error: ${err.message}`);
      return { provider: 'resend', id: null };
    }
  }
  console.log(`[mock email] -> ${to} | ${subject}`);
  return { provider: 'mock', id: `email_${Date.now().toString(36)}` };
}
