/* "People want to rent near you": how many Sidenet renters are looking near a ZIP code.
   Shown to owners and buyers on Check My Lot, the owner sign-up page and the returns calculator.

   The count comes from the Sidesuites backend (tools/team-backend, action "sidenet_demand"): renters who signed up
   in the last 6 months, each email once, who picked this ZIP code or one within 3 miles. canPay (30% of the middle
   renter's pay) comes with it from 3 renters who gave their pay. It is never estimated or padded:
   - if the backend is not connected (js/team-api.js has no URL), nothing is shown;
   - if fewer than SHOW_AT renters are near, nothing is shown (a tiny number helps no one and is easier to trace).
   Usage: SNDemand.fill(element, '33155')   // fills and un-hides the element when there is something to show */
(function () {
  var SHOW_AT = 3;
  var cache = {};
  function count(zip) {
    zip = String(zip || '').trim();
    if (!/^\d{5}$/.test(zip) || !window.SSTeam || !SSTeam.configured()) return Promise.resolve(null);
    if (!cache[zip]) cache[zip] = SSTeam.post('sidenet_demand', { zip: zip }).then(function (j) { return j && j.ok ? j : null; }).catch(function () { return null; });
    return cache[zip];
  }
  function text(d) {
    return '<b>' + d.renters.toLocaleString('en-US') + ' people</b> want to rent a Sidesuites home within ' + d.miles + ' miles of ' + d.zip + '. ' +
      (d.canPay ? 'Their typical budget is <b>$' + d.canPay.toLocaleString('en-US') + ' a month</b> for rent and utilities. ' : '') +
      '<span>Sidenet renters who signed up in the last 6 months' + (d.canPay ? '; the budget is 30% of the middle renter’s pay' : '') + '.</span>';
  }
  function fill(el, zip) {
    if (!el) return Promise.resolve(null);
    el.hidden = true;
    return count(zip).then(function (d) {
      if (d && d.renters >= SHOW_AT) { el.innerHTML = text(d); el.hidden = false; }
      return d;
    });
  }
  window.SNDemand = { count: count, fill: fill, text: text, SHOW_AT: SHOW_AT };
})();
