# Labels of the bridges, the ways up and the canals

The contract between the page (it asks for these labels, `apps/game-iso2/web/js/play/network/paths.ts`) and the pictures
(`works.ts`, `viaduct.ts`, `lines.ts`). Frames NE NW SW SE, like every piece of `WORKS`. A label that has no picture yet falls
back on the one in the last column, so the game always runs.

## The bridges: `bridge_<look>_<part>[_up<n>]`

`_up<n>`: the deck stands n levels (26 sheet px each) over the water or the hollow; none is 0. Known today: 1 to 3. A high
bridge stands at 3 over the highest water under it, so where the river falls the deck is higher: **please draw `_up4` and
`_up5` too** (fallback: `_up3`).

| look | what | from age | roads | rails | fallback |
|---|---|---|---|---|---|
| `wood` | planks (exists) | 2 | yes | yes | - |
| `stone` | stone (exists) | 3 | yes | yes | - |
| `viaduct` | stone arches (exists) | 3 | yes | yes | - |
| `log` | round logs | 1 | yes | no | `wood` |
| `covered` | wood with a roof | 4 | yes | no | `wood` |
| `hump` | hump of stone | 5 | yes | no | `stone` |
| `lattice` | iron lattice | 6 | yes | yes | `viaduct` |
| `steel` | steel arch | 8 | yes | yes | `viaduct` |
| `concrete` | concrete | 9 | yes | yes | `viaduct` |
| `rope` | rope, over a hollow | 1 | earth and planks | no | `wood` |

Parts, as today: `mid` (DIR along the deck), `end` (DIR to the land), `deck` (middle of a wide one, no guard), `side`
(DIR to the open edge), `pillar`, `rail` (the whole tile of a rail bridge, its rails at the level of the banks).
From `_up3` on a **boat passes under**: nothing between the deck and the water across the tile, except the pillars at the two
ends of the tile along the deck. The deck and its pillars come as two pictures when the look can: `bridge_<look>_<part>_up<n>`
(over the boat) and `bridge_<look>_foot_up<n>` (behind it; fallback: nothing).

## The ways up

| label | what | DIR | fallback |
|---|---|---|---|
| `path_<kind>_step`, `_step2` | the steps of a path (exist) | down | - |
| `path_rail_ramp_low`, `_high` (and `erail`) | the slope of a rail (exist) | up | - |
| `ground_fill` | the side of an earth bank (exists) | the open side | - |
| `stairs_wood`, `stairs_stone` | one level of stairs on a path tile beside a high bridge | down | `path_<kind>_step` |
| `ramp_block` | the same for carts, in blocks | down | `path_<kind>_step` |
| `bank_stone` | the side of a bank faced with stone, 1 level | the open side | `ground_fill` |
| `abutment_wood_up<n>`, `abutment_stone_up<n>` | where the bank meets the deck, n = 1 to 5 | to the water | `ground_fill` |
| `ladder_up3` | a ladder from the water to the deck | the open side | nothing |

## The canals

The water is that of the land (`landKind(biome, wet)`). The banks are pieces laid on the WATER tile, so every join (straight,
bend, T, cross, end, meeting a river, 1 to 3 wide) is made of the same three:

| label | what | DIR |
|---|---|---|
| `canal_<bank>_edge` | the bank of one side, over the water by 0 to 1 level | the side of the land |
| `canal_<bank>_out` | the post where two edges of the tile meet | N W S E, as `path_pavement` |
| `canal_<bank>_in` | the corner of land between two open sides | N W S E, as `path_pavement` |

`<bank>`: `earth`, `wood`, `stone`. Fallback of all: `ground_cut_dirt` for an edge, nothing for a corner.
Loose pieces, all optional: `canal_reeds`, `canal_post`, `canal_quay` (DIR to the land), `canal_lock` (DIR along the water),
`water_shade` (the shade of a deck, DIR along the deck), `water_foam` (round a pillar), `water_flow` (4 frames, DIR of the flow).
