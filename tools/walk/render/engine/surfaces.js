/* What the surfaces of the shell are made of, on top of unit.json's colours: a picture (a file in walkthrough/tex, and how
   many inches one copy covers), a fine relief (file, inches, how strong its slopes and its tones are), and corrections.
   Furniture brings its own table with its look (mats in <look>.bin); its reliefs are the same files. */
export const SHELL = {
  walnut: { map: 'walnut', tile: [192, 96], tex: 'wood', stile: [11, 44], n: 0.5, tone: 0.22, r: 0.40, rv: -0.25, e: 0.8 },
  lvp: { map: 'oak', tile: [96, 96], tex: 'oak', stile: [96, 96], n: 1.0, tone: 0, r: 0.46, rv: 0, e: 0.85, mirror: true },
  felt: { c: '#f1eee7', tex: 'felt', stile: [24, 24], n: 1.6, tone: 0.55, r: 1, e: 0 },
  ceil_felt: { c: '#f1eee7', tex: 'felt', stile: [24, 24], n: 1.6, tone: 0.55, r: 1, e: 0 },
  stone: { map: 'stone', tile: [48, 48], tex: 'stone', stile: [48, 48], n: 1.5, tone: 0, r: 0.86, e: 0.6 },
  ceil: { c: '#ece6da', tex: 'plaster', stile: [30, 30], n: 0.25, tone: 0.04, r: 0.9, e: 0.3 },
  pan: { map: 'pan', tile: [24, 24], tex: 'pan', stile: [24, 24], n: 0.8, tone: 0, r: 0.5, e: 1 },
  butter: { c: '#f4e8b9', tex: 'plaster', stile: [22, 22], n: 0.1, tone: 0.02, r: 0.36, e: 1 },
  stainless: { c: '#dcdad6', tex: 'brushed', stile: [16, 8], n: 0.06, tone: 0.05, r: 0.34, e: 1 }, stainless_b: { c: '#dedcd8', tex: 'brushed', stile: [16, 8], n: 0.06, tone: 0.05, r: 0.31, e: 1 }, sink: { c: '#d2d0cc', tex: 'brushed', stile: [16, 8], n: 0.06, tone: 0.05, r: 0.343, e: 1 },
  siding: { e: 0.4 }, concrete: { tex: 'plaster', stile: [36, 36], n: 0.6, tone: 0.2, e: 0.3 }, toe: { r: 0.6, e: 0.6 }, appl_white: { r: 0.22, e: 1 }, porcelain: { r: 0.08, e: 1 }, trim: { r: 0.4, e: 0.8 }, winframe: { r: 0.35, e: 1 }, fixture: { r: 0.4, e: 1 }, walnut_edge: { r: 0.45, e: 0.8 }
};
/* how strongly each relief shows on furniture: slopes, tones, and how much its tone changes the roughness */
export const RELIEF = {
  wood: [0.55, 0.62, -0.25], linen: [0.9, 0.34, 0], weave: [1.0, 0.36, 0], tweed: [1.15, 0.55, 0], boucle: [1.7, 0.42, 0], velvet: [0.5, 0.3, 0], cotton: [0.55, 0.12, 0], fleece: [1.5, 0.4, 0], rug: [1.5, 0.5, 0], leather: [0.85, 0.28, -0.5], hide: [0.7, 0.25, 0],
  plaster: [0.5, 0.18, 0], marble: [0, 0.5, 0], cast: [0.7, 0.3, 0.3], brushed: [0.16, 0.05, 0], leaf: [0.8, 0.5, 0.2], leaflet: [0.5, 0.45, 0.1], blade: [0.4, 0.75, 0], bark: [1.3, 0.6, 0], soil: [1.5, 0.7, 0], felt: [1.4, 0.5, 0]
};
