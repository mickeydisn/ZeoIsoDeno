/**
 * What the age-2 tests share: the fixture rules plus the age-2 builds (same numbers as the real
 * file), and a small hamlet along one street where the workshops, posts and relay are put.
 */
import { assertEquals } from "@std/assert";
import { add } from "../goods/inventory.ts";
import { flows } from "../goods/flows.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Point, Rules, WorldView } from "../types.ts";

// ---------- the rules of these tests ----------

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
raw.settings.arrivalEvery = 2; // citizens come quickly: the tests are about the workshops
raw.settings.arrivalFirst = 2;
// the real numbers of the posts (the fixture has slower ones)
raw.builds.find((b: { id: string }) => b.id === "gatherer").extractor.perMin = 12;
raw.items.push(
  { id: "plank", name: "Planche", stack: 20 },
  { id: "bark", name: "Écorce peinte", stack: 20 },
);
const st = (id: string, n: number) => ({ id, n });
const ws = (i: unknown[], o: unknown[], seconds: number, inCap: number, outCap: number) => ({ in: i, out: o, seconds, inCap, outCap });
raw.builds.push(
  { id: "ropewalk", name: "Cordier", building: "cordier", look: "cordier", role: "workshop", age: 1, seconds: 1, cost: [],
    workshop: ws([st("fiber", 3)], [st("rope", 1)], 6, 12, 8) },
  { id: "carpenter", name: "Charpentier", building: "charpentier", look: "charpentier", role: "workshop", age: 1, seconds: 1, cost: [],
    workshop: ws([st("wood", 2)], [st("plank", 1)], 5, 12, 8) },
  { id: "engraver", name: "Graveur", building: "graveur", look: "graveur", role: "workshop", age: 1, seconds: 1, cost: [],
    workshop: ws([st("plank", 1), st("rope", 1)], [st("bark", 1)], 10, 6, 8) },
  { id: "relay", name: "Relais de porteurs", building: "relais", look: "relais", role: "relay", age: 1, seconds: 1, cost: [], porters: 2 },
  { id: "granary", name: "Grenier", building: "grenier", look: "grenier", role: "depot", age: 1, seconds: 1, cost: [], capacity: 200 },
);
raw.unlocks.push({ id: "grenier", name: "Le grenier", text: "", cost: [st("bark", 1)], seconds: 1, effects: { builds: ["granary"] } });
// the ore on the ground: one tile = one plant, 1 piece a gesture, never grows back
raw.items.push(
  { id: "iron_ore", name: "Minerai de fer", stack: 20 },
  { id: "coal", name: "Charbon", stack: 20 },
  { id: "iron_ingot", name: "Lingot de fer", stack: 20 },
);
for (const [label, item, n] of [["vox_ore_iron", "iron_ore", 120], ["vox_ore_iron_mid", "iron_ore", 60], ["vox_ore_iron_low", "iron_ore", 30],
  ["vox_ore_coal", "coal", 120], ["vox_ore_coal_low", "coal", 30]] as [string, string, number][]) {
  raw.harvest.push({ sheet: "VoxRock", label, gives: st(item, n), hits: n, regrow: null });
}
raw.builds.push(
  { id: "ironmine", name: "Mine de fer", building: "mine_fer", look: "mine_fer", role: "post", age: 1, seconds: 1, cost: [],
    extractor: { item: "iron_ore", perMin: 10, need: 4, radius: 3, fewCode: "few_rocks" } },
  { id: "coalmine", name: "Charbonnage", building: "mine_charbon", look: "mine_charbon", role: "post", age: 1, seconds: 1, cost: [],
    extractor: { item: "coal", perMin: 10, need: 4, radius: 3, fewCode: "few_rocks" } },
  { id: "smelter_iron", name: "Bas fourneau (fer)", building: "bas_fourneau", look: "bas_fourneau", role: "workshop", age: 1, seconds: 1, cost: [],
    workshop: ws([st("iron_ore", 2), st("coal", 1)], [st("iron_ingot", 1)], 12, 12, 8) },
);
raw.unlocks.push(
  { id: "pont", name: "Le pont de rondins", text: "", cost: [st("tablet", 1)], needs: ["hotte"], seconds: 1, effects: { bridge: 2 } },
  { id: "mines", name: "Les mines", text: "", cost: [st("bark", 1)], needs: ["grenier"], seconds: 1, effects: {} },
);
const checked = checkRules(raw);
assertEquals(checked.problems, []);
export const R: Rules = checked.rules;

// ---------- a small hamlet along one street ----------

/** A world with `n` plants of one kind near any point (for the posts). */
export const plants = (sheet: string, label: string, n: number): WorldView => ({
  near: (x, y) => Array.from({ length: n }, (_, i) => ({ x: x + 1 + (i % 3), y: y + 1 + Math.floor(i / 3), sheet, label })),
});
export const FIBRE = plants("VoxFlower", "vox_plant_bush", 8);
export const TREES = plants("VoxTree", "vox_tree_oak", 8);

export const sim = (s: GameState, a: Action, v?: WorldView) => reduce(s, a, R, v);

export function give(s: GameState, items: Record<string, number>): GameState {
  const out = structuredClone(s);
  out.inventory.size = 40;
  for (const [id, n] of Object.entries(items)) out.inventory = add(out.inventory, R.items, id, n).inv;
  return out;
}

export function pass(s: GameState, seconds: number, view?: WorldView): GameState {
  for (let t = 0; t < seconds - 1e-9; t += 0.25) s = sim(s, { type: "tick", dt: Math.min(0.25, seconds - t) }, view).state;
  return s;
}

/** Places and builds at once (the player stands next to it). Returns the new state and the id. */
export function put(s: GameState, build: string, x: number, y: number, view?: WorldView): { s: GameState; id: number } {
  s = sim(s, { type: "move", x: x + 1, y }).state;
  const p = sim(s, { type: "place", build, x, y, r: 0, cells: [{ x, y }] }, view);
  const placed = p.events.find((e) => e.type === "placed");
  if (!placed || placed.type !== "placed") throw new Error(`place ${build}: ${JSON.stringify(p.events)}`);
  const w = sim(p.state, { type: "work", id: placed.id, dt: 100 });
  return { s: w.state, id: placed.id };
}

export const street = (from: number, to: number): Point[] => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y: 0 }));

export interface Hamlet {
  s: GameState;
  /** ids by name */
  id: Record<string, number>;
}

/**
 * Along the street y = 0 (path tiles from x = 1): a hut at the west end, the buildings one tile
 * under the street. `parts` lists what to build, in this order, with its x position.
 */
export function hamlet(parts: [name: string, build: string, x: number, view?: WorldView][], stock: Record<string, number> = {}): Hamlet {
  let s = give(newGame(R, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), { wood: 200, stone: 100, fiber: 100, rope: 20 });
  const id: Record<string, number> = {};
  for (const [name, build, x, view] of [["hut1", "hut", 0], ["hut2", "hut", -2], ["hut3", "hut", -4], ["fire", "campfire", -6], ...parts] as [string, string, number, WorldView?][]) {
    const y = name.startsWith("hut") || name === "fire" ? -1 : 1; // the huts above the street, the rest under it
    const r = put(s, build, x, y, view);
    s = r.s;
    id[name] = r.id;
  }
  s = sim(s, { type: "path", tiles: street(-5, 40), on: true }).state;
  // stock in the reserve, by hand
  const pileX = (parts.find((p) => p[0] === "pile") ?? ["", "", 0])[2];
  for (const [item, n] of Object.entries(stock)) {
    s = give(s, { [item]: n });
    s = sim(s, { type: "move", x: pileX, y: 2 }).state;
    s = sim(s, { type: "deposit", id: id.pile, item, n }).state;
  }
  return { s: sim(s, { type: "move", x: 0, y: 3 }).state, id };
}

export const flowOf = (s: GameState, id: number) => flows(s, R).buildings.find((b) => b.id === id)!;
export const perMin = (s: GameState, item: string) => flows(s, R).items.find((i) => i.item === item)!.producedPerMin;
export const why = (s: GameState, id: number) => flowOf(s, id).why?.code;

