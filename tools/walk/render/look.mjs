/* The look: how light each shell material is (linear, for light that bounces off it), how finely each is lit, and the day
   outside. Light is in units of 1000 lux. */
export const SHELL_ALBEDO = {
  walnut: [0.108, 0.0575, 0.039], walnut_edge: [0.10, 0.06, 0.04], lvp: [0.41, 0.312, 0.226], felt: [0.70, 0.685, 0.655], ceil_felt: [0.70, 0.685, 0.655],
  stone: [0.445, 0.365, 0.275], ceil: [0.80, 0.78, 0.73], pan: [0.72, 0.72, 0.70], fence: [0.80, 0.80, 0.79], grass: [0.150, 0.160, 0.105], ground_far: [0.17, 0.175, 0.13],
  siding: [0.74, 0.72, 0.67], concrete: [0.32, 0.31, 0.285], cooktop: [0.02, 0.02, 0.02], device: [0.5, 0.5, 0.5]
};
/* inches per texel of the baked light */
export const DENSITY = { lvp: 0.25, pan: 0.3, walnut: 0.42, stone: 0.36, felt: 0.52, ceil_felt: 0.52, ceil: 0.5, butter: 0.5, stainless: 0.5, stainless_b: 0.5, sink: 0.5, appl_white: 0.5, toe: 0.7 };
/* a clear Florida day with a little haze: the sun on a surface facing it, the sky overhead and at the horizon */
export const SOLAR = { sun: [92, 84, 71], zenith: [3.4, 5.0, 8.2], horizon: [9.5, 10.4, 11.4], glow: 9 };
