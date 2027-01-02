/**
 * Every growing quarter of grow/quarters/, by the same checks, told by its file alone: nothing to add here for a new one.
 * Its files of iso-config are what the code writes, every tile has its picture, and small, medium and full, one net of
 * ways reaches every door. (Every piece finds room, in many seeds: grow_test.ts; on slopes: grow_slopes_test.ts.)
 */
import { assert, assertEquals } from "@std/assert";
import { isWayTile } from "../../../game/people/courts.ts";
import { passes } from "../grow/quarters/pass.ts";
import type { GrowAnswer } from "../../../game/growing/types.ts";
import { formatBuilding, formatGraph } from "../assemble/conf.ts";
import { grow } from "../grow/grow.ts";
import { FAMILIES, familyOf, type Quarter, QUARTERS } from "../grow/quarters/quarters.ts";
import { quarterGraph, quarterRecipe } from "../grow/quarters/siteGraph.ts";
import { CORE_SIZES } from "../grow/quarters/siteKinds.ts";
import { around, cap } from "../grow/research/researchTiles.ts";
import { BUILDINGS, FILES } from "./buildings.ts";
import { faultsOf } from "./quarterChecks.ts";
import { seeds } from "./seeds.ts";

type Ok = GrowAnswer & { ok: true };
type Pieces = Record<string, { variants: { assets: { key: string; h: number }[] }[] }>;
const root = new URL("../../../../../iso-config/", import.meta.url);
const kits = new Map(Object.entries(FILES.kits).map(([name, k]) => [name, Object.values((k as { pieces: Pieces }).pieces).flatMap((p) => p.variants).flatMap((v) => v.assets)]));
const known = new Set([...kits.values()].flat().map((a) => a.key));
const levels = (kit: string, tile: string) => kits.get(`3d-${kit}`)!.filter((a) => a.key.startsWith(`3d-${kit}_${tile}_`)).map((a) => a.h);

/** One more unit of `target` in the quarter as it stands. */
function add(id: string, seed: number, target: string, a: Ok | null, n: number): Ok {
  const r = grow(BUILDINGS[id], { config: id, seed, reach: 27, blocked: [], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }], ...(a ? { from: { names: a.names, grown: a.grown, closed: a.closed, relief: a.relief, done: [{ kind: "x", n }] } } : {}) });
  assert(r.ok, `${id} ${seed}: no room for ${target}, piece ${n + 1}`);
  return r;
}
/** The plain halls: what the other pieces of a house go on. */
const halls = (kinds: Quarter["own"]) => Object.keys(kinds).filter((k) => kinds[k].how === "hall" && !kinds[k].roof);
/** What a full one holds, in the order it is asked for: its own pieces, a plain hall before every second one so that rows turn, then some of the ages it takes from. */
function orders({ own, family, age }: Quarter & { age: number }, opened = Infinity): string[] {
  const kinds = Object.fromEntries(Object.entries(own).filter(([, k]) => k.age <= age && (k.opens ?? 0) <= opened)), rows = halls(kinds), newest = rows.filter((k) => kinds[k].age === age);
  const rest = Object.keys(kinds).filter((k) => !rows.includes(k)), older = Object.keys(family.kinds).filter((k) => !(k in own) && !Object.values(family.courts).includes(k));
  const mine = rest.flatMap((k, i) => newest.length && i % 2 === 0 ? [newest[(i / 2) % newest.length], k] : [k]);
  return [...rows, ...mine, ...older.filter((_, i) => i % Math.ceil(older.length / 3) === 0)].slice(0, 40);
}

for (const [id, quarter] of Object.entries(QUARTERS)) {
  const { site, family, age } = quarter;
  Deno.test(`${id}: its files are what the code writes, every tile has its pictures`, async () => {
    assertEquals(await Deno.readTextFile(new URL(`generator-building-graph/${site.ages[age].graph ?? id}.json`, root)), formatGraph(quarterGraph(id)));
    assertEquals(await Deno.readTextFile(new URL(`building-config/${id}.json`, root)), formatBuilding(quarterRecipe(id, levels)));
    for (const t of [...BUILDINGS[id].startTileOptions, ...BUILDINGS[id].listFaceKey]) {
      if (/^(X\d|Grass)/.test(t.name!)) continue;
      const keys = t.variants?.[0]?.assets.map((a) => a.key!) ?? [];
      assert(keys.length && keys.every((k) => known.has(k)), `${t.name}: ${keys}`);
    }
    assertEquals(familyOf(BUILDINGS[id]), { family, age });
  });

  const all = orders(quarter), early = orders(quarter, age), lists = early.length < all.length ? [all, early] : [all];
  Deno.test(`${id}: small, medium and full, one net of ways reaches every door`, () => {
    const on = (which: (k: string) => unknown) => Object.keys(family.kinds).filter(which).map(cap).join("|") || "-";
    const over = new RegExp(`^((${on((k) => family.kinds[k].onto)})Lone|(${on((k) => family.kinds[k].tower)})(Turn|Fork))\\d+$`);
    let corners = 0;
    for (const list of lists) for (const seed of seeds(1, 8)) {
      let last: Ok | null = null;
      for (const [n, target] of list.entries()) {
        const a: Ok = last = add(id, seed, target, last, n);
        if (![10, 20, list.length].includes(n + 1)) continue;
        const say = `${seed}, ${n + 1} pieces`, cells = new Map([...a.grown, ...a.closed].map(([x, y, t]) => [`${x},${y}`, a.names[t]]));
        // (a tower that takes a joint marks its middle, which stood; a stage of the rocket stands over a tile of its pad)
        const laid = a.grown.filter(([, , t]) => !over.test(a.names[t])).map(([x, y]) => `${x},${y}`);
        assertEquals(laid.filter((k, i) => laid.indexOf(k) !== i), [], `${say}: a tile laid twice`);
        assertEquals(faultsOf(a, family), { steep: [], split: [], doors: [], halves: [] }, say);
        // from the way at the gate, whose sign is the first tile
        const way = new Set([...cells].filter(([, t]) => isWayTile(t)).map(([k]) => k)), far = (k: string) => k.split(",").reduce((s, v) => s + Math.abs(+v), 0);
        const seen = new Set([[...way].sort((p, q) => far(p) - far(q))[0]]);
        for (const k of seen) for (const b of around(k)) if (way.has(b)) seen.add(b);
        assertEquals([...way].filter((k) => !seen.has(k)), [], `${say}: ways apart`);
      }
      corners += [...last!.grown, ...last!.closed].filter(([, , t]) => /(Turn|Fork)4$/.test(last!.names[t])).length;
    }
    if (halls(family.kinds).some((k) => family.kinds[k].age === age)) assert(corners, "only straight rows");
  });
}

Deno.test("a file of a quarter says its pieces once, and takes only from one before it", () => {
  for (const [name, { family, own }] of Object.entries(FAMILIES)) {
    assert(Object.keys(own).every((k) => family.kinds[k] === own[k]), name);
    assertEquals(new Set(Object.keys(family.kinds).map(cap)).size, Object.keys(family.kinds).length, name);
  }
});

Deno.test("a new quarter starts with its core and takes pieces and its great place; one with its old court still grows", () => {
  for (const [id, { family, age }] of Object.entries(QUARTERS)) {
    const court = family.courts[age], C = cap(court), size = CORE_SIZES[age];
    const own = Object.keys(family.kinds).filter((k) => k !== court && family.kinds[k].age === age && !["side", "thing"].includes(family.kinds[k].how ?? ""));
    const list = [...Array.from({ length: 6 }, (_, i) => own[i % own.length]), court, own[0]];
    let from: Parameters<typeof grow>[1]["from"];
    for (const [n, target] of list.entries()) {
      const r = grow(BUILDINGS[id], { config: id, seed: 3, reach: 27, blocked: [], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }], ...(from ? { from } : {}) });
      assert(r.ok, `${id}: no room for ${target}, piece ${n + 1}`);
      from = { names: r.names, grown: r.grown, closed: r.closed, done: [{ kind: "x", n: n + 1 }] };
    }
    const count = (start: string) => from!.grown.filter((c) => from!.names[c[2]].startsWith(start)).length;
    assertEquals([count(`Core${age}Lone`), count(`${C}Lone`)], [size.w * size.d, 25], id);

    // a save of before: the gate at the north of the court of five by five
    const names = ["HouseStart", ...Array.from({ length: 25 }, (_, i) => `${C}Lone${i}`)];
    const grown = names.map((_, i): [number, number, number, number, number] => i ? [-3 + (i - 1) % 5, 3 + Math.floor((i - 1) / 5), i, 0, 0] : [0, 0, 0, 0, 0]);
    const old = grow(BUILDINGS[id], { config: id, seed: 3, reach: 27, blocked: [], units: [{ target: own[0], bias: "radial", targetFirst: true, steps: 1 }], from: { names, grown, closed: [], done: [] } });
    assert(old.ok && old.grown.length > grown.length, `${id}: the old one does not grow`);
    assert(!old.names.some((n) => n.startsWith("Core")), id);
    // its walk is where it was: nothing built on it
    const walk = (x: number, y: number) => x >= -4 && x <= 2 && y >= 2 && y <= 8 && (x === -4 || x === 2 || y === 2 || y === 8);
    assert(!old.grown.slice(grown.length).some(([x, y]) => walk(x, y)), `${id}: built on the walk`);
  }
});

Deno.test("what the player walks over is said by each quarter, tile by tile, and is no way for the others", () => {
  const over = (quarter: string, name: string) => passes(QUARTERS[quarter].family, name);
  // a lamp, a bench, a drying rack, flowers, the bare ground of a square; not its fountain, a statue, a wall of logs
  for (const [q, name] of [["grow_home4", "Thing4A"], ["grow_store3", "BenchB"], ["grow_home6", "RacksLone2"], ["grow_craft7", "Plants7C"], ["grow_home4", "SquareLone0"], ["grow_home2", "Shed2Lone0"]]) assert(over(q, name) && !isWayTile(name), `${q} ${name}`);
  for (const [q, name] of [["grow_home4", "SquareLone12"], ["grow_research4", "Thing4A"], ["grow_home2", "Shed2Lone3"], ["grow_store4", "RelayLone0"], ["grow_store4", "WellA"], ["grow_home4", "Town4Lone0"]]) assert(!over(q, name), `${q} ${name}`);
});
