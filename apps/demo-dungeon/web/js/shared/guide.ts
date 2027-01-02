/**
 * What leads the player, the same in the five games and in « La Grande Arène » (ARENAS.md 4): arrows that run on the ground
 * along the real way, and a sign over the place. Each game has one colour and one shape of arrow, so that one knows in
 * the great arena whose goal it is from what one learnt in the small game.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Cubes } from "../beasts/effects.ts";
import { FAR, type Field, fieldTo, follow, middle, tileAt } from "../beasts/field.ts";
import { GAME_SIGNS } from "../decks/signs.ts";
import type { ActionId } from "../decks/types.ts";
import type { Grid } from "../walk.ts";
import { facing } from "./facing.ts";

/** Whose goal it is: a game; the great vault; a heart, when life is low. */
export type Look = ActionId | "vault" | "heart";
/** What one does there, when it is not the main thing of the game. */
export type What = "boss" | "out" | "water" | "person" | "take" | "put" | "fix" | "home";
export interface Sought { look: Look; what?: What; x: number; y: number; /** What it lies on, or the top of what burns there. */ z: number }

const WATER = "#8fd8ff";
export const LOOKS: Record<Look, string> = { ...Object.fromEntries(Object.entries(GAME_SIGNS).map(([g, s]) => [g, s.color])) as Record<ActionId, string>, vault: "#ffc83a", heart: "#ff6a5d" };
/** The same signs on the page: the names of its glyphs. */
export const GLYPHS: Record<What | "vault" | "heart", string> = { boss: "skull", out: "house", water: "drop", person: "people", take: "take", put: "put", fix: "fix", home: "flag", vault: "lock", heart: "heart" };
export const glyphOf = (look: Look, what?: What): string => what ? GLYPHS[what] : look === "vault" || look === "heart" ? GLYPHS[look] : GAME_SIGNS[look].glyph;

/** The arrows, seen from above, each toward the right. */
const ARROWS: Record<Look, string[]> = {
  dungeon: ["...#..", "....#.", "######", "....#.", "...#.."],
  mission: ["#....", ".##..", "..###", ".##..", "#...."],
  fire: ["##...", "####.", "#####", "####.", "##..."],
  haul: ["#..#..", ".#..#.", "..#..#", ".#..#.", "#..#.."],
  feast: ["..#..", "...#.", "#...#", "...#.", "..#.."],
  vault: ["#.#..", "#..#.", "#...#", "#..#.", "#.#.."],
  heart: [".#.", "###", ".#."],
};
/** The signs, along the screen. */
const SIGNS: Record<ActionId | What | "vault" | "heart", string[]> = {
  dungeon: [".....##", "....##.", "...##..", "#.##...", ".##....", ".###...", "#......"],
  mission: ["..###..", ".#...#.", "#..#..#", "#.###.#", "#..#..#", ".#...#.", "..###.."],
  fire: ["...#...", "..##...", "..###..", ".####.#", "#######", "##..###", ".#...#."],
  haul: ["..###..", "#######", "..###..", "##...##", "###.###", "###.###", ".##.##."],
  feast: ["..#####", "..#...#", "..#...#", "..#...#", ".##..##", "###.###", ".#...#."],
  boss: [".#####.", "#######", "#..#..#", "#..#..#", "#######", ".#####.", ".#.#.#."],
  out: ["...#...", "..###..", ".#####.", "#######", ".##.##.", ".##.##.", ".##.##."],
  water: ["...#...", "..###..", "..###..", ".#####.", "#######", "#######", ".#####."],
  person: ["..###..", "..###..", "..###..", ".......", ".#####.", "#######", "#######"],
  take: ["...#...", "..###..", ".#####.", "...#...", "#..#..#", "#.....#", "#######"],
  put: ["...#...", "...#...", ".#####.", "..###..", "#..#..#", "#.....#", "#######"],
  fix: ["....##.", "...##..", "..##...", ".#####.", "...##..", "..##...", ".##...."],
  home: ["##.....", "#####..", "#######", "#####..", "##.....", "#......", "#......"],
  vault: ["..###..", ".#...#.", ".#...#.", "#######", "###.###", "###.###", "#######"],
  heart: [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."],
};
const colorOf = ({ look, what }: Pick<Sought, "look" | "what">) => what === "water" ? WATER : LOOKS[look];

/** Tiles: a square of an arrow; from one arrow to the next, and from the hero to the first. */
const CELL = 0.17, EACH = 1.7, FIRST = 0.8;
/** Arrows at once; tiles a second they run; seconds between two looks for the way; tiles from the place where none is wanted. */
const ARROWS_AT_ONCE = 8, RUN = 2.5, LOOKS_EACH = 0.2, THERE = 2.2;
/** Tiles between two points of the way. */
const POINT = 0.5;
const DARK = new THREE.Color("#17151f"), WHITE = new THREE.Color("#ffffff");
type At = { x: number; y: number };

export class Guide {
  readonly group = new THREE.Group();
  private low = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.92, depthWrite: false }), 700);
  /** Seen through all. */
  private over = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }), 1400);
  private named = new Map<string, THREE.Color>();
  private way: At[] = [];
  private field: { to: number; way: Field } | null = null;
  private looked = -9;
  private led = "";
  /** A place without a way: not looked for each time. */
  private lost = { to: -1, tries: 0 };

  constructor(private grid: Grid, private ground: (x: number, y: number) => number) {
    this.low.mesh.renderOrder = 3, this.over.mesh.renderOrder = 9;
    this.group.add(this.low.mesh, this.over.mesh);
  }
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }
  start(): void {
    this.low.start(), this.over.start();
  }
  end(): void {
    this.low.end(), this.over.end();
  }

  /** The points of the way from there, to the nearest tile about the place one can walk to; none: there is no way. */
  wayTo(from: At, to: At): At[] {
    const { grid } = this, here = tileAt(grid, from.x, from.y), goal = tileAt(grid, to.x, to.y);
    if (here < 0 || goal < 0) return [];
    if (this.field?.to !== goal || this.field.way[here] >= FAR) {
      if (this.lost.to === goal && this.lost.tries++ % 8) return [];
      const about: { x: number; y: number; d: number }[] = [];
      for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) {
        const i = tileAt(grid, to.x + dx, to.y + dy);
        if (i >= 0 && !grid.solid[i]) { const p = middle(grid, i); about.push({ ...p, d: Math.hypot(p.x - to.x, p.y - to.y) }); }
      }
      // (what burns is a wall: one goes to a tile beside it, on this side of it if two are as near)
      about.sort((a, b) => a.d - b.d + 0.05 * (Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y)));
      this.field = null;
      for (const p of about.slice(0, 6)) {
        const way = fieldTo(grid, p.x, p.y);
        if (way[here] < FAR) { this.field = { to: goal, way }; break; }
      }
      if (!this.field) return this.lost = { to: goal, tries: 1 }, [];
    }
    const all: At[] = [];
    let { x, y } = from;
    for (let n = 0; n < 60; n++) {
      const next = follow(grid, this.field.way, x, y);
      if (!next) break;
      const d = Math.hypot(next.x - x, next.y - y), k = Math.min(1, POINT / Math.max(d, 0.01));
      x += (next.x - x) * k, y += (next.y - y) * k, all.push({ x, y });
    }
    // (rounder than from tile to tile)
    return all.map((p, i) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)]; return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 }; });
  }

  /** The arrows from the feet of the hero to there, and the large sign over it. */
  lead(hero: At, to: Sought, time: number): void {
    const { low, over } = this, far = Math.hypot(to.x - hero.x, to.y - hero.y), color = this.color(LOOKS[to.look]);
    this.sign(to, time, true);
    if (far < THERE) return void (this.way = []);
    const led = `${to.look} ${tileAt(this.grid, to.x, to.y)}`;
    if (Math.abs(time - this.looked) > (led === this.led ? LOOKS_EACH : LOOKS_EACH / 2)) this.looked = time, this.led = led, this.way = this.wayTo(hero, to);
    const { way } = this, rows = ARROWS[to.look], wide = rows[0].length;
    for (let n = 0; n < ARROWS_AT_ONCE; n++) {
      const i = (FIRST + time * RUN % EACH + n * EACH) / POINT, k = Math.floor(i);
      if (k >= way.length - 2) break;
      const p = way[k], q = way[k + 1], u = i - k, a = Math.atan2(q.y - p.y, q.x - p.x), c = Math.cos(a), s = Math.sin(a), x = p.x + (q.x - p.x) * u, y = p.y + (q.y - p.y) * u, z = this.ground(x, y) + 0.1;
      // it comes and goes small
      const size = CELL * Math.min(1, (i * POINT - FIRST) / 1 + 0.35, (ARROWS_AT_ONCE * EACH + FIRST - i * POINT) / 3, (way.length - i) * POINT / 1.5);
      rows.forEach((row, v) => [...row].forEach((on, f) => {
        if (on !== "#") return;
        const along = (f - (wide - 1) / 2) * size, aside = (v - 2) * size, px = x + c * along - s * aside, py = y + s * along + c * aside;
        low.add(px, py, z, size, 0.06, color, a), over.add(px, py, z, size * 0.5, 0.04, color, a);
      }));
    }
  }

  /** The sign of a place over it, with a point toward it; `large`: the one that is led to, with a ring on the ground. */
  sign(to: Sought, time: number, large = false): void {
    const { over } = this, { x, y } = to, rows = SIGNS[to.what ?? to.look], size = large ? 0.15 : 0.095, hex = colorOf(to), color = this.color(hex), z = to.z + (large ? 1.75 : 1.5) + 0.1 * Math.sin(time * 4);
    const put = (u: number, v: number, w: number, c: THREE.Color) => over.add(x + u * size * facing.x, y + u * size * facing.y, z + v * size, w * size, w * size, c, Math.atan2(facing.y, facing.x));
    const dots: [number, number][] = [[0, -2.4], ...rows.flatMap((row, j) => [...row].flatMap((on, i): [number, number][] => on === "#" ? [[i - 3, 6 - j]] : []))];
    if (large) dots.push([-1, -1.4], [0, -1.4], [1, -1.4]);
    for (const [u, v] of dots) put(u, v, 1.9, DARK);
    for (const [u, v] of dots) put(u, v, 1, v < 0 ? WHITE : color);
    if (!large) return;
    const h = this.ground(x, y) + 0.08;
    for (let i = 0; i < 14; i++) {
      const a = time * 1.5 + i / 14 * 2 * Math.PI, r = 0.95 + 0.08 * Math.sin(time * 5);
      over.add(x + Math.cos(a) * r, y + Math.sin(a) * r, h, 0.16, 0.05, color, a);
    }
  }

  dispose(): void {
    this.low.dispose(), this.over.dispose();
  }
}
