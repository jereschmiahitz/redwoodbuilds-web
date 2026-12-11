# Hosting redwood-builds.com on Cloudflare Pages

Today redwood-builds.com is served by Framer. These steps put the new site on Cloudflare Pages first at a
free `*.pages.dev` address to check, and only then move the real address over.

## 1. Make the Pages project (nothing changes for visitors yet)

1. Cloudflare dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Pick the repo **jereschmiahitz/redwoodbuilds-web**, branch **main**.
3. Build settings: Framework preset **None**, Build command `sh scripts/build.sh`, Build output directory `dist`.
4. Save and deploy. You get an address like `redwoodbuilds-web.pages.dev`. Check every page there.

## 2. Contact form email (optional but recommended)

The form sends email through Resend (Redwood's own Resend team, with redwood-builds.com verified as a
sending domain: add Resend's DKIM/SPF records at the DNS host, leave receiving off).
Pages project -> **Settings** -> **Variables and secrets** -> add, for Production:

- `RESEND_API_KEY` (type **Secret**): a Resend API key with "Sending access".
- `CONTACT_TO` (optional): where messages go. Default `jeremiah@redwood-builds.com`.
- `CONTACT_FROM` (optional): default `Redwood Builds website <no-reply@redwood-builds.com>` (needs the
  domain verified in Resend). Replies go straight to the visitor (reply-to is their email).

Redeploy after adding them. Until the key is set, pressing Send opens the visitor's email app with the
message filled in, so no message is lost.

## 3. Move the address (only when you're happy with step 1)

Checked 6 Dec 2026: redwood-builds.com is registered at **Namecheap** (renews Oct 2027) and uses Namecheap's
DNS. Email is **Namecheap Private Email** (MX mx1/mx2.privateemail.com, SPF TXT). Today `@` points at Framer
(A 31.43.160.6 / 31.43.161.6) and `www` is a CNAME to sites.framer.app.

Plan: move the DNS to Cloudflare (as was done for protrade.work), keep every email record, then attach
both addresses to the Pages project.

1. Cloudflare (ProTrade account) -> **Add a domain** -> `redwood-builds.com` -> Free plan. Cloudflare copies the
   existing records. Check that these came across: MX `mx1.privateemail.com` and `mx2.privateemail.com` (10),
   TXT `v=spf1 include:spf.privateemail.com ~all`, any `default._domainkey` / DKIM TXT, and the
   `mail`, `autodiscover`, `autoconfig` records if Namecheap had them (set those to **DNS only**, grey cloud).
2. Delete the two Framer `A` records for `@` and the `www` CNAME to `sites.framer.app`.
3. Pages project -> **Custom domains** -> add `redwood-builds.com`, then `www.redwood-builds.com`. Cloudflare
   makes the records itself.
4. Namecheap -> Domain List -> redwood-builds.com -> **Nameservers: Custom DNS** -> paste Cloudflare's two
   nameservers -> save. It usually switches within an hour (can take up to a day).
5. When Cloudflare says the domain is **Active**, open https://www.redwood-builds.com and https://redwood-builds.com,
   send yourself a test email to check mail still arrives.
6. In Framer, remove the custom domain from the project. The Framer plan is prepaid to about Sept 2027:
   turn off auto-renew so it isn't charged again (moving early doesn't get money back).

The old addresses (`/`, `/about`, `/services`, `/projects`, `/under-construction`) are the same on the new site,
so links and Google results keep working.
