import React, { useEffect, useRef, useState } from 'react';
import logoAr from './logo_ar.png';
import logoEn from './logo_en.png';
import * as S from './store';

const num = (v) => Number(v) || 0;
const money = (v) => num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const L = {
  ar: { quote: 'عرض سعر', invoice: 'فاتورة', credit: 'إشعار دائن', no: (ty) => (ty === 'invoice' ? 'رقم الفاتورة' : ty === 'credit' ? 'رقم الإشعار' : 'رقم العرض'), date: 'التاريخ', due: 'الاستحقاق', to: 'السادة', addr: 'العنوان', tel: 'الهاتف',
    cols: ['م', 'البيان', 'الوحدة', 'الكمية', 'سعر الوحدة', 'الإجمالي'], sub: 'الإجمالي قبل الضريبة', vat: (p) => `ضريبة القيمة المضافة ${p}٪`, grand: 'الإجمالي النهائي (ج.م)',
    ref: 'المرجع', note: 'السعر غير شامل التوصيل، وتُحسب تكلفة التوصيل بشكل إضافي.', foot1: 'مليفيرا للكيماويات والمقاولات والتصدير', foot2: '١٢ شارع ليلى الأروادي، القليوبية، مصر  |  هاتف: 01122058481' },
  en: { quote: 'QUOTATION', invoice: 'INVOICE', credit: 'CREDIT NOTE', no: (ty) => (ty === 'invoice' ? 'Invoice No.' : ty === 'credit' ? 'Credit Note No.' : 'Quotation No.'), date: 'Date', due: 'Due', to: 'To', addr: 'Address', tel: 'Tel',
    cols: ['#', 'Description', 'Unit', 'Qty', 'Unit price', 'Total'], sub: 'Subtotal', vat: (p) => `VAT ${p}%`, grand: 'Grand total (EGP)',
    ref: 'Reference', note: 'Prices exclude delivery. Delivery cost is calculated separately.', foot1: 'Mellifera for Chemicals, Contracting and Export', foot2: '12 Laila Al-Arawady, Qalyubia, Egypt  |  Tel: 01122058481' },
};

export const DocSheet = React.forwardRef(function DocSheet({ en, d, customer, unitLbl, t, refNo }, ref) {
  const [reg, setReg] = useState({});
  useEffect(() => { let ok = true; S.list('settings').then((r) => { if (ok && r[0]) setReg(r[0]); }).catch(() => {}); return () => { ok = false; }; }, []);
  const x = en ? L.en : L.ar;
  const sub = (d.items || []).reduce((s, i) => s + num(i.qty) * num(i.price), 0);
  const vat = (sub * num(d.vat)) / 100;
  const rows = d.items || [];
  const c = customer || {};
  return <div ref={ref} className={'a4 ' + (en ? 'en' : 'ar')} dir={en ? 'ltr' : 'rtl'}>
    <div className="a4-top" />
    <div className="a4-body">
      <div className="a4-logo"><img src={en ? logoEn : logoAr} alt="Mellifera" /></div>
      <div className="a4-rule" />
      <h1 className="a4-title">{x[d.type === 'credit' ? 'credit' : d.type === 'invoice' ? 'invoice' : 'quote']}</h1>
      <div className="a4-short" />
      <div className="a4-meta">
        <div><span>{x.no(d.type)}</span><b>{d.number}</b></div>
        <div><span>{x.to}</span><b>{c.name || ''}</b></div>
        <div><span>{x.date}</span><b>{d.date}</b></div>
        <div><span>{x.addr}</span><b>{c.address || ''}</b></div>
        <div>{d.type === 'invoice' && d.due ? <><span>{x.due}</span><b>{d.due}</b></> : null}</div>
        <div><span>{x.tel}</span><b>{c.phone || ''}</b></div>
        {refNo ? <div><span>{x.ref}</span><b>{refNo}</b></div> : null}
      </div>
      <table className="a4-tbl"><thead><tr>{x.cols.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((i, k) => <tr key={k}><td>{k + 1}</td><td className="nm">{i.name}</td><td>{unitLbl(t, i.unit)}</td><td>{i.qty}</td><td>{money(i.price)}</td><td>{money(num(i.qty) * num(i.price))}</td></tr>)}</tbody></table>
      <div className="a4-tot">
        <div><span>{x.sub}</span><b>{money(sub)}</b></div>
        <div><span>{x.vat(num(d.vat))}</span><b>{money(vat)}</b></div>
        <div className="g"><span>{x.grand}</span><b>{money(sub + vat)}</b></div>
      </div>
      <p className="a4-note">{x.note}</p>
    </div>
    <div className="a4-foot"><div className="a4-rule" /><p>{x.foot1}{reg.crNo ? (en ? '  |  C.R. ' : '  |  س.ت: ') + reg.crNo : ''}{reg.taxNo ? (en ? '  |  Tax Reg. No.: ' : '  |  الرقم الضريبي: ') + reg.taxNo : ''}</p><p>{x.foot2}</p></div>
    <div className="a4-bot" />
  </div>;
});

const dataToBytes = (u) => { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };

export function jpegToPdf(jpg, w, h) {
  const W = 595.28; const H = (W * h) / w; const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
  const push = (p) => { const u = typeof p === 'string' ? enc.encode(p) : p; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); push(body); push('\nendobj\n'); };
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  const cs = `q ${W.toFixed(2)} 0 0 ${H.toFixed(2)} 0 0 cm /Im0 Do Q`;
  obj(4, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
  offs[5] = len; push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream\nendobj\n');
  const xr = len; push('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  const out = new Uint8Array(len); let p = 0; for (const u of parts) { out.set(u, p); p += u.length; } return out;
}

export async function makePdfFile(el, name) {
  const { default: html2canvas } = await import('html2canvas');
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const cv = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const jpg = dataToBytes(cv.toDataURL('image/jpeg', 0.92));
  return new File([jpegToPdf(jpg, cv.width, cv.height)], name, { type: 'application/pdf' });
}

export function useFit(w = 794) {
  const [s, setS] = useState(1);
  useEffect(() => { const f = () => setS(Math.min(1, (window.innerWidth - 24) / w)); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [w]);
  return s;
}
