# redwood-builds.com

The Redwood Builds website, moved off Framer (December 2026). Plain HTML, CSS and a little JavaScript.
No npm packages, no framework.

## Folders

```
site/                 the website
  index.html          Home
  about.html          About
  services.html       Services
  projects.html       Project gallery
  under-construction.html, 404.html
  _partials/          menu (header), contact section, footer and <head> bits shared by every page
  css/site.css        all the styles (colors at the top)
  js/site.js          menu, accordions, fade-ins, count-up numbers, contact form
  img/                photos (WebP), logos, icons
  fonts/              Manrope
functions/api/contact.js   sends the contact form by email (Cloudflare Pages Function + Resend)
functions/api/shop/        the shop: Printful products, Stripe checkout, order to Printful (see docs/shop.md)
scripts/build.sh      builds site/ into dist/
docs/hosting.md       Cloudflare Pages set-up and moving redwood-builds.com off Framer
```

## Build and look at it

```
sh scripts/build.sh            # -> dist/  (what Cloudflare Pages publishes)
PREVIEW=1 node scripts/build.mjs   # -> dist-preview/ with relative links, opens straight from the files
```

The build fills each page's `<!-- @header -->`, `<!-- @contact -->`, `<!-- @footer -->` from `site/_partials/`,
so change the menu or footer once there.

## Changing things

- Text: edit the page's `.html` file in `site/`.
- A new project: copy one `<article class="case">` block in `site/projects.html`; photos go in
  `site/img/projects/` as WebP (about 1600 px wide plus an 800 px `-800` copy).
- Home photo strip: every `.webp` in `site/img/gallery/` is shown in name order.
