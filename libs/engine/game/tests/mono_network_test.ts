/** A whole network: a mine, two storages and a workshop quarter on one ring, three lines, three trains, and signals. */
import { assert, assertEquals } from "@std/assert";
import type { Ctx } from "../ctx.ts";
import { trainRoom } from "../mono/waits.ts";
import { holds, stepMono } from "../mono/run.ts";
import type { MonoOp, MonoOrder, MonoStep, Side } from "../mono/types.ts";
import { lineOf, sideTo } from "../mono/way.ts";
import { amountOf } from "../goods/piles.ts";
import { reduce } from "../state.ts";
import type { Action, BuildDef, GameState, Placed, Rules } from "../types.ts";
import { game, give, refused, rules as base } from "./helpers.ts";

const wood = (n: number) => [{ id: "wood", n }];
const R: Rules = structuredClone(base);
R.settings.mono = { needs: "mono", ground: wood(1), raised: wood(1), signal: wood(1), station: wood(1), stop: wood(1), depot: wood(1), depotAway: 3, train: wood(1), wagon: wood(1), maxWagons: 4, wagonCap: 20, loadRate: 4, speed: 3, reach: 6, perQuarter: 2 };
const add = (id: string, family: string | null, more: Partial<BuildDef>) =>
  R.builds.push({ ...R.builds.find((b) => b.id === "woodpile")!, id, ...(family ? { grows: { config: id, family, reach: 8, kinds: [] } } : {}), ...more } as unknown as BuildDef);
add("q_store", "store", {});
add("q_mine", "mine", { role: "other" });
add("pit", null, { role: "post", extractor: { item: "stone", perMin: 10, need: 0, radius: 3 } } as Partial<BuildDef>);
add("q_craft", "craft", { role: "workshop", workshop: { in: [{ id: "stone", n: 2 }], out: [{ id: "rope", n: 1 }], seconds: 5, inCap: 60, outCap: 60 } } as Partial<BuildDef>);

const quarter = (id: number, build: string, x: number, y: number, store: Placed["store"] = []): Placed => ({
  id, build, x, y, r: 0, cells: [{ x, y }], age: 1, progress: 1, built: true, worker: null, supply: null, input: [], store,
  grow: { seed: 1, level: 0, names: [""], grown: [[0, 0, 0, 0, 0]], closed: [], done: [] },
} as unknown as Placed);

const W = 40, H = 24, MINE = 901, FIRST = 902, CRAFT = 903, SECOND = 904, PIT = 905;
/** The ring, in the order of travel: along y = 0, down, back along y = H, up. */
const RING: string[] = [
  ...Array.from({ length: W }, (_, i) => `${i},0`), ...Array.from({ length: H }, (_, i) => `${W},${i}`),
  ...Array.from({ length: W }, (_, i) => `${W - i},${H}`), ...Array.from({ length: H }, (_, i) => `0,${H - i}`),
];
const links = (a: string, b: string, c: string) => (1 << sideTo(b, a)) | (1 << sideTo(b, c));

function network(signals: boolean): GameState {
  let s = give(game(), { wood: 900 });
  s.unlocks.push("mono"), s.nextId = 1000;
  s.placed.push(quarter(MINE, "q_mine", 8, 3), quarter(FIRST, "q_store", 28, 3), quarter(CRAFT, "q_craft", 28, H + 3, [{ id: "rope", n: 30 }]), quarter(SECOND, "q_store", 8, H + 3));
  s.placed.push({ ...quarter(PIT, "pit", 9, 3, [{ id: "stone", n: 50 }]), grow: undefined, part: { of: MINE, kind: "pit", n: 1 } } as unknown as Placed);
  const does = (op: MonoOp) => {
    const r = reduce(s, { type: "mono", ...op } as Action, R);
    assertEquals(refused(r.events), undefined);
    s = r.state;
  };
  for (const [of, x, y] of [[MINE, 8, 0], [FIRST, 28, 0], [CRAFT, 28, H], [SECOND, 8, H]]) {
    const turn = [0, 1, 2, 3].find((t) => {
      const r = reduce(s, { type: "mono", op: "station", of, x, y, turn: t as Side }, R), made = r.state.mono?.stations.at(-1);
      return !refused(r.events) && made && lineOf(made).every((k) => RING.includes(k));
    });
    assert(turn !== undefined, `no station for ${of}`);
    does({ op: "station", of, x, y, turn: turn as Side });
  }
  does({ op: "depot", x: 20, y: 12, turn: 3 });
  const [mine, first, craft, second, depot] = s.mono!.stations;
  // the ring, and the branch of the depot up to it
  const door = lineOf(depot)[2], [dx, dy] = door.split(",").map(Number), join = `${dx},0`;
  const steps: MonoStep[] = RING.map((k, i) => ({ key: k, tile: { ...s.mono!.track[k], h: 3, links: links(RING.at(i - 1)!, k, RING[(i + 1) % RING.length]) | (k === join ? 2 : 0) } }));
  for (let y = dy; y > 0; y--) steps.push({ key: `${dx},${y}`, tile: { ...(y === dy ? s.mono!.track[door] : {}), h: Math.min(3, Math.max(0, dy - y - 1)), links: 10, ...(dy - y >= 1 && dy - y <= 3 ? { up: 3 as Side } : {}) } });
  does({ op: "track", steps });
  if (signals) {
    const plain = (k: string) => s.mono!.track[k].station === undefined && k !== join && !["0,0", `${W},0`, `${W},${H}`, `0,${H}`].includes(k);
    const set = RING.flatMap((key, i) => {
      const next = RING[(i + 1) % RING.length];
      return plain(key) && (!plain(next) || i % 10 === 0) ? [{ key, signal: { side: sideTo(key, next), kind: "path" as const } }] : [];
    });
    does({ op: "signals", set: [...set, { key: `${dx},2`, signal: { side: 3, kind: "path", both: true } }] });
  }
  const load = (station: number, item: string): MonoOrder => ({ station, take: [item], drop: false, until: "done" });
  const leave = (station: number): MonoOrder => ({ station, take: "none", drop: true, until: "done" });
  does({ op: "newLine", orders: [load(mine.id, "stone"), leave(first.id)] });
  does({ op: "newLine", orders: [load(first.id, "stone"), leave(craft.id)] });
  does({ op: "newLine", orders: [load(craft.id, "rope"), leave(second.id)] });
  for (const l of s.mono!.lines) does({ op: "train", depot: depot.id, wagons: 1, line: l.id });
  return s;
}

/** Ten minutes of trains: the longest wait at a signal, and what stands where at the end. */
function play(start: GameState) {
  const c: Ctx = { s: structuredClone(start), rules: R, events: [] }, waited = new Map<number, number>();
  let longest = 0;
  for (let i = 0; i < 2400; i++) {
    stepMono(c, 0.25);
    const taken = new Set<string>();
    for (const t of c.s.mono!.trains) {
      for (const k of holds(c.s.mono!.track, t)) assert(!taken.has(k), `two trains on ${k}`), taken.add(k);
      waited.set(t.id, t.why === "signal" || t.why === "stuck" ? waited.get(t.id)! + 0.25 || 0.25 : 0);
      longest = Math.max(longest, waited.get(t.id)!);
    }
  }
  const at = (id: number) => c.s.placed.find((p) => p.id === id)!;
  return { longest, pit: amountOf(at(PIT).store, "stone"), craft: amountOf(at(CRAFT).input, "stone"), rope: amountOf(at(SECOND).store, "rope") };
}

Deno.test("mine to storage, storage to workshops, workshops to the other storage: with signals all is carried and nobody is stuck", () => {
  const end = play(network(true));
  assertEquals([end.pit, end.craft, end.rope], [0, 50, 30]);
  assert(end.longest < 60, `${end.longest} s at a signal`);
});

Deno.test("the same network without signals is slower or stuck", () => {
  assert(play(network(false)).longest > play(network(true)).longest);
});

Deno.test("the workers leave one train load at their post, only while a line with a train takes it there", () => {
  const s = network(true), pit = s.placed.find((p) => p.id === PIT)!;
  assertEquals([trainRoom(s, R, pit, "stone"), trainRoom(s, R, pit, "wood")], [20, 0]);
  assertEquals(trainRoom({ ...s, mono: { ...s.mono!, trains: s.mono!.trains.slice(1) } }, R, pit, "stone"), 0);
});
