// Cloudflare Pages Function: POST /api/shop/checkout   body: { items: [{ id: <Printful sync variant id>, qty }] }
// Checks the cart against the live Printful prices (never trusts prices from the browser) and
// answers { url } for a Stripe Checkout page that collects the shipping address and payment.
import { json, catalog, stripe } from '../../_shop.js';

const MAX_QTY = 10;

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.PRINTFUL_API_KEY || !env.STRIPE_SECRET_KEY) return json({ error: 'not_set_up' }, 503);

  let items;
  try { ({ items } = await request.json()); } catch { return json({ error: 'bad_request' }, 400); }
  if (!Array.isArray(items) || !items.length || items.length > 20) return json({ error: 'bad_cart' }, 400);

  let data;
  try { data = await catalog(env, { waitUntil }); } catch (e) { console.error(e); return json({ error: 'printful_unavailable' }, 502); }
  const byId = new Map();
  for (const p of data.products) for (const v of p.variants) byId.set(v.id, { p, v });

  const lines = [];
  for (const it of items) {
    const hit = byId.get(Number(it.id));
    const qty = Math.floor(Number(it.qty));
    if (!hit || hit.v.soldOut || !(qty >= 1 && qty <= MAX_QTY)) return json({ error: 'bad_item', id: it.id }, 400);
    lines.push({ ...hit, qty });
  }
  const currency = lines[0].v.currency;
  if (lines.some((l) => l.v.currency !== currency)) return json({ error: 'mixed_currency' }, 400);

  const origin = new URL(request.url).origin;
  const shipping = Number.isFinite(parseInt(env.SHOP_SHIPPING_CENTS, 10)) ? parseInt(env.SHOP_SHIPPING_CENTS, 10) : 800;
  const countries = String(env.SHOP_COUNTRIES || 'US').split(',').map((c) => c.trim().toUpperCase()).filter(Boolean);
  const cart = lines.map((l) => `${l.v.id}:${l.qty}`).join(',');
  if (cart.length > 500) return json({ error: 'bad_cart' }, 400);

  const params = {
    mode: 'payment',
    success_url: `${origin}/shop-thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/shop`,
    line_items: lines.map((l) => ({
      quantity: l.qty,
      price_data: {
        currency,
        unit_amount: l.v.price,
        product_data: {
          name: l.p.name,
          description: [l.v.color, l.v.size && `Size ${l.v.size}`].filter(Boolean).join(', ') || undefined,
          images: /^https:\/\//.test(l.v.image) ? [l.v.image] : undefined,
        },
      },
    })),
    shipping_address_collection: { allowed_countries: countries },
    shipping_options: [{ shipping_rate_data: { type: 'fixed_amount', display_name: 'Standard shipping', fixed_amount: { amount: shipping, currency } } }],
    phone_number_collection: { enabled: true },
    metadata: { cart, source: 'redwood-builds.com shop' },
    payment_intent_data: { metadata: { cart } },
  };
  if (env.SHOP_STRIPE_TAX === '1') params.automatic_tax = { enabled: true };

  const r = await stripe(env, '/checkout/sessions', params);
  if (!r.ok) { console.error('Stripe', r.status, JSON.stringify(r.body)); return json({ error: 'checkout_failed' }, 502); }
  return json({ url: r.body.url });
}
