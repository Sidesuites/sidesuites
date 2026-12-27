# tools/walk

`strip_catalog.py` builds the walkthrough's furniture catalog, `walkthrough/catalog.js`, from the
Furniture Planner's catalog (`shared/catalog.js` in the planner).

The planner's file holds the owner's buying data for every piece: product names, stores, SKUs, prices,
former prices, offers, product links, listed sizes and notes. The 3D walkthrough reads none of it, and this
repository is public, so the published file is the planner's file with those fields (and all comments)
taken out. Sizes, shapes, materials and the catalog's functions are left exactly as they are.

The planner names some pieces, materials and labels after the product they were drawn from. The published
file gives them plain descriptive names instead (`RENAME` in the script: a bed is `bed_queen_walnut`, a wardrobe
`wardrobe_corner`). The script finds the planner's names by the first 12 hex digits of their SHA-256, so the
repository never spells a product's, maker's or store's name, and the build stays reproducible from the planner's
file alone. The layouts (`walkthrough/*/layout.json`) and `walkthrough/decor.js` use the plain names.

## The picture and the light: `render/`

The engine (`walkthrough/app.js`) and the light in every room (`walkthrough/<unit>/baked/`) are built by the scripts in
[`render/`](render/README.md). **After a change to a layout, a style, the catalog or a room, the light of the looks it is in
has to be worked out again** (`render/rebuild.sh`, about 3 minutes a look on four cores). Until then the page still works, but a piece
that no longer stands where its light was worked out is drawn the simple way.

`entry_window.py`, `felt_*.py`, `flush_ceiling.py` and `kitchen_walls.py` made the present walls and ceilings in `geo.json` and
`unit.json`, which `render/` reads. Their light pictures (`lm_*.png`) are no longer loaded by the page.

## After the planner's catalog changes

```sh
python3 tools/walk/strip_catalog.py <planner>/shared/catalog.js walkthrough/catalog.js
```

Python 3, standard library only. The script reads its own output back and checks it before writing.
It refuses (exit status 1, nothing written) when the input is not what it expects, for example:

- an item has a field that is in neither its REMOVE nor its KEEP table: add the field to the right table;
- a store name, SKU or link would still be in the output;
- a word of the buying fields that is not a plain word (`GENERIC`) would still be part of a name or a string in the
  output: give the piece or material a plain name in `RENAME` (or, if the word is a plain one, add it to `GENERIC`);
- an entry of `RENAME` no longer matches anything in the planner's file, or a new name is already used there;
- the input has no buying fields at all (it is already a published build).

The same input always gives the same bytes.

## The identity rule

`walkthrough/catalog.js` must equal the script's output for the planner's catalog, byte for byte.
Do not edit `walkthrough/catalog.js` by hand: change the planner's catalog and run the script again, then the light (above).

## Interior styles: two checks

The walkthrough offers interior styles (`?style=<id>`, listed in `walkthrough/styles/index.json`). A style is its
pieces, `walkthrough/styles/<style>.js`, and one layout per unit, `walkthrough/<unit>/styles/<style>.json` (the same
format as `<unit>/layout.json`). The furniture is drawn from real products, whose names are kept out of this
repository. Two scripts check a style before it goes in.

### `check_layout.mjs`: the layout keeps to the floor plan

```sh
node tools/walk/check_layout.mjs <studio|one-bedroom> <layout.json> [style .js files...] [--map] [--json] [--door-reach] [--cell=2]
```

Node 18 or later, no packages. It runs `catalog.js`, `decor.js` and the style files in a vm (a layout under
`<unit>/styles/<style>.json` loads `walkthrough/styles/<style>.js` by itself), then checks every item against
`walkthrough/<unit>/unit.json`:

- **ids and types**: ids are there and unique, every type is in the catalog, a `host` is an item of the layout;
- **inside a zone**: the footprint (the catalog's w x d turned by `rot`, a circle for a round piece) lies in one zone box;
- **off the colliders**: no part of the piece (its catalog `solids` when it has them, each with its own heights) overlaps
  a collider whose height range overlaps its own (floor + z to floor + z + h), so a picture may hang over a counter;
- **doors clear**: 2 in clear of both `col_built` and `col_alt` boxes of every door and of the floor a hinged leaf
  sweeps (rugs and flat décor up to 1 in thick excepted). The `reach` of a door in unit.json is not its leaf (70 and
  80 in against leaves of 34.3 and 36 in, and the entry door swings out onto the landing), so the swing is the sector
  of the leaf's length between its two positions; `--door-reach` also checks the circle of radius `reach`;
- **no overlaps**: no two pieces overlap in plan and in height, unless one is hosted (`host`) or flat (rugs, décor),
  a `chair` is tucked under a table with knee room (`knee`), or one is `partOf` the other;
- **30 in path**: a 30 in wide way (15 in kept clear round its middle line) from the entry (unit.json `start`) to each
  zone's `probe` (or a spot within 30 in of it in the same zone) and to the side of each bed, found on a 1 in grid
  (`--cell=2` for 2 in) over the floor inside the walls, off the colliders and off every piece that is not flat or
  hosted and starts lower than 66 in.

It prints PASS or FAIL for each rule with the pieces that break it, and exits 1 when anything fails. `--map` draws the
walking grid (`.` reached from the entry, `:` clear but cut off, `S` the entry, `P` a probe), which shows where a way
is shut. The owner's own layouts (`<unit>/layout.json`) are checked with the décor walk.js puts beside them; where one
of them breaks a rule (a planter or a sideboard a fraction of an inch into a wall, chairs pulled up to a table), the
rule is relaxed for that one item of that one file in the script's `EXCEPT` table, with the reason, and reported as
"allowed". The owner's layouts are never edited to pass.

### `check_names.py`: no product, maker or store name in the repository

```sh
python3 tools/walk/check_names.py [folder or sources-*.json files...] [--all-tools]
```

Python 3, standard library only. The sources of each style (product, brand, retailer, link, listed size, price) live
outside the repository in `sources-<style>.json` files; the script reads every one in the folder given (by default
the folder named by `$SS_SOURCES`, else the interiors scratch folder) and searches `walkthrough/`, `tools/walk/` and
`index.html` (`--all-tools`: all of `tools/`, whose place names can match a product's word) for:

- every word of a `product` that is not a plain word (`GENERIC` and `COMMON` in the script: English, furniture,
  colour, material and style words) and is four letters or longer, case-insensitively and as a whole word (an
  underscore, a hyphen or a change of case is a word break, and accents are ignored, so `xxx_sofa` and `xxxSofa` are
  both found);
- every maker and store (`brand`, `retailer`): a one-word name exactly as the sources write it and in capitals (a name
  that is also a plain word is then found in a sentence or a title, not as the same letters in lower-case code), a
  name of several words as a whole phrase in any case;
- the address of each `url` (such as `x.com`).

Each hit is printed with its file and line; the exit status is 1 when there is one. The words searched for are read
when it runs and are never written into the repository. A plain word wrongly taken as a name goes into `COMMON`; no
maker's or store's name ever goes into either list, and there is no list of exceptions.

### How a style file plugs in

A style file adds its pieces and materials to `SSCatalog.ITEMS` / `SSCatalog.MATS` as `decor.js` does (each id
prefixed with the style's id and `_`; it returns at once when its first id is already there). A style that draws
pictures on canvases registers `window.SSStyleHooks[<style>] = { textures(world, K), release(world) }`; `furn.js` calls
them beside the décor's own (see `SSDecor.textures`), and a material names a picture with `map`. walk.js loads the file
after `catalog.js`, `decor.js` and `furn.js`, fetches the unit's layout, and swaps it in with `__furn.clear()` and
`__furn.apply()`; the owner's décor goes only with the default.
