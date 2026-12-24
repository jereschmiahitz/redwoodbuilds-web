// Builds site/ into dist/: fills in the shared header, contact section and footer,
// the photo strip and icons, and adds ?v=<checksum> to the CSS and JS links.
// Plain Node, no npm packages. Run: sh scripts/build.sh
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = path.join(root, 'site');
// PREVIEW=1 makes dist-preview/ with relative links (for opening the files without a web server).
const preview = process.env.PREVIEW === '1';
const out = path.join(root, preview ? 'dist-preview' : 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true, filter: (p) => !p.includes(`${path.sep}_partials`) });

const part = (n) => fs.readFileSync(path.join(src, '_partials', n + '.html'), 'utf8').trim();
const hash = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(src, f))).digest('hex').slice(0, 8);
const v = { css: hash('css/site.css'), js: hash('js/site.js'), shop: hash('js/shop.js') };

const arrow = '<span class="ar" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg></span>';
const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/></svg>';
const icons = { fb: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 6H22V2.5h-3.2C15.3 2.5 13.5 4.6 13.5 8v4H10v3.8h3.5V29.5h4V15.8H21l.6-3.8h-4.1V9c0-1.9.6-3 2-3z"/></svg>', ig: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="22" height="22" rx="6.5"/><circle cx="16" cy="16" r="5"/><circle cx="22.2" cy="9.8" r=".6" fill="currentColor"/></svg>', th: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22.6 10.6C21.4 6.9 18.8 5 15.8 5 10.6 5 7.5 9.4 7.5 16s3.1 11 8.3 11c4.4 0 7.7-2.6 7.7-6.3 0-3.2-2.7-5.2-6.6-5.2-3 0-4.9 1.4-4.9 3.4 0 1.9 1.7 3.1 3.8 3.1 3.3 0 5-2.6 5-6.6 0-3.3-1.9-5.4-4.8-5.4-1.6 0-2.9.7-3.7 1.8"/></svg>' };
const shots = fs.readdirSync(path.join(src, 'img/gallery')).filter((f) => f.endsWith('.webp')).sort();
const strip = (hidden) => shots.map((f) => `<img src="/img/gallery/${f}" alt="${hidden ? '' : 'Redwood Builds project photo'}" width="400" height="500" loading="lazy"${hidden ? ' aria-hidden="true"' : ''}>`).join('\n      ');
const gallery = strip(false);

for (const f of fs.readdirSync(out).filter((f) => f.endsWith('.html'))) {
  const p = path.join(out, f);
  let h = fs.readFileSync(p, 'utf8')
    .replace('<!-- @head -->', part('head'))
    .replace('<!-- @header -->', part('header'))
    .replace('<!-- @contact -->', part('contact'))
    .replace('<!-- @footer -->', part('footer'))
    .replace('<!-- @gallery -->', gallery)
    .replaceAll('{{arrow}}', arrow)
    .replace(/\{\{ico_(fb|ig|th)\}\}/g, (m, k) => icons[k])
    .replaceAll('{{star}}', star)
    .replace('/css/site.css"', `/css/site.css?v=${v.css}"`)
    .replace('/js/site.js"', `/js/site.js?v=${v.js}"`)
    .replace('/js/shop.js"', `/js/shop.js?v=${v.shop}"`);
  if (preview) {
    h = h.replace(/(href|src|srcset)="([^"]*)"/g, (m, a, v) => `${a}="${v.replace(/(^|, )\/(?!\/)([^ ",?#]*)/g, (x, pre, p) => {
      if (!p) return pre + 'index.html';
      if (!/\.[a-z0-9]+$/i.test(p)) p += '.html';
      return pre + p;
    })}"`);
  }
  if (/<!-- @|\{\{/.test(h)) throw new Error(`Unfilled placeholder in ${f}`);
  fs.writeFileSync(p, h);
}
console.log(`Built ${fs.readdirSync(out).filter((f) => f.endsWith('.html')).length} pages into ${path.basename(out)}/`);
