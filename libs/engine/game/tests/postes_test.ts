/**
 * Les postes de l'âge 1 prennent de vraies plantes du monde : bois, pierre (qui ne repousse
 * pas), fibres. Quand il n'y en a plus, le poste le dit (la cause est affichée).
 *
 *   deno test -A libs/engine/game/tests/postes_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { flows } from "../goods/flows.ts";
import { progressOf } from "../goals/objectives.ts";
import { reduce } from "../state.ts";
import type { Condition, GameState, WorldView } from "../types.ts";
import { act, buildAt, give, game, pathTiles, rules } from "./helpers.ts";

interface Plant { x: number; y: number; sheet: string; label: string }

/** Un monde fait de quelques plantes (le même objet sert de vue : l'état dit lesquelles sont prises). */
const worldOf = (plants: Plant[]): WorldView => ({ near: (x, y, r) => plants.filter((p) => Math.hypot(p.x - x, p.y - y) <= r) });

/** Laisse passer `seconds` secondes de jeu, avec le monde. */
function pass(s: GameState, seconds: number, view: WorldView): GameState {
  for (let t = 0; t < seconds - 1e-9; t += 0.25) s = reduce(s, { type: "tick", dt: 0.25 }, rules, view).state;
  return s;
}

/** Le petit camp (hutte, feu, réserve, sentiers) avec un poste de `build` en (4,0) ; l'habitant est arrivé. */
function campWith(build: string, view: WorldView) {
  let s = give(game(), { wood: 100, stone: 50, fiber: 50, rope: 10 });
  s = buildAt(s, "hut", 0, 0).state;
  s = buildAt(s, "campfire", -2, 3).state;
  const post = buildAt(s, build, 4, 0);
  const pile = buildAt(post.state, "woodpile", 2, 2);
  s = act(pile.state, { type: "path", tiles: pathTiles(), on: true }).state;
  s = pass(s, 30, view); // l'habitant arrive et prend le poste
  return { s, post: post.id, pile: pile.id };
}

const rate = (s: GameState, item: string) => flows(s, rules).items.find((i) => i.item === item)!.producedPerMin;
const inPile = (s: GameState, pile: number, item: string) => s.placed.find((p) => p.id === pile)!.store.find((x) => x.id === item)?.n ?? 0;

Deno.test("poste de pierres : il prend les rochers un par un, puis s'arrête avec la cause, et libère l'habitant", () => {
  // 4 gros rochers de 4 pierres : 16 pierres en tout, qui ne repoussent pas
  const rocks: Plant[] = [[5, 2], [6, 1], [3, 3], [5, -2]].map(([x, y]) => ({ x, y, sheet: "VoxRock", label: "vox_rockLarge" }));
  const view = worldOf(rocks);
  const c = campWith("stonepicker", view);
  let s = pass(c.s, 60, view);
  assert(rate(s, "stone") > 2, `stone/min ${rate(s, "stone")}`); // il travaille vraiment
  assert(Object.keys(s.harvested).length > 0, "des rochers sont marqués pris");
  s = pass(s, 600, view);
  // tout a été pris, rien de plus : 16 pierres exactement, dans la réserve ou en main
  assertEquals(Object.values(s.harvested), [null, null, null, null]);
  assertEquals(s.stats.produced.stone ?? 0, 16);
  assertEquals(inPile(s, c.pile, "stone"), 16);
  // la cause est écrite, et le poste n'occupe plus l'habitant
  const f = flows(s, rules);
  const post = f.buildings.find((b) => b.id === c.post)!;
  assertEquals(post.status, "blocked");
  assertEquals(post.why?.code, "plants_gone");
  assertEquals(f.items.find((i) => i.item === "stone")!.blocker?.code, "plants_gone");
  assertEquals(s.citizens[0].job, null);
  assertEquals(rate(s, "stone"), 0);
});

Deno.test("poste de pierres : trop peu de rochers à la pose, refusé avec le bon texte", () => {
  const view = worldOf([{ x: 5, y: 1, sheet: "VoxRock", label: "vox_rockLarge" }]);
  let s = give(game(), { wood: 20, rope: 5 });
  const r = act(s, { type: "place", build: "stonepicker", x: 4, y: 0, r: 0, cells: [{ x: 4, y: 0 }] }, view);
  assertEquals(r.events.find((e) => e.type === "refused")?.reason, "few_rocks");
  s = r.state;
});

Deno.test("poste de fibres : les plantes repoussent, le poste tourne seul et rapporte des fibres", () => {
  const plants: Plant[] = Array.from({ length: 8 }, (_, i) => ({ x: 3 + (i % 4), y: -3 + Math.floor(i / 4) * 5, sheet: "VoxFlower", label: "vox_grass" }));
  const view = worldOf(plants);
  const c = campWith("fibrepicker", view);
  const s = pass(c.s, 300, view);
  const per = rate(s, "fiber");
  console.log(`fibres/min mesurées : ${per}`);
  assert(per >= 4 && per <= 10, `fibres/min ${per}`);
  assert(s.stats.produced.fiber > 20);
  assertEquals(flows(s, rules).buildings.find((b) => b.id === c.post)!.status, "ok");
});

Deno.test("poste : sans plante vivante mais avec des plantes qui repoussent, il attend, le dit, puis repart", () => {
  // deux arbres seulement (3 bois chacun, 240 s pour repousser)
  const view = worldOf([{ x: 5, y: 1, sheet: "VoxTree", label: "vox_tree_oak" }, { x: 6, y: -1, sheet: "VoxTree", label: "vox_tree_oak" }]);
  const c = campWith("gatherer", view);
  let s = pass(c.s, 100, view);
  assertEquals(s.stats.produced.wood ?? 0, 6); // les deux arbres, une fois
  assertEquals(flows(s, rules).buildings.find((b) => b.id === c.post)!.why?.code, "plants_regrow");
  assert(s.citizens[0].job !== null, "il attend à son poste");
  s = pass(s, 400, view); // les arbres sont revenus : il en reprend
  assert((s.stats.produced.wood ?? 0) > 6, `bois ${s.stats.produced.wood}`);
});

Deno.test("réserve : elle accepte tout et dit ce qu'elle contient le plus", () => {
  let s = give(game(), { wood: 20, stone: 20, fiber: 10 });
  const pile = buildAt(s, "woodpile", 2, 2);
  s = act(pile.state, { type: "deposit", id: pile.id, item: "stone", n: 9 }).state;
  s = act(s, { type: "deposit", id: pile.id, item: "wood", n: 4 }).state;
  s = act(s, { type: "deposit", id: pile.id, item: "fiber", n: 2 }).state;
  const b = flows(s, rules).buildings.find((x) => x.id === pile.id)!;
  assertEquals(b.majority, "stone");
  assertEquals(b.fill, 15 / 60);
});

Deno.test("objectif long : un poste de chaque ressource qui apporte seul", () => {
  const cond: Condition = { type: "automated", items: ["wood", "stone", "fiber"], perMin: 3 };
  const s = game();
  assertEquals(progressOf(cond, s, rules), { have: 0, need: 3 });
  // ce que les mains ramassent ne compte pas ; ce qu'un bâtiment apporte, si
  s.stats.recent.push({ t: 0, item: "wood", n: 5, kind: "in" });
  s.stats.recent.push({ t: 0, item: "stone", n: 5, kind: "in", from: 9 });
  assertEquals(progressOf(cond, s, rules).have, 1);
});

Deno.test("le bûcheron s'éloigne du poste, coupe un arbre, revient avec du bois ; deux ne prennent pas le même arbre", () => {
  const trees: Plant[] = [[8, 0], [4, 5], [9, -2]].map(([x, y]) => ({ x, y, sheet: "VoxTree", label: "vox_tree_oak" }));
  const view = worldOf(trees);
  const c = campWith("gatherer", view);
  let s = c.s;
  const post = s.placed.find((p) => p.id === c.post)!;
  const mid = post.cells.reduce((m, q) => ({ x: m.x + q.x / post.cells.length, y: m.y + q.y / post.cells.length }), { x: 0, y: 0 });
  let far = 0, cut = false, back = false;
  for (let t = 0; t < 120; t += 0.25) {
    s = pass(s, 0.25, view);
    const z = s.citizens.find((q) => q.job === c.post)!;
    far = Math.max(far, Math.hypot(z.x - mid.x, z.y - mid.y));
    if (z.phase === "cut") cut = true;
    if (z.phase === "fromPlant" && z.carry?.n) back = true; // il rapporte le bois en main
  }
  assert(far > 1.5, `le bûcheron est allé jusqu'à l'arbre (loin : ${far.toFixed(1)})`);
  assert(cut && back, "il coupe puis revient avec du bois");
  assert((s.stats.produced.wood ?? 0) > 0, "du bois arrive dans la réserve");
  // jamais deux habitants sur le même arbre
  const targets = s.citizens.filter((q) => q.target).map((q) => `${q.target!.x},${q.target!.y}`);
  assertEquals(new Set(targets).size, targets.length);
});
