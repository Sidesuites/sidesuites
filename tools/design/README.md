# Design one: the colorway tool at /design/

The page lets a visitor pick the colours of the Sidesuites one-bedroom (no porch) on a 3D model they can spin and
zoom. The landing page links to it from its "Design one" button.

## What can be changed, and to what

Exactly four parts, each from six colours. The data is in `src/data.js`, copied from design basis CW-1/CW-2
(Dec 10, 2026):

| Part | Model materials | Choices |
|---|---|---|
| Walls | `BLDG_body`, `BLDG_trim` (downspouts, joint battens) | the six paints |
| Front door | `BLDG_door` | the six paints |
| Roof | `BLDG_roof` | the six stock standing seam finishes |
| Awning | `BBQ_fabric` | the six awning fabrics, by fabric number |

The six colours, in order: light blue, light green, terracotta, white, mustard, red. Each has a paint, a roof
finish and an awning fabric. The awning maker is not named on the site; only the fabric numbers are shown, as in
the CW-1 tool. Mustard's roof (Sierra Tan) is a stand-in, as in CW-2.

The wood-look sections, the black window frames and the charcoal fascia are the same in every colorway and are
not offered.

The twelve presets are the colorways of the photographs in `img/colorways/`: 1 to 5 from CW-2, 6 to 12 added with
CW-3 (Dec 2026). The photo-real view repaints one of the five CW-2 renders (`BASES` in `src/data.js`), because only
those have part masks; colorways 6 to 12 are repainted from the closest of the five, as any other mix is.

## Files

- `src/data.js`: colours, parts, presets, every string (English and Spanish), the small house drawing.
- `src/viewer.js`: the three.js scene: model, lights, ground, orbit (drag, wheel and pinch zoom, double-click to
  fly), views, colour changes, picking.
- `src/main.js`: the page: the panel, the state in the address (`#walls-door-roof-awning`, or `#cw1` to `#cw12`),
  share and save, language, the photo-real view and its button, the fallback picture.
- `src/real.js`: the photo-real view ("Make it photo-real", at the end of the colours): one of the 15 colorway
  renders repainted in the visitor's colours in the browser, from the front corner, from above or from the back
  corner. It needs `../../design/real.json` and `../../img/colorways/masks/` (see "The pictures"). Without WebGL this
  view is the stage; if it cannot load either, the closest colorway's render shows as it is.
- `../../design/index.html`, `../../design/design.css`: the page and its styles.
- `../../design/unit.json`: the model: the One-bedroom model data of the CW-1 colorway tool (boxes as Float32,
  meshes quantized), unchanged.
- `../../design/app.js`: the built bundle. It is committed, because the site is served as static files.

## Build

```
cd tools/design
npm install
npm run build      # writes ../../design/app.js
npm run watch      # rebuilds on save
```

three.js 0.187.0 and esbuild 0.25.12, pinned in `package-lock.json`. three.js is MIT-licensed; its licence notice
is kept at the end of `app.js`.

After a change, raise the `?v=` number on `app.js`, `design.css` and `unit.json` in `design/index.html` (and its
`data-v`, which `real.json` and the masks follow), so browsers fetch the new files.

## The pictures

`tools/colorways/make_images.py` makes the site sizes of the 15 colorway pictures (5 colorways x front, aerial,
back) from the CW-2 finals. They are renders, not photographs, and their alt text says so. On the picture itself
the words "Sidesuites render" stand in one place only, the home page's backyard scene. `tools/colorways/make_cw3.py` makes the sizes of the CW-3 photographs (more
angles of colorways 1 to 5, and colorways 6 to 12, whose front-corner photograph is the fallback picture here when a
browser has no 3D), and they appear on the site's pages, the home's colorway row and the Sidenet app (there is no public photo gallery).

`tools/colorways/make_masks.py` makes what the photo-real view needs from the same finals: a mask per render
(`img/colorways/masks/cw{n}-{angle}.png`, one grayscale strip per part, stacked) and `design/real.json` (what each
colour looks like on each part from each camera). The view keeps each pixel's light and texture and moves its colour
by the difference between the rendered colour and the chosen one (in Oklab). Each part has one colour none of the
five renders wears (red walls, a light green door, the Terra Cotta roof, the Brick awning): its look is estimated
from its swatch, so it is the least exact of the six.
