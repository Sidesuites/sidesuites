/* Sidenet owner returns: what a Sidesuites ADU costs, what it earns, and when the owner's money comes back.
   One script for both places it lives: the public page (/sidenet/owner/returns/) and the owner app (#/returns).

   The math, month by month from the day the loan closes:
   - Loan = (all-in cost - cash from pocket) + closing costs, fixed payment over the term.
   - Loan payments start right away; rent starts after the build months. Those payments are part of what the owner puts in.
   - Each rent month: rent - empty weeks - property tax - insurance - upkeep - utilities (if included) - loan payment.
     (The Sidenet fee is not set yet, so fee is 0 and no fee line shows; a fee above 0 adds the line back.)
   - Rent grows by rentGrowth and costs by costGrowth once a year. The loan payment stays fixed.
   - "Money back" = the first month the running total of everything paid and earned is back to zero.
   - "Counting the loan paid down" adds the principal paid, which is the owner's equity.
   Not counted: income tax (the notes explain why it is usually small early on) and the home's higher value.

   SNReturns.model(inputs) is pure and runs in Node too (module.exports), so the numbers in docs come from the same code. */
(function (root) {
  'use strict';

  // HUD Fair Market Rents FY2027 (40th percentile rent + utilities; effective Oct 1, 2026). Used as "typical rent".
  var FMR = { fy: 2027, 'miami-dade': [1953, 2121], broward: [1759, 1902] };
  var COUNTIES = { 'miami-dade': 'Miami-Dade', broward: 'Broward' };
  var MODELS = {
    cesar: { name: 'The Cesar', kind: 'studio', beds: 0, price: 89999, cost: 125000, util: 95 },
    marcos: { name: 'The Marcos', kind: 'one bedroom', beds: 1, price: 99999, cost: 140000, util: 110 }
  };
  var BASE = { zip: '', model: 'marcos', county: 'miami-dade', cost: 140000, cash: 10000, rate: 8.5, term: 20, closing: 2, build: 4, taxPct: 1.4, insurance: 1200, upkeep: 100, vacancy: 5, fee: 0, utilIncluded: false, util: 110, rentGrowth: 2, costGrowth: 3 };

  function typicalRent(county, model, utilIncluded, util) {
    var gross = FMR[county][MODELS[model].beds];
    return Math.floor((utilIncluded ? gross : gross - util) / 25) * 25;
  }
  function defaults(over) {
    var o = Object.assign({}, BASE, over || {}), m = MODELS[o.model];
    if (!over || over.cost == null) o.cost = m.cost;
    if (!over || over.util == null) o.util = m.util;
    if (!over || over.rent == null) o.rent = typicalRent(o.county, o.model, o.utilIncluded, o.util);
    return o;
  }

  // Broward ZIP codes (same list as sidenet/app/store.js); every other Sidenet ZIP is Miami-Dade.
  var BROWARD = /^(3300[49]|3301[9]|3302[0-9]|3306[0-9]|3307[0-9]|333\d\d|3344[12])$/;
  function countyOfZip(zip) { return BROWARD.test(String(zip)) ? 'broward' : 'miami-dade'; }
  function validZip(zip) { return /^3[23]\d{3}$/.test(String(zip || '')); }
  // HUD Small Area Fair Market Rent for the ZIP code (rent + utilities for a typical home there), or null
  function zipRent(ami, zip, beds) {
    var s = ami && ami.safmr; if (!s || !validZip(zip)) return null;
    var a = s.areas[countyOfZip(zip)], row = a && a.zips[zip];
    if (!row) Object.keys(s.areas).forEach(function (k) { if (!row && s.areas[k].zips[zip]) row = s.areas[k].zips[zip]; });
    var v = (row || (a && a.default) || [])[Math.min(beds, 1)], pct = ami.policy.zipPercent || 100;
    return v ? { rent: Math.floor(v * pct / 100), fy: s.fiscalYear } : null;
  }
  // Same rule as the app's capFor (sidenet/app/store.js): rent + utilities <= the lower of 30% of income at the
  // policy's % of median and, when a ZIP code is given, HUD's typical rent for that ZIP code (only where that is at least
  // policy.zipFloor: below it, HUD's ZIP rent would not cover a new Sidesuites ADU, so the income limit alone applies).
  function capGross(ami, county, beds, zip) {
    if (!ami) return null;
    var c = ami.counties[county], p = ami.policy, persons = p.personsByBedrooms[String(beds)], pct = p.amiPercent;
    var at = function (n) { var i = Math.min(8, Math.max(1, n)) - 1; return pct === 50 ? c.vli50[i] : pct === 80 ? c.li80[i] : c.vli50[i] * pct / 50; };
    var lo = Math.floor(persons), hi = Math.ceil(persons), income = lo === hi ? at(lo) : (at(lo) + at(hi)) / 2;
    var byIncome = Math.floor(income * p.rentShareOfIncome / 12), z = p.zipLimit ? zipRent(ami, zip, beds) : null;
    var floored = !!(z && p.zipFloor && z.rent < p.zipFloor);   // HUD's ZIP rent too low to cover a Sidesuites ADU: not used
    return { gross: z && !floored ? Math.min(byIncome, z.rent) : byIncome, byIncome: byIncome, byZip: z ? z.rent : null, limit: z && !floored && z.rent < byIncome ? 'zip' : 'income', floored: floored, zip: z ? String(zip) : null, zipFy: z ? z.fy : null, pct: pct, fy: c.fiscalYear };
  }

  function payment(P, ratePct, years) {
    var r = ratePct / 1200, n = years * 12;
    if (P <= 0) return 0;
    return r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n;
  }

  function model(input) {
    var o = defaults(input);
    var loan = Math.max(0, o.cost - o.cash) * (1 + o.closing / 100);
    var pay = payment(loan, o.rate, o.term), r = o.rate / 1200, n = o.term * 12;
    var payoffRentMonth = loan > 0 ? n - o.build : 0;                       // rent month in which the last payment falls
    var horizon = Math.max(30, Math.ceil(payoffRentMonth / 12) + 1);       // years of rent to model
    var bal = loan, cum = -Math.min(o.cash, o.cost), principal = 0, buildPaid = 0, minCum = cum;
    var years = [], series = [], beCash = null, beEq = null;
    for (var m = 1; m <= o.build + horizon * 12; m++) {
      var lp = 0, pr = 0;
      if (bal > 0.005) { var it = bal * r; lp = Math.min(pay, bal + it); pr = lp - it; bal -= pr; }
      principal += pr;
      var k = m - o.build;
      if (k <= 0) { cum -= lp; buildPaid += lp; minCum = Math.min(minCum, cum); continue; }
      if (k === 1) series.push({ year: 0, cash: cum, equity: cum + principal - pr });
      var y = Math.floor((k - 1) / 12), g = Math.pow(1 + o.costGrowth / 100, y);
      var rent = o.rent * Math.pow(1 + o.rentGrowth / 100, y), got = rent * (1 - o.vacancy / 100), fee = got * o.fee / 100;
      var tax = o.cost * o.taxPct / 100 / 12 * g, ins = o.insurance / 12 * g, up = o.upkeep * g, ut = o.utilIncluded ? o.util * g : 0;
      var profit = got - fee - tax - ins - up - ut - lp;
      cum += profit; minCum = Math.min(minCum, cum);
      var Y = years[y] || (years[y] = { year: y + 1, monthRent: rent, rent: 0, empty: 0, fee: 0, tax: 0, insurance: 0, upkeep: 0, util: 0, loan: 0, interest: 0, principal: 0, profit: 0 });
      Y.rent += rent; Y.empty += rent - got; Y.fee += fee; Y.tax += tax; Y.insurance += ins; Y.upkeep += up; Y.util += ut; Y.loan += lp; Y.interest += lp - pr; Y.principal += pr; Y.profit += profit;
      if (beCash === null && cum >= 0) beCash = k;
      if (beEq === null && cum + principal >= 0) beEq = k;
      if (k % 12 === 0) { Y.cash = cum; Y.equity = cum + principal; series.push({ year: k / 12, cash: cum, equity: cum + principal }); }
    }
    var paidOffYear = loan > 0 ? Math.ceil(payoffRentMonth / 12) : 0;      // rent year the loan ends in
    var free = years[paidOffYear] || years[years.length - 1];              // first full year with no loan payment
    var y1 = years[0], month1 = {};
    ['rent', 'empty', 'fee', 'tax', 'insurance', 'upkeep', 'util', 'loan', 'interest', 'principal', 'profit'].forEach(function (key) { month1[key] = y1[key] / 12; });
    return {
      inputs: o, loan: loan, closingCost: Math.max(0, o.cost - o.cash) * o.closing / 100, payment: pay,
      buildPaid: buildPaid, cashIn: Math.min(o.cash, o.cost) + buildPaid, mostIn: -minCum,
      beCash: beCash, beEq: beEq, horizon: horizon, paidOffYear: paidOffYear, payoffRentMonth: payoffRentMonth,
      month1: month1, years: years, series: series, freeYear: free,
      depreciation: o.cost / 27.5,
      at: function (yr) { return years[yr - 1]; }
    };
  }

  var api = { model: model, defaults: defaults, typicalRent: typicalRent, capGross: capGross, zipRent: zipRent, countyOfZip: countyOfZip, payment: payment, FMR: FMR, MODELS: MODELS, COUNTIES: COUNTIES };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  // ---------------------------------------------------------------------------------------------- view
  var doc = root.document;
  var usd = function (n) { var v = Math.round(n); return (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US'); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  function dur(months) {
    if (months == null) return null;
    var y = Math.floor(months / 12), m = months % 12;
    if (!y) return m + (m === 1 ? ' month' : ' months');
    return y + (y === 1 ? ' yr' : ' yrs') + (m ? ' ' + m + (m === 1 ? ' mo' : ' mos') : '');
  }
  var AMI = null, amiReady = null;
  function loadAmi() {
    if (!amiReady) amiReady = fetch('/sidenet/app/ami-limits.json').then(function (r) { return r.json(); }).then(function (j) { AMI = j; return j; }).catch(function () { return null; });
    return amiReady;
  }

  // A slider: [key, label, min, max, step, format]
  var F = {
    usd: usd, pct: function (v) { return (+v).toFixed(v % 1 ? 1 : 0) + '%'; }, mo: function (v) { return v + (v == 1 ? ' month' : ' months'); },
    yr: function (v) { return usd(v) + ' a year'; }, pm: function (v) { return usd(v) + ' a month'; }
  };
  var MAIN = [
    ['cost', 'Total cost, all in', 120000, 170000, 1000, 'usd'],
    ['cash', 'Cash from your pocket', 0, 60000, 500, 'usd'],
    ['rent', 'Monthly rent', 900, 3000, 5, 'usd'],
    ['rate', 'Loan rate', 5, 13, 0.125, 'pct']
  ];
  var MORE = [
    ['build', 'Loan payments before the renter moves in', 0, 12, 1, 'mo'],
    ['closing', 'Closing costs (added to the loan)', 0, 5, 0.25, 'pct'],
    ['taxPct', 'Property tax, share of cost a year', 0.8, 2.2, 0.05, 'pct'],
    ['insurance', 'Insurance', 400, 3000, 50, 'yr'],
    ['upkeep', 'Upkeep and repairs set aside', 0, 300, 5, 'pm'],
    ['vacancy', 'Empty weeks between renters', 0, 15, 0.5, 'pct'],
    ['rentGrowth', 'Rent goes up each year', 0, 5, 0.5, 'pct'],
    ['costGrowth', 'Costs go up each year', 0, 6, 0.5, 'pct']
  ];

  function seg(name, label, options, value) {
    return '<fieldset class="rc-seg"><legend>' + label + '</legend><div>' + options.map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (String(o[0]) === String(value) ? ' checked' : '') + '><span>' + o[1] + '</span></label>';
    }).join('') + '</div></fieldset>';
  }
  function slider(id, s, value) {
    return '<div class="rc-sl"><div class="rc-sl-top"><label for="' + id + '-' + s[0] + '">' + s[1] + '</label><output for="' + id + '-' + s[0] + '" class="num" data-out="' + s[0] + '"></output></div>' +
      '<input type="range" id="' + id + '-' + s[0] + '" name="' + s[0] + '" min="' + s[2] + '" max="' + s[3] + '" step="' + s[4] + '" value="' + value + '" data-fmt="' + s[5] + '">' +
      (s[0] === 'rent' ? '<p class="rc-hint" data-rent-hint></p>' : s[0] === 'cost' ? '<p class="rc-hint" data-cost-hint></p>' : '') + '</div>';
  }

  var count = 0;
  function mount(el, opts) {
    opts = opts || {};
    var id = 'rc' + (++count), presets = opts.presets || [];
    var state = defaults(opts.start);
    el.classList.add('rc');
    el.innerHTML =
      '<div class="rc-grid">' +
      '<form class="rc-in" aria-label="Your numbers" onsubmit="return false">' +
        (presets.length ? '<label class="rc-pick"><span>Start from</span><select name="preset"><option value="">A new Sidesuites ADU</option>' + presets.map(function (p, i) { return '<option value="' + i + '">' + esc(p.label) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="rc-pick rc-zip"><span>Your ZIP code <small>(optional)</small></span><input name="zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" placeholder="33155" value="' + esc(state.zip || '') + '"></label>' +
        '<p class="rc-demand" data-demand hidden aria-live="polite"></p>' +
        seg('model', 'Model', [['cesar', 'The Cesar <small>Studio</small>'], ['marcos', 'The Marcos <small>1 bedroom</small>']], state.model) +
        seg('county', 'County', [['miami-dade', 'Miami-Dade'], ['broward', 'Broward']], state.county) +
        MAIN.slice(0, 3).map(function (s) { return slider(id, s, state[s[0]]); }).join('') +
        seg('term', 'Loan length', [[10, '10 yrs'], [15, '15 yrs'], [20, '20 yrs'], [30, '30 yrs']], state.term) +
        slider(id, MAIN[3], state.rate) +
        '<details class="rc-more"><summary>Taxes, insurance and the rest</summary>' +
          MORE.slice(0, 6).map(function (s) { return slider(id, s, state[s[0]]); }).join('') +
          '<label class="rc-switch"><span><b>Utilities included in rent</b><small>You pay electric and water</small></span><input type="checkbox" name="utilIncluded"' + (state.utilIncluded ? ' checked' : '') + '><i aria-hidden="true"></i></label>' +
          '<div data-util-wrap' + (state.utilIncluded ? '' : ' hidden') + '>' + slider(id, ['util', 'Utilities you pay', 0, 300, 5, 'pm'], state.util) + '</div>' +
          MORE.slice(6).map(function (s) { return slider(id, s, state[s[0]]); }).join('') +
        '</details>' +
        '<button type="button" class="rc-reset" data-reset>Start over with typical numbers</button>' +
        '<div class="rc-pill" aria-hidden="true" data-pill></div>' +
      '</form>' +
      '<div class="rc-out">' +
        '<p class="rc-sr" aria-live="polite" data-live></p>' +
        '<div class="rc-hero" data-hero></div>' +
        '<div class="rc-tiles" data-tiles></div>' +
        '<div class="rc-card"><h3>Where each month’s rent goes <small>Year one</small></h3><div data-bar></div></div>' +
        '<div class="rc-card"><h3>Your money over time <span class="rc-span" role="group" aria-label="Years shown"><button type="button" data-span="10" aria-pressed="true">10 yrs</button><button type="button" data-span="all" aria-pressed="false">30 yrs</button></span></h3><div class="rc-legend"><span><i class="s1"></i>Cash in your pocket</span><span><i class="s2"></i>Plus the loan you’ve paid down</span></div><div class="rc-chart" data-chart></div><p class="rc-foot">Years from the day the renter moves in. Point at the chart to see each year.</p><details class="rc-table"><summary>See it as a table</summary><div data-table></div></details></div>' +
        '<div class="rc-card rc-notes"><h3>How each number is figured</h3><div data-notes></div></div>' +
      '</div></div>';

    var form = el.querySelector('form');
    function read() {
      var fd = new FormData(form), o = Object.assign({}, state);
      ['model', 'county'].forEach(function (k) { o[k] = fd.get(k); });
      o.zip = String(fd.get('zip') || '').replace(/\D/g, '').slice(0, 5);
      o.term = +fd.get('term');
      MAIN.concat(MORE).concat([['util']]).forEach(function (s) { var x = form.elements[s[0]]; if (x) o[s[0]] = +x.value; });
      o.utilIncluded = form.elements.utilIncluded.checked;
      return o;
    }
    function setVal(k, v) { var x = form.elements[k]; if (x) x.value = v; }
    function sync(o) { // push state into controls (presets, model or county changes)
      ['model', 'county', 'term'].forEach(function (k) { form.querySelectorAll('[name="' + k + '"]').forEach(function (r) { r.checked = String(r.value) === String(o[k]); }); });
      MAIN.concat(MORE).concat([['util']]).forEach(function (s) { setVal(s[0], o[s[0]]); });
      form.elements.utilIncluded.checked = o.utilIncluded;
      form.elements.zip.value = o.zip || '';
    }
    var rentInput = form.elements.rent;
    function limits(o) {
      var beds = MODELS[o.model].beds, cap = capGross(AMI, o.county, beds, o.zip), z = zipRent(AMI, o.zip, beds);
      var util = o.utilIncluded ? 0 : o.util;
      return { cap: cap, max: cap ? cap.gross - util : 3000, fmr: z ? z.rent : FMR[o.county][beds], fmrWhere: z ? o.zip : COUNTIES[o.county], util: util };
    }
    // typical rent for these inputs: HUD's rent for the ZIP code when one is given, else the county's
    function typical(o) { var L = limits(o); return Math.floor((o.utilIncluded ? L.fmr : L.fmr - o.util) / 25) * 25; }
    function paint() {
      var o = read(), L = limits(o);
      rentInput.max = Math.floor(L.max / 5) * 5;
      if (o.rent > +rentInput.max) { rentInput.value = rentInput.max; o.rent = +rentInput.max; }   // the browser clamps the slider itself, so compare the rent read before
      form.elements.cash.max = Math.max(60000, o.cost);
      el.querySelector('[data-util-wrap]').hidden = !o.utilIncluded;
      form.querySelectorAll('input[type=range]').forEach(function (x) {
        var p = (x.value - x.min) / (x.max - x.min) * 100;
        x.style.setProperty('--p', p + '%');
        var out = form.querySelector('[data-out="' + x.name + '"]'); if (out) out.textContent = F[x.dataset.fmt](+x.value);
      });
      var m = MODELS[o.model];
      el.querySelector('[data-cost-hint]').textContent = m.name + ' is ' + usd(m.price) + '. With its grill station, awning, steps and slab, plus installation, architect, permits, impact fees and contractor, Sidesuites quotes $120,000–$150,000 for most lots.';
      el.querySelector('[data-rent-hint]').innerHTML = 'Typical in ' + L.fmrWhere + ': <b>' + usd(L.fmr - L.util) + '</b>' + (L.util ? ' + utilities' : '') + '. Sidenet limit: <b>' + usd(L.max) + '</b>' + (L.util ? ' + utilities' : '') + '.';
      state = o;
      draw(model(o), o, L);
    }

    function draw(R, o, L) {
      var m1 = R.month1, keep = m1.profit, back = dur(R.beCash), backEq = dur(R.beEq), y5 = R.at(5), y10 = R.at(10), m = MODELS[o.model];
      var put = R.mostIn > R.cashIn + 1 ? R.mostIn : R.cashIn;
      el.querySelector('[data-hero]').innerHTML = keep >= 0
        ? '<div class="k">You keep each month, year one</div><div class="v num">' + usd(keep) + '</div><p>After the loan payment, property tax, insurance, upkeep' + (o.fee ? ', empty weeks and the Sidenet fee' : ' and empty weeks') + '. That’s <b>' + usd(R.years[0].profit) + '</b> in your first year, on <b>' + usd(put) + '</b> from your pocket.</p>'
        : '<div class="k">You add each month, year one</div><div class="v num neg">' + usd(-keep) + '</div><p>At this rent the costs are higher than the rent for now. A rent closer to the typical <b>' + usd(L.fmr - L.util) + '</b>, a longer loan or more cash up front turns it around. Rent rises each year and the loan payment doesn’t, so it gets better with time.</p>';
      el.querySelector('[data-tiles]').innerHTML =
        tile('Your money back', back || 'Not in ' + R.horizon + ' years', back ? 'after the renter moves in. You put in ' + usd(R.cashIn) + ': ' + usd(Math.min(o.cash, o.cost)) + ' cash' + (o.build && R.loan ? ' + ' + o.build + ' loan payment' + (o.build > 1 ? 's' : '') + ' while it’s built' : '') + '.' + (R.mostIn > R.cashIn + 1 ? ' The early months add ' + usd(R.mostIn - R.cashIn) + ' more.' : '') : 'At this rent the cash never comes back. Try a higher rent or a longer loan.') +
        tile('Counting the loan you pay down', backEq || 'Not in ' + R.horizon + ' years', 'Each payment also pays down the loan. That part is yours: it’s equity in your home.') +
        tile('Profit per year', usd(R.years[0].profit), 'Year 5: <b>' + usd(y5.profit) + '</b> · Year 10: <b>' + usd(y10.profit) + '</b>' + (R.loan ? '<br>Once the loan is paid off (year ' + (R.paidOffYear + 1) + '): <b>' + usd(R.freeYear.profit) + '</b>' : '')) +
        tile('Ahead after 10 years', usd(y10.equity), (y10.cash >= 0 ? usd(y10.cash) + ' in cash beyond the ' + usd(R.cashIn) + ' you put in' : 'Cash is still ' + usd(-y10.cash) + ' short of what you put in') + ', plus ' + usd(y10.equity - y10.cash) + ' of loan paid down.', y10.equity < 0);
      bar(el.querySelector('[data-bar]'), m1, o);
      chart(el.querySelector('[data-chart]'), R);
      el.querySelector('[data-pill]').innerHTML = '<span><small>' + (keep >= 0 ? 'You keep' : 'You add') + '</small><b class="num">' + usd(Math.abs(keep)) + '<small>/mo</small></b></span><span><small>Money back</small><b class="num">' + (back || 'Not yet') + '</b></span>';
      table(el.querySelector('[data-table]'), R);
      notes(el.querySelector('[data-notes]'), R, o, L, m);
      clearTimeout(paint.t);
      paint.t = setTimeout(function () { el.querySelector('[data-live]').textContent = (keep >= 0 ? 'You keep ' + usd(keep) + ' a month in year one.' : 'You add ' + usd(-keep) + ' a month in year one.') + (back ? ' Your money is back ' + back + ' after the renter moves in.' : ''); }, 600);
    }
    function tile(k, v, s, warn) { return '<div class="rc-tile"><div class="k">' + k + '</div><div class="v num' + (warn ? ' neg' : '') + '">' + v + '</div><p>' + s + '</p></div>'; }

    function bar(box, m1, o) {
      var parts = [['Loan payment', m1.loan], ['Property tax', m1.tax], ['Insurance', m1.insurance], ['Upkeep and repairs', m1.upkeep]];
      if (o.utilIncluded) parts.push(['Utilities', m1.util]);
      parts.push(['Empty weeks (' + F.pct(o.vacancy) + ')', m1.empty]);
      if (o.fee) parts.push(['Sidenet fee (' + o.fee + '%)', m1.fee]);
      var cost = parts.reduce(function (s, p) { return s + p[1]; }, 0), keep = m1.rent - cost, total = Math.max(m1.rent, cost);
      var segs = parts.map(function (p) { return '<i style="flex-grow:' + (p[1] / total).toFixed(4) + '" title="' + esc(p[0]) + ' ' + usd(p[1]) + '"></i>'; }).join('') + (keep > 0 ? '<i class="keep" style="flex-grow:' + (keep / total).toFixed(4) + '" title="You keep ' + usd(keep) + '"></i>' : '');
      box.innerHTML = '<div class="rc-bar" role="img" aria-label="Of ' + usd(m1.rent) + ' rent, ' + parts.map(function (p) { return p[0] + ' ' + usd(p[1]); }).join(', ') + (keep >= 0 ? ', you keep ' + usd(keep) : '; costs are ' + usd(-keep) + ' more than the rent') + '.">' + segs + '</div>' +
        '<dl class="rc-lines"><div class="top"><dt>Rent</dt><dd class="num">' + usd(m1.rent) + '</dd></div>' +
        parts.map(function (p) { return '<div><dt><i></i>' + p[0] + '</dt><dd class="num">−' + usd(p[1]).replace('−', '') + '</dd></div>'; }).join('') +
        '<div class="sum"><dt><i class="keep"></i>' + (keep >= 0 ? 'You keep' : 'You add') + '</dt><dd class="num">' + usd(Math.abs(keep)) + '</dd></div></dl>' +
        '<p class="rc-foot">The renter’s $200 Sidenet perk is paid by Sidesuites, so you get the full rent. Of the ' + usd(m1.loan) + ' loan payment, ' + usd(m1.principal) + ' pays down the loan and stays yours.</p>';
    }

    function nice(v) { var p = Math.pow(10, Math.floor(Math.log10(Math.max(1, Math.abs(v))))), d = v / p; return (d <= 1 ? 1 : d <= 2 ? 2 : d <= 2.5 ? 2.5 : d <= 5 ? 5 : 10) * p; }
    var span = '10';
    function chart(box, R) {
      var W = Math.max(220, box.clientWidth || 600), H = Math.round(Math.min(300, Math.max(210, W * 0.42)));
      var yrs = span === 'all' ? R.horizon : 10;
      var pad = { l: 52, r: 14, t: 14, b: 28 }, pts = R.series.filter(function (p) { return p.year <= yrs; });
      var lo = Math.min(0, Math.min.apply(null, pts.map(function (p) { return p.cash; }))), hi = Math.max(0, Math.max.apply(null, pts.map(function (p) { return p.equity; })));
      var step = nice((hi - lo) / 4), y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
      var X = function (y) { return pad.l + y / yrs * (W - pad.l - pad.r); }, Y = function (v) { return pad.t + (y1 - v) / (y1 - y0 || 1) * (H - pad.t - pad.b); };
      var grid = '', k = function (v) { return v === 0 ? '$0' : (v < 0 ? '−' : '') + '$' + Math.abs(v / 1000).toLocaleString('en-US') + 'k'; };
      for (var v = y0; v <= y1 + 1; v += step) grid += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="' + (Math.abs(v) < 1 ? 'zero' : 'g') + '"/><text x="' + (pad.l - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + k(v) + '</text>';
      var xt = '', every = yrs <= 10 ? (W < 300 ? 5 : W < 420 ? 2 : 1) : (W < 420 ? 10 : 5);
      for (var yr = 0; yr <= yrs; yr += every) xt += '<text x="' + X(yr) + '" y="' + (H - 8) + '" text-anchor="middle">' + (yr ? 'Yr ' + yr : 'Move-in') + '</text>';
      var path = function (key) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.year).toFixed(1) + ' ' + Y(p[key]).toFixed(1); }).join(''); };
      var marks = '';
      if (R.loan && R.payoffRentMonth / 12 <= yrs) {
        var px = X(R.payoffRentMonth / 12);
        marks += '<line class="pay" x1="' + px + '" x2="' + px + '" y1="' + pad.t + '" y2="' + (H - pad.b) + '"/><text class="lbl" x="' + (px - 6) + '" y="' + (pad.t + 12) + '" text-anchor="end">Loan paid off</text>';
      }
      if (R.beCash && R.beCash / 12 <= yrs) {
        var bx = X(R.beCash / 12), by = Y(0);
        marks += '<circle class="be" cx="' + bx + '" cy="' + by + '" r="5"/><text class="lbl" x="' + (bx + 9) + '" y="' + (by + 18) + '">Money back</text>';
      }
      box.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Money over ' + yrs + ' years. After 10 years: ' + usd(R.at(10).cash) + ' cash, ' + usd(R.at(10).equity) + ' counting the loan paid down. After ' + yrs + ' years: ' + usd(pts[pts.length - 1].cash) + ' and ' + usd(pts[pts.length - 1].equity) + '.">' +
        grid + xt + marks + '<path class="l2" d="' + path('equity') + '"/><path class="l1" d="' + path('cash') + '"/>' +
        '<g class="hover" hidden><line class="cross" y1="' + pad.t + '" y2="' + (H - pad.b) + '"/><circle class="d2" r="4"/><circle class="d1" r="4"/></g>' +
        '<rect class="hit" x="' + pad.l + '" y="0" width="' + (W - pad.l - pad.r) + '" height="' + H + '"/></svg><div class="rc-tip" hidden></div>';
      var svg = box.querySelector('svg'), hov = svg.querySelector('.hover'), tip = box.querySelector('.rc-tip');
      var show = function (cx) {
        var yr = Math.max(0, Math.min(yrs, Math.round((cx - pad.l) / (W - pad.l - pad.r) * yrs))), p = pts[yr]; if (!p) return;
        hov.hidden = false; tip.hidden = false;
        hov.querySelector('.cross').setAttribute('x1', X(yr)); hov.querySelector('.cross').setAttribute('x2', X(yr));
        hov.querySelector('.d1').setAttribute('cx', X(yr)); hov.querySelector('.d1').setAttribute('cy', Y(p.cash));
        hov.querySelector('.d2').setAttribute('cx', X(yr)); hov.querySelector('.d2').setAttribute('cy', Y(p.equity));
        tip.innerHTML = '<b>' + (yr ? 'After year ' + yr : 'Move-in day') + '</b><span><i class="s1"></i>Cash <em class="num">' + usd(p.cash) + '</em></span><span><i class="s2"></i>With loan paid down <em class="num">' + usd(p.equity) + '</em></span>';
        var left = X(yr) + 12; if (left + 200 > W) left = X(yr) - 212;
        tip.style.left = Math.max(0, left) + 'px'; tip.style.top = Math.max(0, Y(p.equity) - 30) + 'px';
      };
      var hide = function () { hov.hidden = true; tip.hidden = true; };
      var hit = svg.querySelector('.hit');
      hit.addEventListener('pointermove', function (e) { var b = svg.getBoundingClientRect(); show(e.clientX - b.left); });
      hit.addEventListener('pointerleave', hide);
    }

    function table(box, R) {
      var rows = [1, 2, 3, 5, 10, 15, 20, 25, 30].filter(function (y) { return y <= R.horizon; });
      if (R.loan && rows.indexOf(R.paidOffYear + 1) < 0 && R.paidOffYear + 1 <= R.horizon) rows.push(R.paidOffYear + 1), rows.sort(function (a, b) { return a - b; });
      box.innerHTML = '<table><thead><tr><th scope="col">Year</th><th scope="col">Rent a month</th><th scope="col">Profit that year</th><th scope="col">Cash so far</th><th scope="col">With loan paid down</th></tr></thead><tbody>' +
        rows.map(function (y) { var Y = R.at(y); return '<tr><th scope="row">' + y + '</th><td class="num">' + usd(Y.monthRent) + '</td><td class="num">' + usd(Y.profit) + '</td><td class="num">' + usd(Y.cash) + '</td><td class="num">' + usd(Y.equity) + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<p class="rc-foot">“Cash so far” starts at minus what you put in, so it crosses zero when your money is back.</p>';
    }

    function notes(box, R, o, L, m) {
      var y1 = R.years[0], taxable = y1.rent - y1.empty - y1.fee - y1.tax - y1.insurance - y1.upkeep - y1.util - y1.interest - R.depreciation;
      var cap = L.cap;
      var items = [
        ['The cost', usd(o.cost) + ' all in: ' + m.name + ' (' + usd(m.price) + '), with its grill station, awning, steps and slab, plus installation, architect, permits, impact fees and the contractor. Sidesuites quotes $120,000–$150,000 depending on the lot.'],
        ['The loan', 'You pay ' + usd(Math.min(o.cash, o.cost)) + '. The loan covers the other ' + usd(Math.max(0, o.cost - o.cash)) + (o.closing ? ' plus ' + usd(R.closingCost) + ' of closing costs (' + F.pct(o.closing) + ')' : '') + ': ' + usd(R.loan) + ' at ' + F.pct(o.rate) + ' for ' + o.term + ' years, ' + usd(R.payment) + ' a month. Payments start about a month after closing, so you make about ' + o.build + ' while the Sidesuites ADU is built and permitted. Sidesuites’ lending partner RenoFi lends on your home’s value after the Sidesuites ADU is built; its ADU loans run about 8.5%–11% (2026). A HELOC (7.5%–9.5%) can cost less if you have equity.'],
        ['The rent', 'Typical rent for a ' + m.kind + ' in ' + L.fmrWhere + ' is ' + usd(L.fmr) + ' a month with utilities (HUD Fair Market Rent, FY' + FMR.fy + (cap && cap.byZip ? ', by ZIP code' : '') + ').' + (cap ? ' Sidenet keeps rent plus utilities at or under ' + usd(cap.gross) + ' so renters can afford it: ' + (cap.floored ? '' : 'the lower of ') + '30% of income at ' + cap.pct + '% of the area median (' + usd(cap.byIncome) + ', HUD FY' + cap.fy + ')' + (cap.byZip ? (cap.floored ? '. HUD’s typical rent for ' + cap.zip + ' (' + usd(cap.byZip) + ') is too low to cover a new Sidesuites ADU, so only the income limit applies there' : ' and HUD’s typical rent for ' + cap.zip + ' (' + usd(cap.byZip) + ')') : ' and, once you enter your ZIP code, HUD’s typical rent there') + '.' : '') + ' The renter’s $200 perk is paid by Sidesuites, not you.'],
        ['Empty weeks', F.pct(o.vacancy) + ' of the rent, about ' + Math.round(o.vacancy / 100 * 365) + ' days a year between renters. Sidenet members waiting near you help keep this low.'],
        ['Property tax', F.pct(o.taxPct) + ' of the cost a year: ' + usd(o.cost * o.taxPct / 100) + '. The county adds the Sidesuites ADU to your home’s value at about 60%–80% of what it cost, and Miami-Dade and Broward rates run about 17–22 mills ($17–$22 per $1,000). Your homestead exemption still covers your house; the Sidesuites ADU is taxed at the full rate.'],
        ['Insurance', usd(o.insurance) + ' a year to add the Sidesuites ADU to your policy and cover it as a rental. Florida premiums vary more than anything else here, so get a quote. Homes built to the Florida hurricane code usually earn wind discounts.'],
        ['Upkeep', usd(o.upkeep) + ' a month set aside for repairs and, over the years, a new AC, water heater and appliances.'],
        ['Utilities', o.utilIncluded ? 'Included in the rent: you pay about ' + usd(o.util) + ' a month.' : 'The renter pays them (about ' + usd(o.util) + ' a month), so they’re not your cost. Sidenet subtracts them from the rent limit.'],
        ['Over time', 'Rent rises ' + F.pct(o.rentGrowth) + ' a year and costs ' + F.pct(o.costGrowth) + '. The loan payment never changes, which is why profit grows each year.'],
        ['Income tax', 'Not taken out above. The IRS lets you deduct the loan interest (' + usd(y1.interest) + ' in year one) and depreciation (the cost spread over 27.5 years: about ' + usd(R.depreciation) + ' a year), so year one shows about ' + (taxable >= 0 ? usd(taxable) + ' of taxable profit' : 'a ' + usd(-taxable) + ' loss') + ' on paper. Ask your tax preparer.'],
        ['Not counted', 'What the Sidesuites ADU adds to your home’s value. Appraisers usually count it, but we leave it out so the numbers stay conservative.']
      ];
      box.innerHTML = '<dl>' + items.map(function (i) { return '<div><dt>' + i[0] + '</dt><dd>' + i[1] + '</dd></div>'; }).join('') + '</dl><p class="rc-foot">Estimates to help you plan, not an offer of credit or a promise of rent. Your lender, insurer and the county set the real numbers.</p>';
    }

    form.addEventListener('input', function (e) {
      if (e.target.name === 'zip') {
        var z = read().zip, box = el.querySelector('[data-demand]');
        if (z.length < 5) { box.hidden = true; return; }
        if (!validZip(z)) { box.hidden = true; return; }
        var oz = read(); oz.county = countyOfZip(z); oz.rent = typical(oz); sync(oz);
        if (root.SNDemand) root.SNDemand.fill(box, z);
      }
      if (e.target.name === 'model' || e.target.name === 'county' || e.target.name === 'utilIncluded') {
        var o = read();
        if (e.target.name === 'model') { o.cost = MODELS[o.model].cost; o.util = MODELS[o.model].util; }
        if (e.target.name === 'county' && o.zip && countyOfZip(o.zip) !== o.county) o.zip = '';   // a ZIP code in the other county no longer applies
        o.rent = typical(o);
        sync(o);
      }
      if (e.target.name === 'preset') {
        var p = presets[+e.target.value];
        sync(defaults(p ? p.start : opts.start));
      }
      paint();
    });
    el.querySelectorAll('[data-span]').forEach(function (b) {
      b.addEventListener('click', function () {
        span = b.getAttribute('data-span');
        el.querySelectorAll('[data-span]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        chart(el.querySelector('[data-chart]'), model(state));
      });
    });
    el.querySelector('[data-reset]').addEventListener('click', function () { var sel = form.elements.preset; if (sel) sel.value = ''; sync(defaults(opts.start)); paint(); });
    var rz; root.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (el.isConnected) chart(el.querySelector('[data-chart]'), model(state)); }, 120); });
    paint();
    loadAmi().then(function () { if (el.isConnected) paint(); });
    return { get: function () { return model(state); } };
  }

  api.mount = mount;
  root.SNReturns = api;
})(typeof window !== 'undefined' ? window : globalThis);
