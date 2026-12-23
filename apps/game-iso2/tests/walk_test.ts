/** The player's walk and the people drawn: the keys follow the screen, nobody walks through a trunk, a thing is sent only when it changes. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { LandIso } from "../web/js/play/landIso.ts";
import { People } from "../web/js/play/people.ts";
import { dirOf, Walk, type WalkGround } from "../web/js/play/walk.ts";

const ground = (over: Partial<WalkGround> = {}): WalkGround => ({ level: () => 0, wet: () => false, solids: () => ({ discs: [], boxes: [] }), ...over });
function go(w: Walk, seconds: number, ...keys: string[]) {
  for (const k of keys) w.key(k, true);
  for (let t = 0; t < seconds; t += 0.02) w.update(0.02);
  w.release();
}

Deno.test("the keys follow the screen: up goes away, right goes right, and he looks that way", () => {
  const w = new Walk(ground());
  go(w, 1, "KeyW");
  assertAlmostEquals(w.pos.x, w.pos.y, 1e-9);
  assertAlmostEquals(Math.hypot(w.pos.x, w.pos.y), 4.2, 0.1);
  assertEquals(w.dir, "N");
  w.place(0, 0);
  go(w, 1, "KeyD");
  assert(w.pos.x > 2.9 && w.pos.y < -2.9);
  assertEquals([w.dir, dirOf(1, 0), dirOf(0, 1), dirOf(-1, -1)], ["E", "NE", "NW", "S"]);
});

Deno.test("a trunk is walked round, a deep water and a cliff stop him, the bank is waded", () => {
  const trunk = new Walk(ground({ solids: () => ({ discs: [{ x: 1.5, z: 1.5, r: 0.3 }], boxes: [] }) }));
  let nearest = 9;
  trunk.key("KeyW", true);
  for (let i = 0; i < 100; i++) trunk.update(0.02), nearest = Math.min(nearest, Math.hypot(trunk.pos.x - 1.5, trunk.pos.y - 1.5));
  assert(nearest > 0.46 && trunk.pos.x + trunk.pos.y > 5, `${nearest} ${JSON.stringify(trunk.pos)}`);
  const sea = new Walk(ground({ wet: (x) => x >= 2 }));
  go(sea, 4, "KeyW", "KeyD"); // straight along +x
  assert(sea.pos.x > 2 && sea.pos.x < 3.01, `${sea.pos.x}`);
  const cliff = new Walk(ground({ level: (x) => (x >= 2 ? 4 : 0) }));
  go(cliff, 3, "KeyW", "KeyD");
  assert(cliff.pos.x < 2);
});

Deno.test("a citizen who walks is sent once for each goal, one in its hut is not drawn", () => {
  const z = { id: 2, x: 0, y: 0, home: 1, job: null, depot: null, phase: "idle", carry: null, route: [], leg: 0, timer: 0, why: null };
  const s = { citizens: [z], placed: [] } as unknown as GameState, rules = { settings: { citizenSpeed: 1 }, builds: [] } as unknown as Rules;
  const people = new People(), out = () => false;
  assertEquals(people.things(s, rules, 0, out)[0].label, "man_none_m_stand");
  z.x = 0.4;
  const a = people.things(s, rules, 100, out)[0], b = people.things(s, rules, 200, out)[0];
  assertEquals([a.label, a.move, a.dir], ["man_none_m_walk", { x: 0.4, y: 0, ms: 400 }, "NE"]);
  assertEquals(b, a);
  assertEquals(people.things(s, rules, 2000, out)[0].label, "man_none_m_stand");
  assertEquals(people.things(s, rules, 2000, () => true), []);
});

Deno.test("a game starts on the green: past the snow and the water, and where he was when all is white", () => {
  const land = (green: (x: number) => boolean) =>
    ({ wetTile: (x: number) => x > 90, colorAt: (x: number) => green(x) ? [120, 170, 90] : [225, 230, 240] }) as unknown as ConstructorParameters<typeof LandIso>[0];
  const at = new LandIso(land((x) => x > 30)).greenSpot({ x: 0.5, y: 0.5 });
  assert(at.x - 12 > 30 && at.x + 12 < 92, `${at.x}`);
  assertEquals(new LandIso(land(() => false)).greenSpot({ x: 0.5, y: 0.5 }), { x: 0.5, y: 0.5 });
});
