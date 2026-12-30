/** What a thing is for the shadows: from its mask, from its outline, or from the true volume of a plant or a rock. */
import { HEIGHTS, type Mask, MASK_PX } from "@iso-engine/asset/lightMask.ts";
import { columnsOf, VOLUME_PARTS, type Volumes } from "@iso-engine/asset/plantVolume.ts";
import { cellAnchor } from "@iso-engine/iso/cell.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { DIR_TURNS } from "@iso-engine/iso/tileForm.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { Cell } from "../sheets/sheets.ts";
import { DEEP_FOOT, PARTS, type Pillars } from "./tops.ts";

/** Levels of the land in one unit of a model. */
export const UNIT_LEVELS = 3;
/** Levels a thing must rise to throw a shadow. */
const LOW_THING = 1;

/** Of what is taken by its outline: the sun throws the shadow of a crown, the lamps that of a trunk. `up`: px at zoom 1 its foot is above the point it is drawn at. */
export interface Round {
  tops: Pillars;
  crown: Pillars;
  up: number;
}

/** The tops of a mask whose first px is at (`left`, `top`) from the point it is drawn at (zoom 1). */
function pillarsOf(mask: Mask, left: number, top: number): Pillars {
  const best = new Map<string, [number, number, number, number]>(), px = MASK_PX / 2;
  for (let j = 0; j < mask.h; j++) {
    for (let i = 0; i < mask.w; i++) {
      const v = mask.px[j * mask.w + i], up = (v >> 3) / HEIGHTS * UNIT_LEVELS;
      if (!v || up < LOW_THING) continue;
      const across = (left + (i + .5) * px) / SX, deep = (-(top + (j + .5) * px) - up * LEVEL_PX) / SY, x = (deep + across) / 2, y = (deep - across) / 2;
      const key = `${Math.floor(x * PARTS)},${Math.floor(y * PARTS)}`, known = best.get(key);
      if (!known || known[3] < up) best.set(key, [(Math.floor(x * PARTS) + .5) / PARTS, (Math.floor(y * PARTS) + .5) / PARTS, -DEEP_FOOT, up]);
    }
  }
  return { wide: 1 / PARTS, at: Float32Array.from([...best.values()].flat()) };
}

/**
 * Someone, a tree: a round pillar where its foot is drawn, which is not always the middle of its tile: a shadow that
 * starts beside its thing seems to go to the lamp. Not as wide as a crown, or the ground would be dark on the side of
 * the lamp too.
 */
function pillarOf(mask: Mask, { box, shape }: Cell, w: number, h: number): Round {
  const px = MASK_PX / 2, tall = mask.h * px / LEVEL_PX, r = Math.min(.22, mask.w * px / (4 * SX));
  let x = w / 2, y = h / 2, up = (w + h) * SY / 2;
  const [ax, ay] = cellAnchor(shape, w, h), low: number[] = [];
  // the last rows of a picture may be empty
  const last = Math.floor(mask.px.findLastIndex((v) => v > 0) / mask.w);
  for (let k = Math.max(0, last - 1) * mask.w; k < (last + 1) * mask.w; k++) if (mask.px[k]) low.push(k % mask.w + .5);
  if (w * h === 1 && low.length) {
    const wide = Math.min(SX / 2, (Math.max(...low) - Math.min(...low) + 1) * px / 2), across = ((box.x0 - ax) / 2 + low.reduce((a, b) => a + b) / low.length * px) / SX;
    // seen from above at a slant, a round foot is half as high as wide
    up = (ay - box.y0) / 2 - (last + 1) * px + wide / 2;
    x = (up / SY + across) / 2, y = (up / SY - across) / 2;
  }
  const R = Math.min(.42, mask.w * px / (3 * SX)), high = tall > LOW_THING + .2 ? tall : 0, at = new Float32Array(0);
  return { tops: { wide: 0, at, disk: { x, y, r: r + .06, tall: high * .85, falls: 0 } }, crown: { wide: 0, at, disk: { x, y, r: R + .04, tall: high * .92, falls: .4 } }, up };
}

export class PillarsCache {
  /** By name and footprint. */
  private masked = new Map<string, Pillars>();
  private round = new Map<string, Round>();
  /** By name and size of a part; null: no volume. */
  private grown = new Map<string, Pillars | null>();

  ofMask(key: string, mask: Mask, left: number, top: number): Pillars {
    let tops = this.masked.get(key);
    if (!tops) this.masked.set(key, tops = pillarsOf(mask, left, top));
    return tops;
  }

  ofOutline(who: string, mask: Mask, cell: Cell, w: number, h: number): Round {
    let round = this.round.get(who);
    if (!round) this.round.set(who, round = pillarOf(mask, cell, w, h));
    return round;
  }

  /** The true volume of a plant or a rock, in parts as small as the map's (`n` for `side` tiles). */
  ofVolume(name: string, volumes: Volumes | null, n: number, side: number): Pillars | null {
    // not kept: the file may come later
    if (!volumes) return null;
    const by = Math.max(1, VOLUME_PARTS * side / n), key = `${name} ${by}`;
    let known = this.grown.get(key);
    if (known !== undefined) return known;
    const [, label, dir] = name.replace(/#.*/, "").match(/^(.+?)(?:_([NS][EW]))?$/) ?? [], volume = volumes[label];
    known = null;
    if (volume) {
      const at = columnsOf(volume, DIR_TURNS[dir] ?? 0, by);
      // from the middle of the tile, in units
      for (let k = 0; k < at.length; k += 4) at[k] += .5, at[k + 1] += .5, at[k + 2] *= UNIT_LEVELS, at[k + 3] *= UNIT_LEVELS;
      known = { wide: by / VOLUME_PARTS, at };
    }
    this.grown.set(key, known);
    return known;
  }
}
