/** The beasts of the Demo Dungeon: the field they all follow, what each role does, the two phases of the boss, their figures. */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { SPECIES } from "../../../libs/3d/character/species.ts";
import { Arena, type Beast } from "../web/js/beasts/arena.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type MoveId, MOVES } from "../web/js/beasts/moves.ts";
import { FOLK, GROUPS, type Kind, type Role } from "../web/js/beasts/catalog.ts";
import { fieldTo, follow, wayLeft } from "../web/js/beasts/field.ts";
import { Figure } from "../web/js/beasts/figure.ts";
import { ALTAR, kindle, RUN } from "../web/js/beasts/seals.ts";
import { ARMS, BACK, BOOST_TIME, CHARGED, HEAVY, HIT, type Level, LEVELS, type Weapon, WARDS, WEAPONS, armory, Hero, LIFE } from "../web/js/beasts/hero.ts";
import { RAGE } from "../web/js/beasts/minds.ts";
import { BELL, EMBERS, HORN, quick, RISE, type TwistId } from "../web/js/beasts/twists.ts";
import { type Grid, stands } from "../web/js/walk.ts";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Rows of a plan, the first the farthest along y: `#` stops, a number is a level. */
function plan(...rows: string[]): Grid {
  const w = rows[0].length, h = rows.length, all = rows.toReversed().join("");
  return { x: 0, y: 0, w, h, level: Int16Array.from(all, (c) => Number(c) || 0), solid: Uint8Array.from(all, (c) => c === "#" ? 1 : 0) };
}
const court = (n: number) => plan("#".repeat(n), ...Array.from({ length: n - 2 }, () => `#${".".repeat(n - 2)}#`), "#".repeat(n));

/** An arena with these beasts only. */
function arena(grid: Grid, ...beasts: [Role, number, number][]): Arena {
  const w = new Arena({ id: "camp", seed: 1, size: "small", grid, start: { x: 1.5, y: 1.5 }, boosts: [] });
  w.beasts = [], w.seals = [];
  for (const [role, x, y] of beasts) w.add(role, { x, y }, 1);
  return w;
}
/** Plays `seconds` with a player that stands there; the states each beast went through. */
function play(w: Arena, seconds: number, x: number, y: number, each: (b: Beast) => void = () => {}): Set<string> {
  const seen = new Set<string>();
  for (let t = 0; t < seconds; t += 1 / 60) {
    w.update(1 / 60, { x, y, z: 0, vx: 0, vy: 0 });
    for (const b of w.beasts) seen.add(b.state), each(b);
  }
  return seen;
}

Deno.test("the field goes round walls and cliffs, and up it is away", () => {
  const g = plan(".....", ".###.", ".....", "33333", "....."), f = fieldTo(g, 2.5, 2.5);
  assertEquals(wayLeft(g, f, 2.5, 2.5), 0);
  assertEquals(wayLeft(g, f, 2.5, 0.5), Infinity, "the cliff");
  assert(wayLeft(g, f, 2.5, 4.5) >= 5, "through the wall");
  const near = follow(g, f, 1.5, 4.5)!, far = follow(g, f, 1.5, 2.5, true)!;
  assert(wayLeft(g, f, near.x, near.y) < wayLeft(g, f, 1.5, 4.5) && wayLeft(g, f, far.x, far.y) > wayLeft(g, f, 1.5, 2.5));
});

Deno.test("the field goes round a fence, whichever of the two tiles it stands in", () => {
  for (const [row, side] of [[2, 2], [3, 8]]) {
    const g = court(9), walls = new Uint8Array(81);
    for (let x = 1; x < 7; x++) walls[row * 9 + x] = side;
    g.walls = walls;
    const f = fieldTo(g, 2.5, 5.5);
    assert(wayLeft(g, f, 2.5, 1.5) > 9, `${side}`);
    assert(follow(g, f, 2.5, 2.5)!.x > 3);
  }
});

Deno.test("a pack circles, and leaps one at a time", () => {
  const w = arena(court(24), ["hunter", 12, 15], ["hunter", 11, 15], ["hunter", 13, 15]);
  let most = 0, touched = 0;
  const seen = play(w, 12, 12, 9, () => (most = Math.max(most, w.beasts.filter((b) => b.state === "leap" && b.step < 2).length), touched += w.taken() ? 1 : 0, w.hero.life = 100));
  assert(seen.has("leap"), [...seen].join());
  assertEquals(most, 1);
  assert(touched > 1, "nobody was hit");
});

/** One beast that has this move only, before a player that stands still. */
function alone(role: Role, id: MoveId, x = 15, y = 19): [Arena, Beast] {
  const w = arena(court(30), [role, x, y]), b = w.beasts[0];
  b.kind = { ...b.kind, moves: [[id, "Cast"]], rage: undefined, stance: id === "dive" ? "hover" : "stalk", shield: false, trail: false };
  return [w, b];
}
Deno.test("every move of the library is made, ends, and strikes one who stands still, by a monster and by a boss", () => {
  for (const id of Object.keys(MOVES) as MoveId[]) {
    if (id === "heal" || id === "revive") continue;
    for (const role of ["brute", "boss"] as Role[]) {
      // what bursts, bursts once
      if (role === "boss" && ["fuse", "dive"].includes(id)) continue;
      const [w, b] = alone(role, id);
      let struck = 0, made = 0, was = "";
      // (one that needs a run-up is put back where it has it)
      play(w, 14, 15, 14, () => (w.hero.life = 100, struck += w.taken() ? 1 : 0, made += b.state === id && was !== id ? 1 : 0, b.state === "fight" && b.cool <= 0 && b.near < MOVES[id].near && Object.assign(b, b.home), was = b.state));
      assert(made > (id === "fuse" ? 0 : 1) && b.last === id && struck > 0, `${role} ${id}: made ${made} times, struck ${struck}`);
      assert([b.x, b.y, b.z, b.lift].every(Number.isFinite), id);
    }
  }
});

Deno.test("each dungeon has another boss, other monsters and other weapons", () => {
  const all = Object.values(FOLK), ids = (k: Kind) => [...k.moves, "|", ...(k.rage ?? [])].map((m) => m[0]).join();
  for (const role of ["hunter", "brute", "caster", "boss"] as Role[]) assertEquals(new Set(all.map((f) => ids(f[role]))).size, 7, role);
  assertEquals(new Set(all.map((f) => f.arms.toSorted().join())).size, 7);
  assertEquals(new Set(all.flatMap((f) => f.arms)).size, ARMS.length, "a weapon nobody finds");
  const used = new Set(all.flatMap((f) => (["hunter", "brute", "caster", "boss"] as Role[]).flatMap((r) => [...f[r].moves, ...(f[r].rage ?? [])].map((m) => m[0]))));
  assertEquals(Object.keys(MOVES).filter((m) => !used.has(m as MoveId)), []);
});

Deno.test("what fell is raised once, the wounded are healed, and what bursts strikes the others", () => {
  const [w, b] = alone("caster", "revive"), o = w.add("brute", { x: 16, y: 21 }, 1);
  w.wound(o, 9999);
  play(w, 6, 15, 14, () => (w.hero.life = 100));
  assert(o.risen && o.life > 0);
  w.wound(o, 9999), play(w, 8, 15, 14, () => (w.hero.life = 100));
  assertEquals(o.life, 0);
  b.kind = { ...b.kind, moves: [["heal", "Cast"]] };
  const hurt = w.add("brute", { x: 14, y: 22 }, 2);
  hurt.life = 10, hurt.state = "stunned", hurt.daze = 99;
  play(w, 3, 15, 14, () => (w.hero.life = 100));
  assert(hurt.life > 15, `${hurt.life}`);
  const [v, hound] = alone("hunter", "fuse", 15, 15.3), near = v.add("brute", { x: 16, y: 15.5 }, 9);
  near.state = "stunned", near.daze = 99;
  play(v, 3, 15, 14, () => (v.hero.life = 100));
  assert(hound.life === 0 && near.life < near.whole);
});

Deno.test("a shield stops blows from before, not from behind, nor the hammer", () => {
  const lost = (heading: number, held: Weapon) => {
    const w = arena(court(16), ["brute", 8, 9.5]), b = w.beasts[0];
    b.kind = { ...b.kind, shield: true };
    w.update(0.001, { x: 8, y: 8, z: 0, vx: 0, vy: 0 });
    b.heading = heading, w.wound(b, 10, held);
    return b.whole - b.life;
  };
  assertEquals([lost(-Math.PI / 2, "sword"), lost(Math.PI / 2, "sword"), lost(-Math.PI / 2, "hammer")], [1, 10, 10]);
});

Deno.test("every weapon strikes what stands before the player; the cold slows, the dagger heals, the boomerang comes back", () => {
  for (const arm of ARMS) {
    const w = arena(court(20), ["brute", 7.2, 10]), b = w.beasts[0], prey = { x: 5.5, y: 10, z: 0, vx: 0, vy: 0 };
    w.hero.give(arm), w.hero.life = 50, w.update(0.001, prey);
    w.hero.struck = 9, assert(w.swing(0));
    let slow = false, met = 0, life = b.life;
    for (let t = 0; t < 90; t++) b.state = "stunned", b.clock = 0, b.daze = 9, w.update(1 / 60, prey), slow ||= b.slow > 0, met += b.life < life ? 1 : 0, life = b.life;
    assert(b.life < b.whole, arm);
    assertEquals([slow, w.hero.life > 50, met], [arm === "frost", arm === "dagger", arm === "boomerang" ? 2 : arm === "fan" ? met : 1], arm);
    assertEquals(w.shots.length, 0, arm);
  }
});

Deno.test("a blow takes life from what is before it, twice as much with the boost; the last ends it", () => {
  const w = arena(court(16), ["brute", 8, 9.6], ["brute", 8, 5]), [front, back] = w.beasts, prey = { x: 8, y: 8, z: 0, vx: 0, vy: 0 };
  const strike = () => (w.hero.life = 100, assert(w.swing(Math.PI / 2)), [...Array(30)].forEach(() => w.update(1 / 60, prey)));
  w.update(1 / 60, prey);
  strike();
  assertEquals([front.whole - front.life, back.whole - back.life], [FOLK.camp.blade.harm, 0]);
  w.hero.give("damage"), Object.assign(front, { x: 8, y: 9.6, state: "stunned", clock: 0, lift: 0, daze: 9 }), strike();
  // stunned, it takes half as much again
  assertEquals(front.whole - front.life, FOLK.camp.blade.harm * (1 + 2 * 1.5));
  w.wound(front, 999);
  assertEquals([front.state, front.life], ["dead", 0]);
});

Deno.test("the player falls, sooner without armour and at the hard level", () => {
  const left = (level: Level, armor: boolean) => {
    const w = new Arena({ id: "camp", seed: 1, size: "small", grid: court(10), start: { x: 1.5, y: 1.5 }, boosts: [] }, level);
    if (armor) w.hero.give("armor");
    w.update(0.01, { x: 5, y: 5, z: 0, vx: 0, vy: 0 });
    assert(w.strike({ x: 4, y: 5 }, [5, 20]) && !w.strike({ x: 4, y: 5 }, [5, 20]), "struck twice at once");
    return w.hero.life;
  };
  const lost = (level: Level) => 20 * LEVELS[level].harm * FOLK.camp.harm, round = (n: number) => Math.round(n * 100) / 100;
  assertEquals([left("easy", false), left("normal", false), left("hard", false), left("normal", true)].map(round), [100 - lost("easy"), 100 - lost("normal"), 100 - lost("hard"), 100 - lost("normal") * WARDS[FOLK.camp.ward.id].harm].map(round));
  assert(lost("easy") < lost("normal") && lost("normal") < lost("hard"));
});

Deno.test("a boost is taken in passing and comes back; it ends when the boss falls, and the others with it", () => {
  const w = new Arena({ id: "camp", seed: 1, size: "small", grid: court(12), start: { x: 1.5, y: 1.5 }, boosts: [{ boost: "speed", x: 5, y: 5 }] }), at = { x: 6.4, y: 5.5, z: 0, vx: 0, vy: 0 };
  w.beasts = [], w.seals = [];
  w.update(0.1, at);
  assert(w.hero.pace === 1, "taken before it came");
  w.update(9, null), w.update(0.1, at);
  assert(w.hero.pace > 1 && w.gifts[0].away > 0);
  for (let t = 0; t < BACK.speed - 1; t++) w.update(1, null);
  assert(w.hero.pace === 1 && w.gifts[0].away > 0);
  w.update(2, null);
  assert(w.gifts[0].away <= 0);
  const boss = w.add("boss", { x: 3, y: 3 }, 0), other = w.add("caster", { x: 9, y: 9 }, 1);
  w.wound(w.add("hunter", { x: 9, y: 3 }, 2), 9999);
  assert(!w.won);
  w.wound(boss, 9999);
  assert(w.won && other.life === 0);
});

Deno.test("three seals hold the boss: a camp, an altar that waves come to, an elite; the last lets it out", () => {
  const grid = court(60), w = new Arena({ id: "camp", seed: 3, size: "small", grid, start: { x: 30, y: 1.5 }, boosts: [] });
  const boss = w.beasts.find((b) => b.role === "boss")!, [camp, altar, elite] = w.seals, waves = w.beasts.filter((b) => b.wave);
  const at = (s: { x: number; y: number }, seconds: number) => play(w, seconds, s.x, s.y, () => (w.hero.life = 100));
  assertEquals([camp.kind, altar.kind, elite.kind, waves.length], ["camp", "altar", "elite", 6]);
  w.wound(boss, 50);
  assertEquals([boss.shut, boss.life], [true, boss.whole]);
  for (const b of w.beasts) if (b.group === 1) w.wound(b, 9999);
  at({ x: 30, y: 2 }, 0.1);
  assertEquals([camp.done, altar.done, elite.done, boss.shut], [true, false, false, true]);
  const big = w.beasts.find((b) => b.size > 1)!;
  assert(big.whole > 150 && big.kind.moves.length > FOLK.camp.brute.moves.length);
  w.wound(big, 9999), at({ x: 30, y: 2 }, 0.1);
  assert(elite.done && boss.shut && waves.every((b) => b.state === "away"));
  at(altar, ALTAR.seconds * 0.5);
  const half = altar.share;
  assert(half > 0.45 && half < 0.55 && waves.filter((b) => b.state !== "away").length === 4, `${half}`);
  at({ x: 30, y: 2 }, 1), assertEquals(altar.share, half);
  at(altar, ALTAR.seconds * 0.52);
  assert(altar.done && !boss.shut && waves.every((b) => b.state !== "away"));
  w.wound(boss, 50), assert(boss.life < boss.whole);
  w.reset();
  assert(boss.shut && w.seals.every((s) => !s.done && !s.share) && waves.every((b) => b.state === "away" && b.lift < -2));
});

Deno.test("the light is followed from place to place, and goes back to the first when one is too slow", () => {
  const w = new Arena({ id: "foundry", seed: 3, size: "medium", grid: court(60), start: { x: 30, y: 1.5 }, boosts: [] }), s = w.seals.find((s) => s.kind === "run")!;
  assertEquals(w.seals.map((s) => s.kind), [...FOLK.foundry.seals, "camp"], "a larger one has one camp more");
  const at = (p: { x: number; y: number }, seconds: number) => play(w, seconds, p.x, p.y, () => (w.hero.life = 100));
  at(s.first, 0.05);
  assertEquals([s.waves, s.x, s.y], [1, s.spots[1].x, s.spots[1].y]);
  at({ x: 30, y: 2 }, s.left + 0.1);
  assertEquals([s.waves, s.x, s.y], [0, s.first.x, s.first.y]);
  for (const p of s.spots) at(p, 0.05);
  assert(s.done && s.spots.length === RUN.places);
  w.reset();
  assertEquals([s.done, s.waves, s.x], [false, 0, s.first.x]);
});

Deno.test("a dodge goes through blows, not twice at once; at the last moment it stuns the one that struck", () => {
  const prey = { x: 8, y: 8, z: 0, vx: 0, vy: 0 };
  for (const role of ["brute", "boss"] as Role[]) {
    const w = arena(court(16), [role, 8, 9.6]), b = w.beasts[0];
    b.kind = { ...b.kind, trail: false }, b.state = "stunned", b.daze = 99;
    w.update(0.001, prey);
    w.raise(b, prey, 1, () => true, 0.2, [5, 20]);
    for (let t = 0; t < 6; t++) w.update(1 / 60, prey);
    assert(w.dodge(0) && !w.dodge(0));
    let fine = 0;
    b.state = "fight", b.cool = 9;
    // it has rolled out of the marks when they rise
    for (let t = 0; t < 20; t++) w.update(1 / 60, { ...prey, x: Math.min(11, 8 + t * 0.25) }), fine += w.evaded ? 1 : 0;
    assertEquals([w.hero.life, fine, b.state, b.daze < 2], [100, 1, "stunned", true], role);
    assert(w.dodge(0), "a fine one gives the next at once");
  }
  const w = arena(court(16));
  w.update(0.001, prey), w.dodge(0);
  for (let t = 0; t < 30; t++) w.update(1 / 60, prey);
  assert(!w.dodge(0) && w.strike({ x: 7, y: 8 }, [5, 20]), "it lasts too long");
});

Deno.test("held, the strike gathers: a charged blow all round, that breaks a shield and stuns the large ones", () => {
  const w = arena(court(16), ["brute", 8, 9.6], ["brute", 8, 6.4]), [front, back] = w.beasts, prey = { x: 8, y: 8, z: 0, vx: 0, vy: 0 };
  const still = () => w.beasts.forEach((b) => (b.state = "fight", b.cool = 9, b.clock = 0, Object.assign(b, b.home)));
  const step = (held: boolean, once = false) => (w.hero.life = 100, w.hold(held, once, Math.PI / 2, 1 / 60), w.update(1 / 60, prey));
  front.kind = { ...front.kind, shield: true }, back.kind = { ...back.kind, shield: false };
  w.update(0.001, prey), step(true, true);
  for (let t = 0; t < 70; t++) still(), front.heading = -Math.PI / 2, step(true);
  // the first blow came at once, on the shield
  assertEquals([front.whole - front.life, back.whole - back.life].map(Math.round), [Math.round(FOLK.camp.blade.harm * 0.1), 0]);
  assert(w.hero.charge >= CHARGED);
  still(), front.heading = -Math.PI / 2, step(false);
  for (let t = 0; t < 12; t++) step(false);
  assertEquals([front.whole - front.life, back.whole - back.life].map(Math.round), [Math.round(FOLK.camp.blade.harm * 0.1 + HIT * HEAVY.harm), HIT * HEAVY.harm]);
  assertEquals([front.state, back.state], ["stunned", "stunned"]);
  // let go too soon: nothing more
  const life = front.life;
  for (let t = 0; t < 40; t++) step(false);
  for (let t = 0; t < 10; t++) step(true);
  for (let t = 0; t < 30; t++) step(false);
  assertEquals(front.life, life);
});

Deno.test("a charge goes on past the player, and a wall stuns it", () => {
  const [w, b] = alone("brute", "charge", 15, 20);
  assert(play(w, 5, 15, 13).has("charge"));
  // the player stepped aside: the wall is behind where it was
  Object.assign(b, { state: "charge", last: "charge", step: 1, clock: 0, x: 8, y: 6, from: { x: 8, y: 6 }, aim: { x: 8, y: -3 } });
  assert(play(w, 1.2, 20, 20).has("stunned"));
});

Deno.test("one who casts keeps away", () => {
  const w = arena(court(26), ["caster", 13, 16]), b = w.beasts[0];
  b.kind = { ...b.kind, stance: "keep", moves: [["bolt", "Cast"]] };
  let shots = 0, close = 0;
  play(w, 15, 13, 13, () => (w.hero.life = 100, shots = Math.max(shots, w.shots.length), close += w.time > 6 && b.near < 3 ? 1 : 0));
  assert(shots > 0 && close < 120, `${shots} shots, ${close} times close`);
});

Deno.test("each boss goes into its rage once, with other moves, and forgets it when it is left", () => {
  for (const id of Object.keys(FOLK) as DungeonId[]) {
    const w = arena(court(30), ["boss", 15, 20]), b = w.beasts[0], { moves, rage } = FOLK[id].boss, keep = () => (w.hero.life = 100);
    b.kind = FOLK[id].boss;
    const first = play(w, 25, 15, 12, keep), calm = moves.map((m) => m[0]), wild = rage!.map((m) => m[0]);
    assert(b.phase === 1 && first.has("breath") && calm.some((m) => first.has(m)) && !wild.some((m) => !calm.includes(m) && first.has(m)), `${id}: ${[...first].join()}`);
    w.wound(b, b.life - b.whole * RAGE + 1);
    const then = play(w, 25, 15, 12, keep);
    assert((b.phase as number) === 2 && then.has("roar") && then.has("breath") && wild.some((m) => !calm.includes(m) && then.has(m)), `${id}: ${[...then].join()}`);
    w.reset();
    assertEquals([b.phase as number, b.state, b.x, b.y, b.life], [1, "rest", 15, 20, b.whole]);
    for (let t = 0; t < 5; t += 1 / 60) w.update(1 / 60, null);
    assert(b.state === "rest" && stands(w.grid, b, b.x, b.y, b.half));
  }
});

Deno.test("each dungeon has its own four, and their figures play all their animations", () => {
  const all = Object.values(FOLK).flatMap((f) => [f.hunter, f.brute, f.caster, f.boss]);
  assertEquals(new Set(all.map((k) => k.species)).size, 28);
  const w = arena(court(8)), glow = new THREE.Color("#ffffff");
  for (const [id, folk] of Object.entries(FOLK)) {
    for (const role of ["hunter", "brute", "caster", "boss"] as Role[]) {
      const kind = folk[role], b = Object.assign(w.add(role, { x: 4, y: 4 }, 1), { kind }), figure = new Figure(b, glow);
      assertEquals([SPECIES[kind.species].dungeon, SPECIES[kind.species].kind], [id, role === "boss" ? "boss" : "monster"], kind.species);
      assertEquals(new Set(kind.emojis).size, role === "boss" ? 3 : 2, kind.species);
      assert(figure.tall > 0.2 && figure.tall < 1.7, `${kind.species}: ${figure.tall} tall`);
      const poses = new Set<string>();
      for (const name of ["Idle", "Walk", "Run", "Dizzy", "Angry", "Tired", "Crouch", ...[...kind.moves, ...(kind.rage ?? [])].map((m) => m[1])]) {
        b.pose = { name, at: 1.5 };
        figure.update(99);
        poses.add(figure.body.getObjectByName("chest")!.quaternion.toArray().map((v) => v.toFixed(2)).join() + figure.body.getObjectByName("shR")!.quaternion.toArray().map((v) => v.toFixed(2)).join());
      }
      assertNotEquals(poses.size, 1, kind.species);
    }
  }
});

Deno.test("the lance goes through all in its line, the staff strikes one from afar; a wall stops both; they do not last", () => {
  const row = (weapon: "lance" | "staff", g: Grid) => {
    const w = arena(g, ["brute", 5, 8], ["brute", 7, 8], ["brute", 5, 12]), prey = { x: 2.5, y: 8, z: 0, vx: 0, vy: 0 };
    w.hero.give(weapon), w.update(0.001, prey);
    assert(w.swing(0));
    // the beasts stand still: only the blow is looked at
    for (let t = 0; t < 30; t++) w.hero.life = 100, w.beasts.forEach((b) => (b.state = "stunned", b.clock = 0)), w.update(1 / 60, prey);
    return w.beasts.map((b) => b.life < b.whole);
  };
  assertEquals(row("lance", court(16)), [true, true, false]);
  assertEquals(row("staff", court(16)), [true, false, false]);
  const wall = court(16);
  for (let y = 0; y < 16; y++) wall.solid[y * 16 + 3] = 1;
  assertEquals([row("lance", wall), row("staff", wall)], [[false, false, false], [false, false, false]]);
  const w = arena(court(8));
  w.hero.give("lance"), w.hero.give("staff");
  assertEquals([w.hero.weapon, w.hero.has("lance")], ["staff", false]);
  w.hero.update(BOOST_TIME.staff + 0.1);
  assertEquals(w.hero.weapon, "sword");
  assert(WEAPONS.lance.reach > WEAPONS.sword.reach);
});

/** An arena with that twist and these beasts only, all in group 1. */
function twisted(id: TwistId | null, ...beasts: [Role, number, number][]): Arena {
  const w = new Arena({ id: "camp", seed: 1, size: "small", grid: court(30), start: { x: 1.5, y: 1.5 }, boosts: [] }, "normal", id);
  w.beasts = [], w.seals = [];
  for (const [role, x, y] of beasts) w.add(role, { x, y }, 1);
  return w;
}

Deno.test("each dungeon has a twist of its own; another one, or none, may be given", () => {
  const ids = Object.values(FOLK).map((f) => f.twist.id);
  assertEquals(new Set(ids).size, 7);
  const made = { id: "barrows" as const, seed: 1, size: "small" as const, grid: court(12), start: { x: 1.5, y: 1.5 }, boosts: [] };
  assertEquals([new Arena(made).twist, new Arena(made, "normal", "jets").twist, new Arena(made, "normal", null).twist], ["risen", "jets", null]);
});

Deno.test("the fallen rise once, unless a charged blow felled them; embers stay where one fell", () => {
  const w = twisted("risen", ["brute", 5, 20], ["brute", 25, 20]), [a, b] = w.beasts, keep = () => (w.hero.life = 100);
  w.wound(a, 9999), w.wound(b, 9999, null, true);
  play(w, RISE.stands + 1, 15, 5, keep);
  assertEquals([a.life > 0, b.life], [true, 0]);
  const e = twisted("embers", ["brute", 15, 15]);
  e.wound(e.beasts[0], 9999);
  play(e, EMBERS.warns + 0.3, 15, 15);
  assert(e.hero.life < 100);
});

Deno.test("a mask stops blows from before, not from behind, nor a charged one", () => {
  const w = twisted("masks", ["brute", 8, 9.5]), b = w.beasts[0];
  const lost = (heading: number, heavy: boolean) => {
    b.life = b.whole, b.heading = heading, b.state = "fight";
    w.wound(b, 10, "sword", heavy);
    return b.whole - b.life;
  };
  w.update(0.001, { x: 8, y: 8, z: 0, vx: 0, vy: 0 });
  assertEquals([b.masked, lost(-Math.PI / 2, false), lost(Math.PI / 2, false), lost(-Math.PI / 2, true)], [true, 1, 10, 10]);
});

Deno.test("the horn calls the next camp, unless who blows it is struck", () => {
  for (const struck of [false, true]) {
    const w = twisted("horn", ["brute", 15, 18]), other = w.add("brute", { x: 27, y: 15 }, 2);
    play(w, 0.8, 15, 14, () => (w.hero.life = 100));
    assertEquals(other.state, "rest");
    if (struck) w.wound(w.beasts[0], 1);
    const seen = play(w, HORN.blows + 0.5, 15, 14, () => (w.hero.life = 100));
    assertEquals(seen.has("alert") && other.state !== "rest", !struck);
  }
});

Deno.test("bells make all quicker for a while; the current and the steam are marked before they act", () => {
  const keep = (w: Arena) => () => (w.hero.life = 100);
  const bells = twisted("bells", ["brute", 15, 18]);
  play(bells, BELL.every, 15, 14, keep(bells));
  assertEquals(quick(bells, bells.beasts[0]), BELL.quick);
  for (const id of ["current", "jets"] as const) {
    const w = twisted(id, ["brute", 15, 21]);
    let marked = -1, acted = -1;
    play(w, 16, 15, 14, () => {
      w.hero.life = 100, w.beasts[0].cool = 9;
      if (marked < 0 && w.twisting.left > 0) marked = w.time;
      if (acted < 0 && marked >= 0 && (id === "jets" ? w.pull.x || w.pull.y || w.twisting.left <= 1.2 : w.twisting.left <= 0)) acted = w.time;
    });
    assert(marked > 0 && acted - marked > 0.6, `${id}: ${marked} ${acted}`);
  }
});

Deno.test("each dungeon has its own blade, all of about the power of the sword; a reused arm has another form there", () => {
  const all = Object.values(FOLK), rate = (w: typeof WEAPONS.sword) => (w.harm * (w.combo ? (2 + w.combo) / 3 : 1) + (w.burns ?? 0)) / w.long;
  assertEquals([new Set(all.map((f) => f.blade.name)).size, new Set(all.map((f) => f.ward.id)).size], [7, 7]);
  for (const f of all) assert(Math.abs(rate(f.blade) / rate(WEAPONS.sword) - 1) < 0.1, `${f.blade.name}: ${rate(f.blade)}`);
  const seen = new Set<string>();
  for (const f of all) for (const arm of f.arms) {
    const form = JSON.stringify(armory(f)[arm]);
    assert(!seen.has(form), `${f.name}: ${arm} as before`);
    seen.add(form);
  }
});

Deno.test("each ward does its own rule", () => {
  const worn = (id: keyof typeof WARDS) => {
    const h = new Hero(id);
    h.give("armor");
    return h;
  };
  assertEquals([worn("bone").suffer(20), worn("leather").suffer(20), worn("spikes").suffer(20), worn("mirror").suffer(20)], [10, 15, 13, 14]);
  assert(worn("leather").rest < new Hero().rest);
  assertEquals([worn("mask").suffer(20, 0), worn("mask").suffer(20, Math.PI)], [7, 20]);
  const blessed = worn("blessing");
  blessed.suffer(20), blessed.update(5);
  assertEquals(blessed.life, 92);
  const field = worn("field");
  assertEquals([field.swallows(), field.swallows(), field.swallows(), field.swallows()], [true, true, true, false]);
  for (const [id, hurt] of [["launchsite", false], ["foundry", true]] as const) {
    const w = new Arena({ id, seed: 1, size: "small", grid: court(16), start: { x: 1.5, y: 1.5 }, boosts: [] });
    w.beasts = [], w.seals = [];
    const b = w.add("brute", { x: 8, y: 9.5 }, 1), prey = { x: 8, y: 8, z: 0, vx: 0, vy: 0 };
    w.hero.give("armor"), w.update(0.001, prey);
    if (hurt) w.strike(b, [5, 10], b.id);
    else w.shoot(b, 10, -Math.PI / 2, 1, 0, 8);
    for (let t = 0; t < 40; t++) b.state = "stunned", b.clock = 0, b.daze = 9, w.update(1 / 60, prey);
    assert(b.life < b.whole && (w.hero.life < 100) === hurt, id);
  }
});

Deno.test("each dungeon puts its monsters in its own groups, all of about the same life", () => {
  const before = (n: number) => ["hhh", "bc", "bc", "hhh", "bc", "bc", "hhh", "bc", "hhh", "bc"].slice(0, n).join("");
  for (const [id, sizes] of Object.entries(GROUPS)) {
    const folk = FOLK[id as DungeonId], life = (roles: Role[]) => roles.reduce((n, r) => n + LIFE[r] * (folk[r].life ?? 1), 0);
    for (const [size, groups] of Object.entries(sizes)) {
      const old = [...before(groups.length)].map((k): Role => k === "h" ? "hunter" : k === "b" ? "brute" : "caster"), share = life(groups.flat()) / life(old);
      assert(share > 0.9 && share < 1.1, `${id} ${size}: ${share}`);
      assertEquals(new Set(groups.flat()).size, 3, id);
      assert(groups[1].includes("brute"), id);
    }
  }
  assertEquals(new Set(Object.values(GROUPS).map((g) => JSON.stringify(g))).size, 7);
});

Deno.test("a blow for the one that is near touches it at the first time, with a leap, whatever way the player looks; with nobody near there is none", () => {
  for (const away of [1.2, 2.2, 3]) {
    const w = arena(court(20), ["brute", 8.5 + away, 8.5]), at = { x: 8.5, y: 8.5, z: 0, vx: 0, vy: 0 }, [b] = w.beasts;
    w.update(1 / 60, at);
    const foe = w.foeOf(Math.PI);
    assertEquals(foe, b, `${away}`);
    w.hold(false, true, 0, 1 / 60, foe);
    for (let i = 0; i < 20 && b.life === b.whole; i++) at.x += w.leap.x / 60, at.y += w.leap.y / 60, w.update(1 / 60, at);
    assert(b.life < b.whole, `not touched from ${away}`);
    assertEquals(w.touched(), b), assertEquals(w.touched(), null);
    // pressed again at once: the second one waits for its turn, and touches too
    const { life } = b;
    b.state = "stunned", b.daze = 9;
    w.hold(false, true, 0, 1 / 60, b);
    for (let i = 0; i < 60; i++) w.hold(false, false, 0, 1 / 60, w.foeOf(0)), at.x += w.leap.x / 60, w.update(1 / 60, at);
    assert(b.life < life, "the second is lost");
  }
  const w = arena(court(20), ["brute", 14.5, 8.5]);
  w.update(1 / 60, { x: 8.5, y: 8.5, z: 0, vx: 0, vy: 0 });
  assertEquals(w.foeOf(0), null);
});

Deno.test("the load is carried to the altar, without a dodge; the braziers are lit together by charged blows", () => {
  const w = new Arena({ id: "launchsite", seed: 3, size: "small", grid: court(60), start: { x: 30, y: 1.5 }, boosts: [] });
  const load = w.seals.find((s) => s.kind === "load")!, torches = w.seals.find((s) => s.kind === "torches")!;
  const at = (p: { x: number; y: number }, seconds: number) => play(w, seconds, p.x, p.y, () => (w.hero.life = 100));
  w.beasts = w.beasts.filter((b) => b.role === "boss" || b.size > 1);
  for (const b of w.beasts) b.state = "stunned", b.daze = 999;
  // (the bare court has one place for all: it is taken farther from where it goes)
  Object.assign(load.first, { x: 20, y: 20 }), Object.assign(load, load.first);
  at(load.first, 0.1);
  assert(w.hero.carrying && !w.dodge(0));
  w.hero.suffer(1), at({ x: 30, y: 2 }, 0.1);
  assert(!w.hero.carrying && !load.done);
  at({ x: 30, y: 2 }, 2), at(load, 0.1), at(load.spots[0], 0.1);
  assert(load.done);
  for (const t of torches.spots) kindle(w, t);
  at({ x: 30, y: 2 }, 0.1);
  assert(torches.done);
});
