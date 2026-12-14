/* Sidenet app screens. A small hash router (#/, #/homes, ...) and one render function per screen.
   All data comes from window.SN (store.js). */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(iso) { var d = iso.split('-'); return MONTHS[+d[1] - 1] + ' ' + (+d[2]); }
  function month(period) { return LONG[+period.slice(5, 7) - 1]; }
  function monthYear(period) { return MONTHS[+period.slice(5, 7) - 1] + ' ' + period.slice(0, 4); }
  function feeRow(s) { // the Sidenet fee line, or the free year from an owner invite; none while the fee is not set
    return s.free ? '<div class="split"><span>Sidenet fee · free through ' + monthYear(s.freeTo) + '</span><b class="num plus">$0</b></div>'
      : !s.rate ? ''
      : '<div class="split"><span>Sidenet fee (' + Math.round(s.rate * 100) + '%)</span><b class="num">−' + usd(s.fee) + '</b></div>';
  }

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
    star: '<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.3 2.9 8 7 9.5 4.1-1.5 7-5.2 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    chat: '<path d="M4 5.5h16v10.5H9.5L5 20v-4H4z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    pin: '<circle cx="12" cy="10" r="3"/><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>'
  };
  var ic = function (n, cls) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + I[n] + '</svg>'; };
  var starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true">' + '<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>' + '</svg>';
  function stars(id) { // "★ 4.9 · 12" (Uber / Airbnb style)
    var r = SN.rating(id);
    if (!r.count) return '<span class="stars new">New on Sidenet</span>';
    return '<span class="stars" aria-label="Rated ' + r.avg.toFixed(1) + ' out of 5 from ' + r.count + ' review' + (r.count > 1 ? 's' : '') + '">' + starSvg + r.avg.toFixed(1) + '<small>· ' + r.count + '</small></span>';
  }
  function starRow(n) { var h = ''; for (var i = 1; i <= 5; i++) h += '<svg viewBox="0 0 24 24" class="' + (i <= n ? 'on' : '') + '" aria-hidden="true">' + I.star + '</svg>'; return '<span class="srow" aria-label="' + n + ' out of 5 stars">' + h + '</span>'; }
  function first(name) { return String(name).split(' ')[0]; }
  function inDays(n) { var d = new Date(Date.now() + n * 864e5); return MONTHS[d.getMonth()] + ' ' + d.getDate(); }
  // "Limit for a one bedroom in 33155: $2,043/mo with utilities, so rent up to $1,933 + $110 FPL electric"
  function capText(c) {
    return 'Limit for a ' + (c.bedrooms ? 'one bedroom' : 'studio') + ' in ' + c.zip + ': ' + usd(c.gross) + '/mo with utilities' + (c.utilities ? ', so rent up to ' + usd(c.cap) + ' + ' + usd(c.utilities) + ' ' + esc(c.utilitiesWhat || 'utilities') : ', utilities included in rent');
  }
  // which of the two limits set the cap: the lower of 80% AMI and HUD's typical rent for the ZIP code
  function capWhy(c) {
    return c.limit === 'zip'
      ? 'Set by HUD\u2019s typical rent for a ' + (c.bedrooms ? 'one bedroom' : 'studio') + ' in ' + c.zip + ' (FY' + c.zipFy + '), which is under 30% of income at ' + c.pct + '% of area median (' + usd(c.byIncome) + ').'
      : 'Set by 30% of income at ' + c.pct + '% of area median in ' + c.county + ' (HUD FY' + c.fy + ')' + (c.floored ? '. HUD\u2019s typical rent for ' + c.zip + ' (' + usd(c.byZip) + ') is too low to cover a new Sidesuites home, so the income limit applies there.' : c.byZip ? ', which is under HUD\u2019s typical rent for ' + c.zip + ' (' + usd(c.byZip) + ').' : '.');
  }
  function utilText(u) { return u.utilities && !u.utilities.included ? '+ about ' + usd(u.utilities.estimate) + ' utilities' : 'Utilities included'; }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function dueLabel(iso) { return LONG[+iso.slice(5, 7) - 1] + ' ' + (+iso.slice(8, 10)); }
  var chev = '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true">' + I.chev + '</svg>';
  var LOGO = '<svg viewBox="-1 -1 42 42" aria-hidden="true"><g fill="none" stroke-width="2.6" stroke-linecap="round"><path d="M14.3 13.6L8.58 7.66M24.36 13.29L29.05 7.78M12.54 21.79L7.1 23.96M24.97 24.13L33.31 31.95" stroke="#3b8eff"/><g stroke="#f5f5f7"><circle cx="19.5" cy="19" r="7.5"/><circle cx="6.5" cy="5.5" r="3"/><circle cx="31" cy="5.5" r="3"/><circle cx="4.5" cy="25" r="2.8"/><circle cx="35.5" cy="34" r="3"/></g></g></svg>';

  var TABS = {
    // a 4th value of 'side' = sidebar only; the phone tab bar keeps five (Apple's limit)
    renter: [['#/', 'Home', 'home'], ['#/homes', 'Homes', 'search'], ['#/messages', 'Messages', 'chat'], ['#/payments', 'Payments', 'card', 'side'], ['#/rewards', 'Rewards', 'gift', 'side'], ['#/repairs', 'Repairs', 'wrench'], ['#/account', 'Account', 'person']],
    owner: [['#/', 'Earnings', 'chart'], ['#/units', 'Units', 'units'], ['#/messages', 'Messages', 'chat'], ['#/renters', 'Renters', 'people', 'side'], ['#/returns', 'Returns', 'calc', 'side'], ['#/invite', 'Invite owners', 'gift', 'side'], ['#/repairs', 'Repairs', 'wrench'], ['#/account', 'Account', 'person']]
  };

  // ------------------------------------------------------------ shell
  var root = document.getElementById('app');
  function shell(me, route, body) {
    var tabs = TABS[me.role], unread = SN.unread(), base = route.indexOf('#/messages') === 0 ? '#/messages' : route;
    var link = function (t) {
      var badge = t[0] === '#/messages' && unread ? '<b class="badge" aria-label="' + unread + ' unread">' + unread + '</b>' : '';
      return '<li><a href="' + t[0] + '"' + (t[0] === base ? ' aria-current="page"' : '') + '>' + ic(t[2]) + '<span>' + t[1] + '</span>' + badge + '</a></li>';
    };
    var mobile = tabs.filter(function (t) { return t[3] !== 'side'; });
    var initials = me.name.split(' ').map(function (w) { return w[0]; }).join('');
    root.innerHTML =
      '<div class="preview" role="note"><span><b>Preview</b> · sample homes and people, no real payments.</span><button type="button" data-act="reset">Start over</button></div>' +
      '<div class="shell">' +
        '<nav class="side" aria-label="Main"><div class="brand">' + LOGO + 'Sidenet</div><ul class="nav">' + tabs.map(link).join('') + '</ul>' +
          '<div class="side-foot"><span class="avatar" aria-hidden="true">' + esc(initials) + '</span><div>' + esc(me.name) + '<small>Member #' + String(me.memberNo).padStart(4, '0') + ' · ' + (me.role === 'owner' ? 'Owner' : 'Renter') + '</small></div></div></nav>' +
        '<main id="main" tabindex="-1">' + body + '</main>' +
      '</div>' +
      '<ul class="tabs" style="--n:' + mobile.length + '" aria-label="Main">' + mobile.map(link).join('') + '</ul>';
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
        '<div class="brand" style="padding:0">' + LOGO + 'Sidenet</div>' +
        '<h1>Sign in to Sidenet.</h1><p>This preview signs you in as a sample member. Pick a side to look around.</p>' +
        '<div class="roles">' +
          '<button class="role" type="button" data-signin="renter">' + ic('home') + '<span><b>I rent a Sidesuites\u00a0home</b><small>Pay rent, track your $200 perk, ask for repairs.</small></span></button>' +
          '<button class="role" type="button" data-signin="owner">' + ic('chart') + '<span><b>I own a Sidesuites\u00a0ADU</b><small>See payouts, your units and renters waiting nearby.</small></span></button>' +
        '</div>' +
        '<p style="font-size:.9375rem">New to Sidenet? <a href="/sidenet/renter/" style="color:var(--accent)">Join as a renter</a> or <a href="/sidenet/owner/" style="color:var(--accent)">join as an owner</a>.</p>' +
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
        '<div class="k">Rent due ' + dueLabel(b.due) + '</div>' +
        '<div class="v num">' + usd(b.total) + '</div>' +
        '<div class="d">' + (b.perk || b.invite ? '<b>' + usd(b.perk + b.invite) + ' off</b> with your ' + (b.perk && b.invite ? 'perk and invite reward' : b.perk ? 'Sidenet perk' : 'invite reward') + ' · rent is ' + usd(b.rent) : 'Rent ' + usd(b.rent)) + '</div>' +
      '</section>' +
      '<div class="actions" style="margin-bottom:1rem"><button class="btn btn-primary" type="button" data-act="pay" style="flex:1;max-width:320px">Pay ' + usd(b.total) + '</button></div>' +
      '<ul class="rows"><li><label class="row" for="autopay"><span class="ic blue">' + ic('bolt') + '</span><span class="main"><span class="t">Autopay</span><span class="s">' + (me.autopay ? 'On · paid from Chase •• 6789 on the ' + ord(SN.dueDay(b.unit)) : 'Pay on the ' + ord(SN.dueDay(b.unit)) + ' without thinking about it') + '</span></span><span class="switch"><input id="autopay" type="checkbox" data-act="autopay"' + (me.autopay ? ' checked' : '') + '><span></span></span></label></li>' + streakRow(me) + '</ul>' +

      '<h2 class="sec">Your Sidenet perk</h2>' +
      '<div class="card"><div class="rent-top"><div><div class="t" style="font-weight:600">' + (b.perkLeft ? 'Month ' + (me.perkUsed + 1) + ' of 12' : 'All 12 months used') + '</div><div class="rent-sub">' + usd(saved) + ' saved so far · ' + usd(b.perkLeft * SN.PERK) + ' to go</div></div><span class="pill info">' + usd(SN.PERK) + ' a month</span></div>' +
        '<div class="ticks" aria-hidden="true">' + ticks + '</div><div class="rent-sub" style="margin:0">Sidesuites pays the $200, so your owner still gets full rent. If you move to another Sidesuites home, you keep the months left.</div></div>' +
      rewardsCard(me) +

      '<h2 class="sec">Your home</h2>' +
      '<ul class="rows"><li><button class="row" type="button" data-reviews="' + owner.id + '">' + '<span class="ic">' + ic('home') + '</span><span class="main"><span class="t">' + esc(u.model) + ' · ' + esc(u.label) + '</span><span class="s">' + esc(u.area) + ' · Owner ' + esc(owner.name) + '</span></span><span class="end">' + stars(owner.id) + '</span>' + chev + '</button></li>' +
        msgRow(owner) + rateRow(owner, 'How is ' + esc(first(owner.name)) + ' as an owner?') + '</ul>' +

      '<h2 class="sec">Recent <a href="#/payments">See all</a></h2>' +
      payRows(hist) + ownCard(u);
  }
  function streakRow(me) {
    var st = SN.streak(me.id), b = SN.bill(), next = st.months + 1;
    var dots = ''; for (var i = 0; i < 6; i++) dots += '<i class="' + (i < Math.min(st.months, 6) ? 'on' : '') + '"></i>';
    return '<li><div class="row"><span class="ic ok">' + ic('bolt') + '</span><span class="main"><span class="t">' + (st.months ? st.months + ' month' + (st.months > 1 ? 's' : '') + ' on time' : 'Start your on-time streak') + '</span><span class="s">Pay by ' + dueLabel(b.due).slice(0, 3) + ' ' + (+b.due.slice(8, 10)) + ' to make it ' + next + '</span></span><span class="streak" aria-hidden="true">' + dots + '</span></div></li>';
  }
  function msgRow(other) {
    var t = SN.threadWith(other.id); if (!t) return '';
    var th = SN.threads().filter(function (x) { return x.id === t; })[0];
    return '<li><a class="row" href="#/messages/' + t + '"><span class="ic blue">' + ic('chat') + '</span><span class="main"><span class="t">Message ' + esc(first(other.name)) + '</span><span class="s">' + esc(th.last.text) + '</span></span>' + (th.unread ? '<span class="end"><b class="badge" aria-label="' + th.unread + ' unread">' + th.unread + '</b></span>' : '') + chev + '</a></li>';
  }
  function ownCard(u) {
    var s = SN.split(u);
    return '<a class="card own" href="/" target="_blank" rel="noopener"><div><div class="k">Own one next</div><div class="t">A Sidesuites home like yours earns its owner about <b class="num">' + usd(s.net) + '</b> a month.</div><div class="s">Have a backyard, or family with one? See how Sidesuites are built.</div></div>' + chev + '</a>';
  }
  function rewardsCard(me) {
    var pts = SN.points(), inv = SN.invites(), earned = inv.filter(function (i) { return i.credit; }).length;
    return '<h2 class="sec">Rewards <a href="#/rewards">See all</a></h2>' +
      '<div class="grid2 keep"><a class="card tile" href="#/rewards"><span class="ic-lg">' + ic('star') + '</span><div class="k">Sidenet points</div><div class="v num">' + pts.total.toLocaleString('en-US') + '</div><div class="s">1 point per $1 of rent paid on time</div></a>' +
      '<a class="card tile" href="#/rewards" data-scroll="invite"><span class="ic-lg blue">' + ic('gift') + '</span><div class="k">Invite friends</div><div class="v num">' + usd(SN.INVITE_REWARD) + '</div><div class="s">off your rent for each friend who signs a lease' + (earned ? ' · ' + earned + ' earned' : '') + '</div></a></div>';
  }
  function rRewards(me) {
    var pts = SN.points(), inv = SN.invites(), b = SN.bill(), code = String(me.memberNo).padStart(4, '0'), link = location.origin + '/sidenet/?ref=' + code;
    var status = { joined: ['Joined Sidenet', 'mute'], leased: ['Signed a lease', 'ok'] };
    return head('Rewards', 'For paying on time and bringing friends.') +
      '<section class="big"><div class="k">Sidenet points</div><div class="v num">' + pts.total.toLocaleString('en-US') + '</div><div class="d">1 point for every $1 of rent paid by the due date. Pay by ' + dueLabel(b.due) + ' to earn <b>' + b.rent.toLocaleString('en-US') + '</b> more.</div></section>' +
      '<p class="note" style="margin-top:0">Ways to use points are coming soon.</p>' +
      '<h2 class="sec" id="invite">Invite friends, get ' + usd(SN.INVITE_REWARD) + ' off rent</h2>' +
      '<div class="card"><p class="rent-sub" style="margin:0 0 1rem">When someone you invite signs a lease on Sidenet, you get ' + usd(SN.INVITE_REWARD) + ' off your next rent. They get the $200 a month Sidenet perk. Sidesuites pays both, so owners still get full rent.</p>' +
        '<div class="invite"><span class="code">' + esc(link.replace(/^https?:\/\//, '')) + '</span><button class="btn btn-primary btn-sm" type="button" data-act="share" data-link="' + esc(link) + '">Share link</button></div></div>' +
      (inv.length ? '<ul class="rows" style="margin-top:.75rem">' + inv.map(function (i) {
        var st = status[i.status] || status.joined;
        return '<li><div class="row"><span class="avatar" aria-hidden="true">' + esc(i.name.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><span class="main"><span class="t">' + esc(i.name) + '</span><span class="s">' + st[0] + ' · ' + day(i.at) + '</span></span><span class="end">' + (i.credit ? '<span class="t num plus">' + usd(i.credit) + '</span><span class="pill ' + (i.used ? 'mute' : 'ok') + '">' + (i.used ? 'Used' : 'On next rent') + '</span>' : '<span class="pill mute">No lease yet</span>') + '</span></div></li>';
      }).join('') + '</ul>' : '') +
      '<h2 class="sec">Build credit with rent</h2>' +
      '<ul class="rows"><li><label class="row" for="credit"><span class="ic blue">' + ic('chart') + '</span><span class="main"><span class="t">Report on-time rent</span><span class="s">' + (me.creditReporting ? 'On · ' + SN.streak(me.id).onTime + ' on-time payments to report' : 'Free. On-time rent can raise your score.') + '</span></span><span class="switch"><input id="credit" type="checkbox" data-act="credit"' + (me.creditReporting ? ' checked' : '') + '><span></span></span></label></li></ul>' +
      '<p class="rent-sub" style="font-size:.875rem;margin-top:.75rem">Sidenet sends your on-time payments to the credit bureaus through a reporting partner. Turn it off any time. Preview: nothing is reported yet.</p>' +
      '<h2 class="sec">Points history</h2>' +
      (pts.list.length ? '<ul class="rows">' + pts.list.map(function (p) { return '<li><div class="row"><span class="ic ok">' + ic('star') + '</span><span class="main"><span class="t">' + month(p.period) + ' rent, on time</span><span class="s">Paid ' + day(p.paidAt) + ' · due ' + day(p.due) + '</span></span><span class="end"><span class="t num plus">+' + p.points.toLocaleString('en-US') + '</span></span></div></li>'; }).join('') + '</ul>' : '<div class="card empty">Pay on time to earn your first points.</div>');
  }
  function rateRow(other, ask) {
    if (!SN.canReview(other.id)) return '';
    var mine = SN.myReviewOf(other.id);
    return '<li><button class="row" type="button" data-rate="' + other.id + '"><span class="ic blue">' + ic('star') + '</span><span class="main"><span class="t">' + (mine ? 'Your review of ' + esc(first(other.name)) : 'Rate ' + esc(other.name)) + '</span><span class="s">' + (mine ? esc(mine.text || 'No comment') : ask) + '</span></span>' + (mine ? '<span class="end">' + starRow(mine.stars) + '</span>' : '') + chev + '</button></li>';
  }
  function payRows(list) {
    if (!list.length) return '<div class="card empty">No payments yet.</div>';
    return '<ul class="rows">' + list.map(function (p) {
      return '<li><div class="row"><span class="ic ok">' + ic('card') + '</span><span class="main"><span class="t">' + month(p.period) + ' rent</span><span class="s">' + day(p.paidAt) + ' · ' + esc(p.method) + (p.perk ? ' · perk −' + usd(p.perk) : '') + (p.invite ? ' · invite −' + usd(p.invite) : '') + '</span></span><span class="end"><span class="t num">' + usd(p.rent - p.perk - (p.invite || 0)) + '</span><span class="pill ok">Paid</span></span></div></li>';
    }).join('') + '</ul>';
  }
  function paySheet() {
    var me = SN.me(), b = SN.bill();
    var icons = { apple: 'phone', bank: 'bank', card: 'card' };
    var el = sheet(
      '<h2 id="sheet-title">Pay ' + month(b.period) + ' rent</h2><p class="sub">' + esc(b.unit.model) + ' · ' + esc(b.unit.area) + '</p>' +
      '<div class="split"><span>Rent</span><b class="num">' + usd(b.rent) + '</b></div>' +
      (b.perk ? '<div class="split"><span>Sidenet perk · month ' + b.perkMonth + ' of 12</span><b class="num plus">−' + usd(b.perk) + '</b></div>' : '') +
      (b.invite ? '<div class="split"><span>Invite reward' + (b.inviteCount > 1 ? ' × ' + b.inviteCount : '') + '</span><b class="num plus">−' + usd(b.invite) + '</b></div>' : '') +
      '<div class="split total"><span>You pay</span><b class="num">' + usd(b.total) + '</b></div>' +
      (b.capped ? '<p class="note">HUD lowered the limit for this home, so your rent is capped at ' + usd(b.rent) + '.</p>' : '') +
      '<fieldset class="methods"><legend class="sr">Pay with</legend>' + me.methods.map(function (m, i) {
        return '<label class="method"><input type="radio" name="method" value="' + m.id + '"' + (i === 0 ? ' checked' : '') + '><span class="mi">' + ic(icons[m.kind]) + '</span><span class="mt">' + esc(m.label) + '<small>' + esc(m.sub) + '</small></span><span class="dot" aria-hidden="true"></span></label>';
      }).join('') + '</fieldset>' +
      '<button class="btn btn-primary btn-wide" type="button" data-act="confirm-pay" autofocus>Pay ' + usd(b.total) + '</button>' +
      '<p class="rent-sub" style="text-align:center;font-size:.8125rem;margin-top:.85rem">Bank payments have no fee. Preview: no money moves.</p>');
    el.querySelector('[data-act="confirm-pay"]').addEventListener('click', function (e) {
      var btn = e.currentTarget, m = el.querySelector('input[name=method]:checked').value;
      btn.disabled = true; btn.textContent = 'Paying…';
      SN.pay(m).then(function (p) {
        el.innerHTML = '<div class="done"><div class="check">' + '<svg viewBox="0 0 38 38" aria-hidden="true">' + I.check + '</svg></div><h2 id="sheet-title" tabindex="-1">Paid ' + usd(p.rent - p.perk - (p.invite || 0)) + '</h2>' + (p.points ? '<p class="earned">+' + p.points.toLocaleString('en-US') + ' points for paying on time</p>' : '') + '<p class="sub">' + month(p.period) + ' rent · ' + esc(p.method) + '. A receipt is on its way to ' + esc(me.email) + '.</p><button class="btn btn-quiet btn-wide" type="button" data-act="close">Done</button></div>';
        el.querySelector('h2').focus();
        render();
      });
    });
  }

  var filter = 'all';
  function rHomes() {
    var list = SN.homes().filter(function (u) {
      return filter === 'all' || (filter === 'studio' && u.kind === 'Studio') || (filter === 'one' && u.kind === 'One bedroom') || (filter === 'under' && SN.rentFor(u) - SN.PERK < 1500) || (filter === 'now' && u.available === 'Now');
    });
    var chips = [['all', 'All'], ['studio', 'Studio'], ['one', 'One bedroom'], ['under', 'Under $1,500 with perk'], ['now', 'Available now']];
    return head('Homes', 'Sidesuites for rent in Miami-Dade and Broward, priced for real paychecks.') +
      '<div class="chips" role="group" aria-label="Filter homes">' + chips.map(function (c) { return '<button class="chip" type="button" data-filter="' + c[0] + '" aria-pressed="' + (filter === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      (list.length ? '<div class="homes">' + list.map(function (u) {
        var rent = SN.rentFor(u);
        return '<button class="home" type="button" data-home="' + u.id + '"><div class="ph"><img src="' + u.photo + '" alt="" loading="lazy" width="720" height="540"><span class="pill">' + esc(u.available === 'Now' ? 'Available now' : 'From ' + u.available) + '</span>' + renderTag(u) + '</div>' +
          '<div class="meta"><div><div class="t">' + esc(u.model) + ' · ' + esc(u.area) + '</div><div class="s">' + esc(u.kind) + ' · ' + u.sqft + ' sq ft</div>' + stars(u.ownerId) + '</div><div class="price"><b class="num">' + usd(rent - SN.PERK) + '/mo</b><s class="num">' + usd(rent) + '</s><small>' + utilText(u) + '</small></div></div></button>';
      }).join('') + '</div>' : '<div class="card empty">No homes match. Try another filter.</div>') +
      '<p class="rent-sub" style="margin-top:1.5rem;font-size:.875rem">Prices show your first year with the $200 Sidenet perk. Owners set rent, and every rent on Sidenet, plus utilities, stays at or under the lower of 30% of income at 80% of area median and HUD\u2019s typical rent for its ZIP code. Stars are owner ratings from past renters.</p>';
  }
  // the exterior pictures of the sample homes are the colorway renders (Sidesuites renders), and labelled so
  function isRender(u) { return /\/img\/(colorways|interiors)\//.test(u.photo || ''); }
  function renderTag(u) { return isRender(u) ? '<span class="render-chip">Sidesuites render</span>' : ''; }
  function homeSheet(id) {
    var u = SN.unit(id), done = SN.requested(id), rent = SN.rentFor(u), c = SN.cap(u), owner = SN.member(u.ownerId), revs = SN.reviewsOf(owner.id).slice(0, 2);
    // the home's photos: its card's picture first, then its others (store.js: more), swiped on a phone,
    // stepped with the arrows or the arrow keys elsewhere
    var pics = [{ src: u.photo, alt: u.model + ' in ' + u.area + (isRender(u) ? ', a Sidesuites render' : '') }].concat(u.more || []);
    var many = pics.length > 1;
    var el = sheet(
      '<div class="sheet-ph">' +
        '<div class="sheet-ph-row"' + (many ? ' tabindex="0" role="group" aria-label="' + pics.length + ' photos of this home"' : '') + '>' +
        pics.map(function (p, i) { return '<img src="' + p.src + '" alt="' + esc(p.alt) + '"' + (i ? ' loading="lazy"' : '') + ' width="960" height="536">'; }).join('') + '</div>' +
        renderTag(u) +
        (many ? '<span class="sheet-ph-n" aria-hidden="true">1 / ' + pics.length + '</span>' +
          '<button class="sheet-ph-b" type="button" data-dir="-1" aria-label="Previous photo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg></button>' +
          '<button class="sheet-ph-b" type="button" data-dir="1" aria-label="Next photo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg></button>' : '') +
      '</div>' +
      '<h2 id="sheet-title">' + esc(u.model) + ' · ' + esc(u.area) + '</h2><p class="sub">' + esc(u.kind) + ' · ' + u.sqft + ' sq ft · ' + (u.available === 'Now' ? 'Available now' : 'Available ' + esc(u.available)) + '</p>' +
      '<div class="split"><span>Rent</span><b class="num">' + usd(rent) + '/mo</b></div>' +
      '<div class="split"><span>Sidenet perk, first 12 months</span><b class="num plus">−' + usd(SN.PERK) + '</b></div>' +
      '<div class="split total"><span>You pay</span><b class="num">' + usd(rent - SN.PERK) + '/mo</b></div>' +
      (u.utilities && !u.utilities.included ? '<div class="split"><span>Plus ' + esc(u.utilities.what || 'utilities') + ', about</span><b class="num">' + usd(u.utilities.estimate) + '/mo</b></div>' : '<div class="split"><span>Utilities</span><b>Included</b></div>') +
      (c ? '<div class="afford">' + ic('shield') + '<span><b>Within the affordability limit</b>' + capText(c) + '. ' + capWhy(c) + '</span></div>' : '') +
      '<button class="owner" type="button" data-reviews="' + owner.id + '"><span class="avatar" aria-hidden="true">' + esc(owner.name.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><span class="main"><b>Owner ' + esc(owner.name) + '</b>' + stars(owner.id) + '</span>' + chev + '</button>' +
      revs.map(reviewHtml).join('') +
      '<p class="rent-sub" style="margin:1.25rem 0">Furnished. Its own door, kitchen and bath. Pay at the panel by the door, by bank or with Apple Pay.</p>' +
      '<button class="btn btn-primary btn-wide" type="button" data-act="request" data-id="' + id + '"' + (done ? ' disabled' : '') + '>' + (done ? 'Request sent' : 'Request to rent') + '</button>');
    if (many) {
      var row = el.querySelector('.sheet-ph-row'), count = el.querySelector('.sheet-ph-n'), bs = el.querySelectorAll('.sheet-ph-b');
      // quick presses step from where the last one is headed (aim), not from a smooth scroll still on its way; a swipe
      // clears the aim once it settles. A button that reaches the end hands focus to the row, so the keys keep working.
      var aim = null, settle = 0;
      var at = function () { return aim != null ? aim : Math.round(row.scrollLeft / (row.clientWidth || 1)); };
      var go = function (d) {
        var i = Math.max(0, Math.min(pics.length - 1, at() + d)), cw = row.clientWidth || 1;
        // a press at either end with no step under way: nothing will scroll, so there is no aim to clear later
        if (aim == null && i === Math.round(row.scrollLeft / cw)) { sync(); return; }
        aim = i; sync();
        clearTimeout(settle); settle = setTimeout(function () { aim = null; sync(); }, 900);
        row.scrollTo({ left: i * cw, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      };
      var sync = function () {
        var i = at(), end = [i === 0, i === pics.length - 1];
        count.textContent = (i + 1) + ' / ' + pics.length;
        Array.prototype.forEach.call(bs, function (b, k) { if (end[k] && document.activeElement === b) row.focus({ preventScroll: true }); b.disabled = end[k]; });
      };
      Array.prototype.forEach.call(bs, function (b) { b.addEventListener('click', function () { go(+b.dataset.dir); }); });
      row.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); } });
      // the visitor's own swipe, drag or wheel takes over from any press still on its way
      ['pointerdown', 'touchstart', 'wheel'].forEach(function (ev) { row.addEventListener(ev, function () { aim = null; }, { passive: true }); });
      row.addEventListener('scroll', function () {
        clearTimeout(settle);
        settle = setTimeout(function () { aim = null; sync(); }, 140);
        if (aim == null) sync();
      }, { passive: true });
      sync();
    }
    el.querySelector('[data-act="request"]').addEventListener('click', function (e) {
      var b = e.currentTarget; b.disabled = true; b.textContent = 'Sending…';
      SN.requestHome(id).then(function (tid) { b.textContent = 'Request sent'; closeSheet(); location.hash = '#/messages/' + tid; toast('Request sent. Keep talking here.'); });
    });
  }
  // ------------------------------------------------------------ ratings
  function reviewHtml(v) {
    return '<div class="review"><div class="who"><b>' + esc(v.fromName) + '</b><span>' + starRow(v.stars) + '</span></div>' + (v.text ? '<p>' + esc(v.text) + '</p>' : '') + '<small>' + day(v.at) + '</small></div>';
  }
  function reviewsSheet(id) {
    var m = SN.member(id), me = SN.me(), r = SN.rating(id), list = SN.reviewsOf(id), hidden = id === me.id ? SN.hiddenFor(id) : [];
    var role = m.role === 'owner' ? 'Owner' : 'Renter';
    sheet('<h2 id="sheet-title">' + esc(id === me.id ? 'Your reviews' : m.name) + '</h2><p class="sub">' + role + ' · Member #' + String(m.memberNo).padStart(4, '0') + (m.since ? ' · On Sidenet since ' + m.since : '') + '</p>' +
      (r.count ? '<div class="big" style="margin:0 0 .5rem"><div class="v num" style="display:flex;align-items:center;gap:.5rem">' + r.avg.toFixed(1) + '<span class="srow lg">' + starRow(Math.round(r.avg)) + '</span></div><div class="d">' + r.count + ' review' + (r.count > 1 ? 's' : '') + ' from ' + (m.role === 'owner' ? 'renters' : 'owners') + '</div></div>' : '<p class="note">No reviews yet.</p>') +
      (hidden.length ? '<p class="note">' + hidden.length + ' new review' + (hidden.length > 1 ? 's' : '') + ' waiting. ' + (hidden.length > 1 ? 'They show' : 'It shows') + ' once you review back, or after ' + SN.BLIND_DAYS + ' days.</p>' : '') +
      list.map(reviewHtml).join(''));
  }
  function rateSheet(id) {
    var m = SN.member(id), me = SN.me(), mine = SN.myReviewOf(id), val = mine ? mine.stars : 0;
    var words = ['', 'Poor', 'Not great', 'Okay', 'Good', 'Great'];
    var opts = ''; for (var i = 1; i <= 5; i++) opts += '<label data-star="' + i + '"><input type="radio" name="stars" value="' + i + '"' + (i === val ? ' checked' : '') + '><span class="sr">' + i + ' star' + (i > 1 ? 's' : '') + ', ' + words[i] + '</span><svg viewBox="0 0 24 24" aria-hidden="true">' + I.star + '</svg></label>';
    var el = sheet('<h2 id="sheet-title">' + (mine ? 'Edit your review' : 'Rate ' + esc(m.name)) + '</h2><p class="sub">' + (m.role === 'owner' ? 'Your owner' : 'Your renter') + '. ' + (m.role === 'owner' ? 'Upkeep, repairs, how they communicate.' : 'Paying on time, care of the home, communication.') + '</p>' +
      '<fieldset class="rate"><legend class="sr">Stars</legend>' + opts + '</fieldset><p class="rate-word" aria-live="polite">' + (words[val] || 'Tap a star') + '</p>' +
      '<div class="field"><label for="rv-text">Comment <span style="color:var(--text-2);font-weight:400">(optional)</span></label><textarea id="rv-text" maxlength="500" placeholder="' + (m.role === 'owner' ? 'Fixed the AC the same day.' : 'Always paid on time and kept the place spotless.') + '">' + esc(mine ? mine.text : '') + '</textarea><span class="err" id="rv-err" aria-live="polite"></span></div>' +
      '<p class="note" style="margin-top:0">Keep it about the home and how things went. Leave out race, religion, national origin, sex, disability, family status and other protected traits. Reviews show once ' + esc(first(m.name)) + ' reviews you back, or after ' + SN.BLIND_DAYS + ' days.</p>' +
      '<button class="btn btn-primary btn-wide" type="button" data-act="post-review">' + (mine ? 'Update review' : 'Post review') + '</button>');
    var paint = function () { el.querySelectorAll('[data-star]').forEach(function (l) { l.classList.toggle('on', +l.getAttribute('data-star') <= val); }); el.querySelector('.rate-word').textContent = words[val] || 'Tap a star'; };
    el.querySelectorAll('input[name=stars]').forEach(function (r) { r.addEventListener('change', function () { val = +r.value; paint(); $('#rv-err').textContent = ''; }); });
    paint();
    el.querySelector('[data-act="post-review"]').addEventListener('click', function (e) {
      if (!val) { $('#rv-err').textContent = 'Choose 1 to 5 stars.'; el.querySelector('input[name=stars]').focus(); return; }
      var b = e.currentTarget; b.disabled = true;
      SN.review(id, val, $('#rv-text').value).then(function (res) {
        el.innerHTML = '<div class="done"><div class="check"><svg viewBox="0 0 38 38" aria-hidden="true">' + I.check + '</svg></div><h2 id="sheet-title" tabindex="-1">Thanks for your review</h2><p class="sub">' + (res.shown ? 'It\u2019s live on ' + esc(first(m.name)) + '\u2019s profile.' : 'It shows once ' + esc(first(m.name)) + ' reviews you back, or on ' + inDays(SN.BLIND_DAYS) + '.') + '</p><button class="btn btn-quiet btn-wide" type="button" data-act="close">Done</button></div>';
        el.querySelector('h2').focus(); render();
      }, function (err) { b.disabled = false; $('#rv-err').textContent = err.message; });
    });
  }

  // ------------------------------------------------------------ messages
  function when(iso) {
    var d = new Date(iso.length > 10 ? iso + (iso.endsWith('Z') ? '' : 'Z') : iso + 'T12:00:00Z'), now = new Date();
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return MONTHS[d.getMonth()] + ' ' + d.getDate();
  }
  function initials(n) { return esc(n.split(' ').map(function (w) { return w[0]; }).join('')); }
  function messages(me) {
    var list = SN.threads();
    return head('Messages', me.role === 'owner' ? 'Your renters and people asking about your homes.' : 'Talk to your owner, or owners of homes you asked about.') +
      (list.length ? '<ul class="rows">' + list.map(function (t) {
        return '<li><a class="row thread-row' + (t.unread ? ' unread' : '') + '" href="#/messages/' + t.id + '"><span class="avatar" aria-hidden="true">' + initials(t.other.name) + '</span><span class="main"><span class="t">' + esc(t.other.name) + ' <small>' + esc(t.unit.model) + ' · ' + esc(t.unit.area) + '</small></span><span class="s">' + (t.last.from === me.id ? 'You: ' : '') + esc(t.last.text) + '</span></span><span class="end"><span class="time">' + when(t.last.at) + '</span>' + (t.unread ? '<b class="badge" aria-label="' + t.unread + ' unread">' + t.unread + '</b>' : '') + '</span></a></li>';
      }).join('') + '</ul>' : '<div class="card empty">No messages yet. Ask about a home and the owner answers here.</div>');
  }
  var typing = {};
  function threadView(me, id) {
    var t = SN.thread(id); if (!t) { location.hash = '#/messages'; return ''; }
    SN.markRead(id);
    var quick = me.role === 'owner' ? ['On it', 'Thanks for letting me know', 'I\u2019ll send someone today'] : ['Thank you!', 'That works', 'Can we do another time?'];
    var lastDay = '';
    var bubbles = t.msgs.map(function (m) {
      var dt = new Date(m.at + 'Z'), d = dt.toDateString() === new Date().toDateString() ? 'Today' : LONG[dt.getMonth()] + ' ' + dt.getDate(), sep = d !== lastDay ? '<div class="day">' + d + '</div>' : ''; lastDay = d;
      return sep + '<div class="bub ' + (m.from === me.id ? 'me' : 'them') + '"><p>' + esc(m.text) + '</p><time>' + when(m.at) + '</time></div>';
    }).join('');
    return '<div class="thread">' +
      '<div class="thread-head"><a class="back" href="#/messages" aria-label="Back to messages">' + ic('back') + '</a><button type="button" class="who" data-reviews="' + t.other.id + '"><span class="avatar" aria-hidden="true">' + initials(t.other.name) + '</span><span><b>' + esc(t.other.name) + '</b>' + stars(t.other.id) + '</span></button><span class="unit-tag">' + esc(t.unit.model) + ' · ' + esc(t.unit.area) + '</span></div>' +
      '<div class="bubbles" id="bubbles" role="log" aria-live="polite" aria-label="Conversation with ' + esc(t.other.name) + '">' + bubbles + (typing[id] ? '<div class="bub them typing" aria-label="' + esc(first(t.other.name)) + ' is typing"><i></i><i></i><i></i></div>' : '') + '</div>' +
      '<form class="composer" data-thread="' + id + '"><div class="chips quick" aria-label="Quick replies">' + quick.map(function (q) { return '<button class="chip" type="button" data-quick="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' +
        '<div class="compose"><label for="msg" class="sr">Message ' + esc(t.other.name) + '</label><input id="msg" autocomplete="off" maxlength="1000" placeholder="Message ' + esc(first(t.other.name)) + '"><button class="send" type="submit" aria-label="Send">' + ic('send') + '</button></div></form>' +
      '</div>';
  }
  function sendMsg(id, text) {
    if (!String(text).trim()) return;
    SN.send(id, text).then(function () {
      typing[id] = true; render(); focusComposer();
      SN.simulateReply(id).then(function () { typing[id] = false; if (location.hash === '#/messages/' + id) { render(); focusComposer(); } else render(); });
    });
  }
  function focusComposer() { var b = $('#bubbles'); if (b) { b.scrollTop = b.scrollHeight; window.scrollTo(0, document.body.scrollHeight); } var m = $('#msg'); if (m) m.focus({ preventScroll: true }); }

  function rPayments(me) {
    var all = SN.history(), total = all.reduce(function (s, p) { return s + p.perk; }, 0);
    return head('Payments', 'Every rent payment through Sidenet.') +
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
      ? [['card', 'Payment methods', 'Apple Pay, Chase •• 6789, Visa •• 4242'], ['gift', 'Rewards', 'Points, invites, credit reporting'], ['doc', 'Lease', 'The Marcos · Unit B · signed Oct 14 · due the 14th'], ['bell', 'Notifications', 'Rent reminders, repairs, Sidenet updates'], ['help', 'Help', 'Chat with the Sidenet team']]
      : [['bank', 'Payout account', me.payout], ['gift', 'Invite owners', usd(SN.OWNER_INVITE.cash) + ' and a year with no Sidenet fee for each Sidesuites ADU installed', '#/invite'], ['doc', 'Leases and tax forms', '1099 ready in January'], ['bell', 'Notifications', 'Payments, repairs, new renters nearby'], ['help', 'Help', 'Chat with the Sidenet team']];
    return head('Account') +
      '<div class="card" style="display:flex;align-items:center;gap:1rem;margin-bottom:1.5rem"><span class="avatar" style="width:56px;height:56px;font-size:1.125rem" aria-hidden="true">' + esc(me.name.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><div><div style="font-weight:600;font-size:1.125rem">' + esc(me.name) + '</div><div class="rent-sub" style="margin:0">' + esc(me.email) + '</div></div><span class="pill info" style="margin-left:auto">Member #' + String(me.memberNo).padStart(4, '0') + '</span></div>' +
      '<ul class="rows" style="margin-bottom:1rem"><li><button class="row" type="button" data-reviews="' + me.id + '"><span class="ic">' + ic('star') + '</span><span class="main"><span class="t">Your rating</span><span class="s">' + (me.role === 'owner' ? 'What renters say about you' : 'What owners say about you') + (SN.hiddenFor(me.id).length ? ' · ' + SN.hiddenFor(me.id).length + ' new' : '') + '</span></span><span class="end">' + stars(me.id) + '</span>' + chev + '</button></li></ul>' +
      '<ul class="rows">' + rows.map(function (r) { return '<li><button class="row" type="button" ' + (r[1] === 'Rewards' ? 'data-go="#/rewards"' : r[3] ? 'data-go="' + r[3] + '"' : 'data-act="soon"') + '><span class="ic">' + ic(r[0]) + '</span><span class="main"><span class="t">' + r[1] + '</span><span class="s">' + esc(r[2]) + '</span></span>' + chev + '</button></li>'; }).join('') + '</ul>' +
      '<ul class="rows" style="margin-top:1rem"><li><button class="row" type="button" data-act="signout"><span class="ic">' + ic('out') + '</span><span class="main"><span class="t">Sign out</span></span></button></li></ul>';
  }

  // ------------------------------------------------------------ owner screens
  function payoutDay(rented) { // the day after the earliest rent due date
    if (!rented.length) return 'the day after rent is due';
    return 'Jan ' + (Math.min.apply(null, rented.map(function (u) { return SN.dueDay(u); })) + 1);
  }
  function oHome(me) {
    var units = SN.units(), pts = SN.payouts(), max = Math.max.apply(null, pts.map(function (p) { return p.amount; }).concat([1]));
    var year = pts.reduce(function (s, p) { return s + p.amount; }, 0);
    var rented = units.filter(function (u) { return u.renterId; });
    var next = rented.reduce(function (s, u) { return s + SN.split(u).net; }, 0);
    var waiting = SN.waiting(me.zip).length;
    return head('Earnings') +
      '<section class="big" aria-label="Earnings"><div class="k">Paid to you in 2026</div><div class="v num">' + usd(year) + '</div><div class="d">Next payout <b>' + usd(next) + '</b> on ' + payoutDay(rented) + ' · to ' + esc(me.payout) + '</div></section>' +
      '<div class="card"><div class="chart" role="img" aria-label="Monthly payouts, July to December: ' + pts.map(function (p) { return p.label + ' ' + usd(p.amount); }).join(', ') + '">' + pts.map(function (p) { return '<div><i style="height:' + Math.max(4, p.amount / max * 100) + '%"></i><span>' + p.label + '</span></div>'; }).join('') + '</div></div>' +
      '<h2 class="sec">Your units <a href="#/units">Details</a></h2>' +
      '<ul class="rows">' + units.map(function (u) {
        var r = u.renterId && SN.renter(u.renterId), paid = SN.paidThisMonth(u.id);
        return '<li><a class="row" href="#/units"><span class="ic">' + ic('home') + '</span><span class="main"><span class="t">' + esc(u.model) + ' · ' + esc(u.label) + '</span><span class="s">' + (r ? esc(r.name) + ' · ' + usd(SN.rentFor(u)) + '/mo' : 'Vacant · ' + waiting + ' renters waiting nearby') + '</span></span><span class="end">' + (r ? (paid ? '<span class="pill ok">Dec paid</span>' : '<span class="pill due">Dec due</span>') : '<span class="pill mute">Vacant</span>') + '</span>' + chev + '</a></li>';
      }).join('') + '</ul>' +
      '<a class="card own" href="#/returns" style="margin-top:1rem"><div><div class="k">Your investment</div><div class="t">What you keep each month, and when your money comes back.</div><div class="s">The loan, property tax, insurance, upkeep and rent, in plain numbers.</div></div>' + chev + '</a>' +
      inviteCard() +
      '<h2 class="sec">Activity</h2>' + activityRows(SN.activity().slice(0, 5)) +
      '<h2 class="sec">Renters near you</h2>' +
      '<a class="card" href="#/renters" style="display:flex;align-items:center;gap:1rem"><span class="rent-amt num">' + waiting + '</span><span class="rent-sub" style="margin:0;flex:1">renters joined Sidenet looking for a home in ' + esc(me.zip) + '.</span>' + chev + '</a>';
  }
  function activityRows(list) {
    var icons = { pay: ['card', 'ok'], review: ['star', ''], repair: ['wrench', ''], request: ['chat', 'blue'], reward: ['gift', 'blue'] };
    if (!list.length) return '<div class="card empty">Nothing yet.</div>';
    return '<ul class="rows">' + list.map(function (e) {
      var k = icons[e.kind];
      return '<li><div class="row"><span class="ic ' + k[1] + '">' + ic(k[0]) + '</span><span class="main"><span class="t">' + esc(e.title) + '</span><span class="s">' + esc(e.sub || '') + '</span></span><span class="end">' + (e.amount ? '<span class="t num plus">+' + usd(e.amount) + '</span>' : '') + '<span class="time">' + day(e.at) + '</span></span></div></li>';
    }).join('') + '</ul>';
  }
  function oUnits() {
    return head('Units', 'What each Sidesuites ADU earns.') + SN.units().map(function (u) {
      var r = u.renterId && SN.renter(u.renterId), s = SN.split(u), c = SN.cap(u);
      return '<div class="card"><div class="rent-top"><div><div style="font-weight:600;font-size:1.125rem">' + esc(u.model) + ' · ' + esc(u.label) + '</div><div class="rent-sub">' + esc(u.area) + ' · ' + esc(u.kind) + ' · ' + u.sqft + ' sq ft</div></div>' + (r ? '<span class="pill ok">Rented</span>' : '<span class="pill mute">Vacant</span>') + '</div>' +
        '<div style="margin-top:1rem"><div class="split"><span>Rent</span><b class="num">' + usd(s.rent) + '</b></div>' +
        (r ? '<div class="split"><span>Renter’s $200 perk</span><b>Paid by Sidesuites</b></div>' : '') +
        feeRow(s) +
        '<div class="split total"><span>You get each month</span><b class="num">' + usd(s.net) + '</b></div></div>' +
        (c ? '<div class="afford">' + ic('shield') + '<span><b>' + (u.rent > c.cap ? 'Capped at the new limit' : 'Within the affordability limit') + '</b>' + capText(c) + '. ' + capWhy(c) + ' ' + (u.rent > c.cap ? 'You set ' + usd(u.rent) + '; renters pay ' + usd(c.cap) + ' until you change it.' : usd(c.cap - u.rent) + ' of room.') + '</span></div>' : '') +
        (r ? '<ul class="rows" style="margin-top:1rem"><li><button class="row" type="button" data-reviews="' + r.id + '"><span class="avatar" aria-hidden="true">' + esc(r.name.split(' ').map(function (w) { return w[0]; }).join('')) + '</span><span class="main"><span class="t">' + esc(r.name) + '</span><span class="s">' + SN.streak(r.id).onTime + ' of ' + SN.streak(r.id).total + ' payments on time · due the ' + ord(SN.dueDay(u)) + (SN.paidThisMonth(u.id) ? ' · December paid' : '') + '</span></span><span class="end">' + stars(r.id) + '</span>' + chev + '</button></li>' + msgRow(r) + rateRow(r, 'Paying on time, care of the home') + '</ul>' : '') +
        '<div class="actions" style="margin-top:1rem"><button class="btn btn-quiet btn-sm" type="button" data-setrent="' + u.id + '">Change rent</button>' + (r ? '' : '<a class="btn btn-primary btn-sm" href="#/renters">See renters waiting</a>') + '</div>' +
        '</div>';
    }).join('');
  }
  function rentSheet(id) {
    var u = SN.unit(id), ut = u.utilities || { included: true, estimate: 0 };
    var el = sheet('<h2 id="sheet-title">Change rent</h2><p class="sub">' + esc(u.model) + ' · ' + esc(u.label) + ' · ' + esc(u.area) + '</p>' +
      '<div class="field"><label for="rent-in">Monthly rent</label><div class="money"><span aria-hidden="true">$</span><input id="rent-in" type="number" inputmode="numeric" min="300" step="5" value="' + u.rent + '" aria-describedby="rent-help rent-err"></div><span class="err" id="rent-err" aria-live="polite"></span></div>' +
      '<ul class="rows" style="margin-bottom:1rem"><li><label class="row" for="util-inc"><span class="ic">' + ic('bolt') + '</span><span class="main"><span class="t">Utilities included</span><span class="s">Electric and water are in the rent</span></span><span class="switch"><input id="util-inc" type="checkbox"' + (ut.included ? ' checked' : '') + '><span></span></span></label></li></ul>' +
      '<div class="field" id="util-field"' + (ut.included ? ' hidden' : '') + '><label for="util-in">Renter pays for utilities, about</label><div class="money"><span aria-hidden="true">$</span><input id="util-in" type="number" inputmode="numeric" min="0" step="5" value="' + (ut.estimate || '') + '" placeholder="95"></div></div>' +
      '<p class="note" id="rent-help"></p>' +
      '<div class="split" id="rent-fee-row"><span id="rent-fee-k"></span><b class="num" id="rent-fee"></b></div><div class="split total"><span>You get each month</span><b class="num" id="rent-net"></b></div>' +
      '<button class="btn btn-primary btn-wide" type="button" data-act="save-rent" style="margin-top:1rem">Save rent</button>');
    var input = $('#rent-in'), err = $('#rent-err'), inc = $('#util-inc'), uin = $('#util-in');
    var util = function () { return { included: inc.checked, estimate: inc.checked ? 0 : Math.round(+uin.value || 0) }; };
    var upd = function () {
      $('#util-field').hidden = inc.checked;
      var n = Math.round(+input.value || 0), s = SN.split(n), c = SN.cap({ zip: u.zip, kind: u.kind, utilities: util() });
      $('#rent-fee-row').hidden = !s.free && !s.rate;
      $('#rent-fee-k').textContent = s.free ? 'Sidenet fee · free through ' + monthYear(s.freeTo) : 'Sidenet fee (' + Math.round((s.rate || 0) * 100) + '%)';
      $('#rent-fee').textContent = s.free ? '$0' : '−' + usd(s.fee); $('#rent-net').textContent = usd(s.net);
      if (c) $('#rent-help').innerHTML = '<b style="color:var(--text)">Up to ' + usd(c.cap) + (c.utilities ? ' + ' + usd(c.utilities) + ' utilities' : ', utilities included') + '.</b> Rent plus utilities stays at or under ' + usd(c.gross) + ', ' + (c.floored ? '30% of income at ' + c.pct + '% of area median in ' + c.county + ' (' + usd(c.byIncome) + '). HUD\u2019s typical rent for ' + c.zip + ' (' + usd(c.byZip) + ') is too low to cover a new Sidesuites home, so it isn\u2019t used' : 'the lower of 30% of income at ' + c.pct + '% of area median in ' + c.county + ' (' + usd(c.byIncome) + ') and HUD\u2019s typical rent for a ' + (c.bedrooms ? 'one bedroom' : 'studio') + ' in ' + c.zip + (c.byZip ? ' (' + usd(c.byZip) + ')' : '')) + '. It updates when HUD publishes new numbers.';
      var over = c && n > c.cap; input.setAttribute('aria-invalid', over ? 'true' : 'false');
      err.textContent = over ? 'Above the limit. The most is ' + usd(c.cap) + '.' : '';
    };
    [input, uin].forEach(function (x) { x.addEventListener('input', upd); }); inc.addEventListener('change', upd);
    upd(); input.focus(); input.select();
    el.querySelector('[data-act="save-rent"]').addEventListener('click', function (e) {
      var b = e.currentTarget; b.disabled = true;
      SN.setRent(id, input.value, util()).then(function (x) { closeSheet(); render(); toast('Rent set to ' + usd(x.rent) + '. Your renter is told 30 days ahead.'); }, function (er) { b.disabled = false; err.textContent = er.message; input.focus(); });
    });
  }
  function oRenters(me) {
    var list = SN.waiting(me.zip), mi = SN.WAIT_MILES;
    return head('Renters', 'Sidenet renters looking for a home within ' + mi + ' miles of ' + esc(me.zip) + '.') +
      '<section class="big"><div class="k">Want to rent near ' + esc(me.zip) + '</div><div class="v num">' + list.length + '</div><div class="d">They see your Sidesuites ADU first when you list it.</div></section>' +
      '<ul class="rows">' + list.map(function (w, i) { return '<li><div class="row"><span class="ic">' + ic('person') + '</span><span class="main"><span class="t">Renter ' + (i + 1) + ' · ' + esc(w.household) + '</span><span class="s">Budget ' + esc(w.budget) + ' · ' + esc(w.when) + '</span></span><span class="end"><span class="time">' + (w.miles ? w.miles + ' mi' : 'Your ZIP') + '</span><span class="time">' + day(w.at) + '</span></span></div></li>'; }).join('') + '</ul>' +
      '<p class="rent-sub" style="font-size:.875rem;margin-top:1rem">Renters who joined in the last 6 months and asked for a ZIP code within ' + mi + ' miles of yours, each counted once. Names and contact details stay private until a renter requests your home.</p>';
  }
  function oReturns() {
    return head('Returns', 'What a Sidesuites ADU costs, what it earns, and when your money comes back.') + '<div id="rc-app"></div>';
  }
  function mountReturns() { // the calculator lives in /sidenet/owner/returns/calc.js, shared with the public page
    var el = $('#rc-app'); if (!el || !window.SNReturns) return;
    SNReturns.mount(el, { presets: SN.units().map(function (u) {
      return { label: u.model + ' \u00b7 ' + u.label + ' (' + usd(u.rent) + ')', start: { zip: u.zip, model: /Cesar/.test(u.model) ? 'cesar' : 'marcos', county: /Broward/.test(SN.county(u.zip)) ? 'broward' : 'miami-dade', rent: u.rent, utilIncluded: !!(u.utilities && u.utilities.included) } };
    }) });
  }
  function inviteCard() {
    var v = SN.ownerInvites(), R = SN.OWNER_INVITE;
    return '<a class="card own" href="#/invite" style="margin-top:.75rem"><div><div class="k">Invite owners</div><div class="t">Get <b class="num">' + usd(R.cash) + '</b> and a year with no Sidenet fee for each friend who gets a Sidesuites ADU.</div>' +
      '<div class="s">' + (v.window ? v.installed + ' installed · no Sidenet fee through ' + monthYear(v.window.to) : 'Paid when their Sidesuites ADU is installed.') + '</div></div>' + chev + '</a>';
  }
  function oInvite(me) {
    var v = SN.ownerInvites(), R = SN.OWNER_INVITE, code = String(me.memberNo).padStart(4, '0'), link = location.origin + '/?ref=' + code;
    var rented = SN.units().filter(function (u) { return u.renterId; }), saved = rented.reduce(function (s, u) { return s + SN.split(u).saved; }, 0);
    var status = { joined: ['Signed up', 'mute', 'Not ordered yet'], building: ['Ordered', 'info', 'Being built'], installed: ['Installed', 'ok', usd(R.cash) + ' paid'] };
    var text = 'I own a Sidesuites ADU and it pays me every month. If you get one through my link, Sidesuites pays me ' + usd(R.cash) + ' and a year with no Sidenet fee when it’s installed.';
    return head('Invite owners', 'For each friend who gets a Sidesuites ADU.') +
      '<section class="big"><div class="k">Invite rewards paid to you</div><div class="v num">' + usd(v.cash) + '</div><div class="d">' +
        (v.window ? '<b>No Sidenet fee</b> from ' + monthYear(v.window.from) + ' through ' + monthYear(v.window.to) + (saved ? ' · you keep ' + usd(saved) + ' more a month' : '') : 'Invite someone with a backyard. You’re paid when their Sidesuites ADU is installed.') + '</div></section>' +
      '<div class="card"><div class="split"><span>When their Sidesuites ADU is installed</span><b class="num plus">' + usd(R.cash) + '</b></div>' +
        '<div class="split"><span>Then, on your own rent</span><b>' + R.months + ' months with no Sidenet fee</b></div>' +
        '<p class="rent-sub" style="margin:1rem 0">“Installed” means it passed final inspection. They don’t have to rent it out on Sidenet or use any lender. Sidesuites pays the reward, and more than one free year adds up back to back.</p>' +
        '<div class="invite"><span class="code">' + esc(link.replace(/^https?:\/\//, '')) + '</span><button class="btn btn-primary btn-sm" type="button" data-act="share" data-link="' + esc(link) + '" data-text="' + esc(text) + '">Share link</button></div></div>' +
      '<p class="note">Your share message says you get a reward, as the FTC requires. We ask for a W-9 before the first payout. Rewards are taxable, and we send a 1099 if they reach $2,000 in a year.</p>' +
      '<h2 class="sec">People you invited</h2>' +
      (v.list.length ? '<ul class="rows">' + v.list.map(function (i) {
        var st = status[i.status] || status.joined;
        return '<li><div class="row"><span class="avatar" aria-hidden="true">' + initials(i.name) + '</span><span class="main"><span class="t">' + esc(i.name) + '</span><span class="s">' + st[0] + ' ' + day(i.installed || i.at) + (i.paid ? ' · paid ' + day(i.paid) : '') + '</span></span><span class="end">' +
          '<span class="pill ' + st[1] + '">' + st[2] + '</span></span></div></li>';
      }).join('') + '</ul>' : '<div class="card empty">No one yet. Share your link to start.</div>');
  }
  function oRepairs() { return head('Repairs', 'Requests from your renters.') + repairRows(SN.repairs(), true); }

  // ------------------------------------------------------------ router
  var ROUTES = {
    renter: { '#/': rHome, '#/homes': rHomes, '#/messages': messages, '#/payments': rPayments, '#/rewards': rRewards, '#/repairs': rRepairs, '#/account': account },
    owner: { '#/': oHome, '#/units': oUnits, '#/messages': messages, '#/renters': oRenters, '#/returns': oReturns, '#/invite': oInvite, '#/repairs': oRepairs, '#/account': account }
  };
  var TITLES = { '#/rewards': 'Rewards', '#/messages': 'Messages', '#/': 'Home', '#/homes': 'Homes', '#/payments': 'Payments', '#/repairs': 'Repairs', '#/account': 'Account', '#/units': 'Units', '#/renters': 'Renters', '#/returns': 'Returns', '#/invite': 'Invite owners' };
  var prevRoute = null;
  function render() {
    var me = SN.me();
    if (!me) { document.title = 'Sign in | Sidenet'; return signin(); }
    var route = location.hash || '#/';
    var tm = route.match(/^#\/messages\/(\w+)$/);
    var view = tm ? function (m) { return threadView(m, tm[1]); } : ROUTES[me.role][route]; if (!view) { route = '#/'; view = ROUTES[me.role][route]; }
    shell(me, route, view(me));
    if (route === '#/returns' && me.role === 'owner') mountReturns();
    document.title = (tm ? 'Messages' : me.role === 'owner' && route === '#/' ? 'Earnings' : TITLES[route]) + ' | Sidenet';
    if (tm) { var bb = $('#bubbles'); if (bb) bb.scrollTop = bb.scrollHeight; window.scrollTo(0, document.body.scrollHeight); }
    if (prevRoute && prevRoute !== route && !tm) { window.scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
    prevRoute = route;
  }
  window.addEventListener('hashchange', render);

  // ------------------------------------------------------------ events
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { location.hash = g.getAttribute('data-go'); return; }
    var sc = e.target.closest('[data-scroll]'); if (sc) { e.preventDefault(); location.hash = '#/rewards'; setTimeout(function () { var x = document.getElementById(sc.getAttribute('data-scroll')); if (x) x.scrollIntoView(); }, 50); return; }
    var t = e.target.closest('[data-act],[data-signin],[data-home],[data-filter],[data-repair],[data-rate],[data-reviews],[data-setrent],[data-quick]'); if (!t) return;
    if (t.hasAttribute('data-quick')) return sendMsg(t.closest('form').getAttribute('data-thread'), t.getAttribute('data-quick'));
    if (t.hasAttribute('data-rate')) return rateSheet(t.getAttribute('data-rate'));
    if (t.hasAttribute('data-reviews')) return reviewsSheet(t.getAttribute('data-reviews'));
    if (t.hasAttribute('data-setrent')) return rentSheet(t.getAttribute('data-setrent'));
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
      case 'share': {
        var link = t.getAttribute('data-link'), text = t.getAttribute('data-text') || 'Join me on Sidenet: affordable Sidesuites homes, and $200 off rent each month for your first year.';
        if (navigator.share) return navigator.share({ title: 'Sidenet', text: text, url: link }).catch(function () {});
        if (navigator.clipboard) return navigator.clipboard.writeText(link).then(function () { toast('Link copied.'); }, function () { toast(link); });
        return toast(link);
      }
    }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest('.composer'); if (!f) return; e.preventDefault();
    var m = $('#msg'); sendMsg(f.getAttribute('data-thread'), m.value);
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-act="credit"]')) { SN.setCreditReporting(e.target.checked); render(); toast(e.target.checked ? 'Credit reporting is on.' : 'Credit reporting is off.'); var c = $('#credit'); if (c) c.focus(); return; }
    if (e.target.matches('[data-act="autopay"]')) { SN.setAutopay(e.target.checked); render(); toast(e.target.checked ? 'Autopay is on.' : 'Autopay is off.'); var a = $('#autopay'); if (a) a.focus(); }
  });

  SN.ready.then(render);
})();
