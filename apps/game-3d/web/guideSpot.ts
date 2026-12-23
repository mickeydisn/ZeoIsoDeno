/// <reference lib="dom" />
/** Where the thing the tutorial speaks of is: the place in the world, then on the screen. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { centerOf, tileKey } from "@iso-engine/game/graph.ts";
import { harvestRuleFor } from "@iso-engine/game/rules.ts";
import type { GameState, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import type { Guide } from "../../../libs/web/gameUi/tutorial.ts";
import type { Aiming } from "./aiming.ts";

/** The tiles on the straight way from `a` to `b`. */
export function lineTo(a: Point, b: Point): Point[] {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
  return Array.from({ length: n }, (_, i) => ({ x: Math.floor(a.x + (b.x + 0.5 - a.x) * (i + 1) / (n + 1)), y: Math.floor(a.y + (b.y + 0.5 - a.y) * (i + 1) / (n + 1)) }));
}

/** Whether a building stands within 2 tiles of (x, y). */
export const hidden = (s: GameState, x: number, y: number): boolean => s.placed.some((p) => p.cells.some((c) => Math.abs(c.x - x) <= 2 && Math.abs(c.y - y) <= 2));

export class GuideSpot {
  private world: Scene3D["world"];
  /** The nearest source of what is asked for, looked for once a second. */
  private source: { item: string; at: number; tile: Point | null } | null = null;

  constructor(private scene: Scene3D, private canvas: HTMLCanvasElement, private aiming: Aiming) {
    this.world = scene.world;
  }

  /** Where the thing the tutorial speaks of is on the screen (above it), or null. */
  of(g: Guide, s: GameState, rules: Rules, view?: WorldView): { x: number; y: number; width: number; height: number } | null {
    let at: Point | null = null, up = 1.4;
    if (g.place !== undefined) {
      const p = s.placed.find((q) => q.id === g.place), c = p && centerOf(p);
      // the middle of the site, where its drawing stands (tile (x, y) covers [x, x + 1])
      at = c ? { x: c.x + 0.5, y: c.y + 0.5 } : null;
    } else if (g.item) {
      const now = performance.now();
      const wanted = `${g.item}|${g.group ?? 1}`;
      if (!this.source || this.source.item !== wanted || now - this.source.at > 1000) {
        // a grove first; with none around, the nearest one all the same
        this.source = { item: wanted, at: now, tile: this.nearestSource(g.item, s, rules, view, g.group) ?? this.farGrove(g.item, s, rules, view, g.group) ?? this.nearestSource(g.item, s, rules, view) };
      }
      const t = this.source.tile, plant = t && this.world.plantAt(t.x, t.y);
      if (plant) {
        const p = this.aiming.placeOf(plant);
        at = { x: p.x, y: p.z };
        up = Math.min(2.4, plant.height + 0.4);
      // none close by: the arrow still shows the way, from the map itself
      } else at = this.spotOf(g.item, s, rules, view);
    }
    return at ? this.screen(at, up) : null;
  }

  /** A point of the ground on the screen. */
  screen(at: Point, up = 1.4): { x: number; y: number; width: number; height: number } {
    const cam = this.scene.camera, v = new THREE.Vector3(at.x, (this.world.groundAt(at.x, at.y)?.y ?? 0) + up, at.y).project(cam);
    const r = this.canvas.getBoundingClientRect(), side = v.z > 1 ? -1 : 1; // behind the camera (on foot): the other way
    return { x: ((side * v.x + 1) / 2) * r.width, y: ((1 - side * v.y) / 2) * r.height, width: r.width, height: r.height };
  }

  /** Where the nearest source of `item` stands, for the camera. */
  spotOf(item: string, s: GameState, rules: Rules, view?: WorldView): Point | null {
    let t = this.nearestSource(item, s, rules, view);
    if (!t && s.player) {
      // farther than the chunks looked at: the map itself
      const me = s.player, far = (view?.near?.(me.x, me.y, 250) ?? []).filter((p) => harvestRuleFor(rules, p.sheet, p.label)?.gives?.id === item && !(tileKey(p.x, p.y) in s.harvested));
      far.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
      t = far[0] ?? null;
      if (t && !this.world.plantAt(t.x, t.y)) return { x: t.x + 0.5 + this.world.tileShift / 2, y: t.y + 0.5 + this.world.tileShift / 2 };
    }
    const plant = t && this.world.plantAt(t.x, t.y);
    if (!plant) return null;
    const p = this.aiming.placeOf(plant);
    return { x: p.x, y: p.z };
  }

  /** A grove farther than the chunks looked at (the map itself), when none is close. */
  private farGrove(item: string, s: GameState, rules: Rules, view?: WorldView, group = 1): Point | null {
    const me = s.player;
    if (!me || group < 2) return null;
    const all = (view?.near?.(me.x, me.y, 200) ?? []).filter((p) => harvestRuleFor(rules, p.sheet, p.label)?.gives?.id === item && !(tileKey(p.x, p.y) in s.harvested));
    all.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    return all.find((a) => all.filter((b) => Math.abs(a.x - b.x) <= 4 && Math.abs(a.y - b.y) <= 4).length >= group) ?? null;
  }

  /** How many plants giving `item` stand within 4 tiles of (x, y). */
  private around(item: string, x: number, y: number, rules: Rules): number {
    let n = 0;
    for (let dx = -4; dx <= 4; dx++) {
      for (let dy = -4; dy <= 4; dy++) {
        const p = this.world.plantAt(x + dx, y + dy);
        if (p && harvestRuleFor(rules, p.sheet, p.label)?.gives?.id === item) n++;
      }
    }
    return n;
  }

  /** The tile of the nearest plant or rock that gives `item`, within 40 tiles of the player. */
  private nearestSource(item: string, s: GameState, rules: Rules, view?: WorldView, group = 1): Point | null {
    const me = s.player;
    if (!me) return null;
    const cx = Math.floor(me.x), cy = Math.floor(me.y);
    let best: Point | null = null, bestD = Infinity;
    for (let r = 0; r <= 40 && r <= bestD + 1; r++) {
      for (let i = -r; i <= r; i++) {
        for (const [dx, dy] of [[i, -r], [i, r], [-r, i], [r, i]]) {
          const x = cx + dx, y = cy + dy, d = Math.hypot(x + 0.5 - me.x, y + 0.5 - me.y);
          if (d >= bestD || tileKey(x, y) in s.harvested) continue;
          const p = this.world.plantAt(x, y);
          if (!p || harvestRuleFor(rules, p.sheet, p.label)?.gives?.id !== item) continue;
          // a building right beside would hide it: the click would open the building
          if (hidden(s, x, y)) continue;
          // never send the player into the river: what is across water is passed over
          if (view?.water?.(lineTo(me, { x, y })).length) continue;
          if (group > 1 && this.around(item, x, y, rules) < group) continue;
          best = { x, y };
          bestD = d;
        }
      }
    }
    return best;
  }
}
