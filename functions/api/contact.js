// Cloudflare Pages Function: POST /api/contact
// Emails the contact form to Redwood Builds through Resend.
// Settings (Cloudflare Pages > Settings > Variables and secrets):
//   RESEND_API_KEY  (secret, required)   CONTACT_TO (optional, default jeremiah@redwood-builds.com)
//   CONTACT_FROM    (optional, default "Redwood Builds website <no-reply@redwood-builds.com>")
// Without RESEND_API_KEY it answers 503 and the page opens the visitor's email app instead.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

export async function onRequestPost({ request, env }) {
  let d;
  try {
    const type = request.headers.get('Content-Type') || '';
    d = type.includes('application/json') ? await request.json() : Object.fromEntries(await request.formData());
  } catch { return json({ error: 'bad_request' }, 400); }

  const name = String(d.name || '').trim().slice(0, 120);
  const email = String(d.email || '').trim().slice(0, 200);
  const phone = String(d.phone || '').trim().slice(0, 40);
  const message = String(d.message || '').trim().slice(0, 5000);
  if (d.website) return json({ ok: true }); // spam trap: bots fill the hidden box
  if (!name || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'missing' }, 400);
  if (!env.RESEND_API_KEY) return json({ error: 'not_set_up' }, 503);

  const html = `<p><b>Name:</b> ${esc(name)}<br><b>Email:</b> ${esc(email)}<br><b>Phone:</b> ${esc(phone || '-')}</p><p>${esc(message).replace(/\n/g, '<br>')}</p><p style="color:#888">Sent from the contact form on redwood-builds.com</p>`;
  const text = `Name: ${name}\nEmail: ${email}\nPhone: ${phone || '-'}\n\n${message}\n\nSent from the contact form on redwood-builds.com`;

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.CONTACT_FROM || 'Redwood Builds website <no-reply@redwood-builds.com>',
      to: [env.CONTACT_TO || 'jeremiah@redwood-builds.com'],
      reply_to: email,
      subject: `Website inquiry from ${name}`,
      html, text,
    }),
  });
  if (!r.ok) return json({ error: 'send_failed' }, 502);
  return json({ ok: true });
}
