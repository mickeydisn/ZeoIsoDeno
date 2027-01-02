/** The quarters that follow the ground, grown by the real generator on hills, cliffs and shores, with and without a flag. */
import { assert, assertEquals } from "@std/assert";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { familyOf } from "../../generator/building/grow/quarters/quarters.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { faultsOf } from "../../generator/building/tests/quarterChecks.ts";
import type { Ctx } from "../ctx.ts";
import { levelsOf } from "../growing/growing.ts";
import { cutAsk } from "../growing/remove.ts";
import type { GrowAnswer } from "../growing/types.ts";
import { followsGround } from "../quarters/heights.ts";
import type { GameState, Placed } from "../types.ts";
import { rules } from "./growGame.ts";
import { merged, newGrow, unitsOf } from "../growing/lookup.ts";
import { growRoom } from "../growing/room.ts";
import { askOf, type GrowGround } from "../growing/land.ts";
import { fits, takeTiles } from "../growing/parts.ts";

type Land = (x: number, y: number) => number;
const LANDS: Record<string, Land> = {
  flat: () => 3,
  hills: (x, y) => Math.round(4 * Math.sin(x / 8) + 3 * Math.cos(y / 10)),
  // a slope across, with a cliff of seven levels in it
  rocks: (x, y) => Math.round(x / 3 + y / 5) + (x + y > 14 ? 7 : 0),
};
const shore = (x: number, y: number) => y < -14 && x > -4;

/** Grows a quarter `units` pieces large, or as many as find room; each answer is looked at. */
function town(build: string, land: Land, units: number, flag?: { x: number; y: number }, water = shore) {
  const g = rules.builds.find((b) => b.id === build)!.grows!, cfg = normalizeConfig(structuredClone(BUILDINGS[g.config])), { family } = familyOf(cfg)!;
  const p = { id: 1, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: true, progress: 1, input: [], store: [], worker: null, supply: null, grow: newGrow(4321, land(0, 0), 1) } as Placed;
  if (flag) p.grow!.flag = flag;
  const s = { citizens: [], placed: [p], paths: {}, unlocks: rules.unlocks.map((u) => u.id), seed: 1, nextId: 2 } as unknown as GameState;
  const ground: GrowGround = { level: land, water };
  const c = { s, rules, events: [], view: { growLand: () => ground } } as unknown as Ctx;
  const take = (a: GrowAnswer, blocked: string[], what: string) => {
    assert(a.ok, `${what}: ${!a.ok && a.why}`);
    assertEquals(faultsOf(a, family, (x, y) => !blocked.includes(`${x},${y}`)), { steep: [], split: [], doors: [], halves: [] }, what);
    assert(fits(c, p, a), `${what}: refused by the game`);
    if (a.gate !== undefined) p.grow!.gate = a.gate;
    takeTiles(c, p, a);
  };
  const ask = () => {
    const q = askOf(c, p);
    return { q, a: grow(cfg, q) };
  };
  p.grow!.order = { units: [], got: [] };
  const first = ask();
  take(first.a, first.q.blocked, `${build} start`);
  let refused = 0;
  // a stage of the rocket stands on the launch pad, one of each: it is asked only when its place is there
  const placed = (id: string) => {
    const of = g.kinds.find((k) => k.id === id)!.target!, onto = family.kinds[[family.alias?.[of] ?? of].flat()[0]]?.onto;
    const done = unitsOf(p.grow!.done);
    return !onto || (done.includes(onto.kind) && !done.includes(id));
  };
  for (let i = 0; i < units; i++) {
    const next = growRoom(g, p.grow!.done, [], s.unlocks).next.filter(placed), kind = next[(i * 7 + 3) % next.length];
    if (!kind) break;
    p.grow!.order = { units: [{ kind, n: 1 }], got: [] };
    const was = levelsOf(p), { q, a } = ask();
    if (!a.ok || !a.steps.length) { refused++; continue; }
    take(a, q.blocked, `${build} ${i} ${kind}`);
    // the lamps the quarter puts are a unit of their own, before this one (growing.ts)
    const lit = q.units[0]?.lamp ? a.steps.filter((t) => t.unit === 0).length : 0;
    p.grow!.done = merged([...unitsOf(p.grow!.done), ...lit ? [g.kinds.find((k) => k.free)!.id] : [], kind]);
    p.grow!.tiles = [...p.grow!.tiles ?? [], ...lit ? [lit] : [], a.steps.length - lit];
    // what stood keeps its level
    const now = levelsOf(p), built = new Set(q.from!.grown.map(([x, y]) => `${x},${y}`));
    for (const k of built) assertEquals(now.get(k), was.get(k), `${build} ${i} ${k}`);
    if (i % 6 === 0) assertEquals(grow(cfg, q), a, "the same ask, the same answer");
  }
  delete p.grow!.order;
  return { p, s, c, g, cfg, family, ground, take, refused };
}
const all = rules.builds.filter((b) => b.grows && followsGround(b.grows.config)).map((b) => b.id);

for (const build of all) {
  Deno.test(`slopes: ${build} grows on hills and by a cliff, each link walkable, each door level`, () => {
    for (const land of ["hills", "rocks"]) {
      const { p, refused } = town(build, LANDS[land], 14);
      assert(refused <= 2, `${land}: ${refused} pieces had no room`);
      const levels = [...levelsOf(p).values()];
      assert(Math.max(...levels) > Math.min(...levels), `${land}: it follows the ground`);
    }
  });
}

Deno.test("slopes: on flat ground there is no level to keep", () => {
  for (const build of ["grow_home4", "grow_craft5"]) assertEquals(town(build, LANDS.flat, 6).p.grow!.relief, undefined);
});

Deno.test("slopes: a piece taken out leaves a quarter whose links and doors still hold", () => {
  for (const build of ["grow_home4", "grow_craft4", "grow_craft5"]) {
    const t = town(build, LANDS.hills, 10);
    let cut = 0;
    for (const unit of [9, 5, 2]) {
      const ask = cutAsk(t.s, rules, t.ground, t.p, [unit]), a = grow(t.cfg, ask);
      if (!a.ok) continue;
      cut++;
      assertEquals(faultsOf(a, t.family, (x, y) => !ask.blocked.includes(`${x},${y}`)), { steep: [], split: [], doors: [], halves: [] }, `${build} without ${unit}`);
      // the tiles that stay keep their level
      const was = levelsOf(t.p), again = new Set(a.undone!.again), stays = new Set(t.p.grow!.grown.map(([x, y, n]) => `${x},${y},${t.p.grow!.names[n]}`));
      a.grown.forEach(([x, y, n, , ], i) => {
        if (!again.size && stays.has(`${x},${y},${a.names[n]}`)) assertEquals((a.relief?.[i] ?? 0) + t.p.grow!.level, was.get(`${x},${y}`), `${build} without ${unit}: ${x},${y}`);
      });
    }
    assert(cut >= 2, `${build}: ${cut} of three could leave`);
  }
});

Deno.test("flag: the quarter grows toward it, on a slope as on flat ground, and as large", () => {
  const middle = (p: Placed) => p.cells.reduce((a, c) => a + c.x, 0) / p.cells.length;
  for (const build of ["grow_home4", "grow_craft6"]) for (const land of [LANDS.flat, LANDS.hills]) {
    const dry = () => false, [west, none, east] = [{ x: -50, y: 5 }, undefined, { x: 50, y: 5 }].map((f) => town(build, land, 14, f, dry));
    assert(middle(west.p) < middle(east.p) - 6, `${build}: ${middle(west.p)} ${middle(none.p)} ${middle(east.p)}`);
    assert(west.refused + east.refused <= none.refused + 1);
  }
});
