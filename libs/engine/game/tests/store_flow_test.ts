/** Storages that import or export (storeFlow.ts): the trips reserve -> reserve, their order, and what they must not do. */
import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "../saves/save.ts";
import { amountOf } from "../goods/piles.ts";
import { carriers } from "../conf.ts";
import { itemAge } from "../sites/levels.ts";
import type { Citizen, GameState } from "../types.ts";
import { FIBRE } from "./hameau.ts";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules((raw) => {
  raw.items.push({ id: "late", name: "Tardif", stack: 20, age: 2 });
  raw.builds.find((b: { id: string }) => b.id === "woodpile").storeAge = 1;
  raw.unlocks.find((u: { id: string }) => u.id === "grenier").effects = {}; // the granary from the start
});
const { sim, pass, hamlet } = harness(R);

type Part = [name: string, build: string, x: number];
const at = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const conf = (s: GameState, id: number, set: Record<string, unknown>) => sim(s, { type: "configure", id, set } as never).state;
const has = (s: GameState, id: number, item: string) => amountOf(at(s, id).store, item);
const hold = (s: GameState, id: number, store: Record<string, number>) => (at(s, id).store = Object.entries(store).map(([id, n]) => ({ id, n })));

/** Depots and a relay along the street; the citizens have come and taken their places. */
function camp(parts: Part[], porters = 2) {
  const h = hamlet([...parts, ["relay", "relay", 12]]);
  const s = conf(h.s, h.id.relay, { crew: porters });
  return { s: pass(s, 120), id: h.id };
}

/** Every piece of `item` in the buildings and in the hands of the carriers (the player touches nothing). */
const total = (s: GameState, item: string) =>
  s.placed.reduce((n, p) => n + amountOf(p.store, item) + amountOf(p.input, item), 0) +
  carriers(s).reduce((n, z) => n + (z.carry?.id === item ? z.carry.n : 0), 0);

const busy = (s: GameState) => carriers(s).filter((z) => z.trip || z.carry);

/** Runs until nothing is carried and nothing moves for a long while; fails when it never stops. */
function still(s: GameState, max = 900): GameState {
  const shot = (s: GameState) => JSON.stringify([s.placed.map((p) => [p.store, p.input]), carriers(s).map((z) => [z.carry, z.trip ?? null])]);
  let same = 0, last = "";
  for (let t = 0; t < max; t++) {
    s = pass(s, 1);
    const now = shot(s);
    same = now === last && !busy(s).length ? same + 1 : 0;
    last = now;
    if (same >= 60) return s;
  }
  throw new Error(`never still: ${last}`);
}

Deno.test("flow: nothing set, nothing moves between depots; only a depot takes the setting", () => {
  const h = camp([["a", "woodpile", 16], ["b", "granary", 22]]);
  hold(h.s, h.id.a, { wood: 40 });
  const s = still(h.s);
  assertEquals([has(s, h.id.a, "wood"), has(s, h.id.b, "wood")], [40, 0]);
  assert(carriers(s).some((z) => z.job === h.id.relay), "the carriers are there");
  const no = sim(s, { type: "configure", id: h.id.relay, set: { flow: "in" } } as never);
  assertEquals((no.events[0] as { reason?: string }).reason, "conf_not_for");
  assertEquals(at(conf(conf(s, h.id.a, { flow: "in", priority: 2 }), h.id.a, { flow: null, priority: 1 }), h.id.a).conf, undefined);
});

Deno.test("flow: an importer fetches from the others, above their keep, no more than its stacks", () => {
  const h = camp([["a", "woodpile", 16], ["b", "granary", 22]]);
  hold(h.s, h.id.a, { wood: 80, stone: 15 });
  let s = conf(h.s, h.id.a, { keep: { wood: 8 } });
  s = conf(s, h.id.b, { flow: "in", stacks: { wood: 1, stone: 2 } });
  s = still(s);
  assertEquals([has(s, h.id.a, "wood"), has(s, h.id.b, "wood"), has(s, h.id.a, "stone"), has(s, h.id.b, "stone")], [20, 60, 0, 15]);
});

Deno.test("flow: an exporter fills the importers first, then the others, and keeps what it must", () => {
  const h = camp([["out", "woodpile", 16], ["plain", "granary", 18], ["in", "granary", 30]]);
  hold(h.s, h.id.out, { fiber: 90 });
  let s = conf(h.s, h.id.out, { flow: "out", keep: { fiber: 5 } });
  s = conf(s, h.id.in, { flow: "in", stacks: { fiber: 1 } });
  s = still(s);
  assertEquals([has(s, h.id.out, "fiber"), has(s, h.id.in, "fiber"), has(s, h.id.plain, "fiber")], [5, 60, 25]);
});

Deno.test("flow: goods only go up (exporter, normal, importers by priority), with several carriers, and nothing is lost", () => {
  const h = camp([["out", "woodpile", 16], ["out2", "woodpile", 18], ["plain", "granary", 20], ["low", "granary", 24], ["low2", "granary", 28], ["high", "granary", 32]], 4);
  hold(h.s, h.id.out, { wood: 40 });
  hold(h.s, h.id.out2, { stone: 30 });
  hold(h.s, h.id.plain, { wood: 50, stone: 50 });
  let s = conf(h.s, h.id.out, { flow: "out" });
  s = conf(s, h.id.out2, { flow: "out" });
  s = conf(s, h.id.low, { flow: "in" });
  s = conf(s, h.id.low2, { flow: "in" });
  s = conf(s, h.id.high, { flow: "in", priority: 2, stacks: { wood: 1, stone: 1 } });
  for (let t = 0; t < 300; t++) {
    s = pass(s, 1);
    assertEquals([total(s, "wood"), total(s, "stone")], [90, 80]);
  }
  s = still(s);
  assertEquals([has(s, h.id.high, "wood"), has(s, h.id.high, "stone")], [60, 60]);
  for (const id of [h.id.out, h.id.out2, h.id.plain]) assertEquals(at(s, id).store, []);
  // two importers of the same priority take nothing from each other
  assertEquals([has(s, h.id.low, "wood") + has(s, h.id.low2, "wood"), has(s, h.id.low, "stone") + has(s, h.id.low2, "stone")], [30, 20]);
});

Deno.test("flow: places of an age take no older item from an exporter", () => {
  const h = camp([["out", "granary", 16], ["young", "woodpile", 22]]);
  assertEquals(itemAge(R, "late"), 2);
  hold(h.s, h.id.out, { late: 10, wood: 10 });
  const s = still(conf(conf(h.s, h.id.out, { flow: "out" }), h.id.young, { flow: "in" }));
  assertEquals([has(s, h.id.out, "late"), has(s, h.id.young, "late"), has(s, h.id.young, "wood")], [10, 0, 10]);
});

/** A workshop short of wood, a source, and an importer; one carrier. The first trip it chooses. */
function firstTrip(priority: number, full = false): { exchange: boolean; work: string } {
  const h = hamlet([["a", "woodpile", 16], ["shop", "carpenter", 20], ["b", "granary", 24], ["relay", "relay", 12]]);
  let s = conf(h.s, h.id.relay, { crew: 1 });
  s = conf(s, h.id.shop, { crew: 0 });
  s = conf(s, h.id.b, { flow: "in", priority });
  for (let t = 0; t < 200 && !carriers(s).some((z) => z.job === h.id.relay && z.phase === "wait"); t++) s = pass(s, 1);
  hold(s, h.id.a, { wood: 40 });
  if (full) at(s, h.id.shop).store = [{ id: "plank", n: 8 }];
  let z: Citizen | undefined;
  for (let t = 0; t < 40 && !z; t++) {
    s = pass(s, 0.25);
    z = carriers(s).find((q) => q.trip);
  }
  const work = z!.trip!.work;
  return { exchange: !!z!.trip!.store, work: work === h.id.shop ? "shop" : work === h.id.b ? "b" : String(work) };
}

Deno.test("flow: exchanges and workshops share one order of priority", () => {
  assertEquals(firstTrip(1), { exchange: false, work: "shop" });
  assertEquals(firstTrip(2), { exchange: true, work: "b" });
  assertEquals(firstTrip(0), { exchange: false, work: "shop" });
  // a workshop stopped by its full output: before an exchange of its priority or lower, after a higher one
  assertEquals(firstTrip(1, true), { exchange: false, work: "shop" });
  assertEquals(firstTrip(2, true), { exchange: true, work: "b" });
});

Deno.test("flow: a workshop keeps the nearest depot both ways, and an exporter near it receives, then sends on", () => {
  const h = hamlet([["near", "woodpile", 17], ["shop", "carpenter", 20], ["far", "granary", 34], ["relay", "relay", 18]]);
  let s = conf(h.s, h.id.near, { flow: "out", priority: 0 });
  s = conf(s, h.id.far, { priority: 2 });
  s = pass(s, 120);
  hold(s, h.id.near, {});
  at(s, h.id.shop).store = [{ id: "plank", n: 8 }];
  const carried = new Set<number>();
  for (let t = 0; t < 400; t++) {
    s = pass(s, 0.25);
    for (const z of carriers(s)) if (z.carry?.id === "plank" && z.phase === "toStore" && !carried.has(z.depot!)) carried.add(z.depot!);
  }
  assertEquals([...carried], [h.id.near, h.id.far]); // the near exporter received them, then sent them on
  s = still(s);
  assertEquals([has(s, h.id.near, "plank"), has(s, h.id.far, "plank")], [0, total(s, "plank")]);
  // fed from the nearest one too: both hold wood, the near one gives
  s = conf(conf(s, h.id.near, { flow: null }), h.id.shop, { crew: 0 }); // fed, but nothing is consumed
  hold(s, h.id.near, { wood: 40 });
  hold(s, h.id.far, { wood: 40 });
  at(s, h.id.shop).input = [];
  s = still(s);
  assertEquals(has(s, h.id.far, "wood"), 40);
  assert(has(s, h.id.near, "wood") < 40);
});

Deno.test("flow: a post drops in the nearest depot, exporter or not, priority or not", () => {
  const h = hamlet([["near", "woodpile", 16], ["far", "granary", 30], ["poste", "fibrepicker", 18]].map(([n, b, x]) => [n, b, x, FIBRE] as [string, string, number, typeof FIBRE]));
  let s = conf(h.s, h.id.near, { flow: "out", priority: 0 });
  s = conf(s, h.id.far, { priority: 2 });
  s = pass(s, 300, FIBRE);
  assert(has(s, h.id.near, "fiber") > 0);
  assertEquals(has(s, h.id.far, "fiber"), 0); // no carrier: it stays where the post put it
});

/** A carrier standing at the far depot: which one it goes to, to feed the workshop that lies beside the near one. */
function sourceOf(near: Record<string, number>, keep = 0): string {
  const h = hamlet([["near", "woodpile", 18], ["shop", "carpenter", 20], ["far", "granary", 34], ["relay", "relay", 30]]);
  let s = conf(conf(h.s, h.id.relay, { crew: 1 }), h.id.shop, { crew: 0 });
  if (keep) s = conf(s, h.id.near, { keep: { wood: keep } });
  for (let t = 0; t < 200 && !carriers(s).some((z) => z.job === h.id.relay && z.phase === "wait"); t++) s = pass(s, 1);
  hold(s, h.id.near, near);
  hold(s, h.id.far, { wood: 40 });
  for (const z of carriers(s)) if (z.job === h.id.relay) z.at = h.id.far;
  for (let t = 0; t < 40; t++) {
    s = pass(s, 0.25);
    const z = carriers(s).find((q) => q.trip || q.carry);
    const source = z?.trip?.source ?? (z?.carry ? z.from : null);
    if (source !== null && source !== undefined) return source === h.id.near ? "near" : "far";
  }
  return "none";
}

Deno.test("flow: a workshop is fed from the depot nearest to it, wherever the carrier stands; else from the next one", () => {
  assertEquals(sourceOf({ wood: 40 }), "near");
  assertEquals(sourceOf({ stone: 40 }), "far");
  assertEquals(sourceOf({ wood: 10 }, 10), "far"); // the near one is at its keep
});

Deno.test("flow: a carrier or a post worker let go loses nothing", () => {
  const h = hamlet([["shop", "carpenter", 20], ["pile", "woodpile", 24], ["relay", "relay", 12]]);
  let s = conf(h.s, h.id.shop, { crew: 0 });
  s = pass(s, 120);
  at(s, h.id.shop).store = [{ id: "plank", n: 8 }];
  for (let t = 0; t < 200 && !carriers(s).some((z) => z.carry?.id === "plank"); t++) s = pass(s, 0.25);
  assert(carriers(s).some((z) => z.carry?.id === "plank"), "a load of planks is in hands");
  const off = conf(structuredClone(s), h.id.relay, { off: true });
  assertEquals([total(off, "plank"), has(off, h.id.shop, "plank"), busy(off).length], [8, 8, 0]); // back to the output
  const gone = sim(sim(structuredClone(s), { type: "move", x: 12, y: 2 }).state, { type: "dismantle", id: h.id.relay } as never).state;
  assertEquals(total(pass(gone, 60), "plank"), 8);
  // the output filled up meanwhile: a depot takes it
  const full = structuredClone(s);
  at(full, h.id.shop).store = [{ id: "plank", n: 8 }];
  const before = total(full, "plank"), put = conf(full, h.id.relay, { off: true });
  assertEquals(total(put, "plank"), before);
  assert(has(put, h.id.pile, "plank") > 0);
  // a post worker with a load, its post switched off, then another job
  const p = hamlet([["pile", "woodpile", 16], ["poste", "fibrepicker", 18]].map(([n, b, x]) => [n, b, x, FIBRE] as [string, string, number, typeof FIBRE]));
  let q = p.s;
  for (let t = 0; t < 800 && !q.citizens.some((z) => z.job === p.id.poste && z.carry?.n); t++) q = pass(q, 0.25, FIBRE);
  const made = total(q, "fiber");
  assert(made > 0, "the worker holds something");
  q = conf(q, p.id.poste, { off: true });
  assertEquals([total(q, "fiber"), q.citizens.filter((z) => z.carry?.n).length], [made, 0]);
});

Deno.test("flow: a save in the middle of a trip, a change of setting, a full or removed depot: all ends cleanly", () => {
  const h = camp([["a", "woodpile", 16], ["b", "granary", 34], ["c", "granary", 24]], 2);
  hold(h.s, h.id.a, { wood: 60 });
  const start = conf(h.s, h.id.b, { flow: "in" });
  /** Runs until a carrier is on the way in that phase of an exchange. */
  const until = (s: GameState, phase: "toSource" | "toStore") => {
    for (let t = 0; t < 400; t++) {
      if (carriers(s).some((z) => z.phase === phase && (phase === "toSource" ? z.trip?.store : z.carry && z.depot === h.id.b))) return s;
      s = pass(s, 0.25);
    }
    throw new Error(`no carrier ${phase}`);
  };
  const end = (s: GameState) => {
    s = still(s);
    assertEquals(total(s, "wood"), 60);
    assertEquals(busy(s), []);
    return s;
  };
  for (const phase of ["toSource", "toStore"] as const) {
    const mid = until(structuredClone(start), phase);
    const back = parse(serialize(mid)).state!;
    assertEquals(back.citizens.map((z) => z.trip ?? null), mid.citizens.map((z) => z.trip ?? null));
    assertEquals(has(end(back), h.id.b, "wood"), 60);
    // the setting changes
    end(conf(structuredClone(mid), h.id.b, { flow: null }));
    end(conf(conf(structuredClone(mid), h.id.b, { flow: "out" }), h.id.a, { flow: "in" }));
    // the destination fills up
    const filled = structuredClone(mid);
    hold(filled, h.id.b, { stone: 200 });
    end(filled);
    // the path is cut, the relay is switched off and on again
    end(sim(structuredClone(mid), { type: "path", tiles: [{ x: 29, y: 0 }], on: false }).state);
    let off = pass(conf(structuredClone(mid), h.id.relay, { off: true }), 60);
    assertEquals(total(off, "wood"), 60);
    off = conf(off, h.id.relay, { off: false, crew: 2 });
    end(pass(off, 60));
    // the storage it walks to, or the relay itself, is taken back
    const gone = (id: number) => {
      const near = sim(structuredClone(mid), { type: "move", x: id === h.id.relay ? 12 : 34, y: 2 }).state;
      const r = sim(near, { type: "dismantle", id } as never);
      assert(!r.state.placed.some((p) => p.id === id), JSON.stringify(r.events));
      return r.state;
    };
    const noDest = gone(h.id.b); // (empty: nothing has reached it yet)
    end(noDest);
    assertEquals(total(pass(gone(h.id.relay), 60), "wood"), 60);
  }
  // an older save, and a setting that is not one
  const bad = structuredClone(start);
  (at(bad, h.id.a) as { conf?: unknown }).conf = { flow: "sideways" };
  const read = parse(serialize(bad)).state!;
  assertEquals([at(read, h.id.a).conf, at(read, h.id.b).conf], [undefined, { flow: "in" }]);
});
