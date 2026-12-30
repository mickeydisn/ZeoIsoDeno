/**
 * The traits of a drawn land laid over the ground (shape.ts): lakes, ponds, a second river, terraces with
 * cliffs, one great mountain. All stay away from the start. Pure.
 */
import { dot, inside, type Islet, rough } from "./nature.ts";
import type { LandShape } from "./shape.ts";

const ramp = (d: number, over: number) => d <= 0 ? 0 : d >= over ? 1 : d / over;

/** `count` waters between `from` and `from + spread` tiles of the start, of radius `least` to `least + more`. */
function waters(count: number, from: number, spread: number, least: number, more: number, salt: number): Islet[] {
  return Array.from({ length: count }, (_, k) => {
    const at = (k + dot(k, 13, salt)) * 2 * Math.PI / count, r = least + dot(k, 15, salt) * more;
    const far = from + r + dot(k, 17, salt) * spread;
    return { x: far * Math.cos(at), y: far * Math.sin(at), r, long: 1 + dot(k, 19, salt) * 0.8, turn: dot(k, 21, salt) * Math.PI };
  });
}

/** The level noise and the river noise at (x, y) once the traits are laid. `along` and `across`: from the main river. */
export function features(shape: LandShape, salt: number): (x: number, y: number, along: number, across: number, off: number, lvl: number, peak: number) => [number, number] {
  const sea = shape.sea ?? 0.39;
  const holes = [
    ...(shape.lakes ? waters(shape.lakes, 125, 80, 17, 22, salt) : []),
    ...(shape.ponds ? waters(shape.ponds, 30, 200, 5, 8, salt + 1) : []),
  ];
  // the start veins and the ring of the first villages stay dry
  const dry = holes.filter((h) => {
    const far = Math.hypot(h.x, h.y), edge = h.r * h.long;
    return (far + edge < 80 || far - edge > 122) && !(shape.keep ?? []).some((k) => Math.hypot(k.x - h.x, k.y - h.y) < edge + 12);
  });
  const top = shape.mount ? waters(1, shape.mount, 30, 62, 16, salt + 2)[0] : null;
  return (x, y, along, across, off, lvl, peak) => {
    const away = Math.hypot(x, y);
    if (shape.cliffs !== undefined) {
      // the ground rises in flat steps: each step is a cliff
      const spared = Math.min(1, ...(shape.keep ?? []).map((k) => ramp(Math.hypot(k.x - x, k.y - y) - 16, 14)));
      const here = ramp(away - shape.cliffs, 30) * ramp(off - 22, 25) * spared;
      const high = lvl + 0.2 * ramp(rough(x / 90, y / 90, salt + 95) - 0.42, 0.25);
      const step = 0.06, flat = 0.47 + Math.round((high - 0.47) / step) * step;
      if (lvl > sea) lvl += (flat - lvl) * here;
    }
    if (top && Math.abs(x - top.x) < top.r * 2 + 30 && Math.abs(y - top.y) < top.r * 2 + 30) {
      const d = inside(top, x, y, salt);
      if (d > 0) lvl = Math.max(lvl, sea + 0.08) + 0.4 * ramp(d, top.r);
    }
    for (const h of dry) {
      // far from it: no need to shape its shore (this is read for every tile)
      if (Math.abs(x - h.x) > h.r * h.long + 30 || Math.abs(y - h.y) > h.r * h.long + 30) continue;
      const d = inside(h, x, y, salt + 3);
      if (d > -10) lvl = d > 0 ? Math.min(lvl, sea - 0.02 - 0.05 * ramp(d, 14)) : lvl + (Math.min(lvl, sea + 0.03) - lvl) * ramp(d + 10, 10);
    }
    if (shape.second !== undefined) {
      // a second river comes across the first one
      const bend = shape.second + 18 * Math.sin(across / 40) + 7 * Math.sin(across / 15);
      if (Math.abs(along - across * 0.45 - bend) < 4.5) peak = 0;
    }
    return [lvl, peak];
  };
}
