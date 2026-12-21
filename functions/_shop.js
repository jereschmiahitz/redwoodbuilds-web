// Shared code for the shop Functions (functions/api/shop/*). Not a route: it exports no handlers.
//
// How the shop works:
//   1. /api/shop/products reads the products in the Printful store (names, colors, sizes, prices, mockups).
//   2. /api/shop/checkout checks the cart against those prices and opens a Stripe Checkout page.
//   3. Stripe calls /api/shop/webhook after payment; it sends the order to Printful, which prints and ships it.
//
// Settings (Cloudflare Pages > Settings > Variables and secrets): see docs/shop.md.

export const json = (o, status = 200, extra = {}) =>
  new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...extra } });

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Printful ----------

const PF = 'https://api.printful.com';

export async function printful(env, path, init = {}) {
  const headers = { Authorization: `Bearer ${env.PRINTFUL_API_KEY}`, 'Content-Type': 'application/json' };
  if (env.PRINTFUL_STORE_ID) headers['X-PF-Store-Id'] = env.PRINTFUL_STORE_ID;
  const r = await fetch(PF + path, { ...init, headers: { ...headers, ...(init.headers || {}) } });
  let body = null;
  try { body = await r.json(); } catch { /* not JSON */ }
  return { ok: r.ok, status: r.status, body };
}

// "Redwood Crewneck / Black / L" -> { color: "Black", size: "L" } when Printful leaves size/color empty.
function split(name) {
  const p = String(name || '').split(' / ').map((s) => s.trim());
  return p.length >= 3 ? { color: p[p.length - 2], size: p[p.length - 1] } : p.length === 2 ? { color: '', size: p[1] } : { color: '', size: '' };
}

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', 'XXL', '3XL', 'XXXL', '4XL', '5XL'];
const sizeRank = (s) => { const i = SIZE_ORDER.indexOf(String(s).toUpperCase()); return i < 0 ? 99 : i; };

// Turns one Printful store product into what the shop page needs.
export function shapeProduct(d) {
  const sp = d.sync_product || {};
  const variants = (d.sync_variants || [])
    .filter((v) => !v.is_ignored && v.synced !== false && v.availability_status !== 'discontinued')
    .map((v) => {
      const guess = split(v.name);
      const preview = (v.files || []).find((f) => f.type === 'preview');
      const price = Math.round(parseFloat(v.retail_price) * 100);
      return {
        id: v.id,
        color: v.color || guess.color,
        size: v.size || guess.size,
        price,
        currency: String(v.currency || 'USD').toLowerCase(),
        image: (preview && (preview.preview_url || preview.thumbnail_url)) || (v.product && v.product.image) || sp.thumbnail_url || '',
        soldOut: v.availability_status === 'temporary_out_of_stock' || v.availability_status === 'out_of_stock',
      };
    })
    .filter((v) => Number.isFinite(v.price) && v.price > 0)
    .sort((a, b) => a.color.localeCompare(b.color) || sizeRank(a.size) - sizeRank(b.size));
  if (!variants.length) return null;
  return {
    id: sp.id,
    name: sp.name,
    image: sp.thumbnail_url || variants[0].image,
    priceFrom: Math.min(...variants.map((v) => v.price)),
    currency: variants[0].currency,
    variants,
  };
}

// Every product in the Printful store, cached for 10 minutes so the page stays quick.
export async function catalog(env, ctx) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request('https://shop-cache.internal/catalog-v1');
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }

  const list = await printful(env, '/store/products?limit=100');
  if (!list.ok) throw new Error(`Printful products ${list.status}: ${JSON.stringify(list.body && list.body.error)}`);
  const ids = (list.body.result || []).filter((p) => p.synced > 0 || p.variants > 0).map((p) => p.id);
  const details = await Promise.all(ids.map((id) => printful(env, `/store/products/${id}`)));
  const products = details.filter((d) => d.ok).map((d) => shapeProduct(d.body.result)).filter(Boolean);
  const data = { demo: false, products };

  if (cache) {
    const res = new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=600' } });
    const p = cache.put(key, res);
    if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p;
  }
  return data;
}

// Shown on the shop page until PRINTFUL_API_KEY is set, so the page can be checked. Checkout stays off.
export const DEMO = {
  demo: true,
  products: [
    { id: 1, name: 'Redwood Builds Crewneck', image: '/img/shop/demo-crew-maroon.svg', priceFrom: 4500, currency: 'usd',
      variants: ['S', 'M', 'L', 'XL', '2XL'].flatMap((s, i) => [
        { id: 100 + i, color: 'Maroon', size: s, price: s === '2XL' ? 4700 : 4500, currency: 'usd', image: '/img/shop/demo-crew-maroon.svg' },
        { id: 110 + i, color: 'Charcoal', size: s, price: s === '2XL' ? 4700 : 4500, currency: 'usd', image: '/img/shop/demo-crew-charcoal.svg' },
      ]) },
    { id: 2, name: 'Redwood Builds Hoodie', image: '/img/shop/demo-hood-charcoal.svg', priceFrom: 5200, currency: 'usd',
      variants: ['S', 'M', 'L', 'XL', '2XL'].flatMap((s, i) => [
        { id: 200 + i, color: 'Charcoal', size: s, price: s === '2XL' ? 5400 : 5200, currency: 'usd', image: '/img/shop/demo-hood-charcoal.svg' },
        { id: 210 + i, color: 'Sand', size: s, price: s === '2XL' ? 5400 : 5200, currency: 'usd', image: '/img/shop/demo-hood-sand.svg' },
      ]) },
  ],
};

// ---------- Stripe ----------

// Stripe takes form-encoded bodies with keys like line_items[0][price_data][currency].
export function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

export async function stripe(env, path, params, method = 'POST') {
  const r = await fetch('https://api.stripe.com/v1' + path, {
    method,
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : form(params || {}),
  });
  let body = null;
  try { body = await r.json(); } catch { /* not JSON */ }
  return { ok: r.ok, status: r.status, body };
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Checks the Stripe-Signature header (HMAC-SHA256 of "timestamp.body" with the webhook signing secret).
export async function verifyStripe(raw, header, secret, toleranceSec = 300, now = Date.now()) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > toleranceSec) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${raw}`)));
  return sigs.some((s) => s.length === mac.length && [...s].every((c, i) => c === mac[i]));
}
