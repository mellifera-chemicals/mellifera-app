import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';

// GitHub Pages cannot send X-Frame-Options, so the app refuses to be framed: a page
// that embeds the admin cannot use it to trick a click on Approve or Delete.
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location = window.location.href; } catch { /* cross-origin: staying hidden is enough */ }
}
createRoot(document.getElementById('root')).render(<App />);
