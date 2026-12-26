/* What each catalogue material is made of. The catalogue gives a colour, a roughness and a few flags; the finish says how
   it is drawn: which surface texture (tex, tiled every `tile` inches), how the light sits on it, and how a part made of
   it is shaped (soft cloth and leather get a crown, creases and piping; hard goods get eased edges). */
const base = { tex: null, tile: [12, 12], nrm: 1, soft: false, crown: 0, wrinkle: 0, piping: 0, ease: 0.045, endGrain: 0.35, step: 1.35, two: false, organic: false, sheen: 0, coat: 0, tone: 1 };
const cloth = { ...base, step: 1.0, soft: true, crown: 0.055, wrinkle: 0.09, piping: 0.13, sheen: 0.5 };
const RULES = [
  /* name pattern, finish */
  [/(^|_)(leaf|blossom)/, { ...base, tex: 'leaf', tile: [6, 6], two: true, organic: true, step: 1.2 }],
  [/(moss)/, { ...base, tex: 'soil', tile: [6, 6], organic: true }],
  [/(soil)/, { ...base, tex: 'soil', tile: [8, 8] }],
  [/(bark|branch|twig|cane_stem|stem$)/, { ...base, tex: 'bark', tile: [8, 8] }],
  [/(velvet)/, { ...cloth, tex: 'velvet', tile: [10, 10], sheen: 1.6 }],
  [/(boucle)/, { ...cloth, tex: 'boucle', tile: [6, 6], piping: 0, sheen: 0.7 }],
  [/(sheepskin)/, { ...cloth, tex: 'fleece', tile: [9, 9], piping: 0, sheen: 1 }],
  [/(tweed|chenille|bedfab)/, { ...cloth, tex: 'tweed', tile: [6, 6] }],
  [/(floral|damask|check|throw|wool$|_wool)/, { ...cloth, tex: 'weave', tile: [6, 6] }],
  [/(duvet|sheet|pillow|mattress|bedlinen)/, { ...cloth, tex: 'cotton', tile: [7, 7], piping: 0.09, crown: 0.05, wrinkle: 0.12, sheen: 0.35 }],
  [/(rug|jute|braid)/, { ...base, tex: 'rug', tile: [5, 5], ease: 0.12, step: 1.5, sheen: 0.4 }],
  [/(hide$|cowhide)/, { ...cloth, tex: 'hide', tile: [8, 8], sheen: 0.4 }],
  [/(rush)/, { ...base, tex: 'rug', tile: [4, 4] }],
  [/(leather|pu_black|oxblood)/, { ...cloth, tex: 'leather', tile: [6, 6], piping: 0.11, crown: 0.05, wrinkle: 0.07, sheen: 0 }],
  [/(linen|canvas|beige|indigo|silk|fabric|cushion|shade$|zinc_cloth)/, { ...cloth, tex: 'linen', tile: [6, 6] }],
  [/(cane$|rattan)/, { ...base, tex: null }],
  [/(marble)/, { ...base, tex: 'marble', tile: [36, 36], coat: 0.5, ease: 0.08 }],
  [/(trav|conc|hatch|stoneware|pot_brown)/, { ...base, tex: 'plaster', tile: [24, 24], ease: 0.08 }],
  [/(iron|cast|bronze|brass_old|gilt)/, { ...base, tex: 'cast', tile: [6, 6] }],
  [/(steel|zinc|alu$|nickel|brushed)/, { ...base, tex: 'brushed', tile: [8, 8] }],
  [/(ceramic|glaze|milkglass|gloss|lacquer|red_mould|pot)/, { ...base, coat: 0.6 }],
  [/(paper)/, { ...base, tex: 'plaster', tile: [18, 18], two: true }]
];
const WOOD = { ...base, tex: 'wood', tile: [9, 72], ease: 0.05 };
export function finishOf(C, mat) {
  const m = C.MATS[mat] || {}; if (m._fin) return m._fin;
  let f = null;
  if (m.kind === 'glow' || m.kind === 'glass' || m.map && !/floral|check|boucle|weave|bedfab|wool|rug|trav|conc|hatch|hide|braid/.test(mat)) f = { ...base };
  for (const [re, fin] of RULES) if (!f && re.test(mat)) f = { ...fin };
  if (!f && (m.wood || m.plyEdge)) f = { ...WOOD };
  if (!f && m.fabric) f = { ...cloth, tex: 'weave', tile: [6, 6] };
  if (!f && m.leather) f = { ...cloth, tex: 'leather', tile: [6, 6], sheen: 0 };
  if (!f) f = { ...base };
  if (m.wood && f.tex !== 'wood') f = { ...WOOD };
  if (f.tex === 'wood') { const n = parseInt((m.color || '#888888').slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255], hi = Math.max(...c), lo = Math.min(...c);      /* paint hides the grain, polish fills it */
    if (hi > 215 && hi - lo < 26) { f.tone = 0.16; f.nrm = 0.45; } else if ((m.rough ?? 0.5) < 0.43) { f.tone = 0.52; f.nrm = 0.35; } else if (hi < 60) f.tone = 0.6; else f.tone = 0.86; }
  Object.defineProperty(m, '_fin', { value: f, enumerable: false });
  return f;
}
/* polished reds, taken toward the browner wood of the site's own pictures; scene.mjs puts them in the catalogue it works from,
   so that the page and the light agree */
export const TINT = { victorian_mahogany: '#43231a', victorian_cherry: '#592c1e', victorian_cherry_dk: '#3d2017', rosewood: '#4e2c1e', victorian_walnut: '#472c1e' };
