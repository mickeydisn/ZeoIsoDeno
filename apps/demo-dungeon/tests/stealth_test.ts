/** The missions: all can be taken and nobody waits at the gate; what each animal notices; caught, one is back at the gate with what one took. */
import { assert, assertEquals } from "@std/assert";
import { growOutpost, PEOPLES } from "../web/js/outpost.ts";
import { packOutpost } from "../web/js/pack.ts";
import { Patrol } from "../web/js/stealth/draw.ts";
import { COUNTS, type Guard, PEBBLE, POSTS, RAMP, type SenseId, SENSES } from "../web/js/stealth/guards.ts";
import { type Keeper, SAFE, Watch } from "../web/js/stealth/watch.ts";
import { active, ALARM, cracks, type TwistId } from "../web/js/stealth/twists.ts";
import { middle } from "../web/js/beasts/field.ts";
import type { Grid } from "../web/js/walk.ts";

const DT = 1 / 30, STILL = { dx: 0, dy: 0, sneaks: false, throws: false };
type People = (typeof PEOPLES)[number];
function made(people: People, relief: "flat" | "steep") {
  const { packed } = packOutpost([...growOutpost(people, 5, "small", relief)].at(-1)!, 5, "small");
  return { ...packed, mission: packed.mission! };
}
/** An open field of 30 x 30 with one animal at its middle, looking along +x, and the player at so many tiles along +x. */
function meeting(sense: SenseId, d: number, night = true, people: People = "forest_folk"): { w: Watch; k: Keeper } {
  const n = 30, grid: Grid = { x: 0, y: 0, w: n, h: n, level: new Int16Array(n * n), solid: new Uint8Array(n * n) };
  const w = new Watch({ seed: 1, size: "small", grid, start: { x: 1.5, y: 1.5 }, mission: { people, inside: [n * 25 + 25] } }, "normal", night);
  w.grid.solid.fill(0), w.light.data.fill(0), w.enter();
  const guard: Guard = { species: "Fox", name: "", sense, gait: "stand", speed: 1 }, k: Keeper = { ...w.keepers[0], guard, sense: SENSES[sense], x: 15.5, y: 15.5, z: 0, lift: 0, look: 0, asleep: false, round: [{ x: 15.5, y: 15.5, stop: true }], turns: [0] };
  w.keepers = [k], Object.assign(w.hero!, { x: 15.5 + d, y: 15.5 });
  return { w, k };
}

Deno.test("on every trading place all can be taken, three kinds keep it, and nobody notices one who waits at the gate", () => {
  PEOPLES.forEach((people, n) => {
    const p = made(people, n % 2 ? "steep" : "flat"), w = new Watch(p, "normal", true), c = COUNTS.small;
    assertEquals([w.loot.length, w.keepers.length, w.lamps.length], [c.loot, c.guards + RAMP.guards[n] + c.turrets, c.lamps], people);
    assertEquals(new Set(w.keepers.flatMap((k) => k.guard ? [k.guard.species] : [])).size, 3, people);
    assert([...w.loot, ...w.keepers.filter((k) => k.guard)].every(w.reached), `${people}: something out of reach`);
    // at right angles, along the middles of the tiles
    for (const k of w.keepers) k.round.forEach((a, i) => {
      const b = k.round[(i + 1) % k.round.length];
      assert(a.x === b.x || a.y === b.y, `${people}: a slanted line`);
      assertEquals([a.x % 1, a.y % 1].map(Math.abs), [0.5, 0.5]);
    });
    w.enter();
    for (let t = 0; t < 20; t += DT) w.update(DT, STILL);
    assertEquals([w.alarms, w.hero!.lives], [0, w.lives], people);
    assert(w.keepers.every((k) => Number.isFinite(k.x + k.y + k.z + k.look)), people);
  });
});

Deno.test("a round is always the same: they keep to its line, and do the same again at the next try", () => {
  for (const people of ["reed_fishers", "dune_nomads"] as const) {
    const w = new Watch(made(people, "steep"), "normal", true), seen: string[] = [], tour = new Set<string>();
    for (const go of [0, 1]) {
      w.enter();
      for (let i = 0; i < 60 / DT; i++) {
        w.update(DT, STILL);
        for (const [n, k] of w.keepers.entries()) {
          if (k.guard && k.round.length > 1) {
            const off = Math.min(...k.round.map((a, j) => {
              const b = k.round[(j + 1) % k.round.length], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((k.x - a.x) * dx + (k.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
              return Math.hypot(a.x + dx * t - k.x, a.y + dy * t - k.y);
            }));
            assert(off < 0.15, `${people}: ${off} from its round`);
            tour.add(`${n} ${k.at}`);
          }
        }
        if (i % 90 === 0) {
          const at = w.keepers.map((k) => `${k.x.toFixed(3)} ${k.y.toFixed(3)} ${k.look.toFixed(3)}`).join();
          if (go) assertEquals(at, seen[i / 90], people);
          else seen.push(at);
        }
      }
    }
    assert(tour.size > 5, `${people}: ${tour.size} corners`);
  }
});

Deno.test("what they notice: far off only one who stands or is lit, ears only steps, the ground only what moves, walls stop eyes", () => {
  const sure = (sense: SenseId, d: number, hero: Record<string, unknown> = {}, wall = false) => {
    const { w, k } = meeting(sense, d);
    Object.assign(w.hero!, hero);
    if (wall) for (let y = 13; y < 18; y++) w.grid.solid[y * 30 + 16] = 1;
    return w.notices(k);
  };
  assert(sure("eyes", 2, { sneaks: true }) > 0 && sure("eyes", 5) > 0, "seen near, and far when upright");
  assertEquals([sure("eyes", 5, { sneaks: true }), sure("eyes", 7), sure("eyes", -3), sure("eyes", 5, {}, true)], [0, 0, 0, 0]);
  assert(sure("eyes", 5, { sneaks: true, lit: true }) > 0, "a lamp gives one away");
  assertEquals([sure("ears", 3), sure("ears", 3, { sneaks: true, moves: true })], [0, 0]);
  assert(sure("ears", -3, { moves: true, noise: 2.4 }) > 0);
  assertEquals(sure("ears", 4, { moves: true, noise: 2.4 }, true), 0, "a wall stops ears too");
  assertEquals(sure("tremor", 2.5), 0);
  assert(sure("tremor", 2.5, { sneaks: true, moves: true }) > 0 && sure("tremor", 2.5, { sneaks: true, moves: true }) < sure("tremor", 2.5, { moves: true, noise: 2.4 }));
});

Deno.test("a pebble draws them away, and the nose follows a trail", () => {
  const { w, k } = meeting("wide", -3, true, "reed_fishers");
  w.update(DT, { ...STILL, dy: 1, throws: true });
  assert(w.pebble);
  for (let t = 0; t < PEBBLE.flies + 0.1; t += DT) w.update(DT, STILL);
  assertEquals(k.mood, "curious");
  const dog = meeting("nose", -1);
  dog.w.hero!.x = 15, dog.w.hero!.y = 14.6;
  for (let t = 0; t < 1.2; t += DT) dog.w.update(DT, { ...STILL, dx: -1, sneaks: true });
  assert(dog.k.mood === "sniff", dog.k.mood);
});

Deno.test("caught, one is back at the gate with what one took; all taken and out: it is won", () => {
  const { w } = meeting("eyes", 1.5), { hero, lives } = { hero: w.hero!, lives: w.lives };
  for (const l of w.loot) l.got = 1;
  for (let t = 0; t < 3 && hero.lives === lives; t += DT) w.update(DT, STILL);
  assertEquals([hero.lives, w.alarms], [lives - 1, 1]);
  for (let t = 0; t < SAFE; t += DT) w.update(DT, STILL);
  assert(Math.hypot(hero.x - 1.5, hero.y - 1.5) < 0.1 && w.mood !== "alarm" && w.won, `${hero.x}, ${hero.y}, ${w.mood}`);
});

Deno.test("a mission is drawn, by day and by night, with somebody in it", () => {
  for (const night of [false, true]) {
    const w = new Watch(made("dune_nomads", "steep"), "hard", night), p = new Patrol(w, 0);
    w.enter();
    for (let i = 0; i < 20; i++) w.update(DT, { ...STILL, dy: 1, throws: i === 3 });
    for (const k of w.keepers) k.said = 0;
    p.draw(5);
    p.group.traverse((o) => {
      const at = (o as unknown as { geometry?: { attributes: { position: { array: Float32Array } } } }).geometry?.attributes.position?.array;
      assert(!at || at.every(Number.isFinite), "a corner that is nowhere");
      assert(o.position.toArray().every(Number.isFinite));
    });
    p.dispose();
  }
  assertEquals(Object.keys(POSTS).length, PEOPLES.length);
});

Deno.test("each mission has a twist of its own; reeds hide, salt cracks, sand blinds, blasts deafen", () => {
  assertEquals(new Set(Object.values(POSTS).map((p) => p.twist.id)).size, 8);
  const at = (id: TwistId | null, sense: SenseId, d: number, set: (w: Watch) => void, sneaks = true) => {
    const { w, k } = meeting(sense, d), t = new Watch({ seed: 1, size: "small", grid: w.grid, start: { x: 1.5, y: 1.5 }, mission: { people: "forest_folk", inside: [] } }, "normal", true, id);
    t.grid.solid.fill(0), t.light.data.fill(0), t.enter();
    Object.assign(t.hero!, { x: w.hero!.x, y: w.hero!.y, sneaks, moves: true, noise: sneaks ? 0 : 2.4 }), set(t);
    return t.notices(k);
  };
  const here = (w: Watch) => w.twisting.patches.add(15 * 30 + 17), now = (w: Watch) => (w.twisting.left = 2);
  assert(at(null, "eyes", 2, () => {}) > 0);
  assertEquals(at("reeds", "eyes", 2, here), 0);
  assert(at("storm", "eyes", 5, now, false) === 0 && at(null, "eyes", 5, now, false) > 0);
  assert(at("blasts", "ears", -2, now, false) === 0 && at(null, "ears", -2, now, false) > 0);
  const salt = new Watch(made("coast_salters", "flat"));
  salt.enter();
  const i = [...salt.twisting.patches][0];
  assert(salt.twisting.patches.size > 0 && cracks(salt, middle(salt.grid, i)));
});

Deno.test("what comes now and then is warned of first; a thing taken rings", () => {
  for (const id of ["wind", "blasts", "storm", "sparks", "radar"] as const) {
    const w = new Watch(made("forest_folk", "flat"), "normal", true, id);
    w.enter();
    let warned = 0;
    for (let t = 0; t < 20 && !active(w); t += DT) w.update(DT, STILL), warned += w.twisting.warns > 0 ? DT : 0;
    assert(active(w) && warned > 0.6, `${id}: ${warned}`);
  }
  const w = new Watch(made("hidden_lab", "flat"));
  w.enter();
  const l = w.loot[0];
  Object.assign(w.hero!, { x: l.x, y: l.y });
  for (let t = 0; t < 0.7; t += DT) w.update(DT, STILL);
  Object.assign(w.hero!, w.way);
  assert(w.twisting.warns > 0.6);
  for (let t = 0; t < ALARM.after; t += DT) w.update(DT, STILL);
  assert(w.keepers.filter((k) => k.mood === "curious").length >= 1);
});

/** A meeting where the button has that tool, and the animal stands so far before the player. */
function thrown(people: People, sense: SenseId = "eyes") {
  const { w, k } = meeting(sense, 6), t = new Watch({ seed: 1, size: "small", grid: w.grid, start: { x: 1.5, y: 1.5 }, mission: { people, inside: [] } }, "normal", false);
  t.grid.solid.fill(0), t.light.data.fill(0), t.enter(), t.keepers = [k];
  // (it looks away; the player, 6 tiles off, throws toward it)
  Object.assign(t.hero!, { x: 21.5, y: 15.5, facing: Math.PI }), k.look = k.ahead = Math.PI, k.turns = [Math.PI];
  t.update(DT, { ...STILL, throws: true });
  for (let s = 0; s < PEBBLE.flies + 0.1; s += DT) t.update(DT, STILL);
  return { t, k };
}

Deno.test("each tool does its own thing where it lands", () => {
  assertEquals(thrown("reed_fishers").k.mood, "curious");
  assert(thrown("forest_folk").t.spell, "the double runs");
  const hook = thrown("high_miners", "ears").t;
  assert(hook.hero!.x < 20, "the grapnel pulls the player in");
  assert(thrown("coast_salters").k.held > 0);
  const hot = thrown("dune_nomads"), jam = thrown("relay_station", "beam");
  assert(hot.k.emoji === "🤧" && Math.hypot(hot.k.spot.x - hot.t.spell!.x, hot.k.spot.y - hot.t.spell!.y) > hot.t.tool.radius, "it flees the pepper");
  assertEquals(jam.t.reach(jam.k), 0);
  const smoke = thrown("foundry_hills");
  assert(smoke.t.beam(smoke.k, 0, 8) < 4, "the smoke cuts its sight");
  const built = thrown("hidden_lab").t, walls = built.walled.slice();
  assert(walls.length > 0 && walls.every((i) => built.grid.solid[i]), "the wall stands");
  for (let s = 0; s < built.tool.lasts; s += DT) built.update(DT, STILL);
  assert(!built.walled.length && walls.every((i) => !built.grid.solid[i]), "then it falls");
  const decoy = thrown("forest_folk");
  assert(decoy.k.mood === "curious" && decoy.t.spell!.x < 16);
});

Deno.test("the look-outs each do their own thing once sure, and no two places are alike", () => {
  const all = Object.values(POSTS);
  assertEquals(new Set(all.map((p) => `${p.lookout.turning} ${p.lookout.deed}`)).size, 8);
  assertEquals(new Set(all.map((p) => p.tool.id)).size, 8);
  assertEquals(new Set(all.map((p) => p.guards.map((g) => `${g.sense} ${g.gait}`).sort().join())).size, 8);
  for (const people of PEOPLES) {
    const { w, k } = meeting("eyes", 3), { lookout } = POSTS[people];
    Object.assign(k, { guard: null, sense: lookout, heat: 1, turns: [0] });
    const other = { ...k, guard: { ...POSTS[people].guards[0] }, x: 15.5, y: 25.5, heat: 0, held: 0 };
    w.keepers.push(other);
    let darts = false, net = false;
    for (let t = 0; t < 0.9; t += DT) w.update(DT, STILL), darts ||= w.darts.length > 0, net ||= w.darts.some((d) => d.net) || w.hero!.slow > 0;
    assertEquals([darts, net, w.hero!.marked > 0, other.mood !== "calm" && k.emoji === "🔔"], [lookout.deed === "dart" || lookout.deed === "net", lookout.deed === "net", lookout.deed === "light", lookout.deed === "bell"], people);
  }
});

Deno.test("3D: hero and guards are a tenth smaller, and so are what they cover, hear and throw", () => {
  const p = made("forest_folk", "flat"), a = new Watch(p, "normal", true), b = new Watch(p, "normal", true, undefined, undefined, 0.9);
  for (const w of [a, b]) w.enter(), w.update(DT, { ...STILL, dx: 1, throws: true });
  assertEquals(b.keepers.map((k) => b.reach(k).toFixed(4)), a.keepers.map((k) => (a.reach(k) * 0.9).toFixed(4)));
  assertEquals([b.tool.radius, b.hero!.noise].map((v) => v.toFixed(4)), [a.tool.radius, a.hero!.noise].map((v) => (v * 0.9).toFixed(4)));
});

Deno.test("what lies there helps: boots are faster, a coat slows their eyes, a second chance is a life more", () => {
  const w = new Watch(made("reed_fishers", "flat"));
  w.enter();
  assertEquals(w.finds.map((f) => f.id), [...POSTS.reed_fishers.finds]);
  const chance = w.finds.find((f) => f.id === "chance")!, lives = w.hero!.lives;
  Object.assign(w.hero!, { x: chance.x, y: chance.y }), w.update(DT, STILL);
  assertEquals([chance.got, w.hero!.lives], [true, lives + 1]);
  const { w: m, k } = meeting("eyes", 3), seen = m.notices(k);
  m.held.coat = 5;
  assertEquals(m.notices(k), seen / 2);
});
