// server/services/integrations/calcom.js — appointment booking (blueprint Layer 7)
import { config, isReal } from '../../config.js';

export async function bookAppointment({ datetime, service, name, email, phone }) {
  if (isReal('calcom')) {
    try {
      const res = await fetch('https://api.cal.com/v2/bookings', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${config.calcom.key}`, 'cal-api-version': '2024-08-13' },
        body: JSON.stringify({
          start: new Date(datetime).toISOString(),
          attendee: { name: name || 'Caller', email: email || 'caller@example.com', phoneNumber: phone, timeZone: 'Asia/Kolkata' },
          metadata: { service: service || '' },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        return { provider: 'calcom', eventId: data?.data?.uid || data?.uid || null };
      } else {
        console.warn(`[calcom] Booking API returned HTTP ${res.status}. Saving appointment locally.`);
      }
    } catch (err) {
      console.warn(`[calcom] Booking error: ${err.message}. Saving appointment locally.`);
    }
  }
  return { provider: 'local', eventId: `cal_${Date.now().toString(36)}` };
}
