/** The town totem: its look follows the town, its square, the conversion of an older save, its pictures. */
import { assert, assertEquals } from "@std/assert";
import { footprintOf } from "../footprints.ts";
import { parse } from "../save.ts";
import { availableBuilds, checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import { add } from "../inventory.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { growTotem, onSquare, SQUARE, totemLabels, totemLook, totemParts, totemSolidTiles } from "../totem.ts";
import type { Action, GameState, Placed, Point } from "../types.ts";
import { refused } from "./helpers.ts";

/** The game's own rules (the totem of the fixture is the small one). */
const rules = checkRules(JSON.parse(await readGameText())).rules!;
const game = (): GameState => newGame(rules, { seed: 7, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
const act = (s: GameState, a: Action) => reduce(s, a, rules);
const pass = (s: GameState, seconds: number) => reduce(s, { type: "tick", dt: seconds }, rules);
function give(s: GameState, items: Record<string, number>): GameState {
  const out = structuredClone(s);
  out.inventory.size += 30;
  for (const [id, n] of Object.entries(items)) out.inventory = add(out.inventory, rules.items, id, n).inv;
  return out;
}

const def = rules.builds.find((b) => b.id === "totem")!;
const rect = (x: number, y: number, side: number): Point[] => Array.from({ length: side * side }, (_, i) => ({ x: x + i % side, y: y + Math.floor(i / side) }));
const totem = (side: number, x = 0, y = 0, built = true): Placed =>
  ({ id: 7, build: "totem", x, y, r: 0, cells: rect(x, y, side), progress: built ? 1 : 0, built, store: [], input: [], worker: null, supply: null, ...(built ? {} : { stage: 2 }) }) as unknown as Placed;
const town = (age: number, unlocks: string[], ...placed: Placed[]): GameState => ({ ...game(), age, unlocks, placed });
const signs = (s: GameState) => totemLook(s, rules).signs.map((x) => x.id);

Deno.test("totem: the stage follows the age (the fourth is kept), one sign for each family unlocked", () => {
  assertEquals([1, 2, 3, 4, 9].map((age) => totemLook(town(age, []), rules).stage), [1, 2, 3, 4, 4]);
  assertEquals(signs(town(1, [])), []);
  assertEquals(signs(town(1, ["depot"])), ["storage"]);
  assertEquals(signs(town(2, ["ferme", "depot", "charpente"])), ["storage", "housing", "farm"]);
  // every sign names builds of the game, each opened by a research (or one of before that stands for such a one)
  for (const sign of def.signs!) {
    for (const own of sign.builds) {
      const id = rules.builds.find((b) => b.id === own)?.countsAs ?? own;
      assert(rules.builds.some((b) => b.id === id) && rules.unlocks.some((u) => u.effects.builds?.includes(id)), id);
    }
  }
  assertEquals(new Set(def.signs!.map((x) => x.banner)).size, def.signs!.length);
});

Deno.test("totem: a square of 5 x 5 of pictures, people walk on its free tiles; a banner keeps its place", () => {
  assertEquals(footprintOf(def.building), { w: SQUARE, h: SQUARE });
  const s = town(2, ["depot", "ferme"], totem(SQUARE));
  const parts = totemParts(s, rules, s.placed[0]);
  assertEquals([parts[0].label, parts[0].floor, parts[1].label], ["floor_totem_square_timber", true, "core_totem_square_timber"]);
  for (const t of parts) assert(t.x + t.w / 2 >= 0 && t.y + t.h / 2 >= 0 && t.x + t.w / 2 <= SQUARE && t.y + t.h / 2 <= SQUARE, t.key);
  // with all the signs, 9 tiles stay free (a banner is a pole at the edge), one of them beside each bench
  const all = town(2, ["camp_recolte", "camp_artisans", "depot", "charpente", "ferme"], totem(SQUARE));
  const taken = new Set(totemSolidTiles(all, rules, all.placed[0]).filter((t) => t.w >= 1).flatMap((t) => rect(t.x, t.y, t.w).map((c) => `${c.x},${c.y}`)));
  assertEquals(SQUARE * SQUARE - taken.size, 9);
  for (const b of totemParts(all, rules, all.placed[0]).filter((t) => t.key.startsWith("seat"))) {
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: b.x + dx, y: b.y + dy }));
    assert(near.some((c) => c.x >= 0 && c.y >= 0 && c.x < SQUARE && c.y < SQUARE && !taken.has(`${c.x},${c.y}`)), b.key);
  }
  const farm = (st: GameState) => totemParts(st, rules, st.placed[0]).find((t) => t.key === "sign-farm")!;
  const alone = farm(town(2, ["ferme"], totem(SQUARE)));
  assertEquals([farm(s).x, farm(s).y], [alone.x, alone.y]);
});

Deno.test("totem: a new game places it on its square near the camp, builds it in stages, then it opens age 2", () => {
  let s = give(game(), { wood: 100, stone: 100, fiber: 50, rope: 30, tablet: 20 });
  const fire: Action = { type: "place", build: "campfire", x: 1, y: 1, r: 0, cells: [{ x: 1, y: 1 }] };
  s = act(s, fire).state;
  s = act(s, { type: "work", id: s.placed[0].id, dt: 1000 }).state;
  s = act(s, { type: "move", x: -2, y: 1 }).state;
  const far = act({ ...s, player: { x: -30, y: 0 } }, { type: "place", build: "totem", x: -30, y: 0, r: 0, cells: rect(-30, 0, SQUARE) });
  assertEquals(refused(far.events)?.reason, "near_camp");
  const put = act(s, { type: "place", build: "totem", x: -6, y: -1, r: 0, cells: rect(-6, -1, SQUARE) });
  assertEquals(refused(put.events), undefined);
  s = put.state;
  const site = () => s.placed[1];
  const picture = () => totemParts(s, rules, site()).map((t) => t.label);
  const seen = [picture()[0]];
  for (let i = 0; i < 80 && !site().built; i++) {
    s = pass(act(s, { type: "work", id: site().id, dt: 5 }).state, 0.1).state;
    if (!site().built && seen.at(-1) !== picture()[0]) seen.push(picture()[0]);
  }
  assert(site().built);
  assertEquals(seen, ["stage_totem_square_1", "stage_totem_square_2", "stage_totem_square_3"]);
  assertEquals(s.age, 2);
  assert(picture().includes("core_totem_square_timber"));
  assert(availableBuilds(s, rules).length > 0);
});

const save = (p: Partial<GameState>): GameState => ({ ...game(), placed: [totem(2, 10, 10)], ...p });

Deno.test("totem, old save: free ground around, it takes the square; the player's things are never covered", () => {
  const open = save({});
  growTotem(open, rules);
  assertEquals([onSquare(open.placed[0]), open.placed[0].cells.length, open.placed[0].x, open.placed[0].y], [true, 25, 9, 9]);
  for (const c of rect(10, 10, 2)) assert(open.placed[0].cells.some((q) => q.x === c.x && q.y === c.y), "the old tiles stay");

  // a path on one side: it widens the other way
  const path = save({ paths: { "13,10": true } });
  growTotem(path, rules);
  assertEquals([path.placed[0].x, path.placed[0].y], [8, 9]);

  // paths all round: it stays 2 x 2, with its pennants
  const ring = Object.fromEntries(rect(9, 9, 4).filter((c) => c.x === 9 || c.x === 12 || c.y === 9 || c.y === 12).map((c) => [`${c.x},${c.y}`, true as const]));
  const shut = save({ paths: ring, unlocks: ["depot"] });
  growTotem(shut, rules);
  assertEquals(shut.placed[0].cells, rect(10, 10, 2));
  assertEquals(totemParts(shut, rules, shut.placed[0]).map((t) => [t.label, t.over.map((o) => o.label)]), [["bld_totem_small", ["sign_ochre_totem_small"]]]);
  assertEquals(shut.paths, ring);

  // the ground refuses (water): it stays
  const wet = save({});
  growTotem(wet, rules, { blocked: () => "water_here" });
  assertEquals(wet.placed[0].cells.length, 4);
});

Deno.test("totem, old save: the real game of age 2 loses nothing", async () => {
  const file = JSON.parse(await Deno.readTextFile("iso-saves/iso2/partie2-vallee-age-2-jour-8.json"));
  const content = typeof file.content === "string" ? JSON.parse(file.content) : file.content;
  const { state } = parse(typeof content.save === "string" ? content.save : JSON.stringify(content.save));
  const before = structuredClone(state!);
  growTotem(state!, rules);
  const old = before.placed.find((p) => p.build === "totem")!, now = state!.placed.find((p) => p.build === "totem")!;
  console.log("totem of the save:", old.cells.length, "->", now.cells.length, "tiles at", now.x, now.y);
  assertEquals(state!.paths, before.paths);
  assertEquals(state!.placed.filter((p) => p.id !== now.id), before.placed.filter((p) => p.id !== old.id));
  const others = new Set(state!.placed.filter((p) => p.id !== now.id).flatMap((p) => p.cells.map((c) => `${c.x},${c.y}`)));
  if (onSquare(now)) for (const c of now.cells) assert(!others.has(`${c.x},${c.y}`) && !state!.paths[`${c.x},${c.y}`], "nothing overlapped");
});

Deno.test("totem: every picture it can ask for is in a committed sheet", async () => {
  const found = new Set<string>();
  for await (const f of Deno.readDir("iso-config/asset-manager")) {
    if (!f.name.startsWith("Single_totem_")) continue;
    const config = JSON.parse(await Deno.readTextFile(`iso-config/asset-manager/${f.name}`));
    await Deno.stat(`img/asset-opti/${config.src}`);
    for (const image of config.images) found.add(image.label);
  }
  assertEquals(totemLabels(rules).filter((l) => !found.has(l)), []);
});
