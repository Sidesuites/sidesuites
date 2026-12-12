/* Split a Sidesuite (/sidenet/split/). Preview: no money moves.
   Two ways in:
   - For my yard: split a bill (the monthly loan payment, the $999 deposit, or any amount) between people.
     Amounts default to even. Typing someone's amount keeps it and re-spreads the rest over everyone else.
     "Send the split" makes a link (#s=...) holding the split; each person opens it and picks their name.
   - Invest from $10: pick a home, put in any amount from $10 (no top limit, up to what the home still needs),
     see the share of the home that buys, and save a spot. Invite links are #i=<home>.
   Saved spots go to the team Sheet's Waitlist tab (SSTeam.log 'waitlist'), Source "sidenet-split".
   All money is in cents. */
(function () {
  'use strict';
  var MIN_INVEST = 1000;                 // $10
  var EXAMPLE_NET = 100000;              // "$1,000 a month after costs": an illustration, never a promise
  var HOMES = {
    cesar: { name: 'The Cesar', note: 'Studio, 352 sq ft', price: 8999900 },
    marcos: { name: 'The Marcos', note: '1 bedroom, 407 sq ft', price: 9999900 }
  };
  var WHAT = {
    monthly: { label: 'Monthly payment', cents: 170000, hint: 'About what a Sidesuite loan costs a month. Change it to your own number.' },
    deposit: { label: 'Deposit', cents: 99900, hint: 'The $999 deposit that saves your build slot.' },
    other: { label: 'Other amount', cents: null, hint: 'Any amount: the down payment, the install, anything.' }
  };
  // Sample homes for the preview. Real homes and real funding replace these when the offering opens.
  var FUND = [
    { id: 'h1', name: 'The Cesar in Little Havana', zip: '33135', cost: 11999900, raised: 7440000, rent: 177500, photo: '/img/home/sidesuites-angle-blue-640.jpg' },
    { id: 'h2', name: 'The Marcos in Hialeah', zip: '33012', cost: 12999900, raised: 3120000, rent: 189500, photo: '/img/home/sidesuites-angle-red-640.jpg' },
    { id: 'h3', name: 'The Cesar in Fort Lauderdale', zip: '33311', cost: 11999900, raised: 10560000, rent: 177500, photo: '/img/home/sidesuites-angle-yellow-640.jpg' }
  ];

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  function usd(c) {
    var neg = c < 0; c = Math.abs(Math.round(c));
    var s = '$' + Math.floor(c / 100).toLocaleString('en-US') + (c % 100 ? '.' + String(c % 100).padStart(2, '0') : '');
    return neg ? '-' + s : s;
  }
  function cents(str) {
    var n = parseFloat(String(str).replace(/[^0-9.]/g, ''));
    return isFinite(n) ? Math.round(n * 100) : 0;
  }
  function plain(c) { return (c / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function pct(part, whole) {
    var p = part / whole * 100;
    return (p >= 1 ? p.toFixed(1) : p >= 0.01 ? p.toFixed(2) : p.toFixed(4)).replace(/\.?0+$/, '') + '%';
  }
  function b64(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } }
  function share(url, title) {
    if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { flash('Link copied'); }, function () { flash('Copy the link above'); });
  }
  var flashT;
  function flash(msg) {
    var b = document.activeElement; if (!b || b.tagName !== 'BUTTON') return;
    var was = b.textContent; b.textContent = msg; clearTimeout(flashT);
    flashT = setTimeout(function () { b.textContent = was; }, 1600);
  }

  /* ---------- views ---------- */
  function show(name) {
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.dataset.view !== name; });
    $('backBtn').hidden = name === 'start';
    window.scrollTo(0, 0);
    var h = document.querySelector('[data-view="' + name + '"] h1');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (!g) return;
    var to = g.dataset.go;
    if (to === 'start' && location.hash) history.replaceState(null, '', location.pathname);
    if (to === 'yard') renderYard();
    if (to === 'invest') renderInvest();
    show(to);
  });

  /* ---------- for my yard ---------- */
  var yard = { home: 'cesar', what: 'monthly', total: WHAT.monthly.cents, people: [] };
  function person(name) { return { name: name || '', cents: 0, kept: false }; }
  yard.people = [person(), person()];

  function spread() {
    var kept = 0, free = [];
    yard.people.forEach(function (p) { if (p.kept) kept += p.cents; else free.push(p); });
    if (!free.length) return;
    var rest = Math.max(0, yard.total - kept), each = Math.floor(rest / free.length), extra = rest - each * free.length;
    free.forEach(function (p, i) { p.cents = each + (i < extra ? 1 : 0); });
  }
  function even() { yard.people.forEach(function (p) { p.kept = false; }); spread(); }

  function seg(box, items, current, onPick) {
    box.replaceChildren.apply(box, Object.keys(items).map(function (k) {
      return el('button', { type: 'button', role: 'radio', 'aria-checked': String(k === current), text: items[k], onclick: function () { onPick(k); } });
    }));
  }
  function renderYard() {
    var homes = {}; Object.keys(HOMES).forEach(function (k) { homes[k] = HOMES[k].name + ' · ' + usd(HOMES[k].price); });
    seg($('yardHome'), homes, yard.home, function (k) { yard.home = k; renderYard(); });
    var whats = {}; Object.keys(WHAT).forEach(function (k) { whats[k] = WHAT[k].label; });
    seg($('yardWhat'), whats, yard.what, function (k) {
      yard.what = k;
      if (WHAT[k].cents != null) yard.total = WHAT[k].cents;
      even(); renderYard();
      if (k === 'other') $('yardTotal').select();
    });
    if (document.activeElement !== $('yardTotal')) $('yardTotal').value = plain(yard.total);
    $('yardWhatHint').textContent = WHAT[yard.what].hint;
    spread(); renderPeople(); renderLeft();
  }
  function renderPeople() {
    var list = $('yardPeople');
    list.replaceChildren.apply(list, yard.people.map(function (p, i) {
      var name = el('input', { type: 'text', value: p.name, maxlength: '40', autocomplete: i ? 'off' : 'given-name', placeholder: i ? 'Name' : 'Your name', 'aria-label': i ? 'Person ' + (i + 1) + ' name' : 'Your name' });
      name.addEventListener('input', function () { p.name = name.value; });
      var amt = el('input', { type: 'text', class: 'sp-money', inputmode: 'decimal', value: usd(p.cents), 'aria-label': (p.name || 'Person ' + (i + 1)) + ' pays', 'data-i': i });
      amt.addEventListener('focus', function () { amt.value = plain(p.cents); amt.select(); });
      amt.addEventListener('input', function () { p.cents = cents(amt.value); p.kept = true; spread(); refreshAmounts(i); renderLeft(); });
      amt.addEventListener('blur', function () { amt.value = usd(p.cents); });
      var rm = yard.people.length > 2 ? el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remove ' + (p.name || 'person ' + (i + 1)), onclick: function () { yard.people.splice(i, 1); spread(); renderPeople(); renderLeft(); } },
        [svgX()]) : el('span');
      return el('li', { class: 'sp-person' }, [name, amt, rm]);
    }));
  }
  function svgX() {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<path d="M6 6l12 12M18 6L6 18"/>'; return s;
  }
  function refreshAmounts(skip) {
    document.querySelectorAll('#yardPeople .sp-money').forEach(function (inp) {
      var i = +inp.dataset.i; if (i !== skip) inp.value = usd(yard.people[i].cents);
    });
  }
  function sum() { return yard.people.reduce(function (s, p) { return s + p.cents; }, 0); }
  function renderLeft() {
    var left = yard.total - sum(), box = $('yardLeft');
    box.className = 'sp-left ' + (left === 0 ? 'ok' : 'bad');
    box.textContent = left === 0 ? 'Covered: ' + usd(yard.total) + ' split ' + yard.people.length + ' ways.' : left > 0 ? usd(left) + ' still to cover.' : 'That\'s ' + usd(-left) + ' too much.';
  }
  $('yardTotal').addEventListener('input', function () {
    yard.total = cents(this.value);
    var match = Object.keys(WHAT).filter(function (k) { return WHAT[k].cents === yard.total; })[0];
    yard.what = match || 'other';
    even();
    seg($('yardWhat'), (function () { var o = {}; Object.keys(WHAT).forEach(function (k) { o[k] = WHAT[k].label; }); return o; })(), yard.what, function (k) { yard.what = k; if (WHAT[k].cents != null) yard.total = WHAT[k].cents; even(); renderYard(); });
    $('yardWhatHint').textContent = WHAT[yard.what].hint;
    refreshAmounts(-1); renderLeft();
  });
  $('yardTotal').addEventListener('blur', function () { this.value = plain(yard.total); });
  $('addPerson').addEventListener('click', function () {
    if (yard.people.length >= 20) return;
    yard.people.push(person()); spread(); renderPeople(); renderLeft();
    var names = document.querySelectorAll('#yardPeople input[type="text"]:not(.sp-money)'); names[names.length - 1].focus();
  });
  $('evenBtn').addEventListener('click', function () { even(); refreshAmounts(-1); renderLeft(); });

  $('yardSend').addEventListener('click', function () {
    var box = $('yardLeft');
    if (yard.total < 100) { box.className = 'sp-left bad'; box.textContent = 'Enter the amount to split.'; $('yardTotal').focus(); return; }
    var blank = yard.people.findIndex(function (p) { return !p.name.trim(); });
    if (blank > -1) { box.className = 'sp-left bad'; box.textContent = blank ? 'Add a name for person ' + (blank + 1) + '.' : 'Add your name.'; document.querySelectorAll('#yardPeople input[type="text"]:not(.sp-money)')[blank].focus(); return; }
    if (sum() !== yard.total) { renderLeft(); return; }
    var data = { h: yard.home, w: yard.what, t: yard.total, p: yard.people.map(function (p) { return [p.name.trim().slice(0, 40), p.cents]; }) };
    var url = location.origin + location.pathname + '#s=' + b64(data);
    $('shareUrl').value = url;
    $('shareBtn').onclick = function () { share(url, 'Split a Sidesuite with me'); };
    $('sentSummary').replaceChildren(splitCard(data));
    buildForm(document.querySelector('[data-form="yard"]'), {
      name: data.p[0][0], button: 'Reserve my Sidesuite', accredited: false,
      log: function (f) {
        return { Use: 'Split for my yard', Payment: WHAT[data.w].label + ' ' + usd(data.t) + ', ' + data.p.length + ' people', Request: HOMES[data.h].name + ': ' + data.p.map(function (p) { return p[0] + ' ' + usd(p[1]); }).join('; ') };
      },
      done: function () { doneView('Your Sidesuite is reserved.', 'We\'ll call you within a day to set up the build. Your split link still works: send it to everyone in it.', null); }
    });
    show('yard-sent');
  });
  function splitCard(d, paid) {
    var card = el('div', { class: 'sp-card' }, [el('div', { class: 'sp-line' }, [el('span', { text: HOMES[d.h] ? HOMES[d.h].name : 'Sidesuite' }), el('span', { class: 'muted', text: (WHAT[d.w] || WHAT.other).label })])]);
    d.p.forEach(function (p, i) { card.append(el('div', { class: 'sp-line' }, [el('span', { text: p[0] + (paid && paid[i] ? ' · paid' : '') }), el('b', { text: usd(p[1]) })])); });
    card.append(el('div', { class: 'sp-line big' }, [el('span', { text: 'Total' }), el('b', { text: usd(d.t) })]));
    return card;
  }

  /* someone opens a split link */
  function openSplit(d, key) {
    if (!d || !Array.isArray(d.p) || !d.p.length) return false;
    var paid = {}; try { paid = JSON.parse(localStorage.getItem('split.' + key) || '{}'); } catch (e) {}
    var by = String(d.p[0][0] || 'Someone'), what = (WHAT[d.w] || WHAT.other).label.toLowerCase(), home = HOMES[d.h] ? HOMES[d.h].name : 'a Sidesuite';
    $('joinTitle').textContent = by + ' is splitting a Sidesuite with you.';
    $('joinSub').textContent = 'A ' + usd(d.t) + ' ' + what + ' for ' + home + ', split ' + d.p.length + ' ways.';
    var pick = -1, btn = $('joinPay');
    var list = $('joinPeople');
    function draw() {
      list.replaceChildren.apply(list, d.p.map(function (p, i) {
        return el('li', null, [el('button', { type: 'button', role: 'radio', 'aria-checked': String(i === pick), onclick: function () { pick = i; draw(); } },
          [el('span', { text: String(p[0]) }), paid[i] ? el('span', { class: 'paid', text: 'Paid ' + usd(p[1]) }) : el('b', { class: 'num', text: usd(p[1]) })])]);
      }));
      btn.disabled = pick < 0 || !!paid[pick];
      btn.textContent = pick < 0 ? 'Pick your name' : paid[pick] ? 'Already paid' : 'Pay ' + usd(d.p[pick][1]);
    }
    btn.onclick = function () {
      if (pick < 0 || paid[pick]) return;
      paid[pick] = 1; try { localStorage.setItem('split.' + key, JSON.stringify(paid)); } catch (e) {}
      var left = d.p.filter(function (p, i) { return !paid[i]; }).length;
      doneView('You paid ' + usd(d.p[pick][1]) + '.', 'Preview: no money moved. ' + (left ? 'Waiting on ' + left + ' more ' + (left === 1 ? 'person' : 'people') + '. Your money is held until everyone pays.' : 'Everyone has paid.'), null);
    };
    draw(); show('join'); return true;
  }

  /* ---------- invest ---------- */
  var inv = { home: 'h1', amount: 10000 };
  function homeOf(id) { return FUND.filter(function (h) { return h.id === id; })[0] || FUND[0]; }
  function renderInvest() {
    var box = $('homes');
    box.replaceChildren.apply(box, FUND.map(function (h) {
      var bar = el('i'); bar.style.width = Math.round(h.raised / h.cost * 100) + '%';
      return el('button', { type: 'button', class: 'sp-home', role: 'radio', 'aria-checked': String(h.id === inv.home), onclick: function () { inv.home = h.id; renderInvest(); } }, [
        el('img', { src: h.photo, alt: '', width: '96', height: '72', loading: 'lazy' }),
        el('span', null, [
          el('span', { class: 'sp-home-t', text: h.name }),
          el('span', { class: 'sp-home-s', text: 'Rents for ' + usd(h.rent) + ' a month' }),
          el('span', { class: 'sp-bar', 'aria-hidden': 'true' }, [bar]),
          el('span', { class: 'sp-home-s', text: Math.round(h.raised / h.cost * 100) + '% funded · ' + usd(h.cost - h.raised) + ' to go' })
        ])
      ]);
    }));
    var chips = $('investChips');
    chips.replaceChildren.apply(chips, [1000, 10000, 100000, 1000000].map(function (c) {
      return el('button', { type: 'button', text: usd(c), onclick: function () { inv.amount = c; $('investAmt').value = plain(c); summary(); } });
    }));
    if (document.activeElement !== $('investAmt')) $('investAmt').value = plain(inv.amount);
    summary();
  }
  function investError() {
    var h = homeOf(inv.home), left = h.cost - h.raised;
    if (inv.amount < MIN_INVEST) return 'The minimum is ' + usd(MIN_INVEST) + '.';
    if (inv.amount > left) return 'This home only needs ' + usd(left) + ' more. Put in up to that, or pick another home.';
    return '';
  }
  function summary() {
    var h = homeOf(inv.home), err = investError(), amt = inv.amount;
    $('investErr').textContent = err;
    $('investErr').className = 'sp-left' + (err ? ' bad' : '');
    $('investGo').disabled = !!err;
    var box = $('investSum');
    if (err) { box.replaceChildren(); box.hidden = true; return; }
    box.hidden = false;
    box.replaceChildren(
      el('div', { class: 'sp-line' }, [el('span', { text: 'You put in' }), el('b', { text: usd(amt) })]),
      el('div', { class: 'sp-line' }, [el('span', { text: 'You own' }), el('b', { text: pct(amt, h.cost) + ' of this home' })]),
      el('div', { class: 'sp-line big' }, [el('span', { text: 'Your share of the rent' }), el('b', { text: pct(amt, h.cost) })]),
      el('small', { text: 'Example only: if the home brings in ' + usd(EXAMPLE_NET) + ' in a month after costs, you get ' + usd(Math.floor(EXAMPLE_NET * amt / h.cost)) + '. Real payouts depend on rent collected.' })
    );
  }
  $('investAmt').addEventListener('input', function () { inv.amount = cents(this.value); summary(); });
  $('investAmt').addEventListener('blur', function () { this.value = plain(inv.amount); });
  $('investGo').addEventListener('click', function () {
    if (investError()) return;
    var h = homeOf(inv.home), amt = inv.amount;
    $('investFormSub').textContent = usd(amt) + ' in ' + h.name + '. We\'ll email you when investing opens. Nothing is charged today.';
    buildForm(document.querySelector('[data-form="invest"]'), {
      button: 'Save my spot', accredited: true,
      log: function (f) { return { Use: 'Invest', Payment: usd(amt), Request: h.name + ' (' + h.zip + ') · accredited: ' + f.accredited }; },
      done: function () {
        doneView('Your spot is saved.', usd(amt) + ' in ' + h.name + '. We\'ll email you when investing opens. Invite friends to fund this home with you:', location.origin + location.pathname + '#i=' + h.id);
      }
    });
    show('invest-form');
  });

  /* ---------- the save-a-spot form ---------- */
  function buildForm(form, o) {
    var err = el('p', { class: 'err', role: 'alert' });
    var name = el('input', { type: 'text', name: 'name', autocomplete: 'name', required: '', maxlength: '80', value: o.name || '' });
    var email = el('input', { type: 'email', name: 'email', autocomplete: 'email', required: '', maxlength: '120' });
    var phone = el('input', { type: 'tel', name: 'phone', autocomplete: 'tel', maxlength: '30' });
    var kids = [
      el('label', null, [document.createTextNode('Full name'), name]),
      el('label', null, [document.createTextNode('Email'), email]),
      el('label', null, [document.createTextNode('Phone (optional)'), phone])
    ];
    if (o.accredited) {
      kids.push(el('fieldset', null, [
        el('legend', { text: 'Are you an accredited investor?' }),
        el('div', { class: 'sp-seg' }, ['Yes', 'No', 'Not sure'].map(function (v, i) {
          return el('label', null, [el('input', { type: 'radio', name: 'accredited', value: v, checked: i === 2 ? '' : null }), el('span', { text: v })]);
        })),
        el('p', { class: 'sp-hint', text: 'Accredited means you earn over $200,000 a year ($300,000 with a spouse), or have over $1 million not counting your home. Everyone can invest once our public offering opens. Accredited investors may get in first.' })
      ]));
    }
    kids.push(el('input', { type: 'text', name: 'company', class: 'hp', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' }));
    kids.push(err, el('button', { type: 'submit', class: 'btn btn-dark btn-lg btn-block', text: o.button }));
    form.replaceChildren.apply(form, kids);
    form.onsubmit = function (e) {
      e.preventDefault();
      var f = { name: name.value.trim(), email: email.value.trim(), phone: phone.value.trim(), accredited: (form.elements.accredited && form.elements.accredited.value) || '' };
      if (!f.name) { err.textContent = 'Add your full name.'; name.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) { err.textContent = 'Check your email address.'; email.focus(); return; }
      if (!form.elements.company.value && window.SSTeam) {
        var row = o.log(f); row.Name = f.name; row.Email = f.email; row.Phone = f.phone; row.Source = 'sidenet-split';
        SSTeam.log('waitlist', row);
      }
      o.done();
    };
  }

  function doneView(title, sub, link) {
    $('doneTitle').textContent = title;
    $('doneSub').textContent = sub;
    $('doneLink').hidden = !link;
    if (link) { $('doneUrl').value = link; $('doneShare').onclick = function () { share(link, 'Invest in a Sidesuite with me'); }; }
    show('done');
  }

  /* ---------- start ---------- */
  var m = /^#s=([\w-]+)$/.exec(location.hash), i = /^#i=(\w+)$/.exec(location.hash);
  if (m && openSplit(unb64(m[1]), m[1].slice(-24))) return;
  if (i) { inv.home = homeOf(i[1]).id; renderInvest(); show('invest'); return; }
  show('start');
})();
