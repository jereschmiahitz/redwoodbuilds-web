// Cloudflare Pages Function: GET /api/shop/products
// The products in the Printful store, for the shop page. Until PRINTFUL_API_KEY is set it returns
// sample products marked demo: true, so the page can be checked before the store is connected.
import { json, catalog, DEMO } from '../../_shop.js';

export async function onRequestGet({ env, waitUntil }) {
  if (!env.PRINTFUL_API_KEY) return json(DEMO);
  try {
    const data = await catalog(env, { waitUntil });
    return json(data, 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (e) {
    console.error(e);
    return json({ error: 'printful_unavailable' }, 502);
  }
}
