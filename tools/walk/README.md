# tools/walk

`strip_catalog.py` builds the walkthrough's furniture catalog, `walkthrough/catalog.js`, from the
Furniture Planner's catalog (`shared/catalog.js` in the planner).

The planner's file holds the owner's buying data for every piece: product names, stores, SKUs, prices,
former prices, offers, product links, listed sizes and notes. The 3D walkthrough reads none of it, and this
repository is public, so the published file is the planner's file with those fields (and all comments)
taken out. Sizes, shapes, materials, labels and the catalog's functions are left exactly as they are.

## After the planner's catalog changes

```sh
python3 tools/walk/strip_catalog.py <planner>/shared/catalog.js walkthrough/catalog.js
```

Python 3, standard library only. The script reads its own output back and checks it before writing.
It refuses (exit status 1, nothing written) when the input is not what it expects, for example:

- an item has a field that is in neither its REMOVE nor its KEEP table: add the field to the right table;
- a store name, SKU or link would still be in the output;
- the input has no buying fields at all (it is already a published build).

The same input always gives the same bytes.

## The identity rule

`walkthrough/catalog.js` must equal the script's output for the planner's catalog, byte for byte.
Do not edit `walkthrough/catalog.js` by hand: change the planner's catalog and run the script again.
