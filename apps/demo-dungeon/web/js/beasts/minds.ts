/**
 * How the beasts fight, by their stance (catalog.ts): how each moves about the player, and when it makes one of its moves
 * (moves.ts). A boss goes through two phases, and loses its breath. All read the same field to the player (field.ts).
 */
import type { Arena, Beast, Spot } from "./arena.ts";
import type { Stance } from "./catalog.ts";
import { follow, sees, straight, tileAt, wayLeft } from "./field.ts";
import { type MoveId, MOVES } from "./moves.ts";
import { chase, circle, flee, loop, state } from "./tools.ts";

/** Tiles: how far each sees, and the way after which it gives up. */
const SIGHT = { hunter: 10, brute: 9, caster: 11, boss: 11 }, LEASH = { hunter: 24, brute: 20, caster: 20, boss: 28 };
/** The share of its life under which the boss flies into its rage, and what it moves faster by. */
export const RAGE = 0.5, WILD = 1.35;
/** Moves of a boss before it is out of breath, in each phase, and for how long. */
const BREATHS = [0, 3, 4], BREATH = 2;

/** What all do when they do not fight: live at home, notice the player, go back when it is gone. True: it fights. */
function awake(b: Beast, w: Arena, dt: number): boolean {
  const { prey, grid } = w;
  // nothing stops a blow or a leap half way
  const free = ["rest", "alert", "home", "fight"].includes(b.state);
  if (!free) return true;
  if (b.state === "fight") {
    b.lost = !prey || b.way > LEASH[b.role] ? b.lost + dt : 0;
    if (prey && b.lost < 2) return true;
    b.phase = 1, b.fight = b.blows = b.lost = 0;
    state(b, "home");
  }
  if (b.state === "alert") {
    if (prey) w.turnTo(b, prey, dt);
    loop(b, "Idle", dt, 2);
    if (b.clock > 0.6) state(b, "fight"), b.cool = Math.max(b.cool, 0.3 + w.rng() * 0.5);
    return false;
  }
  const seen = prey && b.way < Infinity && (b.near < 3.5 || (b.near < SIGHT[b.role] * (b.state === "home" ? 0.6 : 1) && w.sees(b)));
  if (seen) {
    // the whole group is told
    for (const o of w.beasts) if (o.group === b.group && ["rest", "home"].includes(o.state) && Math.hypot(o.x - b.x, o.y - b.y) < 8) state(o, "alert"), o.clock = -0.15 * (o.id % 3), w.say(o, 0);
    return false;
  }
  if (b.state === "home") {
    const next = Math.hypot(b.home.x - b.x, b.home.y - b.y) > 1.2 && follow(grid, w.toHome(b), b.x, b.y);
    loop(b, "Walk", dt);
    if (!next || w.go(b, next, 2.6, dt) < 0.05) state(b, "rest"), b.aim = { x: b.x, y: b.y };
    return false;
  }
  // about its home, a few steps now and then
  if (b.clock > 2.5 + b.id % 3) {
    const a = w.rng() * 6.283, d = w.rng() * 2.2;
    b.aim = straight(grid, b, { x: b.home.x + Math.cos(a) * d, y: b.home.y + Math.sin(a) * d }, b.half);
    b.clock = 0;
  }
  if (Math.hypot(b.aim.x - b.x, b.aim.y - b.y) > 0.1 && w.go(b, b.aim, 1.2, dt) > 0.05) loop(b, "Walk", dt, 0.7);
  else loop(b, "Idle", dt);
  return false;
}

/** How each goes about the player between two moves. */
const STANCES: Record<Stance, (b: Beast, w: Arena, dt: number) => void> = {
  /** The pack spreads in a ring round the player and turns with it. */
  pack(b, w, dt) {
    const { grid } = w, prey = w.prey!, { ring: r = 3.3, speed } = b.kind;
    const pack = w.beasts.filter((o) => o.group === b.group && o.life > 0 && o.role === b.role), n = pack.length, i = pack.indexOf(b);
    const a = w.time * 0.7 * (b.group % 2 ? 1 : -1) + i / n * 2 * Math.PI, ring = { x: prey.x + Math.cos(a) * r, y: prey.y + Math.sin(a) * r };
    const round = b.way < r + 5 && straight(grid, b, ring, b.half).whole;
    const went = round ? Math.hypot(ring.x - b.x, ring.y - b.y) > 0.25 && w.go(b, ring, speed, dt) > 0.05 : b.near > r - 0.7 && chase(b, w, speed * 1.1, dt);
    loop(b, went ? "Run" : "Idle", dt);
    if (!went || (round && b.near < r + 0.7)) w.turnTo(b, prey, dt, 16);
  },
  /** Straight at the player, by the way. */
  stalk(b, w, dt) {
    const wild = b.phase === 2, speed = b.kind.speed * (wild ? WILD : 1), went = b.near > 1.3 && chase(b, w, speed, dt);
    loop(b, went ? speed > 4.2 ? "Run" : "Walk" : "Idle", dt, wild ? 0.8 : 0.9);
    if (!went) w.turnTo(b, w.prey!, dt, w.turning(b));
  },
  /** It keeps between five and eight tiles of way from the player, where it sees it, high up if it can, away from its like. */
  keep(b, w, dt) {
    const { prey, grid } = w, seen = b.near < 11 && w.sees(b);
    if (b.way < 3.6 && flee(b, w, b.kind.speed * 1.2, dt)) return loop(b, "Run", dt);
    // a better place, looked for twice a second
    if (b.clock > 0.5) {
      b.clock = 0;
      const worth = (at: Spot) => {
        const i = tileAt(grid, at.x, at.y), h = w.ground(at.x, at.y), way = wayLeft(grid, w.toPrey!, at.x, at.y);
        const mates = w.beasts.reduce((s, o) => s + (o !== b && o.life > 0 && o.role === b.role && Math.hypot(o.x - at.x, o.y - at.y) < 3 ? 2 : 0), 0);
        return i < 0 || way === Infinity ? -Infinity : -Math.abs(way - 6.5) + (h - prey!.z) * 1.6 + (sees(grid, at, h + 0.6, prey!, prey!.z + 0.6) ? 3 : 0) - mates;
      };
      let best: Spot = { x: b.x, y: b.y }, value = worth(b) + 0.6;
      for (let k = 0; k < 8; k++) {
        const a = w.rng() * 6.283, d = 1.5 + w.rng() * 2.5, end = straight(grid, b, { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d }, b.half), v = worth(end);
        if (v > value) best = { x: end.x, y: end.y }, value = v;
      }
      b.aim = best;
    }
    const went = b.way > 9 || !seen && b.way > 5 ? chase(b, w, b.kind.speed, dt) : Math.hypot(b.aim.x - b.x, b.aim.y - b.y) > 0.15 && w.go(b, b.aim, b.kind.speed * 0.9, dt) > 0.05;
    loop(b, went ? "Walk" : "Idle", dt, 1.2);
    if (!went) w.turnTo(b, prey!, dt);
  },
  /** It flies in a wide ring over the player, out of reach of what is held in the hand. */
  hover(b, w, dt) {
    const prey = w.prey!, a = w.time * 0.9 * (b.id % 2 ? 1 : -1) + b.id * 2.4, at = { x: prey.x + Math.cos(a) * 4.2, y: prey.y + Math.sin(a) * 4.2 };
    if (b.near > 7) chase(b, w, b.kind.speed, dt);
    else w.go(b, at, b.kind.speed, dt);
    b.lift += (2.1 + 0.15 * Math.sin(w.time * 5 + b.id) - b.lift) * (1 - Math.exp(-5 * dt));
    loop(b, "Run", dt, 0.8);
  },
};

/** One of its moves for here and now, not the last one if there is another; null: none. */
function choose(b: Beast, w: Arena): readonly [MoveId, string] | null {
  const { moves, rage } = b.kind, seen = w.sees(b);
  const fit = (b.phase === 2 && rage ? rage : moves).filter(([id]) => {
    const m = MOVES[id];
    return b.near >= m.near && b.near <= m.far && (seen || m.blind) && (!m.ready || m.ready(b, w));
  });
  const other = fit.filter(([id]) => id !== b.last), from = other.length ? other : fit;
  return from.length ? from[Math.floor(w.rng() * from.length)] : null;
}
/** In a pack one strikes at a time: the one most in the back of the player, where it does not look. */
function first(b: Beast, w: Arena): boolean {
  if (w.time < (w.turns.get(b.group) ?? 0)) return false;
  const prey = w.prey!, far = (b.kind.ring ?? 3.3) + 1.5;
  const back = (o: Beast) => ((o.x - prey.x) * prey.vx + (o.y - prey.y) * prey.vy) / Math.max(0.5, o.near) + o.near * 0.5;
  return w.beasts.every((o) => o === b || o.group !== b.group || o.role !== b.role || o.state !== "fight" || o.near > far || back(o) > back(b) || (back(o) === back(b) && o.id > b.id));
}

export function think(b: Beast, w: Arena, dt: number): void {
  if (!awake(b, w, dt)) return;
  const boss = b.role === "boss", wild = b.phase === 2;
  b.fight += dt;
  if (b.state === "stunned") {
    loop(b, "Dizzy", dt);
    if (b.clock > b.daze) state(b, "fight"), b.cool = Math.max(b.cool, 0.6);
    return;
  }
  if (b.state === "roar") {
    loop(b, "Angry", dt);
    if (w.rng() < dt * 40) w.puff(b, b.z + 1, 2, 3, true);
    if (b.clock > 1.6) state(b, "fight"), b.cool = 0.3, b.blows = 0;
    return;
  }
  if (b.state === "breath") {
    loop(b, "Tired", dt);
    if (b.clock > BREATH) state(b, "fight"), b.cool = 0.2, b.blows = 0;
    return;
  }
  const { trail } = b.kind;
  if (trail && (!boss || wild) && b.lift === 0 && Math.floor(b.fight / 0.55) !== Math.floor((b.fight - dt) / 0.55)) w.raise(b, b, 0.8, circle(0.6), 0.6, [3, 6], 0, 0.12, 3.5);
  const move = MOVES[b.state as MoveId];
  if (move) {
    if (!move.run(b, w, dt)) return;
    b.blows++, b.cool = boss ? wild ? 0.35 : 0.6 : move.cool * (0.8 + w.rng() * 0.5);
    // (a move may leave it stunned, or be the end of it)
    if (b.state === b.last) state(b, "fight");
    return;
  }
  if (boss) {
    if (!wild && b.life < b.whole * RAGE) {
      b.phase = 2, w.say(b, 1, 2.2), state(b, "roar");
      w.raise(b, b, 3.8, circle(3.7), 0.5, [9, 10], 9, 0.9);
      return;
    }
    if (b.blows >= BREATHS[b.phase]) return w.say(b, 2, 1.9), state(b, "breath");
  }
  if (b.cool <= 0) {
    const next = choose(b, w), m = next && MOVES[next[0]];
    if (m && (!m.turn || b.kind.stance !== "pack" || first(b, w))) {
      if (m.turn) w.turns.set(b.group, w.time + m.turn * (0.8 + w.rng() * 0.5));
      state(b, next[0]), b.last = next[0], b.anim = next[1], b.firm = !!m.firm, b.from = { x: b.x, y: b.y };
      if (!boss && b.said < -2) w.say(b, 1);
      return m.start(b, w);
    }
  }
  STANCES[b.kind.stance](b, w, dt);
}
