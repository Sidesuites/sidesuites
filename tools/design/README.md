# Design one: the colorway tool at /design/

The page lets a visitor pick the colours of a one-bedroom Sidesuite (no porch) on a 3D model they can spin and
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

The five presets are the CW-2 colorways, the same as the images in `img/colorways/`.

## Files

- `src/data.js`: colours, parts, presets, every string (English and Spanish), the small house drawing.
- `src/viewer.js`: the three.js scene: model, lights, ground, orbit (drag, wheel and pinch zoom, double-click to
  fly), views, colour changes, picking.
- `src/main.js`: the page: the panel, the state in the address (`#walls-door-roof-awning`, or `#cw1` to `#cw5`),
  share and save, language, the fallback picture when WebGL is not there.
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
`data-v`), so browsers fetch the new files.

## The pictures

`tools/colorways/make_images.py` makes the site sizes of the 15 colorway pictures (5 colorways x front, aerial,
back) from the CW-2 finals. They are AI renderings made from the 3D model, not photographs, and every page that
shows one says so on the picture.
