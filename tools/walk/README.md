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
Do not edit `walkthrough/catalog.js` by hand: change the planner's catalog and run the script again.
