export function formatIndianPhone(phone) {
  if (!phone) return '';
  const cleaned = String(phone).replace(/[\s\-()]/g, '').trim();
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return cleaned;
}

export async function sendOrderSMS({ phone, orderId, total }) {
  const apiKey = import.meta.env.VITE_TEXTBEE_API_KEY;
  const deviceId = import.meta.env.VITE_TEXTBEE_DEVICE_ID;

  if (!apiKey || !deviceId) {
    console.warn('TextBee SMS skipped: VITE_TEXTBEE_API_KEY or VITE_TEXTBEE_DEVICE_ID is missing.');
    return { ok: false, skipped: true, phone: '' };
  }

  const formattedPhone = formatIndianPhone(phone);
  if (!formattedPhone) {
    console.warn('TextBee SMS skipped: customer phone number is missing.');
    return { ok: false, skipped: true, phone: '' };
  }

  const message = `AquaPure: Order #${orderId} confirmed! Total: Rs.${total}. Thank you for your order!`;

  try {
    const response = await fetch(
      `https://api.textbee.dev/api/v1/gateway/devices/${deviceId}/send-sms`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          recipients: [formattedPhone],
          message,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.warn(`TextBee SMS request failed (${response.status}):`, errorText);
      return { ok: false, skipped: false, phone: formattedPhone };
    }

    console.log(`TextBee SMS sent successfully to ${formattedPhone} for order #${orderId}.`);
    return { ok: true, skipped: false, phone: formattedPhone };
  } catch (err) {
    console.warn('TextBee SMS error (handled safely):', err);
    return { ok: false, skipped: false, phone: formattedPhone };
  }
}
