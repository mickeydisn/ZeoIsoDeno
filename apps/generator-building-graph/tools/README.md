# Building recipe tools

| Task or file | What it does |
|---|---|
| `deno task building:recipes` | compiles and audits every named layout of the catalogue (exit code 1 on failure) |
| `deno task building:looks` | same script with `--write --seeds 0`: writes `iso-config/building-config/` |
| `deno task building:matrix` | writes the all-pairs recipe matrix to `../.agent/MATRIX.md` with its pass rates |
| `agent-tools/pictures/banana3/contact.py` | numbered contact sheet of the `img/asset-opti/banana3` tiles |
| `agent-tools/pictures/banana3/silhouette.py` | finds how each row is turned (`keyR`) by matching its silhouette to a known row |

Catalogue (data): `iso-config/generator-building-recipe/`; engine:
`libs/engine/generator/building/recipe/`. A new layout is one short recipe in the
catalogue, then `building:recipes` to check it.
