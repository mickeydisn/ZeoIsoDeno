/**
 * The big shapes of a drawn land (lands.ts), laid over the two noises of the ground: a river passing near the
 * start, a sea on one side, mountains around, an island under the start. A map without `world.shape` (all
 * the config files) is not touched. Pure.
 */
export interface LandShape {
  /** A river crosses the land, this many tiles from the start. */
  river?: number;
  /** The sea begins this many tiles from the start, on one side. */
  coast?: number;
  /** Heights rise on both sides of the river, from this distance: a valley. */
  valley?: number;
  /** Mountain ridges from this distance of the start. */
  ridges?: number;
  /** The radius of the island one starts on, with a strait around it. */
  island?: number;
  /** The land as nature made it (nature.ts): no straight line, uneven massifs, islands that differ. */
  natural?: boolean;
  /** The level of the sea, 0 to 1 (for the waters of the traits). */
  sea?: number;
  /** So many lakes, and so many small ponds. */
  lakes?: number;
  ponds?: number;
  /** A second river, about this many tiles from the start. */
  second?: number;
  /** Terraces and cliffs from this distance of the start. */
  cliffs?: number;
  /** Places left as they are: the start veins. */
  keep?: { x: number; y: number }[];
  /** One great mountain, about this far. */
  mount?: number;
}

import { inside, islets, massifs } from "./nature.ts";
import { features } from "./features.ts";

/** The direction of the river (radians), a phase and a number, all said by the seed. */
function turn(seed: string): [number, number, number] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return [(h % 360) * Math.PI / 180, (h >>> 9) % 63 / 10, h | 0];
}

const ramp = (d: number, over: number) => d <= 0 ? 0 : d >= over ? 1 : d / over;

/** The shaped values at world (x, y): the level noise and the river noise (0 in the middle of a river). */
export function shaper(shape: LandShape, seed: string): (x: number, y: number, lvl: number, peak: number) => [number, number] {
  const [angle, phase, salt] = turn(seed), cos = Math.cos(angle), sin = Math.sin(angle);
  const others = shape.natural && shape.island !== undefined ? islets(shape.island, salt) : null;
  const traits = features(shape, salt);
  return (x, y, lvl, peak) => {
    // along the river and across it
    const along = x * cos + y * sin, across = y * cos - x * sin;
    const bed = (shape.river ?? 0) + 14 * Math.sin(along / 46 + phase) + 6 * Math.sin(along / 17);
    const off = Math.abs(across - bed), away = Math.hypot(x, y);
    if (shape.valley !== undefined) lvl += 0.14 * ramp(off - shape.valley, 130);
    if (shape.ridges !== undefined && shape.natural) lvl += 0.42 * massifs(x, y, salt) * ramp(away - shape.ridges, 50) * ramp(off - 16, 30);
    else if (shape.ridges !== undefined) {
      // massifs of uneven sizes, the low lines between them are the passes
      const u = along + 30 * Math.sin(across / 43) + 9 * Math.sin((across + along) / 13);
      const v = across + 30 * Math.sin(along / 37) + 9 * Math.sin((along - across) / 11);
      const massif = Math.sqrt(Math.abs(Math.sin(u / 49 + phase) * Math.sin(v / 41 + 2 * phase)));
      lvl += 0.4 * massif * ramp(away - shape.ridges, 50) * ramp(off - 16, 30);
    }
    if (others) {
      // the island of the start, islands of all sizes round it, deep water between them
      const turned = Math.atan2(y, x), home = shape.island! - away - 24 * Math.sin(3 * turned + phase);
      const land = Math.max(home, ...others.map((i) => inside(i, x, y, salt)));
      if (land > 0) lvl = Math.max(lvl, 0.47 + 0.07 * ramp(land, 60));
      else lvl = Math.min(lvl, 0.3) + (lvl - Math.min(lvl, 0.3)) * (1 - ramp(-land, 14));
    } else if (shape.island !== undefined) {
      // a wavy shore, a strait all around, and the smaller islands of the noise beyond it
      const turned = Math.atan2(y, x), shore = away - shape.island + 36 * Math.sin(3 * turned + phase) + 20 * Math.sin(7 * turned) + 7 * Math.sin(17 * turned);
      if (shore < 0) lvl = Math.max(lvl, 0.47 + 0.05 * ramp(-shore, 60));
      else lvl = lvl * ramp(shore - 22, 20) + Math.min(lvl, 0.3) * (1 - ramp(shore - 22, 20));
    }
    if (shape.coast !== undefined) {
      // the river runs down to the sea
      // a wide gulf, not half the world: the far places of the story stay on dry ground
      const sea = ramp(along - shape.coast - 18 * Math.sin(across / 37 + phase), 30) * (1 - ramp(off - 95 - 20 * Math.sin(along / 31), 30));
      lvl = lvl * (1 - sea) + Math.min(lvl, 0.3) * sea;
    }
    if (shape.river !== undefined && off < 4) peak = 0;
    [lvl, peak] = traits(x, y, along, across, off, lvl, peak);
    return [Math.max(0, Math.min(0.999, lvl)), peak];
  };
}
