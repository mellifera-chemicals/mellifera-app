import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { P } from './products.js';

const ROOT = '/mellifera-app/';
const SITE = 'https://mellifera-chemicals.github.io' + ROOT;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function seoFiles() {
  return {
    name: 'seo-files',
    closeBundle() {
      const n = P.ar.items.length;
      const out = (f, c) => { mkdirSync(f.split('/').slice(0, -1).join('/') || '.', { recursive: true }); writeFileSync(f, c); };
      out('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
      const urls = [SITE, ...Array.from({ length: n }, (_, i) => `${SITE}product/${i}/`)];
      out('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
      writeFileSync('dist/og.png', readFileSync('./og.png'));
      const base = readFileSync('dist/index.html', 'utf8').split('"./').join('"' + ROOT);
      for (let i = 0; i < n; i++) {
        const a = P.ar.items[i], e = P.en.items[i];
        const url = `${SITE}product/${i}/`;
        const title = `${a.n} | ${e.n} | مليفيرا`;
        const desc = `${a.n} (${e.n}) من مليفيرا للكيماويات والمقاولات والتصدير. ${a.d} كل الكميات وتوصيل داخل وخارج مصر. ${e.d}`.slice(0, 300);
        let h = base
          .replace(/<title>.*?<\/title>/s, `<title>${esc(title)}</title>`)
          .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
          .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
          .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(a.n + ' | ' + e.n)}" />`)
          .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`)
          .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`)
          .replace('<div id="root"></div>', `<div id="root"><h1>${esc(a.n)} - ${esc(e.n)}</h1><p>${esc(a.d)}</p><p>${esc(e.d)}</p><p><a href="${ROOT}">Mellifera</a></p></div>`);
        out(`dist/product/${i}/index.html`, h);
      }
    },
  };
}
export default defineConfig({ base: './', plugins: [react(), seoFiles()] });
