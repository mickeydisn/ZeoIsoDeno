/**
 * The life of a small flock: its animals graze, look round, wander together and run from whoever comes too near.
 * Pure drawing: no rule reads it and nothing is saved. Places in tiles; the ground and the chance are given.
 */
import { type Clip, cycleMetres, PERIOD } from "./motion.ts";
import type { AnimalFile } from "./format.ts";

export type Ground = (x: number, z: number) => { y: number; dry: boolean } | null;

/** What nobody walks through, for a disc of radius r: how deep it is in (0 = free), and where it is pushed out to. */
export interface Obstacles {
  depth(x: number, z: number, r: number): number;
  out(x: number, z: number, r: number): { x: number; z: number };
  /** Trunks standing close round (x, z): 0 in the open. */
  trunks?(x: number, z: number): number;
}

/** Tiles of one metre of an animal (a man of 1.83 m is drawn 0.6 tile high). */
export const METRE = 0.6 / 1.83;
/** Seconds to pass from one clip to the next. */
const BLEND = 0.45;

export interface Beast {
  x: number;
  z: number;
  /** Turn about y, 0 = towards +z. */
  heading: number;
  clip: Clip;
  cycle: number;
  /** The clip it leaves, and the share of the new one. */
  from: Clip;
  fromCycle: number;
  mix: number;
  /** Seconds left of what it does. */
  left: number;
  goal: [number, number];
}

export class Flock {
  readonly list: Beast[] = [];
  centre: [number, number];

  /** `solids`: the trunks, rocks and buildings. */
  constructor(x: number, z: number, count: number, readonly file: AnimalFile, private ground: Ground, private random: () => number, private solids?: Obstacles) {
    this.centre = [x, z];
    const { roam, room } = file.herd;
    for (let tries = 0; this.list.length < count && tries < count * 12; tries++) {
      const [px, pz] = this.near(x, z, roam);
      if (!this.free(px, pz) || this.deep(px, pz) || this.list.some((b) => Math.hypot(b.x - px, b.z - pz) < room * 1.5)) continue;
      const clip: Clip = random() < 0.7 ? "graze" : "calm";
      this.list.push({ x: px, z: pz, heading: random() * Math.PI * 2, clip, cycle: random(), from: clip, fromCycle: 0, mix: 1, left: 1 + random() * 8, goal: [px, pz] });
    }
  }

  private near(x: number, z: number, radius: number): [number, number] {
    const a = this.random() * Math.PI * 2, r = Math.sqrt(this.random()) * radius;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  }

  private free(x: number, z: number, from?: Beast): boolean {
    const to = this.ground(x, z);
    if (!to?.dry) return false;
    // no cliff is climbed
    const here = from ? this.ground(from.x, from.z) : null;
    return !here || Math.abs(to.y - here.y) < 0.6;
  }

  /** How deep a body at (x, z) is in something solid. */
  private deep(x: number, z: number): number {
    return this.solids?.depth(x, z, this.file.herd.body) ?? 0;
  }

  /** A step round the solids: the middle of the body and its head are both pushed out. */
  private round(b: Beast, x: number, z: number): [number, number] {
    if (!this.solids) return [x, z];
    const r = this.file.herd.body, at = this.solids.out(x, z, r);
    const ahead = r * 0.9, hx = at.x + Math.sin(b.heading) * ahead, hz = at.z + Math.cos(b.heading) * ahead, head = this.solids.out(hx, hz, r / 2);
    const moved = this.solids.out(at.x + head.x - hx, at.z + head.z - hz, r);
    return [moved.x, moved.z];
  }

  private turnTo(b: Beast, clip: Clip, seconds: number): void {
    b.left = seconds;
    if (clip === b.clip) return;
    b.from = b.clip;
    b.fromCycle = b.cycle;
    b.clip = clip;
    b.mix = 0;
    b.cycle = clip === "walk" || clip === "run" ? b.cycle : this.random();
  }

  /** A place of the flock: near its middle; the wary ones pick where the woods begin. */
  private spot(): [number, number] {
    const [cx, cz] = this.centre, { roam, mind } = this.file.herd;
    let at = this.near(cx, cz, roam);
    if (mind !== "wary" || !this.solids?.trunks) return at;
    for (let tries = 0; tries < 8; tries++) {
      const trunks = this.solids.trunks(at[0], at[1]);
      if (trunks > 0 && trunks < 5) break;
      at = this.near(cx, cz, roam);
    }
    return at;
  }

  /** The next thing it does, once the last one is over. */
  private choose(b: Beast): void {
    const draw = this.random();
    if (b.clip === "run") return this.turnTo(b, "calm", 1.5 + this.random() * 2);
    if (draw < 0.3) {
      // now and then the whole flock drifts a little
      if (draw < 0.05) {
        const [x, z] = this.spot();
        if (this.free(x, z)) this.centre = [x, z];
      }
      b.goal = this.spot();
      return this.turnTo(b, "walk", 6);
    }
    if (draw < 0.5) return this.turnTo(b, "calm", 2 + this.random() * 4);
    this.turnTo(b, "graze", 4 + this.random() * 9);
  }

  private flee(b: Beast, player: { x: number; z: number }): void {
    const dx = b.x - player.x, dz = b.z - player.z, far = Math.hypot(dx, dz);
    const { fear, mind } = this.file.herd, d = far || 1;
    if (mind === "wary") {
      // it walks off to keep its distance, and a little further it stops to watch: never an attack
      if (far > fear * 1.6) return;
      if (far > fear) {
        if (b.clip !== "walk") {
          b.heading = Math.atan2(-dx, -dz);
          this.turnTo(b, "calm", 1.5);
        }
        return;
      }
      b.goal = [b.x + (dx / d) * 2.5, b.z + (dz / d) * 2.5];
      this.turnTo(b, "walk", 2);
      this.centre = [b.goal[0], b.goal[1]];
      return;
    }
    if (far > fear) return;
    b.goal = [b.x + (dx / d) * 3.5, b.z + (dz / d) * 3.5];
    this.turnTo(b, "run", 1.4);
    this.centre = [b.goal[0], b.goal[1]];
  }

  /** Walks or runs towards its goal; returns the tiles covered. */
  private move(b: Beast, dt: number): number {
    const speed = this.file.herd[b.clip === "run" ? "run" : "walk"] * METRE, room = this.file.herd.room;
    let dx = b.goal[0] - b.x, dz = b.goal[1] - b.z;
    if (Math.hypot(dx, dz) < 0.15) {
      b.left = 0;
      return 0;
    }
    // it keeps out of the others' room
    for (const o of this.list) {
      const gx = b.x - o.x, gz = b.z - o.z, gap = Math.hypot(gx, gz);
      if (o !== b && gap > 0 && gap < room * 2) {
        const push = (room * 2 - gap) / gap * 2.5;
        dx += gx * push;
        dz += gz * push;
      }
    }
    const turn = ((Math.atan2(dx, dz) - b.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const most = dt * (b.clip === "run" ? 6 : 2.5);
    b.heading += Math.max(-most, Math.min(most, turn));
    // it turns on the spot before it goes the other way
    const go = speed * dt * Math.max(0, Math.cos(turn));
    let x = b.x + Math.sin(b.heading) * go, z = b.z + Math.cos(b.heading) * go;
    [x, z] = this.round(b, x, z);
    // blocked: water, a cliff, or a way that only leads further into something
    if (!this.free(x, z, b) || this.deep(x, z) > this.deep(b.x, b.z) + 1e-3) {
      b.heading += most * 2;
      b.goal = [this.centre[0], this.centre[1]];
      return 0;
    }
    const gone = Math.hypot(x - b.x, z - b.z);
    b.x = x;
    b.z = z;
    return Math.min(gone, go);
  }

  /** One frame; `player` when someone walks in the world. */
  update(dt: number, player: { x: number; z: number } | null): void {
    for (const b of this.list) {
      if (player) this.flee(b, player);
      b.left -= dt;
      if (b.left <= 0) this.choose(b);
      const going = b.clip === "walk" || b.clip === "run";
      const gone = going ? this.move(b, dt) : 0;
      if (b.clip === "walk" || b.clip === "run") b.cycle += gone / (METRE * cycleMetres(this.file.gaits[b.clip]));
      else b.cycle += dt / PERIOD[b.clip];
      b.mix = Math.min(1, b.mix + dt / BLEND);
    }
  }
}
