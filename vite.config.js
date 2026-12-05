import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { P } from './products.js';
import { S } from './site.js';
import { T } from './i18n.js';
import { SLUGS } from './slugs.js';

const ROOT = '/mellifera-app/';
const SITE = 'https://mellifera-chemicals.github.io' + ROOT;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const YEARS = new Date().getFullYear() - 1998;
const TODAY = new Date().toISOString().slice(0, 10);
const PHONE = '+201122058481';
const WA = 'https://wa.me/201122058481';
const MAIL = 'melliferachemicals@gmail.com';
const out = (f, c) => { mkdirSync(f.split('/').slice(0, -1).join('/') || '.', { recursive: true }); writeFileSync(f, c); };
const fy = (s) => String(s).replace(/\{Y\}/g, YEARS.toLocaleString('ar-EG'));

// Server-rendered fallback content. The React app replaces it as soon as it loads;
// crawlers and no-JS visitors get the same text and links in the HTML itself.
function homeBody() {
  const s = S.ar, pr = P.ar, t = T.ar;
  const items = pr.items.map((x, i) => `<li><a href="${ROOT}product/${SLUGS[i]}/">${esc(x.n)}</a>: ${esc(x.d)}</li>`).join('\n');
  const vals = s.values.map(([a, b]) => `<h3>${esc(a)}</h3><p>${esc(b)}</p>`).join('');
  const how = s.how.map(([n, a, b]) => `<li><h3>${esc(a)}</h3><p>${esc(b)}</p></li>`).join('');
  return `<div class="site">
<header><a href="${ROOT}">${esc(t.name)}</a></header>
<main>
<h1>${esc(t.name)}</h1>
<p>${esc(t.tag)}</p>
<p>${esc(fy(s.intro))}</p>
<h2>${esc(s.aboutTitle)}</h2>
<p>${esc(fy(s.about[0]))}</p>
<p>${esc(fy(s.about[1]))}</p>
${vals}
<h2>${esc(t.fieldsTitle)}</h2>
<ul>${t.fields.map((x) => `<li><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></li>`).join('')}</ul>
<h2>${esc(pr.title)}</h2>
<p>${esc(pr.sub)}</p>
<ul>
${items}
</ul>
<p>الأسعار حسب سعر السوق وقت الطلب. نرد على طلبات الأسعار خلال أقل من يومي عمل.</p>
<h2>${esc(s.howTitle)}</h2>
<ol>${how}</ol>
<h2>${esc(t.contactTitle)}</h2>
<ul>
<li>${esc(t.rows[0][0])}: ${esc(t.rows[0][1])}</li>
<li>${esc(t.rows[1][0])}: <a href="tel:${PHONE}">${esc(t.rows[1][1])}</a></li>
<li>واتساب: <a href="${WA}">${esc(t.rows[1][1])}</a></li>
<li>البريد الإلكتروني: <a href="mailto:${MAIL}">${MAIL}</a></li>
</ul>
<p><a href="${ROOT}#/login">تسجيل الدخول</a></p>
</main>
</div>`;
}

function productBody(i) {
  const a = P.ar.items[i], e = P.en.items[i], t = T.ar;
  const others = P.ar.items.map((y, j) => (j === i ? '' : `<li><a href="${ROOT}product/${SLUGS[j]}/">${esc(y.n)}</a></li>`)).join('');
  const row = (h, p) => (p ? `<h2>${h}</h2><p>${esc(p)}</p>` : '');
  return `<div class="site">
<header><a href="${ROOT}">${esc(t.name)}</a></header>
<main>
<nav aria-label="breadcrumb"><a href="${ROOT}">الرئيسية</a> / <a href="${ROOT}#products">${esc(P.ar.title)}</a> / <span>${esc(a.n)}</span></nav>
<h1>${esc(a.n)} - ${esc(e.n)}</h1>
${a.f ? `<p>${esc(a.f)}</p>` : ''}
<p>${esc(a.d)}</p>
${row('نبذة عامة', e.d)}
${row('الاستخدامات', a.u)}
${row('الشكل', a.s)}
${row('العبوات', a.p)}
${row('ملاحظات التداول', a.h)}
<p>السعر حسب سعر السوق وقت الطلب. <a href="${WA}">اطلب عرض سعر على واتساب</a>.</p>
<h2>منتجات أخرى</h2>
<ul>${others}</ul>
<p><a href="${ROOT}">كل المنتجات</a></p>
</main>
</div>`;
}

function seoFiles() {
  return {
    name: 'seo-files',
    closeBundle() {
      const n = P.ar.items.length;

      // robots.txt (the crawler only reads the one at the domain root, which belongs to
      // GitHub Pages; this one documents the sitemap for anyone who looks).
      out('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);

      // sitemap.xml
      const urls = [SITE, ...SLUGS.map((s) => `${SITE}product/${s}/`)];
      out('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `<url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`)
        .join('\n')}\n</urlset>\n`);

      // llms.txt — plain-language map of the site for AI assistants
      const prodLines = P.ar.items.map((x, i) => `- [${x.n} (${P.en.items[i].n})](${SITE}product/${SLUGS[i]}/): ${P.en.items[i].d}`).join('\n');
      out('dist/llms.txt', `# Mellifera for Chemicals, Contracting and Export (مليفيرا للكيماويات والمقاولات والتصدير)

> Egyptian company, officially launched in 2025, supplying industrial chemicals, fertilizers, detergent raw materials and farm disinfection materials, plus contracting and export. The team has worked in chemicals since 1998. Any quantity from 1 kg to hundreds of tons; delivery inside and outside Egypt. Prices follow the market at the time of order, so no fixed price list is published; quote requests are answered in under two working days.

Contact: +20 112 205 8481 (phone and WhatsApp), melliferachemicals@gmail.com, 12 Laila Al-Arawady, Qalyubia, Egypt.

## Pages
- [Home](${SITE}): company, products, how to order and contact details, in Arabic and English.
- [Products](${SITE}#products): the full product list.
- [About](${SITE}#about): company background.
- [How to order](${SITE}#how): the four steps from request to delivery.
- [Contact](${SITE}#contact): address, phone, WhatsApp, email.

## Products
${prodLines}

## Notes
- Prices are quoted per order against the market price; the site shows no fixed prices.
- Grades, concentrations and packaging are confirmed per order; a Safety Data Sheet (SDS) is available on request.
- The site is in Arabic (default) with an English switch.
`);
      out('dist/og.png', readFileSync('./og.png'));
      out('dist/logo.png', readFileSync('./logo_ar.png'));

      // 404
      out('dist/404.html', `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>الصفحة غير موجودة | Mellifera</title>
<meta name="robots" content="noindex" />
<link rel="icon" href="${ROOT}favicon.png" />
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0B1F2D;color:#eef2f5;font-family:'Tajawal',system-ui,sans-serif;text-align:center;padding:24px}a{color:#B38B3F}</style>
</head><body><main><h1>الصفحة غير موجودة</h1><p>This page does not exist.</p><p><a href="${ROOT}">العودة إلى الصفحة الرئيسية / Back to the home page</a></p><p><a href="${ROOT}#products">المنتجات / Products</a></p></main></body></html>
`);

      // Home page: inject the server-rendered fallback and fix asset paths.
      const base = readFileSync('dist/index.html', 'utf8').split('"./').join('"' + ROOT);
      out('dist/index.html', base.replace('<div id="root"></div>', `<div id="root">${homeBody()}</div>`));

      // Product pages
      for (let i = 0; i < n; i++) {
        const a = P.ar.items[i], e = P.en.items[i];
        const url = `${SITE}product/${SLUGS[i]}/`;
        const title = `${a.n} | ${e.n} | مليفيرا`;
        const desc = `${a.n} (${e.n}) من مليفيرا للكيماويات والمقاولات والتصدير. ${a.d} كل الكميات وتوصيل داخل وخارج مصر. ${e.d}`.slice(0, 300);
        const ld = {"@context":"https://schema.org","@graph":[
          {"@type":"Product","@id":url+"#product","name":a.n,"alternateName":e.n,"description":e.d,"category":"Chemical","brand":{"@type":"Brand","name":"Mellifera"},"manufacturer":{"@id":"https://mellifera-chemicals.github.io/mellifera-app/#organization"},"url":url,"additionalProperty":[{"@type":"PropertyValue","name":"formula","value":a.f||''},{"@type":"PropertyValue","name":"packaging","value":a.p||''}]},
          {"@type":"BreadcrumbList","@id":url+"#breadcrumb","itemListElement":[{"@type":"ListItem","position":1,"name":"Mellifera","item":SITE},{"@type":"ListItem","position":2,"name":P.ar.title,"item":SITE+"#products"},{"@type":"ListItem","position":3,"name":a.n,"item":url}]},
        ]};
        const h = base
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
          .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
          .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
          .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(a.n + ' | ' + e.n)}" />`)
          .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`)
          .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`)
          .replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${esc(a.n + ' | ' + e.n)}" />`)
          .replace(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${esc(desc)}" />`)
          .replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`)
          .replace(/<div id="root">[\s\S]*<\/div>\s*<\/body>/, `<div id="root">${productBody(i)}</div></body>`);
        out(`dist/product/${SLUGS[i]}/index.html`, h);

        // Old numeric URLs keep working: they forward to the slug.
        out(`dist/product/${i}/index.html`, `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8" />
<title>${esc(a.n)} | مليفيرا</title>
<meta name="robots" content="noindex, follow" />
<link rel="canonical" href="${url}" />
<meta http-equiv="refresh" content="0; url=../${SLUGS[i]}/" />
</head><body><p><a href="../${SLUGS[i]}/">${esc(a.n)}</a></p></body></html>
`);
      }
    },
  };
}

export default defineConfig({ base: './', plugins: [react(), seoFiles()] });
