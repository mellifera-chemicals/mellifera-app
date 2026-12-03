import React, { useState } from 'react';
import { P } from './products';
import { S } from './site';
import { ProdArt } from './art';
import { getC, setC, defPrice } from './content';
import { setDocument } from './store';

const shrink = (file, max = 560) => new Promise((res, rej) => {
  const fr = new FileReader();
  fr.onerror = rej;
  fr.onload = () => {
    const im = new Image();
    im.onerror = rej;
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      let q = 0.8, out = cv.toDataURL('image/jpeg', q);
      while (out.length > 90000 && q > 0.4) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
      res(out);
    };
    im.src = fr.result;
  };
  fr.readAsDataURL(file);
});

export function ContentEditor({ t }) {
  const ar = t.dir === 'rtl';
  const [c, setCs] = useState(() => JSON.parse(JSON.stringify(getC())));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const txt = (l, k) => (c.texts && c.texts[l] && c.texts[l][k]) || '';
  const setTxt = (l, k, v) => setCs({ ...c, texts: { ...(c.texts || {}), [l]: { ...((c.texts || {})[l] || {}), [k]: v } } });
  const pr = (i) => (c.products && c.products[i]) || {};
  const setPr = (i, patch) => setCs({ ...c, products: { ...(c.products || {}), [i]: { ...pr(i), ...patch } } });
  const setPl = (i, l, k, v) => setPr(i, { [l]: { ...(pr(i)[l] || {}), [k]: v } });
  const val = (i, l, k) => (pr(i)[l] && pr(i)[l][k]) || '';
  const pick = async (i, f) => { if (!f) return; try { setPr(i, { photo: await shrink(f) }); } catch { setMsg(ar ? 'تعذر قراءة الصورة' : 'Could not read the image'); } };
  const save = async () => {
    setBusy(true); setMsg('');
    const json = JSON.stringify(c);
    if (json.length > 900000) { setMsg(ar ? 'الحجم كبير، يرجى تقليل عدد الصور المرفوعة' : 'Too large, remove some uploaded photos'); setBusy(false); return; }
    try { await setDocument('site', 'content', { json, updatedAt: Date.now() }); setC(c); setMsg(ar ? 'تم الحفظ. سيظهر التغيير للعملاء خلال دقيقة.' : 'Saved. Visible to customers within a minute.'); }
    catch { setMsg(ar ? 'تعذر الحفظ. تأكد من تسجيل الدخول.' : 'Save failed. Make sure you are signed in.'); }
    setBusy(false);
  };
  const L = ar ? { texts: 'نصوص الموقع', intro: 'مقدمة الصفحة الرئيسية', a1: 'عن الشركة: فقرة ١', a2: 'عن الشركة: فقرة ٢', terms: 'سطور الشروط (كل شرط في سطر)', prods: 'المنتجات', name: 'الاسم', desc: 'الوصف', uses: 'الاستخدامات', pack: 'العبوات', price: 'السعر (نص يظهر للعميل)', hide: 'إخفاء من الموقع', photo: 'رفع صورة', rm: 'إرجاع الصورة الأصلية', save: 'حفظ ونشر', hint: 'اترك أي خانة فارغة لتبقى القيمة الأصلية.' }
    : { texts: 'Site texts', intro: 'Home page intro', a1: 'About: paragraph 1', a2: 'About: paragraph 2', terms: 'Terms lines (one per line)', prods: 'Products', name: 'Name', desc: 'Description', uses: 'Uses', pack: 'Packaging', price: 'Price (text shown to customers)', hide: 'Hide from the site', photo: 'Upload photo', rm: 'Restore original photo', save: 'Save and publish', hint: 'Leave a field empty to keep the original value.' };
  const Two = ({ k, label, area }) => <div className="two">{['ar', 'en'].map((l) => <label key={l}>{label} ({l === 'ar' ? 'عربي' : 'EN'})
    {area ? <textarea rows="3" dir={l === 'ar' ? 'rtl' : 'ltr'} placeholder={l === 'ar' ? S.ar[k] : S.en[k]} value={txt(l, k)} onChange={(e) => setTxt(l, k, e.target.value)} />
      : <input dir={l === 'ar' ? 'rtl' : 'ltr'} value={txt(l, k)} onChange={(e) => setTxt(l, k, e.target.value)} />}</label>)}</div>;
  return <section className="ced">
    <p className="hint">{L.hint}</p>
    <div className="box"><h3>{L.texts}</h3>
      <div className="two">{['ar', 'en'].map((l) => <label key={l}>{L.intro} ({l === 'ar' ? 'عربي' : 'EN'})<textarea rows="3" dir={l === 'ar' ? 'rtl' : 'ltr'} placeholder={S[l].intro} value={txt(l, 'intro')} onChange={(e) => setTxt(l, 'intro', e.target.value)} /></label>)}</div>
      <div className="two">{['ar', 'en'].map((l) => <label key={l}>{L.a1} ({l === 'ar' ? 'عربي' : 'EN'})<textarea rows="2" dir={l === 'ar' ? 'rtl' : 'ltr'} placeholder={S[l].about[0]} value={txt(l, 'about1')} onChange={(e) => setTxt(l, 'about1', e.target.value)} /></label>)}</div>
      <div className="two">{['ar', 'en'].map((l) => <label key={l}>{L.a2} ({l === 'ar' ? 'عربي' : 'EN'})<textarea rows="3" dir={l === 'ar' ? 'rtl' : 'ltr'} placeholder={S[l].about[1]} value={txt(l, 'about2')} onChange={(e) => setTxt(l, 'about2', e.target.value)} /></label>)}</div>
      <div className="two">{['ar', 'en'].map((l) => <label key={l}>{L.terms} ({l === 'ar' ? 'عربي' : 'EN'})<textarea rows="4" dir={l === 'ar' ? 'rtl' : 'ltr'} value={txt(l, 'terms')} onChange={(e) => setTxt(l, 'terms', e.target.value)} /></label>)}</div>
    </div>
    <div className="box"><h3>{ar ? 'روابط التواصل (الأزرار العائمة على الهاتف المحمول)' : 'Contact links (floating buttons on phones)'}</h3>
      {[['facebook', 'Facebook'], ['instagram', 'Instagram'], ['email', 'Email']].map(([k, lab]) => <label key={k}>{lab}
        <input dir="ltr" placeholder={k === 'facebook' ? 'https://www.facebook.com/...' : k === 'instagram' ? 'https://www.instagram.com/melliferachemicals/' : 'melliferachemicals@gmail.com'} value={(c.links && c.links[k]) || ''} onChange={(ev) => setCs({ ...c, links: { ...(c.links || {}), [k]: ev.target.value } })} /></label>)}
    </div>
    <h3>{L.prods}</h3>
    {P.ar.items.map((x, i) => <div className="box" key={i}>
      <div className="ph"><ProdArt i={i} size={64} /><b>{x.n} / {P.en.items[i].n}</b>
        <label className="btn" style={{ cursor: 'pointer' }}>{L.photo}<input type="file" accept="image/*" hidden onChange={(e) => pick(i, e.target.files[0])} /></label>
        {pr(i).photo && <button type="button" className="btn" onClick={() => setPr(i, { photo: '' })}>{L.rm}</button>}
        <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={!!pr(i).hidden} onChange={(e) => setPr(i, { hidden: e.target.checked })} />{L.hide}</label></div>
      {pr(i).photo && <p className="hint">{ar ? 'صورة جديدة (غير محفوظة بعد)' : 'New photo (not saved yet)'}</p>}
      {[['n', L.name], ['d', L.desc], ['u', L.uses], ['p', L.pack], ['price', L.price]].map(([k, lab]) => <div className="two" key={k}>{['ar', 'en'].map((l) => <label key={l}>{lab} ({l === 'ar' ? 'عربي' : 'EN'})
        <input dir={l === 'ar' ? 'rtl' : 'ltr'} placeholder={k === 'price' ? defPrice(l) : (P[l].items[i][k] || '')} value={val(i, l, k)} onChange={(e) => setPl(i, l, k, e.target.value)} /></label>)}</div>)}
    </div>)}
    {msg && <p className="hint">{msg}</p>}
    <div className="btns"><button className="btn gold" disabled={busy} onClick={save}>{busy ? '…' : L.save}</button></div>
  </section>;
}
