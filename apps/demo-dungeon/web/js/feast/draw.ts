/**
 * « La grande fête » on the screen: the line behind the player, the fire of the square and its lanterns, doors that wait,
 * roofs that snore, who hides and the grump; and the light, that spreads from house to house.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Cubes, lend, type Lent } from "../beasts/effects.ts";
import { open } from "../walk.ts";
import { Crowd, NIGHTSHIRT } from "./crowd.ts";
import { type Flash, HEARD, PAD, type Parade, SQUARE } from "./parade.ts";
import { chance } from "../shared/chance.ts";
import { GRUMPS } from "./places.ts";
import { CART, HOT, TRACKS } from "./rules.ts";
import { middle } from "../beasts/field.ts";
import { Guide, LOOKS, type Sought } from "../shared/guide.ts";
import { facing } from "../shared/facing.ts";
import { raise, SIGNS as SHARED } from "../shared/signs.ts";
import { GIFTS } from "./parade.ts";


/** The colours that say something: that of the game for who is to be brought and where, gold for what helps, red for who sends to bed. The menus say the same. */
export const HUES = { door: LOOKS.feast, square: LOOKS.feast, shy: LOOKS.feast, gift: "#ffc94a", grump: "#ff5a4d", red: "#ff4d4d", blue: "#4da3ff", carpet: "#7dfff0", band: "#ffc94a", cart: "#ffc94a", lit: "#c79bff", track: "#f4ecd2" };
/** Tiles from which a door shows its ring, in an arena. */
const NEARBY = 9;
/** The two colours of the ball: each with its own mark, a disc and a triangle. */
const BALL = [{ hue: HUES.red, sign: [".##.", "####", "####", ".##."] }, { hue: HUES.blue, sign: ["..#..", ".###.", "#####"] }];
const PARTY = ["#ffe14d", "#7dff9a", "#6fc0ff", "#ff8ac6", "#ff9a3c"];
/** Signs in cubes, row after row from the top. */
const SIGNS = { z: ["####", "..#.", ".#..", "####"], what: [".##.", "#..#", "..#.", "....", "..#."], wow: ["#", "#", "#", ".", "#"], note: [".###", ".#.#", ".#.#", "##.#", "##.."] };

export class Carnival {
  readonly group = new THREE.Group();
  readonly light: THREE.DataTexture;
  private crowd = new Crowd();
  private solid: Cubes;
  private bright: Cubes;
  /** Seen through the walls. */
  private beacons: Cubes;
  private named = new Map<string, THREE.Color>();
  private lit = 0;
  private was = 0;
  private to: Sought | null = null;
  /** Not where another one leads (grand/view.ts). */
  private guide: Guide | null;
  private posts: { x: number; y: number; z: number }[] = [];

  constructor(readonly parade: Parade, private born: number, private lent?: Lent) {
    this.solid = lent ? lend(lent.solid) : new Cubes(new THREE.MeshLambertMaterial());
    this.bright = lent ? lend(lent.bright) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }));
    this.beacons = lent ? lend(lent.beacons) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthTest: false, depthWrite: false }));
    const { grid: g, square: s, ground } = parade;
    this.guide = lent ? null : new Guide(g, ground);
    this.light = new THREE.DataTexture(new Uint8Array(g.w * g.h), g.w, g.h, THREE.LuminanceFormat);
    this.light.magFilter = this.light.minFilter = THREE.LinearFilter, this.light.unpackAlignment = 1, this.light.needsUpdate = true;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.39, x = s.x + Math.cos(a) * (SQUARE + 0.5), y = s.y + Math.sin(a) * (SQUARE + 0.5);
      if (open(g, x, y)) this.posts.push({ x, y, z: ground(x, y) });
    }
    this.bright.mesh.renderOrder = 3, this.beacons.mesh.renderOrder = 8;
    this.group.add(this.crowd.group, this.solid.mesh, this.bright.mesh, this.beacons.mesh);
    if (this.guide) this.group.add(this.guide.group);
  }
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }

  draw(clock: number): void {
    const { parade: p, crowd, solid, bright, beacons } = this, { time, hero } = p, dt = time - this.was;
    this.was = time;
    for (const c of [crowd, solid, bright, beacons, this.guide]) c?.start();
    if (clock >= this.born) {
      if ((this.lit -= Math.abs(dt)) <= 0) {
        this.lit = 0.1, this.glow();
        const next = this.lent ? null : p.next(), at = next?.to ?? p.square;
        this.to = next && { look: "feast", ...(next.to ? {} : { what: "home" as const }), x: at.x, y: at.y, z: at.z };
      }
      this.fire(), this.lanterns();
      for (const d of p.homes) this.home(d);
      if (hero && !p.over) this.to && this.guide?.lead(hero, this.to, time), this.nooks();
      this.people();
      p.grumps.forEach((g, i) => this.grump(g, i % 2 === 1 && !!g.leads));
      for (const f of p.flashes) this.flash(f);
      if (p.rule === "carpet") this.carpets();
      if (p.ruling.band) this.band();
      if (p.ruling.cart) this.cart();
      if (p.ruling.lantern) this.lantern();
      if (hero && !p.over) this.search();
      if (hero) this.drum();
      if (p.won) this.fireworks();
    }
    for (const c of [crowd, solid, bright, beacons, this.guide]) c?.end();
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
    rows.forEach((row, v) => [...row].forEach((on, u) => { if (on === "#") { const k = (u - (w - 1) / 2) * size; c.add(x + k * facing.x, y + k * facing.y, z + (rows.length - 1 - v) * size, size, size, color, Math.atan2(facing.y, facing.x)); } }));
  }

  private fire(): void {
    const { solid, bright, parade: { square: s, time, guests, all } } = this, wood = this.color("#6b4426"), big = 0.75 + 0.6 * guests / all;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; solid.add(s.x + Math.cos(a) * 0.3, s.y + Math.sin(a) * 0.3, s.z + 0.2, 0.17, 0.44, wood, a); }
    this.ring(solid, s.x, s.y, s.z, 0.62, 12, 0.2, this.color("#8d8f98"));
    for (let i = 0; i < 26; i++) {
      const u = (time * (0.8 + 0.5 * chance(i, 3)) + chance(i, 1)) % 1, a = chance(i, 2) * 6.283 + time, r = 0.3 * (1 - u) * big;
      bright.add(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, s.z + 0.3 + u * 1.7 * big, 0.34 * (1 - u) * big, 0.34 * (1 - u) * big, this.color(u < 0.3 ? "#ffe14d" : u < 0.65 ? "#ff9a2e" : "#ff5a2e"), i + time);
    }
    if (!this.lent || this.parade.line.length) this.ring(this.beacons, s.x, s.y, s.z, SQUARE * this.parade.scale, 44, this.parade.line.length ? 0.15 + 0.04 * Math.sin(time * 6) : 0.09, this.color(HUES.square), time * 0.2);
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
    const { parade: { time, hero, over, rule } } = this, n = d.cells[0];
    if (rule === "ball" && d.folk && !over) this.sign(this.beacons, BALL[d.colour].sign, d.roof.x, d.roof.y, d.roof.z + 0.9, 0.17, this.color(BALL[d.colour].hue));
    if (d.lit > 0 && d.folk && !over) {
      const c = this.color(HUES.lit);
      this.ring(this.beacons, d.x, d.y, d.z, 0.9 + 0.35 * Math.abs(Math.sin(time * 6)), 22, 0.16, c, -time * 2);
      for (let i = 0; i < Math.ceil(d.lit * 2); i++) this.beacons.add(d.roof.x, d.roof.y, d.roof.z + 1.6 + i * 0.28, 0.18, 0.18, c, time * 3);
    }
    if (d.folk && !over) {
      const k = 0.92 + 0.05 * Math.sin(time * 4 + n), c = this.color(HUES.door);
      if (hero && (!this.lent || Math.hypot(d.x - hero.x, d.y - hero.y) < NEARBY)) this.ring(this.beacons, d.x, d.y, d.z, (PAD - 0.5) * k * 0.62 * this.parade.scale, 18, 0.12, rule === "ball" ? this.color(BALL[d.colour].hue) : c, time * 0.6);
      for (let i = 0; i < 2; i++) { const u = (time * 0.35 + i / 2 + chance(n, 5)) % 1; this.sign(this.bright, SIGNS.z, d.roof.x + u * 0.8, d.roof.y - u * 0.3, d.roof.z + 0.2 + u * 1.5, 0.1 * Math.sin(u * Math.PI), this.color("#cfdcff")); }
    } else if (d.awake && d.since < 5) for (let i = 0; i < 3; i++) {
      const u = (d.since * 0.5 + i / 3) % 1;
      this.sign(this.bright, SIGNS.note, d.roof.x + (i - 1) * 0.9, d.roof.y - (i - 1) * 0.5, d.roof.z + 0.1 + u * 1.8, 0.11 * Math.sin(u * Math.PI) * Math.min(1, (5 - d.since) / 2), this.color(PARTY[i]));
    }
  }

  /** Who hides: a bush that shakes and giggles as one comes near. The gifts: a parcel, seen from as far. */
  private nooks(): void {
    const { parade: { nooks, gifts, hero, time }, solid, bright, beacons } = this, leaf = [this.color("#3f7d3c"), this.color("#5a9a4a"), this.color("#2f6331")];
    const { search, ruling } = this.parade;
    for (const d of nooks) {
      if (!d.folk) continue;
      // it runs off to its other place
      if (d.dash) { this.crowd.add(d.lives % NIGHTSHIRT, "Run", time * 4, d.x, d.y, d.z, Math.atan2(d.y - hero!.y, d.x - hero!.x), 0.7 * this.parade.scale); continue; }
      // hot and cold: nothing is seen until one is near
      if (search === "hotcold" && Math.hypot(d.x - hero!.x, d.y - hero!.y) > HOT.seen) continue;
      const far = Math.hypot(d.x - hero!.x, d.y - hero!.y), near = Math.max(0, 1 - far / HEARD), shy = near > 0 && time * 1.3 % 2 < 1.1, shake = near * 0.07 * Math.sin(time * 40) * (shy ? 1 : 0);
      for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i ? 0.3 : 0; solid.add(d.x + Math.cos(a) * r + shake, d.y + Math.sin(a) * r - shake, d.z + 0.2 + 0.42 * chance(i, 7), 0.36, 0.36, leaf[i % 3], i); }
      // (where one searches otherwise, no sign gives it away)
      if (!shy || search) continue;
      // two eyes that look out
      // (toward who looks, and along the screen)
      const { x: ax, y: ay } = facing, turn = Math.atan2(ay, ax), eye = (v: number, out: number, w: number, h: number, hex: string) => bright.add(d.x + ay * out + v * ax, d.y - ax * out + v * ay, d.z + 0.5, w, h, this.color(hex), turn);
      for (const v of [-0.12, 0.12]) eye(v, 0.45, 0.11, 0.13, "#ffffff"), eye(v, 0.54, 0.05, 0.07, "#1d1d1f");
      this.sign(beacons, SIGNS.what, d.x, d.y, d.z + 1.2 + 0.1 * Math.sin(time * 9), 0.06 + 0.07 * near, this.color(HUES.shy));
    }
    // a false bush looks the same, but snores when one is near
    for (const d of ruling.traps) {
      if (d.sprung) continue;
      for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i ? 0.3 : 0; solid.add(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, d.z + 0.2 + 0.42 * chance(i, 7), 0.36, 0.36, leaf[i % 3], i); }
      const u = time * 0.4 % 1;
      if (Math.hypot(d.x - hero!.x, d.y - hero!.y) < HEARD) this.sign(bright, SIGNS.z, d.x + u * 0.4, d.y - u * 0.2, d.z + 0.8 + u, 0.09 * Math.sin(u * Math.PI), this.color("#cfdcff"));
    }
    // the drum left behind, that beats on its own
    const { lure, held } = this.parade;
    if (lure && held.decoy > 0) {
      const z = this.parade.ground(lure.x, lure.y), beat = Math.abs(Math.sin(time * 8)), red = this.color(HUES.grump);
      solid.add(lure.x, lure.y, z + 0.25, 0.5, 0.4, red, 0), solid.add(lure.x, lure.y, z + 0.48, 0.52, 0.08, this.color("#fff4d6"), 0);
      this.ring(beacons, lure.x, lure.y, z, 0.6 + 0.5 * beat, 14, 0.1, red, time);
    }
    for (const g of gifts) {
      if (g.got) continue;
      const near = Math.max(0, 1 - Math.hypot(g.x - hero!.x, g.y - hero!.y) / HEARD), hop = 0.12 * Math.abs(Math.sin(time * 4)) * near, pink = this.color(HUES.gift), white = this.color("#fff4d6");
      const known = SHARED[GIFTS[g.id].name];
      if (known) {
        const tint = this.color(known.color);
        raise(known, g.x, g.y, g.z - 0.3 + hop, time, (x, y, z, size, turn) => solid.add(x, y, z, size, size, tint, turn));
      } else solid.add(g.x, g.y, g.z + 0.24 + hop, 0.44, 0.44, pink, time * near), solid.add(g.x, g.y, g.z + 0.25 + hop, 0.46, 0.12, white, time * near), solid.add(g.x, g.y, g.z + 0.52 + hop, 0.2, 0.14, white, time * near + 0.8);
      if (near > 0) this.ring(beacons, g.x, g.y, g.z, 0.6 + 0.08 * Math.sin(time * 6), 14, 0.1 * near, pink, time);
    }
  }

  private people(): void {
    const { parade: p, crowd, solid, bright } = this, { time } = p;
    p.folk.forEach((f) => {
      const k = p.scale, size = (f.small ? 0.7 : 0.96) * k, dress = f.id % NIGHTSHIRT, late = f.state === "line" && f.since < 0, turn = time * 2.6 + f.id * 0.31;
      if (late) return;
      const up = f.since < 0.35 && f.state === "line" ? 0.5 * Math.sin(f.since / 0.35 * Math.PI) : 0;
      if (f.state === "dances") crowd.add(dress, f.id % 2 ? "Dance" : "Cheer", time * 1.1 + f.id * 0.13, f.x, f.y, f.z + 0.12 * Math.abs(Math.sin(time * 5.5 + f.id)), f.look, size);
      else if (f.goes > 0.5) crowd.add(dress, "Run", turn, f.x, f.y, f.z + up, f.look, size);
      else crowd.add(dress, f.state === "lost" ? "Yawn" : "Cheer", time + f.id * 0.2, f.x, f.y, f.z + up, f.look, size);
      // the ball: a flat wide mark for red, a tall thin one for blue
      if (p.rule === "ball") {
        const c = this.color(BALL[f.door.colour].hue), z = f.z + size * 1.45;
        f.door.colour ? bright.add(f.x, f.y, z + 0.08, 0.11, 0.42, c, Math.PI / 4) : bright.add(f.x, f.y, z, 0.3, 0.13, c, Math.PI / 4);
        solid.add(f.x, f.y, f.z + size * 0.62, 0.36 * size, 0.2 * size, c, f.look);
      }
      if (f.state === "lost") this.sign(this.beacons, SIGNS.what, f.x, f.y, f.z + 1.3 * k, 0.08, this.color(HUES.door));
      else if (f.state === "home") this.sign(bright, SIGNS.z, f.x, f.y, f.z + 1.25 * k, 0.06, this.color("#cfdcff"));
    });
    // a lantern on a stick for one in three
    p.line.forEach((f, i) => {
      if (i % 3 !== 1 || f.since < 0) return;
      const x = f.x + Math.cos(f.look) * 0.25, y = f.y + Math.sin(f.look) * 0.25, z = f.z + 1.25 * p.scale + 0.05 * Math.sin(time * 9 + i);
      solid.add(x, y, z - 0.35, 0.05, 0.7, this.color("#6b4426")), bright.add(x, y, z + 0.08, 0.24, 0.28, this.color(PARTY[(i / 3 | 0) % 5]), time);
    });
    if (p.held.chain > 0) p.line.forEach((f, i) => bright.add(f.x, f.y, f.z + 0.08, 0.32, 0.05, this.color(PARTY[i % 5]), time * 3));
  }

  private grump(g: Parade["grumps"][number], second: boolean): void {
    const { x, y, z, look, goes, sulks, sees } = g, { crowd, solid, bright, parade: p } = this, { time } = p, kind = GRUMPS[p.place.grump], red = this.color(second ? "#5a4aa8" : "#b8353a");
    if (kind.cone) this.cone(g, kind.sees * p.scale, kind.cone);
    if (kind.jets) for (const v of [-0.14, 0.14]) {
      const fx = x - Math.sin(look) * v, fy = y + Math.cos(look) * v, flame = goes > 0.3 ? 0.24 + 0.12 * Math.sin(time * 30 + v * 9) : 0.08;
      solid.add(fx, fy, z + 0.12, 0.17, 0.2, this.color("#8d8f98"), look), bright.add(fx - Math.cos(look) * 0.2, fy - Math.sin(look) * 0.2, z + 0.1, flame, flame, this.color("#ff9a2e"), time * 9);
    }
    crowd.add(NIGHTSHIRT, goes > 0.3 ? "Run" : "Idle", time * (sees ? 2.2 : 1.2), x, y, z, look, 1.12 * p.scale);
    // its nightcap, that hangs back
    solid.add(x, y, z + 1.14 * p.scale, 0.36, 0.13, this.color("#f1ecdc"), look), solid.add(x - Math.cos(look) * 0.05, y - Math.sin(look) * 0.05, z + 1.28 * p.scale, 0.27, 0.18, red, look), solid.add(x - Math.cos(look) * 0.2, y - Math.sin(look) * 0.2, z + 1.36 * p.scale, 0.17, 0.16, red, look), solid.add(x - Math.cos(look) * 0.33, y - Math.sin(look) * 0.33, z + 1.26 * p.scale, 0.13, 0.13, this.color("#ffffff"), look);
    this.ring(this.beacons, x, y, z, 0.62 + (sees ? 0.1 * Math.sin(time * 14) : 0), 16, sulks > 0 ? 0.06 : 0.12, this.color(sulks > 0 ? "#8d8a99" : HUES.grump), time);
    if (sees && sulks <= 0) this.sign(this.beacons, SIGNS.wow, x, y, z + 1.6, 0.13, this.color(HUES.grump));
  }

  /** What the watchman sees, on the ground; and its lantern. */
  private cone({ x, y, z, look, sulks }: Parade["grumps"][number], reach: number, wide: number): void {
    const { solid, bright, parade: { grid, ground } } = this, c = this.color(sulks > 0 ? "#8d8a99" : "#ffe9a0"), dot = (a: number, r: number, size: number) => {
      const u = x + Math.cos(a) * r, v = y + Math.sin(a) * r;
      if (open(grid, u, v)) bright.add(u, v, ground(u, v) + 0.08, size, 0.05, c, a);
    };
    for (let r = 0.8; r < reach; r += 0.6) dot(look - wide, r, 0.14), dot(look + wide, r, 0.14), dot(look, r, 0.07);
    for (let i = -5; i <= 5; i++) dot(look + i / 5 * wide, reach, 0.14);
    const lx = x + Math.cos(look) * 0.34 - Math.sin(look) * 0.25, ly = y + Math.sin(look) * 0.34 + Math.cos(look) * 0.25;
    solid.add(lx, ly, z + 0.55, 0.05, 0.5, this.color("#6b4426")), bright.add(lx, ly, z + 0.86, 0.22, 0.26, this.color("#ffe14d"), look);
  }

  private carpets(): void {
    const { bright, parade: { grid, ground, ruling, time } } = this;
    for (const i of ruling.carpet) {
      const p = middle(grid, i), k = Math.floor(time * 5 - p.x - p.y), c = this.color((k % 3 + 3) % 3 ? HUES.carpet : "#ffffff");
      bright.add(p.x, p.y, ground(p.x, p.y) + 0.04, 0.72, 0.03, c);
    }
  }

  /** A column of light over what moves, seen through the walls. */
  private column(x: number, y: number, z: number, hex: string): void {
    for (let i = 0; i < 6; i++) this.beacons.add(x, y, z + 2.3 + i * 0.55 + 0.15 * Math.sin(this.parade.time * 4 - i), 0.14, 0.3, this.color(hex));
  }

  private band(): void {
    const { crowd, solid, bright, beacons, parade: { time, ruling: { band } } } = this, { x, y, z, look, rests } = band!, on = band!.with > 0, c = Math.cos(look), s = Math.sin(look);
    for (let i = -1; i <= 1; i++) {
      const u = x - s * i * 0.55, v = y + c * i * 0.55;
      crowd.add((i + 1) * 2, "Dance", time * 1.2 + i * 0.3, u, v, z, look, 0.9 * this.parade.scale);
      solid.add(u + c * 0.28, v + s * 0.28, z + 0.62, i ? 0.16 : 0.34, i ? 0.4 : 0.3, this.color(i ? "#ffc94a" : "#c23b3b"), look);
    }
    for (let i = 0; i < 2; i++) { const u = (time * 0.6 + i / 2) % 1; this.sign(bright, SIGNS.note, x + (i - 0.5), y - (i - 0.5), z + 1.3 + u, 0.1 * Math.sin(u * Math.PI), this.color(PARTY[i * 2])); }
    if (!on) this.column(x, y, z, HUES.band);
    if (!on && !rests) this.ring(beacons, x, y, z, 1.2 + 0.1 * Math.sin(time * 5), 24, 0.13, this.color(HUES.band), time);
  }

  /** The cart of sweets: who sells walks behind it; the lamps over it fill up toward the next gift. */
  private cart(): void {
    const { crowd, solid, bright, beacons, parade: { time, ruling: { cart } } } = this, { x, y, z, look, beside } = cart!, c = Math.cos(look), s = Math.sin(look);
    solid.add(x, y, z + 0.5, 0.75, 0.4, this.color("#8a5a32"), look), solid.add(x, y, z + 0.76, 0.82, 0.08, this.color("#fff4d6"), look);
    for (const v of [-0.4, 0.4]) solid.add(x - s * v, y + c * v, z + 0.22, 0.14, 0.42, this.color("#3a2f2a"), look);
    for (let i = 0; i < 6; i++) solid.add(x + Math.cos(i) * 0.24, y + Math.sin(i) * 0.24, z + 0.88, 0.18, 0.16, this.color(PARTY[i % 5]), i);
    crowd.add(3, "Run", time * 1.5, x - c * 0.75, y - s * 0.75, z, look, 0.96 * this.parade.scale);
    for (let i = 0; i < 5; i++) bright.add(x + (i - 2) * 0.22 * facing.x, y + (i - 2) * 0.22 * facing.y, z + 1.55, 0.14, 0.14, this.color(beside > i * CART.every / 5 ? HUES.cart : "#4a4658"));
    this.column(x, y, z, HUES.cart);
    this.ring(beacons, x, y, z, CART.from * this.parade.scale, 30, 0.08, this.color(HUES.cart), time * 0.5);
  }

  private lantern(): void {
    const { solid, bright, parade: { time, ruling: { lantern } } } = this, { from, to, u } = lantern!, x = from.x + (to.roof.x - from.x) * u, y = from.y + (to.roof.y - from.y) * u, z = from.z + (to.roof.z - from.z) * u + 1.2 + 2.5 * Math.sin(u * Math.PI) + 0.1 * Math.sin(time * 4);
    bright.add(x, y, z, 0.45, 0.5, this.color(HUES.lit), time), solid.add(x, y, z + 0.3, 0.3, 0.07, this.color("#6b4426"), time), solid.add(x, y, z - 0.3, 0.3, 0.07, this.color("#6b4426"), time);
    for (let i = 1; i < 6; i++) { const k = Math.max(0, u - i * 0.06); bright.add(from.x + (to.roof.x - from.x) * k, from.y + (to.roof.y - from.y) * k, from.z + (to.roof.z - from.z) * k + 1.2 + 2.5 * Math.sin(k * Math.PI), 0.12, 0.12, this.color(HUES.lit), i); }
  }

  /** Footprints that show one after the other; the ring of hot and cold. */
  private search(): void {
    const { solid, beacons, parade: { nooks, ruling: { tracks, pulse, heat }, search, hero, time, ground } } = this;
    if (search === "tracks") tracks.forEach((trail, n) => {
      if (!nooks[n].folk) return;
      const shown = Math.floor(time / TRACKS.every + n * 5) % (trail.length + TRACKS.rest);
      for (let i = 0; i < Math.min(shown, trail.length); i++) { const t = trail[i]; solid.add(t.x, t.y, ground(t.x, t.y) + 0.05, 0.19, 0.03, this.color(i === shown - 1 ? "#ffffff" : HUES.track), t.look); }
    });
    else if (search === "hotcold" && heat > 0) this.ring(beacons, hero!.x, hero!.y, ground(hero!.x, hero!.y), 0.5 + 2.2 * pulse, 28, 0.15 * (1 - pulse), this.color(heat > 0.75 ? HUES.grump : heat > 0.45 ? HUES.square : HUES.shy));
  }

  /** The drum before the player. */
  private drum(): void {
    const { solid, parade: { hero, ground, time } } = this, { x, y, look, goes } = hero!, k = this.parade.scale, z = ground(x, y) + 0.5 * k + (goes > 1 ? 0.04 * Math.abs(Math.sin(time * 8.7)) : 0), dx = x + Math.cos(look) * 0.32 * k, dy = y + Math.sin(look) * 0.32 * k;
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
    for (const c of [this.solid, this.bright, this.beacons, this.guide]) c?.dispose();
  }
}
