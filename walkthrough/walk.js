/* Sidesuites walkthrough chrome: small helpers around the engine (app.js, built from tools/walk/render/engine).
   - the loading screen reads the engine's progress bar and shows it as a percentage, and turns red on an error
   - "Furnished" (#bFurn) puts the owner's furniture layout into the rooms, with a few pieces of décor beside it
     (decor.js: two paintings, books, a candle). A walkthrough OPENS FURNISHED (as the homepage does); ?furnished=0
     opens it empty (?furnished=1, or no value, opens it furnished), and the button takes the furniture out and puts it
     back. Its code (catalog.js, decor.js, furn.js) and the unit's layout.json are fetched only while it is wanted.
     The rooms' light goes with it: every interior, and the empty rooms, is a "look" the engine fetches (furn.js says
     what a look is); the first one, which the address names, comes with the engine's own files
   - inside the homepage's sheet (an iframe, or ?embed=1) a Close button and Esc hand control back to the page,
     the unit switch keeps the sheet and the furniture, and the page is told which unit is showing and whether
     it is furnished: { source: 'sidesuites-walk', type: 'unit' | 'furnished' | 'close', unit, furnished }; there, the
     loading screen leaves the Close button on top, and the unit switch replaces the page rather than adding to the
     history (the homepage keeps one entry of its own while the sheet is open, so that the browser's Back closes it)
   - interior styles (?style=<id>; none, or sidesuites, is the owner's own layout and décor): the "Style" button in the
     title card opens a short menu of the styles listed in ../styles/index.json whose two files are there for this
     unit (../styles/<id>.js, the style's pieces, and <unit>/styles/<id>.json, its layout). Picking one turns the
     furniture on and swaps it in place, without reloading: __furn.clear(), then __furn.apply() with the style's
     items, stops and start. The owner's décor (SSDecor.items) goes only with the default. A style that does not load
     says so in one line and the default comes back. The address, the unit switch and the messages to the homepage
     carry the style (style=<id>, left out for the default). The menu's words follow the site's language (?lang=, or
     the homepage's saved choice), English or Spanish */
(function(){
  'use strict';
  var $ = function(id){ return document.getElementById(id); };
  var unit = document.body.getAttribute('data-unit');
  var params = new URLSearchParams(location.search);
  var embedded = params.get('embed') === '1' || window.self !== window.top;
  /* the furniture: `want` is what the visitor asked for (and what the button, the links and the page are told),
     `on` is what stands in the rooms */
  /* `style` is the interior style asked for, `shown` the one standing in the rooms (while `on`) */
  var DEF = 'sidesuites', okStyle = function(v){ return typeof v === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(v); };
  var furn = { want: params.get('furnished') !== '0', on: false, busy: false, kits: {}, landed: false, told: false,
    style: okStyle(params.get('style')) ? params.get('style') : DEF, shown: null, later: null };
  /* the language of the style menu and its lines: ?lang=es, or the homepage's saved choice; English otherwise */
  var LANG = (function(){
    var l = params.get('lang');
    if (l !== 'en' && l !== 'es') { try { l = localStorage.getItem('sidesuite-lang'); } catch (e) { l = null; } }
    return l === 'es' ? 'es' : 'en';
  })();
  var WORDS = {
    en: { style: 'Style', menu: 'Interior style', named: 'Interior style: ', sfail: 'That style did not load. Here is the Sidesuites furniture.' },
    es: { style: 'Estilo', menu: 'Estilo interior', named: 'Estilo interior: ', sfail: 'Ese estilo no cargó. Aquí están los muebles de Sidesuites.' }
  }[LANG];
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
      if (p !== last && !/did not load|could not start/.test(msg.textContent)) { last = p; msg.textContent = p >= 100 ? (holding ? 'Bringing in the furniture' : 'Opening the door') : 'Loading the rooms · ' + p + '%'; }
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

  /* a phone, upright or on its side, starts with the help card closed (walk.css hides it there unless the ? button opens it): the ? button shows as off.
     The same when a tablet is turned upright and the card makes room */
  var small = window.matchMedia && matchMedia('(max-width:820px), (pointer:coarse) and (max-height:500px)');
  function noHelp(){
    var help = document.getElementById('help'), bHelp = document.getElementById('bHelp');
    if (!small.matches || !help || help.getAttribute('data-keep') === '1') return;
    help.hidden = true;
    if (bHelp) bHelp.setAttribute('aria-pressed', 'false');
  }
  if (small) { noHelp(); if (small.addEventListener) small.addEventListener('change', noHelp); }

  /* the areas are not named in the walkthrough: the engine's row of room buttons, its "you are in" line and the
     plan's room names are not shown (walk.css hides the first two; unit.json gives the rooms no names to draw) */

  /* a line in the engine's toast (#flash is a live region, so it is also read out). The engine hides #flash 2.2 s after
     each toast of its own, whatever shows by then: `keep` remembers the line of ours that is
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
    try { if (window.parent !== window) window.parent.postMessage({ source: 'sidesuites-walk', type: type, unit: unit, furnished: furn.want, style: furn.style }, location.origin); } catch (e) {}
  }
  /* the unit switch and the address carry the sheet and the furniture along: furnished, the default, needs no word in
     a link (the address keeps a furnished=1 it came with); empty is furnished=0 */
  var segs = [].map.call(document.querySelectorAll('.seg a'), function(a){ return { a: a, base: a.getAttribute('href') }; });
  function sync(){
    var q = (embedded ? ['embed=1'] : []).concat(furn.want ? [] : ['furnished=0']).concat(furn.style === DEF ? [] : ['style=' + furn.style])
      .concat(params.get('lang') === LANG ? ['lang=' + LANG] : []).join('&');
    segs.forEach(function(s){ s.a.href = s.base + (q ? '?' + q : ''); });
    if (bFurn) {
      bFurn.setAttribute('aria-pressed', furn.want ? 'true' : 'false');
      if (furn.busy && furn.want) bFurn.setAttribute('aria-busy', 'true'); else bFurn.removeAttribute('aria-busy');   /* busy only while it is wanted and on its way */
    }
    picker.sync();
    var was = params.toString();
    if (furn.want) params.delete('furnished'); else params.set('furnished', '0');
    if (furn.style === DEF) params.delete('style'); else params.set('style', furn.style);
    if (params.toString() !== was) try {
      var s = params.toString();
      history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } catch (e) {}
  }

  /* ---------- the interior styles: a "Style" button in the title card and its menu ----------
     A menu button (aria-haspopup="menu"): Enter, Space or Down opens it on the style in the rooms, the arrow keys,
     Home and End move through it, Enter or Space picks, Esc or Tab closes it (Esc then goes no further: in the
     homepage's sheet it would close the sheet), and so does a press outside it. The button shows only once the list
     has come and at least one style has both of its files for this unit (asked for with HEAD requests), and a style
     shows only then, so a half-built style is never offered */
  var picker = (function(){
    var box = null, btn = null, menu = null, cur = null, list = [], open = false;
    function label(id){
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i][LANG] || list[i].en || id;
      return id === DEF ? 'Sidesuites' : id;
    }
    function items(){ return menu ? [].slice.call(menu.querySelectorAll('[role="menuitemradio"]')) : []; }
    function sync(){
      if (!btn) return;
      var name = label(furn.style);
      cur.textContent = name;
      btn.setAttribute('aria-label', WORDS.named + name);
      if (furn.busy && furn.want && furn.style !== furn.shown) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy');
      items().forEach(function(b){ b.setAttribute('aria-checked', b.getAttribute('data-style') === furn.style ? 'true' : 'false'); });
    }
    function show(focusLast){
      if (!menu || open) return;
      open = true; menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); box.parentNode.classList.add('style-open');
      var all = items(), on = all.filter(function(b){ return b.getAttribute('aria-checked') === 'true'; })[0];
      (focusLast ? all[all.length - 1] : on || all[0]).focus();
    }
    function hide(refocus){
      if (!open) return;
      open = false; menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); box.parentNode.classList.remove('style-open');
      if (refocus) btn.focus();
    }
    function build(){
      box = document.createElement('div'); box.className = 'style-pick'; box.hidden = true;
      if (LANG !== 'en') box.lang = LANG;                          /* the page itself is in English */
      btn = document.createElement('button'); btn.type = 'button'; btn.id = 'bStyle'; btn.className = 'style-btn'; btn.setAttribute('data-ic', 'style');
      btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'styleMenu');
      var lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.textContent = WORDS.style;
      cur = document.createElement('span'); cur.className = 'cur';
      btn.appendChild(lbl); btn.appendChild(cur);
      menu = document.createElement('div'); menu.id = 'styleMenu'; menu.className = 'style-menu'; menu.hidden = true;
      menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', WORDS.menu);
      box.appendChild(btn); box.appendChild(menu);
      var title = $('title'), meta = title && title.querySelector('.meta');
      if (!title) return false;
      if (meta && meta.nextSibling) title.insertBefore(box, meta.nextSibling); else title.appendChild(box);
      btn.addEventListener('click', function(){ if (open) hide(false); else show(false); });
      btn.addEventListener('keydown', function(e){
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); show(e.key === 'ArrowUp'); }
      });
      menu.addEventListener('keydown', function(e){
        var all = items(), i = all.indexOf(document.activeElement), k = e.key;
        if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(true); return; }
        if (k === 'Tab') { hide(false); return; }
        var to = k === 'ArrowDown' ? (i + 1) % all.length : k === 'ArrowUp' ? (i - 1 + all.length) % all.length : k === 'Home' ? 0 : k === 'End' ? all.length - 1 : -1;
        if (to >= 0) { e.preventDefault(); e.stopPropagation(); all[to].focus(); return; }
        if (k === ' ' || k === 'Enter') e.stopPropagation();        /* the button's own click picks it; the engine is not told */
        else if (/^Arrow|^Key[WASD]$/.test(e.code || '')) e.stopPropagation();   /* the arrow and WASD keys move the menu, not the visitor */
      });
      document.addEventListener('pointerdown', function(e){ if (open && !box.contains(e.target)) hide(false); }, true);
      return true;
    }
    function add(s){
      var b = document.createElement('button');
      b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', 'menuitemradio'); b.setAttribute('data-style', s.id);
      b.setAttribute('aria-checked', 'false');
      var t = document.createElement('span'); t.textContent = s[LANG] || s.en || s.id; b.appendChild(t);
      b.addEventListener('click', function(){ hide(true); choose(s.id); });
      /* in the list's own order, whatever order the checks come back in */
      var after = items().filter(function(o){ return +o.getAttribute('data-n') < s.n; }).pop();
      b.setAttribute('data-n', s.n);
      if (after) menu.insertBefore(b, after.nextSibling); else menu.insertBefore(b, menu.firstChild);
    }
    /* fetch the list, then ask for each style's two files; offer it once both are there */
    function load(){
      var head = function(src){ return fetch(stamp(src), { method: 'HEAD', cache: 'no-cache' }).then(function(r){ return r.ok; }, function(){ return false; }); };
      fetch(stamp('../styles/index.json')).then(function(r){ if (!r.ok) throw new Error('styles/index.json ' + r.status); return r.json(); }).then(function(ix){
        list = (Array.isArray(ix) ? ix : ix && ix.styles || []).filter(function(s){ return s && okStyle(s.id); });
        list.forEach(function(s, n){ s.n = n; });
        if (!list.length || !build()) return;
        var offered = 0;
        list.forEach(function(s){
          /* the unit's layout first: a style still being built for this unit costs one request */
          var ok = s.id === DEF ? Promise.resolve(true) : head('styles/' + s.id + '.json').then(function(yes){ return yes && head('../styles/' + s.id + '.js'); });
          ok.then(function(yes){
            if (!yes) return;
            add(s);
            if (s.id !== DEF && ++offered === 1) box.hidden = false;       /* worth a button once there is a choice */
            sync();
          });
        });
        sync();
      }).catch(function(e){ console.warn('interior styles: ' + e.message); });
    }
    return { sync: sync, load: load, label: label };
  })();
  /* a style picked in the menu: the furniture comes on in that style */
  function choose(id){
    if (!okStyle(id)) return;
    if (id === furn.style && furn.want) return;
    var was = furn.want;
    furn.style = id; furn.want = true;
    unflash(WORDS.sfail); furn.later = null;
    sync(); if (!was) tell('furnished'); tell('style');
    if (furn.busy && !holding) flash(WAIT, 60000);
    reconcile();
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
  /* the furniture code and a layout: fetched once for each style, and only when asked for.
     - side by side: the scripts are fetched as text together with the layout, and each runs, in their order, as soon
       as it and the ones before it are in (catalog.js; decor.js, which adds to the catalog; furn.js, which works on it;
       then, for an interior style, ../styles/<style>.js, which adds the style's pieces to the catalog);
     - only what is missing: a try after a failed one, or another style, fetches and runs only the files that are not
       running yet (the catalog again means the décor, furn.js and the style again, as all bind to the catalog they find);
     - the layout: <unit>/layout.json for the default, <unit>/styles/<style>.json for a style;
     - with a limit: KIT_MS from the moment the rooms are ready (or from the press, when they already are). A file that
       is not in by then is aborted, so it can never run late, and the try fails the ordinary way: the screen lifts,
       the button goes off, the line says so and the homepage is told */
  var KIT_MS = 15000;
  /* a style's pieces are in this catalog: the style file prefixes every id with the style's own */
  function styled(C, style){
    for (var k in C.ITEMS) if (k.indexOf(style + '_') === 0) return true;
    return false;
  }
  function kit(style){
    if (furn.kits[style]) return furn.kits[style];
    var stop = window.AbortController ? new AbortController() : null, over = false, C = window.SSCatalog;
    var need = [['../catalog.js', !C], ['../decor.js', !C || !C.ITEMS.decor_art_a], ['../furn.js', !C || !window.__furn]]
      .concat(style === DEF ? [] : [['../styles/' + style + '.js', !C || !styled(C, style)]])
      .filter(function(f){ return f[1]; }).map(function(f){ return f[0]; });
    var get = function(src){
      return fetch(stamp(src), stop ? { signal: stop.signal } : {}).then(function(r){ if (!r.ok) throw new Error(src + ' ' + r.status); return r; },
        function(e){ throw new Error(src + ' did not load (' + e.message + ')'); });
    };
    var texts = need.map(function(src){ var t = get(src).then(function(r){ return r.text(); }); t.catch(function(){}); return t; });
    var code = need.reduce(function(p, src, i){
      return p.then(function(){ return texts[i]; }).then(function(text){ if (!over) run(src, text); });
    }, Promise.resolve());
    var file = style === DEF ? 'layout.json' : 'styles/' + style + '.json';
    var layout = get(file).then(function(r){ return r.json(); }), ready = engine();
    var k = furn.kits[style] = new Promise(function(ok, no){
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
        var L = a[1], Cn = window.SSCatalog;
        if (!Cn || !Cn.ITEMS.decor_art_a || !window.__furn) throw new Error('the furniture code did not start');
        if (!L || !Array.isArray(L.items) || !L.items.length) throw new Error(file + ' has no furniture');
        var known = L.items.filter(function(it){ return it && Cn.ITEMS[it.type]; }).length;
        if (!known) throw new Error(file + ': none of its pieces is in the catalog');
        if (known < L.items.length) console.warn(file + ': ' + (L.items.length - known) + ' piece(s) of an unknown type are left out');
        end(null, L);
      }).catch(end);
    });
    k.catch(function(){ if (furn.kits[style] === k) delete furn.kits[style]; });   /* a later try starts over */
    return k;
  }
  /* the light and the pieces made for an interior (or for the empty rooms), which the engine fetches and keeps. A look
     is the largest thing a style brings, so it has a longer limit of its own */
  var LOOK_MS = 60000;
  function look(style){
    return engine().then(function(){
      return new Promise(function(ok, no){
        var t = setTimeout(function(){ no(new Error('its light was not in after ' + LOOK_MS / 1000 + ' s')); }, LOOK_MS);
        window.__wt.world.fetchLook(style === DEF ? 'default' : style).then(function(L){ clearTimeout(t); ok(L); }, function(e){ clearTimeout(t); no(e); });
      });
    });
  }
  /* no furniture: the rooms go to the light of the empty look as soon as it is in, unless the furniture is back by then */
  function vacant(){
    look('empty').then(function(L){ if (!furn.on && !furn.busy) { window.__wt.world.showLook(L); window.__wt.invalidate(6); } },
      function(e){ console.warn('empty rooms: ' + e.message); });
  }
  /* the first time the furniture is in, say once that it is an example. It counts as said only once it has stood its
     whole time: turned off before that (or never shown), it is said again the next time */
  function note(ms){
    setTimeout(function(){ if (furn.on && !furn.told) flash(NOTE, 4200, function(){ furn.told = true; }); }, ms);
  }
  /* bring the rooms to what was last asked for (furnished or empty, and which style); one run at a time, so quick taps
     cannot cross */
  function reconcile(){
    if (furn.busy) return;
    var showing = furn.on ? furn.shown : null, target = furn.want ? furn.style : null;
    if (showing === target) { lift(); return; }
    if (!furn.want) {
      try { if (window.__furn) window.__furn.clear(); } catch (e) { console.error(e); }
      furn.on = false; furn.shown = null;
      vacant();
      return;
    }
    var style = furn.style;
    furn.busy = true; sync();
    var held = false;
    var slow = setTimeout(function(){ if (furn.busy && furn.want && !holding) flash(WAIT, 60000); }, 450);
    var settle = function(){ clearTimeout(slow); unflash(WAIT); furn.busy = false; sync(); };
    Promise.all([kit(style), look(style)]).then(function(a){
      var L = a[0];
      if (!furn.want || furn.style !== style) return;      /* turned off again, or another style picked, while it loaded */
      /* a copy, so folding the futon never edits the saved layout. Behind the held loading screen the visitor is stood
         at the layout's start; once the rooms are open (the screen was let go first) they stay where they are. The
         owner's décor goes with the owner's layout only */
      held = holding;
      var items = JSON.parse(JSON.stringify(L.items));
      if (style === DEF && window.SSDecor) items = items.concat(window.SSDecor.items(unit, L.items));
      if (furn.on) { window.__furn.clear(); furn.on = false; furn.shown = null; }   /* another style: out with the one in the rooms */
      if (!window.__furn.apply(items, { stops: L.stops, start: L.start, place: held, look: a[1] })) throw new Error('the walkthrough engine has no furniture hook');
      furn.on = true; furn.shown = style;
    }).then(function(){
      settle();
      reconcile();                                         /* lets the held loading screen go, or acts on a tap made meanwhile */
      if (furn.on && furn.later) {                         /* a style that did not load: say so first, then the usual note */
        var line = furn.later; furn.later = null;
        setTimeout(function(){ flash(line, 5200, function(){ if (furn.on && !furn.told) note(0); }); }, held ? 1000 : 0);
      } else if (furn.on && !furn.told) note(held ? 1000 : 0);
    }, function(err){
      if (style !== DEF && furn.style === style) console.warn('interior style ' + style + ': ' + err.message); else console.error(err);
      furn.on = !!(window.__furn && window.__furn.on && window.__furn.on());
      if (!furn.on) furn.shown = null;
      settle();
      /* a style that failed: back to the owner's own furniture, with a line that says so */
      if (style !== DEF && furn.want && furn.style === style) {
        furn.style = DEF; sync(); tell('style');
        if (window.__wt && window.__wt.ready && !holding) flash(WORDS.sfail, 5200); else furn.later = WORDS.sfail;
        reconcile();
        return;
      }
      if (furn.want) {
        furn.want = false; sync(); tell('furnished');
        /* say so where it can be read: at once in the rooms, or once the loading screen has cleared */
        if (window.__wt && window.__wt.ready) flash(FAIL, 5200);
        else engine().then(function(){ setTimeout(function(){ if (!furn.want) flash(FAIL, 5200); }, 900); }, function(){});
        if (!furn.on) vacant();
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
  /* a hand on the button: what it will show next is fetched ahead, so the rooms change with the press */
  if (bFurn) ['pointerenter', 'focus'].forEach(function(ev){
    bFurn.addEventListener(ev, function(){ if (window.__wt && window.__wt.ready && !furn.busy) look(furn.on ? 'empty' : furn.style).catch(function(){}); });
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
  /* the style menu: its list and checks wait for the rooms, so they never hold up the engine's own files */
  engine().then(function(){ picker.load(); }, function(){});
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
