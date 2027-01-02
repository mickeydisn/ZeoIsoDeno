/**
 * The library of the moves: what a monster or a boss can do to the player. Each dungeon picks among them (catalog.ts), a
 * boss makes the same move larger. A move tells first where it will strike, by marks on the ground; `step` counts its
 * parts, `clock` the seconds of the part.
 */
import type { Arena } from "./arena.ts";
import { type Beast, cone, type Hurts, lane, type Spot } from "./arenaTypes.ts";
import { follow, straight } from "./field.ts";
import { ahead, angleTo, blow, circle, daze, flee, landing, loop, passes } from "./tools.ts";

export interface Move {
  /** Tiles from the player it is made at. */
  near: number;
  far: number;
  /** It needs not see the player. */
  blind?: boolean;
  /** In a pack: seconds until another one may. */
  turn?: number;
  /** Seconds before the next move, for a monster. */
  cool: number;
  /** A blow does not stop it: it is in the air, or under the ground. */
  firm?: boolean;
  ready?(b: Beast, w: Arena): boolean;
  start(b: Beast, w: Arena): void;
  /** True: it is over. */
  run(b: Beast, w: Arena, dt: number): boolean;
}

const big = (b: Beast) => b.role === "boss";
/** The blow of a monster, or of a boss. */
const hurts = (b: Beast, small: Hurts, large: Hurts): Hurts => big(b) ? large : small;
const next = (b: Beast) => (b.step++, b.clock = 0);
const place = (b: Beast): Spot => ({ x: b.x, y: b.y });
const point = (from: Spot, a: number, d: number): Spot => ({ x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d });
/** Through the air from `from` to `aim`; true: it is there. */
function arc(b: Beast, seconds: number, high: number): boolean {
  const t = Math.min(1, b.clock / seconds);
  b.x = b.from.x + (b.aim.x - b.from.x) * t, b.y = b.from.y + (b.aim.y - b.from.y) * t;
  b.lift = t < 1 ? 4 * t * (1 - t) * high : 0;
  return t >= 1;
}
/** Lights that go up about one who casts. */
function glimmer(b: Beast, w: Arena, dt: number): void {
  if (w.rng() < dt * 30) w.bits.push({ x: b.x + (w.rng() - 0.5) * 1.2, y: b.y + (w.rng() - 0.5) * 1.2, h: b.z + 0.1, vx: 0, vy: 0, vh: 4, age: 0, life: 0.5, size: 0.1, light: true });
}
/** A cast: drawn back until `at`, then what it does, held until `end`. */
const cast = (at: number, end: number, what: (b: Beast, w: Arena) => void): Move["run"] => (b, w, dt) => {
  blow(b, at);
  if (w.prey && b.clock < at) w.turnTo(b, w.prey, dt);
  if (b.clock < at) glimmer(b, w, dt);
  if (w.prey && passes(b, at, dt)) what(b, w);
  return b.clock > end;
};
/** A blow on the ground that was marked at its start. */
const smash = (at: number, end: number, dust = 10): Move["run"] => (b, w, dt) => {
  blow(b, at);
  if (passes(b, at, dt)) w.puff(b, b.z + 0.1, dust, 2.6);
  return b.clock > end;
};
/** The fallen that can be raised again, once each. */
const fallen = (b: Beast, w: Arena) => w.beasts.filter((o) => o.life <= 0 && !o.risen && o.role !== "boss" && o.clock > 1.5 && Math.hypot(o.x - b.x, o.y - b.y) < 14);
const wounded = (b: Beast, w: Arena) => w.beasts.filter((o) => o !== b && o.life > 0 && o.life < o.whole * 0.75 && Math.hypot(o.x - b.x, o.y - b.y) < 9).sort((p, q) => p.life / p.whole - q.life / q.whole)[0];

const LIBRARY = {
  // ---- of the light ones ----
  /** Crouches, leaps where the player is going, clears off. */
  leap: {
    near: 0, far: 4.8, turn: 1.6, cool: 0.2, firm: true,
    ready: (b, w) => straight(w.grid, b, w.prey!, b.half).whole,
    start(b, w) {
      const to = ahead(w, 0.55), d = Math.hypot(to.x - b.x, to.y - b.y) || 1, k = Math.min(1, 4.8 / d), land = straight(w.grid, b, { x: b.x + (to.x - b.x) * k, y: b.y + (to.y - b.y) * k }, b.half);
      b.aim = { x: land.x, y: land.y };
      w.raise(b, b.aim, 0.8, circle(0.75), 0.78, [5, 9], 0, 0.35);
    },
    run(b, w, dt) {
      if (b.step === 0) {
        blow(b, 0.5), w.turnTo(b, b.aim, dt, 20);
        if (b.clock >= 0.45) next(b), b.from = place(b);
      } else if (b.step === 1) {
        b.pose = { name: b.anim, at: 1 + Math.min(1, b.clock / 0.34) };
        if (arc(b, 0.34, 0.9)) next(b), b.firm = false, w.puff(b, b.z + 0.1, 5, 1.6);
      } else {
        loop(b, flee(b, w, 5.6, dt) ? "Run" : "Idle", dt);
        return b.clock > 0.9;
      }
      return false;
    },
  },
  /** Jump after jump toward the player, each strikes where it falls. */
  hop: {
    near: 0, far: 9, cool: 0.35,
    ready: (b, w) => straight(w.grid, b, w.prey!, b.half).whole,
    start(b, w) {
      const to = ahead(w, 0.3), d = Math.hypot(to.x - b.x, to.y - b.y) || 1, k = Math.min(1, 2.7 / d), land = straight(w.grid, b, { x: b.x + (to.x - b.x) * k, y: b.y + (to.y - b.y) * k }, b.half);
      b.aim = { x: land.x, y: land.y }, b.heading = angleTo(b, to);
      w.raise(b, b.aim, 1, circle(0.9), 0.72, [5, 9], 0, 0.3);
    },
    run(b, w) {
      if (b.step === 0) {
        b.pose = { name: "Crouch", at: Math.min(3, b.clock * 9) };
        if (b.clock > 0.35) next(b), b.from = place(b), b.firm = true;
        return false;
      }
      b.pose = { name: b.anim, at: Math.min(3, b.clock / 0.36 * 2) };
      return arc(b, 0.36, 1.1);
    },
  },
  /** A thin line, then right across the player and on. A boss makes three in a row. */
  dash: {
    near: 0, far: 7.5, turn: 0.8, cool: 1.1,
    ready: (b, w) => straight(w.grid, b, w.prey!, b.half).whole,
    start(b, w) {
      const a = angleTo(b, ahead(w, 0.3)), end = straight(w.grid, b, point(b, a, big(b) ? 8.5 : 6.5), b.half);
      b.aim = { x: end.x, y: end.y }, b.heading = a, b.from = place(b);
      w.raise(b, b, 9, lane(a, Math.hypot(end.x - b.x, end.y - b.y) + 0.4, big(b) ? 1.2 : 0.7), 0.5, null, 0, 0.1);
    },
    run(b, w, dt) {
      if (b.step % 2 === 0) {
        loop(b, "Angry", dt), w.turnTo(b, b.aim, dt, 20);
        if (b.clock > 0.5) next(b);
        return false;
      }
      b.pose = { name: b.anim, at: 1.5 };
      const went = w.go(b, b.aim, 16, dt);
      w.puff(b, b.z + 0.2, 1, 1, true);
      if (b.near < 0.8 + b.half * 0.4) w.strike(b.from, hurts(b, [6, 10], [8, 15]), b.id);
      if (went > 0.4 && Math.hypot(b.aim.x - b.x, b.aim.y - b.y) > 0.1 && b.clock < 0.8) return false;
      if (!big(b) || b.step >= 5 || !w.prey) return true;
      next(b), MOVES.dash.start(b, w);
      return false;
    },
  },
  /** Gone in a puff, back behind the player, and strikes. */
  blink: {
    near: 0, far: 11, blind: true, turn: 1.5, cool: 1.6, firm: true,
    start(b, w) {
      w.puff(b, b.z + 0.5, 16, 2.4, true);
    },
    run(b, w, dt) {
      if (b.step === 0) {
        b.pose = { name: "Crouch", at: Math.min(3, b.clock * 10) };
        if (b.clock > 0.3) next(b), b.lift = -3, w.puff(b, b.z + 0.5, 16, 2.4, true);
      } else if (b.step === 1) {
        if (b.clock < 0.45) return false;
        const { prey } = w;
        if (!prey) return true;
        // behind: against the way it goes, or beyond it
        const a = Math.hypot(prey.vx, prey.vy) > 1 ? Math.atan2(-prey.vy, -prey.vx) : angleTo(b, prey), to = landing(w, point(prey, a, big(b) ? 2.2 : 1.4), b.half);
        if (to) b.x = to.x, b.y = to.y, b.z = w.ground(to.x, to.y);
        next(b), b.lift = 0, b.firm = false, b.heading = angleTo(b, prey);
        const reach = big(b) ? 3.2 : 1.9;
        w.puff(b, b.z + 0.5, 20, 2.8, true);
        w.raise(b, b, reach, cone(b.heading, reach, 2.4), 0.55, hurts(b, [6, 11], [8, 18]), 0, big(b) ? 0.7 : 0.4);
      } else {
        blow(b, 0.52);
        return b.clock > (big(b) ? 1.2 : 1.1);
      }
      w.turnTo(b, w.prey ?? b.aim, dt);
      return false;
    },
  },
  /** Beside the player it lights itself, and bursts: on the player, and on the other beasts. Struck, it goes out. */
  fuse: {
    near: 0, far: 1.7, cool: 0.5,
    start(b, w) {
      w.raise(b, b, 2.2, circle(2.1), 0.85, [8, 20], 0, 0.9);
    },
    run(b, w, dt) {
      loop(b, "Angry", dt, 1.5), glimmer(b, w, dt * 3);
      if (b.clock * 9 % 1 < 0.4) b.struck = 0;
      if (b.clock < 0.88) return false;
      w.burst(b, 2.2, 25, b), w.puff(b, b.z + 0.4, 30, 4, true), w.wound(b, b.life);
      return true;
    },
  },
  /** A gob in the air: the ground stays bad where it falls. */
  spit: {
    near: 0, far: 8, turn: 0.9, cool: 1.2,
    start(b, w) {
      const at = ahead(w, 0.5);
      b.heading = angleTo(b, at);
      w.lob(b, at, 0.85, 0.22), w.raise(b, at, 1.2, circle(1.1), 0.85, [3, 7], 0, 0.14, 3.6);
    },
    run: smash(0.25, 0.9, 0),
  },
  /** All of a pack shoot at the player at the same moment. */
  crossfire: {
    near: 0, far: 9, cool: 0.4,
    ready: (b, w) => (w.time + b.group * 0.7) % 2.4 < 0.15,
    start() {},
    run: cast(0.6, 1, (b, w) => w.shoot(b, 7, angleTo(b, w.prey!), 1, 0, 7.5, w.slope(b), 0.2)),
  },
  /** High up, it falls on a mark, and stays there a moment. */
  dive: {
    near: 0, far: 7.5, blind: true, cool: 2.4, firm: true,
    ready: (b) => b.lift > 1.6,
    start(b, w) {
      b.aim = landing(w, ahead(w, 0.6), b.half) ?? place(b), b.lift = 2.1, b.heading = angleTo(b, b.aim);
      w.raise(b, b.aim, 1.3, circle(1.2), 0.85, [6, 13], 0, 0.45);
    },
    run(b, w) {
      if (b.step === 0) {
        b.lift = 2.1 + b.clock * 1.2, b.pose = { name: b.anim, at: Math.min(1, b.clock * 2) };
        if (b.clock > 0.5) next(b);
        return false;
      }
      const t = Math.min(1, b.clock / 0.35);
      b.x = b.from.x + (b.aim.x - b.from.x) * t, b.y = b.from.y + (b.aim.y - b.from.y) * t, b.lift = 2.7 * (1 - t * t);
      b.pose = { name: b.anim, at: 1 + t };
      if (t < 1) return false;
      w.puff(b, b.z + 0.1, 10, 2.4), daze(b, 1.6);
      return true;
    },
  },

  // ---- of the heavy ones ----
  /** The ground all round it. */
  slam: {
    near: 0, far: 2, cool: 0.8,
    start: (b, w) => w.raise(b, b, 3, circle(big(b) ? 2.9 : 1.9), 0.68, hurts(b, [7, 16], [8, 19]), 0, big(b) ? 1 : 0.7),
    run: smash(0.65, 1.35),
  },
  /** On past the player; what stops it there, a wall or a cliff, stuns it. */
  charge: {
    near: 2.5, far: 9, cool: 3,
    ready: (b, w) => straight(w.grid, b, w.prey!, b.half).whole,
    start(b, w) {
      // it does not see where the lane ends: it aims past the player, wall or no wall
      const a = angleTo(b, ahead(w, 0.35)), long = big(b) ? 11 : 9.5;
      b.aim = point(b, a, long);
      w.raise(b, b, long, lane(a, long, big(b) ? 1.8 : 0.95), 0.75, null, 12, 0.12);
    },
    run(b, w, dt) {
      if (b.step === 0) {
        w.turnTo(b, b.aim, dt, 20), loop(b, "Angry", dt);
        if (b.clock > 0.75) next(b), b.from = place(b);
        return false;
      }
      const went = w.go(b, b.aim, 10.5, dt);
      loop(b, "Run", dt, 1.6), w.puff(b, b.z + 0.1, big(b) ? 2 : 1, 1);
      if (b.near < (big(b) ? 1.3 : 0.95)) w.strike(b.from, hurts(b, [9, 18], [10, 22]), b.id);
      if (went < 0.4) return w.puff(b, b.z + 0.6, 18, 3.2), daze(b, 2), true;
      return Math.hypot(b.aim.x - b.x, b.aim.y - b.y) < 0.1 || b.clock > 1.4;
    },
  },
  /** A rock thrown high, where the player is going. */
  boulder: {
    near: 3, far: 10, cool: 1.8,
    start(b, w) {
      b.aim = ahead(w, 0.7), b.heading = angleTo(b, b.aim);
      w.raise(b, b.aim, 1.7, circle(1.6), 1.4, [7, 16], 0, 0.8);
    },
    run(b, w, dt) {
      blow(b, 0.5);
      if (passes(b, 0.5, dt)) w.lob(b, b.aim, 0.9, 0.55);
      return b.clock > 1.4;
    },
  },
  /** Down into the ground, to the player, and up under its feet; then it is open to blows. */
  burrow: {
    near: 1, far: 11, blind: true, cool: 1.6, firm: true,
    start: (b, w) => w.puff(b, b.z + 0.1, 16, 2.6),
    run(b, w, dt) {
      const { prey } = w;
      if (b.step === 0) {
        b.pose = { name: "Crouch", at: Math.min(3, b.clock * 6) }, b.lift = -1.8 * (b.clock / 0.5) ** 2;
        if (b.clock > 0.5) next(b);
      } else if (b.step === 1) {
        b.lift = -1.8;
        const next1 = prey && w.toPrey && b.near > 0.9;
        if (next1) w.go(b, follower(b, w), big(b) ? 8 : 6.6, dt);
        // its way is seen: the earth moves over it
        w.puff(b, b.z + 0.05, 1, 1.4);
        if (!next1 || b.clock > 2.6) next(b), w.raise(b, b, 3, circle(big(b) ? 2.5 : 1.4), 0.6, hurts(b, [7, 14], [9, 20]), 0, big(b) ? 1.1 : 0.7);
      } else if (b.step === 2) {
        w.puff(b, b.z + 0.05, 1, 2);
        if (b.clock > 0.55) next(b), w.puff(b, b.z + 0.1, 24, 3.6);
      } else {
        b.lift = Math.min(0, -1.8 + b.clock * 12), b.pose = { name: b.anim, at: Math.min(3, b.clock * 5) };
        if (b.clock < 0.5) return false;
        b.lift = 0;
        if (!big(b)) daze(b, 1.3);
        return true;
      }
      return false;
    },
  },
  /** It turns on itself after the player, then its head turns. */
  spin: {
    near: 0, far: 5.5, cool: 2.2,
    start: (b, w) => w.raise(b, b, 1.5, circle(1.4), 0.6, null, 0, 0.1),
    run(b, w, dt) {
      if (b.step === 0) {
        blow(b, 0.8);
        if (b.clock > 0.6) next(b);
        return false;
      }
      const reach = big(b) ? 2.1 : 1.35;
      b.pose = { name: b.anim, at: 1.6 };
      if (w.prey && b.near > 0.4) w.go(b, follower(b, w), big(b) ? 5.4 : 4.6, dt);
      b.heading = b.clock * 17;
      const edge = point(b, b.heading, reach * 0.8);
      w.puff(edge, b.z + 0.5, 1, 0.8, true);
      if (b.near < reach) w.strike(b, hurts(b, [8, 14], [9, 18]), b.id);
      if (b.clock < 2.6) return false;
      daze(b, big(b) ? 1.4 : 1.9);
      return true;
    },
  },
  /** It draws the player to it, then bursts. */
  pull: {
    near: 0, far: 8.5, cool: 2.6,
    start: (b, w) => w.raise(b, b, 4, circle(big(b) ? 3.4 : 2.5), 1.9, hurts(b, [9, 16], [9, 22]), 0, 1),
    run(b, w, dt) {
      const { prey } = w, wind = 1.85;
      blow(b, wind);
      if (prey && b.clock < wind && b.near < 10) {
        const a = angleTo(prey, b), force = (big(b) ? 5.6 : 4.8) * Math.min(1, b.clock * 2);
        if (b.near > 0.8) w.pull.x += Math.cos(a) * force, w.pull.y += Math.sin(a) * force;
        // what it draws in, from all round
        const c = w.rng() * 6.283, at = point(b, c, 4.5);
        w.bits.push({ x: at.x, y: at.y, h: b.z + 0.5, vx: -Math.cos(c) * 8, vy: -Math.sin(c) * 8, vh: 1.6, age: 0, life: 0.5, size: 0.14, light: true });
      }
      if (passes(b, wind, dt)) w.puff(b, b.z + 0.5, 26, 4, true);
      return b.clock > wind + 0.8;
    },
  },
  /** High over the walls, down on a mark; a ring runs out from where a boss falls: thin, one goes back in through it. */
  jump: {
    near: 2, far: 12, blind: true, cool: 2.2, firm: true,
    ready: (b, w) => !!landing(w, w.prey!, b.half),
    start(b, w) {
      b.aim = landing(w, ahead(w, 0.7), b.half) ?? landing(w, w.prey!, b.half)!, b.heading = angleTo(b, b.aim);
      w.raise(b, b.aim, 2.5, circle(big(b) ? 2.4 : 1.7), 1.4, hurts(b, [7, 16], [9, 24]));
    },
    run(b, w) {
      if (b.step === 0) {
        b.pose = { name: "Crouch", at: Math.min(3, b.clock * 7) };
        if (b.clock > 0.45) next(b), w.puff(b, b.z + 0.1, 14, 3);
      } else if (b.step === 1) {
        const t = Math.min(1, b.clock / 0.95);
        b.pose = { name: b.anim, at: t * t * 2 };
        if (arc(b, 0.95, 3.6)) {
          next(b), w.puff(b, b.z + 0.1, 24, 4);
          if (big(b)) w.raise(b, b, 5.6, (x, y) => Math.hypot(x, y) > 2.6 && Math.hypot(x, y) <= 5.5, 0, [6, 14], 7, 0.45);
        }
      } else {
        b.pose = { name: b.anim, at: Math.min(3, 2 + b.clock * 2) };
        return b.clock > 0.9;
      }
      return false;
    },
  },

  // ---- of those who cast ----
  /** A shot where the player is going, three from the heights. */
  bolt: {
    near: 0, far: 11, cool: 1.3,
    start() {},
    run: cast(0.65, 1.2, (b, w) => {
      const high = b.z - w.prey!.z > 0.6 || big(b);
      w.shoot(b, big(b) ? 12 : 9, angleTo(b, ahead(w, b.near / 8.5 * 0.8)), big(b) ? 5 : high ? 3 : 1, big(b) ? 1 : 0.5, 8.5, w.slope(b), big(b) ? 0.32 : 0.24);
    }),
  },
  /** The ground under the feet of the player. */
  quake: {
    near: 0, far: 11, cool: 1.4,
    start: (b, w) => w.raise(b, ahead(w, 0.3), 2.2, circle(big(b) ? 2.1 : 1.35), 0.95, hurts(b, [5, 12], [7, 18]), 0, 1.1),
    run: cast(0.65, 1.2, () => {}),
  },
  /** Bombs in the air, one after the other, about where the player is. */
  mortar: {
    near: 2.5, far: 11, blind: true, cool: 2,
    start() {},
    run(b, w, dt) {
      const n = big(b) ? 5 : 3;
      blow(b, 0.3);
      for (let k = 0; k < n; k++) {
        if (!w.prey || !passes(b, 0.3 + k * 0.28, dt)) continue;
        const at = point(ahead(w, 0.6), w.rng() * 6.283, k ? 0.6 + w.rng() * 1.6 : 0);
        w.turnTo(b, at, 1), w.lob(b, at, 1, big(b) ? 0.42 : 0.28);
        w.raise(b, at, 1.5, circle(big(b) ? 1.4 : 1.1), 1, hurts(b, [5, 11], [6, 16]), 0, 0.6);
      }
      return b.clock > 0.7 + n * 0.28;
    },
  },
  /** A front that rolls over the ground, with one gap in it. */
  wave: {
    near: 2, far: 10, cool: 2.4,
    start(b, w) {
      const a = angleTo(b, w.prey!), c = Math.cos(a), s = Math.sin(a), wide = big(b) ? 4 : 2.8, gap = (w.rng() - 0.5) * wide * 1.3 - 0.8;
      b.heading = a;
      w.raise(b, b, 11, (x, y) => {
        const u = x * c + y * s, v = y * c - x * s;
        return u > 0.8 && u < 10.5 && Math.abs(v) < wide && !(v > gap && v < gap + 1.6);
      }, 0.8, hurts(b, [6, 12], [7, 17]), 6.5, 0.75);
    },
    run: smash(0.75, 1.4),
  },
  /** Bad ground laid all about the player, for a while. */
  mines: {
    near: 0, far: 10, cool: 3.4,
    start() {},
    run: cast(0.5, 1, (b, w) => {
      const n = big(b) ? 9 : 5, turn = w.rng() * 6.283;
      for (let k = 0; k < n; k++) {
        const at = k ? point(w.prey!, turn + k / n * 6.283, k % 2 ? 3.4 : 1.9) : ahead(w, 0.4);
        w.lob(b, at, 0.7, 0.18), w.raise(b, at, 0.8, circle(0.62), 0.9, [5, 9], 0, 0.22, 6);
      }
    }),
  },
  /** A thin line a long time, then all of it at once. Behind a wall one is safe. */
  snipe: {
    near: 2, far: 14, cool: 2.2,
    start(b, w) {
      const a = angleTo(b, ahead(w, 0.4));
      b.heading = a, w.raise(b, b, 15, lane(a, w.clear(b, a, 14), 0.7), 1.05, [6, 17], 0, 0.5);
    },
    run: smash(1, 1.5, 6),
  },
  /** Life for the one that needs it most. */
  heal: {
    near: 0, far: 20, blind: true, cool: 1.8,
    ready: (b, w) => !!wounded(b, w),
    start() {},
    run(b, w, dt) {
      const o = wounded(b, w);
      blow(b, 0.5), glimmer(b, w, dt);
      if (o && b.clock > 0.4) {
        o.life = Math.min(o.whole, o.life + o.whole * 0.28 * dt), w.turnTo(b, o, dt);
        const t = w.rng();
        w.bits.push({ x: b.x + (o.x - b.x) * t, y: b.y + (o.y - b.y) * t, h: b.z + (o.z - b.z) * t + 0.8, vx: 0, vy: 0, vh: 2, age: 0, life: 0.4, size: 0.13, light: true, tint: "#7dff9a" });
      }
      return b.clock > 1.9;
    },
  },
  /** The fallen stand again, once each, with half their life. A boss raises two. */
  revive: {
    near: 0, far: 20, blind: true, cool: 4,
    ready: (b, w) => fallen(b, w).length > 0,
    start() {},
    run(b, w, dt) {
      blow(b, 1.1), glimmer(b, w, dt * 2);
      for (const o of fallen(b, w).slice(0, big(b) ? 2 : 1)) {
        if (b.clock < 1.1) w.puff(o, w.ground(o.x, o.y) + 0.1, 1, 1.6, true);
        else if (passes(b, 1.1, dt)) w.wake(o);
      }
      return b.clock > 1.6;
    },
  },

  // ---- of the bosses ----
  /** A wide blow before it. */
  sweep: {
    near: 0, far: 2.8, cool: 1,
    start(b, w) {
      b.heading = angleTo(b, w.prey!), w.raise(b, b, 3.1, cone(b.heading, 3, 2.6), 0.82, [8, 18], 0, 0.6);
    },
    run: smash(0.8, 1.5),
  },
  /** Three cracks run in the ground. */
  cracks: {
    near: 0, far: 9.5, cool: 1,
    start(b, w) {
      b.heading = angleTo(b, w.prey!);
      for (const off of [-0.5, 0, 0.5]) w.raise(b, b, 9, lane(b.heading + off, 9, 1), 0.87, [7, 16], 13, 0.9);
    },
    run: smash(0.85, 1.6, 16),
  },
  /** Four rings of shots, each through the gaps of the last. */
  storm: {
    near: 0, far: 10, cool: 1,
    start() {},
    run(b, w, dt) {
      blow(b, 0.6);
      for (let k = 0; k < 4; k++) if (passes(b, 0.6 + k * 0.34, dt)) w.shoot(b, 11, b.heading + (k % 2) * Math.PI / 12, 12, 2 * Math.PI * 11 / 12, 6.2, 0, 0.3);
      return b.clock > 2.1;
    },
  },
  /** Arms of shots that turn. */
  spiral: {
    near: 0, far: 11, cool: 1,
    start() {},
    run(b, w, dt) {
      blow(b, 0.6);
      const beat = 0.13, n = Math.floor((b.clock - 0.6) / beat);
      if (b.clock > 0.6 && b.clock < 3 && n !== Math.floor((b.clock - dt - 0.6) / beat)) b.heading += 0.3, w.shoot(b, 9, b.heading, 3, 2 * Math.PI * 2 / 3, 5.6, 0, 0.26);
      return b.clock > 3.4;
    },
  },
  /** Four lines in a cross, then the four between them. */
  star: {
    near: 0, far: 9, blind: true, cool: 1,
    start(b, w) {
      b.heading = angleTo(b, w.prey!), rays(b, w, 0);
    },
    run(b, w, dt) {
      const second = b.clock > 0.95;
      if (passes(b, 0.95, dt)) rays(b, w, Math.PI / 4);
      if (!second) blow(b, 0.8);
      else b.pose = { name: b.anim, at: Math.min(3, Math.max(0, (b.clock - 0.95) / 0.8 * 2)) };
      if (passes(b, 0.8, dt) || passes(b, 1.75, dt)) w.puff(b, b.z + 0.1, 16, 3);
      return b.clock > 2.4;
    },
  },
  /** It rains on the player and all about. */
  rain: {
    near: 0, far: 12, blind: true, cool: 1,
    start() {},
    run(b, w, dt) {
      blow(b, 0.5), glimmer(b, w, dt * 2);
      for (let k = 0; k < 12; k++) {
        if (!w.prey || !passes(b, 0.4 + k * 0.19, dt)) continue;
        const at = k % 3 ? point(w.prey, w.rng() * 6.283, 1.2 + w.rng() * 3) : ahead(w, 0.5);
        w.fall(at, 0.85, 0.4), w.raise(b, at, 1.2, circle(1.15), 0.85, [5, 14], 0, 0.7);
      }
      return b.clock > 3.1;
    },
  },
  /** A line that turns round it: one runs before it, or in close behind. */
  beam: {
    near: 0, far: 8.5, cool: 1,
    start(b, w) {
      // it starts beside the player, and goes over it
      b.spin = w.rng() < 0.5 ? 1 : -1, b.heading = angleTo(b, w.prey!) - b.spin * 0.9;
      w.raise(b, b, 9, lane(b.heading, w.clear(b, b.heading, 8.5), 0.8), 0.9, [6, 14], 0, 0.6, 0.3);
    },
    run(b, w, dt) {
      if (b.clock < 0.9) return blow(b, 0.9), false;
      b.pose = { name: b.anim, at: 2 }, b.heading += b.spin * 1.35 * dt;
      if (Math.floor(b.clock / 0.07) !== Math.floor((b.clock - dt) / 0.07)) w.raise(b, b, 9, lane(b.heading, w.clear(b, b.heading, 8.5), 0.8), 0, [6, 14], 0, 0.6, 0.3);
      return b.clock > 3.8;
    },
  },
  /** All the ground but what is close to it. */
  eclipse: {
    near: 0, far: 9, cool: 1, blind: true,
    start: (b, w) => w.raise(b, b, 9.5, (x, y) => Math.hypot(x, y) > 2.6 && Math.hypot(x, y) < 9.3, 1.6, [6, 22], 0, 0.9),
    run: smash(1.55, 2.3, 30),
  },
  /** One half of the ground, then the other. */
  verdict: {
    near: 0, far: 8, cool: 1, blind: true,
    start(b, w) {
      b.heading = angleTo(b, w.prey!), b.spin = w.rng() < 0.5 ? 1 : -1, half(b, w, b.spin, 1.1);
    },
    run(b, w, dt) {
      if (passes(b, 1.2, dt)) half(b, w, -b.spin, 0.95);
      if (b.clock < 1.2) blow(b, 1.05);
      else b.pose = { name: b.anim, at: Math.min(3, (b.clock - 1.2) / 0.95 * 2) };
      return b.clock > 2.8;
    },
  },
} satisfies Record<string, Move>;

export type MoveId = keyof typeof LIBRARY;
export const MOVES: Record<MoveId, Move> = LIBRARY;

function rays(b: Beast, w: Arena, off: number): void {
  for (let k = 0; k < 4; k++) w.raise(b, b, 9, lane(b.heading + off + k * Math.PI / 2, 9, 1.2), 0.82, [7, 16], 16, 0.8);
}
function half(b: Beast, w: Arena, side: number, delay: number): void {
  const c = Math.cos(b.heading), s = Math.sin(b.heading);
  w.raise(b, b, 7.5, (x, y) => (y * c - x * s) * side > 0.2 && x * x + y * y < 56, delay, [6, 20], 0, 0.8);
}
/** The next place on the way to the player, straight at the last. */
function follower(b: Beast, w: Arena): Spot {
  const prey = w.prey!;
  return b.near < 5 && straight(w.grid, b, prey, b.half).whole ? prey : (w.toPrey && follow(w.grid, w.toPrey, b.x, b.y)) ?? prey;
}
