/** People without work who help by themselves (lively.ts), and nothing of it in a game that does not ask for it. */
import { assert, assertEquals } from "@std/assert";
import { livelyRules } from "../people/lively.ts";
import { parse, serialize } from "../saves/save.ts";
import type { GameState } from "../types.ts";
import { arbreRules, harness } from "./arbre.ts";
import { plants } from "./hameau.ts";

const R = arbreRules((raw) => {
  for (const [id, n] of [["gatherer", 3], ["carpenter", 2]] as const) raw.builds.find((b: { id: string }) => b.id === id).places = n;
});
const FOREST = plants("VoxTree", "vox_tree_oak", 80), L = harness(livelyRules(R)), H = harness(R);
const crew = (s: GameState, id: number) => s.citizens.filter((z) => z.job === id).length;
const camp = (h: typeof L) => h.hamlet([["pile", "woodpile", 14], ["poste", "gatherer", 10, FOREST], ["charpentier", "carpenter", 6]]);

Deno.test("a person without work takes a free place beside others; without the setting it waits", () => {
  const quiet = camp(H), busy = camp(L);
  const a = H.pass(quiet.s, 90, FOREST), b = L.pass(busy.s, 90, FOREST);
  assertEquals(crew(a, quiet.id.poste), 1);
  assertEquals(crew(b, busy.id.poste), 3);
  assert(b.citizens.filter((z) => z.helps).length >= 2);
  assert(a.citizens.every((z) => !z.helps));
});

Deno.test("the number the player sets, and a building switched off, are kept", () => {
  const h = camp(L);
  let s = L.pass(h.s, 90, FOREST);
  s = L.sim(s, { type: "configure", id: h.id.poste, set: { crew: 1 } } as never).state;
  s = L.pass(s, 60, FOREST);
  assertEquals(crew(s, h.id.poste), 1);
  s = L.sim(s, { type: "configure", id: h.id.poste, set: { off: true } } as never).state;
  assertEquals(crew(L.pass(s, 30, FOREST), h.id.poste), 0);
});

Deno.test("a helper goes to the building that has nobody, and the save keeps who helps", () => {
  const h = camp(L);
  let s = L.pass(h.s, 90, FOREST);
  // everybody has a place: only the helpers and the first of each building are left
  s = L.sim(s, { type: "configure", id: h.id.charpentier, set: { off: true } } as never).state;
  s = structuredClone(s);
  s.citizens = s.citizens.filter((z) => z.job === h.id.poste);
  assertEquals(s.citizens.length, 3);
  s = parse(serialize(s)).state!;
  assertEquals(s.citizens.filter((z) => z.helps).length, 2);
  s = L.sim(s, { type: "configure", id: h.id.charpentier, set: { off: false } } as never).state;
  s = L.pass(s, 60, FOREST);
  assert(crew(s, h.id.charpentier) >= 1, "nobody left the forest post for the carpenter");
  assert(crew(s, h.id.poste) >= 1);
});

Deno.test("a home beside a far post: somebody without work moves there and works at it", () => {
  const h = camp(L);
  let s = structuredClone(L.pass(h.s, 60, FOREST));
  // the paths are cut in two: the forest post keeps only a new hut of its own
  const hut = s.placed.find((p) => p.build === "hut")!, post = s.placed.find((p) => p.id === h.id.poste)!;
  for (const z of s.citizens) Object.assign(z, { job: null, phase: "idle", carry: null, route: [], leg: 0 }), delete z.helps;
  post.worker = null;
  const id = s.nextId++, X = 400;
  const move = (p: typeof post, x: number, y: number) => Object.assign(p, { cells: p.cells.map((c) => ({ x: c.x - Math.floor(p.x) + x, y: c.y - Math.floor(p.y) + y })), x: x + p.x % 1, y: y + p.y % 1 });
  move(post, X, 0);
  s.placed.push(move({ ...structuredClone(hut), id }, X, 8));
  for (let y = -6; y <= 14; y++) for (const x of [X - 4, X - 3, X + 3, X + 4]) s.paths[`${x},${y}`] = "earth" as never;
  for (let x = X - 4; x <= X + 4; x++) for (const y of [4, 5]) s.paths[`${x},${y}`] = "earth" as never;
  s = L.pass(s, 5, FOREST);
  assert(s.citizens.some((z) => z.home === id && z.phase === "arriving"), "nobody moved to the new hut");
});
