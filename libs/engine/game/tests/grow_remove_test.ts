/** Units taken back from a growing building: which ones may go, what comes back, who must leave first, the tiles. */
import { assert, assertEquals } from "@std/assert";
import { readOldHousesText } from "./oldHouses.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { flawsOf } from "../../generator/building/grow/shrink.ts";
import { familyOf } from "../../generator/building/grow/quarters/quarters.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import type { BuildingConfig } from "../../generator/building/types.ts";
import { growSpent } from "../growing/growing.ts";
import { cutAsk, cutLoss, cutWhy, growRemovable, growSequence, stillFits } from "../growing/remove.ts";
import { roomContext } from "../quarters/room.ts";
import type { GrowsDef } from "../growing/types.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed, Stack } from "../types.ts";
import { bedsOf } from "../research/effects.ts";
import { growCost, growsOf, merged, unitsOf } from "../growing/lookup.ts";
import { growRoom } from "../growing/room.ts";

const real = checkRules(JSON.parse(await readOldHousesText())).rules;
/** No seconds to wait, no level nor age in the way. */
const rules = { ...real, builds: real.builds.map((b) => b.grows ? { ...b, grows: { ...b.grows, kinds: b.grows.kinds.map((k) => ({ ...k, seconds: 0.1, unlock: undefined })), sizes: undefined }, levels: undefined } : b) };
const of = (id: string) => rules.builds.find((b) => b.id === id)!.grows!;
/** The rules of the quarters as a game of age 3 judges them (first level: its own places, more from the courts). */
const quarter = roomContext({ ...newGame(real), age: 3, citizens: [] }, rules)!;
const roomOf = (g: GrowsDef, done: { kind: string; n: number }[], units: { kind: string; n: number }[] = []) => growRoom(g, done, units, [], g.max, quarter);
const configs = BUILDINGS as Record<string, BuildingConfig>;

function act(s: GameState, a: Action) {
  const r = reduce(s, a, rules);
  const no = r.events.find((e) => e.type === "refused");
  return { s: r.state, events: r.events, no: no?.type === "refused" ? no.reason : undefined };
}
/** The game with a page: every ask is answered by the real generator. */
function run(s: GameState, ticks = 1, seen: string[] = []): GameState {
  for (let i = 0; i < ticks; i++) {
    const t = act(s, { type: "tick", dt: 0.5 });
    s = t.s;
    for (const e of t.events) if (e.type === "growReady") {
      const r = act(s, { type: "grown", id: e.id, answer: grow(configs[e.ask.config], e.ask) });
      s = r.s;
      for (const x of r.events) seen.push(x.type);
    }
  }
  return s;
}
/** `build` on bare ground, its start grown, nobody about. */
function start(build: string): { s: GameState; id: number } {
  let s = newGame(real);
  Object.assign(s, { player: null, placed: [], paths: {}, citizens: [], age: 3 });
  s.inventory = { ...s.inventory, size: 400 };
  const p = { id: s.nextId++, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 3, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { seed: 7, level: 0, names: [], grown: [], closed: [], done: [] } } as unknown as Placed;
  s.placed.push(p);
  s = run(s, 2);
  assert(s.placed[0].grow!.grown.length, build);
  return { s, id: p.id };
}
const main = (s: GameState) => s.placed.find((p) => p.grow)!;
/** Orders, pays by the input, grows. */
function add(s: GameState, kinds: string[], ticks = kinds.length * 2 + 2): GameState {
  const r = act(s, { type: "growOrder", id: main(s).id, units: merged(kinds) });
  assertEquals(r.no, undefined, kinds.join());
  main(r.s).input.push(...growCost(growsOf(rules, main(r.s))!, merged(kinds), main(r.s).grow!.done));
  return run(r.s, ticks);
}
/** The places of the last units of these kinds. */
const lastOf = (s: GameState, kinds: string[]) => {
  const all: (string | null)[] = unitsOf(main(s).grow!.done);
  return kinds.map((k) => {
    const i = all.lastIndexOf(k);
    all[i] = null;
    return i;
  });
};
const cut = (s: GameState, kinds: string[]) => act(s, { type: "growRemove", id: main(s).id, units: lastOf(s, kinds) });
/** Everything the game holds and everything paid, by thing. */
function wealth(s: GameState): Record<string, number> {
  const out: Record<string, number> = {}, put = (l: readonly Stack[]) => l.forEach((x) => out[x.id] = (out[x.id] ?? 0) + x.n);
  put(s.inventory.slots.filter((x) => !!x) as Stack[]);
  for (const p of s.placed) put([...p.store, ...p.input, ...p.by ?? []]), p.grow && put(growSpent(rules, p));
  return Object.fromEntries(Object.entries(out).filter(([, n]) => n).sort());
}

Deno.test("which units may go: courts under what they carry, decorations between workshops, never what is not there", () => {
  const store = of("grow_store2"), wood = of("grow_timber"), shared = store.kinds.filter((k) => k.perYard).map((k) => k.id);
  // as many halls as the courts carry
  const full = Array.from({ length: 9 }).reduce<string[]>((all) => {
    const next = roomOf(store, merged(all)).next;
    return [...all, shared.find((k) => next.includes(k)) ?? next[0]];
  }, []), carried = full.findLast((k) => shared.includes(k))!;
  const why = cutWhy(store, full, "yard", quarter)!;
  // the court gives the places of what stands: those blocks are named first
  assertEquals(why?.code, "grow_cut_ratio", JSON.stringify([full, why]));
  assertEquals(cutWhy(store, full, carried, quarter), null);
  assertEquals(cutWhy(wood, ["yard"], "rooms", quarter)?.code, "grow_cut_none");
  // whatever the building, what is refused would leave something the player could not have ordered, and only that
  let refused = 0;
  for (const g of [store, wood, of("grow_farm2"), of("grow_craft2"), of("grow_harvest1")]) {
    let all: string[] = [];
    for (let i = 0; i < 24; i++) {
      const next = roomOf(g, merged(all)).next;
      if (!next.length) break;
      all = [...all, next[(i * 7) % next.length]];
      for (const k of new Set(all)) {
        const rest = all.toSpliced(all.lastIndexOf(k), 1), { order, left } = growSequence(g, rest, quarter), no = cutWhy(g, all, k, quarter);
        assertEquals(!!no, left.length > 0, `${all} - ${k}`);
        assertEquals(roomOf(g, [], merged(order)).refused, undefined);
        if (no) refused++;
      }
      // something can always go: a building comes down to nothing
      assert([...new Set(all)].some((k) => !cutWhy(g, all, k, quarter)));
    }
  }
  assert(refused > 5, `${refused}`);
});

Deno.test("a unit goes with its tiles, its price comes back, the ground is free again", () => {
  let { s } = start("grow_timber");
  s = add(s, ["yard", "rooms", "yard", "rooms"]);
  const before = main(s), had = wealth(s), beds = bedsOf(s, rules, before), loss = cutLoss(s, rules, before, lastOf(s, ["rooms"]));
  assertEquals([loss.why, loss.beds > 0], [null, true]);
  const seen: string[] = [];
  s = run(cut(s, ["rooms"]).s, 3, seen);
  assert(seen.includes("growCut"), seen.join());
  assertEquals([main(s).grow!.done, main(s).grow!.cut, main(s).grow!.cuts], [merged(["yard", "rooms", "yard"]), undefined, 1]);
  assertEquals([bedsOf(s, rules, main(s)), wealth(s)], [beds - loss.beds, had]);
  for (const b of loss.back) assert(s.inventory.slots.some((x) => x?.id === b.id && x.n >= b.n));
  assert(main(s).cells.length < before.cells.length);
  assertEquals(main(s).grow!.tiles!.length, 3);
  assertEquals(flawsOf(configs.grow_house2, main(s).grow!)[0], 0);
  // the same unit may come again
  assertEquals(unitsOf(main(add(s, ["rooms"])).grow!.done).length, 4);
});

Deno.test("while a unit grows, the one to go waits for it; the order that needs it holds it", () => {
  let { s } = start("grow_timber");
  s = add(s, ["yard", "rooms", "yard"]);
  const id = main(s).id, order = act(s, { type: "growOrder", id, units: [{ kind: "rooms", n: 1 }] }).s;
  main(order).input.push(...growCost(of("grow_timber"), [{ kind: "rooms", n: 1 }], main(order).grow!.done));
  const paid = act(order, { type: "tick", dt: 0.01 }).s;
  assert(main(paid).grow!.order!.paid!.length);
  const asked = cut(paid, ["rooms"]);
  assertEquals([asked.no, main(asked.s).grow!.cut], [undefined, { units: [1], after: true }]);
  // saved in between, it goes on
  const seen: string[] = [], back = parse(serialize(asked.s)).state!;
  assertEquals(main(back).grow!.cut, { units: [1], after: true });
  const end = run(back, 5, seen);
  assertEquals([seen.filter((x) => x.startsWith("grow")), main(end).grow!.done, main(end).grow!.order, main(end).grow!.cut], [["grown", "growCut"], merged(["yard", "yard", "rooms"]), undefined, undefined]);
  // the coming rooms need the ones that stand or their court: found from the rules, whatever they are today
  const g = of("grow_timber"), base = unitsOf(main(s).grow!.done);
  for (const kind of new Set(base)) for (const more of roomOf(g, merged(base)).next) {
    const rest = base.toSpliced(base.lastIndexOf(kind), 1);
    if (cutWhy(g, base, kind, quarter) || !roomOf(g, merged(rest), [{ kind: more, n: 1 }]).refused) continue;
    assertEquals(cut(act(s, { type: "growOrder", id, units: [{ kind: more, n: 1 }] }).s, [kind]).no, "grow_cut_order");
  }
  // taken back before it began
  assertEquals(main(cut(cut(s, ["rooms"]).s, []).s).grow!.cut, undefined);
});

Deno.test("residents leave before their beds do; closed beds that no longer mean anything are forgotten", () => {
  let { s } = start("grow_timber");
  s = add(s, ["yard", "rooms", "yard", "rooms"]);
  const p = main(s), beds = bedsOf(s, rules, p);
  s.citizens = Array.from({ length: beds }, (_, i) => ({ id: 900 + i, home: p.id, x: 0, y: 0, job: null })) as unknown as GameState["citizens"];
  const no = cut(s, ["rooms"]);
  assertEquals([no.no, main(no.s).grow!.cut], ["grow_cut_beds", undefined]);
  s.citizens = s.citizens.slice(0, 1);
  main(s).conf = { ...main(s).conf, beds: beds - 1 };
  const end = run(cut(s, ["rooms"]).s, 3);
  assertEquals([end.citizens.length, main(end).grow!.cuts], [1, 1]);
  assert(main(end).conf?.beds === undefined || main(end).conf!.beds! < beds - 1);
});

Deno.test("a storage: the goods above its places go elsewhere, or the unit waits; nothing is ever lost", () => {
  let { s } = start("grow_store1");
  s = add(s, ["yard", "reserve", "reserve", "reserve"]);
  const p = main(s);
  p.store = [{ id: "wood", n: 520 }];
  s.inventory = { ...s.inventory, size: 1, slots: [] };
  const had = wealth(s), loss = cutLoss(s, rules, p, lastOf(s, ["reserve"]));
  assert(loss.capacity > 0 && !loss.why);
  let r = run(cut(s, ["reserve"]).s, 6);
  const wait = main(r).grow!.cut?.wait;
  assert(wait && ["grow_cut_goods", "grow_cut_refund"].includes(wait.code), JSON.stringify(main(r).grow!.cut));
  assertEquals([wealth(r), main(r).grow!.done], [had, main(s).grow!.done]);
  // room in the bag: it goes on by itself
  r.inventory = { ...r.inventory, size: 400 };
  r = run(r, 6);
  assertEquals([wealth(r), unitsOf(main(r).grow!.done).filter((k) => k !== "crystal").length, main(r).grow!.cut], [had, 3, undefined]);
});

Deno.test("the last unit of a trade closes its part: its people are free, what it held comes back", () => {
  let { s } = start("grow_harvest1");
  const g = of("grow_harvest1"), work = g.kinds.find((k) => k.gives?.work && roomOf(g, [{ kind: "yard", n: 1 }]).next.includes(k.id))!;
  s = add(s, ["yard", work.id]);
  const part = s.placed.find((q) => q.part)!;
  assertEquals(part.part!.kind, work.id);
  part.store = [{ id: "wood", n: 5 }];
  part.worker = 901;
  s.citizens = [{ id: 901, home: main(s).id, x: 0, y: 0, job: part.id }] as unknown as GameState["citizens"];
  const had = wealth(s), loss = cutLoss(s, rules, main(s), lastOf(s, [work.id]));
  assertEquals([loss.closes, loss.workers, loss.why], [[work.id], 1, null]);
  const end = run(cut(s, [work.id]).s, 3);
  assertEquals([end.placed.length, end.citizens[0].job, wealth(end)], [1, null, had]);
});

// adding and taking back at random, up to the full size and back to one unit
for (const [id, seeds] of [["grow_timber", 2], ["grow_colombage", 1], ["grow_craft1", 4], ["grow_farm2", 1], ["grow_harvest1", 1], ["grow_store1", 2], ["grow_store2", 1]] as const) {
  Deno.test(`${id}: any order of adding and taking back leaves a sound building the player could have ordered`, () => {
    for (let seed = 1; seed <= seeds; seed++) {
      let h = seed * 7919;
      const luck = (n: number) => (h = (Math.imul(h, 1103515245) + 12345) >>> 0, Math.floor(h / 4294967296 * n));
      let { s } = start(id);
      const g = of(id), full = () => unitsOf(main(s).grow!.done).length, cfg = configs[g.config];
      let worst = 0, shut = 0;
      const step = (up: boolean) => {
        const all = unitsOf(main(s).grow!.done), list = up ? roomOf(g, main(s).grow!.done).next : growRemovable(rules, main(s), s).filter((r) => !r.why).map((r) => r.kind);
        if (!list.length) return false;
        const kind = list[luck(list.length)], had = wealth(s);
        if (up) s = add(s, [kind], 3);
        else s = run(cut(s, [kind]).s, 2), assertEquals(wealth(s), had);
        const p = main(s), n = full();
        assert(up ? n >= all.length : n === all.length - 1, `${seed} ${up} ${kind} ${all.length} -> ${n}`);
        assertEquals([growSequence(g, unitsOf(p.grow!.done), quarter).left, p.grow!.tiles!.length], [[], n]);
        assertEquals(new Set(p.cells.map((c) => `${c.x},${c.y}`)).size, p.cells.length);
        // each part has the tiles of its own units
        for (const q of s.placed) if (q.part) assertEquals([q.part.n, q.cells.every((c) => p.cells.some((k) => k.x === c.x && k.y === c.y))], [unitsOf(p.grow!.done).filter((k) => k === q.part!.kind).length, true]);
        // the flaws are those of parts laid tile by tile: a block of a family is drawn by its own tiles
        const f = familyOf(cfg) ? [0, 0, 0, 0, 0, 0, 0] : flawsOf(cfg, p.grow!);
        // taking back shuts nothing in, leaves no block without its walls (growing has its own tests)
        if (!up) assert(f[4] <= shut && f[6] === 0, `${seed} ${kind} ${f}`);
        shut = f[4];
        worst = Math.max(worst, f[1]);
        return true;
      };
      for (let i = 0; i < 120 && full() < g.max; i++) if (!step(luck(4) > 0 || full() < 2) && !step(false)) break;
      assert(full() >= Math.min(8, g.max * 0.6), `${id} ${full()}`);
      for (let i = 0; i < 200 && full() > 1; i++) step(false);
      assertEquals([full(), worst <= 2], [1, true], `${worst}`);
    }
  });
}

/** The tiles of each unit. */
const tilesOf = (p: Placed) => {
  const g = p.grow!;
  let at = g.grown.length - g.tiles!.reduce((n, t) => n + t, 0);
  return g.tiles!.map((n) => g.grown.slice(at, at += n).map(([x, y]) => `${x},${y}`));
};

Deno.test("the units chosen are those that leave, several at once, judged on what is left at the end", () => {
  let { s } = start("grow_timber");
  s = add(s, ["yard", "rooms", "yard", "rooms", "yard"]);
  // the first room, not the last one: the others keep their tiles
  const had = tilesOf(main(s));
  let r = act(s, { type: "growRemove", id: main(s).id, units: [1] });
  assertEquals([r.no, main(r.s).grow!.cut], [undefined, { units: [1] }]);
  const one = main(run(r.s, 2));
  assertEquals([one.grow!.cut, unitsOf(one.grow!.done)], [undefined, ["yard", "yard", "rooms", "yard"]]);
  const left = tilesOf(one);
  assert(left.filter((t, i) => t.join() === had.toSpliced(1, 1)[i].join()).length >= 3, "the others stay");
  assert(!left.flat().includes(had[1][0]) || left.length === 4);
  // together, a court and the room that needs it may go; the court alone may not where the rule says no
  const wealthy = wealth(s), seen: string[] = [];
  r = act(s, { type: "growRemove", id: main(s).id, units: [4, 0, 1, 0] });
  assertEquals(main(r.s).grow!.cut, { units: [0, 1, 4] });
  s = run(r.s, 2, seen);
  assertEquals([seen.filter((x) => x === "growCut").length, unitsOf(main(s).grow!.done), wealth(s)], [1, ["yard", "rooms"], wealthy]);
  // places that are not there
  assertEquals(act(s, { type: "growRemove", id: main(s).id, units: [7] }).no !== undefined, true);
});

Deno.test("a set of units may leave when one of them could not alone; a refusal says why", () => {
  const g = of("grow_store2"), shared = g.kinds.filter((k) => k.perYard).map((k) => k.id);
  const full = Array.from({ length: 9 }).reduce<string[]>((all) => {
    const next = roomOf(g, merged(all)).next;
    return [...all, shared.find((k) => next.includes(k)) ?? next[0]];
  }, []);
  let { s } = start("grow_store2");
  for (const k of full) s = add(s, [k], 3);
  const all = unitsOf(main(s).grow!.done), yard = all.lastIndexOf("yard"), id = main(s).id;
  const no = act(s, { type: "growRemove", id, units: [yard] });
  assert(no.no, "the court carries the halls");
  assertEquals(cutLoss(s, rules, main(s), [yard]).why?.code, "grow_cut_ratio");
  const with_ = all.flatMap((k, i) => shared.includes(k) ? [i] : []).slice(-shared.length * 2);
  let units = [yard];
  for (const i of with_.reverse()) if (cutLoss(s, rules, main(s), units).why) units = [...units, i];
  assertEquals(cutLoss(s, rules, main(s), units).why, null);
  s = run(act(s, { type: "growRemove", id, units }).s, 3);
  assertEquals(unitsOf(main(s).grow!.done).length, all.length - units.length);
});

Deno.test("what the player was shown is what the rules take: the same answer, unless something was built there since", () => {
  let { s } = start("grow_timber");
  s = add(s, ["yard", "rooms", "yard", "rooms"]);
  const p = main(s), ask = cutAsk(s, rules, undefined, p, [1, 2]), shown = grow(configs[ask.config], ask);
  assert(shown.ok && stillFits(ask, shown));
  s = act(s, { type: "growRemove", id: p.id, units: [1, 2] }).s;
  const t = act(s, { type: "tick", dt: 0.5 }), ready = t.events.find((e) => e.type === "growReady");
  assert(ready?.type === "growReady");
  assertEquals(ready.ask.undo, ask.undo);
  const after = main(act(t.s, { type: "grown", id: p.id, answer: shown }).s);
  assertEquals([after.grow!.grown, after.grow!.closed, after.grow!.cut], [shown.grown, shown.closed, undefined]);
  // a tile it would newly take is taken
  assert(!stillFits({ ...ask, from: { ...ask.from!, grown: [] }, blocked: [`${shown.grown[0][0]},${shown.grown[0][1]}`] }, shown));
});
