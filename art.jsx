import React from 'react';
import { PH } from './photos';
import { photoOf } from './content';
const PHOTOS = PH;
// In-house vector illustrations (not photographs). One per product, same order as products.js.
const KIND = [
  ['crystal', '#5FA37A'], ['crystal', '#3E8FD6'], ['powder', '#ECECEC'], ['flask', '#C9A45A'], ['flask', '#E0A33A'],
  ['flask', '#8FD0C4'], ['flask', '#D9C24A'], ['flask', '#B58AD6'], ['gas', '#A8D96A'],
  ['bubbles', '#7CC4E8'], ['shield', '#6FCF97'], ['granules', '#D98B4A'], ['drops', '#59C2A0'],
];
const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 3 * k + Math.PI / 6; return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
export const ProdArt = ({ i, size = 72, alt = '' }) => {
  if (photoOf(i) || PHOTOS[i]) return <img className="art photo" loading="lazy" decoding="async" src={photoOf(i) || PHOTOS[i]} width={size} height={size} alt={alt} style={{ objectFit: 'cover', borderRadius: size > 60 ? 14 : 8 }} />;
  const [k, c] = KIND[i] || KIND[0];
  let m = null;
  if (k === 'crystal') m = <g fill={c} stroke="#fff" strokeOpacity=".5" strokeWidth="1"><polygon points="24,58 30,30 40,26 44,58" /><polygon points="40,60 48,22 58,30 60,60" opacity=".85" /><polygon points="14,60 20,42 30,44 32,60" opacity=".7" /></g>;
  if (k === 'powder') m = <g><path d="M12 60 Q40 20 68 60 Z" fill={c} /><circle cx="26" cy="56" r="2" fill="#bbb" /><circle cx="48" cy="52" r="2" fill="#bbb" /></g>;
  if (k === 'flask') m = <g><path d="M33 16 H47 V30 L62 58 Q64 64 58 64 H22 Q16 64 18 58 L33 30 Z" fill="none" stroke="#fff" strokeWidth="2.5" /><path d="M26 48 H54 L60 58 Q61 62 57 62 H23 Q19 62 20 58 Z" fill={c} /></g>;
  if (k === 'gas') m = <g><rect x="30" y="26" width="20" height="40" rx="6" fill="#fff" fillOpacity=".9" /><rect x="35" y="16" width="10" height="12" rx="2" fill="#fff" /><circle cx="22" cy="30" r="8" fill={c} opacity=".7" /><circle cx="58" cy="22" r="9" fill={c} opacity=".6" /><circle cx="64" cy="38" r="6" fill={c} opacity=".5" /></g>;
  if (k === 'bubbles') m = <g fill="none" stroke={c} strokeWidth="3"><circle cx="30" cy="46" r="14" /><circle cx="52" cy="34" r="10" /><circle cx="54" cy="56" r="7" /><circle cx="22" cy="22" r="5" /></g>;
  if (k === 'shield') m = <g><path d="M40 14 L62 22 V40 Q62 58 40 68 Q18 58 18 40 V22 Z" fill={c} /><path d="M29 41 L37 49 L52 32" fill="none" stroke="#0B1F2D" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></g>;
  if (k === 'granules') m = <g fill={c}>{[[24, 50], [34, 56], [46, 52], [56, 56], [30, 42], [42, 42], [52, 44], [38, 32], [48, 30], [26, 58], [60, 48]].map(([x, y], j) => <circle key={j} cx={x} cy={y} r="5" opacity={0.7 + (j % 3) * 0.1} />)}</g>;
  if (k === 'drops') m = <g><path d="M30 18 Q46 40 46 50 A16 16 0 0 1 14 50 Q14 40 30 18 Z" fill={c} /><path d="M54 36 Q64 50 64 56 A10 10 0 0 1 44 56 Q44 50 54 36 Z" fill="#fff" fillOpacity=".85" /></g>;
  return <svg className="art" width={size} height={size} viewBox="0 0 80 80" role="img" aria-hidden="true">
    <rect width="80" height="80" rx="14" fill="#0B1F2D" />
    <polygon points={hex(40, 40, 36)} fill="none" stroke="#B38B3F" strokeOpacity=".45" strokeWidth="1.5" />
    {m}
  </svg>;
};
const W = (n) => 'https://en.wikipedia.org/wiki/' + n;
const wiki = (n, l) => ({ l: 'Wikipedia: ' + l, u: W(n) });
export const REFS = [
  [wiki('Iron(II)_sulfate', 'Iron(II) sulfate')],
  [wiki('Copper(II)_sulfate', 'Copper(II) sulfate'), { l: 'US EPA: copper reregistration fact sheet', u: 'https://archive.epa.gov/pesticides/reregistration/web/pdf/copper_red_fs.pdf' }],
  [wiki('Sodium_fluorosilicate', 'Sodium fluorosilicate')],
  [wiki('Phosphoric_acid', 'Phosphoric acid')],
  [wiki('Nitric_acid', 'Nitric acid'), { l: 'US EPA: nitric acid profile', u: 'https://www.epa.gov/sites/default/files/2020-09/documents/8.8_nitric_acid.pdf' }],
  [wiki('Hydrochloric_acid', 'Hydrochloric acid')],
  [wiki('Sulfuric_acid', 'Sulfuric acid')],
  [wiki('Sulfonic_acid', 'Sulfonic acid'), { l: 'PubChem: benzenesulfonic acid', u: 'https://pubchem.ncbi.nlm.nih.gov/compound/benzenesulfonic%20acid' }],
  [wiki('Chlorine', 'Chlorine')],
  [wiki('Detergent', 'Detergent')],
  [wiki('Disinfectant', 'Disinfectant')],
  [wiki('Fertilizer', 'Fertilizer')],
  [wiki('Fertilizer', 'Fertilizer')],
];
