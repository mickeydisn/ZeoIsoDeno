/** The linked games: the deck each lives on, its ground, and its fence with a gate in and a gate out, on real arenas. */
import { assert, assertEquals } from "@std/assert";
import { deckPack } from "../kits.ts";
import { BASED, basesOf, fits, groundFor, type LinkedGame, surpriseFor } from "../web/js/decks/base.ts";
import { DECK_IDS, DECKS } from "../web/js/decks/decks.ts";
import { fill, goalOf } from "../web/js/decks/fill.ts";
import { kitDecksOf } from "../web/js/decks/ground.ts";
import type { ArenaSave, DeckId } from "../web/js/decks/types.ts";
import { growingFor, walled } from "../web/js/decks/walled.ts";
import type { Kits } from "../web/js/fire/stage.ts";
import { plantOf } from "../web/js/foundry/plant.ts";
import { begin, route } from "../web/js/foundry/track.ts";
import type { Plant } from "../web/js/foundry/types.ts";
import { fieldOf } from "../web/js/rempart/field.ts";
import { townOf } from "../web/js/foyers/town.ts";
import { packArena, type Packed } from "../web/js/pack.ts";

const DIR = new URL("../../../iso-config/asset-voxel-building-kit", import.meta.url).pathname;
async function grown(game: LinkedGame, save: ArenaSave): Promise<Packed> {
  const kits: Kits = {};
  for (const id of kitDecksOf(save.decks)) Object.assign(kits, (await deckPack(id, DIR)).kits);
  const arena = growingFor(game, save), draw = arena.drawings(kits, 0.0015);
  let n = save.seed;
  fill(arena, () => (n = (n * 48271) % 2147483647) / 2147483647, draw, goalOf(save.size!, false), 48);
  return packArena(walled(game, arena, draw), arena.seed, "medium", arena.decks).packed;
}
const apart = (w: number, a: number, b: number) => Math.hypot(a % w - b % w, Math.floor(a / w) - Math.floor(b / w));

Deno.test("each linked game has a deck it lives on: in every surprise, and its ground is that of the place", () => {
  for (const game of Object.keys(BASED) as LinkedGame[]) for (let seed = 1; seed < 40; seed++) {
    const { decks } = surpriseFor(game, seed, DECK_IDS, "normal", seed % 2 ? ["feast3"] : []);
    assert(fits(game, decks) && decks.length >= 3 && decks.length <= 4, `${game} ${seed}: ${decks}`);
  }
  assertEquals([groundFor("rempart", ["haul1", "camp", "fire1"])?.site, groundFor("foyers", ["feast2", "haul1", "fire3"])?.deck, groundFor("foundry", ["fire1", "camp"])], ["camp", "fire3", undefined]);
  assertEquals(basesOf("rempart", ["haul1", "camp", "barrows", "camp"] as DeckId[]), ["camp", "barrows"]);
});

/** A way for a track from a port to another. */
const joined = (p: Plant, from: number, to: number) => { const t = begin(p, { port: from }); return typeof t !== "string" && typeof route(p, t, p.ports[to].cell) !== "string"; };
for (const [game, seed] of [["foundry", 3], ["foundry", 8], ["foyers", 4], ["foyers", 9]] as const) {
  Deno.test(`${game} ${seed}: all is within the fence, what comes in at one gate, what goes out at the other`, async () => {
    const { grid, arena } = await grown(game, { ...surpriseFor(game, seed, DECK_IDS, "normal"), size: "medium" }), [into, off] = arena!.doors!, yard = new Set(arena!.yard);
    assertEquals(arena!.doors!.length, 2);
    let p: Plant, ins: number[], outs: number[];
    if (game === "foundry") {
      const recipe = (id: string, out: string, ...from: string[]) => ({ id, name: id, in: from.map((i) => ({ id: i, n: 1 })), out: [{ id: out, n: 1 }], seconds: 2 });
      p = plantOf(grid, arena!, { items: {}, recipes: { saw: recipe("saw", "plank", "wood"), loom: recipe("loom", "cloth", "fiber"), chair: recipe("chair", "chair", "plank", "cloth") } } as never, seed, 9);
      const of = (kind: string) => p.machines.flatMap((m, i) => m.target === "gate" && m.kind === kind ? [i] : []);
      ins = of("source"), outs = of("goal");
      assert(p.orders.length >= 4, `${p.orders.length} orders`);
    } else {
      const town = townOf(grid, arena!.houses, seed, arena);
      p = town.plant, ins = [p.ports[town.out].m], outs = [p.ports[town.in].m];
      assert(town.stops.length >= 3 && joined(p, town.out, town.in), "no way from gate to gate");
    }
    assert(ins.length && outs.length);
    // (each raw thing has its arch: the first ones in the door, the others side by side along the fence)
    const away = ins.map((m) => apart(grid.w, p.machines[m].cells[0], into[0])).sort((a, b) => a - b);
    assert(away[0] < 4 && away.every((d, i) => d < 6 + 2 * i), `imports ${away.map(Math.round)} tiles from their gate`);
    for (const m of outs) assert(apart(grid.w, p.machines[m].cells[0], off[0]) < 5, "the export is not at its gate");
    for (const port of p.ports) assert(yard.has(port.cell));
    assert(apart(grid.w, into[0], off[0]) < 40, `${DECKS[arena!.decks[0]].name}: gates too far apart`);
  });
}

for (const seed of [3, 8, 14, 34, 35]) {
  Deno.test(`rempart ${seed}: what comes in at the top of the picture, the monsters at its bottom, the ore between them`, async () => {
    const { grid, arena } = await grown("rempart", { ...surpriseFor("rempart", seed, DECK_IDS, "normal"), size: "medium" }), { w } = grid;
    const f = fieldOf({ grid, arena }, ["barrows", "haul1"], seed, 400), at = (m: number) => f.p.machines[m].cells[0], up = (c: number) => c % w + Math.floor(c / w);
    // (up the picture: +x and +y together)
    const high = Math.min(...[f.gate, f.quarry, f.exit].map((m) => up(at(m)))), low = Math.max(...f.heads.map(up));
    assert(high > low + 20, `gates ${high}, monsters ${low}`);
    assert(f.patches.length >= 3, `${f.patches.length} patches`);
    for (const o of f.patches) assert(up(o.core[0]) > low && up(o.core[0]) < Math.max(...[f.gate, f.exit].map((m) => up(at(m)))), "a patch out of the way");
  });
}
