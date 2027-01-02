/**
 * « Les Mauvais Coups » on the screen (CITY.md, the raid): the people of the town as still figures of cubes (feast/crowd.ts),
 * what the law and the gangs see (stealth/draw.ts), what may be taken and its ring, the gathering places and their stalls,
 * the stashes, the bushes, the great vault, the fire, and the way to the goal (shared/guide.ts). Values, gauges and signs are on the page (panel.ts);
 * the hero itself is the player of scene.ts.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Bubble, Cubes } from "../beasts/effects.ts";
import { middle, tileAt } from "../beasts/field.ts";
import { BODYGUARD, BUYER, Crowd, GANG, GENDARME, GUARD, NIGHTSHIRT } from "../feast/crowd.ts";
import { Guide, type Look } from "../shared/guide.ts";
import { Cones } from "../stealth/draw.ts";
import { EYE } from "../stealth/keepers.ts";
import { beam } from "../stealth/sight.ts";
import type { Watch } from "../stealth/watch.ts";
import { type Actor, type Heist, jobOf, type Kind, LEVELS, N, type Target, type TargetKind } from "./heist.ts";

/** Tiles from the hero within which a sight is laid on the ground, and how many at most; within which people are drawn. */
const SEEN = 22, SIGHTS = 16, DRAWN = 28;
/** Of the passers-by: tiles from which their sight is drawn, and how many at most (those who saw: always). */
const FOLK = 7, FOLKS = 7;
/** How high over the ground a sight is laid. */
const LOW = 0.12;
/** The sight of a passer-by: pale when calm, orange when it doubts, red when it saw. */
const CALM = "#fff2c8";
/** How tall a figure of the crowd is. */
const TALL = 0.8;
const BLUE = "#5a9aff", VIOLET = "#b08cff", GOLD = "#ffd23c", RED = "#ff4a3a", ORANGE = "#ff9a2e", GREEN = "#7dffa8";
/** The colour of what each kind sees. */
const EYES: Partial<Record<Kind, string>> = { gendarme: BLUE, guard: VIOLET, runner: ORANGE, sentinel: "#ff6ab0", neighbour: "#ffe27a", watchman: "#ffc04a", bodyguard: "#d8d4cc", plain: ORANGE, dog: "#c98a4a" };
/** What the hero looks like while the crowd covers it (scene.ts). */
export const COVERED = new THREE.MeshBasicMaterial({ color: 0x9dffc4, transparent: true, opacity: 0.65 });
const UNMASKED = new WeakSet<Actor>();
/** Plain clothes not seen through yet: nothing tells it from a passer-by. Once seen through, it stays so. */
export function disguised(a: Actor): boolean {
  if (a.kind !== "plain") return false;
  if (a.known || a.gauge > 0) UNMASKED.add(a);
  return !UNMASKED.has(a);
}
/** The colour of each thing to take, on the ground as on its sign (panel.ts). */
export const TINTS: Record<TargetKind, string> = { burgle: "#ffb454", safe: "#b08cff", crate: "#d9a066", loot: "#ff6a5d", burn: "#ff8a2e", vault: GOLD };

export class CityView {
  readonly group = new THREE.Group();
  private solid = new Cubes(new THREE.MeshLambertMaterial(), 4000);
  private bright = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }), 2500);
  private smoke = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }), 600);
  private crowd = new Crowd();
  private cones = new Cones();
  private guide: Guide;
  private heads = new Map<Actor, { posed: { x: number; y: number; z: number; lift: number; role: "hunter"; emoji: string; said: number }; bubble: Bubble }>();
  private named = new Map<string, THREE.Color>();
  /** The clothes of a passer-by (and of plain clothes): its own for the night. */
  private worn = new WeakMap<Actor, number>();
  private dressed = 0;
  /** Of the gathering places: their stalls, and those who only stand there to fill them. */
  private stalls: { x: number; y: number; z: number; turn: number; hex: string }[] = [];
  private idlers: { x: number; y: number; z: number; look: number; dress: number }[] = [];

  constructor(readonly heist: Heist) {
    this.guide = new Guide(heist.grand.made.grid, heist.people.ground);
    this.bright.mesh.renderOrder = 3, this.smoke.mesh.renderOrder = 4;
    this.group.add(this.crowd.group, this.cones.mesh, this.solid.mesh, this.bright.mesh, this.smoke.mesh, this.guide.group);
    const grid = heist.grand.made.grid, ground = heist.people.ground, AWNINGS = ["#d8342a", "#3f7cc0", "#e0a63a", "#5a9a56"];
    for (const [k, c] of heist.crowds.entries()) {
      const spot = (a: number, r: number) => {
        const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
        return heist.grand.inside.has(tileAt(grid, x, y)) ? { x, y, z: ground(x, y) } : null;
      };
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + k, p = spot(a, c.radius * 0.72);
        if (p && this.stalls.length < (k + 1) * 4) this.stalls.push({ ...p, turn: a, hex: AWNINGS[(i + k) % 4] });
      }
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4 + k, p = spot(a, c.radius * (0.35 + 0.6 * ((i * 7) % 12) / 12));
        if (p) this.idlers.push({ ...p, look: a + Math.PI + (i % 3 - 1) * 0.7, dress: (i + k) % NIGHTSHIRT });
      }
    }
  }
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }

  draw(_clock: number): void {
    const cubes = [this.solid, this.bright, this.smoke];
    for (const c of cubes) c.start();
    this.crowd.start(), this.guide.start();
    this.places(), this.gathers(), this.targets(), this.people(), this.sights(), this.hero(), this.burns(), this.leads();
    for (const c of cubes) c.end();
    this.crowd.end(), this.guide.end();
  }

  private ring(x: number, y: number, z: number, r: number, n: number, size: number, hex: string, share = 1, spin = 0): void {
    const c = this.color(hex);
    for (let i = 0; i < n * share; i++) {
      const a = spin + i / n * 2 * Math.PI;
      this.bright.add(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.09, size, 0.04, c, a);
    }
  }
  private near(p: { x: number; y: number }, tiles = SEEN): boolean {
    return Math.hypot(p.x - this.heist.hero.x, p.y - this.heist.hero.y) <= tiles * this.heist.scale;
  }

  private people(): void {
    const { heist, crowd, solid, bright } = this, { time, scale: s } = heist, live = new Set(heist.actors);
    for (const [a, h] of this.heads) if (!live.has(a) || disguised(a)) this.group.remove(h.bubble.sprite), h.bubble.dispose(), this.heads.delete(a);
    heist.actors.forEach((a, k) => {
      const walks = a.kind === "walker" || disguised(a);
      if (!this.near(a, DRAWN)) return;
      const lies = a.state === "down", runs = a.goes > 2, goes = a.goes > 0.15;
      // (few turns of a movement: fewer figures to draw at once)
      const turn = Math.floor((time * (runs ? 2.6 : goes ? 1.4 : 0.5) + k * 0.37) % 1 * 4) / 4, move = lies || !goes ? "Idle" : runs ? "Run" : "Walk";
      if (a.kind === "dog") this.dog(a, k);
      else {
        let worn = this.worn.get(a);
        if (worn === undefined) this.worn.set(a, worn = this.dressed++ % NIGHTSHIRT);
        const dress = walks || a.kind === "plain" ? worn : a.kind === "guard" ? GUARD : a.kind === "thug" ? GANG : a.kind === "bodyguard" ? BODYGUARD : a.kind === "neighbour" ? NIGHTSHIRT : a.kind === "watchman" ? BUYER : GENDARME;
        const size = (a.kind === "bodyguard" ? 1.22 : a.kind === "sentinel" ? 1.15 : a.kind === "thug" ? 1.1 : a.kind === "runner" ? 0.92 : 1) * s;
        crowd.add(dress, move, turn, a.x, a.y, a.z, a.look, size, lies);
        if (!lies) this.wears(a, size);
      }
      if (a.kind === "thug" && !lies) this.ring(a.x, a.y, a.z, 0.4 * s, 12, 0.08, RED);
      if (a.rich && !lies) {
        this.ring(a.x, a.y, a.z, 0.5 * s, 14, 0.09, GOLD);
        solid.add(a.x, a.y, a.z + TALL * s, 0.34 * s, 0.04 * s, this.color(GOLD), a.look), solid.add(a.x, a.y, a.z + (TALL + 0.1) * s, 0.2 * s, 0.18 * s, this.color(GOLD), a.look);
        bright.add(a.x, a.y, a.z + (TALL + 0.3) * s, 0.09, 0.09, this.color(GOLD), 0.8);
      }
      if (a.state === "chase" && !disguised(a)) this.ring(a.x, a.y, a.z, 0.55 * s, 16, 0.12, RED);
      if (disguised(a)) return;
      // what it says over its head
      let h = this.heads.get(a);
      if (!h && a.said > 0) {
        const posed = { x: a.x, y: a.y, z: a.z, lift: 0, role: "hunter" as const, emoji: "", said: 0 };
        this.heads.set(a, h = { posed, bubble: new Bubble(posed, lies ? 0.1 : TALL + 0.1) }), this.group.add(h.bubble.sprite);
      }
      if (h) Object.assign(h.posed, { x: a.x, y: a.y, z: a.z, emoji: a.emoji, said: a.said }), h.bubble.update();
    });
  }
  /** What tells who is who from afar. */
  private wears(a: Actor, size: number): void {
    const { solid, bright } = this, top = a.z + TALL * size, c = Math.cos(a.look), n = Math.sin(a.look), black = this.color("#15171c");
    const put = (ahead: number, side: number, up: number) => [a.x + (c * ahead - n * side) * size, a.y + (n * ahead + c * side) * size, up] as const;
    const kepi = (hex: string) => {
      solid.add(a.x, a.y, top, 0.27 * size, 0.11 * size, this.color(hex), a.look);
      solid.add(...put(0.15, 0, top - 0.04 * size), 0.13 * size, 0.03 * size, black, a.look);
    };
    if (a.kind === "gendarme") kepi("#d8342a"), solid.add(a.x, a.y, top + 0.07 * size, 0.28 * size, 0.025 * size, this.color(GOLD), a.look);
    else if (a.kind === "guard") kepi("#15171c");
    else if (a.kind === "runner") kepi(ORANGE), solid.add(...put(0.02, 0, a.z + 0.36 * size), 0.29 * size, 0.07 * size, this.color(ORANGE), a.look);
    else if (a.kind === "sentinel") solid.add(a.x, a.y, top + 0.11 * size, 0.24 * size, 0.34 * size, black, a.look), solid.add(a.x, a.y, top + 0.34 * size, 0.09 * size, 0.14 * size, this.color(RED), a.look);
    else if (a.kind === "bodyguard") solid.add(...put(0.09, 0, a.z + 0.66 * size), 0.13 * size, 0.04 * size, black, a.look);
    else if (a.kind === "watchman") {
      solid.add(a.x, a.y, top, 0.3 * size, 0.05 * size, this.color("#3a3226"), a.look);
      solid.add(...put(0.14, 0.26, a.z + 0.44 * size), 0.13 * size, 0.04 * size, black, a.look);
      bright.add(...put(0.14, 0.26, a.z + 0.35 * size), 0.13 * size, 0.15 * size, this.color("#ffe27a"), a.look);
      this.ring(...put(0.14, 0.26, a.z), 0.3 * size, 10, 0.09, "#ffc04a");
    }
  }
  /** Low, brown, on four legs; its smell on the ground while one is wanted. */
  private dog(a: Actor, k: number): void {
    const { solid, heist } = this, { time, scale: s } = heist, c = Math.cos(a.look), n = Math.sin(a.look), lies = a.state === "down";
    const coat = this.color("#8a5a2e"), dark = this.color("#4a2e18"), up = a.z + (lies ? 0.1 : 0.3) * s;
    const put = (ahead: number, side: number, z: number) => [a.x + (c * ahead - n * side) * s, a.y + (n * ahead + c * side) * s, z] as const;
    for (const ahead of [-0.14, 0.14]) solid.add(...put(ahead, 0, up), 0.28 * s, 0.22 * s, coat, a.look);
    solid.add(...put(0.36, 0, up + 0.14 * s), 0.22 * s, 0.2 * s, coat, a.look), solid.add(...put(0.49, 0, up + 0.1 * s), 0.11 * s, 0.09 * s, dark, a.look);
    for (const side of [-0.09, 0.09]) solid.add(...put(0.34, side, up + 0.28 * s), 0.07 * s, 0.1 * s, dark, a.look);
    solid.add(...put(-0.36, 0, up + 0.14 * s + (lies ? 0 : 0.04 * Math.sin(time * 9 + k) * s)), 0.08 * s, 0.16 * s, dark, a.look);
    if (!lies) for (const [ahead, side, phase] of [[0.2, 0.1, 0], [0.2, -0.1, 1], [-0.2, 0.1, 1], [-0.2, -0.1, 0]]) solid.add(...put(ahead + (a.goes > 0.15 ? 0.07 * Math.sin(time * 12 + phase * Math.PI) : 0), side, a.z + 0.1 * s), 0.08 * s, 0.2 * s, dark, a.look);
    if (heist.wanted && !lies) this.ring(a.x, a.y, a.z, N.smell * s, 30, 0.11, "#d9a066");
  }

  /** The gathering places: their circle on the ground, their stalls, the people who stand there. */
  private gathers(): void {
    const { heist, solid, crowd } = this, { time, hero, scale: s } = heist;
    // (the crowd covers from the second rank: its circle is drawn from then)
    for (const c of heist.rank > 1 ? heist.crowds : []) {
      if (!this.near(c, DRAWN)) continue;
      const inside = hero.covered && Math.hypot(c.x - hero.x, c.y - hero.y) < c.radius + N.cover.reach * s;
      this.ring(c.x, c.y, heist.people.ground(c.x, c.y), c.radius, 44, inside ? 0.14 : 0.08, inside ? GREEN : "#ffe9a8");
    }
    for (const t of this.stalls) {
      if (!this.near(t, DRAWN)) continue;
      const c = Math.cos(t.turn), n = Math.sin(t.turn);
      solid.add(t.x, t.y, t.z + 0.2, 0.46, 0.12, this.color("#a5774a"), t.turn);
      for (const side of [-0.28, 0.28]) solid.add(t.x - n * side, t.y + c * side, t.z + 0.5, 0.05, 1, this.color("#6b4a30"));
      for (const side of [-0.22, 0, 0.22]) solid.add(t.x - n * side, t.y + c * side, t.z + 1.05, 0.24, 0.07, this.color(side ? t.hex : "#f1ecdc"), t.turn);
      for (let i = -1; i < 2; i++) solid.add(t.x - n * i * 0.13, t.y + c * i * 0.13, t.z + 0.3, 0.09, 0.08, this.color(i ? "#d97a2e" : "#8ab04a"), i);
    }
    this.idlers.forEach((p, k) => {
      if (this.near(p, DRAWN)) crowd.add(p.dress, "Idle", (time * 0.4 + k * 0.37) % 1 < 0.5 ? 0 : 0.5, p.x, p.y, p.z, p.look + Math.sin(time * 0.5 + k) * 0.4, s);
    });
  }

  /** Each thing to take: a ring of its colour and what it is made of. */
  private targets(): void {
    const { heist } = this;
    for (const t of heist.targets) {
      if (!t.ready || t.kind === "vault" || heist.hidden.has(jobOf(t)) || !this.near(t)) continue;
      this.ring(t.x, t.y, t.z, 0.52, 14, 0.08, TINTS[t.kind]);
      this.prop(t);
    }
  }
  private prop(t: Target): void {
    const { solid, bright } = this, c = (hex: string) => this.color(hex), { x, y, z, part } = t;
    if (part === "window") {
      solid.add(x, y, z + 0.3, 0.07, 0.6, c("#6b4a30")), solid.add(x, y, z + 0.72, 0.4, 0.34, c("#6b4a30"));
      if (t.shut) solid.add(x, y, z + 0.72, 0.44, 0.26, c("#3a2a1e")), solid.add(x, y, z + 0.72, 0.46, 0.03, c("#c99a5a"));
      else bright.add(x, y, z + 0.72, 0.43, 0.24, c(t.someone ? "#ffe27a" : "#8fd8ff"), 0);
    } else if (part === "till") {
      solid.add(x, y, z + 0.18, 0.46, 0.36, c("#8a5a3a"), 0.3), solid.add(x, y, z + 0.39, 0.52, 0.06, c("#c99a5a"), 0.3);
      for (let i = 0; i < 3; i++) bright.add(x + (i - 1) * 0.12, y, z + 0.47, 0.09, 0.05, c(GOLD), i);
    } else if (part === "cellar") {
      solid.add(x, y, z + 0.04, 0.6, 0.07, c("#2a2018"), 0.2), solid.add(x + 0.18, y - 0.18, z + 0.24, 0.26, 0.4, c("#7a3a4a"), 0.5), solid.add(x + 0.18, y - 0.18, z + 0.3, 0.28, 0.05, c("#3a3f4a"), 0.5);
    } else if (part === "shed") {
      solid.add(x, y, z + 0.24, 0.54, 0.48, c("#a58456"), 0.2), solid.add(x, y, z + 0.53, 0.66, 0.1, c("#7a2c2c"), 0.2), solid.add(x, y, z + 0.63, 0.4, 0.1, c("#7a2c2c"), 0.2);
    } else if (part === "market") {
      solid.add(x, y, z + 0.14, 0.56, 0.24, c("#b98a4e"), 0.4);
      for (let i = 0; i < 6; i++) bright.add(x + Math.cos(i) * 0.17, y + Math.sin(i) * 0.17, z + 0.32 + (i % 2) * 0.07, 0.13, 0.09, c(i % 2 ? GOLD : "#ff8a2e"), i);
    } else if (part === "showcase") {
      solid.add(x, y, z + 0.22, 0.5, 0.44, c("#3a2a4a")), this.smoke.add(x, y, z + 0.66, 0.46, 0.42, c("#bfe8ff"));
      bright.add(x, y, z + 0.64, 0.17, 0.17, c("#7af0ff"), 0.8);
    } else if (t.kind === "crate") solid.add(x, y, z + 0.2, 0.44, 0.38, c("#b98a4e"), 0.5), solid.add(x, y, z + 0.2, 0.46, 0.07, c("#6b4a30"), 0.5);
    else if (t.kind === "safe") solid.add(x, y, z + 0.22, 0.38, 0.44, c("#3a3f4a"), 0.2), solid.add(x + 0.2, y + 0.04, z + 0.25, 0.05, 0.12, c(GOLD), 0.2);
    else if (t.kind === "loot") for (let i = 0; i < 7; i++) bright.add(x + Math.cos(i * 2.4) * 0.22, y + Math.sin(i * 2.4) * 0.22, z + 0.1 + (i % 3) * 0.09, 0.17, 0.12, c(GOLD), i);
    else if (t.kind === "burn") solid.add(x, y, z + 0.25, 0.34, 0.5, c("#8a3a28")), solid.add(x, y, z + 0.52, 0.38, 0.06, c("#3a3f4a"));
    // a home: its mat, and a lit window when somebody is in
    else {
      solid.add(x, y, z + 0.03, 0.46, 0.04, c("#8a5a3a"));
      if (t.someone) bright.add(x, y, z + 0.95, 0.26, 0.26, c("#ffe27a"), 0);
    }
  }

  private places(): void {
    const { heist, solid, bright } = this, { time, hero } = heist, ground = heist.people.ground;
    const wood = this.color("#6b4a30"), dark = this.color("#3a3f4a"), gold = this.color(GOLD);
    // the stashes: a flag, sacks, a green ring
    for (const p of heist.stashes) {
      if (!this.near(p, 30)) continue;
      const z = ground(p.x, p.y), px = p.x - 0.75, py = p.y - 0.45;
      solid.add(px, py, z + 0.8, 0.09, 1.6, wood);
      for (let i = 0; i < 4; i++) solid.add(px + 0.12 + i * 0.13, py, z + 1.4 + 0.04 * Math.sin(time * 5 - i), 0.13, 0.34, this.color("#46c46a"));
      solid.add(px + 0.35, py - 0.1, z + 0.14, 0.34, 0.28, this.color("#8a6a42"), 0.4), solid.add(px + 0.1, py + 0.35, z + 0.12, 0.28, 0.24, this.color("#a58456"), 1);
      this.ring(p.x, p.y, z, 1.1, 24, heist.carried ? 0.11 : 0.07, "#6fd06a");
    }
    // the bushes one hides in
    heist.hides.forEach((p, k) => {
      if (!this.near(p)) return;
      const h = ground(p.x, p.y), inside = hero.hidden && Math.hypot(p.x - hero.x, p.y - hero.y) < 1.6;
      for (const [u, v, w, t] of [[-0.42, -0.2, 0.34, 0.45], [0.4, -0.28, 0.3, 0.38], [-0.28, 0.38, 0.3, 0.5], [0.36, 0.3, 0.36, 0.55], [0, -0.45, 0.24, 0.3]]) {
        solid.add(p.x + u, p.y + v, h + t / 2, w, t, this.color(k % 2 ? "#3f7a3a" : "#4c8a3f"), k), solid.add(p.x + u, p.y + v, h + t + 0.06, w * 0.6, 0.12, this.color("#6aa84f"), k + 1);
      }
      if (heist.wanted || inside) this.ring(p.x, p.y, h, 0.75, 14, 0.09, "#9dffb4");
    });
    // the great vault: closed before its block; open, it shines
    const v = heist.vault.door, vz = ground(v.x, v.y), waits = heist.targets.some((t) => t.kind === "vault" && t.ready);
    if (hero.carries === "vault" || heist.over === "won") return;
    solid.add(v.x, v.y, vz + 0.4, 0.62, 0.8, this.color("#7d8494")), solid.add(v.x, v.y, vz + 0.83, 0.68, 0.07, dark);
    solid.add(v.x + 0.32, v.y, vz + 0.45, 0.06, 0.2, gold), solid.add(v.x, v.y + 0.32, vz + 0.45, 0.06, 0.2, gold);
    if (!waits) return;
    this.ring(v.x, v.y, vz, 0.85, 18, 0.13, GOLD, 1, time), this.ring(v.x, v.y, vz, 1.25, 26, 0.09, GOLD, 1, -time);
    for (let i = 0; i < 5; i++) { const u = (time * 0.6 + i / 5) % 1; bright.add(v.x + Math.cos(i * 2.4) * 0.3, v.y + Math.sin(i * 2.4) * 0.3, vz + 0.8 + u, 0.1 * (1 - u) + 0.02, 0.1, gold, i + time); }
  }

  /** What the law, the gangs and the passers-by about see: the cones of a mission, fed with those nearest the hero. */
  private sights(): void {
    const { heist } = this, { scale, hero } = heist, grid = heist.grand.made.grid, wide = heist.wide * (1 + N.loaded * heist.load);
    const far = (a: Actor) => Math.hypot(a.x - hero.x, a.y - hero.y), folk = (a: Actor) => a.kind === "walker" || disguised(a);
    const nearest = (all: Actor[]) => all.sort((a, b) => far(a) - far(b));
    const cone = (a: Actor, kind: Kind, color: string, faint: number, heat: number, mood: string) => ({
      x: a.x, y: a.y, z: a.z, look: a.look, reach: N.sight[kind][0] * wide * scale, asleep: false, faint,
      sense: { open: N.sight[kind][1], sees: true, near: 1, color }, mood, heat,
    });
    const up = heist.cones ? heist.actors.filter((a) => a.state !== "down" && this.near(a)) : [];
    const law = nearest(up.filter((a) => !folk(a))).slice(0, SIGHTS).map((a) =>
      cone(a, a.kind, EYES[a.kind] ?? ORANGE, 1, a.gauge, a.state === "chase" ? "chase" : a.state === "look" || a.gauge > 0 ? "curious" : "calm"));
    const people = heist.has("ghost") ? [] : [...up.filter((a) => !!a.doubt), ...nearest(up.filter((a) => folk(a) && !a.doubt && this.near(a, FOLK))).slice(0, FOLKS)].map((a) => {
      const saw = a.doubt === "shout" || a.doubt === "fetch", doubts = !saw && (!!a.doubt || a.gauge > 0.02);
      // (its own colour, never the heat of the law)
      return cone(a, "walker", saw ? RED : doubts ? ORANGE : CALM, saw ? 1 : doubts ? 0.85 : 0.42, 0, "calm");
    });
    const keepers = [...law, ...people];
    type K = typeof keepers[number];
    this.cones.draw({ keepers, reach: (k: K) => k.reach, eye: (k: K) => k.z + LOW, beam: (k: K, a: number, reach: number) => beam(grid, k, k.z + EYE, a, reach) } as unknown as Watch, 1);
    this.witnesses();
  }
  /** Who saw: the ring of its shout, and over the one who runs for a gendarme a mark one sees from afar. */
  private witnesses(): void {
    const { heist, solid, bright } = this, { scale: s } = heist;
    for (const a of heist.actors) {
      if (!a.doubt || !this.near(a, DRAWN)) continue;
      if (a.doubt === "stare") { this.ring(a.x, a.y, a.z, 0.45 * s, 12, 0.08, ORANGE); continue; }
      this.ring(a.x, a.y, a.z, 0.55 * s, 16, 0.13, RED);
      if (a.doubt === "shout") this.ring(a.x, a.y, a.z + 0.02, Math.min(1, (a.since ?? 0) / N.witness.shout) * N.witness.ring * s, 60, 0.11, "#ffe9a8");
      else solid.add(a.x, a.y, a.z + (TALL + 0.62) * s, 0.14, 0.3, this.color(RED), a.look), bright.add(a.x, a.y, a.z + (TALL + 0.36) * s, 0.14, 0.1, this.color(RED), a.look);
    }
  }

  /** What lies about the hero: what it carries, the ring of a lasting gesture, of a hold, the noise of its run, what flies. */
  private hero(): void {
    const { heist, solid, smoke } = this, { hero, time, scale: s, button, shot } = heist, c = Math.cos(hero.look), n = Math.sin(hero.look), z = hero.z;
    const at = (ahead: number) => [hero.x + c * ahead * s, hero.y + n * ahead * s] as const;
    if (hero.carries === "vault") { const [x, y] = at(-0.26); solid.add(x, y, z + 0.52 * s, 0.4 * s, 0.42 * s, this.color("#c9a54a"), hero.look), solid.add(x, y, z + 0.78 * s, 0.2 * s, 0.14 * s, this.color("#8a6a2a"), hero.look); }
    // (the sack on its back grows with what it holds)
    else if (heist.load > 0) { const [x, y] = at(-0.19), k = 0.14 + 0.24 * heist.load; solid.add(x, y, z + 0.44 * s, k * s, k * s, this.color("#8a6a42"), hero.look), solid.add(x, y, z + (0.45 + k / 2) * s, 0.09 * s, 0.07 * s, this.color("#d9b05a"), hero.look); }
    if (button.progress > 0 && !heist.lock) this.ring(hero.x, hero.y, z + 0.02, 0.7 * s, 32, 0.15, "#ffe14d", button.progress, -Math.PI / 2);
    // lost in the crowd: two calm rings; a commotion in it: red ones that burst
    if (hero.covered) this.ring(hero.x, hero.y, z + 0.03, 0.62 * s, 22, 0.12, GREEN);
    else if (hero.commotion > 0 && heist.rank > 1 && heist.crowds.some((o) => Math.hypot(o.x - hero.x, o.y - hero.y) < o.radius + s)) this.ring(hero.x, hero.y, z + 0.04, 0.62 * s, 22, 0.1, RED);
    if (hero.held > 0) this.ring(hero.x, hero.y, z + 0.05, (0.9 - 0.35 * hero.held) * s, 36, 0.18, RED, Math.min(1, 0.15 + hero.held), time * 4);
    if (hero.dashing) for (let i = 1; i < 6; i++) { const [x, y] = at(-i * 0.28); smoke.add(x, y, z + 0.4 * s, 0.34 - i * 0.04, 0.3 - i * 0.04, this.color("#eaf6ff"), hero.look); }
    if (hero.running && hero.moves && !heist.has("silent") && !hero.dashing) {
      this.ring(hero.x, hero.y, z, N.noise * s, 30, 0.035, "#eaf6ff");
    }
    if (!shot) return;
    const t = shot.age / 0.45, { from, to } = shot, tz = heist.people.ground(to.x, to.y), fz = heist.people.ground(from.x, from.y);
    if (t < 1) solid.add(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, fz + 0.5 + (tz - fz) * t + 2.4 * t * (1 - t), 0.15, 0.15, this.color("#eaf6ff"), t * 12);
  }

  private burns(): void {
    const { heist, bright, smoke } = this, { fire, time } = heist, grid = heist.grand.made.grid;
    if (!fire) return;
    const { cells, top } = fire.block, step = Math.max(1, Math.ceil(cells.length / 24));
    for (let i = 0; i < cells.length; i += step) {
      const p = middle(grid, cells[i]), z = heist.people.ground(p.x, p.y) + top;
      for (let k = 0; k < 4; k++) {
        const u = (time * (1.1 + k * 0.17) + i * 0.31 + k * 0.29) % 1;
        bright.add(p.x + Math.sin(i + k * 2.1) * 0.3, p.y + Math.cos(i * 1.7 + k) * 0.3, z + u * 0.9, 0.34 * (1 - u) + 0.08, 0.3 * (1 - u) + 0.1, this.color(u < 0.3 ? GOLD : u < 0.65 ? "#ff8a2e" : "#e0482a"), k + time);
        smoke.add(p.x + Math.sin(time + i + k) * 0.35, p.y + Math.cos(time * 0.7 + i) * 0.35, z + 1 + u * 2.2, 0.25 + u * 0.55, 0.25 + u * 0.4, this.color("#3a3638"), i + u);
      }
    }
  }

  /** The arrows and the sign to the goal, in the colour of what it is for. */
  private leads(): void {
    const { heist, guide } = this, { goal, hero } = heist;
    if (heist.over || hero.hidden && heist.wanted) return;
    const look: Look = goal.what === "out" ? "heart" : goal.what === "boss" ? "dungeon" : goal.what === "home" ? "haul" : goal.what === "person" ? "feast" : "vault";
    guide.lead(hero, { look, what: goal.what, x: goal.x, y: goal.y, z: goal.z }, heist.time);
  }

  dispose(): void {
    for (const h of this.heads.values()) h.bubble.dispose();
    this.crowd.dispose(), this.cones.dispose(), this.guide.dispose();
    for (const c of [this.solid, this.bright, this.smoke]) c.dispose();
  }
}
