import { assert, assertEquals } from "@std/assert";
import { armEnds } from "../machines/arms.ts";
import { checkRules, formatRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed } from "../types.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const build = (id: string, more: Record<string, unknown>) => ({ id, name: id, building: id, look: id, role: "other", age: 1, seconds: 1, cost: [], ...more });
const file = {
  ...raw,
  settings: { ...raw.settings, pathKinds: { earth: { speed: 1 }, strap: { speed: 1 } } },
  builds: [
    ...raw.builds,
    build("arm", { arm: true }),
    build("wind", { power: { gives: 9 } }),
    build("saw", { role: "workshop", workshop: { in: [{ id: "wood", n: 50 }], out: [{ id: "stone", n: 1 }], seconds: 500, inCap: 99, outCap: 100 } }),
    build("store", { role: "depot", capacity: 1000 }),
  ],
};
const rules = checkRules(file).rules;
rules.settings.current = { from: 5, need: { "5": 2 }, needs: "lines", line: [] };
const powered = structuredClone(rules);
powered.builds.push({ ...powered.builds.find((b) => b.id === "store")!, id: "works", role: "other", age: 5, grows: { config: "works", family: "craft", reach: 8, kinds: [{ id: "wind", name: "wind", cost: [] }] } as never });

const put = (s: GameState, id: string, x: number, y: number, more: Partial<Placed> = {}): Placed => {
  const p: Placed = { id: s.nextId++, build: id, x, y, r: 3, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
  s.placed.push(p);
  return p;
};
const pass = (s: GameState, seconds: number, by = rules) => {
  for (let i = 0; i < seconds * 4; i++) s = reduce(s, { type: "tick", dt: 0.25 }, by).state;
  return s;
};
const n = (s: GameState, id: number, list: "store" | "input", item: string) => s.placed.find((p) => p.id === id)![list].find((x) => x.id === item)?.n ?? 0;
const held = (s: GameState) => s.placed.filter((p) => p.arm?.item).length + (s.belts ?? []).reduce((a, b) => a + (b.line?.length ?? 0), 0);

Deno.test("arms: R turns what is behind and in front", () => {
  const p = { r: 3, cells: [{ x: 5, y: 5 }] } as Placed;
  assertEquals(armEnds(p), { back: "4,5", front: "6,5" });
  assertEquals(armEnds({ ...p, r: 0 }), { back: "5,4", front: "5,6" });
});

Deno.test("arms: store, arm, belt, arm, workshop; nothing is lost, and the rules keep `arm`", () => {
  assert(formatRules(rules).includes('"arm": true'));
  let s = newGame(rules, { seed: 1 });
  s.paths = Object.fromEntries([2, 3, 4].map((x) => [`${x},0`, "strap" as const]));
  s.belts = [{ tiles: ["2,0", "3,0", "4,0"], acc: 0 }];
  const depot = put(s, "store", 0, 0, { store: [{ id: "wood", n: 100 }] });
  const first = put(s, "arm", 1, 0), second = put(s, "arm", 5, 0), saw = put(s, "saw", 6, 0);
  s = pass(s, 60);
  const got = n(s, saw.id, "input", "wood"), left = n(s, depot.id, "store", "wood");
  assert(got >= 8, `by the crank: ${got}`);
  assertEquals(left + got + held(s), 100);
  const load = parse(serialize(s)).state!;
  assertEquals(load.placed.find((p) => p.id === first.id)!.arm, s.placed.find((p) => p.id === first.id)!.arm);
  assertEquals(load.placed.find((p) => p.id === second.id)!.arm, s.placed.find((p) => p.id === second.id)!.arm);
});

Deno.test("arms: near a fed quarter they are much faster", () => {
  let s = newGame(powered, { seed: 1 });
  put(s, "store", 0, 0, { store: [{ id: "wood", n: 100 }] });
  put(s, "arm", 1, 0);
  const saw = put(s, "saw", 2, 0);
  const q = put(s, "works", 1, 2, { grow: { seed: 1, level: 0, names: [""], grown: [], closed: [], done: [] } });
  put(s, "wind", 1, 2, { part: { of: q.id, kind: "wind", n: 1 } as never });
  s = pass(s, 30, powered);
  assert(n(s, saw.id, "input", "wood") >= 20, `${n(s, saw.id, "input", "wood")}`);
});

Deno.test("arms: a sorting arm takes only the picked item", () => {
  let s = newGame(rules, { seed: 1 });
  const from = put(s, "store", 0, 0, { store: [{ id: "wood", n: 20 }, { id: "stone", n: 20 }] });
  const arm = put(s, "arm", 1, 0), to = put(s, "store", 2, 0);
  s = reduce(s, { type: "configure", id: arm.id, set: { only: ["stone"] } }, rules).state;
  s = pass(s, 60);
  assertEquals([n(s, from.id, "store", "wood"), n(s, to.id, "store", "wood")], [20, 0]);
  assert(n(s, to.id, "store", "stone") > 0);
});
