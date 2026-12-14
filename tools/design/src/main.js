// /design/: pick the four colors of the unit on a 3D model.
// State is the link: /design/#walls-door-roof-awning (color ids, e.g. #blue-terracotta-white-mustard), or #cw1 … #cw5
// for a colorway of the photographs. With no link, the last design made in this browser, else Colorway 1.
// /design/?embed=1 is the same tool inside the home page (html.is-embed, set before the page paints): no bar, a compact
// panel (on a narrow frame one part at a time, under tabs), gestures shared with the page (see the viewer's opts.coop),
// a "Full screen" link to /design/ on the design, and the home's language and visibility by postMessage.
// "Make it photo-real" (the end of the panel) lays the design over one of our renders, from three sides (real.js);
// without 3D, that view is the stage.
import { COLORS, BY_ID, PARTS, PART_IDS, PRESETS, DEFAULT, STR, shown, fixedKey, miniHouse } from './data.js';
import { createViewer } from './viewer.js';
import { createReal } from './real.js';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const STORE = 'sidesuites-design', LANG_KEY = 'sidesuite-lang';
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const PART_VIEW = { walls: 'corner', door: 'front', roof: 'above', awning: 'grill' };
const EMBED = document.documentElement.classList.contains('is-embed');
// the embed sets its panel beside the model from 720px and on a phone on its side (design.css: the same query); else tabs
const wideMq = EMBED && window.matchMedia ? window.matchMedia('(min-width: 720px), (min-width: 600px) and (orientation: landscape) and (max-height: 620px)') : null;

let LANG = 'en';
const t = (k, ...a) => { const v = (STR[LANG] && STR[LANG][k] != null) ? STR[LANG][k] : STR.en[k]; return typeof v === 'function' ? v(...a) : (v == null ? k : v); };

// ---------------------------------------------------------------- state
function parse(s) {
  let v = String(s || '').replace(/^#/, '').trim().toLowerCase();
  try { v = decodeURIComponent(v); } catch (e) { /* keep it as it is */ }
  const m = /^(?:cw|colorway-?)([1-9]|1[0-2])$/.exec(v);
  if (m) { const p = PRESETS[+m[1] - 1]; return { walls: p.walls, door: p.door, roof: p.roof, awning: p.awning }; }
  const ids = v.split('-');
  if (ids.length !== 4 || !ids.every(id => BY_ID[id])) return null;
  return { walls: ids[0], door: ids[1], roof: ids[2], awning: ids[3] };
}
const codeOf = s => PART_IDS.map(id => s[id]).join('-');
const presetOf = s => PRESETS.find(p => PART_IDS.every(id => p[id] === s[id])) || null;
const nearestPreset = s => PRESETS.reduce((best, p) => {
  const n = PART_IDS.filter(id => p[id] === s[id]).length; return n > best.n ? { p, n } : best;
}, { p: PRESETS[0], n: -1 }).p;

let state = (() => {
  let s = parse(location.hash);
  if (!s) { try { s = parse(localStorage.getItem(STORE)); } catch (e) { s = null; } }
  return s || { walls: DEFAULT.walls, door: DEFAULT.door, roof: DEFAULT.roof, awning: DEFAULT.awning };
})();
let preview = null;          // { part, color } while a swatch is hovered
let previewTimer = 0;
let viewer = null;

const fullA = $('#full');
// "Full screen" opens /design/ on the same design, in the language the embed shows
function setFull(c) { if (fullA) fullA.href = '/design/?lang=' + LANG + '#' + (c || codeOf(state)); }
function save() {
  const c = codeOf(state);
  setFull(c);
  try { localStorage.setItem(STORE, c); } catch (e) { /* private mode: the link still holds it */ }
  try { history.replaceState(null, '', location.pathname + location.search + '#' + c); } catch (e) { /* file: or a sandbox */ }
}

// ---------------------------------------------------------------- the panel
const els = { groups: $('#groups'), presets: $('#presets'), summary: $('#summary'), mix: $('#mixNote'), live: $('#live') };
const swatches = {}, chosen = {}, groupEls = {};

function buildPresets() {
  els.presets.textContent = '';
  PRESETS.forEach(p => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'preset'; b.dataset.n = p.n;
    b.innerHTML = miniHouse(p) + '<span class="preset-n">' + p.n + '</span>';
    b.addEventListener('click', () => applyPreset(p));
    els.presets.appendChild(b);
  });
}
function buildGroups() {
  els.groups.textContent = '';
  PARTS.forEach(p => {
    const g = document.createElement('section'); g.className = 'group'; g.id = 'g-' + p.id; groupEls[p.id] = g;
    g.setAttribute('aria-labelledby', 'h-' + p.id);
    const head = document.createElement('div'); head.className = 'group-head';
    const h = document.createElement('h2'); h.id = 'h-' + p.id;
    const ch = document.createElement('span'); ch.className = 'chosen'; ch.id = 'c-' + p.id; chosen[p.id] = ch;
    const eye = document.createElement('button'); eye.type = 'button'; eye.className = 'show-part'; eye.dataset.part = p.id;
    eye.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M1.8 10s3-5.6 8.2-5.6S18.2 10 18.2 10s-3 5.6-8.2 5.6S1.8 10 1.8 10Z"/><circle cx="10" cy="10" r="2.6"/></svg>';
    eye.addEventListener('click', () => { if (viewer) { viewer.goView(PART_VIEW[p.id]); viewer.pulse(p.id); } });
    head.appendChild(h); head.appendChild(ch); head.appendChild(eye); g.appendChild(head);
    const row = document.createElement('div'); row.className = 'swatches'; row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-labelledby', 'h-' + p.id); row.setAttribute('aria-describedby', 'c-' + p.id);
    swatches[p.id] = {};
    COLORS.forEach((c, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sw'; b.setAttribute('role', 'radio');
      const hex = shown(p.id, c.id).hex;
      b.dataset.part = p.id; b.dataset.color = c.id; b.style.setProperty('--c', hex); b.style.setProperty('--k', luminance(hex) > 0.36 ? '#14283E' : '#FFFFFF');
      b.addEventListener('click', () => pick(p.id, c.id));
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') startPreview(p.id, c.id); });
      b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') endPreview(p.id); });
      b.addEventListener('keydown', e => {
        const k = e.key, n = COLORS.length; let j = -1;
        if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % n; else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i + n - 1) % n;
        else if (k === 'Home') j = 0; else if (k === 'End') j = n - 1;
        if (j < 0) return;
        e.preventDefault(); pick(p.id, COLORS[j].id); swatches[p.id][COLORS[j].id].focus();
      });
      row.appendChild(b); swatches[p.id][c.id] = b;
    });
    g.appendChild(row);
    const note = document.createElement('p'); note.className = 'note'; note.id = 'n-' + p.id; g.appendChild(note);
    els.groups.appendChild(g);
  });
}

// the embed on a narrow frame: the four parts under tabs, one swatch row at a time (wider, all four show and the tabs hide)
const tabsEl = $('#tabs'), tabBtns = {};
let tab = PARTS[0].id, tabsFocused = false;
function buildTabs() {
  if (!EMBED || !tabsEl) return;
  tabsEl.hidden = false;
  PARTS.forEach((p, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.id = 't-' + p.id; b.dataset.part = p.id;
    b.innerHTML = '<span class="tab-dot" aria-hidden="true"></span><span class="tab-l"></span>';
    b.addEventListener('click', () => setTab(p.id, true));
    b.addEventListener('keydown', e => {
      const n = PARTS.length; let j = -1;
      if (e.key === 'ArrowRight') j = (i + 1) % n; else if (e.key === 'ArrowLeft') j = (i + n - 1) % n;
      else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = n - 1;
      if (j < 0) return;
      e.preventDefault(); setTab(PARTS[j].id, true); tabBtns[PARTS[j].id].focus();
    });
    tabsEl.appendChild(b); tabBtns[p.id] = b;
  });
  syncTabs();
  if (wideMq) { if (wideMq.addEventListener) wideMq.addEventListener('change', syncTabs); else if (wideMq.addListener) wideMq.addListener(syncTabs); }
  // where keyboard focus was last: on a tab, it moves to that part's chosen swatch when the tabs hide (below)
  document.addEventListener('focusin', e => { tabsFocused = tabsEl.contains(e.target); });
}
// tab semantics only while the tabs show; otherwise each group is the plain section it is on /design/
function syncTabs() {
  if (!EMBED || !tabsEl) return;
  const on = !!(wideMq && !wideMq.matches);
  const refocus = !on && tabsFocused && (document.activeElement === document.body || tabsEl.contains(document.activeElement));
  if (on) tabsEl.setAttribute('role', 'tablist'); else tabsEl.removeAttribute('role');
  PARTS.forEach(p => {
    const b = tabBtns[p.id], g = groupEls[p.id], sel = p.id === tab;
    g.classList.toggle('is-tab', sel);
    if (on) {
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', sel ? 'true' : 'false'); b.setAttribute('aria-controls', g.id); b.tabIndex = sel ? 0 : -1;
      g.setAttribute('role', 'tabpanel'); g.setAttribute('aria-labelledby', b.id);
    } else {
      b.removeAttribute('role'); b.removeAttribute('aria-selected'); b.removeAttribute('aria-controls'); b.removeAttribute('tabindex');
      g.removeAttribute('role'); g.setAttribute('aria-labelledby', 'h-' + p.id);
    }
  });
  if (refocus) { const g = groupEls[tab], s = g && (g.querySelector('.sw[aria-checked="true"]') || g.querySelector('.sw')); if (s) s.focus({ preventScroll: true }); }
}
function setTab(id, fromUser) {
  if (tab === id) return;
  tab = id; syncTabs();
  if (fromUser && viewer) viewer.reveal([id]);     // a part out of sight comes into view, unless the visitor is steering
}

// relative luminance of an sRGB hex (WCAG), to pick a dark or a white tick on a swatch
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16), ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
function nameFor(partId, colorId) {
  const s = shown(partId, colorId, LANG);
  if (partId === 'awning') return s.name + ' ' + s.no;
  return s.name;
}
function summaryFor(partId, colorId) {
  const s = shown(partId, colorId, LANG);
  if (partId === 'roof') return t('sum_roof', s.name) + (s.standIn ? ' (' + t('standin') + ')' : '');
  if (partId === 'awning') return t('sum_awn', s.name, s.no);
  return t('sum_paint', s.name);
}

function paint() {
  const p = presetOf(state);
  $$('.preset', els.presets).forEach(b => {
    const n = +b.dataset.n, on = !!(p && p.n === n);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    const pr = PRESETS.find(q => q.n === n), desc = PART_IDS.map(id => t('part_' + id) + ' ' + nameFor(id, pr[id])).join(', ');
    b.setAttribute('aria-label', t('preset_aria', n, desc)); b.title = t('preset', n);
  });
  els.mix.textContent = p ? t('preset', p.n) : t('mix');
  PARTS.forEach(part => {
    const label = t('part_' + part.id);
    $('#h-' + part.id).textContent = label;
    $('#n-' + part.id).textContent = t('note_' + part.id);
    const eye = $('.show-part', groupEls[part.id]); eye.setAttribute('aria-label', t('show_part', label)); eye.title = t('show_part', label);
    const pv = preview && preview.part === part.id ? preview.color : null;
    chosen[part.id].textContent = nameFor(part.id, pv || state[part.id]);
    chosen[part.id].classList.toggle('is-preview', !!pv && pv !== state[part.id]);
    COLORS.forEach(c => {
      const b = swatches[part.id][c.id], on = c.id === state[part.id];
      b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      b.setAttribute('aria-label', nameFor(part.id, c.id)); b.title = nameFor(part.id, c.id);
    });
  });
  els.summary.textContent = '';
  PARTS.forEach(part => {
    const dt = document.createElement('dt'); dt.textContent = t('part_' + part.id);
    const dd = document.createElement('dd'), dot = document.createElement('span');
    dot.className = 'dot'; dot.style.background = shown(part.id, state[part.id]).hex;
    dd.appendChild(dot); dd.appendChild(document.createTextNode(summaryFor(part.id, state[part.id])));
    els.summary.appendChild(dt); els.summary.appendChild(dd);
  });
  if (EMBED && tabsEl) {
    tabsEl.setAttribute('aria-label', t('tabs_aria'));
    PARTS.forEach(part => {
      const b = tabBtns[part.id]; if (!b) return;
      const pv = preview && preview.part === part.id ? preview.color : null;
      $('.tab-l', b).textContent = t('tab_' + part.id);
      $('.tab-dot', b).style.background = shown(part.id, pv || state[part.id]).hex;
    });
  }
  const walk = $('#ctaWalk'); if (walk) walk.href = '/walkthrough/one-bedroom/';
  paintFallback();
  paintReal();
}

// ---------------------------------------------------------------- changes
const onModel = {};          // the color each part shows on the model, or is gliding to
function toModel(partId, colorId, dur) { onModel[partId] = colorId; if (viewer) viewer.setColor(partId, shown(partId, colorId).hex, dur); }
// the model goes back to the chosen color of a part that shows something else (a preview)
function settle(partId, dur) { if (onModel[partId] !== state[partId]) toModel(partId, state[partId], dur); }
function clearPreview() {
  clearTimeout(previewTimer);
  if (!preview) return;
  const p = preview.part; preview = null; settle(p, 0.24);
}
function pick(partId, colorId) {
  clearPreview();
  const was = state[partId];
  state = Object.assign({}, state, { [partId]: colorId });
  toModel(partId, colorId, 0.45);
  paint(); save();
  if (viewer) { viewer.reveal([partId]); if (was !== colorId) viewer.pulse(partId); }
  announce(t('part_' + partId) + ': ' + nameFor(partId, colorId));
}
function applyPreset(p) {
  clearTimeout(previewTimer); preview = null;
  const next = { walls: p.walls, door: p.door, roof: p.roof, awning: p.awning };
  const changed = PART_IDS.filter(id => next[id] !== state[id]);
  state = next;
  PART_IDS.forEach((id, i) => {
    if (reduceMotion || !viewer) toModel(id, state[id], 0);
    else setTimeout(() => { if (state[id] === next[id]) toModel(id, next[id], 0.5); }, i * 90);
  });
  paint(); save();
  if (viewer && changed.length) viewer.reveal(PART_IDS);
  announce(t('preset', p.n));
}
// hovering a swatch shows its color on the model; leaving the row puts the chosen color back. The short wait on
// leaving keeps the model from flickering back between two swatches; moving onto another part's row puts the first
// part back at once.
function startPreview(partId, colorId) {
  clearTimeout(previewTimer);
  if (preview && preview.part !== partId) settle(preview.part, 0.24);
  preview = { part: partId, color: colorId };
  if (onModel[partId] !== colorId) toModel(partId, colorId, 0.2);
  paint();
}
function endPreview(partId) {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    if (!preview || preview.part !== partId) return;
    preview = null; settle(partId, 0.24); paint();
  }, 60);
}
function announce(s) { if (els.live) { els.live.textContent = ''; setTimeout(() => { els.live.textContent = s; }, 30); } }
window.addEventListener('hashchange', () => {
  const s = parse(location.hash); if (!s || codeOf(s) === codeOf(state)) return;
  clearTimeout(previewTimer); preview = null;
  state = s; PART_IDS.forEach(id => toModel(id, state[id], 0.45)); paint(); save();
});

// ---------------------------------------------------------------- the canvas: hover labels, clicks, views
const stage = $('#stage'), canvas = $('#view'), tip = $('#tip'), hint = $('#hint');
let tipTimer = 0;
function showTip(h, x, y, linger) {
  clearTimeout(tipTimer);
  if (!h) { tip.classList.remove('is-on'); return; }
  const b = $('b', tip), s = $('span', tip);
  if (h.part) {
    b.textContent = t('part_' + h.part) + ' · ' + nameFor(h.part, preview && preview.part === h.part ? preview.color : state[h.part]);
    s.textContent = t(coarse ? 'tip_change_touch' : 'tip_change_mouse');
    tip.classList.add('is-part');
  } else {
    b.textContent = t(fixedKey(h.mat)); s.textContent = t('tip_fixed');
    tip.classList.remove('is-part');
  }
  const r = stage.getBoundingClientRect();
  let lx = x - r.left + 16, ly = y - r.top + 18;
  tip.classList.add('is-on');
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  if (lx + tw > r.width - 8) lx = x - r.left - tw - 12;
  if (ly + th > r.height - 8) ly = y - r.top - th - 14;
  tip.style.transform = 'translate(' + Math.max(8, lx) + 'px,' + Math.max(8, ly) + 'px)';
  if (linger) tipTimer = setTimeout(() => tip.classList.remove('is-on'), linger);
}
function focusGroup(partId) {
  const g = groupEls[partId]; if (!g) return;
  if (EMBED) setTab(partId, false);
  g.classList.remove('is-flash'); void g.offsetWidth; g.classList.add('is-flash');
  if (!EMBED) { g.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
  // inside the home page scrollIntoView would scroll the home page too: move the panel's own scroll only
  const pnl = $('#panel'), r = g.getBoundingClientRect(), pr = pnl.getBoundingClientRect();
  const d = r.top < pr.top ? r.top - pr.top - 8 : r.bottom > pr.bottom ? r.bottom - pr.bottom + 8 : 0;
  if (d) pnl.scrollBy({ top: d, behavior: reduceMotion ? 'auto' : 'smooth' });
}
let hinted = false;
function dropHint() { if (!hinted) { hinted = true; hint.classList.add('is-gone'); } }
const coopEl = $('#coop'); let coopTimer = 0;
function coopHint() {
  if (!coopEl) return;
  coopEl.textContent = t('coop'); coopEl.classList.add('is-on');
  clearTimeout(coopTimer); coopTimer = setTimeout(() => coopEl.classList.remove('is-on'), 1500);
}

$$('.views button').forEach(b => b.addEventListener('click', () => { if (viewer) { viewer.goView(b.dataset.view); dropHint(); } }));
$('#zoomIn').addEventListener('click', () => { if (viewer) viewer.zoom(0.72); });
$('#zoomOut').addEventListener('click', () => { if (viewer) viewer.zoom(1 / 0.72); });
$('#zoomReset').addEventListener('click', () => { if (viewer) viewer.goView('front'); });

// ---------------------------------------------------------------- share and save
const shareBtn = $('#share'), saveBtn = $('#save');
shareBtn.addEventListener('click', () => {
  save();
  const url = EMBED ? location.origin + '/design/#' + codeOf(state) : location.href;
  const label = $('span', shareBtn);
  const done = msg => { label.textContent = msg; announce(msg); setTimeout(() => { label.textContent = t('share'); }, 2200); };
  if (coarse && navigator.share) { navigator.share({ title: t('doc_title'), url }).catch(() => {}); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => done(t('copied')), () => done(t('copy_fail')));
  else done(t('copy_fail'));
});
function download(blob, name) {
  if (!blob) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
saveBtn.addEventListener('click', () => {
  if (realOn) { saveReal(); return; }
  if (!viewer) return;
  viewer.snapshot().then(blob => download(blob, 'sidesuites-' + codeOf(state) + '.png'));
});

// ---------------------------------------------------------------- photo-real: the design on one of our renders
const realEl = $('#real'), realCanvas = $('#realView'), realBtn = $('#realBtn'), realStatusText = $('#realStatusText'), realRetry = $('#realRetry');
let realOn = false, realAngle = 'front', realView = null, realShown = null, realHideTimer = 0;
const designNow = () => { const s = Object.assign({}, state); if (preview) s[preview.part] = preview.color; return s; };
// 2000px renders where the stage shows the picture wider than 1500 device pixels (the picture covers the stage), else 1440
function realWidth() {
  const r = stage.getBoundingClientRect(), wide = Math.max(r.width, r.height * 2000 / 1116);
  return wide * (window.devicePixelRatio || 1) > 1500 ? 2000 : 1440;
}
// the render nearest to where the 3D camera looks
function angleFromView() {
  if (!viewer) return realAngle;
  const v = viewer.view();
  if (v === 'above') return 'aerial';
  if (v === 'back' || v === 'ac') return 'back';
  if (v) return 'front';
  const p = viewer.pose(); if (p.el > 30) return 'aerial';
  const d = a => Math.abs(((p.az - a) % 360 + 540) % 360 - 180);
  return d(222) <= d(45) ? 'front' : 'back';
}
const describe = s => PART_IDS.map(id => t('part_' + id) + ' ' + nameFor(id, s[id])).join(', ');
const sideOf = a => t('a_of')[a];
function labelReal() {
  realCanvas.setAttribute('aria-label', realShown ? t('real_alt', sideOf(realShown.angle), describe(realShown.s))
    : t(realEl.classList.contains('is-error') ? 'real_fail' : 'real_wait'));
}
function paintReal() {
  if (realBtn) $('span', realBtn).textContent = t(realOn ? 'real_back' : 'real_btn');
  if (!realOn) return;
  $$('.real-views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.angle === realAngle ? 'true' : 'false'));
  labelReal();
  realStatusText.textContent = t(realEl.classList.contains('is-error') ? 'real_fail_short' : 'real_making');
  // a hover preview paints at once on a render that is ready, and loads a new one only if the mouse stays
  realView.request(designNow(), realAngle, realWidth(), !!preview);
}
// what the view says it is doing; anything that comes after the view was closed only clears the spinner
function onRealState(st, job) {
  realEl.classList.toggle('is-busy', realOn && st === 'busy');
  if (!realOn) return;
  const err = st === 'error';
  realEl.classList.toggle('is-error', err); realRetry.hidden = !err;
  realStatusText.textContent = t(err ? 'real_fail_short' : 'real_making');
  if (err) {
    labelReal();
    if (no3d && !realShown) { if (!fellBack) fallBack(); return; }
    announce(t('real_fail'));
    return;
  }
  if (st !== 'ready') return;
  if (fellBack) unFallBack();
  const first = !realShown || realShown.angle !== job.angle;
  realShown = job; realEl.classList.add('is-on'); realEl.dataset.angle = job.angle;
  labelReal();
  if (first) announce(t('real_ready', sideOf(job.angle)));
}
function setReal(on) {
  if (on === realOn) return;
  realOn = on; clearTimeout(realHideTimer);
  if (on) {
    if (!realView) realView = createReal(realCanvas, onRealState);
    if (!no3d) realAngle = angleFromView();
    realEl.classList.remove('is-closing');
    realEl.hidden = false; stage.classList.add('is-real'); canvas.tabIndex = -1; showTip(null);
  } else {
    // the photo's own controls go at once; the picture fades out over the model
    ['is-on', 'is-busy', 'is-error'].forEach(c => realEl.classList.toggle(c, false));
    realEl.classList.add('is-closing'); realRetry.hidden = true;
    stage.classList.toggle('is-real', false); canvas.tabIndex = 0; realShown = null;
    realHideTimer = setTimeout(() => { if (!realOn) realEl.hidden = true; }, reduceMotion ? 0 : 450);
  }
  paint();
}
function saveReal() {
  if (!realView || !realView.ready() || !realShown) return;
  realView.blob(t('render_tag')).then(b => download(b, 'sidesuites-' + codeOf(realShown.s) + '-' + realShown.angle + '.jpg'));
}
// the stage is in view when the button is pressed: it sticks at the top of /design/ on a phone, and sits right above
// the panel inside the home page
if (realBtn) realBtn.addEventListener('click', () => setReal(!realOn));
// pressing the side that failed to load tries it again
$$('.real-views button').forEach(b => b.addEventListener('click', () => {
  if (realAngle === b.dataset.angle && !realEl.classList.contains('is-error')) return;
  realAngle = b.dataset.angle; paint();
}));
// the focus moves to the side being loaded, as the button goes away
realRetry.addEventListener('click', () => {
  const b = $('.real-views button[aria-pressed="true"]'); if (b) b.focus({ preventScroll: true });
  paintReal();
});
$('#realSave').addEventListener('click', saveReal);
$('#real3d').addEventListener('click', () => { setReal(false); canvas.focus({ preventScroll: true }); });
realEl.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || no3d) return;
  e.stopPropagation(); setReal(false); canvas.focus({ preventScroll: true });
});
if (window.ResizeObserver) new ResizeObserver(() => { if (realOn) paintReal(); }).observe(stage);

// ---------------------------------------------------------------- no 3D: the photograph of the closest colorway
let no3d = false, fellBack = false;
function paintFallback() {
  if (!fellBack) return;
  const p = presetOf(state) || nearestPreset(state), fb = $('#fallback');
  // colorways 1 to 5 have their front photograph up to 2000px (CW-2), 6 to 12 up to 1440px (CW-3)
  const src = '/img/colorways/colorway-' + p.n + '-front-', ws = p.n <= 5 ? [960, 1440, 2000] : [960, 1440];
  const set = ext => ws.map(w => src + w + '.' + ext + ' ' + w + 'w').join(', ');
  $('source', fb).srcset = set('webp');
  const img = $('img', fb);
  img.srcset = set('jpg'); img.src = src + '960.jpg';
  img.alt = t('photo_alt', p.n);
  $('p', fb).textContent = t('no3d', p.n);
}
let no3dMsg = '';
function showNo3d(msg) {
  no3d = true; no3dMsg = msg || '';
  stage.classList.add('is-no3d'); $('#load').hidden = true; canvas.hidden = true;
  $$('.views, .zoom, .hint, .show-part').forEach(e => { e.hidden = true; });
  $('#real3d').hidden = true; $('#realCta').hidden = true;
  $('.panel .lede').textContent = t('lede_no3d');
  setReal(true);
}
// the photo view could not load either: the closest colorway's render, as it is
function fallBack() {
  realEl.hidden = true; stage.classList.toggle('is-real', false); saveBtn.hidden = true;
  $('#fallback').hidden = false; fellBack = true;
  paintFallback();
  if (no3dMsg) $('p', $('#fallback')).textContent = no3dMsg;
  $('.panel .lede').textContent = t('lede_fallback');
}
// a later change loaded after all: back to the photo view
function unFallBack() {
  fellBack = false; $('#fallback').hidden = true;
  realEl.hidden = false; stage.classList.add('is-real'); saveBtn.hidden = false;
  $('.panel .lede').textContent = t('lede_no3d');
}

// ---------------------------------------------------------------- language and the bar
function setLang(l, remember) {
  LANG = l === 'es' ? 'es' : 'en';
  document.documentElement.lang = LANG; document.title = t('doc_title');
  $$('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
  $$('[data-i18n-aria]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.i18nAria)); });
  $$('.lang').forEach(b => { b.textContent = t('lang_btn'); b.setAttribute('aria-label', t('lang_aria')); b.setAttribute('lang', LANG === 'en' ? 'es' : 'en'); });
  hint.textContent = t(EMBED ? (coarse ? 'hint_embed_touch' : 'hint_embed_mouse') : coarse ? 'hint_touch' : 'hint_mouse');
  $('.panel .lede').textContent = t(fellBack ? 'lede_fallback' : no3d ? 'lede_no3d' : EMBED ? 'lede_embed' : coarse ? 'lede_touch' : 'lede');
  if (fullA) { $('span', fullA).textContent = t('full'); fullA.setAttribute('aria-label', t('full_aria')); setFull(); }
  if (coopEl && coopEl.classList.contains('is-on')) coopEl.textContent = t('coop');
  if (remember) { try { localStorage.setItem(LANG_KEY, LANG); } catch (e) { /* not stored */ } }
  paint();
}
$$('.lang').forEach(b => b.addEventListener('click', () => setLang(LANG === 'en' ? 'es' : 'en', true)));
// the skip link moves focus to the panel without putting #panel in the address, which holds the design
$('.skip').addEventListener('click', e => { e.preventDefault(); $('#panel').focus(); });
(() => {
  const btn = $('#menuBtn'), menu = $('#site-menu'), nav = $('#nav'); if (!btn || !menu) return;
  const open = () => btn.getAttribute('aria-expanded') === 'true';
  const set = (o, f) => { btn.setAttribute('aria-expanded', o ? 'true' : 'false'); menu.classList.toggle('open', o); if (o && f) { const a = menu.querySelector('a'); if (a) a.focus(); } };
  btn.addEventListener('click', () => set(!open(), true));
  menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open()) { set(false); btn.focus(); } });
  document.addEventListener('click', e => { if (open() && (!e.target.closest('.nav') || e.target.matches('.nav'))) set(false); });
  nav.addEventListener('focusout', e => { if (e.relatedTarget && !nav.contains(e.relatedTarget) && open()) set(false); });
  const wide = window.matchMedia('(min-width: 900px)'); const onWide = () => { if (wide.matches) set(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
})();

// ---------------------------------------------------------------- boot
buildPresets(); buildGroups(); buildTabs();
if (EMBED && fullA) fullA.hidden = false;
if (EMBED) canvas.dataset.i18nAria = 'canvas_aria_embed';   // in the frame the wheel scrolls the page until the model is clicked
{
  const q = new URLSearchParams(location.search).get('lang'); let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch (e) { saved = null; }
  // the embed follows the home page's language and never stores one of its own
  setLang(q === 'es' || q === 'en' ? q : (saved === 'es' ? 'es' : 'en'), !EMBED && (q === 'es' || q === 'en'));
}
save();

// the embed: the home page answers "hello" with its language and whether the frame is on screen, and tells both again
// when they change. The intro glide waits until the frame is seen (or plays at once when nothing answers).
let seen = !EMBED || window.parent === window, heard = false, whenSeen = null;
function onSeen() { if (seen) return; seen = true; if (whenSeen) { const f = whenSeen; whenSeen = null; f(); } }
if (EMBED && window.parent !== window) {
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== window.parent || !e.data || e.data.source !== 'sidesuites-home') return;
    heard = true;
    if (e.data.type === 'lang' && (e.data.lang === 'en' || e.data.lang === 'es') && e.data.lang !== LANG) setLang(e.data.lang, false);
    if (e.data.type === 'visible' && e.data.visible) onSeen();
  });
  try { window.parent.postMessage({ source: 'sidesuites-design', type: 'hello' }, location.origin); } catch (e) { seen = true; }
  setTimeout(() => { if (!heard) onSeen(); }, 2500);
}

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) { return false; }
}
if (!webglOK()) showNo3d();
else {
  const bar = $('#bar'), RAW = 801000;
  const show = f => { bar.style.transform = 'scaleX(' + Math.max(0.04, Math.min(1, f)).toFixed(3) + ')'; };
  show(0.04);
  const read = () => fetch('unit.json?v=' + (document.documentElement.dataset.v || '1')).then(res => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    if (!res.body || !res.body.getReader) return res.json();
    const rd = res.body.getReader(), chunks = []; let got = 0;
    const pump = () => rd.read().then(({ done, value }) => {
      if (done) { const all = new Uint8Array(got); let o = 0; chunks.forEach(c => { all.set(c, o); o += c.length; }); return JSON.parse(new TextDecoder().decode(all)); }
      chunks.push(value); got += value.length; show(0.04 + 0.86 * got / RAW); return pump();
    });
    return pump();
  });
  read().then(D => {
    show(0.95);
    try {
      viewer = createViewer(canvas, D, {
        onFirstFrame() { show(1); stage.classList.add('is-ready'); setTimeout(() => { $('#load').hidden = true; }, 700); },
        onHover(h, x, y) {
          if (h) showTip(h, x, y); else showTip(null);
          PART_IDS.forEach(id => groupEls[id].classList.toggle('is-hot', !!(h && h.part === id)));
        },
        onClick(h, x, y, touch) {
          dropHint();
          if (!h) { showTip(null); return; }
          if (touch) showTip(h, x, y, 1800);
          if (h.part) { viewer.pulse(h.part); focusGroup(h.part); }
        },
        onView(name) { $$('.views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === name ? 'true' : 'false')); },
        onInteract: dropHint,
        onWheelIgnored: coopHint
      }, { coop: EMBED });
    } catch (e) { showNo3d(); return; }
    PART_IDS.forEach(id => toModel(id, state[id], 0));
    if (seen) viewer.start(true); else whenSeen = () => viewer.start(true);
    window.__design = { viewer, state: () => codeOf(state) };
  }).catch(() => {
    $('#load').classList.add('is-error'); $('#loadText').textContent = t('load_fail');
  });
}
