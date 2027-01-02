/** The player's walk and the people drawn: the keys follow the screen, nobody walks through a trunk, a thing is sent only when it changes. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { paceAt, playerPace } from "../../../libs/engine/game/roads/roads.ts";
import { LandIso } from "../web/js/play/land/landIso.ts";
import { People } from "../web/js/play/people/people.ts";
import { dirOf, Walk, type WalkGround } from "../web/js/play/people/walk.ts";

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
  assertAlmostEquals(Math.hypot(w.pos.x, w.pos.y), 4.62, 0.1);
  assertEquals(w.dir, "N");
  w.place(0, 0);
  go(w, 1, "KeyD");
  assert(w.pos.x > 2.9 && w.pos.y < -2.9);
  assertEquals([w.dir, dirOf(1, 0), dirOf(0, 1), dirOf(-1, -1)], ["E", "NE", "NW", "S"]);
});

Deno.test("the player takes a tenth of what a road gives, and 7 % more at each age", () => {
  const rules = { settings: { pathKinds: { stone: { speed: 1.5 } } } } as unknown as Rules;
  const at = (age: number, x: number) => playerPace({ age, paths: { "1,0": "stone" } } as unknown as GameState, rules, x, 0);
  assertAlmostEquals(at(1, 0), 1);
  assertAlmostEquals(at(1, 1), 1.05);
  assertAlmostEquals(at(2, 0), 1.07);
  assertAlmostEquals(at(3, 1), 1.05 * 1.07 ** 2);
  assertEquals(paceAt({ paths: { "1,0": "stone" } } as unknown as GameState, rules, 1, 0), 1.5);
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
  assertEquals(people.things(s, rules, 0, out)[0].label, "vox_none_stand");
  z.x = 0.4;
  const a = people.things(s, rules, 100, out)[0], b = people.things(s, rules, 200, out)[0];
  assertEquals([a.label, a.move, a.dir], ["vox_none_walk", { x: 0.4, y: 0, ms: 288 }, "NE"]);
  assertEquals(b, a);
  assertEquals(people.things(s, rules, 2000, out)[0].label, "vox_none_stand");
  assertEquals(people.things(s, rules, 2000, () => true), []);
});

Deno.test("the citizens glide at every speed of the game: no jump, no stop, never far behind", () => {
  const PACE = 1.8;
  for (const speed of [1, 2, 4]) {
    const z = { id: 2, x: 0, y: 0, home: 1, job: null, depot: null, phase: "idle", carry: null, route: [], leg: 0, timer: 0, why: null };
    const s = { citizens: [z], placed: [], time: 0 } as unknown as GameState, rules = { settings: { citizenSpeed: 1.2 }, builds: [] } as unknown as Rules;
    const people = new People(), want = PACE * speed / 60;
    let clock = 0, was = 0, sent = "", sends = 0, most = 0, least = Infinity, late = 0;
    for (let f = 1; f <= 600; f++) {
      const now = f * 1000 / 60;
      if ((clock += speed / 60) >= 0.25 - 1e-9) z.x += PACE * clock, s.time += clock, clock = 0;
      const thing = people.things(s, rules, now, () => false)[0], x = [...people.places(now)][0].x - 0.5;
      if (JSON.stringify(thing) !== sent) sent = JSON.stringify(thing), sends++;
      if (f > 120) most = Math.max(most, x - was), least = Math.min(least, x - was), late = Math.max(late, z.x - x);
      was = x;
    }
    assert(most < want * 1.35 && least > want * 0.65, `x${speed}: a frame moves ${least} to ${most}, ${want} wanted`);
    assert(late < PACE * speed * 0.4, `x${speed}: ${late} tiles behind`);
    assert(sends < 100, `x${speed}: sent ${sends} times in 10 s`);
  }
});

Deno.test("a game starts on the green: past the snow and the water, and where he was when all is white", () => {
  const land = (green: (x: number) => boolean) =>
    ({ wetTile: (x: number) => x > 90, colorAt: (x: number) => green(x) ? [120, 170, 90] : [225, 230, 240] }) as unknown as ConstructorParameters<typeof LandIso>[0];
  const at = new LandIso(land((x) => x > 30)).greenSpot({ x: 0.5, y: 0.5 });
  assert(at.x - 12 > 30 && at.x + 12 < 92, `${at.x}`);
  assertEquals(new LandIso(land(() => false)).greenSpot({ x: 0.5, y: 0.5 }), { x: 0.5, y: 0.5 });
});

Deno.test("one drawn aside, before a building, walks there: nobody leaps to its door", () => {
  const z = { id: 2, x: -2, y: 1, home: 1, job: null, depot: null, phase: "home", carry: null, route: [], leg: 0, timer: 0, why: null };
  const cells = [0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((y) => ({ x, y })));
  const s = { citizens: [z], placed: [{ id: 5, build: "x", x: 0, y: 0, built: true, cells }], time: 0 } as unknown as GameState, rules = { settings: { citizenSpeed: 1.2 }, builds: [] } as unknown as Rules;
  const people = new People();
  let was: { x: number; y: number } | undefined, most = 0;
  for (let f = 1; f <= 600; f++) {
    if (f % 15 === 0) z.x = Math.min(1.5, z.x + 0.3), s.time += 0.25;
    people.things(s, rules, f * 1000 / 60, () => false);
    const at = [...people.places(f * 1000 / 60)][0];
    if (was) most = Math.max(most, Math.hypot(at.x - was.x, at.y - was.y));
    was = at;
  }
  assert(most < 1.2 * 1.7 / 60, `${most} tiles in a frame`);
});

Deno.test("the first step after a rest is a short one, however long ago the page last stepped", () => {
  const w = new Walk({ level: () => 0, wet: () => false, solids: () => ({ discs: [], boxes: [] }) });
  w.key("KeyW", true), w.update(0.07);
  const first = Math.hypot(w.pos.x, w.pos.y);
  w.update(0.07);
  const second = Math.hypot(w.pos.x, w.pos.y) - first;
  assert(first > 0 && first < second / 3, `${first} then ${second}`);
});
