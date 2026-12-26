# Tech tree graph (`/game-rules-graph/`)

The rules of the game (`iso-config/game-rules/`) as a graph: ages, items, recipes,
buildings, technologies, objectives... and the links between them.

## Open it
`deno task start`, then `/game-rules-graph/`.
Alone: `deno run -A apps/game-rules-graph/serve.ts` (port 8100, `PORT` overrides it).

## Use it
- On load: the buildings of age 1. Tick ages and types at the left (`All` / `None`).
- Three views; `Columns` is the default, then the one last chosen is remembered:
  - **Columns**: one band per age, one column per step, left to right, never wrapped; the links pass under the boxes. What would be too small to read
    is not squeezed: drag to see the rest (`Fit` shows the whole). At rest each box keeps one link through hidden
    nodes, through its most particular material; hover or select for all of them.
  - **Map**: one titled region per age. Inside it, dots sit on a grid: a column per production step, related dots on
    neighbouring rows. `Order by` reorders them. Drag a dot to move it in its region (`Reset layout` puts all back);
    that is only the drawing, nothing is saved.
  - **Live graph**: a force simulation with the same age regions; neighbours follow a dragged dot, double-click
    pins, `Settings` for forces and sizes.
- Hover or click a node: its links come in (blue) and go out (amber), the rest fades.
- **Local graph**: select a node, then `Focus` or key `F`: only it and its neighbours, depth 1-3, whatever the
  filters. `Back` or `Esc` returns.
- **Errors always show** (red halo, list, card). **Warnings are hidden** until the `Warnings (N)` button is pressed
  (remembered): orange halos, their lines and the info issues. Dashed: only a consequence.
- `Problems only` keeps the nodes with a shown problem and their neighbours. Clicking an issue flies to its node.
- `Check tree` runs the analyzer (`libs/engine/game/rulesAnalysis`, tutorial steps included) and says the errors and
  the warning count; it also runs on load.

## The card (right panel)
Picture, French name, type, age, the data's description, key facts with units, the issues of the node, then the related
entries as chips and drawn recipes (`inputs → output`, where, after which research). A click selects that entry (shown
even if the filters hide it, which they do not change); hovering highlights it. Long lists show 8, then `Show all (N)`.
With nothing selected: counts of the shown ages and how to read the graph.

`Open in` (new tab), only when what it points at exists:

| Link | Target |
| --- | --- |
| Edit in Game rules | `/game-rules/#<file>/<section>/<key>` |
| Item icon, goods sprite | Asset Manager, `life_icons` / `life_goods` at the item's row (`#<sheet>@<label>`) |
| Building | Voxel Building `#<model>`, Asset Manager `Single_<model>.png` |
| Harvest source, planet plants | Voxel Environment `#sheet/<sheet>/<label>`, Asset Manager; animals: their sheet |
| Planet | Map Generator `#<map>` |

The painted item icons of the cards (`libs/web/itemIconsData.json`) have no editor, so they have no link.

## Biomes
A card of a harvest source says where it is found: the biomes (colour, how often, highest first), "All biomes"
when every land biome has it, and for `name*` or a whole sheet one row an asset with its picture. Assets a more
precise rule takes are named apart; an asset no biome holds is warned about. Items and planets get short lines.

- Home is the map Iso game 2 plays on (`bois-vallee`); planets use their own map.
- Plants: **real tiles are counted** (a worker; some seconds after the page opens, then kept in the browser):
  one tile in 16 over ±3072 tiles round the start of 8 lands drawn as new games draw them (`lands.ts`);
  planets one in 48. The share is of that biome's tiles. Each biome also says its share of the land and is
  marked `rare` (under 1 %) or `far` (never near the start); one never met is named apart, not listed.
- Ores: share of the deposit squares centred in the biome that get a patch (`deposits` weight and chance).
- What one harvest gives does not depend on the biome. **Towns** do have a yield by biome
  (`biomes[].gives`, `towns.ts`): pieces a minute at level 1, times the level's `mult`. It has its own part
  on the item and harvest cards; those town biomes are not the map's biomes.
- Animals are placed by the game, not by biomes.
- Computation: `libs/engine/generator/map/spread.ts` and `libs/engine/registry/harvestBiomes.ts`.

## Where things live
- `web/model/`: graph, links table, derived links, the card (`card.ts`) and the asset links (`assets.ts`), the map
  (`regions.ts`, `labels.ts`), the simulation (`sim.ts`), the column layout. Pure, tested in `tests/graph_test.ts`.
- `web/details.ts` draws the card.
- Loading: the reading routes of `apps/game-rules` and the asset configs. Run alone, it serves only those
  (no write route).
