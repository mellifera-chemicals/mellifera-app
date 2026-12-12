import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';

// GitHub Pages cannot send X-Frame-Options, so the admin refuses to be framed: a page
// that embeds it cannot trick a click on Approve or Delete. The public pages stay
// visible in a frame on purpose - some in-app browsers show a page inside one, and
// hiding the company's own site there is worse than a click that opens WhatsApp.
if (window.top !== window.self && (window.location.hash || '').indexOf('#/admin') === 0) {
  document.documentElement.style.display = 'none';
  try { window.top.location = window.location.href; } catch { /* cross-origin: staying hidden is enough */ }
}
createRoot(document.getElementById('root')).render(<App />);
