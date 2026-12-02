/* Sidesuites walkthrough chrome: small helpers around the DD-9 engine (app.js). The engine is the DD-9 build with
   one line added, which exposes its three.js classes on window.__wt.K for the furniture plugin.
   - the loading screen reads the engine's progress bar and shows it as a percentage, and turns red on an error
   - "Furnished" (#bFurn, or ?furnished=1) puts the owner's furniture layout into the rooms, with a few pieces of
     décor beside it (decor.js: two paintings, books, a candle). Its code (catalog.js, decor.js, furn.js) and the
     unit's layout.json are fetched only when a visitor asks for them
   - inside the homepage's sheet (an iframe, or ?embed=1) a Close button and Esc hand control back to the page,
     the unit switch keeps the sheet and the furniture, and the page is told which unit is showing and whether
     it is furnished: { source: 'sidesuites-walk', type: 'unit' | 'furnished' | 'close', unit, furnished } */
(function(){
  'use strict';
  var $ = function(id){ return document.getElementById(id); };
  var unit = document.body.getAttribute('data-unit');
  var params = new URLSearchParams(location.search);
  var embedded = params.get('embed') === '1' || window.self !== window.top;
  /* the furniture: `want` is what the visitor asked for (and what the button, the links and the page are told),
     `on` is what stands in the rooms */
  var furn = { want: params.get('furnished') === '1', on: false, busy: false, kit: null, told: false };
  var bFurn = $('bFurn');
  /* starting furnished: the loading screen stays until the furniture is in */
  var holding = furn.want;
  /* the same ?v= as this file, so a new release never pairs with a cached older part */
  var me = document.currentScript, ver = (me && /[?&]v=([\w.-]+)/.exec(me.src || '') || [])[1];
  var stamp = function(url){ return ver ? url + '?v=' + ver : url; };

  /* loading: percentage from the bar's scaleX (the engine maps progress p to .05 + .9p) */
  var bar = $('loadbar'), msg = $('loadmsg'), load = $('load'), last = -1;
  if (holding) {
    document.body.classList.add('furn-wait');
    var lsub = load && load.querySelector('.l-sub');
    if (lsub) lsub.textContent += ' · furnished';
  }
  if (bar && msg && window.MutationObserver) {
    new MutationObserver(function(){
      var m = /scaleX\(([\d.]+)\)/.exec(bar.style.transform || '');
      if (!m) return;
      var p = Math.max(0, Math.min(100, Math.round((parseFloat(m[1]) - 0.05) / 0.9 * 100)));
      if (p !== last) { last = p; msg.textContent = p >= 100 ? (holding ? 'Bringing in the furniture' : 'Opening the door') : 'Loading the rooms · ' + p + '%'; }
    }).observe(bar, { attributes: true, attributeFilter: ['style'] });
    /* the engine writes its own sentence here only when something fails */
    new MutationObserver(function(){
      if (/did not load|could not start/.test(msg.textContent)) load.classList.add('err');
    }).observe(msg, { childList: true, characterData: true, subtree: true });
  }
  /* let go of a loading screen that was held for the furniture. If the engine is up, the bar fills and the screen
     fades as the engine's own does; if it is not (still loading, or failed), the screen is simply the engine's again */
  function lift(){
    if (!holding) return;
    holding = false;
    if (!load || !load.classList.contains('done')) { document.body.classList.remove('furn-wait'); return; }
    if (bar && msg) { bar.style.transform = 'scaleX(1)'; msg.textContent = 'Opening the door'; }
    /* the engine hides the screen 0.7 s after it is ready, which may be before, during or after this: .furn-lift keeps
       it on show until our own fade has run; two frames first, so the furnished room is drawn under it */
    document.body.classList.add('furn-lift');
    requestAnimationFrame(function(){ requestAnimationFrame(function(){
      document.body.classList.remove('furn-wait');
      setTimeout(function(){ load.hidden = true; document.body.classList.remove('furn-lift'); }, 700);
    }); });
  }

  /* the plan's lettering is the engine's Barlow Condensed: once it has loaded, redraw so the plan never keeps a fallback face */
  if (document.fonts && document.fonts.load) {
    document.fonts.load('600 9.5px "Barlow Condensed"').then(function(){
      var tries = 0;
      (function redraw(){ if (window.__wt && window.__wt.ready) window.__wt.invalidate(3); else if (tries++ < 120) setTimeout(redraw, 250); })();
    }).catch(function(){});
  }

  /* on a touch screen the help card says tap, not click */
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) {
    document.querySelectorAll('#help kbd').forEach(function(k){ k.textContent = k.textContent.replace('Click', 'Tap'); });
    var walk = document.querySelector('#help li:nth-child(2) span');
    if (walk) walk.textContent = 'Walk there, or use the stick';
  }

  /* the rooms row scrolls when it cannot fit (a phone, a narrow window): its edge fades only while there is more
     to the right, and the room you are in is kept in view (the engine marks it with .here) */
  var rooms = $('rooms');
  if (rooms && window.ResizeObserver && window.MutationObserver) {
    var more = function(){ rooms.classList.toggle('more', rooms.scrollWidth - rooms.clientWidth - rooms.scrollLeft > 4); };
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var show = function(){
      var b = rooms.querySelector('.here');
      if (b && rooms.scrollWidth > rooms.clientWidth + 1) {
        var l = b.offsetLeft - rooms.offsetLeft - 10, r = l + b.offsetWidth + 20 - rooms.clientWidth, to = rooms.scrollLeft > l ? l : rooms.scrollLeft < r ? r : null;
        if (to !== null) { try { rooms.scrollTo({ left: Math.max(0, to), behavior: calm ? 'auto' : 'smooth' }); } catch (e) { rooms.scrollLeft = Math.max(0, to); } }
      }
      more();
    };
    new ResizeObserver(show).observe(rooms);
    rooms.addEventListener('scroll', more, { passive: true });
    new MutationObserver(show).observe(rooms, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  /* a line in the engine's toast (#flash is a live region, so it is also read out) */
  var flashT = 0;
  function flash(text, ms){
    var f = $('flash'); if (!f) return;
    f.textContent = text; f.hidden = false;
    clearTimeout(flashT);
    flashT = setTimeout(function(){ if (f.textContent === text) f.hidden = true; }, ms || 3200);
  }
  function unflash(text){ var f = $('flash'); if (f && f.textContent === text) f.hidden = true; }

  /* embedded in the homepage */
  var close = $('bClose');
  function tell(type){
    try { if (window.parent !== window) window.parent.postMessage({ source: 'sidesuites-walk', type: type, unit: unit, furnished: furn.want }, location.origin); } catch (e) {}
  }
  /* the unit switch and the address carry the sheet and the furniture along */
  var segs = [].map.call(document.querySelectorAll('.seg a'), function(a){ return { a: a, base: a.getAttribute('href') }; });
  function sync(){
    var q = (embedded ? ['embed=1'] : []).concat(furn.want ? ['furnished=1'] : []).join('&');
    segs.forEach(function(s){ s.a.href = s.base + (q ? '?' + q : ''); });
    if (bFurn) {
      bFurn.setAttribute('aria-pressed', furn.want ? 'true' : 'false');
      if (furn.busy && furn.want) bFurn.setAttribute('aria-busy', 'true'); else bFurn.removeAttribute('aria-busy');   /* busy only while it is wanted and on its way */
    }
    if ((params.get('furnished') === '1') !== furn.want) try {
      if (furn.want) params.set('furnished', '1'); else params.delete('furnished');
      var s = params.toString();
      history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } catch (e) {}
  }

  /* ---------- furnished ---------- */
  var WAIT = 'Bringing in the furniture', NOTE = 'Furniture shows what fits. It is not included.',
      FAIL = 'The furniture did not load. Check your connection and try again.';
  function script(src){
    return new Promise(function(ok, no){
      var s = document.createElement('script');
      s.src = stamp(src); s.async = false;
      s.onload = function(){ ok(); };
      s.onerror = function(){ s.remove(); no(new Error(src + ' did not load')); };
      document.head.appendChild(s);
    });
  }
  /* the engine, up and drawing (or the reason it is not) */
  function engine(){
    return new Promise(function(ok, no){
      var t0 = Date.now();
      (function wait(){
        if (window.__wt && window.__wt.ready) return ok();
        if (load && load.classList.contains('err')) return no(new Error('the walkthrough did not start'));
        if (Date.now() - t0 > 180000) return no(new Error('the walkthrough took too long to start'));
        setTimeout(wait, 60);
      })();
    });
  }
  /* the furniture code and this unit's layout: fetched once, and only when asked for */
  function kit(){
    if (furn.kit) return furn.kit;
    var code = window.SSCatalog && window.__furn ? Promise.resolve() : script('../catalog.js').then(function(){ return script('../decor.js'); }).then(function(){ return script('../furn.js'); });
    var layout = fetch(stamp('layout.json')).then(function(r){ if (!r.ok) throw new Error('layout.json ' + r.status); return r.json(); });
    furn.kit = Promise.all([code, layout, engine()]).then(function(a){
      var L = a[1];
      if (!window.__furn) throw new Error('furn.js did not start');
      if (!L || !Array.isArray(L.items) || !L.items.length) throw new Error('layout.json has no furniture');
      return L;
    });
    furn.kit.catch(function(){ furn.kit = null; });        /* a later try starts over */
    return furn.kit;
  }
  /* bring the rooms to what was last asked for; one run at a time, so quick taps cannot cross */
  function reconcile(){
    if (furn.busy) return;
    if (furn.want === furn.on) { lift(); return; }
    if (!furn.want) {
      try { if (window.__furn) window.__furn.clear(); } catch (e) { console.error(e); }
      furn.on = false;
      return;
    }
    furn.busy = true; sync();
    var cold = holding;
    var slow = setTimeout(function(){ if (furn.busy && furn.want && !holding) flash(WAIT, 60000); }, 450);
    var settle = function(){ clearTimeout(slow); unflash(WAIT); furn.busy = false; sync(); };
    kit().then(function(L){
      if (!furn.want) return;                              /* turned off again while it loaded */
      /* a copy, so folding the futon never edits the saved layout; a cold start stands the visitor on free floor */
      if (!window.__furn.apply(JSON.parse(JSON.stringify(L.items)).concat(window.SSDecor ? window.SSDecor.items(unit, L.items) : []), { stops: L.stops, start: L.start, place: cold })) throw new Error('the walkthrough engine has no furniture hook');
      furn.on = true;
    }).then(function(){
      settle();
      reconcile();                                         /* lets the held loading screen go, or acts on a tap made meanwhile */
      if (furn.on && !furn.told) { furn.told = true; setTimeout(function(){ flash(NOTE, 4200); }, cold ? 1000 : 0); }
    }, function(err){
      console.error(err);
      settle();
      if (furn.want) {
        furn.want = false; sync(); tell('furnished');
        /* say so where it can be read: at once in the rooms, or once the loading screen has cleared */
        if (window.__wt && window.__wt.ready) flash(FAIL, 5200);
        else engine().then(function(){ setTimeout(function(){ if (!furn.want) flash(FAIL, 5200); }, 900); }, function(){});
      }
      lift();
    });
  }
  if (bFurn) bFurn.addEventListener('click', function(){
    furn.want = !furn.want;
    sync(); tell('furnished');
    reconcile();
  });

  if (embedded) {
    document.body.classList.add('embed');
    if (close) {
      close.hidden = false;
      close.addEventListener('click', function(){ tell('close'); });
    }
    window.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && !document.pointerLockElement && !document.fullscreenElement) tell('close');
    });
  }
  sync();
  if (embedded) tell('unit');
  if (furn.want) reconcile();
})();
