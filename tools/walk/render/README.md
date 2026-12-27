# tools/walk/render

Builds what the 3D walkthrough shows: the engine (`walkthrough/app.js`) and the light in every room
(`walkthrough/<unit>/baked/`). The pages stay static files; nothing here runs on the site.

The light is worked out ahead of time by following it from surface to surface: sky and garden through the windows, the
sun's bounces, the ceiling lights and the lamps. The page then only looks it up, which is why it can look like a photo and
still run on a phone. What moves is drawn live: the sun's own beam (sharp shadows), reflections, highlights, the doors.

The rooms, layouts and catalog stay the source: `walkthrough/<unit>/unit.json` and `geo.json` (the shell),
`layout.json` and `styles/<style>.json` (what stands where), `walkthrough/catalog.js`, `decor.js` and
`styles/<style>.js` (the pieces). Nothing here writes to them.

## Which part to rebuild after a change

| Changed | Run |
|---|---|
| `engine/*.js` | `npm run build` |
| A layout, a style, the catalog or a room | `./rebuild.sh <work folder> <unit>:<look>` for each look it is in |
| Walls, windows or ceilings (`unit.json`, `geo.json`) or `packAtlas` in `scene.mjs` | `./rebuild.sh <work folder> <unit>`: every look of that unit, because they share `shell.bin` |
| `textures.py` | `python textures.py ../../../walkthrough/tex <name>` |
| `garden.py`, or the sun or sky in `look.mjs` | `python garden.py ../../../walkthrough/garden front rear leaves`, then every look |

A style that draws a picture of its own (a rug, a painting) also needs that picture's average colour in `PICTURE` in
`finish.mjs`, so that the light bouncing off it has the right colour.

If a layout changes and its look is not baked again, the page still works: a piece that no longer stands where it was
baked is drawn the simple way, with no light of its own.

After any rebuild raise the `?v=` of `walk.css`, `walk.js` and `app.js`, and of the two preloads, in
`walkthrough/one-bedroom/index.html` and `walkthrough/studio/index.html`. They must all carry the same number, because the
engine asks for its own files with it.

## Setting up

Node 20 or later (`npm ci` here), a C++17 compiler with Embree 4 (`libembree-dev` on Debian and Ubuntu), and Python 3
with `numpy`, `Pillow` and `pyoidn` (Intel Open Image Denoise). Only `garden.py` needs Blender's `bpy` module.

```sh
PYTHON=venv/bin/python ./rebuild.sh ~/bake                       # both units, every look
PYTHON=venv/bin/python ./rebuild.sh ~/bake studio:victorian      # one look
GATHER=64 POINTS=192 BOUNCE=48 PASSES=4 PYTHON=venv/bin/python ./rebuild.sh ~/bake studio:victorian   # a quick look
```

A **look** is one interior with its own light: `empty`, `default` (the owner's furniture), `default-flat` (the
one-bedroom's futon folded down) and each style in `walkthrough/styles/index.json`.

## How a look is made

1. `scene.mjs` puts the unit together. It reads the shell, closes what would let light through (`mend`), lays the flat
   pieces out in one light picture (`packAtlas`), builds the furniture and sets the lamps.
   - `mesher.mjs` turns the catalog's parts into detailed shapes; `upholstery.mjs`, `bedding.mjs` and `plants.mjs` take
     over buttoned backs and rolled arms, beds and cushions (cloth that is let fall), and plants.
   - `finish.mjs` says what each material is made of, and `look.mjs` how light each surface is, plus the day outside.
     `TINT` in `finish.mjs` holds the few colours that were taken from the site's own pictures instead of the catalog.
2. `bake.cpp` works out the light: `--gather` rays per texel of wall, `--points` per point of furniture, `--bounce` and
   `--passes` for what surfaces pass on. Direct sunlight is left out of the result, since the page draws it.
3. `maps.py` cleans the light on walls, floors and ceilings (leaks and stray dots at their edges first, then the grain)
   and writes it as four pictures.
4. `pack.mjs` thins the furniture where neither its shape nor its light needs the points, cuts flat faces along the edges
   of the shadows on them, and packs it. `--shell` packs the walls, once per unit, and closes their seams. A change here
   needs no new light: `node pack.mjs <work folder>/<unit>-<look> ../../../walkthrough/<unit>/baked <look>`, then step 5.
5. `uncover.py` gives light back to what the open doors cover. The light is worked out with the inside doors open, so the
   wall behind the sliding bath door (and, in the one-bedroom, the floor under the open bedroom door) comes out black, and
   closing the door would show it. It takes the light from the front of the door. Run on a finished look it changes nothing:
   `python uncover.py ../../../walkthrough <unit>:<look>`.

## The files the page loads

| File | What it holds |
|---|---|
| `baked/shell.bin` | walls, floors and ceilings, with their place in the light pictures |
| `baked/<look>.bin` | furniture, small parts and doors with light at every point, materials, lamps, and a 4 in grid of the light in the room |
| `baked/<look>-day.webp`, `-elec.webp` | light on walls, floors and ceilings: by day, and from the lamps |
| `baked/<look>-m.webp` | how bright the two above can get, block by block (red day, green lamps) |
| `baked/<look>-dir.webp` | which way that light comes from (day in the top half, lamps below) |
| `../tex/*.webp` | surfaces: colour pictures, and reliefs (`-r`: height on the left, tone on the right) |
| `../garden/*.webp` | what each window looks out on, the plants in front of it, and a palm's shadow |

A `.bin` is `SSW1`, the length of a JSON header, the header, then number streams packed by meshoptimizer and deflated
together. Light is in thousands of lux. At a point it is three square roots and a shared power of two:
`E = (rgb / 255)² · 2^(a / 255 · 20 − 14)`. In the pictures it is `E = rgb² · M`, with M from `-m.webp`. `pack.mjs` and
`engine/load.js` are the two ends of this format.

## The engine

`engine/main.js` starts the page and runs its controls, the small plan and the electrical markers. `nav.js` walks,
`world.js` draws, `glsl.js` holds the surface shader, `garden.js` the view outside, `surfaces.js` the shell's materials.

- The settings of the picture (exposure, contrast, colour) are in `LOOK` at the top of `world.js`.
- The brightness follows the view, as a camera's does: half by the light in the rooms ahead, half by how bright the view
  itself is. Windows and lamps do not count. `LOOK.mid` is how bright a view should come out, `LOOK.meter` how firmly.
  `LOOK.porch` is how far the open entry door goes along with the garden's brightness, so that it keeps its yellow.
  `LOOK.max` is as far as it opens by day, `LOOK.maxNight` at night, when every lamp may be off and only the moon is left.
- While anything moves, a frame goes straight to the screen. At rest, sixteen frames, each shifted by part of a pixel,
  are added up for clean edges and soft reflections.
- A machine that cannot keep up while walking first loses the floor's live reflection, then some sharpness. One that cannot
  store fine shades of light does without reflections. Phones start without the floor's.
- `walk.js` and `furn.js` talk to the engine through `window.__wt`. The engine was rebuilt from its published bundle,
  which was all there was of it, and keeps the same names, start-up steps and error messages.
