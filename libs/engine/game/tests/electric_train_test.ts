/** The electric locomotive: paid in steel and wire at a late age, no coal, quick with current, creeping without. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Ctx } from "../ctx.ts";
import { railNet } from "../railNet.ts";
import { ELECTRIC_SPEED, SPEED, stepTrain } from "../trains.ts";
import type { Train } from "../trainTypes.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const build = (id: string, more: Record<string, unknown>) => ({ id, name: id, building: id, look: id, role: "other", age: 1, seconds: 1, cost: [], ...more });
const rules = checkRules({
  ...raw,
  items: [...raw.items, { id: "steel", name: "acier", stack: 100 }, { id: "wire", name: "fil", stack: 100 }],
  builds: [...raw.builds, build("pole", { pole: { radius: 4 } }), build("dynamo", { power: { grid: "electric", gives: 9 } })],
}).rules;

/** The top speed reached on 60 tiles of `kind`, with or without a power source by the first station. */
function top(kind: "rail" | "erail", powered: boolean): { speed: number; why?: string; coal: number } {
  const s = newGame(rules, { seed: 1 });
  const tiles = Array.from({ length: 60 }, (_, i) => `${i},0`);
  s.paths = Object.fromEntries(tiles.map((k) => [k, kind]));
  if (powered) s.placed.push({ id: 90, build: "pole", x: 0, y: 1, r: 0, built: true, progress: 1, cells: [{ x: 0, y: 1 }], store: [], input: [], worker: null, supply: null }, { id: 91, build: "dynamo", x: 1, y: 1, r: 0, built: true, progress: 1, cells: [{ x: 1, y: 1 }], store: [], input: [], worker: null, supply: null });
  const t: Train = { id: 1, wagons: 0, electric: true, tiles, at: 4, clear: 59, speed: 0, cargo: [], coal: 0, stops: [], stop: 0, waiting: false, waited: 0, acc: 0, gas: 1 };
  let speed = 0;
  for (let i = 0; i < 40; i++) {
    stepTrain({ s, rules, events: [] } as unknown as Ctx, railNet(s.paths), [t], [{ id: 1, name: "A", x: 0, y: 0 }], t, 0.2);
    speed = Math.max(speed, t.speed);
  }
  return { speed, why: t.why, coal: t.coal };
}

Deno.test("electric train: quick with current, creeping on plain rail or with no current, never any coal", () => {
  const on = top("erail", true);
  assertEquals([on.speed, on.why, on.coal], [SPEED * ELECTRIC_SPEED, undefined, 0]);
  for (const off of [top("rail", true), top("erail", false)]) assert(off.speed < SPEED / 2, String(off.speed));
});

Deno.test("electric train: not before age 9", () => {
  const s = newGame(rules, { seed: 1 });
  s.age = 7;
  s.paths = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`${i},0`, "erail" as const]));
  s.rail = { stations: [{ id: 1, name: "A", x: 10, y: 0 }], trains: [] };
  const r = reduce(s, { type: "rail", op: "train", station: 1, wagons: 0, electric: true }, rules);
  assertEquals(r.state.rail!.trains.length, 0);
});
