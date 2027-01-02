/** The towers that are the bend or the crossing of a house (`Body.tower`, grow/bodies.ts), on the graph alone: in the homes and the research of each age that grows them. */
import { assert, assertEquals } from "@std/assert";
import type { GrowAnswer } from "../../../game/growing/types.ts";
import { HOME_MODELS } from "../../voxelBuilding/kits/homes/homes.ts";
import { RESEARCH_MODELS } from "../../voxelBuilding/kits/research/research.ts";
import { grow } from "../grow/grow.ts";
import { cap, hash, key, SIDES } from "../grow/research/researchTiles.ts";
import { familyOf } from "../grow/quarters/quarters.ts";
import { BUILDINGS } from "./buildings.ts";
import { faultsOf } from "./quarterChecks.ts";
import { seeds } from "./seeds.ts";

type Grown = Extract<GrowAnswer, { ok: true }>;
/** The other pieces of the quarter, ordered in turn; the tower comes between them. */
export const TOWER_SITES = [
  { id: "grow_home3", kind: "turret3", others: ["wing3", "house3", "work3", "gate3", "orchard3", "thing3", "wing3", "house3"] },
  { id: "grow_research2", kind: "tower", others: ["long", "tablets", "inks", "long", "hives", "thing2", "long"] },
  { id: "grow_research3", kind: "loft", others: ["script", "tablets", "script", "library", "herbs", "thing3", "long"] },
  { id: "grow_research4", kind: "alchemy", others: ["wing", "script", "scope", "wing", "herbs", "thing4", "script"] },
  { id: "grow_home4", kind: "turret4", others: ["town4", "step4", "tall4", "cafe4", "house3", "thing4", "step4"] },
  { id: "grow_home5", kind: "turret3", others: ["brick5", "block5", "town4", "cafe5", "loft5", "brick5", "thing5"] },
  { id: "grow_home6", kind: "turret4", others: ["ring6", "brick5", "wave6", "block5", "garden6", "town4", "thing6"] },
  { id: "grow_research5", kind: "alchemy", others: ["study5", "script", "press5", "wing", "study5", "herbs", "thing5"] },
  { id: "grow_home5", kind: "lift5", others: ["brick5", "block5", "town4", "cafe5", "tall4", "brick5", "thing5"] },
  { id: "grow_research5", kind: "tape6", others: ["study5", "script", "press5", "wing", "study5", "herbs", "thing5"] },
  { id: "grow_store5", kind: "vault6", others: ["dock5", "sort5", "dock5", "scale5", "dock5", "thing5"] },
  { id: "grow_home6", kind: "lift6", others: ["ring6", "prow6", "wave6", "ring6", "garden6", "wave6", "thing6"] },
  { id: "grow_home6", kind: "bistro6", others: ["ring6", "prow6", "wave6", "ring6", "garden6", "wave6", "thing6"] },
  { id: "grow_craft6", kind: "magnet6", others: ["hall6", "dynamo6", "hall6", "can6", "hall6", "thing6"] },
  { id: "grow_craft6", kind: "bulb6", others: ["hall6", "dynamo6", "hall6", "can6", "hall6", "thing6"] },
];
export const orderOne = (id: string, seed: number, target: string, from: Grown | null, n: number): GrowAnswer =>
  grow(BUILDINGS[id], { config: id, seed, reach: 27, blocked: [], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }], ...(from ? { from: { names: from.names, grown: from.grown, closed: from.closed, done: [{ kind: "x", n }] } } : {}) });

/** The towers of a quarter: where the middle of each stands, a bend (`Turn`) or a crossing (`Fork`) of its house. */
export const towersOf = (a: Grown, kind: string): { k: string; part: string }[] => [...topOf(a)].flatMap(([k, name]) => {
  const m = new RegExp(`^${cap(kind)}(Turn|Fork)(\\d+)$`).exec(name);
  return m && +m[2] % 9 === 4 ? [{ k, part: m[1] }] : [];
});
const topOf = (a: Grown) => new Map([...a.grown, ...a.closed].map((c) => [key(c[0], c[1]), a.names[c[2]]]));

for (const { id, kind, others } of TOWER_SITES) Deno.test(`${id}: ${kind} is the bend or the crossing of a house, on many seeds`, () => {
  const { family } = familyOf(BUILDINGS[id])!, parts: Record<string, number> = { Turn: 0, Fork: 0 };
  const tried = seeds(5, 24);
  for (const seed of tried) {
    let a: Grown | null = null, n = 0, towers = 0;
    // some quarters order it first, before any house
    for (let i = 0; i < 10; i++) {
      const want = i === seed % 5 || i === 5 + seed % 4 ? kind : others[Math.floor(others.length * hash(seed, i))], was: Grown | null = a;
      const r = orderOne(id, seed, want, was, n);
      if (!r.ok) {
        assert(r.why, `${seed}: ${want} refused without a reason`);
        continue;
      }
      a = r, n++;
      const say = `${seed}, piece ${n} ${want}`, at = r.grown.map((c) => key(c[0], c[1]));
      // (a tower that takes a joint of its house marks the middle of it, which stood)
      const twice = at.filter((k, i) => at.indexOf(k) !== i), took = (k: string) => towersOf(r, kind).some((t) => t.k === k);
      assertEquals(twice.filter((k) => !took(k)), [], `${say}: a tile laid twice`);
      if (was) assertEquals(r.grown.slice(0, was.grown.length).map((c) => [c[0], c[1], r.names[c[2]], c[3]]), was.grown.map((c) => [c[0], c[1], was.names[c[2]], c[3]]), `${say}: what stood moved`);
      const faults = faultsOf(r, family), now = towersOf(r, kind), top = topOf(r);
      assertEquals([faults.doors, faults.split], [[], []], say);
      if (want === kind) towers++, assertEquals(orderOne(id, seed, want, was, n - 1), r, `${say}: not the same twice`);
      assertEquals(now.length, towers, `${say}: a tower without its joint`);
      // two wings at least leave from its 3x3, in rows of the same house, or in the head that ends it
      for (const { k, part } of now) {
        const [x, y] = k.split(",").map(Number), wings = SIDES.filter(([i, j]) => /(Line|End|Turn|Fork|Head)\d+$/.test(top.get(key(x + 2 * i, y + 2 * j)) ?? "")).length;
        assertEquals(wings, part === "Fork" ? 3 : 2, `${say}: ${part} at ${k}`);
      }
      if (want === kind) parts[now.find(({ k }) => !was || !towersOf(was, kind).some((o) => o.k === k))!.part]++;
    }
  }
  const { joint } = family.bodies[kind], few = tried.length < 24 ? 1 : 10;
  assert(parts.Turn + parts.Fork >= 1.6 * tried.length && (joint ? parts[joint] === parts.Turn + parts.Fork : parts.Turn >= few && parts.Fork >= few), JSON.stringify(parts));
});

Deno.test("a tower over a crossing hides no level of its house that it does not draw", () => {
  for (const [id, kind, model] of [["grow_home5", "turret3", HOME_MODELS.turret3], ["grow_home5", "lift5", HOME_MODELS.lift5], ["grow_research5", "loft", RESEARCH_MODELS.loft]] as const) {
    const tiles = new Map(BUILDINGS[id].listFaceKey.map((t) => [t.name, t]));
    Object.keys(model.parts).filter((part) => part.endsWith("Fork")).forEach((part, h) => {
      for (let i = 0; i < 9; i++) {
        const own = tiles.get(`${cap(kind)}Fork${9 * h + i}`)!.variants![0].assets.filter((a) => a.key.includes(`_${kind.replace(/\d/, "")}`) && !a.key.includes("_top_")).map((a) => a.h ?? 0);
        if (own.length) assertEquals(Math.min(...own), model.low!(part, i), `${id} ${part} ${i}`);
      }
    });
  }
});

Deno.test("a round end of a wing leaves from the side of a house: together they make a T", () => {
  for (const [id, kind, hall] of [["grow_research5", "wire6", "lab6"], ["grow_store5", "cellar5", "dock5"], ["grow_store5", "jar5", "dock5"], ["grow_home6", "winter6", "ring6"]]) {
    let ends = 0, sides = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let a: Grown | null = null;
      for (const [n, want] of [hall, hall, kind].entries()) { const r = orderOne(id, seed, want, a, n); if (r.ok) a = r; }
      const top = [...topOf(a!)];
      if (!top.some(([, name]) => name === `${cap(kind)}Head0`)) continue;
      ends++;
      if (top.some(([, name]) => name === `${cap(hall)}Fork4`)) sides++;
    }
    assert(ends >= 10 && sides >= ends / 2, `${kind}: ${sides} of ${ends}`);
  }
});
