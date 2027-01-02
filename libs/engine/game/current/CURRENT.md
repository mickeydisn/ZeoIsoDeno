# Current (design)

One electric current for the whole game. It replaces the steam grid (by paths) and the electric grid (by poles in reach).
A QUARTER is fed or not, never one machine. Pure code: no clock, no random, no DOM.

## Who needs, who gives
- Needs: every quarter (`grow_*` build) whose build `age` is `settings.current.from` (5) or more, whatever its family.
  Its need is `settings.current.need[age]`, for the quarter as a whole, whatever its size. Ages 1 to 4 need nothing, nor do
  the mine, harvest and farm quarters (builds of ages 1 and 2), even with late pieces.
- Gives: pieces of workshop quarters whose build has `power: { gives, fuel?, sun? }`. They never need current themselves.
  | Age | Kind > build | Gives | How |
  |---|---|---|---|
  | 4 | `dynamo4` > `winddynamo` | 2 | wind, no fuel, `most: 1`; only in `grow_craft4`; weak: it feeds the first two quarters of age 5, to start |
  | 5 | `engine5` > `steamengine` | 6 | coal, 2 a minute |
  | 6 | `powerplant` > `powerplant` | 20 | coal, 4 a minute |
  | 7 | `solarfarm` > `solarfarm` | 12 | by day only |
- Building and enlarging a quarter never needs current (else nothing could start).

## The network
Nodes: quarters, wire tiles, train track tiles. Joined when:
- two wire tiles are linked (`links`, bits of `Side`, as for the monorail); two track tiles are linked;
- a wire tile and a track tile are the same tile, or a wire tile has a link towards a track tile (track conducts);
- a wire tile is the road tile of the pylon of a quarter;
- its pylon stands on a track tile: no wire is needed there;
- a quarter has a station or a stop (`MonoStation.of`): it is joined to the track of that station.
A joined set is a network: `factor = min(1, given x (1 + chosen "power") / needed)`, the same for all its quarters; 0 with
nothing given. A quarter with its own generator and no line is a network alone.
Fuel burns only while somebody works in a quarter of the network that needs current (or in the generator's own quarter).

## The pylon of a quarter
First decor of a quarter that needs current or holds a generator: free, automatic, put as soon as the quarter touches a
road. It stands on the EDGE between a tile of the quarter and the road tile, so it takes no ground and the generator of
quarters does not know it: `grow.pylon = { x, y, side }` (the road tile, and the side where the quarter is). Prefer the road
that is outside of the quarter (not its own plaza or alleys). If its road goes, it moves to another contact, or is dropped
until there is one. It is a lamp: lit when its network gives something (`quarterLit`, also for a generator quarter that needs nothing), dark
otherwise; lit, it counts as a light at night for `PYLON_LIGHT` (6) tiles.

## Lines
`state.wires?: Record<"x,y", number>` (links). Above roads only (`s.paths`, not belts; bridges and galleries allowed).
Action `{ type: "wire", op: "lay", steps: { key, links }[] } | { type: "wire", op: "erase", tiles: string[] }`.
Everything is checked again when applied: road there, seen (fog), links go both ways (or to a track tile), paid
(`settings.current.line` per new tile), 400 tiles at most. Erase gives the price back like the monorail. Removing a road
removes its wire (same refund). Gate: unlock `settings.current.needs`.
`planWire(s, rules, from, to)` (`from`, `to`: tile keys "x,y"): the way with the fewest new tiles, along the roads and
through wires and track (`wireWay`, from many starts at once; `wireSteps` leaves out what adds nothing); the `links` of a
step are added to those the tile has; `why` is a code of `texts.ts` (`wire_closed`, `wire_bad`, `wire_no_way`, `wire_long`); both ends may be a track tile (then no wire there, only a link).
Posts are not stored: `postAt(s, key)`: each third tile (`(x + y) % 3 === 0`), each bend, branch and end.

## What stops without current (factor f)
| Family | Effect |
|---|---|
| craft, research | pace x f (`paceFactor`), so also schools |
| store | pace of the porters, carters and robots x f; what is stored stays |
| home | at f = 0 nobody new moves in, and it is a lack of comfort; nobody is thrown out |
Arms: powered speed when their quarter is fed, by the crank otherwise. Belts other than the strap: fed when one end is at most
2 tiles from a fed quarter or a live wire.

The comfort lack of a home with no current is `no_current`: it costs what `settings.quarters.lacks` gives that id
(nothing while the rules have none: `rules/quarters.ts` must list it first).

## Settings
`settings.current = { from: 5, need: { "5": 1, "6": 2, "7": 3 }, needs: "premier_courant", line: [{ id: "wood", n: 1 }] }`.
Absent: no current in the game, everything works.

## Modules and signatures
```ts
// network.ts   groups, kept until wires, track, stations, pylons or generators change
currentNets(s, rules): CurrentNet[]                       // { quarters: number[]; wires: string[]; track: string[]; given; needed; factor }
netOf(s, rules, quarterId); gensOf(s, rules, net)        // and hasCurrent, needOf, givesOf, re-exported by current.ts
// texts.ts: CURRENT_TEXTS (merged into `say`, rules.ts)
// current.ts
hasCurrent(rules): boolean;  needOf(rules, quarter): number;  givesOf(s, rules, part): number   // now
currentFactor(s, rules, p): number                        // of the quarter of p (or p itself); 1 when it needs nothing
currentWhy(s, rules, p): Why | null                       // "no_power" | "power_low" { n }
quarterLit(s, rules, quarter): boolean;  currentAt(s, rules, at): number   // belts
liveWires(s, rules): Set<string>                          // wire tiles of a network that gives
stepCurrent(c, dt): void                                  // burns fuel, puts and moves pylons
// wires.ts
planWire(s, rules, from, to): { steps: WireStep[] } | { why: string };  wireWay(s, rules, froms, goals); wireSteps(s, way, wired?)  wireAction(c, a): Why | null
dropWire(c, key): void;  postAt(s, key): boolean;  cleanWires(raw)
```
