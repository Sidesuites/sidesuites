/* SideNet data layer.
   Every screen talks only to window.SN (the functions at the bottom). Today they run on sample data kept in this
   browser (localStorage), so the app can be clicked through end to end with no real money. To go live, replace the
   bodies of these functions with calls to the real backend (database + Stripe Connect); the screens stay the same.

   Money rules (from the SideNet Plan, Dec 6 2026):
   - The SideNet perk: $200 off rent each month for a renter's first 12 months in a Sidesuite, one perk per home,
     paid by Sidesuites, so the owner still receives full rent.
   - Money flows renter -> SideNet -> owner. SideNet keeps its network fee from the owner's side.
   - NETWORK_FEE is a placeholder until the founder sets the fee. */
(function () {
  var NETWORK_FEE = 0.08;           // placeholder: 8% of rent, charged to the owner
  var PERK = 200, PERK_MONTHS = 12;
  var KEY = 'sidenet.preview.v1';

  function seed() {
    return {
      me: null,
      members: {
        r1: { id: 'r1', role: 'renter', name: 'Ana Morales', email: 'ana@example.com', memberNo: 12, zip: '33135', unitId: 'u1', perkUsed: 2, autopay: false,
              methods: [{ id: 'apple', kind: 'apple', label: 'Apple Pay', sub: 'Visa •• 4242' }, { id: 'bank', kind: 'bank', label: 'Bank account', sub: 'Chase •• 6789 · No fee' }, { id: 'card', kind: 'card', label: 'Debit card', sub: 'Visa •• 4242' }] },
        o1: { id: 'o1', role: 'owner', name: 'Luis Ortega', email: 'luis@example.com', memberNo: 7, zip: '33135', payout: 'Bank of America •• 1180' }
      },
      units: {
        u1: { id: 'u1', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Coral Way', zip: '33135', rent: 1450, ownerId: 'o1', renterId: 'r1', photo: '/img/home/interior-marcos-living-720.webp', label: 'Unit B' },
        u2: { id: 'u2', model: 'The Cesar', kind: 'Studio', sqft: 352, area: 'Little Havana', zip: '33135', rent: 1295, ownerId: 'o1', renterId: null, photo: '/img/home/interior-cesar-dining-720.webp', label: 'Backyard studio', available: 'Feb 1' },
        u3: { id: 'u3', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Westchester', zip: '33155', rent: 1525, ownerId: 'x', renterId: null, photo: '/img/home/sidesuites-door-960.webp', label: 'Yellow door', available: 'Now' },
        u4: { id: 'u4', model: 'The Cesar', kind: 'Studio', sqft: 352, area: 'Hialeah', zip: '33012', rent: 1250, ownerId: 'x', renterId: null, photo: '/img/home/sidesuites-angle-blue-960.webp', label: 'Blue door', available: 'Mar 1' },
        u5: { id: 'u5', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Hollywood', zip: '33020', rent: 1495, ownerId: 'x', renterId: null, photo: '/img/home/sidesuites-angle-red-960.webp', label: 'Red door', available: 'Now' },
        u6: { id: 'u6', model: 'The Cesar', kind: 'Studio', sqft: 352, area: 'North Miami', zip: '33161', rent: 1275, ownerId: 'x', renterId: null, photo: '/img/home/sidesuites-angle-yellow-960.webp', label: 'Corner lot', available: 'Feb 15' }
      },
      payments: [
        { id: 'p1', unitId: 'u1', renterId: 'r1', period: '2026-11', rent: 1450, perk: 200, method: 'Bank account', paidAt: '2026-11-01' },
        { id: 'p2', unitId: 'u1', renterId: 'r1', period: '2026-12', rent: 1450, perk: 200, method: 'Apple Pay', paidAt: '2026-12-01' }
      ],
      repairs: [
        { id: 'q1', unitId: 'u1', renterId: 'r1', area: 'Kitchen', text: 'The sink drains slowly.', status: 'scheduled', createdAt: '2026-12-02', when: 'Tue Dec 9, 9–11am' }
      ],
      waiting: [
        { zip: '33135', budget: '$1,200 to $1,500', when: 'Within 3 months', household: 'Just me' },
        { zip: '33135', budget: 'Under $1,200', when: '3 to 6 months', household: 'Two people' },
        { zip: '33135', budget: '$1,500 to $1,800', when: 'Within 3 months', household: 'Two people' },
        { zip: '33145', budget: '$1,200 to $1,500', when: '6 to 12 months', household: 'Just me' },
        { zip: '33135', budget: '$1,200 to $1,500', when: 'Just looking', household: 'Just me' }
      ],
      requests: []
    };
  }
  var db;
  function load() { try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
  load();
  var later = function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 250); }); };

  // ------------------------------------------------------------ rules
  function nextPeriod(renter) {
    var mine = db.payments.filter(function (p) { return p.renterId === renter.id; }).map(function (p) { return p.period; }).sort();
    var last = mine[mine.length - 1] || '2026-12';
    var y = +last.slice(0, 4), m = +last.slice(5, 7) + 1; if (m > 12) { m = 1; y++; }
    return y + '-' + String(m).padStart(2, '0');
  }
  function bill(renter) {
    var unit = db.units[renter.unitId]; if (!unit) return null;
    var perkLeft = Math.max(0, PERK_MONTHS - renter.perkUsed);
    var perk = perkLeft > 0 ? PERK : 0;
    var period = nextPeriod(renter);
    return { unit: unit, period: period, due: period + '-01', rent: unit.rent, perk: perk, total: unit.rent - perk, perkMonth: perk ? renter.perkUsed + 1 : null, perkLeft: perkLeft };
  }
  function ownerSplit(rent) { var fee = Math.round(rent * NETWORK_FEE); return { rent: rent, fee: fee, net: rent - fee, rate: NETWORK_FEE }; }

  window.SN = {
    PERK: PERK, PERK_MONTHS: PERK_MONTHS, NETWORK_FEE: NETWORK_FEE,
    reset: function () { localStorage.removeItem(KEY); load(); },
    me: function () { return db.me ? db.members[db.me] : null; },
    signIn: function (role) { db.me = role === 'owner' ? 'o1' : 'r1'; save(); return later(window.SN.me()); },
    signOut: function () { db.me = null; save(); },
    unit: function (id) { return db.units[id]; },

    // renter
    bill: function () { return bill(window.SN.me()); },
    pay: function (methodId) {
      var me = window.SN.me(), b = bill(me), m = me.methods.filter(function (x) { return x.id === methodId; })[0];
      var p = { id: 'p' + Date.now(), unitId: b.unit.id, renterId: me.id, period: b.period, rent: b.rent, perk: b.perk, method: m.label, paidAt: new Date().toISOString().slice(0, 10) };
      db.payments.push(p); if (b.perk) me.perkUsed++; save();
      return later(p);
    },
    setAutopay: function (on) { window.SN.me().autopay = !!on; save(); },
    history: function () { var me = window.SN.me(); return db.payments.filter(function (p) { return me.role === 'renter' ? p.renterId === me.id : db.units[p.unitId].ownerId === me.id; }).sort(function (a, b) { return a.paidAt < b.paidAt ? 1 : -1; }); },
    homes: function () { return Object.keys(db.units).map(function (k) { return db.units[k]; }).filter(function (u) { return !u.renterId; }); },
    requestHome: function (unitId) { db.requests.push({ unitId: unitId, renterId: window.SN.me().id, at: new Date().toISOString() }); save(); return later(true); },
    requested: function (unitId) { var me = window.SN.me(); return db.requests.some(function (r) { return r.unitId === unitId && r.renterId === me.id; }); },
    repairs: function () { var me = window.SN.me(); return db.repairs.filter(function (q) { return me.role === 'renter' ? q.renterId === me.id : db.units[q.unitId].ownerId === me.id; }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }); },
    addRepair: function (area, text) { var me = window.SN.me(); var q = { id: 'q' + Date.now(), unitId: me.unitId, renterId: me.id, area: area, text: text, status: 'sent', createdAt: new Date().toISOString().slice(0, 10) }; db.repairs.push(q); save(); return later(q); },

    // owner
    units: function () { var me = window.SN.me(); return Object.keys(db.units).map(function (k) { return db.units[k]; }).filter(function (u) { return u.ownerId === me.id; }); },
    renter: function (id) { return db.members[id]; },
    split: ownerSplit,
    paidThisMonth: function (unitId) { return db.payments.some(function (p) { return p.unitId === unitId && p.period === '2026-12'; }); },
    payouts: function () {
      // the last six months of payouts to this owner (sample history before SideNet data begins)
      var base = [0, 0, 0, 0], hist = window.SN.history();
      var byMonth = { '2026-11': 0, '2026-12': 0 };
      hist.forEach(function (p) { if (byMonth[p.period] != null) byMonth[p.period] += ownerSplit(p.rent).net; });
      var labels = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return labels.map(function (l, i) { return { label: l, amount: i < 4 ? base[i] : byMonth[i === 4 ? '2026-11' : '2026-12'] }; });
    },
    waiting: function (zip) { return db.waiting.filter(function (w) { return w.zip === zip; }); },
    setRepair: function (id, status) { var q = db.repairs.filter(function (x) { return x.id === id; })[0]; if (q) { q.status = status; save(); } return later(q); }
  };
})();
