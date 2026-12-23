/**
 * The animals the rules show: a few inside the tiles of a pen, one pulling a cart, one lying dead or gone. Only the
 * drawing: the rules say who, where and since when; they call these, then `draw` once a frame. Places in tiles.
 *
 *   const show = new ShownAnimals(await loadKinds("/game-3d/animals"), ground);
 *   scene.add(show.group);
 *   show.pen("pen-12", "cow", 3, [{ x: 4, y: 7 }, { x: 5, y: 7 }]);
 *   show.cart("cart-3", "horse", x, z, heading);     // each time it moves: its legs follow the way covered
 *   show.down("hunt-1", "deer", x, z, heading, gone); // gone 0..1 sinks it away
 *   show.remove("pen-12");
 *   show.draw(dt, camera, size);
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Beasts, type Kind } from "./beast.ts";
import { Flock, type Ground, METRE, type Obstacles } from "./flock.ts";
import { cycleMetres, PERIOD } from "./motion.ts";

interface Puller {
  kind: string;
  x: number;
  z: number;
  heading: number;
  cycle: number;
  /** Seconds since it last moved. */
  still: number;
}

interface Fallen {
  kind: string;
  x: number;
  z: number;
  heading: number;
  gone: number;
}

/** Keeps the bodies of a pen inside its tiles (a tile (x, y) covers x..x+1, y..y+1). */
export function penned(tiles: { x: number; y: number }[]): Obstacles {
  const has = new Set(tiles.map((t) => `${t.x},${t.y}`));
  const inside = (x: number, z: number) => has.has(`${Math.floor(x)},${Math.floor(z)}`);
  const depth = (x: number, z: number, r: number) =>
    [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].filter(([dx, dz]) => !inside(x + dx, z + dz)).length * r;
  const out = (x: number, z: number, r: number) => {
    // back towards the middle of the nearest tile of the pen
    let best = { x, z };
    for (let turn = 0; turn < 8 && depth(best.x, best.z, r) > 0; turn++) {
      const near = tiles.reduce((a, t) => Math.hypot(t.x + 0.5 - best.x, t.y + 0.5 - best.z) < Math.hypot(a.x + 0.5 - best.x, a.y + 0.5 - best.z) ? t : a);
      best = { x: best.x + (near.x + 0.5 - best.x) * 0.3, z: best.z + (near.y + 0.5 - best.z) * 0.3 };
    }
    return best;
  };
  return { depth, out };
}

export class ShownAnimals {
  readonly group = new THREE.Group();
  private herds = new Map<string, Beasts>();
  private pens = new Map<string, { kind: string; flock: Flock; key: string }>();
  private carts = new Map<string, Puller>();
  private fallen = new Map<string, Fallen>();

  constructor(private kinds: Record<string, Kind>, private ground: Ground, private random: () => number = Math.random) {}

  /** `count` animals of a kind wandering and grazing inside these tiles; calling it again with the same changes nothing. */
  pen(id: string, kind: string, count: number, tiles: { x: number; y: number }[]): void {
    const key = `${kind} ${count} ${tiles.map((t) => `${t.x},${t.y}`).join(" ")}`;
    if (this.pens.get(id)?.key === key || !this.kinds[kind] || !tiles.length) return;
    const { file } = this.kinds[kind];
    // a pen is small: its animals stay close to each other
    const x = tiles.reduce((a, t) => a + t.x + 0.5, 0) / tiles.length, z = tiles.reduce((a, t) => a + t.y + 0.5, 0) / tiles.length;
    const roam = Math.max(0.5, Math.sqrt(tiles.length) * 0.6);
    const herd = { ...file, herd: { ...file.herd, roam, room: Math.min(file.herd.room, roam * 0.6), mind: "flee" as const } };
    const flock = new Flock(x, z, count, herd, this.ground, this.random, penned(tiles));
    // a tight pen: the ones that found no free place stand where there is room left
    while (flock.list.length && flock.list.length < count) flock.list.push({ ...flock.list[flock.list.length % 2 ? 0 : flock.list.length - 1], heading: this.random() * 6.28, cycle: this.random() });
    this.pens.set(id, { kind, flock, key });
  }

  /** One animal pulling a cart, at its place now: its walk follows the way it covers. */
  cart(id: string, kind: string, x: number, z: number, heading: number): void {
    const was = this.carts.get(id);
    const gone = was ? Math.hypot(x - was.x, z - was.z) : 0, gait = this.kinds[kind]?.file.gaits.walk;
    if (!gait) return;
    const cycle = (was?.cycle ?? 0) + (gone < 2 ? gone / (METRE * cycleMetres(gait)) : 0);
    this.carts.set(id, { kind, x, z, heading, cycle, still: gone > 1e-4 ? 0 : was?.still ?? 1 });
  }

  /** One animal lying on its side; `gone` from 0 (just fallen) to 1 (nothing left to see). */
  down(id: string, kind: string, x: number, z: number, heading: number, gone = 0): void {
    this.fallen.set(id, { kind, x, z, heading, gone });
  }

  remove(id: string): void {
    this.pens.delete(id);
    this.carts.delete(id);
    this.fallen.delete(id);
  }

  private herd(kind: string): Beasts | undefined {
    let herd = this.herds.get(kind);
    if (!herd && this.kinds[kind]) {
      this.herds.set(kind, herd = new Beasts(this.kinds[kind]));
      this.group.add(herd.group);
    }
    return herd;
  }

  /** One frame; `size` in tiles a metre (the people's). Nothing is drawn past `far` tiles of the eye. */
  draw(dt: number, camera: THREE.Camera, size = METRE, far = 60): void {
    const at = new THREE.Vector3();
    const height = (x: number, z: number) => this.ground(x, z)?.y;
    const seen = (x: number, y: number, z: number) => camera.position.distanceTo(at.set(x, y, z)) <= far;
    for (const { kind, flock } of this.pens.values()) {
      flock.update(dt, null);
      for (const b of flock.list) {
        const y = height(b.x, b.z);
        if (y !== undefined && seen(b.x, y, b.z)) this.herd(kind)?.put(b.x, y, b.z, b.heading, size, b.clip, b.cycle, b.from, b.fromCycle, b.mix);
      }
    }
    for (const c of this.carts.values()) {
      c.still += dt;
      const y = height(c.x, c.z);
      if (y === undefined || !seen(c.x, y, c.z)) continue;
      const walking = c.still < 0.25;
      this.herd(c.kind)?.put(c.x, y, c.z, c.heading, size, walking ? "walk" : "calm", walking ? c.cycle : performance.now() / 1000 / PERIOD.calm);
    }
    for (const f of this.fallen.values()) {
      const y = height(f.x, f.z);
      if (y === undefined || f.gone >= 1 || !seen(f.x, y, f.z)) continue;
      // on its side, sinking into the grass as it goes
      const tall = this.kinds[f.kind]?.file.height ?? 1;
      this.herd(f.kind)?.put(f.x, y + (0.16 - f.gone * 0.45) * tall * size, f.z, f.heading, size, "calm", 0, "calm", 0, 1, Math.PI / 2);
    }
    for (const herd of this.herds.values()) herd.done();
  }
}
