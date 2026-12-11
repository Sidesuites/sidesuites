/* Sidenet for renters (/sidenet/).
   Sign up (the $200 x 12 pass is saved right away) -> pick neighborhoods in order on the map -> yearly pay and household
   -> "coming soon" thank-you -> a simple signed-in home. Everything runs in the page; the account lives in this
   browser (localStorage) and every sign-up and answer is sent to the team:
   - to the Sidesuites backend (tools/team-backend, actions sidenet_join / sidenet_update / sidenet_code / sidenet_login)
     once its URL is set in /js/team-api.js;
   - until then, or if the backend fails, as a Web3Forms email to the team, like the other sidesuites.com forms.
   Sends wait in an outbox (localStorage) and retry on the next visit, so a dropped connection loses nothing.
   Renters never see "AMI": their pay is turned into a % of area median income only in what the team receives. */
(function () {
  'use strict';
  var KEY = 'sidenet.renter.v1', MAX = 10, PASS = { amount: 200, months: 12 };
  var W3F = { url: 'https://api.web3forms.com/submit', key: '771e2aee-e235-4471-bb98-3729b756df6f' };
  var SITE = 'https://sidesuites.com/sidenet/';
  var script = document.currentScript;
  var BASE = script ? script.src.replace(/rent\/rent\.js(\?.*)?$/, '') : '/sidenet/';
  var doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var first = function (name) { return String(name || '').trim().split(/\s+/)[0] || ''; };
  var today = function () { return new Date().toISOString().slice(0, 10); };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------------ state
  var S = (function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function me() { return S.on && S.acct ? S.acct : null; }

  // ------------------------------------------------------------------ data
  var D = { areas: null, byZ: {}, ami: null };
  var ready = Promise.all([
    fetch(BASE + 'rent/areas.json').then(function (r) { return r.json(); }),
    fetch(BASE + 'app/ami-limits.json').then(function (r) { return r.json(); }).catch(function () { return null; })
  ]).then(function (r) {
    D.map = r[0]; D.areas = r[0].areas; D.ami = r[1];
    D.areas.forEach(function (a) { D.byZ[a.z] = a; });
    D.open = D.areas.filter(function (a) { return a.s !== 'no'; });
    $$('[data-count="go"]').forEach(function (e) { e.textContent = D.open.length; });
    if (S.acct && S.acct.areas) { var kept = S.acct.areas.filter(function (z) { return D.byZ[z] && D.byZ[z].s !== 'no'; }); if (kept.length !== S.acct.areas.length) { S.acct.areas = kept; save(); } }
  }, function () { D.failed = true; toast('The map didn’t load. Check your connection and refresh the page.'); throw new Error('data'); });
  function area(z) { return D.byZ[z]; }
  function sub(a) { return (a.city && a.city !== a.n ? a.city + ' · ' : '') + a.z; }

  // ------------------------------------------------------------------ helpers
  var toastT;
  function toast(text) {
    var t = $('.toast'); if (t) t.remove();
    t = doc.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
    doc.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 3200);
  }
  function setErr(input, text) {
    input.setAttribute('aria-invalid', text ? 'true' : 'false');
    var id = input.getAttribute('aria-describedby'), box = id && doc.getElementById(id.split(' ')[0]);
    if (box && box.classList.contains('err')) box.textContent = text || '';
  }
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  // Full name = at least a first and a last name. Phone = a 10-digit US number (a leading 1 is fine), or + and 8 to 15 digits.
  function fullName(v) { v = String(v || '').trim().replace(/\s+/g, ' '); return /^\S{1,}\s\S{1,}/.test(v) && v.replace(/[^A-Za-z\u00C0-\u024F]/g, '').length >= 3 ? v : ''; }
  function phoneOf(v) {
    v = String(v || '').trim(); var d = v.replace(/\D/g, '');
    if (/^\+/.test(v) && !/^\+1\b/.test(v.replace(/\s/g, ' '))) return d.length >= 8 && d.length <= 15 ? '+' + d : '';
    if (d.length === 11 && d[0] === '1') d = d.slice(1);
    return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : '';
  }
  var NAME_ERR = 'Enter your first and last name.', PHONE_ERR = 'Enter a 10-digit phone number, like (305) 555-0123.';
  var MARK = '<svg viewBox="-1 -1 42 42" aria-hidden="true"><g fill="none" stroke-width="2.6" stroke-linecap="round"><path d="M14.3 13.6L8.58 7.66M24.36 13.29L29.05 7.78M12.54 21.79L7.1 23.96M24.97 24.13L33.31 31.95" stroke="#bcd8ff"/><g stroke="#fff"><circle cx="19.5" cy="19" r="7.5"/><circle cx="6.5" cy="5.5" r="3"/><circle cx="31" cy="5.5" r="3"/><circle cx="4.5" cy="25" r="2.8"/><circle cx="35.5" cy="34" r="3"/></g></g></svg>';
  function passHTML(a, cls) {
    var j = new Date((a && a.joined) || today()), since = MONTHS[j.getUTCMonth()] + ' ' + j.getUTCFullYear();
    return '<div class="pass ' + (cls || '') + '" role="img" aria-label="Sidenet pass: $200 off rent a month for your first 12 months in a Sidesuites home.">' +
      '<div class="pass-top"><span>Sidenet Pass</span>' + MARK + '</div>' +
      '<div class="pass-amt num">$' + PASS.amount + '<small> off rent a month</small></div>' +
      '<div class="pass-sub">Your first ' + PASS.months + ' months in a Sidesuites home</div>' +
      '<div class="pass-foot"><span>' + esc(a ? a.name : '') + '</span><span>' + (a && a.member ? 'No. ' + String(a.member).padStart(4, '0') : 'Since ' + since) + '</span></div></div>';
  }

  // ------------------------------------------------------------------ the money side (same rule as caps.js)
  function countyKey(z) { return window.SNCaps ? (SNCaps.countyOf(z) === 'broward' ? 'broward' : 'miami-dade') : 'miami-dade'; }
  function capFor(z, hh) {
    if (!D.ami || !window.SNCaps) return null;
    var beds = hh >= 2 ? 1 : 0, c = SNCaps.cap(D.ami, z, beds);
    return { gross: c.gross, beds: beds, kind: beds ? 'one-bedroom' : 'studio' };
  }
  function amiOf(annual, hh, z) {   // internal only: % of area median income for the household size (HUD: 50% limit x 2)
    if (!D.ami || !annual) return null;
    var c = D.ami.counties[countyKey(z)], i = Math.min(8, Math.max(1, hh)) - 1, median = c.vli50[i] * 2;
    var pct = Math.round(annual / median * 100);
    var band = annual <= c.vli50[i] ? 'up to 50%' : annual <= c.li80[i] ? '50 to 80%' : pct <= 120 ? '80 to 120%' : 'over 120%';
    return { pct: pct, band: band, median: median, county: c.name };
  }
  function annualOf(p) {
    if (!p || !(p.amount > 0)) return 0;
    return Math.round(p.per === 'hour' ? p.amount * (p.hours || 40) * 52 : p.per === 'month' ? p.amount * 12 : p.amount);
  }
  function payText(p) {
    if (!p) return '';
    return p.per === 'hour' ? '$' + (+p.amount).toFixed(2) + ' an hour, ' + (p.hours || 40) + ' hours a week' : p.per === 'month' ? usd(p.amount) + ' a month' : usd(p.amount) + ' a year';
  }

  // ------------------------------------------------------------------ outbox: send to the backend, else email
  function queue(kind) {
    var a = S.acct || {};
    S.outbox = S.outbox || [];
    if (kind === 'update' && S.outbox.some(function (i) { return i.kind === 'update' || i.kind === 'answers'; })) { save(); flush(); return; }
    S.outbox.push({ kind: kind, at: Date.now(), who: { name: a.name, email: a.email, token: a.token } });
    save(); flush();
  }
  function again() { flush.wait = false; flush(); }
  function payload(kind, a) {
    var areas = (a.areas || []).map(function (z, i) { var x = area(z); return (i + 1) + '. ' + (x ? x.n + ' (' + z + (x.city ? ', ' + x.city : '') + ')' : z); });
    var ann = a.annual || 0, top = (a.areas || [])[0], m = top ? amiOf(ann, a.hh || 1, top) : null, cap = top ? capFor(top, a.hh || 1) : null, ex = a.extras || {};
    return {
      kind: kind, role: 'renter', name: a.name || '', email: a.email || '', phone: a.phone || '', updates: a.updates === false ? 'No' : 'Yes',
      areas: areas.join(' | '), zips: (a.areas || []).join(','), top_zip: top || '',
      income: ann ? usd(ann) + ' a year' : '', pay_entered: payText(a.pay), household: a.hh ? String(a.hh) : '',
      budget: ann ? usd(ann * 0.3 / 12) + ' a month (30% of pay)' : '',
      ami: m ? m.pct + '% of area median (' + m.band + ', ' + m.county + ')' : '',
      top_cap: cap ? usd(cap.gross) + ' ' + cap.kind + ' in ' + top : '',
      move: ex.move || '', pets: ex.pets || '', car: ex.car || '', joined: a.joined || '', page: location.pathname,
      // raw values for the backend
      areaZips: a.areas || [], incomeYear: ann, hh: a.hh || 0, amiPct: m ? m.pct : '', amiBand: m ? m.band : '', ref: a.invitedBy || '', stage: kind === 'signup' ? 'Signed up' : kind === 'delete' ? 'Asked to delete' : a.finished ? 'Answered' : 'Signed up'
    };
  }
  var SUBJECT = { signup: 'new renter', answers: 'renter answers', update: 'renter update', 'delete': 'delete my account' };
  function mail(kind, d, keep) {
    var body = { access_key: W3F.key, subject: 'Sidenet: ' + SUBJECT[kind] + ' - ' + (d.name || d.email), from_name: 'Sidenet', replyto: d.email };
    ['name', 'email', 'phone', 'areas', 'income', 'pay_entered', 'household', 'budget', 'ami', 'top_cap', 'move', 'pets', 'car', 'updates', 'joined', 'stage', 'page'].forEach(function (k) { if (d[k]) body[k] = d[k]; });
    return fetch(W3F.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), keepalive: !!keep })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.success) throw new Error('mail'); return true; });
  }
  function backend(kind, d, who) {
    if (!window.SSTeam || !SSTeam.configured()) return Promise.reject(new Error('not-configured'));
    var tok = (S.acct && S.acct.token) || who.token;
    if (kind === 'delete' && !tok) return Promise.reject(new Error('no-token'));   // the team gets the email instead
    if (kind === 'extras') kind = 'update';
    if (kind === 'sync') tok = '';   // a member from before the backend: joins with everything they gave
    var call = kind === 'signup' || !tok ? SSTeam.post('sidenet_join', { data: d }) : SSTeam.post(kind === 'delete' ? 'sidenet_delete' : 'sidenet_update', { token: tok, data: d });
    return call.then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.error) || 'save');
      if (S.acct && (j.member || j.token)) { if (j.member) S.acct.member = j.member; if (j.ref) S.acct.ref = j.ref; if (j.token) S.acct.token = j.token; save(); }
      return true;
    });
  }
  var flushing = false;
  function flush(keep) {
    if (flushing || !S.outbox || !S.outbox.length) return;
    // neighborhood names and the AMI figures come from the map data: wait for it (sends without it if it fails)
    if (!D.areas && !D.failed) { if (!flush.wait) { flush.wait = true; ready.then(again, again); } return; }
    flushing = true;
    var item = S.outbox[0], a = item.kind === 'delete' ? item.who : (S.acct && S.acct.email === item.who.email ? S.acct : item.who);
    var d = payload(item.kind, a);
    backend(item.kind, d, item.who).catch(function () { if (item.kind === 'extras' || item.kind === 'sync') return true; return mail(item.kind, d, keep); }).then(function () { return true; }, function () { return false; }).then(function (ok) {
      flushing = false;
      if (ok) { S.outbox.shift(); save(); flush(keep); }
    });
  }
  window.addEventListener('online', function () { flush(); });

  // ------------------------------------------------------------------ the map (SVG built from areas.json)
  var NS = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs, parent) { var e = doc.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function boxOf(list, pad, minW) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(function (a) { x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y); x1 = Math.max(x1, a.x); y1 = Math.max(y1, a.y); });
    var w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (w < minW) w = minW; if (h < minW) h = minW;
    return [cx - w / 2, cy - h / 2, w, h];
  }

  function MapView(box, opts) {
    opts = opts || {};
    var self = this, vb = D.map.vb.slice(), full = vb.slice();
    var svg = sv('svg', { viewBox: vb.join(' '), preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true', focusable: 'false' });
    var clip = 'snclip' + (++MapView.n);   // nothing outside the view (the Everglades ends of the western ZIP codes)
    sv('rect', { x: full[0], y: full[1], width: full[2], height: full[3] }, sv('clipPath', { id: clip }, sv('defs', {}, svg)));
    var gA = sv('g', { 'clip-path': 'url(#' + clip + ')' }, svg), gZ = sv('g', {}, svg), gL = sv('g', {}, svg), gR = sv('g', {}, svg), gP = sv('g', {}, svg);
    var paths = {};
    D.areas.forEach(function (a) { paths[a.z] = sv('path', { d: a.p, 'class': 'a a-' + a.s, 'data-z': a.z }, gA); });
    var labels = (opts.labels === false ? [] : D.map.labels).map(function (l) { var t = sv('text', { 'class': 'lbl', 'text-anchor': 'middle' }, gL); t.textContent = l.t; return { el: t, x: l.x, y: l.y, w: l.t.length * 8.4 }; });
    // The big map: every ZIP code's number on its own shape, and its name under it once there's room (sizes in screen px)
    var zips = opts.zips ? D.areas.slice().sort(function (a, b) { return (b.r || 0) - (a.r || 0); }).map(function (a) {
      var g = sv('g', { 'class': 'zl zl-' + a.s }, gZ), t = sv('text', { 'class': 'zl-z' }, g), n = sv('text', { 'class': 'zl-n' }, g);
      t.textContent = a.z; n.textContent = a.n;
      g.style.display = 'none';
      return { a: a, g: g, t: t, n: n, zw: 42, nw: Math.max(42, a.n.length * 6 + 8), mode: '' };
    }) : [];
    box.insertBefore(svg, box.firstChild);
    var picks = [];
    function unit() { var r = svg.getBoundingClientRect(); return r.width ? Math.max(vb[2] / r.width, vb[3] / r.height) : vb[2] / 600; }
    function place() {
      var u = svg.getBoundingClientRect().width ? unit() * (opts.fixed ? 0.9 : 1) : vb[2] / 560;
      labels.forEach(function (l) { l.el.setAttribute('transform', 'translate(' + l.x + ' ' + l.y + ') scale(' + u + ')'); });
      $$('.pos', svg).forEach(function (p) { p.setAttribute('transform', 'translate(' + p.getAttribute('data-x') + ' ' + p.getAttribute('data-y') + ') scale(' + u + ')'); });
      placeZips(u);
    }
    // Labels that would overlap wait for more zoom: picked areas first, then the bigger shapes. City names show only
    // zoomed out, where the ZIP code names don't fit yet.
    function placeZips(u) {
      if (!zips.length) return;
      // what's on screen: the box shows more than the viewBox on its long side
      var r = svg.getBoundingClientRect(); if (!r.width) return;
      var zoom = full[2] / vb[2], city = zoom < 1.6, taken = [], cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2;
      var X0 = cx - r.width * u / 2, X1 = cx + r.width * u / 2, Y0 = cy - r.height * u / 2, Y1 = cy + r.height * u / 2;
      function inView(b) { return b[0] >= X0 + 4 * u && b[2] <= X1 - 4 * u && b[1] >= Y0 + 4 * u && b[3] <= Y1 - 4 * u; }
      // nothing under the buttons that float on the map
      [].forEach.call(box.children, function (el) {
        if (el === svg) return; var e = el.getBoundingClientRect(); if (!e.width) return;
        taken.push([X0 + (e.left - r.left - 4) * u, Y0 + (e.top - r.top - 4) * u, X0 + (e.right - r.left + 4) * u, Y0 + (e.bottom - r.top + 4) * u]);
      });
      function free(b) { for (var i = 0; i < taken.length; i++) { var o = taken[i]; if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false; } return true; }
      function bx(x, y, l, t, r, b) { return [x + l * u, y + t * u, x + r * u, y + b * u]; }
      picks.forEach(function (z) { var a = area(z); if (a) taken.push(bx(a.x, a.y, -15, -15, 15, 15)); });
      labels.forEach(function (l) { var b = bx(l.x, l.y, -l.w / 2, -11, l.w / 2, 6), on = city && inView(b) && free(b); l.el.style.display = on ? '' : 'none'; if (on) taken.push(b); });
      var order = zips.filter(function (L) { return picks.indexOf(L.a.z) >= 0; }).concat(zips.filter(function (L) { return picks.indexOf(L.a.z) < 0; }));
      order.forEach(function (L) {
        var a = L.a, pin = picks.indexOf(a.z) >= 0, mode = '';
        if (a.x >= X0 && a.x <= X1 && a.y >= Y0 && a.y <= Y1) {
          var top = pin ? 18 : -8, roomy = (a.r || 0) / u >= 15 || zoom >= 4, wn = Math.max(L.zw, L.nw) / 2, wz = L.zw / 2;
          var bn = bx(a.x, a.y, -wn, pin ? top : -15, wn, (pin ? top : -15) + 30), bz = bx(a.x, a.y, -wz, top, wz, top + 16);
          if (roomy && inView(bn) && free(bn)) { mode = 'n'; taken.push(bn); } else if (inView(bz) && free(bz)) { mode = 'z'; taken.push(bz); }
        }
        if (mode !== L.mode) {
          L.mode = mode; L.g.style.display = mode ? '' : 'none';
          var zy = pin ? 26 : mode === 'n' ? -7 : 0;
          L.t.setAttribute('y', zy); L.n.setAttribute('y', zy + 14); L.n.style.display = mode === 'n' ? '' : 'none';
        }
        if (mode) L.g.setAttribute('transform', 'translate(' + a.x + ' ' + a.y + ') scale(' + u + ')');
      });
    }
    function setView(v) { vb = v.slice(); svg.setAttribute('viewBox', vb.join(' ')); place(); }
    var anim;
    function fly(to, ms) {
      cancelAnimationFrame(anim);
      if (reduced || !ms) { setView(to); return; }
      var from = vb.slice(), t0 = performance.now();
      (function step(t) { var k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        setView(from.map(function (f, i) { return f + (to[i] - f) * e; })); if (k < 1) anim = requestAnimationFrame(step); })(t0);
    }
    this.svg = svg; this.fly = fly; this.place = place;
    this.full = function (ms) { fly(full, ms); };
    this.county = function (c, ms) {
      if (c === 'all') return fly(full, ms);
      var list = D.open.filter(function (a) { return a.c === c; });
      fly(boxOf(list, 45, 200), ms);
    };
    this.focus = function (z, ms) {
      var a = area(z); if (!a) return;
      var w = Math.min(vb[2], 260), h = w * (vb[3] / vb[2]);
      fly([a.x - w / 2, a.y - h / 2, w, h], ms == null ? 450 : ms);
      var p = paths[z]; p.classList.remove('flash'); void p.getBBox(); p.classList.add('flash');
      setTimeout(function () { p.classList.remove('flash'); }, 1900);
    };
    this.fitPicks = function (list, ms) {
      var as = list.map(area).filter(Boolean); if (!as.length) return fly(full, ms);
      var b = boxOf(as, 70, 230), r = (box.clientWidth || 4) / (box.clientHeight || 3);
      if (b[2] / b[3] < r) { var w = b[3] * r; b[0] -= (w - b[2]) / 2; b[2] = w; } else { var h = b[2] / r; b[1] -= (h - b[3]) / 2; b[3] = h; }
      fly(b, ms);
    };
    this.setPicks = function (list, o) {
      o = o || {};
      picks = list.slice();
      Object.keys(paths).forEach(function (z) { paths[z].classList.toggle('on', picks.indexOf(z) >= 0 && !o.stagger); paths[z].classList.remove('lit'); paths[z].style.animationDelay = ''; });
      gP.textContent = ''; gR.textContent = '';
      picks.forEach(function (z, i) {
        var a = area(z); if (!a) return;
        if (o.stagger) { var p = paths[z]; p.classList.add('on', 'lit'); p.style.animationDelay = (0.25 + i * 0.28) + 's'; }
        if (o.rings) { var r = sv('circle', { 'class': 'ring', r: 16 }, sv('g', { 'class': 'pos', 'data-x': a.x, 'data-y': a.y }, gR)); r.style.animationDelay = (0.6 + i * 0.28) + 's'; }
        var g = sv('g', { 'class': 'pin' }, sv('g', { 'class': 'pos', 'data-x': a.x, 'data-y': a.y }, gP));
        if (o.stagger) g.style.animationDelay = (0.35 + i * 0.28) + 's';
        sv('circle', { r: 14 }, g);
        var t = sv('text', { y: 0.5, 'font-size': 14 }, g); t.textContent = i + 1;
      });
      place();
    };
    this.path = function (z) { return paths[z]; };
    if (opts.interactive) interact(this, box, svg, function () { return vb; }, setView, full, opts);
    window.addEventListener('resize', place);
    requestAnimationFrame(place);
  }

  MapView.n = 0;
  function interact(m, box, svg, getVB, setView, full, opts) {
    var ptrs = {}, start = null, moved = 0, tip = doc.createElement('div');
    tip.className = 'tip'; tip.hidden = true; box.appendChild(tip);
    function unit() { var r = svg.getBoundingClientRect(), v = getVB(); return Math.max(v[2] / r.width, v[3] / r.height); }
    function clamp(v) {
      var w = Math.max(70, Math.min(full[2] * 1.15, v[2])), h = w * (v[3] / v[2]);
      var cx = Math.max(full[0], Math.min(full[0] + full[2], v[0] + v[2] / 2)), cy = Math.max(full[1], Math.min(full[1] + full[3], v[1] + v[3] / 2));
      return [cx - w / 2, cy - h / 2, w, h];
    }
    function toSvg(cx, cy) {   // client point -> map units
      var r = svg.getBoundingClientRect(), v = getVB(), u = unit();
      var ox = (r.width * u - v[2]) / 2, oy = (r.height * u - v[3]) / 2;
      return [v[0] - ox + (cx - r.left) * u, v[1] - oy + (cy - r.top) * u];
    }
    function zoomAt(k, cx, cy) {
      var v = getVB(), p = toSvg(cx, cy);
      setView(clamp([p[0] - (p[0] - v[0]) * k, p[1] - (p[1] - v[1]) * k, v[2] * k, v[3] * k]));
    }
    m.zoomBy = function (k) { var r = svg.getBoundingClientRect(); zoomAt(k, r.left + r.width / 2, r.top + r.height / 2); };
    svg.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { svg.setPointerCapture(e.pointerId); } catch (x) {}
      var ids = Object.keys(ptrs);
      if (ids.length === 1) { start = { x: e.clientX, y: e.clientY, v: getVB().slice(), u: unit() }; moved = 0; }
      else if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; start = { pinch: Math.hypot(a.x - b.x, a.y - b.y), v: getVB().slice(), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; moved = 99; }
    });
    svg.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) { if (e.pointerType === 'mouse') hover(e); return; }
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(ptrs);
      if (ids.length === 1 && start && !start.pinch) {
        var dx = e.clientX - start.x, dy = e.clientY - start.y; moved = Math.max(moved, Math.hypot(dx, dy));
        if (moved > 6) { svg.classList.add('dragging'); tip.hidden = true; setView(clamp([start.v[0] - dx * start.u, start.v[1] - dy * start.u, start.v[2], start.v[3]])); }
      } else if (ids.length === 2 && start && start.pinch) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        setView(start.v); zoomAt(start.pinch / d, start.mx, start.my);
      }
    });
    function end(e) {
      if (!ptrs[e.pointerId]) return;
      var wasTap = Object.keys(ptrs).length === 1 && moved <= 6 && e.type === 'pointerup';
      delete ptrs[e.pointerId];
      if (!Object.keys(ptrs).length) { svg.classList.remove('dragging'); start = null; }
      if (wasTap) {
        var el = doc.elementFromPoint(e.clientX, e.clientY), z = el && el.getAttribute && el.getAttribute('data-z');
        if (z && opts.onTap) opts.onTap(z);
      }
    }
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0018)), e.clientX, e.clientY); }, { passive: false });
    var hot;
    function hover(e) {
      var el = e.target, z = el.getAttribute && el.getAttribute('data-z');
      if (hot && hot !== el) hot.classList.remove('hot');
      if (!z) { tip.hidden = true; return; }
      var a = area(z), r = box.getBoundingClientRect();
      tip.innerHTML = '<b>' + esc(a.n) + '</b><span>' + (a.s === 'no' ? 'Not allowed yet' : a.s === 'maybe' ? 'A few allowed · ' + esc(a.z) : esc(sub(a))) + '</span>';
      tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.hidden = false;
    }
    svg.addEventListener('pointerleave', function () { tip.hidden = true; });
  }

  // ------------------------------------------------------------------ sheets
  var TITLES = { signup: 'Sign up', login: 'Log in', perk: 'Your $200 pass', whygray: 'The map', 'delete': 'Delete account', phone: 'Your phone' };
  var lastFocus;
  function closeSheet() {
    var s = $('.scrim'); if (!s) return;
    s.remove(); doc.body.style.overflow = '';
    if (lastFocus && lastFocus.focus && doc.contains(lastFocus)) lastFocus.focus();
  }
  function openSheet(name) {
    if (!$('.scrim')) lastFocus = doc.activeElement;
    var old = $('.scrim'); if (old) old.remove();
    var scrim = doc.createElement('div'); scrim.className = 'scrim';
    var sheet = doc.createElement('div'); sheet.className = 'sheet';
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'sheet-h');
    sheet.innerHTML = '<div class="sheet-head"><button class="icon-btn" type="button" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h2 id="sheet-h">' + TITLES[name] + '</h2><span></span></div>';
    sheet.appendChild(doc.getElementById('t-' + name).content.cloneNode(true));
    scrim.appendChild(sheet); doc.body.appendChild(scrim); doc.body.style.overflow = 'hidden';
    scrim.addEventListener('mousedown', function (e) { if (e.target === scrim) closeSheet(); });
    if (name === 'signup') bindSignup($('form', sheet));
    if (name === 'login') bindLogin($('form', sheet));
    if (name === 'phone') $('form', sheet).addEventListener('submit', function (e) {
      e.preventDefault(); var i = this.elements.phone, ph = phoneOf(i.value), m = me();
      setErr(i, ph ? '' : PHONE_ERR); if (!ph || !m) { i.focus(); return; }
      m.phone = ph; save(); queue('update'); closeSheet(); toast('Thanks. We’ll call or text you when a home opens.');
    });
    var f = $('input:not([type=checkbox]):not([readonly])', sheet) || $('[data-close]', sheet);
    setTimeout(function () { f.focus(); }, 60);
  }
  doc.addEventListener('keydown', function (e) {
    var s = $('.scrim'); if (!s) return;
    if (e.key === 'Escape') { closeSheet(); return; }
    if (e.key === 'Tab') {   // keep focus inside the sheet
      var f = $$('button, input, a[href]', s).filter(function (x) { return !x.closest('[hidden]') && !x.closest('.hp') && x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && doc.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && doc.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  doc.addEventListener('click', function (e) {
    if (e.target.closest('[data-delete-yes]')) {   // sign-up never reached the team: nothing to delete there
      var unsent = (S.outbox || []).some(function (i) { return i.kind === 'signup'; });
      if (unsent) S = {}; else { queue('delete'); S = { outbox: S.outbox }; }
      save(); closeSheet(); toast('Your account is deleted.'); go(''); return;
    }
    var o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); openSheet(o.getAttribute('data-open')); return; }
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.getAttribute('data-go')); return; }
    if (e.target.closest('[data-share]')) share();
  });

  function bindSignup(form) {
    form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') setErr(e.target, ''); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.elements.botcheck.checked) return;
      var n = form.elements.name, em = form.elements.email, ph = form.elements.phone, ok = true;
      var name = fullName(n.value), email = em.value.trim().toLowerCase(), phone = phoneOf(ph.value);
      setErr(n, name ? '' : NAME_ERR); if (!name) ok = false;
      setErr(em, !email ? 'Enter your email.' : !EMAIL.test(email) ? 'Enter an email like name@gmail.com.' : ''); if (!EMAIL.test(email)) ok = false;
      setErr(ph, phone ? '' : PHONE_ERR); if (!phone) ok = false;
      if (!ok) { $('[aria-invalid="true"]', form).focus(); return; }
      if (S.acct && S.acct.email === email) {   // already joined on this device: just sign in
        S.on = true; save(); closeSheet(); toast('Welcome back, ' + first(S.acct.name) + '.'); go(''); return;
      }
      S.acct = { name: name, email: email, phone: phone, updates: form.elements.updates.checked, joined: today(), areas: [], hh: 1, extras: {}, finished: false };
      if (S.ref) S.acct.invitedBy = S.ref;
      S.on = true; S.outbox = (S.outbox || []).filter(function (i) { return i.kind === 'delete'; });
      save(); queue('signup');
      closeSheet(); go('welcome');
    });
  }

  function bindLogin(form) {
    var codeRow = $('[data-code-row]', form), emailRow = $('[data-email-row]', form), msg = $('.form-msg', form), btn = $('[data-login-btn]', form), sent = null;
    var live = window.SSTeam && SSTeam.configured();
    form.addEventListener('submit', function (e) {
      e.preventDefault(); msg.textContent = ''; msg.className = 'form-msg';
      var em = form.elements.email, email = em.value.trim().toLowerCase();
      if (!sent) {
        setErr(em, !email ? 'Enter your email.' : !EMAIL.test(email) ? 'Enter an email like name@gmail.com.' : '');
        if (!EMAIL.test(email)) { em.focus(); return; }
        if (S.acct && S.acct.email === email) { S.on = true; save(); closeSheet(); toast('Welcome back, ' + first(S.acct.name) + '.'); go(''); return; }
        if (!live) {
          msg.className = 'form-msg bad';
          msg.innerHTML = 'We don’t see that email on this phone or computer. For now, log in on the device you signed up with. Logging in anywhere is coming soon.';
          return;
        }
        btn.disabled = true; btn.textContent = 'Sending…';
        SSTeam.post('sidenet_code', { email: email }).then(function (j) {
          btn.disabled = false;
          if (!j || !j.ok) throw new Error(j && j.error);
          sent = email; emailRow.hidden = true; codeRow.hidden = false; btn.textContent = 'Log in';
          $('[data-login-intro]', form.parentNode).textContent = 'We emailed a 6-digit code to ' + email + '. It works for 10 minutes.';
          form.elements.code.focus();
        }).catch(function (err) {
          btn.disabled = false; btn.textContent = 'Continue'; msg.className = 'form-msg bad';
          msg.textContent = err && err.message === 'unknown' ? 'We can’t find a Sidenet account with that email. Check it, or sign up below.' : 'That didn’t go through. Check your connection and try again.';
        });
        return;
      }
      var c = form.elements.code, code = c.value.replace(/\D/g, '');
      setErr(c, code.length !== 6 ? 'Enter the 6 digits from the email.' : ''); if (code.length !== 6) { c.focus(); return; }
      btn.disabled = true; btn.textContent = 'Checking…';
      SSTeam.post('sidenet_login', { email: sent, code: code }).then(function (j) {
        if (!j || !j.ok) throw new Error(j && j.error);
        var r = j.renter || {};
        S.acct = { name: r.name || '', email: sent, phone: r.phone || '', updates: r.updates !== 'No', joined: r.joined || today(), areas: r.areas || [], hh: +r.hh || 1,
          pay: r.pay || (r.income ? { per: 'year', amount: +r.income } : null), annual: +r.income || 0, extras: r.extras || {}, finished: !!(r.areas && r.areas.length && +r.income), token: j.token, member: r.member, ref: r.ref };
        S.on = true; save(); closeSheet(); toast('Welcome back, ' + first(S.acct.name) + '.'); go('');
      }).catch(function (err) {
        btn.disabled = false; btn.textContent = 'Log in'; msg.className = 'form-msg bad';
        msg.textContent = err && err.message === 'code' ? 'That code didn’t match or has expired. Check the email, or start again.' : 'That didn’t go through. Try again.';
      });
    });
  }

  // ------------------------------------------------------------------ routing
  var VIEWS = { landing: 1, welcome: 1, areas: 1, income: 1, done: 1, home: 1, profile: 1 };
  var NEEDS_ACCT = { welcome: 1, areas: 1, income: 1, done: 1, home: 1, profile: 1 };
  function next(a) { return !a.areas.length ? 'areas' : !a.annual ? 'income' : 'home'; }
  function go(v) { if (('#' + v) === location.hash || (!v && !location.hash)) route(); else location.hash = v; }
  var current, askedPhone = false;   // members who joined before the phone number was required are asked once a visit
  function route() {
    var h = location.hash.replace(/^#\/?/, ''), a = me(), v = h;
    if (h === 'signup' || h === 'login' || h === 'perk') { history.replaceState(null, '', location.pathname + location.search); v = ''; if (!(a && h !== 'perk')) setTimeout(function () { openSheet(h); }, 50); }
    if (!VIEWS[v]) v = '';
    if (!v) v = a ? (a.finished ? 'home' : next(a)) : 'landing';
    if (NEEDS_ACCT[v] && !a) { v = 'landing'; if (h === 'areas' || h === 'income') setTimeout(function () { openSheet('signup'); }, 50); }
    if (a && v === 'landing') v = a.finished ? 'home' : next(a);
    if (a && v === 'income' && !a.areas.length) v = 'areas';
    if (a && (v === 'home' || v === 'done') && !a.finished) v = next(a);
    closeSheet();
    $$('[data-view]').forEach(function (el) { el.hidden = el.getAttribute('data-view') !== v; });
    var el = $('[data-view="' + v + '"]'); el.classList.remove('view'); void el.offsetWidth; el.classList.add('view');
    $('[data-out]').hidden = !!a; $('[data-in]').hidden = !a;
    if (a) $('[data-initial]').textContent = (first(a.name)[0] || 'S').toUpperCase();
    if (current !== v) window.scrollTo(0, 0);
    current = v;
    ready.then(function () { (RENDER[v] || function () {})(a); });
    var h1 = $('h1', el); if (h1 && v !== 'landing') { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    if (a && !a.phone && !askedPhone && v !== 'profile' && v !== 'welcome') { askedPhone = true; setTimeout(function () { if (!$('.scrim')) openSheet('phone'); }, 700); }
    doc.title = (TITLE[v] ? TITLE[v] + ' | ' : '') + 'Sidenet | Rent homes in your budget, finally.';
  }
  var TITLE = { welcome: 'Your pass', areas: 'Pick your neighborhoods', income: 'Your budget', done: 'Thank you', home: 'My Sidenet', profile: 'Profile' };
  window.addEventListener('hashchange', route);

  // ------------------------------------------------------------------ views
  var maps = {}, RENDER = {};
  RENDER.landing = function () {
    if (!maps.teaser) { maps.teaser = new MapView($('[data-mini="teaser"]'), { fixed: true }); maps.teaser.fly(boxOf(D.open, 40, 200), 0); }
  };
  RENDER.welcome = function (a) {
    $('[data-pass]').innerHTML = passHTML(a, reduced ? '' : 'pass-in shine');
    $('[data-welcome-h]').textContent = 'You’ve got $200 off for 12 months, ' + first(a.name) + '.';
  };

  // ---------- step 1: areas
  var editing = false;
  RENDER.areas = function (a) {
    editing = !!a.finished;
    var box = $('[data-map]');
    if (!maps.pick) {
      maps.pick = new MapView(box, { interactive: true, zips: true, onTap: tapArea });
      $$('[data-zoom]').forEach(function (b) { b.addEventListener('click', function () {
        $$('[data-zoom]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        maps.pick.county(b.getAttribute('data-zoom'), 500);
      }); });
      $('[data-zin]').addEventListener('click', function () { maps.pick.zoomBy(0.7); });
      $('[data-zout]').addEventListener('click', function () { maps.pick.zoomBy(1 / 0.7); });
      var q = $('#area-q');
      q.addEventListener('input', search);
      q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = $('[data-results] button:not([disabled])'); if (b) b.click(); } });
      $('[data-results]').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-z]'); if (!b) return;
        var z = b.getAttribute('data-z'), on = me().areas.indexOf(z) >= 0;
        if (!on) addArea(z); else removeArea(z);
        maps.pick.focus(z); search();
      });
      $('[data-picks]').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-act]'); if (!b) return;
        var z = b.closest('li').getAttribute('data-z'), act = b.getAttribute('data-act'), list = me().areas, i = list.indexOf(z);
        if (act === 'x') removeArea(z);
        else { var j = act === 'up' ? i - 1 : i + 1; if (j < 0 || j >= list.length) return; list.splice(i, 1); list.splice(j, 0, z); save(); drawPicks(); var f = $('[data-picks] li[data-z="' + z + '"] [data-act="' + act + '"]'); if (f && !f.disabled) f.focus(); }
      });
      $('[data-next-areas]').addEventListener('click', function () {
        var m = me(); if (!m.areas.length) return;
        if (editing) { queue('update'); toast('Saved. Your neighborhoods are updated.'); go('home'); } else go('income');
      });
      var mq = matchMedia('(max-width: 1020px)');
      maps.pick.county(mq.matches ? 'M' : 'all', 0);
      if (mq.matches) $$('[data-zoom]').forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-zoom') === 'M' ? 'true' : 'false'); });
    }
    $('[data-next-areas]').textContent = editing ? 'Save' : 'Next';
    $('[data-view="areas"] .progress').hidden = editing;
    drawPicks();
    requestAnimationFrame(maps.pick.place);
  };
  function tapArea(z) {
    var a = area(z), m = me(); if (!a || !m) return;
    if (a.s === 'no') { toast('Backyard homes aren’t allowed in ' + a.n + ' yet.'); return; }
    if (m.areas.indexOf(z) >= 0) removeArea(z); else addArea(z);
  }
  function addArea(z) {
    var m = me();
    if (area(z).s === 'no') { toast('Backyard homes aren’t allowed in ' + area(z).n + ' yet.'); return; }
    if (m.areas.length >= MAX) { toast('You can pick up to ' + MAX + '. Remove one first.'); return; }
    m.areas.push(z); save(); drawPicks();
    if (m.areas.length === 1) toast(area(z).n + ' is your top pick.');
  }
  function removeArea(z) { var m = me(); m.areas = m.areas.filter(function (x) { return x !== z; }); save(); drawPicks(); }
  function drawPicks() {
    var m = me(), list = m.areas, ol = $('[data-picks]');
    ol.innerHTML = list.map(function (z, i) {
      var a = area(z) || { n: z, z: z };
      return '<li data-z="' + z + '"><span class="rank">' + (i + 1) + '</span><span class="nm"><b>' + esc(a.n) + '</b><span>' + (i === 0 ? 'Top pick · ' : '') + esc(sub(a)) + '</span></span>' +
        '<button class="icon-btn" type="button" data-act="up" aria-label="Move ' + esc(a.n) + ' up"' + (i === 0 ? ' disabled' : '') + '><svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg></button>' +
        '<button class="icon-btn" type="button" data-act="down" aria-label="Move ' + esc(a.n) + ' down"' + (i === list.length - 1 ? ' disabled' : '') + '><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>' +
        '<button class="icon-btn" type="button" data-act="x" aria-label="Remove ' + esc(a.n) + '"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>';
    }).join('');
    $('[data-picks-empty]').hidden = list.length > 0;
    $('[data-pick-count]').textContent = list.length + ' of ' + MAX;
    var btn = $('[data-next-areas]'); btn.disabled = !list.length;
    $('[data-dock-hint]').textContent = !list.length ? 'Pick at least one neighborhood' : list.length === 1 ? '1 picked · add more if you like' : list.length + ' picked · top pick: ' + area(list[0]).n;
    if (maps.pick) maps.pick.setPicks(list);
  }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function search() {
    var q = norm($('#area-q').value), ul = $('[data-results]'), m = me();
    if (!q) { ul.hidden = true; ul.innerHTML = ''; return; }
    var hits = D.areas.map(function (a) {
      var n = norm(a.n), c = norm(a.city), s = a.z.indexOf(q) === 0 ? 0 : n.indexOf(q) === 0 ? 1 : c.indexOf(q) === 0 ? 2 : (' ' + n + ' ' + c).indexOf(' ' + q) >= 0 ? 3 : (n + ' ' + c).indexOf(q) >= 0 ? 4 : 9;
      return { a: a, s: s + (a.s === 'no' ? 0.5 : 0) };
    }).filter(function (h) { return h.s < 9; }).sort(function (x, y) { return x.s - y.s || x.a.n.localeCompare(y.a.n); }).slice(0, 8);
    ul.hidden = false;
    ul.innerHTML = hits.length ? hits.map(function (h) {
      var a = h.a, on = m.areas.indexOf(a.z) >= 0, no = a.s === 'no';
      return '<li><button type="button" data-z="' + a.z + '"' + (no ? ' disabled' : '') + '><span class="dot" style="background:' + (no ? 'var(--no)' : a.s === 'maybe' ? 'var(--maybe)' : 'var(--go-hover)') + '"></span>' +
        '<span class="nm"><b>' + esc(a.n) + '</b><span>' + esc(sub(a)) + (no ? ' · Not allowed yet' : a.s === 'maybe' ? ' · A few allowed' : '') + '</span></span>' +
        (no ? '' : '<span class="add' + (on ? ' on' : '') + '">' + (on ? 'Remove' : 'Add') + '</span>') + '</button></li>';
    }).join('') : '<li class="none">No neighborhood by that name. Try a city or a ZIP code.</li>';
  }

  // ---------- step 2: income
  var hh = 1, per = 'year';
  RENDER.income = function (a) {
    var form = $('[data-income]');
    hh = a.hh || 1; per = (a.pay && a.pay.per) || 'year';
    if (!form.bound) {
      form.bound = true;
      var pay = $('#pay'), hours = $('#hours'), slider = $('[data-slider]');
      $$('[data-per]').forEach(function (b) { b.addEventListener('click', function () {
        var ann = annualOf(readPay()); per = b.getAttribute('data-per'); setPer();
        if (ann) pay.value = fmt(per === 'hour' ? Math.round(ann / 52 / (+hours.value || 40) * 100) / 100 : per === 'month' ? Math.round(ann / 12) : ann);
        budget();
      }); });
      pay.addEventListener('input', function () { setErr(pay, ''); var ann = annualOf(readPay()); if (per === 'year' && ann) slider.value = Math.min(150000, ann); budget(); });
      pay.addEventListener('blur', function () { var v = num(pay.value); if (v) pay.value = fmt(v); });
      hours.addEventListener('input', budget);
      slider.addEventListener('input', function () { pay.value = fmt(+slider.value); setErr(pay, ''); budget(); });
      $$('[data-hh]').forEach(function (b) { b.addEventListener('click', function () { hh = Math.min(8, Math.max(1, hh + +b.getAttribute('data-hh'))); setHH(); budget(); }); });
      form.addEventListener('submit', function (e) { e.preventDefault(); finish(); });
      $('[data-finish]').addEventListener('click', finish);
    }
    var p = a.pay;
    $('#pay').value = p && p.amount ? fmt(p.amount) : '';
    $('#hours').value = (p && p.hours) || 40;
    if (p && p.per === 'year') $('[data-slider]').value = Math.min(150000, p.amount);
    setPer(); setHH(); budget();
    $('[data-finish]').textContent = a.finished ? 'Save' : 'Finish';
    $('[data-view="income"] .progress').hidden = !!a.finished;
  };
  function num(s) { var v = parseFloat(String(s).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : 0; }
  function fmt(v) { return v % 1 ? v.toFixed(2) : Math.round(v).toLocaleString('en-US'); }
  function readPay() { return { per: per, amount: num($('#pay').value), hours: per === 'hour' ? Math.min(80, Math.max(1, num($('#hours').value) || 40)) : undefined }; }
  function setPer() {
    $$('[data-per]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-per') === per ? 'true' : 'false'); });
    $('[data-per-label]').textContent = per === 'hour' ? 'an hour' : per === 'month' ? 'a month' : 'a year';
    $('[data-hours-box]').hidden = per !== 'hour';
    $('[data-slider]').hidden = $('[data-slider-ends]').hidden = per !== 'year';
    $('#pay').placeholder = per === 'hour' ? '18.50' : per === 'month' ? '3,500' : '45,000';
  }
  function setHH() {
    $('[data-hh-out]').textContent = hh === 1 ? 'Just me' : hh + ' people';
    $('[data-hh="-1"]').disabled = hh <= 1; $('[data-hh="1"]').disabled = hh >= 8;
  }
  function budget() {
    var ann = annualOf(readPay()), m = me(), top = m.areas[0], a = area(top), cap = top ? capFor(top, hh) : null, box = $('[data-budget]');
    var yl = $('[data-yearly]');
    yl.hidden = !(ann && per !== 'year'); if (!yl.hidden) yl.innerHTML = 'That’s about <b>' + usd(ann) + '</b> a year.';
    var monthly = ann * 0.3 / 12;
    var h = '<h2>Your rent budget</h2>';
    h += ann ? '<div class="big num">' + usd(monthly) + '<small> a month</small></div><p class="why">30% of your pay, what experts call affordable. Rent and utilities together.</p>'
             : '<div class="big" style="color:var(--line)">$—</div><p class="why">Type your pay to see what you can spend on rent.</p>';
    if (cap && a) {
      var withPass = Math.max(0, cap.gross - PASS.amount);
      h += '<hr><div class="row"><span>Most a ' + cap.kind + ' in ' + esc(a.n) + ' can rent for</span><b class="num">' + usd(cap.gross) + '</b></div>' +
           '<div class="row pass-row"><span>With your $200 pass</span><b class="num">' + usd(withPass) + '</b></div>';
      if (ann) h += monthly >= withPass
        ? '<div class="fit yes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9 17.5 20 6.5"/></svg><span>A Sidesuites home in ' + esc(a.n) + ' fits your budget.</span></div>'
        : '<div class="fit close"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg><span>Owners can charge less than the most, and many will. We’ll show you the homes that fit.</span></div>';
    }
    box.innerHTML = h;
  }
  function finish() {
    var m = me(), p = readPay(), ann = annualOf(p), pay = $('#pay');
    if (!ann || ann < 1000) { setErr(pay, 'Enter your pay, or your best guess.'); pay.focus(); return; }
    if (ann > 2000000) { setErr(pay, 'That looks too high. Check the number.'); pay.focus(); return; }
    var was = m.finished;
    m.pay = p; m.annual = ann; m.hh = hh; m.finished = true; save();
    queue(was ? 'update' : 'answers');
    if (was) { toast('Saved. Your budget is updated.'); go('home'); } else go('done');
  }

  // ---------- thank you
  RENDER.done = function (a) {
    var box = $('[data-mini="done"]');
    if (!maps.done) maps.done = new MapView(box, { fixed: true, labels: false });
    maps.done.fitPicks(a.areas, 0);
    maps.done.setPicks(a.areas, { stagger: !reduced, rings: true });
    var names = a.areas.map(function (z) { return area(z).n; }), list;
    if (names.length === 1) list = '<b>' + esc(names[0]) + '</b>';
    else if (names.length <= 3) list = names.slice(0, -1).map(function (n) { return '<b>' + esc(n) + '</b>'; }).join(', ') + ' and <b>' + esc(names[names.length - 1]) + '</b>';
    else list = '<b>' + esc(names[0]) + '</b>, <b>' + esc(names[1]) + '</b> and ' + (names.length - 2) + ' more neighborhoods';
    $('[data-thanks-h]').textContent = 'Thank you, ' + first(a.name) + '!';
    $('[data-thanks-p]').innerHTML = 'We’re working to get you your next home in ' + list + ', and finally, in your budget. We’ll be in touch soon.';
  };

  // ---------- home
  RENDER.home = function (a) {
    $('[data-hi]').textContent = 'Hi, ' + first(a.name) + '.';
    $('[data-pass-small]').innerHTML = passHTML(a, 'small');
    var ann = a.annual || 0;
    $('[data-home-budget]').innerHTML = ann ? usd(ann * 0.3 / 12) + '<small> a month</small>' : '—';
    $('[data-home-budget-p]').textContent = ann ? 'For rent and utilities. 30% of about ' + usd(ann) + ' a year, ' + (a.hh === 1 ? 'just you' : a.hh + ' people') + '.' : '';
    $('[data-home-areas]').innerHTML = a.areas.map(function (z, i) { var x = area(z); return '<li><span class="rank">' + (i + 1) + '</span><div>' + esc(x.n) + ' <span>' + esc(sub(x)) + '</span></div></li>'; }).join('');
    if (!maps.home) maps.home = new MapView($('[data-mini="home"]'), { fixed: true, labels: false });
    maps.home.fitPicks(a.areas, 0); maps.home.setPicks(a.areas);
    $('#share-url').value = shareUrl();
    $$('[data-chips]').forEach(function (g) {
      var k = g.getAttribute('data-chips');
      $$('.chip', g).forEach(function (c) { c.setAttribute('aria-pressed', (a.extras || {})[k] === c.textContent ? 'true' : 'false'); });
      if (!g.bound) { g.bound = true; g.addEventListener('click', function (e) {
        var c = e.target.closest('.chip'); if (!c) return; var m = me(); m.extras = m.extras || {};
        m.extras[k] = m.extras[k] === c.textContent ? '' : c.textContent; save();
        $$('.chip', g).forEach(function (x) { x.setAttribute('aria-pressed', m.extras[k] === x.textContent ? 'true' : 'false'); });
        var s = $('[data-extras-saved]'); s.hidden = false; clearTimeout(g.t); g.t = setTimeout(function () { s.hidden = true; }, 1600);
        clearTimeout(extrasT); extrasT = setTimeout(function () { queue('extras'); }, 5000);
      }); }
    });
  };
  var extrasT;
  window.addEventListener('pagehide', function () { if (extrasT) { clearTimeout(extrasT); extrasT = null; S.outbox = S.outbox || []; if (!S.outbox.some(function (i) { return i.kind === 'update' || i.kind === 'extras'; }) && S.acct) S.outbox.push({ kind: 'extras', at: Date.now(), who: { name: S.acct.name, email: S.acct.email, token: S.acct.token } }); save(); flush(true); } });
  function shareUrl() { var a = S.acct; return SITE + (a && a.ref ? '?ref=' + encodeURIComponent(a.ref) : ''); }
  function share() {
    var url = shareUrl(), text = 'I signed up for Sidenet: small backyard homes in Miami-Dade and Broward, priced for real paychecks. Sign up with my link and get $200 off rent per month for a year.';
    function copy() {
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('Link copied. Paste it in a text to a friend.'); }, function () {
        var i = $('#share-url'); if (i && i.offsetParent) { i.value = url; i.select(); try { doc.execCommand('copy'); toast('Link copied.'); return; } catch (e) {} }
        toast('Share this link: ' + url);
      });
    }
    if (navigator.share) { navigator.share({ title: 'Sidenet', text: text, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); }); return; }
    copy();
  }

  // ---------- profile
  RENDER.profile = function (a) {
    var f = $('[data-profile]');
    f.elements.name.value = a.name; f.elements.email.value = a.email; f.elements.phone.value = a.phone || ''; f.elements.updates.checked = a.updates !== false;
    $('.form-msg', f).textContent = '';
    if (f.bound) return; f.bound = true;
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var m = me(), n = fullName(f.elements.name.value), ph = phoneOf(f.elements.phone.value);
      setErr(f.elements.name, n ? '' : NAME_ERR); setErr(f.elements.phone, ph ? '' : PHONE_ERR);
      if (!n || !ph) { (n ? f.elements.phone : f.elements.name).focus(); return; }
      m.name = n; m.phone = ph; m.updates = f.elements.updates.checked; save(); queue('update');
      var msg = $('.form-msg', f); msg.className = 'form-msg ok'; msg.textContent = 'Saved.';
      $('[data-initial]').textContent = (first(n)[0] || 'S').toUpperCase();
    });
    $('[data-logout]').addEventListener('click', function () { S.on = false; save(); toast('You’re logged out.'); go(''); });
    $('[data-delete]').addEventListener('click', function () { openSheet('delete'); });
  };

  // ------------------------------------------------------------------ start
  var ref = new URLSearchParams(location.search).get('ref');
  if (ref) { S.ref = ref.replace(/[^A-Za-z0-9-]/g, '').slice(0, 16); save(); }
  // A member who joined before the backend was connected (their sign-up was emailed): added to the Sheet once, with
  // everything they gave. If it fails it's tried again next visit; it never sends another email.
  S.outbox = S.outbox || [];
  if (S.acct && S.acct.email && !S.acct.token && window.SSTeam && SSTeam.configured() && !S.outbox.some(function (i) { return i.kind === 'signup' || i.kind === 'sync'; }))
    S.outbox.push({ kind: 'sync', at: Date.now(), who: { name: S.acct.name, email: S.acct.email } });
  route();
  flush();
})();
