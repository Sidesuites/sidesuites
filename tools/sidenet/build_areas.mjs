// Builds sidenet/rent/areas.json: the renter area map (Miami-Dade and Broward ZIP codes) for /sidenet/.
// Source: the ADU heat map (internal/adu-map/index.html, its "adu-data" block): Census ZCTA shapes, each ZIP code's
// dominant municipality, and that municipality's verdict in the Municipality table (GO / CONDITIONAL / TOO TOUGH).
//   go    = ADUs allowed: Sidesuites can go here          (selectable)
//   maybe = allowed with stricter rules: fewer Sidesuites  (selectable)
//   no    = local rules make backyard homes too hard       (shown, not selectable)
// Run: node tools/sidenet/build_areas.mjs   (rerun after the heat map's data changes)
import fs from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const html = fs.readFileSync(ROOT + 'internal/adu-map/index.html', 'utf8');
const d = JSON.parse(html.match(/<script[^>]*id="adu-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
const centers = JSON.parse(fs.readFileSync(ROOT + 'sidenet/app/zips.json', 'utf8')).zips;
const table = d.sheets['Municipality table'], rules = d.sheets['Scoring rules'];
const slugOf = {}, cityOf = {}; rules.slice(1).forEach(r => { slugOf[r[0]] = r[1]; cityOf[r[1]] = r[0]; });
const verdict = {}; table.slice(1).forEach(r => { verdict[slugOf[r[0]] || r[0]] = String(r[18]).split(/[.:—]/)[0].trim(); });
const STATUS = { 'GO': 'go', 'CONDITIONAL': 'maybe', 'TOO TOUGH': 'no' };

// Plain neighborhood names renters know. Same name twice gets a direction in brackets.
const NAMES = {
  '33010': 'Hialeah (east)', '33012': 'Hialeah', '33013': 'Hialeah (south)', '33014': 'Miami Lakes (east)', '33015': 'Country Club', '33016': 'Miami Lakes (south)', '33018': 'Hialeah Gardens area',
  '33030': 'Redland', '33031': 'Redland (north)', '33032': 'Princeton', '33033': 'Leisure City', '33034': 'Florida City area', '33035': 'Homestead (east)', '33039': 'Homestead Air Base area',
  '33054': 'Opa-locka', '33055': 'Carol City', '33056': 'Miami Gardens', '33101': 'Downtown Miami (post office)', '33109': 'Fisher Island', '33122': 'Airport West',
  '33125': 'Grapeland Heights', '33126': 'Blue Lagoon', '33127': 'Wynwood', '33128': 'Riverside', '33129': 'The Roads', '33130': 'East Little Havana', '33131': 'Brickell', '33132': 'Downtown Miami',
  '33133': 'Coconut Grove', '33134': 'Coral Gables', '33135': 'Little Havana', '33136': 'Overtown', '33137': 'Edgewater', '33138': 'Upper East Side', '33139': 'South Beach', '33140': 'Mid-Beach',
  '33141': 'North Beach', '33142': 'Brownsville', '33143': 'South Miami area', '33144': 'Coral Terrace', '33145': 'Shenandoah', '33146': 'Coral Gables (south)', '33147': 'West Little River',
  '33149': 'Key Biscayne', '33150': 'Little River', '33154': 'Surfside and Bal Harbour', '33155': 'Westchester', '33156': 'Pinecrest', '33157': 'Palmetto Estates', '33158': 'Palmetto Bay',
  '33160': 'Sunny Isles Beach', '33161': 'North Miami', '33162': 'North Miami Beach', '33165': 'Olympia Heights', '33166': 'Medley and Miami Springs area', '33167': 'Pinewood', '33168': 'Westview',
  '33169': 'Miami Gardens (east)', '33170': 'Goulds', '33172': 'Doral', '33173': 'Kendall (Sunset)', '33174': 'Fontainebleau', '33175': 'Tamiami', '33176': 'Kendall', '33177': 'South Miami Heights',
  '33178': 'Doral (north)', '33179': 'Ives Estates', '33180': 'Aventura', '33181': 'North Miami (east)', '33182': 'Tamiami (north)', '33183': 'Kendale Lakes', '33184': 'FIU area',
  '33185': 'Kendale Lakes (west)', '33186': 'Kendall West', '33187': 'Richmond West', '33189': 'Cutler Bay', '33190': 'Cutler Bay (south)', '33193': 'The Crossings', '33194': 'West Kendall', '33196': 'Country Walk',
  '33004': 'Dania Beach', '33009': 'Hallandale Beach', '33019': 'Hollywood Beach', '33020': 'Hollywood', '33021': 'Hollywood (west)', '33023': 'Miramar (east)', '33024': 'Pembroke Pines (east)',
  '33025': 'Miramar', '33026': 'Pembroke Pines', '33027': 'Miramar (west)', '33028': 'Pembroke Pines (west)', '33029': 'Miramar (far west)', '33060': 'Pompano Beach', '33062': 'Pompano Beach (beach)',
  '33063': 'Margate', '33064': 'Pompano Beach (north)', '33065': 'Coral Springs', '33066': 'Coconut Creek', '33067': 'Parkland area', '33068': 'North Lauderdale', '33069': 'Pompano Beach (west)',
  '33071': 'Coral Springs (west)', '33073': 'Coconut Creek (north)', '33076': 'Parkland', '33301': 'Downtown Fort Lauderdale', '33304': 'Victoria Park', '33305': 'Wilton Manors area', '33306': 'Coral Ridge',
  '33308': 'Galt Ocean Mile', '33309': 'Cypress Creek', '33311': 'Fort Lauderdale (northwest)', '33312': 'Riverland', '33313': 'Lauderhill', '33314': 'Davie (east)', '33315': 'Edgewood', '33316': 'Las Olas',
  '33317': 'Plantation', '33319': 'Tamarac (east)', '33321': 'Tamarac', '33322': 'Sunrise', '33323': 'Sunrise (west)', '33324': 'Plantation (west)', '33325': 'Davie', '33326': 'Weston', '33327': 'Weston (north)',
  '33328': 'Davie (south)', '33330': 'Davie (west)', '33331': 'Southwest Ranches', '33332': 'Weston (south)', '33334': 'Oakland Park', '33351': 'Sunrise (north)', '33441': 'Deerfield Beach (east)', '33442': 'Deerfield Beach',
};
// Big place names drawn on the map for orientation, at a ZIP code's center
const LABELS = [['Pompano Beach', '33060'], ['Coral Springs', '33065'], ['Fort Lauderdale', '33311'], ['Weston', '33326'], ['Pembroke Pines', '33026'], ['Hollywood', '33021'], ['Miramar', '33025'],
  ['Miami Gardens', '33056'], ['Hialeah', '33012'], ['Doral', '33172'], ['Downtown', '33132'], ['Miami Beach', '33140'], ['Kendall', '33183'], ['Cutler Bay', '33189'], ['Homestead', '33033']];

const feats = d.geo.zips.features;
let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
const rings = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
feats.forEach(f => rings(f).forEach(poly => poly[0].forEach(([x, y]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); })));
const kx = Math.cos((minY + maxY) / 2 * Math.PI / 180), W = 1000, k = W / ((maxX - minX) * kx), H = Math.ceil((maxY - minY) * k);
const P = ([lon, lat]) => [(lon - minX) * kx * k, (maxY - lat) * k];
function dp(pts, tol) { // Douglas-Peucker
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) { // a closed ring starts and ends on the same point: measure from that point
      const dd = L ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L : Math.hypot(pts[i][0] - x1, pts[i][1] - y1); if (dd > md) { md = dd; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  return pts.filter((_, i) => keep[i]);
}
const area = pts => { let s = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return Math.abs(s / 2); };
const r1 = n => Math.round(n * 10) / 10;
// City names as renters say them
const plainCity = c => c === 'Miami (City)' ? 'Miami' : c.replace(/^Unincorporated (.+)$/, '$1 County');
// Not a place to live: a post-office-box ZIP code and a private island
const SKIP = new Set(['33101']), NOT_HOMES = new Set(['33109']);
// Where a ZIP code's label goes: a point well inside its shape and inside the view, near where people live (the
// ZIP code's center) when there's room there. r = how far that point is from the shape's edge, so the page knows when
// the name fits.
const VB = [340, 20, 660, 1230];
function labelPoint(rs, c) {
  const X0 = VB[0] + 6, Y0 = VB[1] + 6, X1 = VB[0] + VB[2] - 6, Y1 = VB[1] + VB[3] - 6;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  rs.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
  x0 = Math.max(x0, X0); y0 = Math.max(y0, Y0); x1 = Math.min(x1, X1); y1 = Math.min(y1, Y1);
  const inside = (x, y) => { let k = false; rs.forEach(r => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } }); return k; };
  const seg = (px, py, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
  const room = (x, y) => { if (x < X0 || x > X1 || y < Y0 || y > Y1 || !inside(x, y)) return -1; let m = Math.min(x - X0, X1 - x, y - Y0, Y1 - y); rs.forEach(r => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) m = Math.min(m, seg(x, y, r[j], r[i])); }); return m; };
  const score = (x, y, d) => d < 0 ? -1e9 : Math.min(d, 16) - (c ? 0.03 * Math.hypot(x - c[0], y - c[1]) : 0);
  let best = null; if (x0 > x1 || y0 > y1) return null;
  let step = Math.max(x1 - x0, y1 - y0) / 48, bx0 = x0, by0 = y0, bx1 = x1, by1 = y1;
  for (let pass = 0; pass < 4; pass++) {
    for (let x = bx0; x <= bx1 + 1e-9; x += step) for (let y = by0; y <= by1 + 1e-9; y += step) { const d = room(x, y), sc = score(x, y, d); if (d >= 0 && (!best || sc > best.sc)) best = { x, y, d, sc }; }
    if (!best) return null;
    bx0 = best.x - step; bx1 = best.x + step; by0 = best.y - step; by1 = best.y + step; step /= 6;
  }
  return best;
}
const out = feats.filter(f => !SKIP.has(f.properties.zip)).map(f => {
  const pr = f.properties, z = pr.zip, s = NOT_HOMES.has(z) ? 'no' : STATUS[verdict[pr.dominant_slug]] || 'no';
  let path = ''; const kept = [];
  rings(f).forEach(poly => poly.forEach(ring => { const pts = dp(ring.map(P), 0.7); if (pts.length < 4 || area(pts) < 2) return; kept.push(pts); path += 'M' + pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L') + 'Z'; }));
  const center = centers[z] ? P([centers[z][1], centers[z][0]]) : null, lp = labelPoint(kept, center), c = lp ? [lp.x, lp.y] : center;
  if (!NAMES[z]) throw new Error('no name for ' + z);
  return { z, n: NAMES[z], c: pr.county === 'Broward' ? 'B' : 'M', city: plainCity(cityOf[pr.dominant_slug] || ''), s, x: c && r1(c[0]), y: c && r1(c[1]), r: lp ? r1(lp.d) : 0, p: path };
}).sort((a, b) => a.z.localeCompare(b.z));
const byZ = Object.fromEntries(out.map(a => [a.z, a]));
const labels = LABELS.map(([t, z]) => ({ t, x: byZ[z].x, y: byZ[z].y }));
// The view (VB, above): where people live (the Everglades parts of the western and southern ZIP codes are cut off)
const json = { vb: VB, about: 'Renter area map for /sidenet/. Built by tools/sidenet/build_areas.mjs from the ADU heat map (Census ZCTA shapes; each ZIP code rated by its main city\'s ADU rules). s: go = Sidesuites allowed, maybe = allowed with stricter rules, no = too hard today. Coordinates are map units (' + W + ' wide); vb is the view to show (x, y, width, height); an area\'s x, y is a point inside its shape where its label and pin go, r how much room there is around it.', built: new Date().toISOString().slice(0, 10), w: W, h: H, labels, areas: out };
fs.writeFileSync(ROOT + 'sidenet/rent/areas.json', JSON.stringify(json));
console.log('areas', out.length, 'go', out.filter(a => a.s === 'go').length, 'maybe', out.filter(a => a.s === 'maybe').length, 'no', out.filter(a => a.s === 'no').length, 'size', JSON.stringify(json).length, 'w x h', W, H);
