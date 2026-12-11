/* The Sidenet rent limit on the public pages ("In your budget" on /sidenet/).
   Same rule as the app (sidenet/app/store.js capFor) and the returns calculator (owner/returns/calc.js capGross):
   rent + utilities <= the lower of 30% of income at the policy's % of area median (HUD income limits, by county)
   and HUD's Small Area Fair Market Rent for the ZIP code. Numbers come from /sidenet/app/ami-limits.json, which the
   sidenet-ami-watch GitHub Action keeps current, so this page never needs editing when HUD updates. */
(function (root) {
  'use strict';
  var BROWARD = /^(3300[49]|3301[9]|3302[0-9]|3306[0-9]|3307[0-9]|333\d\d|3344[12])$/;
  function countyOf(zip) { return BROWARD.test(String(zip)) ? 'broward' : 'miami-dade'; }
  function byIncome(ami, county, beds) {
    var c = ami.counties[county], p = ami.policy, persons = p.personsByBedrooms[String(beds)], pct = p.amiPercent;
    var at = function (n) { var i = Math.min(8, Math.max(1, n)) - 1; return pct === 50 ? c.vli50[i] : pct === 80 ? c.li80[i] : c.vli50[i] * pct / 50; };
    var lo = Math.floor(persons), hi = Math.ceil(persons), income = lo === hi ? at(lo) : (at(lo) + at(hi)) / 2;
    return Math.floor(income * p.rentShareOfIncome / 12);
  }
  // { gross, byIncome, byZip, limit: 'income' | 'zip', floored, county, known } for a ZIP code; known = HUD lists the ZIP code.
  // floored: HUD's ZIP rent is under policy.zipFloor (too low to cover a new Sidesuites home), so only the income limit applies.
  function cap(ami, zip, beds) {
    zip = String(zip); beds = Math.min(+beds || 0, 1);
    var county = countyOf(zip), s = ami.safmr, a = s && s.areas[county], row = a && a.zips[zip];
    if (s && !row) Object.keys(s.areas).forEach(function (k) { if (!row && s.areas[k].zips[zip]) row = s.areas[k].zips[zip]; });
    var inc = byIncome(ami, county, beds), z = null;
    if (ami.policy.zipLimit && s) { var v = (row || a.default)[beds]; z = Math.floor(v * (ami.policy.zipPercent || 100) / 100); }
    var floored = !!(z && ami.policy.zipFloor && z < ami.policy.zipFloor);   // too low to cover a Sidesuites home: not used
    return { gross: z && !floored ? Math.min(inc, z) : inc, byIncome: inc, byZip: z, limit: z && !floored && z < inc ? 'zip' : 'income', floored: floored, county: ami.counties[county].name, known: !!row, pct: ami.policy.amiPercent };
  }
  var api = { cap: cap, byIncome: byIncome, countyOf: countyOf };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.SNCaps = api;

  // ------------------------------------------------------------------ the /sidenet/ page
  var doc = root.document; if (!doc) return;
  var usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  function start() {
    var tiles = doc.querySelectorAll('[data-cap]'), form = doc.getElementById('capcheck');
    if (!tiles.length && !form) return;
    fetch('/sidenet/app/ami-limits.json').then(function (r) { return r.json(); }).then(function (ami) {
      tiles.forEach(function (t) { var k = t.getAttribute('data-cap').split(':'); t.textContent = usd(byIncome(ami, k[0], +k[1])); });
      if (!form) return;
      var out = form.querySelector('[data-out]');
      var paint = function () {
        var zip = form.elements.zip.value.replace(/\D/g, '').slice(0, 5), beds = +(form.querySelector('input[name="beds"]:checked') || { value: 1 }).value;
        if (zip.length < 5) { out.textContent = 'Type a Miami-Dade or Broward ZIP code.'; return; }
        var c = cap(ami, zip, beds), kind = beds ? 'one bedroom' : 'studio';
        if (!c.known || !/^3[23]/.test(zip)) { out.textContent = 'Sidenet is in Miami-Dade and Broward for now. Try a ZIP code there.'; return; }
        out.innerHTML = 'In <b>' + esc(zip) + '</b>, a ' + kind + ' on Sidenet rents for at most <b class="num">' + usd(c.gross) + '</b> a month, utilities included. ' +
          (c.limit === 'zip' ? 'That’s HUD’s typical rent for a ' + kind + ' there, which is under the ' + c.county + ' limit of ' + usd(c.byIncome) + '.' : 'That’s 30% of income at ' + c.pct + '% of the ' + c.county + ' median' + (c.floored ? '. HUD’s typical rent there (' + usd(c.byZip) + ') is too low to cover a new Sidesuites home, so the income limit applies.' : '; HUD’s typical rent there is ' + usd(c.byZip) + '.')) +
          ' Your first year: at most <b class="num">' + usd(c.gross - 200) + '</b> with the $200 perk.';
      };
      form.addEventListener('input', paint); paint();
    }).catch(function () {});
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
