// Cloudflare Pages Function: POST /api/shop/webhook   (Stripe sends checkout.session.completed here)
// After a paid checkout it sends the order to Printful, which prints and ships it, and emails Redwood Builds.
// Live orders are confirmed in Printful right away, so Printful charges its cost and starts printing.
// Stripe test-mode orders stay drafts in Printful, so a test purchase never prints or costs anything.
// Set SHOP_AUTO_CONFIRM=0 to make every order a draft you confirm by hand in Printful.
import { json, esc, printful, verifyStripe } from '../../_shop.js';

export async function onRequestPost({ request, env }) {
  const raw = await request.text();
  if (!(await verifyStripe(raw, request.headers.get('Stripe-Signature'), env.STRIPE_WEBHOOK_SECRET))) return json({ error: 'bad_signature' }, 400);

  const event = JSON.parse(raw);
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return json({ ok: true, ignored: event.type });
  const s = event.data.object;
  if (s.payment_status !== 'paid') return json({ ok: true, waiting: s.payment_status });

  const ship = (s.collected_information && s.collected_information.shipping_details) || s.shipping_details || {};
  const a = ship.address || {};
  const cust = s.customer_details || {};
  const items = String((s.metadata && s.metadata.cart) || '').split(',').filter(Boolean).map((p) => {
    const [id, qty] = p.split(':').map(Number);
    return { sync_variant_id: id, quantity: qty };
  });
  if (!items.length) { console.error('No cart on session', s.id); return json({ error: 'no_cart' }, 500); }

  // Printful's external_id is limited to 32 characters; the payment id fits and stops a retried webhook
  // from making the same order twice.
  const externalId = (typeof s.payment_intent === 'string' && s.payment_intent) || s.id.slice(-32);
  const order = {
    external_id: externalId,
    shipping: 'STANDARD',
    recipient: {
      name: ship.name || cust.name || '',
      address1: a.line1 || '',
      address2: a.line2 || undefined,
      city: a.city || '',
      state_code: a.state || undefined,
      country_code: a.country || 'US',
      zip: a.postal_code || '',
      email: cust.email || undefined,
      phone: cust.phone || undefined,
    },
    items,
    retail_costs: { currency: String(s.currency || 'usd').toUpperCase(), subtotal: (s.amount_subtotal / 100).toFixed(2), shipping: ((s.total_details && s.total_details.amount_shipping || 0) / 100).toFixed(2), tax: ((s.total_details && s.total_details.amount_tax || 0) / 100).toFixed(2) },
  };
  const confirm = event.livemode === true && env.SHOP_AUTO_CONFIRM !== '0';
  const r = await printful(env, `/orders?confirm=${confirm}`, { method: 'POST', body: JSON.stringify(order) });
  const dup = !r.ok && /external.?id/i.test(JSON.stringify(r.body || '')) && /exist|already|unique/i.test(JSON.stringify(r.body || ''));
  if (!r.ok && !dup) {
    console.error('Printful order failed', r.status, JSON.stringify(r.body));
    await notify(env, s, items, `Printful did not accept this order (${r.status}). Make it by hand in Printful.`);
    return json({ error: 'printful_failed' }, 500); // Stripe will retry
  }
  if (!dup) await notify(env, s, items, confirm ? 'Sent to Printful and confirmed: it is being printed.' : event.livemode ? 'Sent to Printful as a draft: open Printful > Orders and confirm it to start printing.' : 'Test order: sent to Printful as a draft only. Delete it in Printful > Orders.');
  return json({ ok: true, printful: dup ? 'already_sent' : r.body && r.body.result && r.body.result.id });
}

async function notify(env, s, items, status) {
  if (!env.RESEND_API_KEY) return;
  const cust = s.customer_details || {};
  const total = `$${(s.amount_total / 100).toFixed(2)}`;
  const html = `<p><b>New shop order</b> for ${esc(total)} from ${esc(cust.name || '')} (${esc(cust.email || '')}).</p><p>${esc(status)}</p><p>Items (Printful variant id x quantity): ${items.map((i) => `${i.sync_variant_id} x ${i.quantity}`).join(', ')}</p><p style="color:#888">Stripe payment ${esc(s.payment_intent || s.id)}</p>`;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.CONTACT_FROM || 'Redwood Builds website <no-reply@redwood-builds.com>',
        to: [env.SHOP_NOTIFY_TO || env.CONTACT_TO || 'jeremiah@redwood-builds.com'],
        subject: `Shop order: ${total} from ${cust.name || 'a customer'}`,
        html,
      }),
    });
  } catch (e) { console.error('notify', e); }
}
