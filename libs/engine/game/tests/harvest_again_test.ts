/**
 * A post marked "plants_gone" works again when a plant is back in reach, and a post truly finished stays empty.
 *
 *   deno test -A libs/engine/game/tests/harvest_again_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import type { Ctx } from "../ctx.ts";
import { takeFromGround } from "../work/harvest.ts";
import { extractorOf } from "../sites/levels.ts";
import { reduce } from "../state.ts";
import type { GameEvent, GameState, WorldView } from "../types.ts";
import { act, buildAt, give, game, pathTiles, rules } from "./helpers.ts";

const rocks = [[5, 2], [6, 1], [3, 3], [5, -2]].map(([x, y]) => ({ x, y, sheet: "VoxRock", label: "vox_rockLarge" }));
const view: WorldView = { near: (x, y, r) => rocks.filter((p) => Math.hypot(p.x - x, p.y - y) <= r) };

function pass(s: GameState, seconds: number, events: GameEvent[] = []): GameState {
  for (let t = 0; t < seconds - 1e-9; t += 0.25) {
    const r = reduce(s, { type: "tick", dt: 0.25 }, rules, view);
    s = r.state;
    events.push(...r.events);
  }
  return s;
}

/** A small camp whose stone picker has its worker. */
function camp() {
  let s = give(game(), { wood: 100, stone: 50, fiber: 50, rope: 10 });
  s = buildAt(s, "hut", 0, 0).state;
  s = buildAt(s, "campfire", -2, 3).state;
  const post = buildAt(s, "stonepicker", 4, 0);
  s = buildAt(post.state, "woodpile", 2, 2).state;
  s = act(s, { type: "path", tiles: pathTiles(), on: true }).state;
  s = pass(s, 30);
  assertEquals(s.citizens[0].job, post.id);
  return { s, post: post.id };
}

const postOf = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const stone = (s: GameState) => s.stats.produced.stone ?? 0;

Deno.test("marked gone, a rock is there: the worker who arrives looks round and picks it", () => {
  const { s, post } = camp();
  postOf(s, post).empty = "plants_gone";
  Object.assign(s.citizens[0], { phase: "gather", timer: 0, carry: null, route: [], leg: 0 });
  delete s.citizens[0].target;
  const before = stone(s), after = pass(s, 90);
  assertEquals([after.citizens[0].job, postOf(after, post).empty], [post, undefined]);
  assert(stone(after) > before);
});

Deno.test("worked out: the worker leaves and is not taken back; a rock back gives work again", () => {
  const c = camp();
  let s = pass(c.s, 600);
  assertEquals([stone(s), s.citizens[0].job, postOf(s, c.post).empty], [16, null, "plants_gone"]);
  const events: GameEvent[] = [];
  s = pass(s, 120, events);
  assertEquals(events.filter((e) => e.type === "citizenWorks" && e.post === c.post).length, 0);
  delete s.harvested["5,2"];
  s = pass(s, 90);
  assert(stone(s) > 16, `stone ${stone(s)}`);
  assertEquals(Object.values(s.harvested).filter((v) => v === null).length, 4);
});

Deno.test("far path: a seed in the ground means wait, not gone", () => {
  const { s, post } = camp();
  const p = postOf(s, post), ex = extractorOf(rules.builds.find((b) => b.id === p.build), p)!;
  const ctx: Ctx = { s, rules, events: [], view: { near: () => [] } };
  assertEquals(takeFromGround(ctx, p, ex), "gone");
  s.planted = { "5,2": { t: s.time + 100, sheet: "VoxRock", label: "vox_rockLarge" } };
  assertEquals(takeFromGround(ctx, p, ex), "regrow");
});
