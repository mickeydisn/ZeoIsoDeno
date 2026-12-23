/**
 * The thing of the outing of the moment, standing in the world: it smokes, runs, glitters, follows you
 * or falls from the sky. Also counts the seconds spent working on the spot. Page positions are the
 * rules' tiles plus `shift`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { createRng } from "@iso-engine/core/rng.ts";
import { hexColor, modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import { OUTING_MATERIALS, OUTING_PALETTE, type OutingModel, outingModel } from "@iso-engine/generator/voxelBuilding/kits/outings.ts";
import type { Outing } from "@iso-engine/game/outings.ts";
import { meshOfFaces } from "@iso-game/3d/placeable.ts";
import { geometryOf } from "@iso-game/3d/moverLooks.ts";

/** Seconds the deer runs to its next place, and the star falls. */
const RUN = 2.5, FALL = 2.2;

interface Spot { x: number; y: number }

export class OutingScene {
  readonly group = new THREE.Group();
  /** Seconds already worked on the spot of the step. */
  held = 0;
  private key = "";
  private n = -1;
  private since = 0;
  private covered: Spot[] = [];
  private follower: Spot | null = null;
  private moving: ((t: number, me: Spot) => void)[] = [];
  private shapes = new Map<OutingModel, THREE.BufferGeometry>();

  constructor(private material: THREE.Material, private ground: (x: number, z: number) => number, private shift: number) {}

  private model(name: OutingModel): THREE.Mesh {
    let g = this.shapes.get(name);
    if (!g) {
      const faces = modelFaces(outingModel(name, createRng(name.length * 131 + 7))).map((f, i) => {
        const k = 0.93 + (i * 37 % 11) / 80, c = hexColor(OUTING_PALETTE[f.role]);
        return { pts: f.pts, color: [c[0] * k, c[1] * k, c[2] * k] as [number, number, number], material: OUTING_MATERIALS[f.role], solid: f.solid };
      });
      this.shapes.set(name, g = geometryOf(meshOfFaces(faces, 5)));
    }
    const m = new THREE.Mesh(g, this.material);
    m.castShadow = true;
    m.frustumCulled = false;
    return m;
  }

  /** Puts a model at a tile (its middle), turned by `yaw`. */
  private put(name: OutingModel, at: Spot, yaw = 0, up = 0): THREE.Mesh {
    const m = this.model(name);
    this.place(m, at, up);
    m.rotation.y = yaw;
    this.group.add(m);
    return m;
  }

  private place(o: THREE.Object3D, at: Spot, up = 0): void {
    const x = at.x + 0.5 + this.shift, z = at.y + 0.5 + this.shift;
    o.position.set(x, this.ground(x, z) + up, z);
  }

  /** Once per frame. `me`: the player's tile position. True when the work of the step is done. */
  update(o: Outing | null, me: Spot, dt: number, now: number): boolean {
    if (!o) {
      if (this.key) this.clear();
      return false;
    }
    if (o.n !== this.n) this.n = o.n, this.covered = [], this.follower = null;
    const key = `${o.n}:${o.done}`;
    if (key !== this.key) {
      if (o.kind === "storm" && o.done) this.covered.push(o.from);
      this.clear();
      this.key = key;
      this.build(o);
    }
    this.since += dt;
    for (const f of this.moving) f(now, me);
    const near = Math.hypot(me.x - o.at.x - 0.5, me.y - o.at.y - 0.5) < o.reach - 0.5;
    // the deer and the falling star cannot be touched before they are there
    const busy = (o.verb === "catch" && this.since < RUN) || (o.kind === "star" && o.done === 0 && this.since < FALL);
    this.held = near && !busy ? this.held + dt : 0;
    return near && !busy && this.held >= o.hold;
  }

  private clear(): void {
    this.group.clear();
    this.moving = [];
    this.key = "";
    this.held = this.since = 0;
  }

  private build(o: Outing): void {
    const toward = -Math.atan2(o.at.y - o.from.y, o.at.x - o.from.x);
    if (o.kind === "wreck") {
      const where = o.done ? o.from : o.at;
      this.put("wreck", where, 0.6);
      this.smoke(where, 9, 0.5);
      if (o.done) this.carry("crate");
    } else if (o.kind === "seam") {
      this.put("seam", o.at, o.done * 2);
      this.sparks(o.at, 7);
    } else if (o.kind === "hunt") this.hunt(o, toward);
    else if (o.kind === "lost") this.lost(o);
    else if (o.kind === "storm") {
      this.put("stock", o.at, 0.4);
      this.sparks(o.at, 3);
      for (const c of this.covered) this.put("covered", c, 0.4);
    } else if (o.done === 0) this.fallingStar(o.at);
    else {
      this.put("crater", o.from);
      this.smoke(o.from, 5, 0.2);
      this.carry("star", o.from);
    }
  }

  /** What was picked up goes over the player's head, back to the village. */
  private carry(name: OutingModel, crater?: Spot): void {
    const m = this.put(name, crater ?? { x: 0, y: 0 });
    m.scale.setScalar(0.8);
    this.moving.push((now, me) => this.place(m, { x: me.x - 0.5, y: me.y - 0.5 }, 1.25 + Math.sin(now * 3) * 0.04));
  }

  private smoke(at: Spot, n: number, up: number): void {
    for (let i = 0; i < n; i++) {
      const puff = this.put("puff", at);
      this.moving.push((now) => {
        const k = (now * 0.22 + i / n) % 1;
        this.place(puff, { x: at.x - 0.35 + k * k * 0.9 + Math.sin(i * 7) * 0.12, y: at.y + Math.cos(i * 5) * 0.12 }, up + k * 3);
        puff.scale.setScalar((0.5 + k * 1.9) * Math.min(1, (1 - k) * 3));
      });
    }
  }

  private sparks(at: Spot, n: number): void {
    for (let i = 0; i < n; i++) {
      const s = this.put("spark", at);
      this.moving.push((now) => {
        const k = (now * 0.9 + i * 0.37) % 1;
        this.place(s, { x: at.x + Math.sin(i * 2.4) * 0.4, y: at.y + Math.cos(i * 3.1) * 0.35 }, 0.35 + (i % 3) * 0.17 + k * 0.15);
        s.scale.setScalar(Math.max(0, Math.sin(k * Math.PI * 2)) * 1.7);
      });
    }
  }

  /** Tracks on the ground to the spot; at the last step the deer runs there and waits. */
  private hunt(o: Outing, toward: number): void {
    const steps = Math.max(2, Math.round(Math.hypot(o.at.x - o.from.x, o.at.y - o.from.y) / 0.8));
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      this.put("tracks", { x: o.from.x + (o.at.x - o.from.x) * k, y: o.from.y + (o.at.y - o.from.y) * k }, toward);
    }
    if (o.verb !== "catch") return void this.sparks(o.at, 2);
    const deer = new THREE.Group(), body = this.model("deer");
    deer.add(body);
    const legs = [[0.2, 0.09], [0.2, -0.09], [-0.26, 0.09], [-0.26, -0.09]].map(([x, z], i) => {
      const leg = this.model("leg");
      leg.position.set(x, 0.52, z);
      deer.add(leg);
      return { leg, phase: i === 0 || i === 3 ? 0 : Math.PI };
    });
    deer.scale.setScalar(1.15);
    deer.rotation.y = toward;
    this.group.add(deer);
    this.moving.push((now) => {
      const k = Math.min(1, this.since / RUN), running = k < 1;
      this.place(deer, { x: o.from.x + (o.at.x - o.from.x) * k, y: o.from.y + (o.at.y - o.from.y) * k }, running ? Math.abs(Math.sin(now * 9)) * 0.14 : 0);
      for (const { leg, phase } of legs) leg.rotation.z = running ? Math.sin(now * 14 + phase) * 0.7 : 0;
      deer.rotation.z = running ? Math.sin(now * 9) * 0.05 : 0;
    });
  }

  /** The lost one waves where he is, then walks behind the player. */
  private lost(o: Outing): void {
    const start = o.done ? o.from : o.at, who = this.put("person", start);
    this.follower = { ...start };
    this.moving.push((now, me) => {
      const f = this.follower!, dx = me.x - 0.5 - f.x, dy = me.y - 0.5 - f.y, far = Math.hypot(dx, dy);
      const walk = o.done > 0 && far > 1.1;
      if (walk) {
        const step = Math.min(far - 1.1, 0.12);
        f.x += dx / far * step, f.y += dy / far * step;
      }
      who.rotation.y = o.done || far < 8 ? -Math.atan2(dy, dx) : now * 0.8;
      this.place(who, f, walk ? Math.abs(Math.sin(now * 9)) * 0.06 : 0);
    });
    if (!o.done) this.sparks(o.at, 2);
  }

  private fallingStar(at: Spot): void {
    const star = this.put("star", at), crater = this.put("crater", at);
    const trail = Array.from({ length: 7 }, () => this.put("puff", at));
    this.moving.push((now) => {
      const left = Math.max(0, 1 - this.since / FALL), where = (k: number) => ({ x: at.x - k * 7, y: at.y - k * 4 });
      this.place(star, where(left), left * 11);
      star.rotation.y = now * 4 * left;
      crater.visible = left === 0;
      trail.forEach((p, i) => {
        const k = left > 0 ? left + (i + 1) * 0.035 : ((now * 0.3 + i / 7) % 1);
        this.place(p, left > 0 ? where(k) : at, left > 0 ? k * 11 : 0.3 + k * 2);
        p.scale.setScalar(left > 0 ? 1.6 - i * 0.15 : 1 - k);
      });
    });
  }
}
