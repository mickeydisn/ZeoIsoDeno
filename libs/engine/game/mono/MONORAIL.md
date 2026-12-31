# Monorail (design)

A line of its own, apart from `state.paths`: people walk under it, roads cross it. It is the only train of the game. Pure code: no clock, no random, no DOM.

State: `state.mono?: Mono` (`types.ts`). Rules: `settings.mono?: MonoSettings`. Action: `{ type: "mono" } & MonoOp`.

## Track
- 4 neighbours only, joined by explicit links: two lines side by side do not join. A diagonal is a staircase of turns
  (drawn as a straight diagonal: the line passes through the middle of the tiles' edges).
- `h` is a map level. Above the ground (`h - ground`): **flat tiles 0, 3, 4 or 5; climbs 0 to 4** (`h` = low end).
  0 = on the ground, 3 = `DECK_LEVELS`, the lowest a person walks under. A climb is one level a tile, straight.
  Going up from the ground is three climbs in a row.
- One line per tile: no line over another. 3 links: a switch (any two sides). 4 links: a crossing (straight only).
  Switches and crossings are flat, and never in a station.
- Water: raised only. Buildings, quarters, trees that are cut like for a road: as for a road, except that a raised line
  passes over roads, and a ground line crosses a road at a right angle, both straight and flat: a **level crossing**.
  Laying a road onto a line obeys the same rule. No building or quarter grows on a tile of track or station.
- **The ground moves** (`earth.ts`): a flat line digs or fills up to `EARTH` = 2 levels to stay straight, a climb only digs;
  the slopes beside are eased over 3 tiles. Never under a road, a canal or a bridge end. Undo gives the ground back.
- **Bends**: the planner likes a bend over two tiles or more better than a quarter turn within one tile.
- **In town** (4-tile squares with a building, and those round them) an "auto" line stays up, over the streets when it can:
  a gallery people walk under. Outside, it runs on the ground.
- **Gallery** (`galleryAt`): raised flat track over a road stands on four posts at the corners of the tile (every third
  tile, `(x + y) % 3 === 0`, and every switch). People walk between them.
- **Pylons** are not stored: `pylonAt` says where they stand: raised track, no road under it, every third tile
  (`(x + y) % 3 === 0`) and always under a switch. A pylon and the tiles of a station cannot be walked through.

## Stations
In a quarter of family `store` (kind `station`, 3 by 2), or `mine`, `harvest`, `farm`, `craft` (kind `stop`, 2 by 2), within
`reach` tiles of it, on flat free ground. It brings its line, raised by `DECK_LEVELS`, along j = 0, open at both ends.
It is removed with its quarter. It loads from and unloads to that quarter only (the quarter and its parts), and never
takes what the player keeps there (`keptOf`).
The workers of a mine, a harvest or a farm leave one train load at their post when a line with a train takes it there
(`trainRoom`); what is over is carried by hand, so a late train never stops the work.

**Station of two platforms** (op `station` with `two`, `yard.ts`): two platforms side by side, a crossover in front, a way in
and a way out, one way each, with their signals, all laid at once. The second platform is a station `with` the first, and
goes with it. Stops name the first one only; a train goes to the platform that is free (`platformsOf`). Trains come in by
one line and leave by the other; none turns back on the crossover (`facesSwitch`). `wagons`: the longest train that fits.

## Outposts
A station with `village` (`of: 0`): a `station` beside the outpost of a village (its route open, size 2 or more), within
`reach` tiles of its plot and off it. A train that serves it leaves what the exchanges that are on want; the dock
(`NeighbourState.dock`, `trade/dock.ts`) turns it into what they give, by whole exchanges, under their limit; the train
loads that. While it is served (`rail`, `railRest`) no merchant leaves. The action `tradeLine { id, from }` makes the line
(`MonoLine.trade`) from a station of a storage quarter; there it loads only what the village will take, above what is kept.
The mayor lays no such line.

## Depots
A station of kind `depot` (3 by 2, `of: 0`), on the ground, at least `depotAway` tiles from any quarter. Its line opens at
i = 2 only (side `turn`); the shed covers i = 0 and 1, its door open: a car is seen up to `SEEN`. Trains are built and set there only (wagons, line, stops): they change wagons there, and go back there
when called (`home`), or when they have no line. In it a train stands on no tile: `depot` is set and `tiles` is empty. It
leaves when its way to the first signal is free; if a one-way track keeps it from its stop, it starts with the next stop of
the line it can go to. While it comes out its tail is before the first tile (`at` 1.5, tail
negative), while it goes in its head is past the last one; `inShed(mono, train, s)` says which cars are not seen.

## Lines
`Mono.lines`: a name, a colour, the stops (`orders`). Trains are put on a line; `order` is the stop of the line a train
goes to or serves (`orderOf`). Changing the stops changes them for every train of the line.

A wagon has `PLACES` = 2 places, each for one stack of one thing (`wagonCap` / 2 pieces). `take` says what each place of the train is for,
in order: a thing, or `ANY`; a list shorter than the train starts again (`slots.ts`). A place whose thing is not there stays empty.

## Sections and signals
A signal cuts the line at one edge. A section is what stays joined between signals. A train that comes to a signal
goes on only if it can hold its whole way to the next signal, or to its station: `path` asks that this way is free,
`block` asks that no other train holds any tile of the section. From a station it leaves as at a `path` signal. A train
never stops in the middle of nothing: it holds its way up to a signal or a station. It frees each tile behind its tail.
It does not stop at a signal where its tail would lie on a switch or a crossing: it holds its way up to the next one.
`by` names the train in the way. Trains waiting for each other in a ring are `stuck` after 10 s.
It looks for its way with a price on tiles that others hold; held at a signal it looks again every 5 s; after 45 s it is
`stuck`. A train has an engine at both ends: at a station it may leave by either end; nowhere else does it turn back,
but in a depot: a train that cannot reach its stop by either end goes there to turn round (`turn`).
Trains move in the order of their number.

## Drawing
Order (`apps/game-iso2/web/js/play/network/mono.ts`): rails lie 0.35 tile farther than their tile; a car is drawn at
`depth`, just over the nearest rail it covers, so over all of them and under what stands nearer. Cars have 32 headings
and their slopes. The shed is drawn in parts, sorted before or behind the train. Raised rails are `roof`: who walks there is
drawn under them; rails on the ground are drawn under who walks. The bank of a climb is drawn without its end when nearer ground hides it (`_cachee`, `_cache`).

## Modules
| File | What |
|---|---|
| `types.ts` | the types |
| `net.ts` | reading the track: neighbours, sections, pylons, crossings |
| `shape.ts` | the line inside a tile: which drawing, which way it curves, how long it is |
| `plan.ts` | the route of a new line, drawn by the player |
| `run.ts` | the trains: way, signals, movement |
| `cargo.ts` | loading and unloading |
| `../trade/dock.ts`, `../trade/line.ts` | the dock of an outpost; the line of a trade route |
| `actions.ts` | the player's actions, prices, saves |
| `yard.ts` | the station of two platforms: halls, crossover, ways in and out, signals |
| `way.ts` | the search of a train's way, what the signals let through |
| `earth.ts` | the ground moved under a line or a station |
| `slots.ts` | the places of the wagons and what a stop puts in them |
| `waits.ts` | what waits at a post for the train |
| `look.ts` | what the page asks: is it open, where a station may stand, why not |

Shared signatures (all exported as written):
```ts
// net.ts
DECK_LEVELS = 3; SIDE_STEP: [dx, dy][]            // by Side
opposite(side): Side;  sidesOf(links): Side[];  xyOf(key): [x, y];  nextKey(key, side): string
levelAt(tile, side): number                       // of the line where it leaves by `side`
exits(tile, from: Side): Side[]                   // sides a train come in by `from` may leave by
stationCells(kind, x, y, turn): { x, y, i, j }[]
sections(mono): Map<string, number>               // tile -> section, cached per track and signals object
pylonAt(state, key, ground: number): boolean
crossingAt(state, key, ground: number): boolean   // ground track that a road crosses
// shape.ts
type PieceName = "droite" | "virage" | "diagonale" | "raccord_gauche" | "raccord_droite"
piece(track, key, from: Side, to: Side): { name: PieceName; turn: Side; mirrored: boolean; length: number }
pointOn(track, tiles: string[], s: number): { x, y, z: number; yaw: number; pitch: number }   // s as `MonoTrain.at`; tile centres at whole x, y; z in levels
CAR_SPACE = 1.12                                  // tiles of true length a car takes; an engine at each end
back(track, tiles, at, distance): number          // the `s` that is `distance` of true length behind `at`
tailOf(track, train): number
carOn(track, tiles, at, distance, half): {...}    // a car on its two trucks: what is drawn
// plan.ts
planLine(land: PlanLand, from: XY, to: XY, how: { level: MonoLevel; straight?: boolean }): { steps: MonoStep[] } | { why: string; at?: XY }
planLand(state, rules, view): PlanLand
// run.ts
stepMono(c: Ctx, dt: number): void;  holds(track, train): string[]
orderOf(mono, train): MonoOrder | undefined;  lineOfTrain(mono, train): MonoLine | undefined
headLimit(mono, train): number;  inShed(mono, train, s): boolean
signalFree(mono, key): boolean                    // green or red, for the page
// cargo.ts
quarterStores(c, station): Placed[];  serveMono(c, train, station, order, dt): boolean   // true: ready to go
// actions.ts
monoAction(c: Ctx, op: MonoOp): Why | null;  cleanMono(raw): Mono | undefined;  dropQuarter(state, id): void
// look.ts
depotSpot(state, rules, view, x, y, turn): { level } | Why
monoClosed(state, rules): Why | null;  stationKindFor(rules, placed): StationKind | null
stationSpot(state, rules, view, of, x, y, turn): { kind, level } | Why;  monoTaken(state): Set<string>   // every tile of track and station: nothing is built there; `monoWalls`: those nobody walks through
```
