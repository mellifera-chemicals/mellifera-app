import React from 'react';
import logoAr from './logo_ar.png';
import logoEn from './logo_en.png';

const num = (v) => Number(v) || 0;
const money = (v) => num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const SL = {
  ar: { title: 'كشف حساب', cust: 'العميل', tel: 'التليفون', addr: 'العنوان', asof: 'بتاريخ', period: 'الفترة', prev: 'رصيد سابق', inv: 'الفواتير', pay: 'الدفعات',
    ic: ['رقم الفاتورة', 'التاريخ', 'الاستحقاق', 'الإجمالي', 'المدفوع', 'المتبقي'], pc: ['التاريخ', 'الطريقة', 'مربوطة بفاتورة', 'المبلغ'],
    none: 'لا يوجد', sum: 'الملخص', t1: 'إجمالي الفواتير', t2: 'إجمالي المدفوع', due: 'المتبقي على العميل', credit: 'رصيد العميل', adv: 'منها دفعات غير موزعة على فواتير', unl: 'غير مربوطة', egp: 'ج.م',
    foot1: 'مليفيرا للكيماويات والمقاولات والتصدير', foot2: '١٢ شارع ليلى الأروادي، القليوبية، مصر  |  هاتف: 01122058481', paid: 'مدفوعة', late: 'متأخرة' },
  en: { title: 'STATEMENT OF ACCOUNT', cust: 'Customer', tel: 'Tel', addr: 'Address', asof: 'As of', period: 'Period', prev: 'Previous balance', inv: 'Invoices', pay: 'Payments',
    ic: ['Invoice No.', 'Date', 'Due', 'Total', 'Paid', 'Remaining'], pc: ['Date', 'Method', 'Applied to invoice', 'Amount'],
    none: 'None', sum: 'Summary', t1: 'Total invoiced', t2: 'Total paid', due: 'Balance due from customer', credit: 'Customer credit', adv: 'of which payments not applied to invoices', unl: 'Not applied', egp: 'EGP',
    foot1: 'Mellifera for Chemicals, Contracting and Export', foot2: '12 Laila Al-Arawady, Qalyubia, Egypt  |  Tel: 01122058481', paid: 'Paid', late: 'Late' },
};

export const StatementSheet = React.forwardRef(function StatementSheet({ en, c, invs, pays, totals, asof }, ref) {
  const x = en ? SL.en : SL.ar;
  const bal = totals.invoiced - totals.paid;
  return <div ref={ref} className={'a4 st ' + (en ? 'en' : 'ar')} dir={en ? 'ltr' : 'rtl'}>
    <div className="a4-top" />
    <div className="a4-body">
      <div className="a4-logo"><img src={en ? logoEn : logoAr} alt="Mellifera" /></div>
      <div className="a4-rule" />
      <h1 className="a4-title">{x.title}</h1>
      <div className="a4-short" />
      <div className="a4-meta">
        <div><span>{x.cust}</span><b>{c.name || ''}</b></div>
        <div><span>{x.asof}</span><b>{asof}</b></div>
        {(totals.from || totals.to) && <div><span>{x.period}</span><b>{totals.from || '...'} → {totals.to || asof}</b></div>}
        <div><span>{x.tel}</span><b>{c.phone || ''}</b></div>
        <div><span>{x.addr}</span><b>{c.address || ''}</b></div>
      </div>
      <h3 className="st-h">{x.inv}</h3>
      {invs.length === 0 ? <p className="a4-note">{x.none}</p> :
        <table className="a4-tbl"><thead><tr>{x.ic.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>{invs.map((d, k) => <tr key={k}><td><b>{d.number}</b></td><td>{d.date}</td><td>{d.due || '-'}</td><td>{money(d.total)}</td><td>{money(d.paid)}</td><td><b>{money(d.rem)}</b></td></tr>)}</tbody></table>}
      <h3 className="st-h">{x.pay}</h3>
      {pays.length === 0 ? <p className="a4-note">{x.none}</p> :
        <table className="a4-tbl"><thead><tr>{x.pc.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
          <tbody>{pays.map((p, k) => <tr key={k}><td>{p.date}</td><td>{p.method}</td><td>{p.links || x.unl}</td><td><b>{money(p.amount)}</b></td></tr>)}</tbody></table>}
      <h3 className="st-h">{x.sum}</h3>
      <div className="a4-tot st-tot">
        {Math.abs(totals.prev || 0) > 0.005 && <div className="sm"><span>{x.prev}</span><b>{money(totals.prev)}</b></div>}
        <div><span>{x.t1}</span><b>{money(totals.invoiced)} {x.egp}</b></div>
        <div><span>{x.t2}</span><b>{money(totals.paid)} {x.egp}</b></div>
        {totals.unalloc > 0.005 && <div className="sm"><span>{x.adv}</span><b>{money(totals.unalloc)}</b></div>}
        <div className="g"><span>{bal < -0.005 ? x.credit : x.due}</span><b className={bal < -0.005 ? 'cr' : ''}>{money(Math.abs(bal))} {x.egp}</b></div>
      </div>
    </div>
    <div className="a4-foot"><div className="a4-rule" /><p>{x.foot1}</p><p>{x.foot2}</p></div>
    <div className="a4-bot" />
  </div>;
});
