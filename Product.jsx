import React, { useEffect } from 'react';
import { Logo, Controls } from './Public';
import { P } from './products';
import { prodItems } from './content';
import { ProdArt, REFS } from './art';
import { SLUGS } from './slugs';
import { quoteReq } from './store';
const L = {
  ar: { back: 'كل المنتجات', overview: 'نبذة عامة', uses: 'الاستخدامات', form: 'الشكل', pack: 'العبوات', handle: 'ملاحظات التداول', refs: 'مراجع للاستزادة', refNote: 'المعلومات هنا عامة ومأخوذة من مراجع علمية معروفة. تُحدَّد المواصفات والدرجات الدقيقة لمنتجاتنا حسب الطلب، وتتوفر صحيفة بيانات السلامة (SDS) عند الطلب.', refNone: 'هذه معلومات عامة عن الفئة. الأصناف والدرجات المتاحة تتحدد حسب الطلب.', ask: 'اطلب عرض سعر', other: 'منتجات أخرى', nf: 'المنتج غير موجود' },
  en: { back: 'All products', overview: 'Overview', uses: 'Common uses', form: 'Form', pack: 'Packaging', handle: 'Handling notes', refs: 'References and further reading', refNote: 'The information here is general and taken from well-known references. Exact specifications and grades of our products are confirmed per order, and a Safety Data Sheet (SDS) is available on request.', refNone: 'This is general information about the category. Available types and grades are confirmed per order.', ask: 'Request a quote', other: 'Other products', nf: 'Product not found' },
};
export function Product({ idx, lang, t, theme, toggleLang, toggleTheme }) {
  const l = L[lang]; const pr = P[lang]; const items = prodItems(lang); const x = items[idx];
  useEffect(() => { window.scrollTo(0, 0); }, [idx]);
  return <div className="site">
    <header className="bar"><Logo lang={lang} theme={theme} />
      <div className="ctrl"><Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} /></div></header>
    <main className="block pp">
      <a className="lnk" href="/mellifera-app/#products">{lang === 'ar' ? '→ ' : '← '}{l.back}</a>
      {!x ? <p>{l.nf}</p> : <>
        <div className="pp-head"><ProdArt i={idx} size={120} alt={x.n} /><div><h1>{x.n}</h1>{x.f && <span className="fml">{x.f}</span>}<p className="price">{(lang === 'ar' ? 'السعر: ' : 'Price: ') + x.price}</p></div></div>
        <h2>{l.overview}</h2><p>{x.d}</p>
        <h2>{l.uses}</h2><p>{x.u}</p>
        {x.s && <><h2>{l.form}</h2><p>{x.s}</p></>}
        {x.p && <><h2>{l.pack}</h2><p>{x.p}</p></>}
        <h2>{l.handle}</h2><p>{x.h}</p>
        <h2>{l.refs}</h2>
        <p className="hint">{REFS[idx] ? l.refNote : l.refNone}</p>
        <ul className="refs">{(REFS[idx] || []).map((r) => <li key={r.u}><a href={r.u} target="_blank" rel="noreferrer">{r.l}</a></li>)}</ul>
        <a className="btn gold" target="_blank" rel="noreferrer" href={'https://wa.me/201122058481?text=' + encodeURIComponent(pr.waText(x.n))} onClick={() => quoteReq({ kind: 'product', products: [x.n], lang })}>{l.ask}</a>
        <h2>{l.other}</h2>
        <div className="chips">{items.map((y, j) => j !== idx && !y.hidden && <a key={j} className="chip" href={'/mellifera-app/product/' + SLUGS[j] + '/'}><ProdArt i={j} size={28} alt={y.n} />{y.n}</a>)}</div>
      </>}
    </main>
  </div>;
}
