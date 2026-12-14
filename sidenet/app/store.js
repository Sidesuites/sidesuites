/* Sidenet data layer.
   Every screen talks only to window.SN (the functions at the bottom). Today they run on sample data kept in this
   browser (localStorage), so the app can be clicked through end to end with no real money. To go live, replace the
   bodies of these functions with calls to the real backend (database + Stripe Connect); the screens stay the same.

   Money rules (from the Sidenet Plan, Dec 6 2026):
   - The Sidenet perk: $200 off rent each month for a renter's first 12 months in a Sidesuites home, one perk per home,
     paid by Sidesuites, so the owner still receives full rent.
   - Money flows renter -> Sidenet -> owner. Sidenet keeps its network fee from the owner's side.
   - NETWORK_FEE is not set yet (the founder has not decided it), so it is null: the app shows no fee and takes none.

   Affordability rule (Dec 7 2026): rent plus utilities stays at or under the lower of
   (a) 30% of income at 80% of area median for the county and bedroom count (HUD income limits), and
   (b) HUD's Small Area Fair Market Rent for the home's ZIP code (what a typical home rents for there).
   Both live in ami-limits.json, kept current by the sidenet-ami-watch GitHub Action. Owners cannot set a rent above
   the cap, and if HUD lowers a cap, renters are charged the cap until the owner sets a new rent.

   Due date: rent is due each month on the day of the month the lease between owner and renter was signed
   (a lease signed Oct 14 is due on the 14th). Paid on or before that day = on time. Short months use their last day.

   Rewards (Dec 7 2026): 1 Sidenet point per $1 of rent paid on time (value of a point: to be set by the founder).
   Invites: $100 off the inviter's next rent when someone they invited signs a Sidenet lease. Paid by Sidesuites,
   like the perk, so the owner still gets full rent.
   Owner invites (Dec 7 2026): when an owner invites someone who then has a Sidesuites ADU installed (final inspection
   passed), the inviter gets $1,000 cash and 12 months with no Sidenet fee, paid by Sidesuites. The reward is for the
   Sidesuites sale only: it does not depend on the new owner listing, renting or financing through Sidenet (Florida
   ch. 475 bars paying unlicensed people for finding renters; RESPA bars paying for loan referrals). Free years from
   more than one install run back to back. A W-9 is collected before the first payout; 1099-MISC at $2,000 a year.
   Credit: renters can opt in to have on-time rent reported to the credit bureaus (through a reporting partner).

   Ratings: renters and owners rate each other, 1 to 5 stars with a comment, once they have shared a paid month.
   Reviews are double-blind (Airbnb style): a review shows once the other person has reviewed back, or after 14 days. */
(function () {
  var NETWORK_FEE = null;           // not set yet: a share of rent, charged to the owner. Null shows and takes no fee.
  var PERK = 200, PERK_MONTHS = 12;
  var INVITE_REWARD = 100, POINTS_PER_DOLLAR = 1;
  var OWNER_INVITE = { cash: 1000, months: 12 };   // per invited owner whose Sidesuites ADU is installed
  var NOW = '2026-12';                             // this month in the preview
  var KEY = 'sidenet.preview.v6';
  var WAIT_MILES = 3, WAIT_DAYS = 180;             // "renters near you": within 3 miles, signed up in the last 6 months
  var ZIPS = null;                                 // zips.json: ZIP code centers, loaded below
  var BLIND_DAYS = 14;
  var AMI = null;   // ami-limits.json, loaded below

  function seed() {
    return {
      me: null,
      members: {
        r1: { id: 'r1', role: 'renter', name: 'Ana Morales', email: 'ana@example.com', memberNo: 12, zip: '33155', unitId: 'u1', perkUsed: 2, autopay: false, creditReporting: false,
              invites: [{ name: 'Carla M.', status: 'leased', at: '2026-11-20', credit: 100, used: false }, { name: 'Diego R.', status: 'joined', at: '2026-12-03' }],
              methods: [{ id: 'apple', kind: 'apple', label: 'Apple Pay', sub: 'Visa •• 4242' }, { id: 'bank', kind: 'bank', label: 'Bank account', sub: 'Chase •• 6789 · No fee' }, { id: 'card', kind: 'card', label: 'Debit card', sub: 'Visa •• 4242' }] },
        o1: { id: 'o1', role: 'owner', name: 'Luis Ortega', email: 'luis@example.com', memberNo: 7, zip: '33155', payout: 'Bank of America •• 1180', since: 2025,
              invites: [{ name: 'Rosa D.', status: 'installed', at: '2026-06-09', installed: '2026-11-18', paid: '2026-11-25' }, { name: 'Tomás V.', status: 'building', at: '2026-10-02' }, { name: 'Kim L.', status: 'joined', at: '2026-12-01' }] },
        x1: { id: 'x1', role: 'owner', name: 'Marta Ruiz', memberNo: 3, since: 2025 },
        x2: { id: 'x2', role: 'owner', name: 'Carlos Peña', memberNo: 9, since: 2026 },
        x3: { id: 'x3', role: 'owner', name: 'Denise Brown', memberNo: 15, since: 2026 },
        x4: { id: 'x4', role: 'owner', name: 'Joel Pierre', memberNo: 21, since: 2026 },
        x5: { id: 'x5', role: 'owner', name: 'Patricia Gómez', memberNo: 24, since: 2026 },
        x6: { id: 'x6', role: 'owner', name: 'Marcus Joseph', memberNo: 30, since: 2026 }
      },
      // Sample homes in ADU-friendly ZIP codes from the heat map ranking (internal/adu-map), each a model the local code
      // allows: unincorporated Miami-Dade and Miami Gardens need 400+ sq ft (the Marcos); Miramar and Pompano Beach
      // allow the Cesar. Rents sit under each home's cap (80% of area median and HUD's typical rent for the ZIP).
      units: {
        u1: { id: 'u1', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Westchester', zip: '33155', rent: 1850, ownerId: 'o1', renterId: 'r1', photo: '/img/interiors/marcos-kitchen-960.webp', label: 'Unit B', lease: { signed: '2026-10-14' }, utilities: { included: true, estimate: 0 }, more: [{ src: '/img/colorways/colorway-7-entry-960.webp', alt: 'The entry end, straight on: a Sidesuites ADU with light green walls, a terracotta front door and a brick awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-7-grill-960.webp', alt: 'The grill station under the awning: a Sidesuites ADU with light green walls and a brick awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-7-side-960.webp', alt: 'The grill side, straight on: a Sidesuites ADU with light green walls and a brick awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-7-lawn-960.webp', alt: 'The grill side from the lawn: a Sidesuites ADU with light green walls and a brick awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-7-rear-960.webp', alt: 'The back corner on the grill side, at golden hour: a Sidesuites ADU with light green walls and a brick awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-7-back-960.webp', alt: 'The back corner on the A/C side: a Sidesuites ADU with light green walls. A Sidesuites render.' }] },
        u2: { id: 'u2', model: 'The Cesar', kind: 'Studio', sqft: 352, area: 'Miramar', zip: '33029', rent: 1575, ownerId: 'o1', renterId: null, photo: '/img/interiors/cesar-japanese-960.webp', label: 'Backyard studio', available: 'Feb 1', utilities: { included: false, estimate: 95, what: 'FPL electric' } },
        u3: { id: 'u3', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Palmetto Estates', zip: '33157', rent: 1795, ownerId: 'x1', renterId: null, photo: '/img/colorways/colorway-3-door-960.webp', label: 'Garden door', available: 'Now', utilities: { included: true, estimate: 0 }, more: [{ src: '/img/colorways/colorway-3-grill-960.webp', alt: 'The grill station under the awning: a Sidesuites ADU with light green walls and a white awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-3-side-960.webp', alt: 'The grill side, straight on: a Sidesuites ADU with light green walls and a white awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-3-lawn-960.webp', alt: 'The grill side from the lawn: a Sidesuites ADU with light green walls and a white awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-3-rear-960.webp', alt: 'The back corner on the grill side, at golden hour: a Sidesuites ADU with light green walls and a white awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-3-back-960.webp', alt: 'The back corner on the A/C side: a Sidesuites ADU with light green walls. A Sidesuites render.' }] },
        u4: { id: 'u4', model: 'The Cesar', kind: 'Studio', sqft: 352, area: 'Pompano Beach', zip: '33064', rent: 1495, ownerId: 'x2', renterId: null, photo: '/img/interiors/cesar-cabin-960.webp', label: 'Garden studio', available: 'Mar 1', utilities: { included: true, estimate: 0 } },
        u5: { id: 'u5', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Olympia Heights', zip: '33165', rent: 1850, ownerId: 'x3', renterId: null, photo: '/img/colorways/colorway-2-door-960.webp', label: 'Red door', available: 'Now', utilities: { included: false, estimate: 110, what: 'FPL electric and water' }, more: [{ src: '/img/colorways/colorway-2-entry-960.webp', alt: 'The entry end, straight on: a Sidesuites ADU with white walls, a red front door and a red awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-2-drone-960.webp', alt: 'From above, over the entry corner: a Sidesuites ADU with white walls, a red front door, a deep red roof and a red awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-2-side-960.webp', alt: 'The grill side, straight on: a Sidesuites ADU with white walls and a red awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-2-lawn-960.webp', alt: 'The grill side from the lawn, at golden hour: a Sidesuites ADU with white walls and a red awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-2-rear-960.webp', alt: 'The back corner on the grill side: a Sidesuites ADU with white walls and a red awning. A Sidesuites render.' }] },
        u6: { id: 'u6', model: 'The Cesar', kind: 'Studio', sqft: 352, area: 'Miramar', zip: '33027', rent: 1450, ownerId: 'x4', renterId: null, photo: '/img/interiors/cesar-classic-960.webp', label: 'Patio studio', available: 'Feb 15', utilities: { included: false, estimate: 85, what: 'FPL electric' } },
        u7: { id: 'u7', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Kendall', zip: '33176', rent: 1895, ownerId: 'x5', renterId: null, photo: '/img/colorways/colorway-6-entry-960.webp', label: 'Pool side', available: 'Now', utilities: { included: true, estimate: 0 }, more: [{ src: '/img/colorways/colorway-6-door-960.webp', alt: 'The front door up close: a Sidesuites ADU with white walls and a light blue front door. A Sidesuites render.' }, { src: '/img/colorways/colorway-6-grill-960.webp', alt: 'The grill station under the awning: a Sidesuites ADU with white walls and an aqua awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-6-side-960.webp', alt: 'The grill side, straight on: a Sidesuites ADU with white walls and an aqua awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-6-lawn-960.webp', alt: 'The grill side from the lawn, at golden hour: a Sidesuites ADU with white walls and an aqua awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-6-rear-960.webp', alt: 'The back corner on the grill side: a Sidesuites ADU with white walls and an aqua awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-6-back-960.webp', alt: 'The back corner on the A/C side: a Sidesuites ADU with white walls. A Sidesuites render.' }] },
        u8: { id: 'u8', model: 'The Marcos', kind: 'One bedroom', sqft: 407, area: 'Miami Gardens', zip: '33056', rent: 1690, ownerId: 'x6', renterId: null, photo: '/img/colorways/colorway-10-front-960.webp', label: 'Corner lot', available: 'Jan 15', utilities: { included: false, estimate: 105, what: 'FPL electric and water' }, more: [{ src: '/img/colorways/colorway-10-door-960.webp', alt: 'The front door up close: a Sidesuites ADU with terracotta walls and a light green front door. A Sidesuites render.' }, { src: '/img/colorways/colorway-10-entry-960.webp', alt: 'The entry end, straight on: a Sidesuites ADU with terracotta walls, a light green front door and a sage awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-10-grill-960.webp', alt: 'The grill station under the awning: a Sidesuites ADU with terracotta walls and a sage awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-10-side-960.webp', alt: 'The grill side, straight on: a Sidesuites ADU with terracotta walls and a sage awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-10-lawn-960.webp', alt: 'The grill side from the lawn, at golden hour: a Sidesuites ADU with terracotta walls and a sage awning. A Sidesuites render.' }, { src: '/img/colorways/colorway-10-back-960.webp', alt: 'The back corner on the A/C side: a Sidesuites ADU with terracotta walls. A Sidesuites render.' }] }
      },
      payments: [
        { id: 'p1', unitId: 'u1', renterId: 'r1', period: '2026-11', rent: 1850, perk: 200, invite: 0, method: 'Bank account', paidAt: '2026-11-10', due: '2026-11-14', points: 1850 },
        { id: 'p2', unitId: 'u1', renterId: 'r1', period: '2026-12', rent: 1850, perk: 200, invite: 0, method: 'Apple Pay', paidAt: '2026-12-01', due: '2026-12-14', points: 1850 }
      ],
      repairs: [
        { id: 'q1', unitId: 'u1', renterId: 'r1', area: 'Kitchen', text: 'The sink drains slowly.', status: 'scheduled', createdAt: '2026-12-02', when: 'Tue Dec 9, 9–11am' }
      ],
      // Renters on the waitlist (preview sample). Owners see the ones within WAIT_MILES who joined in the last WAIT_DAYS.
      waiting: [
        { zip: '33155', budget: '$1,500 to $1,800', when: 'Within 3 months', household: 'Just me', at: '2026-11-28' },
        { zip: '33165', budget: '$1,800 to $2,100', when: 'Within 3 months', household: 'Two people', at: '2026-11-21' },
        { zip: '33144', budget: '$1,500 to $1,800', when: '3 to 6 months', household: 'Two people', at: '2026-11-02' },
        { zip: '33174', budget: '$1,200 to $1,500', when: 'Within 3 months', household: 'Just me', at: '2026-10-19' },
        { zip: '33155', budget: '$1,800 to $2,100', when: 'Just looking', household: 'Just me', at: '2026-10-05' },
        { zip: '33143', budget: '$1,500 to $1,800', when: '6 to 12 months', household: 'Just me', at: '2026-09-14' },
        { zip: '33173', budget: '$1,500 to $1,800', when: 'Within 3 months', household: 'Two people', at: '2026-08-30' },
        { zip: '33175', budget: '$1,200 to $1,500', when: '3 to 6 months', household: 'Just me', at: '2026-04-11' },
        { zip: '33029', budget: '$1,500 to $1,800', when: 'Within 3 months', household: 'Just me', at: '2026-11-30' },
        { zip: '33027', budget: '$1,200 to $1,500', when: '3 to 6 months', household: 'Two people', at: '2026-11-12' },
        { zip: '33025', budget: '$1,500 to $1,800', when: 'Within 3 months', household: 'Just me', at: '2026-10-27' }
      ],
      requests: [],
      threads: [
        { id: 't1', renterId: 'r1', ownerId: 'o1', unitId: 'u1', msgs: [
          { from: 'o1', text: 'Hi Ana, the plumber can come Tuesday 9 to 11am for the sink. Does that work?', at: '2026-12-02T16:10:00', read: true },
          { from: 'r1', text: 'Tuesday works. I\u2019ll leave the side gate open.', at: '2026-12-02T16:24:00', read: true },
          { from: 'o1', text: 'Perfect, thank you. Heads up: the pool service comes Friday morning.', at: '2026-12-05T09:02:00', read: false }
        ] }
      ],
      reviews: [
        { id: 'v1', fromId: 'h1', fromName: 'Sofia L.', toId: 'o1', stars: 5, text: 'Luis fixed the AC the same day I asked. Quiet street, and paying at the door panel is easy.', at: '2026-09-03' },
        { id: 'v2', fromId: 'h2', fromName: 'Kevin T.', toId: 'o1', stars: 5, text: 'Clear about everything from day one. The studio was spotless when I moved in.', at: '2026-06-12' },
        { id: 'v3', fromId: 'h3', fromName: 'Rosa M.', toId: 'o1', stars: 4, text: 'Lovely home. Street parking gets tight after 7pm.', at: '2026-03-20' },
        { id: 'v4', fromId: 'x1', fromName: 'Marta Ruiz', toId: 'r1', stars: 5, text: 'Paid on time every month and left the place better than she found it.', at: '2026-08-30' },
        { id: 'v5', fromId: 'h4', fromName: 'Andre P.', toId: 'x1', stars: 5, text: 'Marta answers fast and keeps the yard beautiful.', at: '2026-07-18' },
        { id: 'v6', fromId: 'h5', fromName: 'Lucia G.', toId: 'x1', stars: 5, text: 'Best place I have rented in Miami.', at: '2026-02-02' },
        { id: 'v7', fromId: 'h6', fromName: 'Tom W.', toId: 'x2', stars: 4, text: 'Good studio, fair owner. Took a few days to fix the shower.', at: '2026-10-05' },
        { id: 'v8', fromId: 'h7', fromName: 'Nadia S.', toId: 'x3', stars: 5, text: 'Denise made moving in simple.', at: '2026-09-21' },
        { id: 'v9', fromId: 'h8', fromName: 'Felix A.', toId: 'x3', stars: 5, text: 'Quiet, bright and close to the beach.', at: '2026-05-14' },
        { id: 'v10', fromId: 'h9', fromName: 'Grace O.', toId: 'x3', stars: 4, text: 'Nice home. Wi-Fi was slow at first, fixed quickly.', at: '2026-04-09' }
      ]
    };
  }
  var db;
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); }
    // a saved preview keeps its own state, but each sample home's picture and name always come from the seed, so a
    // picture that has been replaced on the site (the colorway renders replaced the first photos in Dec 2026) never
    // shows broken or under an old name, and a saved preview gets the listing's other photos (more) too, and a saved preview gets the listing's other photos (more) too, and a saved preview gets the listing's other photos (more) too
    var s = seed();
    if (db && db.units) Object.keys(s.units).forEach(function (id) { if (db.units[id]) { db.units[id].photo = s.units[id].photo; db.units[id].more = s.units[id].more; db.units[id].label = s.units[id].label; } });
  }
  var ready = Promise.all([
    fetch('/sidenet/app/ami-limits.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { AMI = j; }).catch(function () { AMI = null; }),
    fetch('/sidenet/app/zips.json').then(function (r) { return r.json(); }).then(function (j) { ZIPS = j.zips; }).catch(function () { ZIPS = null; })
  ]);
  function milesBetween(a, b) {
    var p = ZIPS && ZIPS[a], q = ZIPS && ZIPS[b]; if (a === b) return 0; if (!p || !q) return Infinity;
    var r = Math.PI / 180, dLat = (q[0] - p[0]) * r, dLon = (q[1] - p[1]) * r;
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.pow(Math.sin(dLon / 2), 2);
    return 2 * 3958.8 * Math.asin(Math.sqrt(h));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
  load();
  var LONGM = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var later = function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 250); }); };

  // ------------------------------------------------------------ affordability (HUD income limits)
  // Broward ZIP codes; every other Sidenet ZIP (330xx to 332xx) is Miami-Dade.
  var BROWARD = /^(3300[49]|3301[9]|3302[0-9]|3306[0-9]|3307[0-9]|333\d\d|3344[12])$/;
  function countyOf(zip) { return BROWARD.test(String(zip)) ? 'broward' : 'miami-dade'; }
  function bedroomsOf(unit) { return unit.kind === 'Studio' ? 0 : unit.kind === 'One bedroom' ? 1 : (unit.bedrooms || 1); }
  function incomeAt(c, pct, persons) {
    var at = function (n) { // income limit for a whole household size n at pct of area median
      var i = Math.min(8, Math.max(1, n)) - 1;
      if (pct === 50) return c.vli50[i];
      if (pct === 80) return c.li80[i];
      return c.vli50[i] * pct / 50;
    };
    var lo = Math.floor(persons), hi = Math.ceil(persons);
    return lo === hi ? at(lo) : (at(lo) + at(hi)) / 2; // 1.5 persons = average of 1 and 2 (HUD method)
  }
  // HUD Small Area Fair Market Rent for a ZIP: rent plus utilities for a typical home there. [efficiency, one bedroom]
  function zipRent(zip, beds, key) {
    var s = AMI && AMI.safmr; if (!s || !AMI.policy.zipLimit) return null;
    var a = s.areas[key], row = a && a.zips[zip];
    if (!row) Object.keys(s.areas).forEach(function (k) { if (!row && s.areas[k].zips[zip]) { row = s.areas[k].zips[zip]; a = s.areas[k]; } });
    var v = (row || (a && a.default) || [])[Math.min(beds, 1)], pct = AMI.policy.zipPercent || 100;
    return v ? { rent: Math.floor(v * pct / 100), hud: v, pct: pct, listed: !!row, fy: s.fiscalYear, source: a.source } : null;
  }
  // The cap: rent + utilities stays at or under the lower of (a) 30% of income at the policy's % of area median and
  // (b) HUD's rent for the ZIP code, when that is at least policy.zipFloor. limit says which one set it: 'income' or 'zip'.
  function capFor(unit) {
    if (!AMI) return null;
    var key = countyOf(unit.zip), c = AMI.counties[key], p = AMI.policy, beds = bedroomsOf(unit);
    var persons = p.personsByBedrooms[String(beds)];
    var income = incomeAt(c, p.amiPercent, persons);
    var byIncome = Math.floor(income * p.rentShareOfIncome / 12);
    var z = zipRent(String(unit.zip), beds, key);
    var floored = !!(z && p.zipFloor && z.rent < p.zipFloor);           // HUD's ZIP rent too low to cover a Sidesuites home: not used
    var gross = z && !floored ? Math.min(byIncome, z.rent) : byIncome;  // rent + utilities may not exceed this
    var util = unit.utilities && !unit.utilities.included ? (unit.utilities.estimate || 0) : 0;
    return { cap: gross - util, gross: gross, byIncome: byIncome, byZip: z ? z.rent : null, limit: z && !floored && z.rent < byIncome ? 'zip' : 'income', floored: floored, floor: p.zipFloor || null, zip: String(unit.zip), zipFy: z ? z.fy : null,
      utilities: util, utilitiesIncluded: !util, utilitiesWhat: unit.utilities && unit.utilities.what, county: c.name, fy: c.fiscalYear, pct: p.amiPercent, persons: persons, bedrooms: beds, income: Math.round(income), source: c.source, zipSource: z ? z.source : null };
  }
  function rentFor(unit) { var c = capFor(unit); return c ? Math.min(unit.rent, c.cap) : unit.rent; }

  // ------------------------------------------------------------ ratings
  function today() { return new Date().toISOString().slice(0, 10); }
  function daysSince(iso) { return Math.floor((Date.now() - Date.parse(iso + 'T12:00:00')) / 864e5); }
  function visible(v) {
    return daysSince(v.at) >= BLIND_DAYS || db.reviews.some(function (w) { return w.fromId === v.toId && w.toId === v.fromId; });
  }
  function rating(id) {
    var list = db.reviews.filter(function (v) { return v.toId === id && visible(v); });
    if (!list.length) return { avg: null, count: 0 };
    return { avg: Math.round(list.reduce(function (s, v) { return s + v.stars; }, 0) / list.length * 10) / 10, count: list.length };
  }
  function sharedPaidMonth(renterId, ownerId) {
    return db.payments.some(function (p) { return p.renterId === renterId && db.units[p.unitId].ownerId === ownerId; });
  }

  // ------------------------------------------------------------ on-time streak
  // Rent is due on the lease-signing day of each month; paid on or before it = on time.
  function dueDay(unit) { return unit && unit.lease ? +unit.lease.signed.slice(8, 10) : 1; }
  function dueDate(unit, period) {
    var y = +period.slice(0, 4), m = +period.slice(5, 7), last = new Date(y, m, 0).getDate();
    return period + '-' + String(Math.min(dueDay(unit), last)).padStart(2, '0');
  }
  function onTime(p) { return p.paidAt <= (p.due || dueDate(db.units[p.unitId], p.period)); }
  function streak(renterId) {
    var list = db.payments.filter(function (p) { return p.renterId === renterId; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; });
    var n = 0; for (var i = 0; i < list.length && onTime(list[i]); i++) n++;
    return { months: n, total: list.length, onTime: list.filter(onTime).length };
  }

  // ------------------------------------------------------------ messages
  var REPLIES = {
    owner: ['Thanks for letting me know. I\u2019ll take care of it.', 'Sounds good!', 'Got it. I\u2019ll send someone this week.', 'Thank you, Ana.'],
    renter: ['Thank you!', 'Works for me.', 'Great, see you then.', 'Got it, thanks Luis.']
  };
  function threadsFor(me) { return db.threads.filter(function (t) { return t.renterId === me.id || t.ownerId === me.id; }); }
  function otherIn(t, me) { return db.members[t.renterId === me.id ? t.ownerId : t.renterId]; }
  function unreadIn(t, me) { return t.msgs.filter(function (m) { return m.from !== me.id && !m.read; }).length; }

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
    var rent = rentFor(unit);
    var credits = (renter.invites || []).filter(function (i) { return i.credit && !i.used; });
    var invite = Math.min(credits.reduce(function (s, i) { return s + i.credit; }, 0), rent - perk);
    return { unit: unit, period: period, due: dueDate(unit, period), rent: rent, perk: perk, invite: invite, inviteCount: credits.length, total: rent - perk - invite, perkMonth: perk ? renter.perkUsed + 1 : null, perkLeft: perkLeft, capped: rent < unit.rent };
  }
  function addMonths(period, n) { var y = +period.slice(0, 4), m = +period.slice(5, 7) - 1 + n; return (y + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0'); }
  // fee-free months an owner has earned from invites: 12 per installed Sidesuites ADU, starting the month after it was
  // installed, run back to back when they overlap
  function freeWindow(owner) {
    var done = ((owner && owner.invites) || []).filter(function (i) { return i.status === 'installed'; }).sort(function (a, b) { return a.installed < b.installed ? -1 : 1; });
    if (!done.length) return null;
    var from = addMonths(done[0].installed.slice(0, 7), 1), end = from;
    done.forEach(function (i) { var start = addMonths(i.installed.slice(0, 7), 1); if (start < end) start = end; end = addMonths(start, OWNER_INVITE.months); });
    return { from: from, to: addMonths(end, -1) };   // inclusive
  }
  function ownerSplit(rent, owner, period) {
    var w = freeWindow(owner), p = period || NOW, free = !!(w && p >= w.from && p <= w.to);
    var rate = NETWORK_FEE || 0, fee = free ? 0 : Math.round(rent * rate);
    return { rent: rent, fee: fee, net: rent - fee, rate: NETWORK_FEE, free: free, freeTo: free ? w.to : null, saved: free ? Math.round(rent * rate) : 0 };
  }
  function ownerOf(unitId) { return db.units[unitId] && db.members[db.units[unitId].ownerId]; }

  window.SN = {
    PERK: PERK, PERK_MONTHS: PERK_MONTHS, NETWORK_FEE: NETWORK_FEE, BLIND_DAYS: BLIND_DAYS, INVITE_REWARD: INVITE_REWARD, OWNER_INVITE: OWNER_INVITE,
    dueDay: function (unit) { return dueDay(unit); },
    points: function () {
      var me = window.SN.me(), list = db.payments.filter(function (p) { return p.renterId === me.id && p.points; });
      return { total: list.reduce(function (s, p) { return s + p.points; }, 0), list: list.slice().sort(function (a, b) { return a.paidAt < b.paidAt ? 1 : -1; }) };
    },
    invites: function () { return window.SN.me().invites || []; },
    setCreditReporting: function (on) { var me = window.SN.me(); me.creditReporting = !!on; if (on && !me.creditSince) me.creditSince = new Date().toISOString().slice(0, 10); save(); },
    ready: ready,
    ami: function () { return AMI; },
    cap: capFor,
    rentFor: rentFor,
    county: function (zip) { return AMI ? AMI.counties[countyOf(zip)].name : ''; },
    // utilities: { included: bool, estimate: monthly $ the renter pays on top of rent when not included }
    setRent: function (unitId, amount, utilities) {
      var u = db.units[unitId], me = window.SN.me(), n = Math.round(+amount);
      if (!u || u.ownerId !== me.id) return Promise.reject(new Error('Not your unit.'));
      if (!(n >= 300)) return Promise.reject(new Error('Enter a monthly rent.'));
      var util = utilities ? { included: !!utilities.included, estimate: utilities.included ? 0 : Math.max(0, Math.round(+utilities.estimate || 0)), what: (u.utilities && u.utilities.what) || 'Utilities' } : u.utilities;
      if (utilities && !utilities.included && !(util.estimate > 0)) return Promise.reject(new Error('Enter what utilities cost a month, or turn on Utilities included.'));
      var c = capFor({ zip: u.zip, kind: u.kind, utilities: util });
      if (c && n > c.cap) return Promise.reject(new Error('The most this home can rent for is $' + c.cap.toLocaleString('en-US') + (c.utilities ? ' plus $' + c.utilities + ' utilities' : ', utilities included') + ': the affordability limit for ' + c.county + '.'));
      u.rent = n; u.utilities = util; save(); return later(u);
    },

    // ratings
    rating: rating,
    reviewsOf: function (id) { return db.reviews.filter(function (v) { return v.toId === id && visible(v); }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }); },
    hiddenFor: function (id) { return db.reviews.filter(function (v) { return v.toId === id && !visible(v); }); },
    myReviewOf: function (id) { var me = window.SN.me(); return db.reviews.filter(function (v) { return v.fromId === me.id && v.toId === id; })[0] || null; },
    canReview: function (id) {
      var me = window.SN.me(), other = db.members[id]; if (!other || other.role === me.role) return false;
      return me.role === 'renter' ? sharedPaidMonth(me.id, id) : sharedPaidMonth(id, me.id);
    },
    review: function (toId, stars, text) {
      var me = window.SN.me(); stars = Math.round(+stars);
      if (!window.SN.canReview(toId)) return Promise.reject(new Error('You can rate someone after a paid month together.'));
      if (!(stars >= 1 && stars <= 5)) return Promise.reject(new Error('Choose 1 to 5 stars.'));
      text = String(text || '').trim().slice(0, 500);
      var v = window.SN.myReviewOf(toId);
      if (v) { v.stars = stars; v.text = text; v.at = today(); }
      else { v = { id: 'v' + Date.now(), fromId: me.id, fromName: me.name, toId: toId, stars: stars, text: text, at: today() }; db.reviews.push(v); }
      save(); return later({ review: v, shown: visible(v) });
    },
    member: function (id) { return db.members[id]; },
    streak: streak,

    // messages
    threads: function () {
      var me = window.SN.me();
      return threadsFor(me).map(function (t) { return { id: t.id, other: otherIn(t, me), unit: db.units[t.unitId], last: t.msgs[t.msgs.length - 1], unread: unreadIn(t, me) }; })
        .sort(function (a, b) { return a.last.at < b.last.at ? 1 : -1; });
    },
    thread: function (id) { var me = window.SN.me(), t = threadsFor(me).filter(function (x) { return x.id === id; })[0]; return t ? { id: t.id, other: otherIn(t, me), unit: db.units[t.unitId], msgs: t.msgs } : null; },
    threadWith: function (otherId) { var me = window.SN.me(); var t = threadsFor(me).filter(function (x) { return x.renterId === otherId || x.ownerId === otherId; })[0]; return t ? t.id : null; },
    unread: function () { var me = window.SN.me(); return me ? threadsFor(me).reduce(function (s, t) { return s + unreadIn(t, me); }, 0) : 0; },
    markRead: function (id) { var me = window.SN.me(); db.threads.forEach(function (t) { if (t.id === id) t.msgs.forEach(function (m) { if (m.from !== me.id) m.read = true; }); }); save(); },
    send: function (id, text) {
      var me = window.SN.me(), t = db.threads.filter(function (x) { return x.id === id; })[0]; text = String(text || '').trim().slice(0, 1000);
      if (!t || !text) return Promise.reject(new Error('Write a message.'));
      t.msgs.push({ from: me.id, text: text, at: new Date().toISOString().slice(0, 19), read: false }); save(); return later(t);
    },
    // Preview only: the other person answers after a moment, so the chat can be tried end to end.
    simulateReply: function (id) {
      var me = window.SN.me(), t = db.threads.filter(function (x) { return x.id === id; })[0], other = otherIn(t, me);
      var pool = REPLIES[other.role], text = pool[t.msgs.length % pool.length];
      return new Promise(function (r) { setTimeout(function () { t.msgs.push({ from: other.id, text: text, at: new Date().toISOString().slice(0, 19), read: false }); save(); r(t); }, 1800); });
    },

    // owner activity feed (newest first)
    activity: function () {
      var me = window.SN.me(), mine = function (unitId) { return db.units[unitId] && db.units[unitId].ownerId === me.id; }, ev = [];
      db.payments.forEach(function (p) { if (mine(p.unitId)) ev.push({ kind: 'pay', at: p.paidAt, title: db.members[p.renterId].name.split(' ')[0] + ' paid ' + LONGM[+p.period.slice(5, 7) - 1] + ' rent', amount: ownerSplit(p.rent, me, p.period).net, sub: onTime(p) ? 'On time · ' + p.method : p.method }); });
      (me.invites || []).forEach(function (i) { if (i.paid) ev.push({ kind: 'reward', at: i.paid, title: 'Invite reward: ' + i.name.split(' ')[0] + '\u2019s Sidesuites ADU is installed', amount: OWNER_INVITE.cash, sub: OWNER_INVITE.months + ' months with no Sidenet fee' }); });
      db.reviews.forEach(function (v) { if (v.toId === me.id && visible(v)) ev.push({ kind: 'review', at: v.at, title: v.fromName + ' rated you ' + v.stars + ' stars', sub: v.text }); });
      db.repairs.forEach(function (q) { if (mine(q.unitId)) ev.push({ kind: 'repair', at: q.createdAt, title: 'Repair request: ' + q.area, sub: q.text }); });
      db.requests.forEach(function (q) { if (mine(q.unitId)) ev.push({ kind: 'request', at: q.at.slice(0, 10), title: 'A renter asked about ' + db.units[q.unitId].model + ' · ' + db.units[q.unitId].label, sub: 'Sidenet member · see Messages' }); });
      return ev.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    },
    reset: function () { localStorage.removeItem(KEY); load(); },
    me: function () { return db.me ? db.members[db.me] : null; },
    signIn: function (role) { db.me = role === 'owner' ? 'o1' : 'r1'; save(); return later(window.SN.me()); },
    signOut: function () { db.me = null; save(); },
    unit: function (id) { return db.units[id]; },

    // renter
    bill: function () { return bill(window.SN.me()); },
    pay: function (methodId) {
      var me = window.SN.me(), b = bill(me), m = me.methods.filter(function (x) { return x.id === methodId; })[0];
      var p = { id: 'p' + Date.now(), unitId: b.unit.id, renterId: me.id, period: b.period, rent: b.rent, perk: b.perk, invite: b.invite, method: m.label, paidAt: new Date().toISOString().slice(0, 10), due: b.due };
      p.points = onTime(p) ? (b.rent) * POINTS_PER_DOLLAR : 0;   // points on the full rent, perk and invite included
      if (b.invite) (me.invites || []).forEach(function (i) { if (i.credit && !i.used) i.used = true; });
      db.payments.push(p); if (b.perk) me.perkUsed++; save();
      return later(p);
    },
    setAutopay: function (on) { window.SN.me().autopay = !!on; save(); },
    history: function () { var me = window.SN.me(); return db.payments.filter(function (p) { return me.role === 'renter' ? p.renterId === me.id : db.units[p.unitId].ownerId === me.id; }).sort(function (a, b) { return a.paidAt < b.paidAt ? 1 : -1; }); },
    homes: function () { return Object.keys(db.units).map(function (k) { return db.units[k]; }).filter(function (u) { return !u.renterId; }); },
    requestHome: function (unitId) {
      var me = window.SN.me(), u = db.units[unitId], at = new Date().toISOString().slice(0, 19);
      db.requests.push({ unitId: unitId, renterId: me.id, at: at });
      var t = { id: 't' + Date.now(), renterId: me.id, ownerId: u.ownerId, unitId: unitId, msgs: [{ from: me.id, text: 'Hi! I\u2019d like to rent your ' + u.model + ' in ' + u.area + '. When could I see it?', at: at, read: false }] };
      db.threads.push(t); save(); return later(t.id);
    },
    requested: function (unitId) { var me = window.SN.me(); return db.requests.some(function (r) { return r.unitId === unitId && r.renterId === me.id; }); },
    repairs: function () { var me = window.SN.me(); return db.repairs.filter(function (q) { return me.role === 'renter' ? q.renterId === me.id : db.units[q.unitId].ownerId === me.id; }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; }); },
    addRepair: function (area, text) { var me = window.SN.me(); var q = { id: 'q' + Date.now(), unitId: me.unitId, renterId: me.id, area: area, text: text, status: 'sent', createdAt: new Date().toISOString().slice(0, 10) }; db.repairs.push(q); save(); return later(q); },

    // owner
    units: function () { var me = window.SN.me(); return Object.keys(db.units).map(function (k) { return db.units[k]; }).filter(function (u) { return u.ownerId === me.id; }); },
    renter: function (id) { return db.members[id]; },
    // what an owner keeps from a rent this month; the invite fee waiver counts only for the signed-in owner's own units
    split: function (unitOrRent) {
      var me = window.SN.me(), unit = typeof unitOrRent === 'object' ? unitOrRent : null;
      var owner = me && me.role === 'owner' && (!unit || unit.ownerId === me.id) ? me : null;
      return ownerSplit(unit ? rentFor(unit) : unitOrRent, owner);
    },
    ownerInvites: function () {
      var me = window.SN.me(), list = me.invites || [], w = freeWindow(me);
      return { list: list, window: w, installed: list.filter(function (i) { return i.status === 'installed'; }).length, cash: list.filter(function (i) { return i.paid; }).length * OWNER_INVITE.cash };
    },
    paidThisMonth: function (unitId) { return db.payments.some(function (p) { return p.unitId === unitId && p.period === '2026-12'; }); },
    payouts: function () {
      // the last six months of payouts to this owner (sample history before Sidenet data begins)
      var base = [0, 0, 0, 0], hist = window.SN.history();
      var byMonth = { '2026-11': 0, '2026-12': 0 };
      hist.forEach(function (p) { if (byMonth[p.period] != null) byMonth[p.period] += ownerSplit(p.rent, ownerOf(p.unitId), p.period).net; });
      var labels = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return labels.map(function (l, i) { return { label: l, amount: i < 4 ? base[i] : byMonth[i === 4 ? '2026-11' : '2026-12'] }; });
    },
    // renters near a ZIP code: within WAIT_MILES, signed up in the last WAIT_DAYS (same rule as the live count)
    waiting: function (zip) {
      return db.waiting.filter(function (w) { return daysSince(w.at) <= WAIT_DAYS && milesBetween(zip, w.zip) <= WAIT_MILES; })
        .map(function (w) { return Object.assign({ miles: Math.round(milesBetween(zip, w.zip) * 10) / 10 }, w); })
        .sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    },
    WAIT_MILES: WAIT_MILES, WAIT_DAYS: WAIT_DAYS,
    setRepair: function (id, status) { var q = db.repairs.filter(function (x) { return x.id === id; })[0]; if (q) { q.status = status; save(); } return later(q); }
  };
})();
