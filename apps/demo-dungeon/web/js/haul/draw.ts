/**
 * The deliveries on the screen, in cubes: the two gates and their carts, the parcels where they wait and on the head of
 * the player, and only one way on the ground: from the feet to what to do next. All else is there for the joy of it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Cubes, lend, type Lent } from "../beasts/effects.ts";
import { FINDS } from "../shared/finds.ts";
import { PATROLS } from "./hazards.ts";
import { type Act, type Flash, PAD, Round, type Site } from "./round.ts";
import { BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { chance } from "../shared/chance.ts";
import { facing } from "../shared/facing.ts";
import { Guide, LOOKS } from "../shared/guide.ts";
import { raise, SIGNS } from "../shared/signs.ts";

/** The colour of the game, for where to take, where to leave, what to mend: the sign over it tells which. */
export const MARKS: Record<Act, string> = { take: LOOKS.haul, put: LOOKS.haul, fix: LOOKS.haul };
/** Tiles from which a mark shows, in an arena. */
const NEARBY = 9;
const GATES = { in: "#3f9cff", out: "#7dff9a" };
/** Tiles the light of a mark reaches by night, and that of the player. */
const GLOW = 4;
/** How large a crate is, and how high the first one is on the head. */
const CRATE = 0.42, HEAD = 1.02;
const PARTY = ["#ffe14d", "#7dff9a", "#6fc0ff", "#ff8ac6", "#ffffff"];

export class Freight {
  readonly group = new THREE.Group();
  /** Tile by tile, for the shader of the ground: the mud. */
  readonly marks: THREE.DataTexture;
  readonly light: THREE.DataTexture;
  private solid: Cubes;
  private bright: Cubes;
  private smoke: Cubes;
  /** Seen over and through all. */
  private beacons: Cubes;
  private named = new Map<string, THREE.Color>();
  private lit = -1;
  private was = 0;
  /** The way to what is next, looked up a few times a second, and the one after it. */
  private goal: ReturnType<Round["goal"]> = null;
  private path: { x: number; y: number }[] = [];
  /** Not where another one leads (grand/view.ts). */
  private guide: Guide | null;
  /** When a parcel last came on the head. */
  private took = -9;

  constructor(readonly round: Round, private born: number, private lent?: Lent) {
    this.solid = lent ? lend(lent.solid) : new Cubes(new THREE.MeshLambertMaterial());
    this.bright = lent ? lend(lent.bright) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.86, depthWrite: false }));
    this.smoke = lent ? lend(lent.smoke) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }));
    this.beacons = lent ? lend(lent.beacons) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthTest: false, depthWrite: false }));
    this.guide = lent ? null : new Guide(round.grid, round.ground);
    const { grid: { w, h, solid }, made, place } = round, map = (size: number, format: THREE.PixelFormat) => {
      const t = new THREE.DataTexture(new Uint8Array(w * h * size), w, h, format);
      t.magFilter = t.minFilter = THREE.LinearFilter, t.unpackAlignment = 1, t.needsUpdate = true;
      return t;
    };
    this.marks = map(4, THREE.RGBAFormat), this.light = map(1, THREE.LuminanceFormat);
    if (place.twist === "mud") {
      const m = this.marks.image.data as unknown as Uint8Array, dry = new Set(made.haul!.ways);
      for (let i = 0; i < w * h; i++) if (!solid[i] && !dry.has(i)) m[i * 4] = 70 + 60 * chance(i, 3), m[i * 4 + 2] = 40;
    }
    this.bright.mesh.renderOrder = 3, this.smoke.mesh.renderOrder = 4, this.beacons.mesh.renderOrder = 8;
    this.group.add(this.solid.mesh, this.bright.mesh, this.smoke.mesh, this.beacons.mesh);
    if (this.guide) this.group.add(this.guide.group);
  }
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }
  private tint = (item: string) => this.color(this.round.book.items[item]?.color ?? "#b9a98a");

  draw(clock: number): void {
    const { round: r, solid, bright, smoke, beacons } = this, dt = r.time - this.was;
    this.was = r.time;
    for (const c of [solid, bright, smoke, beacons, this.guide]) c?.start();
    if (clock >= this.born) {
      this.look(dt);
      // (in an arena no gate is used, and its one arrow is drawn there)
      if (!this.lent) this.gate(r.gates.in, 1), this.gate(r.gates.out, -1), this.cart(r.gates.in), this.cart(r.gates.out);
      if (r.hero && !r.won && !r.lost) this.leads(), r.marks().forEach((m) => this.mark(m));
      if (r.makes) this.works(r.makes.site, r.makes.done, !r.broken);
      if (r.broken) this.sparks(r.broken);
      for (const f of r.flashes) this.flash(f);
      if (r.drone) this.drone();
      this.hazards();
      this.finds();
      if (r.hero) this.hero();
      if (r.won) this.party();
    }
    for (const c of [solid, bright, smoke, beacons, this.guide]) c?.end();
  }

  /** A few times a second: the way, and the light by night. */
  private look(dt: number): void {
    const { round: r } = this, { hero } = r, goal = r.goal();
    if ((this.lit -= Math.max(0, dt)) > 0 && goal?.site === this.goal?.site && goal?.act === this.goal?.act) return;
    this.lit = 0.1, this.goal = goal;
    this.path = hero && goal && !this.lent ? r.way(goal.site, hero) : [];
    this.glow();
  }
  /** The light of the way, of the marks and of the player, by night. */
  private glow(): void {
    const { round: { grid: g, sites, hero }, light, goal } = this, l = light.image.data as unknown as Uint8Array;
    const add = (x: number, y: number, k: number) => {
      const cx = Math.floor(x) - g.x, cy = Math.floor(y) - g.y;
      for (let dy = -GLOW; dy <= GLOW; dy++) for (let dx = -GLOW; dx <= GLOW; dx++) {
        const u = cx + dx, v = cy + dy, far = Math.hypot(dx, dy) / (GLOW + 0.6);
        if (u >= 0 && v >= 0 && u < g.w && v < g.h && far < 1) l[v * g.w + u] = Math.min(255, l[v * g.w + u] + 255 * k * (1 - far) ** 1.5);
      }
    };
    l.fill(0);
    for (const s of sites) add(s.x, s.y, goal?.site === s ? 1 : 0.45);
    this.path.forEach((p, i) => i % 8 === 4 && add(p.x, p.y, 0.4));
    if (hero) add(hero.x, hero.y, 0.8);
    light.needsUpdate = true;
  }

  private ring(x: number, y: number, z: number, r: number, n: number, size: number, c: THREE.Color, share = 1, spin = 0): void {
    for (let i = 0; i < n * share; i++) {
      const a = spin + i / n * 2 * Math.PI;
      this.bright.add(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.08, size, 0.05, c, a);
    }
  }
  /** A crate with its two dark bands, what is in it seen on top. */
  private crate(item: string, x: number, y: number, z: number, size = CRATE, turn = 0): void {
    const { solid } = this, c = this.tint(item), wood = this.color("#8a6238"), dark = this.color("#5b3f24");
    solid.add(x, y, z + size * 0.45, size, size * 0.9, wood, turn), solid.add(x, y, z + size * 0.14, size * 1.07, size * 0.14, dark, turn), solid.add(x, y, z + size * 0.76, size * 1.07, size * 0.14, dark, turn);
    solid.add(x, y, z + size * 0.98, size * 0.78, size * 0.24, c, turn);
  }

  /** Two posts and a beam in the colour of the gate, over the way. `into`: where the place is, along y. */
  private gate(s: Site, into: 1 | -1): void {
    const { solid, bright, round: { place, time } } = this, y = s.y + 2 * into, z = this.round.ground(s.x, y), c = this.color(s.sort === "in" ? GATES.in : GATES.out);
    const post = this.color(place.age < 3 ? "#7a5636" : place.age < 5 ? "#8d8f98" : "#4a4f5c");
    for (const x of [s.x - 1.45, s.x + 1.45]) solid.add(x, y, z + 1.35, 0.32, 2.7, post), solid.add(x, y, z + 2.8, 0.46, 0.3, c);
    for (let i = -4; i <= 4; i++) solid.add(s.x + i * 0.3, y, z + 2.45, 0.32, 0.36, i % 2 ? c : post);
  }

  /** The cart that stands by a gate. */
  private cart(s: Site): void {
    const { solid, round: { place, ground } } = this, x = s.x - 2.3, y = s.y, z = ground(x, y), metal = place.age > 4;
    const bed = this.color(metal ? "#5c6474" : "#8f6840"), dark = this.color("#33302e"), c = this.color(s.sort === "in" ? GATES.in : GATES.out);
    for (const d of [-0.62, 0, 0.62]) solid.add(x + d * 0.85, y, z + 0.34, 0.66, 0.16, bed), solid.add(x + d * 0.85, y - 0.36, z + 0.46, 0.08, 0.12, c), solid.add(x + d * 0.85, y + 0.36, z + 0.46, 0.08, 0.12, c);
    for (const dx of [-0.5, 0.5]) for (const dy of [-0.36, 0.36]) solid.add(x + dx, y + dy, z + 0.15, 0.24, 0.3, dark, 0);
    if (metal) solid.add(x - 1.05, y, z + 0.55, 0.62, 0.66, c), solid.add(x - 1.12, y, z + 0.7, 0.66, 0.2, this.color("#cfe8f5"));
    else solid.add(x - 1.05, y, z + 0.4, 0.1, 0.1, bed), solid.add(x - 1.25, y, z + 0.45, 0.34, 0.5, this.color("#a8835c")), solid.add(x - 1.5, y, z + 0.75, 0.22, 0.24, this.color("#a8835c"));
  }

  /** To what is next: a parcel to take, a place to leave it, what is to be mended. */
  private leads(): void {
    const { round: { hero, time }, goal, guide } = this;
    if (guide && hero && goal) guide.lead(hero, { look: "haul", what: goal.act, x: goal.site.x, y: goal.site.y, z: goal.site.z + (goal.act === "take" ? 0.5 : 0) }, time);
  }

  /** A place that matters: a ring that beats, a tall light, and the parcels that wait there. */
  private mark({ site: s, act, items }: ReturnType<Round["marks"]>[number]): void {
    const { round: r, bright } = this, { time } = r, near = !!r.hero && Math.hypot(s.x - r.hero.x, s.y - r.hero.y) < NEARBY;
    if (this.lent && !near) return;
    const c = this.color(MARKS[act]), here = r.can()?.site === s, beat = Math.sin(time * 6);
    this.ring(s.x, s.y, s.z, PAD * r.scale * (here ? 0.95 + 0.06 * beat : 0.85 + 0.03 * beat), 30, here ? 0.24 : 0.17, here ? this.color("#ffffff") : c, 1, time * 0.8);
    // (seen through the walls too)
    if (!this.lent) for (let i = 0; i < 24; i++) this.beacons.add(s.x + Math.cos(i * 0.2618) * PAD * r.scale * 0.85, s.y + Math.sin(i * 0.2618) * PAD * r.scale * 0.85, s.z + 0.08, 0.1, 0.04, c, i * 0.2618);
    // a wave that goes out for who brings, that comes in for who takes
    const u = time * 0.9 % 1, wide = act === "take" ? u : 1 - u;
    this.ring(s.x, s.y, s.z, 0.3 + (PAD * r.scale - 0.4) * wide, 18, 0.13 * Math.sin(u * Math.PI), c, 1, -time);
    if (s !== this.goal?.site) this.guide?.sign({ look: "haul", what: act, x: s.x, y: s.y, z: s.z + (act === "take" ? 0.5 : 0) }, time);
    if (act !== "take") return;
    const all = items.flatMap((i) => Array<typeof i>(i.n).fill(i)).slice(0, 8);
    all.forEach((i, k) => {
      const a = k / all.length * 2 * Math.PI + 0.6, far = all.length > 1 ? 0.5 : 0, hop = Math.abs(Math.sin(time * 4 + k * 0.7)) * 0.2;
      this.crate(i.id, s.x + Math.cos(a) * far, s.y + Math.sin(a) * far, s.z + hop, 0.5, time * 0.8);
      if (i.gold) bright.add(s.x + Math.cos(a) * far, s.y + Math.sin(a) * far, s.z + hop + 0.25, 0.68, 0.68, this.color("#ffe14d"), time * 0.8);
    });
  }

  /** The workshop at work: thick smoke, sparks, a ring that fills. */
  private works(s: Site, done: number, on: boolean): void {
    const { smoke, bright, round: { time } } = this;
    this.ring(s.x, s.y, s.z, PAD, 34, 0.12, this.color("#6a6668")), this.ring(s.x, s.y, s.z + 0.03, PAD, 34, 0.24, this.color(on ? "#ffb04a" : "#ff5a4d"), done);
    if (!on) return;
    for (let i = 0; i < 14; i++) {
      const u = (time * 0.9 + i / 14) % 1;
      smoke.add(s.roof.x + (chance(i, 1) - 0.5) * 0.9 + u * 0.8, s.roof.y + (chance(i, 2) - 0.5) * 0.9, s.roof.z - 0.4 + u * 2.6, 0.3 + 0.7 * u, 0.3 + 0.7 * u, this.color(i % 3 ? "#ffffff" : "#8a8688"), u * 3 + i);
      const v = (time * 1.6 + i / 14) % 1, a = chance(i, Math.floor(time * 1.6 + i / 14)) * 6.283;
      bright.add(s.roof.x + Math.cos(a) * v * 1.4, s.roof.y + Math.sin(a) * v * 1.4, s.roof.z + 1.6 * v * (1.2 - v), 0.12 * (1 - v), 0.12 * (1 - v), this.color(i % 2 ? "#ffe14d" : "#ff9a2e"), i);
    }
  }
  private sparks(s: Site): void {
    const t = Math.floor(this.round.time * 12);
    for (let i = 0; i < 14; i++) this.bright.add(s.roof.x + (chance(i, t) - 0.5) * 1.8, s.roof.y + (chance(i, t + 5) - 0.5) * 1.8, s.roof.z + chance(i, t + 9) * 1.2, 0.1, 0.4, this.color(i % 2 ? "#ffe14d" : "#ffffff"));
  }

  /** What the player carries, on its head; dust under its feet. */
  private hero(): void {
    const { round: r } = this, hero = r.hero!, { time } = r, z = r.ground(hero.x, hero.y), sway = Math.min(1, hero.goes / 6);
    if (r.flashes.some((f) => f.kind === "moves" && f.age === 0 && f.tx === hero.x && f.ty === hero.y)) this.took = time;
    const press = Math.max(0, 1 - (time - this.took) / 0.22);
    // (seen from behind the pile is lower: one sees ahead over it)
    const k = r.scale, low = k < 1 ? 0.85 * k : 1;
    hero.arms.forEach((d, i) => {
      // the higher the more it swings, and it leans back; the pile gives when one more lands on it
      const b = (i + 0.5) * 0.06 * sway, x = hero.x - Math.cos(hero.look) * b - Math.sin(hero.look) * b * Math.sin(time * 11), y = hero.y - Math.sin(hero.look) * b + Math.cos(hero.look) * b * Math.sin(time * 11), h = z + HEAD * k + i * 0.42 * low * (1 - 0.3 * press) + 0.04 * sway * Math.abs(Math.sin(time * 16));
      this.crate(d.item, x, y, h, CRATE * low * (1 + 0.25 * press), hero.look);
      if (d.gold) for (let n = 0; n < 3; n++) { const u = (time * 1.3 + n / 3) % 1, a = n * 2.1 + time * 3; this.bright.add(x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4, h + u * 0.7, 0.09 * (1 - u), 0.09 * (1 - u), this.color("#ffe14d"), a); }
      if (d.warm > 0) for (let n = 0; n < 2; n++) { const u = (time * 0.9 + n / 2 + i * 0.3) % 1; this.smoke.add(x, y, h + 0.4 + u * 0.8, 0.26 * (1 - u), 0.26 * (1 - u), this.color("#ffffff"), n); }
    });
    if (r.fast > 0) this.ring(hero.x, hero.y, z, 0.5, 8, 0.1, this.color(BOOSTS.speed), 1, time * 4);
    if (hero.goes > 2) for (let i = 0; i < 9; i++) {
      const u = (time * 2.2 + i / 9) % 1, a = hero.look + Math.PI + (chance(i, 4) - 0.5) * (hero.muddy ? 2.4 : 1.2);
      if (hero.muddy) this.solid.add(hero.x + Math.cos(a) * u * 0.9, hero.y + Math.sin(a) * u * 0.9, z + 0.05 + 1.5 * u * (1 - u), 0.13 * (1 - u * 0.5), 0.12, this.color("#5e452f"), i);
      else if (i < 6) this.smoke.add(hero.x + Math.cos(a) * u * 0.9, hero.y + Math.sin(a) * u * 0.9, z + 0.1 + 0.25 * u, 0.24 * (1 - u), 0.2 * (1 - u), this.color("#e8dcc4"), i);
    }
  }

  /** What lies on the streets to help: it turns over a ring of its colour. */
  private finds(): void {
    const { bright, round: { finds, time, held } } = this;
    for (const f of finds) {
      if (f.wait > 0) continue;
      const c = this.color(SIGNS[FINDS[f.id].name].color);
      raise(SIGNS[FINDS[f.id].name], f.x, f.y, f.z, time, (x, y, z, size, turn) => bright.add(x, y, z, size, size, c, turn));
      this.ring(f.x, f.y, f.z, 0.55, 10, 0.1, c, 1, time);
    }
    const hero = this.round.hero;
    if (hero && held.heart > 0) bright.add(hero.x, hero.y, this.round.ground(hero.x, hero.y) + 2.6, 0.22, 0.22, this.color(SIGNS[FINDS.heart.name].color), time * 3);
  }

  /** What the map puts in the way (hazards.ts). */
  private hazards(): void {
    const { solid, bright, smoke, beacons, round: { hazards: z, time, ground } } = this, gold = this.color("#ffd23c"), white = this.color("#ffffff");
    for (let i = 1; i < z.trail.length; i += 3) bright.add(z.trail[i].x, z.trail[i].y, ground(z.trail[i].x, z.trail[i].y) + 0.05, 0.22, 0.04, gold, Math.PI / 4);
    for (let i = 1; i < z.planks.length - 1; i += 2) { const p = z.planks[i], q = z.planks[i + 1]; solid.add(p.x, p.y, ground(p.x, p.y) + 0.04, 0.34, 0.08, this.color("#b98d4e"), Math.atan2(q.y - p.y, q.x - p.x)); }
    for (const p of z.puddles) {
      const r = z.sizeOf(p), c = this.color("#6b4a2c");
      for (let k = 1; k <= 3; k++) this.ring(p.x, p.y, ground(p.x, p.y), r * k / 3, 6 * k, 0.55, c);
    }
    z.hearths.forEach((p, i) => {
      const h = ground(p.x, p.y), on = i < z.lit, c = this.color(on ? "#7dff9a" : "#ff9a2e");
      this.ring(p.x, p.y, h, 1.1 * this.round.scale, 14, 0.2, c, 1, time);
      for (let n = 0; n <= i; n++) solid.add(p.x, p.y, h + 0.2 + n * 0.32, 0.24, 0.24, c);
      if (i === z.lit) for (let n = 0; n < 4; n++) { const u = (time * 1.2 + n / 4) % 1; bright.add(p.x + (chance(n, i) - 0.5), p.y + (chance(n, i + 3) - 0.5), h + u * 1.6, 0.16 * (1 - u), 0.16 * (1 - u), c); }
    });
    // the order that is worth gold: one, two, three cubes over the places
    if (z.step >= 0) z.order.forEach((s, i) => { if (i >= z.step) for (let n = 0; n <= i; n++) beacons.add(s.x + (n - i / 2) * 0.5 * (this.round.scale < 1 ? facing.x : 1), s.y + (n - i / 2) * 0.5 * (this.round.scale < 1 ? facing.y : 0), s.z + 4, 0.32, 0.32, gold, time); });
    for (const j of z.jets) {
      const h = ground(j.x, j.y), s = z.jet(j);
      this.ring(j.x, j.y, h, 1.1 * this.round.scale, 14, 0.2, this.color(s < 0 ? "#6a6668" : "#ff5a4d"), s < 0 || s === 2 ? 1 : s);
      if (s === 2) for (let i = 0; i < 12; i++) { const u = (time * 2.4 + i / 12) % 1; smoke.add(j.x + (chance(i, 1) - 0.5), j.y + (chance(i, 2) - 0.5), h + u * 3, 0.3 + 0.6 * u, 0.3 + 0.6 * u, white, i); }
    }
    z.posts.forEach((p, i) => {
      const lit = i < z.relit, blink = z.blinks === i;
      solid.add(p.x, p.y, p.z + 0.8, 0.22, 1.6, this.color("#4a4f5c"));
      bright.add(p.x, p.y, p.z + 1.75, blink ? 0.75 : 0.36, blink ? 0.75 : 0.36, lit ? this.color("#7dff9a") : blink ? this.color("#ffe14d") : this.color("#6a6668"));
    });
    for (const own of z.patrols) {
      const p = z.light(own), h = ground(p.x, p.y), c = this.color("#ff5a4d");
      this.ring(p.x, p.y, h, PATROLS.r * this.round.scale, 22, 0.18, c, 1, time), this.ring(p.x, p.y, h, 0.7, 10, 0.18, white, 1, -time);
      bright.add(p.x, p.y, h + 4.5, 0.5, 0.3, white), smoke.add(p.x, p.y, h + 2.2, 0.5, 4.4, c);
    }
  }

  private drone(): void {
    const { solid, bright, round: { drone, time } } = this, { x, y, z, drop, full } = drone!, dark = this.color("#3a3f4a");
    solid.add(x, y, z, 0.56, 0.26, this.color("#e8e4da"), time * 0.4);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) solid.add(x + a * 0.42, y + b * 0.42, z + 0.1, 0.12, 0.14, dark), bright.add(x + a * 0.42, y + b * 0.42, z + 0.2, 0.5, 0.03, this.color("#cfe8f5"), time * 22);
    bright.add(x, y, z - 0.16, 0.16, 0.1, this.color(full ? "#7dff9a" : "#3f9cff"));
    if (drop && full) this.crate(drop.item, x, y, z - 0.6);
  }

  private flash({ kind, item, x, y, z, tx, ty, tz, age, long }: Flash): void {
    const u = age / long, { bright } = this, out = 1 - (1 - u) ** 3;
    if (kind === "moves") {
      const at = (v: number): [number, number, number] => [x + (tx - x) * v, y + (ty - y) * v, z + (tz - z) * v + 4 * v * (1 - v)];
      this.crate(item, ...at(u), CRATE * (1 + 0.3 * Math.sin(u * Math.PI)), age * 12);
      for (let i = 1; i < 4; i++) if (u - i * 0.12 > 0) bright.add(...at(u - i * 0.12), 0.24 - i * 0.05, 0.24 - i * 0.05, this.tint(item), age * 12);
      return;
    }
    if (kind === "spawn") {
      // it falls out of the sky
      bright.add(x, y, z + 3 * (1 - u), 0.5 * (1 - u) + 0.1, 6 * (1 - u), this.color(MARKS.take));
      this.ring(x, y, z - 0.5, 0.4 + 2.6 * out, 26, 0.24 * (1 - u), this.color(MARKS.take));
      return;
    }
    const n = { lands: 16, made: 30, done: 90 }[kind], r = { lands: 1.3, made: 2, done: 3.6 }[kind], high = { lands: 3, made: 5, done: 9 }[kind];
    this.ring(x, y, z - 0.5, 0.3 + r * out, 30, (kind === "done" ? 0.34 : 0.2) * (1 - u), this.color(kind === "done" ? "#ffffff" : MARKS.put));
    for (let i = 0; i < n; i++) {
      const a = chance(i, 1) * 6.283, d = r * out * (0.35 + 0.65 * chance(i, 2)), size = (kind === "done" ? 0.22 : 0.17) * (1 - u * u);
      bright.add(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(this.round.ground(x, y) + 0.05, z + high * u * (0.9 - u) * (0.6 + chance(i, 3))), size, size, kind === "done" ? this.color(PARTY[i % 5]) : item ? i % 3 ? this.tint(item) : this.color("#ffffff") : this.color("#ffe14d"), i + age * 6);
    }
  }

  /** All is delivered: it rains paper. */
  private party(): void {
    const { time, hero, ground } = this.round, z = ground(hero!.x, hero!.y);
    for (let i = 0; i < 160; i++) {
      const u = (time * 0.35 + chance(i, 1)) % 1;
      this.beacons.add(hero!.x + (chance(i, 2) - 0.5) * 16 + 0.5 * Math.sin(time * 2 + i), hero!.y + (chance(i, 3) - 0.5) * 16, z + 8 * (1 - u), 0.15, 0.05, this.color(PARTY[i % 5]), time * 4 + i);
    }
  }

  dispose(): void {
    this.marks.dispose(), this.light.dispose();
    for (const c of [this.solid, this.bright, this.smoke, this.beacons, this.guide]) c?.dispose();
  }
}
