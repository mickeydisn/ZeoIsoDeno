/** What lives in an arena: people who stroll in its streets, the flag that says where to build, the fireworks once it is done, its lights by night. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import type { Packed } from "../pack.ts";
import { Player } from "../player.ts";
import { type Grid, levelAt } from "../walk.ts";
import { key } from "@iso-engine/game/roads/tileKeys.ts";

/** Tiles a second one strolls; one more of them for so many tiles of street, and how many at most. */
const STROLL = 1.5, EACH = 14, MOST = 6;
const CLOTHES = ["#c0563b", "#3f7cc0", "#e0a63a", "#5a9a56", "#8a62b0", "#d9d2c0"];
/** Of a firework: its sparks, how long it lasts, how far they fly. */
const SPARKS = 70, LASTS = 1.7, FLIES = 3.4, SHOTS = 9, COLORS = [0xffd24a, 0xff6a5d, 0x7dff9a, 0x8fd0ff, 0xff8ac6, 0xffffff];
/** A spark: round and soft. */
function spark(): THREE.CanvasTexture {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, glow = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  c.width = c.height = 32, glow.addColorStop(0, "#fff"), glow.addColorStop(0.35, "rgba(255,255,255,.9)"), glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow, g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
/** Points of the map of the lights for one tile, and how far a house shines, tiles. */
const FINE = 2, SHINES = 2.6;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

interface Walker { who: Player; x: number; y: number; to: [number, number]; from: [number, number] }

export class Life {
  readonly group = new THREE.Group();
  private walkers: Walker[] = [];
  private ways = new Map<string, [number, number]>();
  private grid: Packed["grid"] | null = null;
  private flag = new THREE.Group();
  private bursts: { points: THREE.Points; at: THREE.Vector3; when: number; ways: Float32Array }[] = [];
  private feast = -1;
  private time = 0;

  constructor() {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), new THREE.MeshPhongMaterial({ color: 0xf4f0e6 }));
    pole.rotation.x = Math.PI / 2, pole.position.z = 1.2;
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 3), new THREE.MeshPhongMaterial({ color: 0xffc94a, emissive: 0x7a5200, side: THREE.DoubleSide }));
    cloth.rotation.z = -Math.PI * 0.75, cloth.scale.z = 0.12, cloth.position.set(0.36, -0.36, 2.05), cloth.rotation.order = "ZXY";
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 28), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.position.z = 0.06;
    this.flag.add(pole, cloth, ring), this.flag.visible = false, this.group.add(this.flag);
  }

  /** The arena has grown: its streets are others. */
  set({ grid, arena }: Packed): void {
    this.grid = grid, this.ways = new Map(arena!.ways.map((i) => tileOf(grid, i)).map(([x, y]) => [key(x, y), [x, y]]));
    const all = [...this.ways.values()];
    for (const w of this.walkers) if (!this.ways.has(key(...w.to))) Object.assign(w, { to: all[0], from: all[0], x: all[0][0], y: all[0][1] });
    while (all.length && this.walkers.length < Math.min(MOST, Math.floor(all.length / EACH))) {
      const n = this.walkers.length, [x, y] = all[Math.floor((n * 0.37 + 0.1) * all.length) % all.length], c = CLOTHES[n % CLOTHES.length];
      const who = new Player({ orange: c, belly: c, sleeve: c, pad: c, padD: c, greyL: c, trim: c });
      this.walkers.push({ who, x, y, to: [x, y], from: [x, y] }), this.group.add(who.body);
    }
  }
  /** The flag stands there; null: nowhere. */
  plant(at: { x: number; y: number } | null): void {
    this.flag.visible = !!at;
    if (at) this.flag.position.set(at.x + 0.5, at.y + 0.5, this.high(at.x, at.y));
  }
  private high = (x: number, y: number) => Math.max(0, this.grid ? levelAt(this.grid, x + 0.5, y + 0.5) : 0) * LEVEL_Z;

  /** The feast begins behind the town, so that nothing of it is hidden. `fine`: px drawn for one of the page. */
  celebrate(x: number, y: number, wide: number, fine: number): void {
    this.feast = this.time;
    const map = spark();
    for (let i = 0; i < SHOTS; i++) {
      const ways = new Float32Array(SPARKS * 3), g = new THREE.BufferGeometry(), across = ((i * 0.618) % 1 - 0.5) * wide * 0.8, back = wide * 0.3;
      for (let k = 0; k < SPARKS; k++) {
        const z = 1 - 2 * (k + 0.5) / SPARKS, t = k * 2.399963, s = Math.sqrt(1 - z * z);
        ways.set([Math.cos(t) * s * FLIES, Math.sin(t) * s * FLIES, z * FLIES], k * 3);
      }
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
      const points = new THREE.Points(g, new THREE.PointsMaterial({ color: COLORS[i % COLORS.length], map, size: 4.5 * fine, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      points.visible = points.frustumCulled = false;
      this.bursts.push({ points, at: new THREE.Vector3(x + back + across * Math.SQRT1_2, y + back - across * Math.SQRT1_2, 7 + i % 3 * 1.4), when: 0.3 + i * 0.33, ways }), this.group.add(points);
    }
  }

  update(dt: number): void {
    this.time += dt;
    for (const w of this.walkers) {
      const dx = w.to[0] - w.x, dy = w.to[1] - w.y, d = Math.hypot(dx, dy), step = STROLL * dt;
      if (d <= step) {
        const [x, y] = w.to, open = AROUND.map(([a, b]): [number, number] => [x + a, y + b]).filter((p) => this.ways.has(key(...p))), on = open.filter((p) => key(...p) !== key(...w.from));
        // straight on more often than not
        const ahead = on.find((p) => p[0] - x === x - w.from[0] && p[1] - y === y - w.from[1]), next = ahead && Math.random() < 0.7 ? ahead : on[Math.floor(Math.random() * on.length)] ?? open[0];
        w.x = x, w.y = y, w.from = [x, y], w.to = next ?? [x, y];
      } else w.x += dx / d * step, w.y += dy / d * step;
      const goes = d > 0.01;
      w.who.update(dt, goes ? dx / d * 0.35 : 0, goes ? dy / d * 0.35 : 0);
      const z = this.high(w.x, w.y), had = w.who.body.position.z;
      w.who.body.position.set(w.x + 0.5, w.y + 0.5, Math.abs(z - had) > 3 ? z : had + (z - had) * (1 - Math.exp(-14 * dt)));
    }
    if (this.flag.visible) this.flag.children[2].scale.setScalar(1 + 0.12 * Math.sin(this.time * 5));
    if (this.feast < 0) return;
    for (const { points, at, when, ways } of this.bursts) {
      const t = this.time - this.feast - when, k = t / LASTS, pos = points.geometry.attributes.position as THREE.BufferAttribute;
      points.visible = k > 0 && k < 1;
      if (!points.visible) continue;
      const out = 1 - (1 - k) ** 3;
      for (let i = 0; i < SPARKS; i++) pos.setXYZ(i, at.x + ways[i * 3] * out, at.y + ways[i * 3 + 1] * out, at.z + ways[i * 3 + 2] * out - k * k * 2.2);
      pos.needsUpdate = true, (points.material as THREE.PointsMaterial).opacity = 1 - k * k;
    }
  }
  dispose(): void {
    for (const { points } of this.bursts) points.geometry.dispose(), (points.material as THREE.Material).dispose();
  }
}

const tileOf = ({ x, y, w }: Grid, i: number): [number, number] => [x + i % w, y + Math.floor(i / w)];
/** Where an arena shines by night, over its grid: one byte a point. */
export function shining({ grid, arena }: Packed): { data: Uint8Array<ArrayBuffer>; fine: number } {
  const { x: x0, y: y0, w, h } = grid, data = new Uint8Array(w * h * FINE * FINE), r = Math.ceil(SHINES * FINE);
  for (const [x, y] of arena!.houses.flatMap((o) => o.cells.map((i) => tileOf(grid, i)))) {
    // (one tile in three has a lamp)
    if ((x * 7 + y * 13) % 3) continue;
    const cx = (x - x0 + 0.5) * FINE, cy = (y - y0 + 0.5) * FINE;
    for (let j = Math.max(0, Math.floor(cy) - r); j < Math.min(h * FINE, cy + r); j++) for (let i = Math.max(0, Math.floor(cx) - r); i < Math.min(w * FINE, cx + r); i++) {
      const k = 1 - Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / r;
      if (k > 0) data[j * w * FINE + i] = Math.max(data[j * w * FINE + i], Math.round(255 * Math.min(1, k * 1.7)));
    }
  }
  return { data, fine: FINE };
}
