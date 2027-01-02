/**
 * « La Grande Arène » on the screen: the pictures of the games that are awake, made from the classes the night runs, their
 * cubes in one set, their light in one map. One is led to one goal at a time (shared/guide.ts), as in each small game.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Cubes, type Lent } from "../beasts/effects.ts";
import { Herd } from "../beasts/herd.ts";
import { GAME_SIGNS } from "../decks/signs.ts";
import type { ActionId } from "../decks/types.ts";
import { Carnival } from "../feast/draw.ts";
import { Brigade } from "../fire/draw.ts";
import { GIFTS } from "../fire/gifts.ts";
import { Freight } from "../haul/draw.ts";
import { Patrol } from "../stealth/draw.ts";
import { FINE } from "../stealth/light.ts";
import { Guide } from "../shared/guide.ts";
import { facing } from "../shared/facing.ts";
import type { Contest } from "./contest.ts";
import { mergeLight } from "./light.ts";
import { drawVault } from "./vaultDraw.ts";

/** Tiles: the goals of the other games have a small sign from there; a bonus at a block. */
const NEAR = 16, BY = 7;
/** More time, a larger tank: as in the small games. */
const HELPS: Record<string, { color: THREE.Color; sign: string[] }> = {
  time: { color: new THREE.Color("#ffc94a"), sign: ["#######", ".#####.", "..###..", "...#...", "..#.#..", ".#####.", "#######"] },
  water: { color: new THREE.Color(GIFTS.tank.color), sign: GIFTS.tank.sign },
};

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
  private guide: Guide;
  private games: Drawn[] = [];
  /** The picture of the guards, made anew when one more arrives. */
  private patrol: { drawn: Patrol; guards: number; born: number } | null = null;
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
    this.guide = new Guide(grand.made.grid, contest.ground);
    // (what helps the hero is drawn by it, with no dungeon too)
    this.games.push(new Herd(grand.dungeon.fought, level, arena, own));
    if (awake.mission) {
      const drawn = new Patrol(watch, born, own);
      this.patrol = { drawn, guards: watch.keepers.length, born };
      this.games.push(drawn), this.lamps = watch.light.data;
    }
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
    this.group.add(...this.games.map((g) => g.group), own.solid.mesh, own.bright.mesh, own.smoke.mesh, own.beacons.mesh, this.guide.group);
    this.merge();
  }

  draw(clock: number): void {
    const cubes = Object.values(this.own) as Cubes[];
    this.joins();
    for (const c of cubes) c.start();
    for (const g of this.games) g.draw(clock);
    this.helps(), drawVault(this.contest, this.own, this.colors), this.leads();
    for (const c of cubes) c.end();
    // (the fire has just laid its marks anew)
    if (this.mud) {
      const m = this.marks!.image.data as unknown as Uint8Array;
      for (const i of this.mud.cells) m[i] = Math.max(m[i], this.mud.from[i]), m[i + 2] = Math.max(m[i + 2], this.mud.from[i + 2]);
    }
    this.merge();
  }

  private joins(): void {
    const { patrol, contest: { watch } } = this;
    if (!patrol || watch.keepers.length === patrol.guards) return;
    const drawn = new Patrol(watch, patrol.born, this.own);
    this.group.remove(patrol.drawn.group), this.group.add(drawn.group), patrol.drawn.dispose();
    this.games[this.games.indexOf(patrol.drawn)] = drawn;
    this.patrol = { drawn, guards: watch.keepers.length, born: patrol.born };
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

  /** Where one is led, and over the nearest thing to do of each other game a small sign: no more than one a game. */
  private leads(): void {
    const { contest: { aim, hero, goals, time, over }, guide } = this;
    guide.start();
    if (!over) for (const look of new Set(goals.map((g) => g.look))) {
      if (look === aim?.look) continue;
      const near = goals.flatMap((g) => g.look === look && g.target ? [{ ...g.target, d: Math.hypot(g.target.x - hero.x, g.target.y - hero.y) }] : []).sort((a, b) => a.d - b.d)[0];
      if (near && near.d < NEAR) guide.sign({ look, what: near.what, x: near.x, y: near.y, z: near.z }, time);
    }
    if (aim && !over) guide.lead(hero, aim, time);
    guide.end();
  }

  /** At a block near the hero that has more time or a larger tank: to be had by going there. */
  private helps(): void {
    const { contest: c, own } = this;
    for (const block of c.grand.blocks) {
      const { x, y } = block.door;
      if (c.night.gone.has(block.lot) || Math.hypot(x - c.hero.x, y - c.hero.y) > BY) continue;
      const what = block.does.find((e) => e.id === "helps" && (e.what === "time" ? !c.night.timed.has(block.lot) : e.what === "water" && c.awake.fire && c.blaze.hero!.holds < 2))?.what;
      if (!what) continue;
      const { color, sign } = HELPS[what], a = Math.atan2(facing.y, facing.x) + Math.sin(c.time * 1.6) * 0.4, cell = 0.095, z = c.ground(x, y) + 0.5 + 0.07 * Math.sin(c.time * 3);
      sign.forEach((row, v) => [...row].forEach((on, u) => on === "#" && own.solid.add(x + Math.cos(a) * (u - 3) * cell, y + Math.sin(a) * (u - 3) * cell, z + (6 - v) * cell, cell, cell, color, a)));
    }
  }

  dispose(): void {
    for (const g of this.games) g.dispose();
    for (const c of Object.values(this.own) as Cubes[]) c.dispose();
    this.light.dispose(), this.guide.dispose();
  }
}
