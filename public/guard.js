/* Two safety nets for browsers that cannot run this app the normal way.
 *
 * 1. Storage. Some in-app browsers (WhatsApp's internal webview among them) open a page
 *    with the DOM storage API switched off; Android's WebView keeps it off unless the
 *    host app turns it on. There window.localStorage either throws a SecurityError or
 *    is missing, and the app reads it while drawing its first screen - one error and the
 *    whole page goes white, with no company details on it at all. So before the app
 *    loads we swap in a memory-backed storage that behaves the same. A visitor loses
 *    only the "remember my choice" conveniences; the site itself works.
 *
 * 2. The static copy of the page. index.html already carries the company content as
 *    real HTML. React replaces it when it mounts. If the app never mounts, or crashes
 *    and leaves the page empty, this puts the static copy back with a short notice and
 *    a retry button instead of a white screen.
 *
 * Old-style JavaScript on purpose: it has to run where the main bundle fails.
 */
(function () {
  function safeArea(kind) {
    var prop = kind === 'session' ? 'sessionStorage' : 'localStorage';
    try {
      var real = window[prop];
      if (real) { real.setItem('__mel_probe__', '1'); real.removeItem('__mel_probe__'); return real; }
    } catch (e) { /* blocked: fall through to the shim */ }
    var data = {};
    var shim = {
      getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[String(k)] = String(v); },
      removeItem: function (k) { delete data[String(k)]; },
      clear: function () { data = {}; },
      key: function (i) { var ks = Object.keys(data); return i < ks.length ? ks[i] : null; }
    };
    try {
      Object.defineProperty(shim, 'length', { get: function () { return Object.keys(data).length; } });
      Object.defineProperty(window, prop, { configurable: true, get: function () { return shim; } });
    } catch (e) { /* nothing else we can do */ }
    return shim;
  }
  safeArea('local');
  safeArea('session');

  var root = document.getElementById('root');
  if (!root) return;
  var original = root.innerHTML;
  var shown = false;

  function mounted() {
    try { return !!(root.querySelector && root.querySelector('.app')); } catch (e) { return false; }
  }

  function restore(fromError) {
    if (shown || mounted() || !original) return;
    if (!fromError && window.__melReady) return;
    shown = true;
    try {
      root.innerHTML = original;
      var note = document.createElement('div');
      note.setAttribute('role', 'status');
      note.setAttribute('style', 'max-width:900px;margin:0 auto;padding:12px 16px;background:#FBF3E2;border-bottom:1px solid #B38B3F;color:#3a2f1a;font-size:14px;line-height:1.7');
      note.innerHTML = '<p style="margin:0 0 8px">الصفحة اتحملت في وضع مبسط. كل بيانات الشركة ظاهرة تحت. لو حصلت مشكلة في أي زرار، افتح اللينك في متصفح الموبايل.</p>' +
        '<p dir="ltr" style="text-align:left;margin:0 0 8px">The page is running in a simplified mode. All company details are shown below. If a button does not work, open the link in your phone browser.</p>';
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'إعادة المحاولة / Try again';
      b.setAttribute('style', 'background:#B38B3F;color:#fff;border:0;border-radius:6px;padding:8px 14px;font-size:14px');
      b.onclick = function () { try { window.location.reload(); } catch (e) {} };
      note.appendChild(b);
      root.insertBefore(note, root.firstChild);
    } catch (e) { /* nothing else we can do */ }
  }

  window.addEventListener('error', function () { setTimeout(function () { restore(true); }, 400); });
  window.addEventListener('unhandledrejection', function () { setTimeout(function () { restore(true); }, 400); });
  setTimeout(function () { restore(false); }, 6000);
}());
