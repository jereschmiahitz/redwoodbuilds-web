# Hosting redwood-builds.com on Cloudflare Pages

Today redwood-builds.com is served by Framer. These steps put the new site on Cloudflare Pages first at a
free `*.pages.dev` address to check, and only then move the real address over.

## 1. Make the Pages project (nothing changes for visitors yet)

1. Cloudflare dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Pick the repo **jereschmiahitz/redwoodbuilds-web**, branch **main**.
3. Build settings: Framework preset **None**, Build command `sh scripts/build.sh`, Build output directory `dist`.
4. Save and deploy. You get an address like `redwoodbuilds-web.pages.dev`. Check every page there.

## 2. Contact form email (optional but recommended)

The form sends email through Resend (the same Resend account ProTrade uses).
Pages project -> **Settings** -> **Variables and secrets** -> add, for Production:

- `RESEND_API_KEY` (type **Secret**): a Resend API key with "Sending access".
- `CONTACT_TO` (optional): where messages go. Default `jeremiah@redwood-builds.com`.
- `CONTACT_FROM` (optional): default `Redwood Builds website <no-reply@protrade.work>`. To send from
  redwood-builds.com instead, verify that domain in Resend first.

Redeploy after adding them. Until the key is set, pressing Send opens the visitor's email app with the
message filled in, so no message is lost.

## 3. Move the address (only when you're happy with step 1)

Where redwood-builds.com's DNS lives decides the steps. Check first: the domain's registrar shows its
nameservers. Keep any email (MX/TXT) records exactly as they are, whatever you change.

- Pages project -> **Custom domains** -> **Set up a custom domain** -> `www.redwood-builds.com`, then again for
  `redwood-builds.com`. Cloudflare shows the records it needs (a CNAME to `<project>.pages.dev`).
- If DNS is at Cloudflare, it adds them for you. If DNS is elsewhere (e.g. the registrar or Framer's
  records), replace Framer's `A`/`CNAME` records for `@` and `www` with the ones Cloudflare shows.
- After it shows **Active**, open the site, then unpublish or remove the custom domain in Framer and
  cancel the Framer plan.

The old addresses (`/`, `/about`, `/services`, `/projects`, `/under-construction`) are the same on the new site,
so links and Google results keep working.
