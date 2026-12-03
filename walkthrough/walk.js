/* Sidesuites walkthrough chrome: small helpers around the DD-9 engine (app.js). The engine is the DD-9 build with
   one line added, which exposes its three.js classes on window.__wt.K for the furniture plugin.
   - the loading screen reads the engine's progress bar and shows it as a percentage, and turns red on an error
   - "Furnished" (#bFurn) puts the owner's furniture layout into the rooms, with a few pieces of décor beside it
     (decor.js: two paintings, books, a candle). A walkthrough OPENS FURNISHED (as the homepage does); ?furnished=0
     opens it empty (?furnished=1, or no value, opens it furnished), and the button takes the furniture out and puts it
     back. Its code (catalog.js, decor.js, furn.js) and the unit's layout.json are fetched only while it is wanted
   - inside the homepage's sheet (an iframe, or ?embed=1) a Close button and Esc hand control back to the page,
     the unit switch keeps the sheet and the furniture, and the page is told which unit is showing and whether
     it is furnished: { source: 'sidesuites-walk', type: 'unit' | 'furnished' | 'close', unit, furnished }; there, the
     loading screen leaves the Close button on top, and the unit switch replaces the page rather than adding to the
     history (the homepage keeps one entry of its own while the sheet is open, so that the browser's Back closes it) */
(function(){
  'use strict';
  var $ = function(id){ return document.getElementById(id); };
  var unit = document.body.getAttribute('data-unit');
  var params = new URLSearchParams(location.search);
  var embedded = params.get('embed') === '1' || window.self !== window.top;
  /* the furniture: `want` is what the visitor asked for (and what the button, the links and the page are told),
     `on` is what stands in the rooms */
  var furn = { want: params.get('furnished') !== '0', on: false, busy: false, kit: null, landed: false, told: false };
  var bFurn = $('bFurn');
  /* starting furnished: the loading screen stays until the furniture is in, but at most HOLD_MS once the rooms are
     ready; after that the rooms open and the furniture comes in under the usual line, as after a press */
  var holding = furn.want, HOLD_MS = 8000;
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
    if (!load || !load.classList.contains('done')) { document.body.classList.remove('furn-wait'); cover(); return; }
    if (bar && msg) { bar.style.transform = 'scaleX(1)'; msg.textContent = 'Opening the door'; }
    /* the engine hides the screen 0.7 s after it is ready, which may be before, during or after this: .furn-lift keeps
       it on show until our own fade has run; two frames first, so the furnished room is drawn under it */
    document.body.classList.add('furn-lift');
    requestAnimationFrame(function(){ requestAnimationFrame(function(){
      document.body.classList.remove('furn-wait'); cover();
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

  /* the areas are not named in the walkthrough: the engine's row of room buttons, its "you are in" line and the
     plan's room names are not shown (walk.css hides the first two; unit.json gives the rooms no names to draw) */

  /* a line in the engine's toast (#flash is a live region, so it is also read out). The engine hides #flash 2.2 s after
     each toast of its own, whatever shows by then, and app.js cannot change: `keep` remembers the line of ours that is
     on show and for how long, so a stale hide is undone at once (before anything is drawn or read out), and a line the
     engine's toast replaced comes back, with its whole time, once that toast has gone. `done` runs only once a line
     has stood its full time. A line already on show is not written again when it is only kept up, so it is not read out
     twice; asked for again (a second failure), it is blanked for a frame and written back (`anew`), so it is read out
     again: out of sight meanwhile, it comes back with its usual entrance rather than a flicker */
  var flashT = 0, keep = null, anew = 0;
  /* finish a pending re-write at once, when the line is taken down or another takes its place */
  function unblank(f, text){
    if (!anew) return;
    cancelAnimationFrame(anew); anew = 0;
    f.style.opacity = f.style.animation = '';
    if (!f.textContent) f.textContent = text;
  }
  function flash(text, ms, done){
    var f = $('flash'); if (!f) return;
    ms = ms || 3200;
    unblank(f, keep ? keep.text : text);
    if (!f.hidden && f.textContent === text) {
      f.textContent = ''; f.style.opacity = '0'; f.style.animation = 'none';
      anew = requestAnimationFrame(function(){ anew = requestAnimationFrame(function(){ unblank(f, text); }); });
    } else if (f.hidden || f.textContent !== text) f.textContent = text;
    f.hidden = false;
    keep = { text: text, ms: ms, until: Date.now() + ms, done: done };
    clearTimeout(flashT);
    flashT = setTimeout(function(){
      var k = keep; if (!k || k.text !== text) return;
      unblank(f, text);
      keep = null;
      if (f.textContent === text) f.hidden = true;
      if (k.done) k.done();
    }, ms);
  }
  function unflash(text){
    var f = $('flash'); if (!f) return;
    if (keep && keep.text === text) { unblank(f, text); keep = null; clearTimeout(flashT); }
    if (f.textContent === text) f.hidden = true;
  }
  (function(){
    var f = $('flash'); if (!f || !window.MutationObserver) return;
    new MutationObserver(function(){
      var k = keep; if (!k || (anew && !f.textContent && !f.hidden)) return;   /* our own blank, before the line is written back */
      if (f.textContent === k.text) { if (f.hidden && Date.now() < k.until) f.hidden = false; return; }
      clearTimeout(flashT);                                           /* the engine's toast is over ours: wait for it to go */
      if (f.hidden) { keep = null; flash(k.text, k.ms, k.done); }
    }).observe(f, { attributes: true, attributeFilter: ['hidden'], childList: true, characterData: true, subtree: true });
  })();

  /* embedded in the homepage */
  var close = $('bClose');
  /* inside the sheet the loading screen covers the whole frame, the title card and its Close button with it: while it is
     up (loading, held for the furniture, or showing an error), body.load-up raises Close above it (walk.css), so the
     sheet can always be closed by touch, not only with Esc */
  function cover(){
    if (!embedded || !load) return;
    var up = document.body.classList.contains('furn-wait') || (!load.hidden && !load.classList.contains('done'));
    if (document.body.classList.contains('load-up') !== up) document.body.classList.toggle('load-up', up);
  }
  function tell(type){
    try { if (window.parent !== window) window.parent.postMessage({ source: 'sidesuites-walk', type: type, unit: unit, furnished: furn.want }, location.origin); } catch (e) {}
  }
  /* the unit switch and the address carry the sheet and the furniture along: furnished, the default, needs no word in
     a link (the address keeps a furnished=1 it came with); empty is furnished=0 */
  var segs = [].map.call(document.querySelectorAll('.seg a'), function(a){ return { a: a, base: a.getAttribute('href') }; });
  function sync(){
    var q = (embedded ? ['embed=1'] : []).concat(furn.want ? [] : ['furnished=0']).join('&');
    segs.forEach(function(s){ s.a.href = s.base + (q ? '?' + q : ''); });
    if (bFurn) {
      bFurn.setAttribute('aria-pressed', furn.want ? 'true' : 'false');
      if (furn.busy && furn.want) bFurn.setAttribute('aria-busy', 'true'); else bFurn.removeAttribute('aria-busy');   /* busy only while it is wanted and on its way */
    }
    if ((params.get('furnished') !== '0') !== furn.want) try {
      if (furn.want) params.delete('furnished'); else params.set('furnished', '0');
      var s = params.toString();
      history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } catch (e) {}
  }

  /* ---------- furnished ---------- */
  var WAIT = 'Bringing in the furniture', NOTE = 'Furniture shows what fits. It is not included.',
      FAIL = 'The furniture did not load. Check your connection and try again.';
  /* run a script that has been fetched as text, as if it had been loaded from its address */
  function run(src, text){
    var s = document.createElement('script');
    s.text = text + '\n//# sourceURL=' + new URL(stamp(src), location.href).href;
    document.head.appendChild(s);
  }
  /* the engine, up and drawing (or the reason it is not). One watch for the page, so all that waits on it (the kit, its
     limit, the held screen's limit) goes on in the same turn, however late a starved page gets to it; a watch that
     failed is not kept, so a later ask looks again */
  var up = null;
  function engine(){
    if (up) return up;
    up = new Promise(function(ok, no){
      var t0 = Date.now();
      (function wait(){
        if (window.__wt && window.__wt.ready) return ok();
        if (load && load.classList.contains('err')) return no(new Error('the walkthrough did not start'));
        if (Date.now() - t0 > 180000) return no(new Error('the walkthrough took too long to start'));
        setTimeout(wait, 60);
      })();
    });
    up.catch(function(){ up = null; });
    return up;
  }
  /* the furniture code and this unit's layout: fetched once, and only when asked for.
     - side by side: the three scripts are fetched as text together with the layout, and each runs, in their order, as
       soon as it and the ones before it are in (catalog.js; decor.js, which adds to the catalog; furn.js, which works
       on it);
     - only what is missing: a try after a failed one fetches and runs only the files that are not running yet (the
       catalog again means the décor and furn.js again, as both bind to the catalog they find);
     - with a limit: KIT_MS from the moment the rooms are ready (or from the press, when they already are). A file that
       is not in by then is aborted, so it can never run late, and the try fails the ordinary way: the screen lifts,
       the button goes off, the line says so and the homepage is told */
  var KIT_MS = 15000;
  function kit(){
    if (furn.kit) return furn.kit;
    var stop = window.AbortController ? new AbortController() : null, over = false, C = window.SSCatalog;
    var need = [['../catalog.js', !C], ['../decor.js', !C || !C.ITEMS.decor_art_a], ['../furn.js', !C || !window.__furn]]
      .filter(function(f){ return f[1]; }).map(function(f){ return f[0]; });
    var get = function(src){
      return fetch(stamp(src), stop ? { signal: stop.signal } : {}).then(function(r){ if (!r.ok) throw new Error(src + ' ' + r.status); return r; },
        function(e){ throw new Error(src + ' did not load (' + e.message + ')'); });
    };
    var texts = need.map(function(src){ var t = get(src).then(function(r){ return r.text(); }); t.catch(function(){}); return t; });
    var code = need.reduce(function(p, src, i){
      return p.then(function(){ return texts[i]; }).then(function(text){ if (!over) run(src, text); });
    }, Promise.resolve());
    var layout = get('layout.json').then(function(r){ return r.json(); }), ready = engine();
    furn.kit = new Promise(function(ok, no){
      var timer = 0;
      var end = function(err, L){
        if (over) return;
        over = true; clearTimeout(timer);
        if (err) { if (stop) stop.abort(); no(err); } else { furn.landed = true; ok(L); }
      };
      ready.then(function(){
        if (!over) timer = setTimeout(function(){ end(new Error('the furniture was not in after ' + KIT_MS / 1000 + ' s')); }, KIT_MS);
      }, function(){});
      Promise.all([code, layout, ready]).then(function(a){
        if (over) return;
        var L = a[1];
        if (!window.SSCatalog || !window.SSCatalog.ITEMS.decor_art_a || !window.__furn) throw new Error('the furniture code did not start');
        if (!L || !Array.isArray(L.items) || !L.items.length) throw new Error('layout.json has no furniture');
        end(null, L);
      }).catch(end);
    });
    furn.kit.catch(function(){ furn.kit = null; });        /* a later try starts over */
    return furn.kit;
  }
  /* the first time the furniture is in, say once that it is an example. It counts as said only once it has stood its
     whole time: turned off before that (or never shown), it is said again the next time */
  function note(ms){
    setTimeout(function(){ if (furn.on && !furn.told) flash(NOTE, 4200, function(){ furn.told = true; }); }, ms);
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
    var held = false;
    var slow = setTimeout(function(){ if (furn.busy && furn.want && !holding) flash(WAIT, 60000); }, 450);
    var settle = function(){ clearTimeout(slow); unflash(WAIT); furn.busy = false; sync(); };
    kit().then(function(L){
      if (!furn.want) return;                              /* turned off again while it loaded */
      /* a copy, so folding the futon never edits the saved layout. Behind the held loading screen the visitor is stood
         at the layout's start; once the rooms are open (the screen was let go first) they stay where they are */
      held = holding;
      if (!window.__furn.apply(JSON.parse(JSON.stringify(L.items)).concat(window.SSDecor ? window.SSDecor.items(unit, L.items) : []), { stops: L.stops, start: L.start, place: held })) throw new Error('the walkthrough engine has no furniture hook');
      furn.on = true;
    }).then(function(){
      settle();
      reconcile();                                         /* lets the held loading screen go, or acts on a tap made meanwhile */
      if (furn.on && !furn.told) note(held ? 1000 : 0);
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
    /* the lines follow the button at once: nothing about the furniture stays over rooms the visitor asked to keep empty,
       and turned on again while the files are still on their way, the wait is said again */
    if (!furn.want) { unflash(WAIT); unflash(NOTE); }
    else if (furn.busy && !holding) flash(WAIT, 60000);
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
    if (load && window.MutationObserver) new MutationObserver(cover).observe(load, { attributes: true, attributeFilter: ['class', 'hidden'] });
    cover();
    /* the model switch replaces this page instead of adding one to the history (a plain click or Enter only: a click
       that opens a new tab or window is left to the browser) */
    segs.forEach(function(s){
      s.a.addEventListener('click', function(e){
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        location.replace(s.a.href);
      });
    });
  }
  sync();
  if (embedded) tell('unit');
  if (furn.want) reconcile();
  /* the opening view, when the page names one (body data-start="x,y,lookX,lookY,tip", in inches and degrees): the
     engine opens at unit.json's start, and the visitor is stood here instead while the loading screen is still up.
     Opened furnished, the layout's own start (the same view) is used when the furniture comes in */
  var start = (document.body.getAttribute('data-start') || '').split(',').map(Number);
  if (start.length === 5 && start.every(isFinite) && !holding) engine().then(function(){
    var n = window.__wt.nav;
    if (n.path || (load && load.hidden)) return;           /* already on the move, or the rooms are long open */
    window.__wt.pose(start[0], start[1], Math.atan2(start[3] - start[1], start[2] - start[0]) * 180 / Math.PI, start[4]);
  }, function(){});
  /* the held screen's limit: the rooms open HOLD_MS after they are ready, with the furniture still on its way (not when
     it is in and only waiting its turn to be put in the rooms: that opens the screen itself, at the layout's start) */
  if (holding) engine().then(function(){
    setTimeout(function(){
      if (!holding || !furn.busy || furn.landed) return;
      lift();
      if (furn.want) flash(WAIT, 60000);
    }, HOLD_MS);
  }, function(){});
})();
