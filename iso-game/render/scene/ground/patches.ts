import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import type { SceneMark } from "@iso-game/protocol/scene.ts";
import type { SceneLand } from "./land.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { sidesOf } from "../marks.ts";

/**
 * Where the land's picture is mended round the sprites drawn over it (spritePass.ts): what stands before a sprite is
 * drawn again inside the sprite's own rectangle only. Drawn whole, it would cover its neighbours, which are not. Pure.
 */

/** Whole px of the canvas; `r` and `b` are outside. */
export interface Patch {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** The parts of `of` inside `patches`, none over another: a soft edge drawn twice would darken. */
export function inside(of: Patch, patches: readonly Patch[]): Patch[] {
  const cut = patches.map((p) => ({ l: Math.max(p.l, of.l), t: Math.max(p.t, of.t), r: Math.min(p.r, of.r), b: Math.min(p.b, of.b) })).filter((p) => p.r > p.l && p.b > p.t);
  if (cut.length < 2) return cut;
  const xs = [...new Set(cut.flatMap((p) => [p.l, p.r]))].sort((a, b) => a - b), out: Patch[] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const l = xs[i], r = xs[i + 1];
    let last: Patch | null = null;
    for (const p of cut.filter((p) => p.l <= l && p.r >= r).sort((a, b) => a.t - b.t)) {
      if (last && p.t <= last.b) last.b = Math.max(last.b, p.b);
      else out.push(last = { l, t: p.t, r, b: p.b });
    }
  }
  return out;
}

/** The part of the canvas the marks lying on the ground touch (marks.ts, `under`); null: none is seen. */
export function lyingPart(screen: SceneScreen, land: Pick<SceneLand, "level">, marks: Iterable<SceneMark>): Patch | null {
  const p = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity }, q = screen.zoom;
  const add = ([x, y]: [number, number], side: number, up: number) => {
    p.l = Math.min(p.l, x - side), p.r = Math.max(p.r, x + side), p.t = Math.min(p.t, y - up), p.b = Math.max(p.b, y + up);
  };
  // with room for its edge
  const tile = (x: number, y: number) => add(screen.at(x + .5, y + .5, land.level(x, y)), SX * q + 4, SY * q + 4);
  for (const m of marks) {
    if (m.shape === "tiles") for (const [x, y] of m.rim ? sidesOf(m.tiles) : m.tiles) tile(x, y);
    else if (m.shape === "ghost") for (let i = 0; i < m.w * m.h; i++) tile(m.x + i % m.w, m.y + Math.floor(i / m.w));
    else if (m.shape === "radius") add(screen.at(m.x, m.y, land.level(Math.floor(m.x), Math.floor(m.y))), m.r * SX * Math.SQRT2 * q + 4, m.r * SY * Math.SQRT2 * q + 4);
    // its line and its arrow are wide
    else if (m.shape === "route") for (const [x, y] of m.tiles) add(screen.at(x + .5, y + .5, land.level(Math.round(x), Math.round(y))), 40 * q + 20, 40 * q + 20);
  }
  const l = Math.max(0, Math.floor(p.l)), t = Math.max(0, Math.floor(p.t)), r = Math.min(screen.w, Math.ceil(p.r)), b = Math.min(screen.h, Math.ceil(p.b));
  return r > l && b > t ? { l, t, r, b } : null;
}
