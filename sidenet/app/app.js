/* SideNet app screens. A small hash router (#/, #/homes, ...) and one render function per screen.
   All data comes from window.SN (store.js). */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(iso) { var d = iso.split('-'); return MONTHS[+d[1] - 1] + ' ' + (+d[2]); }
  function month(period) { return LONG[+period.slice(5, 7) - 1]; }

  var I = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17v3h3l5.2-5.2a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    person: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    units: '<rect x="3" y="7" width="10" height="13" rx="2"/><rect x="15" y="11" width="6" height="9" rx="1.5"/><path d="M6 11h4M6 15h4"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5M15.5 14.6c2.4-.3 4.6 1.4 5 4.4"/>',
    chev: '<path d="m6 3 5 5-5 5"/>',
    x: '<path d="M4 4l8 8M12 4l-8 8"/>',
    check: '<path d="M10 20.5 16.5 27 28 13"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    bank: '<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
    bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.7-.9 1.3v.5M12 16.8v.2"/>',
    out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z"/>',
    pin: '<circle cx="12" cy="10" r="3"/><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/>'
  };
  var ic = function (n, cls) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + I[n] + '</svg>'; };
  var chev = '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true">' + I.chev + '</svg>';
  var LOGO = '<svg viewBox="0 0 30 20" aria-hidden="true"><rect x="1" y="2" width="15" height="16" rx="4" fill="none" stroke="#f5f5f7" stroke-width="2"/><path d="M16 12h5" stroke="#3b8eff" stroke-width="2"/><rect x="21" y="8" width="8" height="10" rx="2.5" fill="#3b8eff"/></svg>';

  var TABS = {
    renter: [['#/', 'Home', 'home'], ['#/homes', 'Homes', 'search'], ['#/payments', 'Payments', 'card'], ['#/repairs', 'Repairs', 'wrench'], ['#/account', 'Account', 'person']],
    owner: [['#/', 'Earnings', 'chart'], ['#/units', 'Units', 'units'], ['#/renters', 'Renters', 'people'], ['#/repairs', 'Repairs', 'wrench'], ['#/account', 'Account', 'person']]
  };

  // ------------------------------------------------------------ shell
  var root = document.getElementById('app');
  function shell(me, route, body) {
    var tabs = TABS[me.role];
    var link = function (t, cls) { return '<li><a href="' + t[0] + '"' + (t[0] === route ? ' aria-current="page"' : '') + '>' + ic(t[2]) + '<span>' + t[1] + '</span></a></li>'; };
    var initials = me.name.split(' ').map(function (w) { return w[0]; }).join('');
    root.innerHTML =
      '<div class="preview" role="note"><span><b>Preview</b> · sample homes and people, no real payments.</span><button type="button" data-act="reset">Start over</button></div>' +
      '<div class="shell">' +
        '<nav class="side" aria-label="Main"><div class="brand">' + LOGO + 'SideNet</div><ul class="nav">' + tabs.map(link).join('') + '</ul>' +
          '<div class="side-foot"><span class="avatar" aria-hidden="true">' + esc(initials) + '</span><div>' + esc(me.name) + '<small>Member #' + String(me.memberNo).padStart(4, '0') + ' · ' + (me.role === 'owner' ? 'Owner' : 'Renter') + '</small></div></div></nav>' +
        '<main id="main" tabindex="-1">' + body + '</main>' +
      '</div>' +
      '<ul class="tabs" style="--n:' + tabs.length + '" aria-label="Main">' + tabs.map(link).join('') + '</ul>';
  }
  function head(title, sub, extra) { return '<div class="head"><div><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (extra || '') + '</div>'; }

  // ------------------------------------------------------------ sheet + toast
  var lastFocus = null;
  function sheet(html, opts) {
    closeSheet();
    lastFocus = document.activeElement;
    var s = document.createElement('div');
    s.className = 'scrim'; s.id = 'scrim';
    s.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grabber" aria-hidden="true"></div><button class="x" type="button" data-act="close" aria-label="Close"><svg viewBox="0 0 16 16">' + I.x + '</svg></button>' + html + '</div>';
    document.body.appendChild(s);
    s.addEventListener('click', function (e) { if (e.target === s) closeSheet(); });
    var f = s.querySelector('[autofocus]') || s.querySelector('h2'); if (f) { f.setAttribute('tabindex', '-1'); f.focus(); }
    return s.querySelector('.sheet');
  }
  function closeSheet() { var s = $('#scrim'); if (s) { s.remove(); if (lastFocus && lastFocus.focus) lastFocus.focus(); } }
  document.addEventListener('keydown', function (e) {
    var s = $('#scrim'); if (!s) return;
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Tab') { // keep focus inside the sheet
      var f = s.querySelectorAll('button,input,textarea,select,a[href],[tabindex]:not([tabindex="-1"])'); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  function toast(t) { var o = $('.toast'); if (o) o.remove(); var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }

  // ------------------------------------------------------------ sign in
  function signin() {
    root.innerHTML =
      '<main class="auth" id="main"><div class="auth-box">' +
        '<div class="brand" style="padding:0">' + LOGO + 'SideNet</div>' +
        '<h1>Sign in to SideNet.</h1><p>This preview signs you in as a sample member. Pick a side to look around.</p>' +
        '<div class="roles">' +
          '<button class="role" type="button" data-signin="renter">' + ic('home') + '<span><b>I rent a Sidesuite</b><small>Pay rent, track your $200 perk, ask for repairs.</small></span></button>' +
          '<button class="role" type="button" data-signin="owner">' + ic('chart') + '<span><b>I own a Sidesuite</b><small>See payouts, your units and renters waiting nearby.</small></span></button>' +
        '</div>' +
        '<p style="font-size:.9375rem">New to SideNet? <a href="/sidenet/renter/" style="color:var(--accent)">Join as a renter</a> or <a href="/sidenet/owner/" style="color:var(--accent)">join as an owner</a>.</p>' +
      '</div></main>';
  }

  // ------------------------------------------------------------ renter screens
  function rHome(me) {
    var b = SN.bill(), u = b.unit, owner = SN.renter(u.ownerId);
    var saved = me.perkUsed * SN.PERK;
    var ticks = ''; for (var i = 0; i < SN.PERK_MONTHS; i++) ticks += '<i class="' + (i < me.perkUsed ? 'on' : i === me.perkUsed ? 'now' : '') + '"></i>';
    var hist = SN.history().slice(0, 3);
    var hr = new Date().getHours(), hi = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    return head(hi + ', ' + esc(me.name.split(' ')[0]) + '.') +
      '<section class="big" aria-label="Next rent">' +
        '<div class="k">Rent due ' + month(b.period) + ' 1</div>' +
        '<div class="v num">' + usd(b.total) + '</div>' +
        '<div class="d">' + (b.perk ? '<b>' + usd(b.perk) + ' off</b> with your SideNet perk · rent is ' + usd(b.rent) : 'Rent ' + usd(b.rent)) + '</div>' +
      '</section>' +
      '<div class="actions" style="margin-bottom:1rem"><button class="btn btn-primary" type="button" data-act="pay" style="flex:1;max-width:320px">Pay ' + usd(b.total) + '</button></div>' +
      '<ul class="rows"><li><label class="row" for="autopay"><span class="ic blue">' + ic('bolt') + '</span><span class="main"><span class="t">Autopay</span><span class="s">' + (me.autopay ? 'On · paid from Chase •• 6789 on the 1st' : 'Pay on the 1st without thinking about it') + '</span></span><span class="switch"><input id="autopay" type="checkbox" data-act="autopay"' + (me.autopay ? ' checked' : '') + '><span></span></span></label></li></ul>' +

      '<h2 class="sec">Your SideNet perk</h2>' +
      '<div class="card"><div class="rent-top"><div><div class="t" style="font-weight:600">' + (b.perkLeft ? 'Month ' + (me.perkUsed + 1) + ' of 12' : 'All 12 months used') + '</div><div class="rent-sub">' + usd(saved) + ' saved so far · ' + usd(b.perkLeft * SN.PERK) + ' to go</div></div><span class="pill info">' + usd(SN.PERK) + ' a month</span></div>' +
        '<div class="ticks" aria-hidden="true">' + ticks + '</div><div class="rent-sub" style="margin:0">Sidesuites pays the $200, so your owner still gets full rent. If you move to another Sidesuite, you keep the months left.</div></div>' +

      '<h2 class="sec">Your home</h2>' +
      '<ul class="rows"><li><a class="row" href="#/homes">' + '<span class="ic">' + ic('home') + '</span><span class="main"><span class="t">' + esc(u.model) + ' · ' + esc(u.label) + '</span><span class="s">' + esc(u.area) + ' · Owner ' + esc(owner.name) + '</span></span>' + chev + '</a></li></ul>' +

      '<h2 class="sec">Recent <a href="#/payments">See all</a></h2>' +
      payRows(hist);
  }
  function payRows(list) {
    if (!list.length) return '<div class="card empty">No payments yet.</div>';
    return '<ul class="rows">' + list.map(function (p) {
      return '<li><div class="row"><span class="ic ok">' + ic('card') + '</span><span class="main"><span class="t">' + month(p.period) + ' rent</span><span class="s">' + day(p.paidAt) + ' · ' + esc(p.method) + (p.perk ? ' · perk −' + usd(p.perk) : '') + '</span></span><span class="end"><span class="t num">' + usd(p.rent - p.perk) + '</span><span class="pill ok">Paid</span></span></div></li>';
    }).join('') + '</ul>';
  }
  function paySheet() {
    var me = SN.me(), b = SN.bill();
    var icons = { apple: 'phone', bank: 'bank', card: 'card' };
    var el = sheet(
      '<h2 id="sheet-title">Pay ' + month(b.period) + ' rent</h2><p class="sub">' + esc(b.unit.model) + ' · ' + esc(b.unit.area) + '</p>' +
      '<div class="split"><span>Rent</span><b class="num">' + usd(b.rent) + '</b></div>' +
      (b.perk ? '<div class="split"><span>SideNet perk · month ' + b.perkMonth + ' of 12</span><b class="num plus">−' + usd(b.perk) + '</b></div>' : '') +
      '<div class="split total"><span>You pay</span><b class="num">' + usd(b.total) + '</b></div>' +
      '<fieldset class="methods"><legend class="sr">Pay with</legend>' + me.methods.map(function (m, i) {
        return '<label class="method"><input type="radio" name="method" value="' + m.id + '"' + (i === 0 ? ' checked' : '') + '><span class="mi">' + ic(icons[m.kind]) + '</span><span class="mt">' + esc(m.label) + '<small>' + esc(m.sub) + '</small></span><span class="dot" aria-hidden="true"></span></label>';
      }).join('') + '</fieldset>' +
      '<button class="btn btn-primary btn-wide" type="button" data-act="confirm-pay" autofocus>Pay ' + usd(b.total) + '</button>' +
      '<p class="rent-sub" style="text-align:center;font-size:.8125rem;margin-top:.85rem">Bank payments have no fee. Preview: no money moves.</p>');
    el.querySelector('[data-act="confirm-pay"]').addEventListener('click', function (e) {
      var btn = e.currentTarget, m = el.querySelector('input[name=method]:checked').value;
      btn.disabled = true; btn.textContent = 'Paying…';
      SN.pay(m).then(function (p) {
        el.innerHTML = '<div class="done"><div class="check">' + '<svg viewBox="0 0 38 38" aria-hidden="true">' + I.check + '</svg></div><h2 id="sheet-title" tabindex="-1">Paid ' + usd(p.rent - p.perk) + '</h2><p class="sub">' + month(p.period) + ' rent · ' + esc(p.method) + '. A receipt is on its way to ' + esc(me.email) + '.</p><button class="btn btn-quiet btn-wide" type="button" data-act="close">Done</button></div>';
        el.querySelector('h2').focus();
        render();
      });
    });
  }

  var filter = 'all';
  function rHomes() {
    var list = SN.homes().filter(function (u) {
      return filter === 'all' || (filter === 'studio' && u.kind === 'Studio') || (filter === 'one' && u.kind === 'One bedroom') || (filter === 'under' && u.rent - SN.PERK < 1200) || (filter === 'now' && u.available === 'Now');
    });
    var chips = [['all', 'All'], ['studio', 'Studio'], ['one', 'One bedroom'], ['under', 'Under $1,200 with perk'], ['now', 'Available now']];
    return head('Homes', 'Sidesuites for rent in Miami-Dade and Broward.') +
      '<div class="chips" role="group" aria-label="Filter homes">' + chips.map(function (c) { return '<button class="chip" type="button" data-filter="' + c[0] + '" aria-pressed="' + (filter === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      (list.length ? '<div class="homes">' + list.map(function (u) {
        return '<button class="home" type="button" data-home="' + u.id + '"><div class="ph"><img src="' + u.photo + '" alt="" loading="lazy" width="720" height="540"><span class="pill">' + esc(u.available === 'Now' ? 'Available now' : 'From ' + u.available) + '</span></div>' +
          '<div class="meta"><div><div class="t">' + esc(u.model) + ' · ' + esc(u.area) + '</div><div class="s">' + esc(u.kind) + ' · ' + u.sqft + ' sq ft</div></div><div class="price"><b class="num">' + usd(u.rent - SN.PERK) + '/mo</b><s class="num">' + usd(u.rent) + '</s></div></div></button>';
      }).join('') + '</div>' : '<div class="card empty">No homes match. Try another filter.</div>') +
      '<p class="rent-sub" style="margin-top:1.5rem;font-size:.875rem">Prices show your first year with the $200 SideNet perk. Rent is set by each owner.</p>';
  }
  function homeSheet(id) {
    var u = SN.unit(id), done = SN.requested(id);
    var el = sheet(
      '<div style="margin:-1.5rem -1.5rem 1.25rem;aspect-ratio:16/10;overflow:hidden;border-radius:26px 26px 0 0"><img src="' + u.photo + '" alt="' + esc(u.model) + ' in ' + esc(u.area) + '" style="width:100%;height:100%;object-fit:cover"></div>' +
      '<h2 id="sheet-title">' + esc(u.model) + ' · ' + esc(u.area) + '</h2><p class="sub">' + esc(u.kind) + ' · ' + u.sqft + ' sq ft · ' + (u.available === 'Now' ? 'Available now' : 'Available ' + esc(u.available)) + '</p>' +
      '<div class="split"><span>Rent</span><b class="num">' + usd(u.rent) + '/mo</b></div>' +
      '<div class="split"><span>SideNet perk, first 12 months</span><b class="num plus">−' + usd(SN.PERK) + '</b></div>' +
      '<div class="split total"><span>You pay</span><b class="num">' + usd(u.rent - SN.PERK) + '/mo</b></div>' +
      '<p class="rent-sub" style="margin:1rem 0 1.25rem">Furnished. Its own door, kitchen and bath. Pay at the panel by the door, by bank or with Apple Pay.</p>' +
      '<button class="btn btn-primary btn-wide" type="button" data-act="request" data-id="' + id + '"' + (done ? ' disabled' : '') + '>' + (done ? 'Request sent' : 'Request to rent') + '</button>');
    el.querySelector('[data-act="request"]').addEventListener('click', function (e) {
      var b = e.currentTarget; b.disabled = true; b.textContent = 'Sending…';
      SN.requestHome(id).then(function () { b.textContent = 'Request sent'; toast('Request sent. The owner will reply in SideNet.'); });
    });
  }
  function rPayments(me) {
    var all = SN.history(), total = all.reduce(function (s, p) { return s + p.perk; }, 0);
    return head('Payments', 'Every rent payment through SideNet.') +
      '<div class="grid2" style="margin-bottom:1.5rem"><div class="card"><div class="rent-sub" style="margin:0 0 .3rem">Paid in 2026</div><div class="rent-amt num" style="font-size:2rem">' + usd(all.reduce(function (s, p) { return s + p.rent - p.perk; }, 0)) + '</div></div>' +
      '<div class="card"><div class="rent-sub" style="margin:0 0 .3rem">Saved with your perk</div><div class="rent-amt num" style="font-size:2rem;color:var(--ok)">' + usd(total) + '</div></div></div>' +
      payRows(all);
  }

  var STEPS = { sent: 0, scheduled: 1, fixed: 2 };
  function repairRows(list, owner) {
    if (!list.length) return '<div class="card empty">No repair requests. Anything not working? Send one and the owner sees it right away.</div>';
    return '<ul class="rows">' + list.map(function (q) {
      var pill = q.status === 'fixed' ? '<span class="pill ok">Fixed</span>' : q.status === 'scheduled' ? '<span class="pill info">Scheduled</span>' : '<span class="pill due">Sent</span>';
      return '<li><button class="row" type="button" data-repair="' + q.id + '"><span class="ic">' + ic('wrench') + '</span><span class="main"><span class="t">' + esc(q.area) + '</span><span class="s">' + esc(q.text) + '</span></span><span class="end">' + pill + '</span>' + chev + '</button></li>';
    }).join('') + '</ul>';
  }
  function rRepairs() {
    return head('Repairs', 'Tell your owner what needs fixing.', '<button class="btn btn-primary btn-sm" type="button" data-act="new-repair">New request</button>') + repairRows(SN.repairs());
  }
  function repairSheet(id) {
    var me = SN.me(), q = SN.repairs().filter(function (x) { return x.id === id; })[0], n = STEPS[q.status];
    var step = function (i, t, s) { return '<li class="' + (i <= n ? 'on' : '') + '">' + t + (s ? '<small>' + s + '</small>' : '') + '</li>'; };
    var el = sheet('<h2 id="sheet-title">' + esc(q.area) + '</h2><p class="sub">' + esc(q.text) + '</p><ol class="steps">' +
      step(0, 'Sent to the owner', day(q.createdAt)) + step(1, 'Visit scheduled', q.when || '') + step(2, 'Fixed', '') + '</ol>' +
      (me.role === 'owner' && q.status !== 'fixed' ? '<button class="btn btn-primary btn-wide" type="button" data-act="advance">' + (q.status === 'sent' ? 'Schedule a visit' : 'Mark as fixed') + '</button>' : ''));
    var adv = el.querySelector('[data-act="advance"]');
    if (adv) adv.addEventListener('click', function () {
      var next = q.status === 'sent' ? 'scheduled' : 'fixed';
      if (next === 'scheduled') q.when = 'Thu, 9–11am';
      SN.setRepair(id, next).then(function () { closeSheet(); render(); toast(next === 'fixed' ? 'Marked as fixed. Your renter has been told.' : 'Visit scheduled. Your renter has been told.'); });
    });
  }
  function newRepairSheet() {
    var areas = ['Kitchen', 'Bathroom', 'AC', 'Electrical', 'Door or lock', 'Other'];
    var el = sheet('<h2 id="sheet-title">New repair request</h2><p class="sub">Your owner gets it right away.</p>' +
      '<div class="chips" role="radiogroup" aria-label="Where" style="flex-wrap:wrap">' + areas.map(function (a, i) { return '<button class="chip" type="button" role="radio" data-area="' + a + '" aria-checked="' + (i === 0) + '" aria-pressed="' + (i === 0) + '">' + a + '</button>'; }).join('') + '</div>' +
      '<div class="field"><label for="rq-text">What\u2019s wrong?</label><textarea id="rq-text" placeholder="The sink drains slowly."></textarea><span class="err" id="rq-err" aria-live="polite"></span></div>' +
      '<button class="btn btn-primary btn-wide" type="button" data-act="send-repair">Send request</button>');
    var area = areas[0];
    el.querySelectorAll('[data-area]').forEach(function (c) { c.addEventListener('click', function () { el.querySelectorAll('[data-area]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); x.setAttribute('aria-checked', 'false'); }); c.setAttribute('aria-pressed', 'true'); c.setAttribute('aria-checked', 'true'); area = c.getAttribute('data-area'); }); });
    el.querySelector('[data-act="send-repair"]').addEventListener('click', function (e) {
      var t = $('#rq-text').value.trim();
      if (!t) { $('#rq-err').textContent = 'Say what needs fixing.'; $('#rq-text').focus(); return; }
      e.currentTarget.disabled = true;
      SN.addRepair(area, t).then(function () { closeSheet(); render(); toast('Sent. We’ll let you know when a visit is scheduled.'); });
    });
  }

  function account(me) {
    var rows = me.role === 'renter'
      ? [['card', 'Payment methods', 'Apple Pay, Chase •• 6789, Visa •• 4242'], ['doc', 'Lease', 'The Marcos · Unit B · 12 months'], ['bell', 'Notifications', 'Rent reminders, repairs, SideNet updates'], ['help', 'Help', 'Chat with the SideNet team']]
      : [['bank', 'Payout account', me.payout], ['doc', 'Leases and tax forms', '1099 ready in January'], ['bell', 'Notifications', 'Payments, repairs, new renters nearby'], ['help', 'Help', 'Chat with the SideNet team']];
    return head('Account') +
      '<div class="card" style="display:flex;align-items:center;gap:1rem;margin-bottom:1.5rem"><span class="avatar" style="width:56px;height:56px;font-size:1.125rem" aria-hidden="true">' + esc(me.name.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><div><div style="font-weight:600;font-size:1.125rem">' + esc(me.name) + '</div><div class="rent-sub" style="margin:0">' + esc(me.email) + '</div></div><span class="pill info" style="margin-left:auto">Member #' + String(me.memberNo).padStart(4, '0') + '</span></div>' +
      '<ul class="rows">' + rows.map(function (r) { return '<li><button class="row" type="button" data-act="soon"><span class="ic">' + ic(r[0]) + '</span><span class="main"><span class="t">' + r[1] + '</span><span class="s">' + esc(r[2]) + '</span></span>' + chev + '</button></li>'; }).join('') + '</ul>' +
      '<ul class="rows" style="margin-top:1rem"><li><button class="row" type="button" data-act="signout"><span class="ic">' + ic('out') + '</span><span class="main"><span class="t">Sign out</span></span></button></li></ul>';
  }

  // ------------------------------------------------------------ owner screens
  function oHome(me) {
    var units = SN.units(), pts = SN.payouts(), max = Math.max.apply(null, pts.map(function (p) { return p.amount; }).concat([1]));
    var year = pts.reduce(function (s, p) { return s + p.amount; }, 0);
    var rented = units.filter(function (u) { return u.renterId; });
    var next = rented.reduce(function (s, u) { return s + SN.split(u.rent).net; }, 0);
    var waiting = SN.waiting(me.zip).length;
    return head('Earnings') +
      '<section class="big" aria-label="Earnings"><div class="k">Paid to you in 2026</div><div class="v num">' + usd(year) + '</div><div class="d">Next payout <b>' + usd(next) + '</b> on Jan 2 · to ' + esc(me.payout) + '</div></section>' +
      '<div class="card"><div class="chart" role="img" aria-label="Monthly payouts, July to December: ' + pts.map(function (p) { return p.label + ' ' + usd(p.amount); }).join(', ') + '">' + pts.map(function (p) { return '<div><i style="height:' + Math.max(4, p.amount / max * 100) + '%"></i><span>' + p.label + '</span></div>'; }).join('') + '</div></div>' +
      '<h2 class="sec">Your units <a href="#/units">Details</a></h2>' +
      '<ul class="rows">' + units.map(function (u) {
        var r = u.renterId && SN.renter(u.renterId), paid = SN.paidThisMonth(u.id);
        return '<li><a class="row" href="#/units"><span class="ic">' + ic('home') + '</span><span class="main"><span class="t">' + esc(u.model) + ' · ' + esc(u.label) + '</span><span class="s">' + (r ? esc(r.name) + ' · ' + usd(u.rent) + '/mo' : 'Vacant · ' + waiting + ' renters waiting nearby') + '</span></span><span class="end">' + (r ? (paid ? '<span class="pill ok">Dec paid</span>' : '<span class="pill due">Dec due</span>') : '<span class="pill mute">Vacant</span>') + '</span>' + chev + '</a></li>';
      }).join('') + '</ul>' +
      '<h2 class="sec">Renters near you</h2>' +
      '<a class="card" href="#/renters" style="display:flex;align-items:center;gap:1rem"><span class="rent-amt num">' + waiting + '</span><span class="rent-sub" style="margin:0;flex:1">renters joined SideNet looking for a home in ' + esc(me.zip) + '.</span>' + chev + '</a>';
  }
  function oUnits() {
    return head('Units', 'What each Sidesuite earns, after the SideNet fee.') + SN.units().map(function (u) {
      var r = u.renterId && SN.renter(u.renterId), s = SN.split(u.rent);
      return '<div class="card"><div class="rent-top"><div><div style="font-weight:600;font-size:1.125rem">' + esc(u.model) + ' · ' + esc(u.label) + '</div><div class="rent-sub">' + esc(u.area) + ' · ' + esc(u.kind) + ' · ' + u.sqft + ' sq ft</div></div>' + (r ? '<span class="pill ok">Rented</span>' : '<span class="pill mute">Vacant</span>') + '</div>' +
        '<div style="margin-top:1rem"><div class="split"><span>Rent</span><b class="num">' + usd(s.rent) + '</b></div>' +
        (r ? '<div class="split"><span>Renter’s $200 perk</span><b>Paid by Sidesuites</b></div>' : '') +
        '<div class="split"><span>SideNet fee (' + Math.round(s.rate * 100) + '%)</span><b class="num">−' + usd(s.fee) + '</b></div>' +
        '<div class="split total"><span>You get each month</span><b class="num">' + usd(s.net) + '</b></div></div>' +
        (r ? '<p class="rent-sub" style="margin:.75rem 0 0">Renter: ' + esc(r.name) + ' · Member #' + String(r.memberNo).padStart(4, '0') + (SN.paidThisMonth(u.id) ? ' · December paid' : '') + '</p>' : '<div class="actions" style="margin-top:1rem"><a class="btn btn-primary btn-sm" href="#/renters">See renters waiting</a></div>') +
        '</div>';
    }).join('');
  }
  function oRenters(me) {
    var list = SN.waiting(me.zip);
    return head('Renters', 'SideNet members looking for a home near ' + esc(me.zip) + '.') +
      '<section class="big"><div class="k">Waiting in ' + esc(me.zip) + '</div><div class="v num">' + list.length + '</div><div class="d">They see your Sidesuite first when you list it.</div></section>' +
      '<ul class="rows">' + list.map(function (w, i) { return '<li><div class="row"><span class="ic">' + ic('person') + '</span><span class="main"><span class="t">Renter ' + (i + 1) + ' · ' + esc(w.household) + '</span><span class="s">Budget ' + esc(w.budget) + ' · ' + esc(w.when) + '</span></span></div></li>'; }).join('') + '</ul>' +
      '<p class="rent-sub" style="font-size:.875rem;margin-top:1rem">Names and contact details stay private until a renter requests your home.</p>';
  }
  function oRepairs() { return head('Repairs', 'Requests from your renters.') + repairRows(SN.repairs(), true); }

  // ------------------------------------------------------------ router
  var ROUTES = {
    renter: { '#/': rHome, '#/homes': rHomes, '#/payments': rPayments, '#/repairs': rRepairs, '#/account': account },
    owner: { '#/': oHome, '#/units': oUnits, '#/renters': oRenters, '#/repairs': oRepairs, '#/account': account }
  };
  var TITLES = { '#/': 'Home', '#/homes': 'Homes', '#/payments': 'Payments', '#/repairs': 'Repairs', '#/account': 'Account', '#/units': 'Units', '#/renters': 'Renters' };
  var prevRoute = null;
  function render() {
    var me = SN.me();
    if (!me) { document.title = 'Sign in | SideNet'; return signin(); }
    var route = location.hash || '#/';
    var view = ROUTES[me.role][route]; if (!view) { route = '#/'; view = ROUTES[me.role][route]; }
    shell(me, route, view(me));
    document.title = (me.role === 'owner' && route === '#/' ? 'Earnings' : TITLES[route]) + ' | SideNet';
    if (prevRoute && prevRoute !== route) { window.scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
    prevRoute = route;
  }
  window.addEventListener('hashchange', render);

  // ------------------------------------------------------------ events
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],[data-signin],[data-home],[data-filter],[data-repair]'); if (!t) return;
    if (t.hasAttribute('data-signin')) { t.disabled = true; return SN.signIn(t.getAttribute('data-signin')).then(function () { location.hash = '#/'; render(); }); }
    if (t.hasAttribute('data-home')) return homeSheet(t.getAttribute('data-home'));
    if (t.hasAttribute('data-filter')) { filter = t.getAttribute('data-filter'); render(); var f = document.querySelector('[data-filter="' + filter + '"]'); if (f) f.focus(); return; }
    if (t.hasAttribute('data-repair')) return repairSheet(t.getAttribute('data-repair'));
    switch (t.getAttribute('data-act')) {
      case 'pay': return paySheet();
      case 'close': return closeSheet();
      case 'new-repair': return newRepairSheet();
      case 'signout': SN.signOut(); location.hash = ''; return render();
      case 'reset': SN.reset(); closeSheet(); location.hash = ''; render(); return toast('Preview reset.');
      case 'soon': return toast('Coming in the next build.');
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-act="autopay"]')) { SN.setAutopay(e.target.checked); render(); toast(e.target.checked ? 'Autopay is on.' : 'Autopay is off.'); var a = $('#autopay'); if (a) a.focus(); }
  });

  render();
})();
