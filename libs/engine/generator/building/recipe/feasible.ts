/**
 * Static feasibility of a compiled layout, without running the generator: can a w x h
 * rectangle of one layer be closed with its tiles (every inner side linked within the layer,
 * every outer side a label that leaves the layer)? Exhaustive backtracking: fine for the small
 * rectangles a minimum-house report needs (up to ~7 x 7).
 */
import type { BuildingConfig, Face } from "../types.ts";
import { expandRotations } from "../generate/faces.ts";
import { edgeTypeOf, layerOf } from "../config/labels.ts";
import { tileLayer } from "../config/model.ts";

export interface RectOptions {
  /** A tile name (or `name*` prefix) that must appear at least once (e.g. the door wall). */
  require?: string;
}

/** True when a w x h block of `layer` can be closed. Tiles of weight 0 are left out. */
export function canFillRect(cfg: BuildingConfig, layer: string, w: number, h: number, opts: RectOptions = {}): boolean {
  const linked = new Set<string>();
  cfg.faceLinks.forEach(([a, b]) => {
    linked.add(`${a}|${b}`);
    linked.add(`${b}|${a}`);
  });
  // A side may face out of the block when it is an outside (base type out / outD) linked to
  // another layer: not an inside `eq` that holds a core.
  const outside = (l: string) => /^(out|outD)(-|$)/.test(edgeTypeOf(l));
  const leaves = new Set(cfg.faceLinks.flatMap(([a, b]) => (layerOf(a) !== layerOf(b) ? [a, b] : [])).filter(outside));
  const tiles = cfg.listFaceKey.filter((t) => tileLayer(t) === layer && t.weight > 0);
  const want = opts.require;
  const matches = (name = "") => !!want && (want.endsWith("*") ? name.startsWith(want.slice(0, -1)) : name === want);
  const confs = expandRotations(tiles).map((c) => ({ face: c.face as Face, req: matches(c.t?.name) }));

  const grid: Face[] = [];
  const outer = (l: string | null) => l !== null && leaves.has(l);
  const inner = (a: string | null, b: string | null) => a !== null && b !== null && linked.has(`${a}|${b}`);

  const fill = (i: number, got: boolean): boolean => {
    if (i === w * h) return got || !want;
    const x = i % w, y = Math.floor(i / w);
    for (const { face, req } of confs) {
      const [n, e, s, wst] = face;
      if (y === 0 ? !outer(n) : !inner(grid[i - w][2], n)) continue;
      if (x === 0 ? !outer(wst) : !inner(grid[i - 1][1], wst)) continue;
      if (x === w - 1 && !outer(e)) continue;
      if (y === h - 1 && !outer(s)) continue;
      grid[i] = face;
      if (fill(i + 1, got || req)) return true;
    }
    return false;
  };
  return fill(0, false);
}

/** The smallest closable rectangles of `layer` (w <= h), by area, up to `max`. */
export function smallestRects(cfg: BuildingConfig, layer: string, max = 6, opts: RectOptions = {}): [number, number][] {
  const found: [number, number][] = [];
  for (let w = 1; w <= max; w++) for (let h = w; h <= max; h++) if (canFillRect(cfg, layer, w, h, opts)) found.push([w, h]);
  const area = Math.min(...found.map(([w, h]) => w * h));
  return found.filter(([w, h]) => w * h === area);
}
