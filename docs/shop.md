# Shop (Printful sweatshirts)

The shop page (`/shop`) lists the products in the Redwood Builds **Printful** store. Customers pick a color,
size and quantity, pay on a **Stripe** Checkout page, and the order goes to Printful automatically.
Printful prints and ships it. No inventory, no plugin, no monthly shop fee.

```
shop page  ->  /api/shop/products   reads the Printful store (cached 10 min)
cart       ->  /api/shop/checkout   checks prices with Printful, opens Stripe Checkout
Stripe     ->  /api/shop/webhook    after payment: makes the Printful order, emails Redwood Builds
thank-you  ->  /api/shop/summary    shows the buyer's first name
```

Code: `site/shop.html`, `site/shop-thanks.html`, `site/js/shop.js`, `functions/_shop.js`, `functions/api/shop/`.

Until `PRINTFUL_API_KEY` is set, the page shows sample sweatshirts and checkout is off, so it can be
checked safely.

## Set up

### 1. Printful store
1. In Printful: **Stores** -> **Add store** -> **Manual order platform / API** (name it "Redwood Builds website").
2. Add the sweatshirts to that store (Product templates -> Add to store), with the **retail price** you want
   customers to pay. Those prices are what the website charges.
3. **Developers** (developers.printful.com) -> **Your tokens** -> create a private token with access to that
   store, scopes: orders, store products (view and manage). Copy it.
   If the token covers the whole account rather than one store, also note the store id.

### 2. Stripe
1. Stripe dashboard -> **Developers** -> **API keys**: copy the **Secret key** (`sk_live_...`; use `sk_test_...` to try it first).
2. **Developers** -> **Webhooks** -> **Add endpoint**: `https://www.redwood-builds.com/api/shop/webhook`,
   events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy the **Signing secret** (`whsec_...`).

### 3. Cloudflare Pages settings
Pages project **redwoodbuilds-web** -> **Settings** -> **Variables and secrets** (Production; also Preview to test a branch):

| Name | Type | Value |
|---|---|---|
| `PRINTFUL_API_KEY` | Secret | Printful private token |
| `PRINTFUL_STORE_ID` | Text | only if the token covers more than one store |
| `STRIPE_SECRET_KEY` | Secret | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Secret | Stripe webhook signing secret |
| `SHOP_SHIPPING_CENTS` | Text | flat shipping per order in cents, default `800` ($8) |
| `SHOP_COUNTRIES` | Text | where you ship, default `US` (e.g. `US,CA`) |
| `SHOP_AUTO_CONFIRM` | Text | leave unset: paid orders go straight to Printful and print right away. `0` = orders wait as drafts in Printful until you confirm them |
| `SHOP_STRIPE_TAX` | Text | `1` = Stripe adds sales tax (turn on Stripe Tax first) |
| `SHOP_NOTIFY_TO` | Text | who gets the "new order" email, default `jeremiah@redwood-builds.com` (uses the existing `RESEND_API_KEY`) |

Redeploy after changing them.

### 4. Test (on the preview first)
Put the Stripe **test** keys (`sk_test_...`) and the Printful token under the **Preview** environment in step 3.
In Stripe **test mode**, add a webhook endpoint for the preview:
`https://shop.redwoodbuilds-web-9rc.pages.dev/api/shop/webhook` (same two events), and put its signing secret
in `STRIPE_WEBHOOK_SECRET` under Preview. Redeploy the `shop` branch, open
`https://shop.redwoodbuilds-web-9rc.pages.dev/shop`, and with the test keys buy one item with card `4242 4242 4242 4242`. Test orders are never confirmed, so
a **draft** order should appear in Printful -> Orders (nothing is printed or charged) and an email should arrive.
Delete that draft in Printful. Going live then means the live keys and the live webhook from steps 2 and 3 under **Production**. From then on, paid orders print automatically.

## Day to day
- New product or price change: do it in Printful. The site picks it up within about 10 minutes.
- Each paid order goes straight to Printful, which charges its cost to the card on the Printful account,
  prints it and ships it. Nothing to click. If Printful ever refuses an order, the order email says so.
- Refunds: in Stripe. Cancel the Printful order too if it isn't printed yet.
