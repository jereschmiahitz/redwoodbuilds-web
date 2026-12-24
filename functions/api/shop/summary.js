// Cloudflare Pages Function: GET /api/shop/summary?session_id=cs_...
// Name and total for the thank-you page after checkout. Answers only for paid sessions.
import { json, stripe } from '../../_shop.js';

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('session_id') || '';
  if (!env.STRIPE_SECRET_KEY || !/^cs_[A-Za-z0-9_]+$/.test(id)) return json({ error: 'not_found' }, 404);
  const r = await stripe(env, `/checkout/sessions/${id}`, null, 'GET');
  if (!r.ok || r.body.payment_status !== 'paid') return json({ error: 'not_found' }, 404);
  const c = r.body.customer_details || {};
  return json({ name: (c.name || '').split(' ')[0], email: c.email || '', total: r.body.amount_total, currency: r.body.currency });
}
