/** Setting the town totem elsewhere (move.ts) or taking it down: the real game of age 2, refusals, save and reload. */
import { assert, assertEquals } from "@std/assert";
import { isFire } from "../arrivals.ts";
import { parse, serialize } from "../save.ts";
import { availableBuilds, checkRules } from "../rules.ts";
import { ageGoal } from "../ageGoal.ts";
import { removalWarning } from "../move.ts";
import { reduce } from "../state.ts";
import { refundOf, stow } from "../takeDown.ts";
import { growTotem, SQUARE } from "../totem.ts";
import type { Action, GameState, Placed, Point } from "../types.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { refused } from "./helpers.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules!;

/** The game of day 8 (read only). */
async function day8(): Promise<GameState> {
  const file = JSON.parse(await Deno.readTextFile("iso-saves/iso2/partie2-vallee-age-2-jour-8.json"));
  const content = typeof file.content === "string" ? JSON.parse(file.content) : file.content;
  const read = parse(typeof content.save === "string" ? content.save : JSON.stringify(content.save)).state!;
  return reduce(read, { type: "tick", dt: 0.1 }, rules).state; // what the game owes since the save is said once
}

const rect = (x: number, y: number, side: number): Point[] => Array.from({ length: side * side }, (_, i) => ({ x: x + i % side, y: y + Math.floor(i / side) }));
const totemOf = (s: GameState): Placed => s.placed.find((p) => p.build === "totem")!;
/** The player stands where they set it. */
const move = (s: GameState, x: number, y: number, side = SQUARE, id = totemOf(s).id) => {
  const a: Action = { type: "moveMonument", id, x, y, r: 0, cells: rect(x, y, side) };
  return reduce({ ...s, player: { x, y } }, a, rules);
};

/** A place near a fire that the rules take (the totem of that game stands far from every fire). */
function spot(s: GameState): Point {
  for (const fire of s.placed.filter((p) => p.build === "hearth" || p.build === "campfire")) {
    for (let d = 2; d < 14; d++) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d && !refused(move(s, fire.x + dx, fire.y + dy).events)) return { x: fire.x + dx, y: fire.y + dy };
      }
    }
  }
  throw new Error("no place");
}

Deno.test("move: the 2 x 2 totem of the day 8 game takes a large square, nothing lost, nothing counted again", async () => {
  const s = await day8(), before = structuredClone(s), old = totemOf(s);
  assertEquals(old.cells.length, 4);
  const to = spot(s), r = move(s, to.x, to.y), now = totemOf(r.state);
  console.log("moved from", old.x, old.y, "to", now.x, now.y);
  assertEquals([now.cells.length, now.id, now.age, now.progress, now.built], [25, old.id, old.age, 1, true]);
  assertEquals({ ...now, x: 0, y: 0, r: 0, cells: [] }, { ...old, x: 0, y: 0, r: 0, cells: [] });
  assertEquals(r.events.map((e) => e.type), ["moved"]);
  assertEquals([r.state.age, r.state.inventory, r.state.stats, r.state.unlocks, r.state.paths], [before.age, before.inventory, before.stats, before.unlocks, before.paths]);
  assertEquals(r.state.placed.filter((p) => p.id !== now.id), before.placed.filter((p) => p.id !== old.id));
  assertEquals(r.state.citizens.length, before.citizens.length);
  assertEquals(s, before, "the given state is not touched");

  // saved and read again, it is where it was set; the old save rule leaves it alone
  const read = parse(serialize(r.state)).state!;
  growTotem(read, rules);
  assertEquals(totemOf(read).cells, now.cells);
  // the game goes on: no age opened again, no quest done twice
  const on = reduce(read, { type: "tick", dt: 2 }, rules);
  assertEquals(on.events.filter((e) => e.type === "ageUp" || e.type === "built" || e.type === "placed"), []);
});

Deno.test("move: whoever is at the old place goes home; a move undone gives the 2 x 2 back", async () => {
  const s = await day8(), old = totemOf(s), to = spot(s);
  Object.assign(s.citizens[0], { phase: "idle", x: old.x + 0.5, y: old.y + 0.5, route: [], leg: 0, job: null });
  const moved = move(s, to.x, to.y).state;
  assertEquals(moved.citizens[0].phase, "home");
  const back = reduce({ ...moved, player: { x: old.x, y: old.y } }, { type: "moveMonument", id: old.id, x: old.x, y: old.y, r: old.r, cells: old.cells, back: true }, rules);
  assertEquals(refused(back.events), undefined);
  assertEquals(totemOf(back.state).cells, old.cells);
});

Deno.test("move: refused with its reason, and then nothing changes", async () => {
  const s = await day8(), t = totemOf(s);
  const why = (r: ReturnType<typeof move>, from = s) => {
    assertEquals(r.state.placed, from.placed);
    return refused(r.events)?.reason;
  };
  const hut = s.placed.find((p) => p.build === "hut")!;
  assertEquals(why(move(s, hut.x, hut.y)), "ground_taken");
  const path = Object.keys(s.paths)[0].split(",").map(Number);
  assertEquals(why(move(s, path[0], path[1])), "ground_taken");
  assertEquals(why(move(s, t.x + 500, t.y)), "near_camp");
  const to = spot(s);
  assertEquals(why(move(s, to.x, to.y, 2)), "unknown"); // always the large square
  const a: Action = { type: "moveMonument", id: t.id, x: to.x, y: to.y, r: 0, cells: rect(to.x, to.y, SQUARE) };
  assertEquals(why(reduce({ ...s, player: { x: to.x + 100, y: to.y } }, a, rules)), "far");
  assertEquals(why(reduce({ ...s, player: { x: to.x, y: to.y } }, a, rules, { blocked: () => "water_here" })), "water_here");
  const noFire = { ...s, placed: s.placed.filter((p) => p.build === "totem" || !isFire(rules.builds.find((b) => b.id === p.build))) };
  assertEquals(why(move(noFire, to.x, to.y), noFire), "near_camp");
  const site = { ...s, placed: s.placed.map((p) => p.id === t.id ? { ...p, built: false, progress: 0.5 } : p) };
  assertEquals(why(move(site, to.x, to.y), site), "under_construction");
  assertEquals(why(move(s, to.x, to.y, SQUARE, hut.id)), "unknown"); // not movable
});

Deno.test("remove: the old totem of the day 8 game goes, the age stays, a new one is offered and gives nothing twice", async () => {
  const s = await day8(), old = totemOf(s), near = { x: old.x, y: old.y };
  // every reserve takes wood only, and is full of it
  for (const p of s.placed) {
    if (!p.built || rules.builds.find((b) => b.id === p.build)?.role !== "depot") continue;
    p.conf = { ...p.conf, stacks: { wood: 1 } };
    p.store = [{ id: "wood", n: 60 }];
  }
  // the bag and the reserves are full: the map tool asks first, then the player is told what is lost
  const far = { x: old.x + 200, y: old.y };
  const why = (more: { remote?: true; lose?: true }, at = near) => refused(reduce({ ...s, player: at }, { type: "dismantle", id: old.id, ...more }, rules).events)?.reason;
  assertEquals([why({}), why({ remote: true }, far), why({ lose: true }, far)], ["bag_full", "bag_full", "far"]);
  assert(removalWarning(s, rules, old).includes("Pas de place pour"));
  console.log(removalWarning(s, rules, old));
  const r = reduce({ ...s, player: far }, { type: "dismantle", id: old.id, remote: true, lose: true }, rules);
  // what fits is given back, and only that is said as gained
  const { lost } = stow(s, rules, old), total = (st: GameState) => [...st.inventory.slots, ...st.placed.flatMap((p) => p.store)].reduce((n, x) => n + (x?.n ?? 0), 0);
  const back = refundOf(s, rules, old).reduce((n, x) => n + x.n, 0) - lost.reduce((n, x) => n + x.n, 0);
  assertEquals(total(r.state) - total(s), back);
  assertEquals(r.events.reduce((n, e) => n + (e.type === "gain" ? e.n : 0), 0), back);
  assertEquals(refused(r.events), undefined);
  assertEquals(r.events.filter((e) => e.type === "ageUp"), []);
  assertEquals([r.state.age, r.state.unlocks, r.state.placed.length], [s.age, s.unlocks, s.placed.length - 1]);
  const read = parse(serialize(r.state)).state!;
  assertEquals([read.age, totemOf(read)], [s.age, undefined]);
  assert(availableBuilds(read, rules).some((b) => b.id === "totem"), "offered again");
  // the next age is still the hall, and it may stand near a fire while there is no totem
  const goal = ageGoal(read, rules)!;
  assertEquals([goal.monument.id, goal.monument.near?.name, goal.monument.near?.built], ["hall", "un feu", true]);
  // rebuilt: the age is not given again
  const site = { ...structuredClone(old), built: false, progress: 0.999, stage: 3, cells: old.cells };
  const again = { ...read, placed: [...read.placed, site] };
  const done = reduce({ ...again, player: near }, { type: "work", id: site.id, dt: 100 }, rules);
  assertEquals(done.events.filter((e) => e.type === "ageUp"), []);
  assertEquals([done.state.age, totemOf(done.state).built], [s.age, true]);
});

Deno.test("remove: the warning names the last fire; another monument of an age stays", async () => {
  const s = await day8(), t = totemOf(s);
  const noFire = { ...s, placed: s.placed.filter((p) => p.build === "totem" || !isFire(rules.builds.find((b) => b.id === p.build))) };
  assert(removalWarning(noFire, rules, t).includes("Plus aucun feu"));
  assert(!removalWarning(s, rules, t).includes("Plus aucun feu"));
  const hall = { ...structuredClone(t), id: 9999, build: "hall" };
  // the two options are the totem's alone
  const r = reduce({ ...s, placed: [...s.placed, hall], player: { x: hall.x + 200, y: hall.y } }, { type: "dismantle", id: 9999, remote: true, lose: true }, rules);
  assertEquals(refused(r.events)?.reason, "keep_totem");
});
