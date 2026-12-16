/* Back to portfolio: when a visitor arrives from /giancarloportfolio/, every page they open afterwards
   shows a small "← Portfolio" pill that returns them there. Never shown inside an embed or an iframe. */
(function () {
  try {
    if (window.top !== window.self) return;
    if (/[?&]embed\b/.test(location.search)) return;
    var KEY = 'ss_from_portfolio';
    var HOME = '/giancarloportfolio/';
    if (location.pathname.indexOf(HOME) === 0 && location.pathname.replace(/index\.html$/, '') === HOME) return;
    var fromRef = /\/giancarloportfolio\/?(index\.html)?(#.*)?$/.test(document.referrer || '');
    var fromQuery = /[?&]from=portfolio\b/.test(location.search);
    if (fromRef || fromQuery) sessionStorage.setItem(KEY, '1');
    if (sessionStorage.getItem(KEY) !== '1') return;

    var a = document.createElement('a');
    a.href = HOME + '#top';
    a.id = 'portfolio-back';
    a.setAttribute('aria-label', 'Back to the portfolio');
    a.innerHTML = '<span aria-hidden="true">&larr;</span> Portfolio';
    a.addEventListener('click', function () { try { sessionStorage.removeItem(KEY); } catch (e) {} });

    var s = document.createElement('style');
    s.textContent = '#portfolio-back{position:fixed;left:max(14px,env(safe-area-inset-left,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));z-index:2147483000;display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;background:rgba(29,29,31,.86);color:#f5f5f7;font:600 14px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Helvetica Neue",Helvetica,Arial,sans-serif;text-decoration:none;box-shadow:0 6px 24px rgba(0,0,0,.28);backdrop-filter:saturate(180%) blur(12px);-webkit-backdrop-filter:saturate(180%) blur(12px);letter-spacing:-.01em}#portfolio-back span{font-size:16px}#portfolio-back:hover{background:#0071e3}#portfolio-back:focus-visible{outline:2px solid #fff;outline-offset:2px}';
    function mount() { document.head.appendChild(s); document.body.appendChild(a); }
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  } catch (e) {}
})();
