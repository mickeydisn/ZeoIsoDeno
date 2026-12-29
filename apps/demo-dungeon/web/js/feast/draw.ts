/**
 * « La grande fête » on the screen: the line behind the player, the fire of the square and its lanterns, doors that wait,
 * roofs that snore, who hides and the grump; and the light, that spreads from house to house.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Cubes } from "../beasts/effects.ts";
import { open } from "../walk.ts";
import { Crowd, NIGHTSHIRT } from "./crowd.ts";
import { type Flash, HEARD, PAD, type Parade, SQUARE } from "./parade.ts";

/** The colours that say something: a door to wake, the square, who hides, who sends to bed. The menus say the same. */
export const HUES = { door: "#ffd23c", square: "#ff9a3c", shy: "#8fe3ff", gift: "#ff8ac6", grump: "#ff5a4d" };
const PARTY = ["#ffe14d", "#7dff9a", "#6fc0ff", "#ff8ac6", "#ff9a3c"];
/** Signs in cubes, row after row from the top. */
const SIGNS = { z: ["####", "..#.", ".#..", "####"], what: [".##.", "#..#", "..#.", "....", "..#."], wow: ["#", "#", "#", ".", "#"], note: [".###", ".#.#", ".#.#", "##.#", "##.."] };
/** Along the screen, on the ground. */
const SIDE = Math.SQRT1_2;
const chance = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export class Carnival {
  readonly group = new THREE.Group();
  readonly light: THREE.DataTexture;
  private crowd = new Crowd();
  private solid = new Cubes(new THREE.MeshLambertMaterial());
  private bright = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }));
  /** Seen through the walls. */
  private beacons = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthTest: false, depthWrite: false }));
  private named = new Map<string, THREE.Color>();
  private lit = 0;
  private was = 0;
  private path: { x: number; y: number }[] = [];
  private to = HUES.door;
  private posts: { x: number; y: number; z: number }[] = [];

  constructor(readonly parade: Parade, private born: number) {
    const { grid: g, square: s, ground } = parade;
    this.light = new THREE.DataTexture(new Uint8Array(g.w * g.h), g.w, g.h, THREE.LuminanceFormat);
    this.light.magFilter = this.light.minFilter = THREE.LinearFilter, this.light.unpackAlignment = 1, this.light.needsUpdate = true;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.39, x = s.x + Math.cos(a) * (SQUARE + 0.5), y = s.y + Math.sin(a) * (SQUARE + 0.5);
      if (open(g, x, y)) this.posts.push({ x, y, z: ground(x, y) });
    }
    this.bright.mesh.renderOrder = 3, this.beacons.mesh.renderOrder = 8;
    this.group.add(this.crowd.group, this.solid.mesh, this.bright.mesh, this.beacons.mesh);
  }
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }

  draw(clock: number): void {
    const { parade: p, crowd, solid, bright, beacons } = this, { time, hero } = p, dt = time - this.was;
    this.was = time;
    for (const c of [crowd, solid, bright, beacons]) c.start();
    if (clock >= this.born) {
      if ((this.lit -= Math.abs(dt)) <= 0) {
        this.lit = 0.1, this.glow();
        const next = p.next();
        this.path = next ? p.way(next.field) : [], this.to = next?.to ? HUES.door : HUES.square;
      }
      this.fire(), this.lanterns();
      for (const d of p.homes) this.home(d);
      if (hero && !p.over) this.ways(), this.nooks();
      this.people();
      for (const g of p.grumps) this.grump(g);
      for (const f of p.flashes) this.flash(f);
      if (hero) this.drum();
      if (p.won) this.fireworks();
    }
    for (const c of [crowd, solid, bright, beacons]) c.end();
  }

  /** The light by night: the square, the more the more guests; the houses that are up; the lanterns of the line. */
  private glow(): void {
    const { parade: { grid: g, homes, hero, line, square, guests, all, folk } } = this, l = this.light.image.data as unknown as Uint8Array;
    const add = (x: number, y: number, k: number, r: number) => {
      const cx = Math.floor(x) - g.x, cy = Math.floor(y) - g.y, n = Math.ceil(r);
      for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
        const u = cx + dx, v = cy + dy, far = Math.hypot(dx, dy) / (r + 0.6);
        if (u >= 0 && v >= 0 && u < g.w && v < g.h && far < 1) l[v * g.w + u] = Math.min(255, l[v * g.w + u] + 255 * k * (1 - far) ** 1.3);
      }
    };
    l.fill(0);
    add(square.x, square.y, 1, 5 + 6 * guests / all);
    for (const d of homes) if (d.awake) { d.cells.forEach((c) => l[c] = 255); add(d.x, d.y, 1, 3.4), add(d.roof.x, d.roof.y, 0.6, 3); }
    if (hero) add(hero.x, hero.y, 1, 4.6);
    line.forEach((f, i) => i % 3 === 1 && add(f.x, f.y, 0.55, 2.6));
    for (const f of folk) if (f.state === "lost" || f.state === "home") add(f.x, f.y, 0.4, 1.6);
    this.light.needsUpdate = true;
  }

  private ring(c: Cubes, x: number, y: number, z: number, r: number, n: number, size: number, color: THREE.Color, spin = 0): void {
    for (let i = 0; i < n; i++) { const a = spin + i / n * 2 * Math.PI; c.add(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.08, size, 0.05, color, a); }
  }
  private sign(c: Cubes, rows: string[], x: number, y: number, z: number, size: number, color: THREE.Color): void {
    const w = rows[0].length;
    rows.forEach((row, v) => [...row].forEach((on, u) => { if (on === "#") { const k = (u - (w - 1) / 2) * size; c.add(x + k * SIDE, y - k * SIDE, z + (rows.length - 1 - v) * size, size, size, color, Math.PI / 4); } }));
  }

  private fire(): void {
    const { solid, bright, parade: { square: s, time, guests, all } } = this, wood = this.color("#6b4426"), big = 0.75 + 0.6 * guests / all;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; solid.add(s.x + Math.cos(a) * 0.3, s.y + Math.sin(a) * 0.3, s.z + 0.2, 0.17, 0.44, wood, a); }
    this.ring(solid, s.x, s.y, s.z, 0.62, 12, 0.2, this.color("#8d8f98"));
    for (let i = 0; i < 26; i++) {
      const u = (time * (0.8 + 0.5 * chance(i, 3)) + chance(i, 1)) % 1, a = chance(i, 2) * 6.283 + time, r = 0.3 * (1 - u) * big;
      bright.add(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, s.z + 0.3 + u * 1.7 * big, 0.34 * (1 - u) * big, 0.34 * (1 - u) * big, this.color(u < 0.3 ? "#ffe14d" : u < 0.65 ? "#ff9a2e" : "#ff5a2e"), i + time);
    }
    this.ring(this.beacons, s.x, s.y, s.z, SQUARE, 44, this.parade.line.length ? 0.15 + 0.04 * Math.sin(time * 6) : 0.09, this.color(HUES.square), time * 0.2);
  }
  /** Posts about the square, and lamps on strings between them; they light up with the guests. */
  private lanterns(): void {
    const { solid, bright, posts, parade: { guests, goal, time } } = this, wood = this.color("#7a5636"), on = Math.min(1, guests / goal) * posts.length * 7, tall = 2.3;
    posts.forEach((p, i) => {
      solid.add(p.x, p.y, p.z + tall / 2, 0.12, tall, wood);
      const q = posts[(i + 1) % posts.length];
      if (posts.length < 3 || Math.hypot(q.x - p.x, q.y - p.y) > 4.5) return;
      for (let k = 0; k < 7; k++) {
        const u = (k + 0.5) / 7, z = p.z + (q.z - p.z) * u + tall - 1.8 * u * (1 - u) + 0.03 * Math.sin(time * 2 + k), lit = i * 7 + k < on, c = this.color(lit ? PARTY[(k + i) % 5] : "#4a4658"), size = lit ? 0.19 + 0.03 * Math.sin(time * 5 + k) : 0.13;
        (lit ? bright : solid).add(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, z, size, size, c, k);
      }
    });
  }

  /** It sleeps: a ring at the door, and it snores; just up: notes. */
  private home(d: Parade["homes"][number]): void {
    const { parade: { time, hero, over } } = this, n = d.cells[0];
    if (d.folk && !over) {
      const k = 0.92 + 0.05 * Math.sin(time * 4 + n), c = this.color(HUES.door);
      if (hero) this.ring(this.beacons, d.x, d.y, d.z, (PAD - 0.5) * k * 0.62, 18, 0.12, c, time * 0.6);
      for (let i = 0; i < 2; i++) { const u = (time * 0.35 + i / 2 + chance(n, 5)) % 1; this.sign(this.bright, SIGNS.z, d.roof.x + u * 0.8, d.roof.y - u * 0.3, d.roof.z + 0.2 + u * 1.5, 0.1 * Math.sin(u * Math.PI), this.color("#cfdcff")); }
    } else if (d.awake && d.since < 5) for (let i = 0; i < 3; i++) {
      const u = (d.since * 0.5 + i / 3) % 1;
      this.sign(this.bright, SIGNS.note, d.roof.x + (i - 1) * 0.9, d.roof.y - (i - 1) * 0.5, d.roof.z + 0.1 + u * 1.8, 0.11 * Math.sin(u * Math.PI) * Math.min(1, (5 - d.since) / 2), this.color(PARTY[i]));
    }
  }

  /** Arrows on the ground to what comes next. */
  private ways(): void {
    const { path, bright, parade: { time, ground } } = this, c = this.color(this.to), run = time * 6 % 4;
    for (let i = run + 2; i < path.length - 1; i += 4) {
      const k = Math.floor(i), p = path[k], q = path[k + 1], u = i - k, a = Math.atan2(q.y - p.y, q.x - p.x), x = p.x + (q.x - p.x) * u, y = p.y + (q.y - p.y) * u, z = ground(x, y) + 0.09, cs = Math.cos(a), sn = Math.sin(a), size = 0.27 * Math.min(1, (i - 1.6) / 2, (path.length - i) / 2);
      for (const [f, v] of [[0.28, 0], [0.09, 0.2], [0.09, -0.2], [-0.1, 0.4], [-0.1, -0.4]]) bright.add(x + cs * f - sn * v, y + sn * f + cs * v, z, size, 0.05, c, a);
    }
  }

  /** Who hides: a bush that shakes and giggles as one comes near. The gifts: a parcel, seen from as far. */
  private nooks(): void {
    const { parade: { nooks, gifts, hero, time }, solid, bright, beacons } = this, leaf = [this.color("#3f7d3c"), this.color("#5a9a4a"), this.color("#2f6331")];
    for (const d of nooks) {
      if (!d.folk) continue;
      const far = Math.hypot(d.x - hero!.x, d.y - hero!.y), near = Math.max(0, 1 - far / HEARD), shy = near > 0 && time * 1.3 % 2 < 1.1, shake = near * 0.07 * Math.sin(time * 40) * (shy ? 1 : 0);
      for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i ? 0.3 : 0; solid.add(d.x + Math.cos(a) * r + shake, d.y + Math.sin(a) * r - shake, d.z + 0.2 + 0.42 * chance(i, 7), 0.36, 0.36, leaf[i % 3], i); }
      if (!shy) continue;
      // two eyes that look out
      for (const v of [-0.12, 0.12]) bright.add(d.x - 0.32 + v * SIDE, d.y - 0.32 - v * SIDE, d.z + 0.5, 0.11, 0.13, this.color("#ffffff"), Math.PI / 4), bright.add(d.x - 0.38 + v * SIDE, d.y - 0.38 - v * SIDE, d.z + 0.5, 0.05, 0.07, this.color("#1d1d1f"), Math.PI / 4);
      this.sign(beacons, SIGNS.what, d.x, d.y, d.z + 1.2 + 0.1 * Math.sin(time * 9), 0.06 + 0.07 * near, this.color(HUES.shy));
    }
    for (const g of gifts) {
      if (g.got) continue;
      const near = Math.max(0, 1 - Math.hypot(g.x - hero!.x, g.y - hero!.y) / HEARD), hop = 0.12 * Math.abs(Math.sin(time * 4)) * near, pink = this.color(HUES.gift), white = this.color("#fff4d6");
      solid.add(g.x, g.y, g.z + 0.24 + hop, 0.44, 0.44, pink, time * near), solid.add(g.x, g.y, g.z + 0.25 + hop, 0.46, 0.12, white, time * near), solid.add(g.x, g.y, g.z + 0.52 + hop, 0.2, 0.14, white, time * near + 0.8);
      if (near > 0) this.ring(beacons, g.x, g.y, g.z, 0.6 + 0.08 * Math.sin(time * 6), 14, 0.1 * near, pink, time);
    }
  }

  private people(): void {
    const { parade: p, crowd, solid, bright } = this, { time } = p;
    p.folk.forEach((f) => {
      const size = f.small ? 0.7 : 0.96, dress = f.id % NIGHTSHIRT, late = f.state === "line" && f.since < 0, turn = time * 2.6 + f.id * 0.31;
      if (late) return;
      const up = f.since < 0.35 && f.state === "line" ? 0.5 * Math.sin(f.since / 0.35 * Math.PI) : 0;
      if (f.state === "dances") crowd.add(dress, f.id % 2 ? "Dance" : "Cheer", time * 1.1 + f.id * 0.13, f.x, f.y, f.z + 0.12 * Math.abs(Math.sin(time * 5.5 + f.id)), f.look, size);
      else if (f.goes > 0.5) crowd.add(dress, "Run", turn, f.x, f.y, f.z + up, f.look, size);
      else crowd.add(dress, f.state === "lost" ? "Yawn" : "Cheer", time + f.id * 0.2, f.x, f.y, f.z + up, f.look, size);
      if (f.state === "lost") this.sign(this.beacons, SIGNS.what, f.x, f.y, f.z + 1.3, 0.08, this.color(HUES.door));
      else if (f.state === "home") this.sign(bright, SIGNS.z, f.x, f.y, f.z + 1.25, 0.06, this.color("#cfdcff"));
    });
    // a lantern on a stick for one in three
    p.line.forEach((f, i) => {
      if (i % 3 !== 1 || f.since < 0) return;
      const x = f.x + Math.cos(f.look) * 0.25, y = f.y + Math.sin(f.look) * 0.25, z = f.z + 1.25 + 0.05 * Math.sin(time * 9 + i);
      solid.add(x, y, z - 0.35, 0.05, 0.7, this.color("#6b4426")), bright.add(x, y, z + 0.08, 0.24, 0.28, this.color(PARTY[(i / 3 | 0) % 5]), time);
    });
    if (p.held.chain > 0) p.line.forEach((f, i) => bright.add(f.x, f.y, f.z + 0.08, 0.32, 0.05, this.color(PARTY[i % 5]), time * 3));
  }

  private grump({ x, y, z, look, goes, sulks, sees }: Parade["grumps"][number]): void {
    const { crowd, solid, parade: { time } } = this, red = this.color("#b8353a");
    crowd.add(NIGHTSHIRT, goes > 0.3 ? "Run" : "Idle", time * (sees ? 2.2 : 1.2), x, y, z, look, 1.12);
    // its nightcap, that hangs back
    solid.add(x, y, z + 1.14, 0.36, 0.13, this.color("#f1ecdc"), look), solid.add(x - Math.cos(look) * 0.05, y - Math.sin(look) * 0.05, z + 1.28, 0.27, 0.18, red, look), solid.add(x - Math.cos(look) * 0.2, y - Math.sin(look) * 0.2, z + 1.36, 0.17, 0.16, red, look), solid.add(x - Math.cos(look) * 0.33, y - Math.sin(look) * 0.33, z + 1.26, 0.13, 0.13, this.color("#ffffff"), look);
    this.ring(this.beacons, x, y, z, 0.62 + (sees ? 0.1 * Math.sin(time * 14) : 0), 16, sulks > 0 ? 0.06 : 0.12, this.color(sulks > 0 ? "#8d8a99" : HUES.grump), time);
    if (sees && sulks <= 0) this.sign(this.beacons, SIGNS.wow, x, y, z + 1.6, 0.13, this.color(HUES.grump));
  }

  /** The drum before the player. */
  private drum(): void {
    const { solid, parade: { hero, ground, time } } = this, { x, y, look, goes } = hero!, z = ground(x, y) + 0.5 + (goes > 1 ? 0.04 * Math.abs(Math.sin(time * 8.7)) : 0), dx = x + Math.cos(look) * 0.32, dy = y + Math.sin(look) * 0.32;
    solid.add(dx, dy, z, 0.36, 0.28, this.color("#c23b3b"), look), solid.add(dx, dy, z + 0.15, 0.4, 0.06, this.color("#ffc94a"), look), solid.add(dx, dy, z - 0.13, 0.4, 0.06, this.color("#ffc94a"), look), solid.add(dx, dy, z + 0.19, 0.33, 0.03, this.color("#fff4d6"), look);
  }

  private burst(x: number, y: number, z: number, u: number, seed: number, r: number): void {
    const out = 1 - (1 - u) ** 3, c = this.color(PARTY[seed % 5]);
    for (let i = 0; i < 46; i++) {
      const h = 1 - 2 * (i + 0.5) / 46, a = i * 2.399963, s = Math.sqrt(1 - h * h) * r * out, size = 0.2 * (1 - u * u);
      this.beacons.add(x + Math.cos(a) * s, y + Math.sin(a) * s, z + h * r * out - u * u * 1.4, size, size, i % 4 ? c : this.color("#ffffff"), i);
    }
  }
  private flash({ kind, x, y, z, n, age, long }: Flash): void {
    const u = age / long, out = 1 - (1 - u) ** 3, c = this.color(kind === "snap" ? HUES.grump : kind === "found" ? HUES.shy : kind === "gift" ? HUES.gift : HUES.door);
    this.ring(this.beacons, x, y, z, 0.3 + (kind === "arrive" ? 4.5 : 2.2) * out, 30, 0.26 * (1 - u), c);
    if (kind === "arrive") {
      // the more came at once, the more go up
      for (let i = 0; i < Math.min(6, 1 + Math.floor(n / 4)); i++) { const v = (age - i * 0.18) / 1.1; if (v > 0 && v < 1) this.burst(x + (chance(i, n) - 0.5) * 6, y + (chance(i, n + 1) - 0.5) * 6, z + 5 + 2 * chance(i, 9), v, i + n, 2.2); }
      return;
    }
    for (let i = 0; i < 22; i++) { const a = chance(i, 1) * 6.283, d = 1.8 * out * chance(i, 2), size = 0.16 * (1 - u); this.bright.add(x + Math.cos(a) * d, y + Math.sin(a) * d, z + 0.4 + 5 * u * (0.9 - u) * (0.5 + chance(i, 3)), size, size, kind === "snap" ? c : this.color(PARTY[i % 5]), i + age * 6); }
  }
  private fireworks(): void {
    const { parade: { square: s, time } } = this;
    for (let i = 0; i < 5; i++) { const t = time * 0.75 + i / 5, n = Math.floor(t) * 5 + i; this.burst(s.x + 2 + (chance(n, 1) - 0.5) * 12, s.y + 2 + (chance(n, 2) - 0.5) * 12, s.z + 6 + 3 * chance(n, 3), t % 1, n, 2.8); }
  }

  dispose(): void {
    this.light.dispose(), this.crowd.dispose();
    for (const c of [this.solid, this.bright, this.beacons]) c.dispose();
  }
}
