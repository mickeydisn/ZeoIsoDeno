/**
 * « La Grande Arène » on the screen: the pictures of the games that are awake, made from the classes the night runs, their
 * cubes in one set, their light in one map. One arrow only, and a small sign at the blocks where something may begin.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Cubes, type Lent } from "../beasts/effects.ts";
import { Herd } from "../beasts/herd.ts";
import { GAME_SIGNS } from "../decks/signs.ts";
import type { ActionId, EffectId } from "../decks/types.ts";
import { Carnival } from "../feast/draw.ts";
import { Brigade } from "../fire/draw.ts";
import { Freight } from "../haul/draw.ts";
import { Patrol } from "../stealth/draw.ts";
import { FINE } from "../stealth/light.ts";
import type { Contest } from "./contest.ts";
import { mergeLight } from "./light.ts";
import { drawVault } from "./vaultDraw.ts";

/** The colour of a heart, and of a bonus. */
const HEART = new THREE.Color("#ff5a5a"), BONUS = new THREE.Color("#ffc94a");
/** Tiles a sign is seen from. */
const NEAR = 12;
/** What may begin at a block, whose it is, and its sign in small squares. */
const HINTS: [EffectId, ActionId, string[]][] = [
  ["spawn", "dungeon", ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"]],
  ["hides", "feast", [".###.", "#...#", "..##.", ".....", "..#.."]],
  ["spark", "fire", ["..#..", "..##.", ".###.", "#####", ".###."]],
];
const UP = ["..#..", ".###.", "#####", "..#..", "..#.."];
/** The side of one of those squares, tiles; along the screen. */
const DOT = 0.09, SIDE = Math.SQRT1_2;

interface Drawn { group: THREE.Group; draw(clock: number): void; dispose(): void }

export class GrandView {
  readonly group = new THREE.Group();
  /** The one light map of the ground, and what the fire does to it (null: nothing). */
  readonly light: THREE.DataTexture;
  readonly marks: THREE.DataTexture | null;
  private own: Lent = {
    solid: new Cubes(new THREE.MeshLambertMaterial()),
    bright: new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.86, depthWrite: false })),
    smoke: new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.26, depthWrite: false })),
    beacons: new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthTest: false, depthWrite: false })),
  };
  private games: Drawn[] = [];
  private lamps: Uint8Array | null = null;
  private over: THREE.DataTexture[] = [];
  /** The tiles that are muddy, in the marks of the fire. */
  private mud: { from: Uint8Array; cells: number[] } | null = null;
  private lit = -1;
  private colors = new Map<ActionId, THREE.Color>(Object.entries(GAME_SIGNS).map(([g, s]) => [g as ActionId, new THREE.Color(s.color)]));

  /** `born`: when, on the clock of the place, all appears. */
  constructor(readonly contest: Contest, born: number) {
    const { awake, arena, watch, blaze, haul, parade, grand, level } = contest, { own } = this;
    let marks: THREE.DataTexture | null = null;
    // (what helps the hero is drawn by it, with no dungeon too)
    this.games.push(new Herd(grand.dungeon.fought, level, arena, own));
    if (awake.mission) this.games.push(new Patrol(watch, born, own)), this.lamps = watch.light.data;
    if (awake.fire) {
      const brigade = new Brigade(blaze, born, own);
      this.games.push(brigade), this.over.push(brigade.light), marks = brigade.marks;
    }
    if (awake.haul) {
      const freight = new Freight(haul, born, own);
      this.games.push(freight), this.over.push(freight.light);
      if (haul.place.twist === "mud") {
        const from = freight.marks.image.data as unknown as Uint8Array;
        if (marks) this.mud = { from, cells: [...from.keys()].filter((i) => !(i % 4) && from[i]) };
        else marks = freight.marks;
      }
    }
    if (awake.feast) {
      const carnival = new Carnival(parade, born, own);
      this.games.push(carnival), this.over.push(carnival.light);
    }
    this.marks = marks;
    const { w, h } = grand.made.grid, t = this.light = new THREE.DataTexture(new Uint8Array(w * FINE * h * FINE), w * FINE, h * FINE, THREE.LuminanceFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter, t.unpackAlignment = 1;
    own.bright.mesh.renderOrder = 3, own.smoke.mesh.renderOrder = 4, own.beacons.mesh.renderOrder = 8;
    this.group.add(...this.games.map((g) => g.group), own.solid.mesh, own.bright.mesh, own.smoke.mesh, own.beacons.mesh);
    this.merge();
  }

  draw(clock: number): void {
    const cubes = Object.values(this.own) as Cubes[];
    for (const c of cubes) c.start();
    for (const g of this.games) g.draw(clock);
    this.hints(), drawVault(this.contest, this.own, this.colors), this.arrow(), this.beacon();
    for (const c of cubes) c.end();
    // (the fire has just laid its marks anew)
    if (this.mud) {
      const m = this.marks!.image.data as unknown as Uint8Array;
      for (const i of this.mud.cells) m[i] = Math.max(m[i], this.mud.from[i]), m[i + 2] = Math.max(m[i + 2], this.mud.from[i + 2]);
    }
    this.merge();
  }

  /** Only when one of the maps was drawn again. */
  private merge(): void {
    const version = this.over.reduce((n, t) => n + t.version, 0);
    if (version === this.lit) return;
    this.lit = version;
    const { w, h } = this.contest.grand.made.grid;
    mergeLight(this.light.image.data as unknown as Uint8Array, this.lamps, this.over.map((t) => t.image.data as unknown as Uint8Array), w, h, FINE);
    this.light.needsUpdate = true;
  }

  /** At the door of a block near the hero: what may come of it, in the colour of its game. */
  private hints(): void {
    const { contest: c, own } = this;
    for (const block of c.grand.blocks) {
      const { x, y } = block.door;
      if (c.night.gone.has(block.lot) || Math.hypot(x - c.hero.x, y - c.hero.y) > NEAR) continue;
      const all: [THREE.Color, string[]][] = HINTS.filter(([id, game]) => c.awake[game] && block.does.some((e) => e.id === id)).map(([, game, rows]) => [this.colors.get(game)!, rows]), z = c.ground(x, y) + 0.05;
      // (more time, a larger tank: to be had by going there)
      if (block.does.some((e) => e.id === "helps" && (e.what === "time" ? !c.night.timed.has(block.lot) : e.what === "water" && c.awake.fire && c.blaze.hero!.holds < 2))) all.push([BONUS, UP]);
      all.forEach(([color, rows], k) => {
        const along = (k - (all.length - 1) / 2) * DOT * 6;
        rows.forEach((row, v) => [...row].forEach((on, u) => {
          if (on !== "#") return;
          const a = along + (u - 2) * DOT, b = (2 - v) * DOT;
          own.bright.add(x + (a + b) * SIDE, y + (b - a) * SIDE, z, DOT, 0.03, color, Math.PI / 4);
        }));
      });
    }
  }

  /** The one arrow, at the feet of the hero, to the nearest goal. */
  private arrow(): void {
    const { aim, hero, time, over } = this.contest;
    if (!aim || over || Math.hypot(aim.x - hero.x, aim.y - hero.y) < 2.5) return;
    const a = Math.atan2(aim.y - hero.y, aim.x - hero.x), c = Math.cos(a), s = Math.sin(a), beat = 0.08 * Math.sin(time * 6), color = aim.game ? this.colors.get(aim.game)! : HEART;
    for (const [u, v] of [[1.9, 0], [1.7, 0.2], [1.7, -0.2], [1.5, 0.4], [1.5, -0.4], [1.5, 0], [1.3, 0], [1.1, 0]]) {
      this.own.beacons.add(hero.x + c * (u + beat) - s * v, hero.y + s * (u + beat) + c * v, hero.z + 0.14, 0.23, 0.08, color, a);
    }
  }
  /** Over the goal one is led to: a light that one sees from afar, and an arrow that points down at it. */
  private beacon(): void {
    const { aim, time, over } = this.contest;
    if (!aim || over) return;
    const color = aim.game ? this.colors.get(aim.game)! : HEART, low = aim.z + 2.3 + 0.18 * Math.sin(time * 4);
    for (let i = 0; i < 4; i++) this.own.beacons.add(aim.x, aim.y, low + i * 0.16, 0.12 + i * 0.17, 0.16, color, Math.PI / 4);
    for (let i = 0; i < 12; i++) {
      const a = time * 1.5 + i / 12 * 2 * Math.PI;
      this.own.beacons.add(aim.x + Math.cos(a) * 0.95, aim.y + Math.sin(a) * 0.95, aim.z + 0.06, 0.16, 0.05, color, a);
    }
  }

  dispose(): void {
    for (const g of this.games) g.dispose();
    for (const c of Object.values(this.own) as Cubes[]) c.dispose();
    this.light.dispose();
  }
}
