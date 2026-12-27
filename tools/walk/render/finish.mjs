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
  [/(gilt)/, { ...base, tex: 'cast', tile: [5, 5], nrm: 0.12, tone: 0.12 }],
  [/(iron|cast|bronze|brass_old)/, { ...base, tex: 'cast', tile: [6, 6] }],
  [/(steel|zinc|alu$|nickel|brushed)/, { ...base, tex: 'brushed', tile: [8, 8] }],
  [/(ceramic|glaze|milkglass|gloss|lacquer|red_mould|pot)/, { ...base, coat: 0.6 }],
  [/(paper)/, { ...base, tex: 'plaster', tile: [18, 18], two: true }]
];
const WOOD = { ...base, tex: 'wood', tile: [9, 72], ease: 0.05 };
export function finishOf(C, mat) {
  const m = C.MATS[mat] || {}; if (m._fin) return m._fin;
  let f = null; if (/art_(land|still)$/.test(mat)) f = { ...base, tex: 'linen', tile: [4, 4], nrm: 0.5, tone: 0.3 };      /* oil on canvas */
  if (m.kind === 'glow' || m.kind === 'glass' || m.map && !/floral|check|boucle|weave|bedfab|wool|rug|trav|conc|hatch|hide|braid/.test(mat)) f = { ...base };
  for (const [re, fin] of RULES) if (!f && re.test(mat)) f = { ...fin };
  if (!f && (m.wood || m.plyEdge)) f = { ...WOOD };
  if (!f && m.fabric) f = { ...cloth, tex: 'weave', tile: [6, 6] };
  if (!f && m.leather) f = { ...cloth, tex: 'leather', tile: [6, 6], sheen: 0 };
  if (!f) f = { ...base };
  if (m.wood && f.tex !== 'wood') f = { ...WOOD };
  if (f.tex === 'wood') { const n = parseInt((m.color || '#888888').slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255], hi = Math.max(...c), lo = Math.min(...c);      /* paint hides the grain, polish fills it */
    if (hi > 215 && hi - lo < 26) { f.tone = 0.16; f.nrm = 0.45; } else if ((m.rough ?? 0.5) < 0.43) { f.tone = 0.52; f.nrm = 0.15; } else if (hi < 60) f.tone = 0.6; else f.tone = 0.86; }
  Object.defineProperty(m, '_fin', { value: f, enumerable: false });
  return f;
}
/* Colours taken toward the site's own pictures of the styles, where the plain catalogue colour came out too light, too red or
   too yellow once the light was real; scene.mjs puts them in the catalogue it works from, so that the page and the light agree */
export const TINT = {
  victorian_mahogany: '#3f231a', victorian_cherry: '#532d20', victorian_cherry_dk: '#382017', rosewood: '#4b2c1f', victorian_walnut: '#452c1f', victorian_gilt: '#b58c50',
  midcentury_tweed_olive: '#6a6947', midcentury_tweed_olive_dk: '#545339', midcentury_leather_brown: '#4f2b1c', leather_oxblood: '#41161a',
  cabin_armoire: '#3f2719', cabin_armoire_alt: '#362115', cabin_pine: '#543927', cabin_pine_alt: '#4a3222', cabin_slab: '#452b1b', cabin_round: '#4a3121', cabin_ladderwood: '#5d4029', cabin_leather: '#673121', cabin_duvet: '#cabda6',
  brutalist_oak_blk: '#1f1c19', swedish_bedlinen: '#e0d6c4', swedish_birch: '#dcc3a0', japanese_oak: '#cbae8a', japanese_oak_lt: '#c6a982'
};
/* the average colour (linear) of each picture that the furniture code draws, so that the light that bounces off a rug or a
   concrete block has its colour. Measured from the page; a picture that changes a lot needs a new number here */
export const PICTURE = { decor_art_a: [0.517, 0.439, 0.32], decor_art_a2: [0.517, 0.439, 0.32], decor_art_b: [0.601, 0.492, 0.382], decor_cover: [0.707, 0.491, 0.351], fin_cowhide: [0.459, 0.3, 0.225], fin_cane: [0.416, 0.244, 0.07], brutalist_tx_trav: [0.651, 0.558, 0.419], brutalist_tx_conc: [0.364, 0.35, 0.318], brutalist_tx_concdk: [0.187, 0.18, 0.162], brutalist_tx_hatch: [0.578, 0.494, 0.362], brutalist_tx_boucle: [0.698, 0.651, 0.57], brutalist_tx_weave: [0.27, 0.254, 0.227], brutalist_tx_wool: [0.736, 0.677, 0.571], brutalist_tx_art: [0.522, 0.509, 0.474], brutalist_tx_artln: [0.705, 0.697, 0.67], cabin_check: [0.143, 0.03, 0.02], cabin_braid: [0.326, 0.226, 0.137], cabin_hide: [0.142, 0.111, 0.088], cabin_print: [0.171, 0.207, 0.21], cabin_print_s: [0.171, 0.207, 0.21], japanese_art_1: [0.483, 0.505, 0.447], japanese_art_2: [0.465, 0.491, 0.434], japanese_art_3: [0.565, 0.568, 0.501], japanese_ink: [0.685, 0.647, 0.55], japanese_scroll: [0.432, 0.417, 0.307], swedish_print_a: [0.823, 0.752, 0.614], swedish_print_b: [0.793, 0.726, 0.618], victorian_rug_lg: [0.227, 0.094, 0.08], victorian_rug_sm: [0.223, 0.09, 0.078], victorian_art_land: [0.217, 0.218, 0.157], victorian_art_still: [0.096, 0.062, 0.041], victorian_floral: [0.749, 0.658, 0.503] };
/* these styles take the plain colour away once the picture is on; the others leave it as a tint */
export const plainUnder = (mat) => (/^victorian_art_/.test(mat) ? '#cdbca4' /* old varnish */ : /^(cabin|victorian)_/.test(mat) ? '#ffffff' : undefined);
