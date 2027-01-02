/** A map config ready to generate: simplex, compiled colours, relief curves and item rules. Pure. */
import { SimplexNoise } from "../../../core/simplexNoise.ts";
import { type CurvePoint, type MapConf, sortedPoints, type SpecialBiome } from "../types.ts";
import { type CompiledDeposits, compileDeposits } from "./deposits.ts";

type ColorFn = (lvl: number, flore: number) => [number, number, number];

/** A config ready to generate: simplex, compiled colours, scales and item rules. */
export interface CompiledMap {
  conf: MapConf;
  simplex: SimplexNoise;
  /** Biome index by id. */
  biomeIndex: Map<string, number>;
  colors: ColorFn[];
  /** Per biome: the curve of its relief type. */
  scales: ReliefCurve[];
  /** temp * 8 + hydro -> biome index. */
  matrix: Uint8Array;
  special: Record<SpecialBiome, number>;
  /** Per biome: item indexes, last added first (FactoryBiomes unshifts). */
  itemsByBiome: number[][];
  /** The patches of ore, if the map has some. */
  deposits: CompiledDeposits | null;
  /** Per item: it grows at the water's edge (`banks.keep`). */
  edgeItem: boolean[];
}

/**
 * A relief curve ready to evaluate: for each level byte 0..255, its pinned
 * level (NaN = none) and the line it is read on (through two points).
 */
export interface ReliefCurve {
  pin: Float64Array;
  x0: Float64Array;
  y0: Float64Array;
  x1: Float64Array;
  y1: Float64Array;
}

/**
 * The line of a byte: from the last point at or before it to the next point
 * (the first two points before the curve, the last two after it). Points at
 * one byte make a step: the left side ends on the first, the right side
 * starts from the last. This is genLvlScale's band choice.
 */
export function compileCurve(points: readonly CurvePoint[]): ReliefCurve {
  const pts = sortedPoints(points);
  const c: ReliefCurve = {
    pin: new Float64Array(256).fill(NaN),
    x0: new Float64Array(256),
    y0: new Float64Array(256),
    x1: new Float64Array(256),
    y1: new Float64Array(256),
  };
  for (let b = 0; b < 256; b++) {
    let i = -1;
    for (let k = 0; k < pts.length; k++) if (pts[k].byte <= b) i = k;
    // Before the first point: the first line. After the last: the last line.
    let lo = Math.max(i, 0), hi = lo + 1;
    if (hi >= pts.length) {
      hi = pts.length - 1;
      lo = hi - 1;
      while (lo > 0 && pts[lo].byte === pts[hi].byte) lo--;
    } else {
      while (hi < pts.length - 1 && pts[hi].byte === pts[lo].byte) hi++;
    }
    const p0 = pts[Math.max(lo, 0)] ?? { byte: 0, lvl: 0 }, p1 = pts[hi] ?? p0;
    c.x0[b] = p0.byte, c.y0[b] = p0.lvl, c.x1[b] = p1.byte, c.y1[b] = p1.lvl;
    for (const p of pts) if (p.pin && p.byte === b) c.pin[b] = p.lvl;
  }
  return c;
}

/** The level of a tile: its byte picks the line (or the pin), its raw level (rLvl × 255) is read on it. */
export function curveLevel(c: ReliefCurve, byte: number, raw: number): number {
  const b = byte < 0 ? 0 : byte > 255 ? 255 : byte | 0;
  const pin = c.pin[b];
  if (pin === pin) return pin;
  const x0 = c.x0[b], x1 = c.x1[b], y0 = c.y0[b];
  if (x1 === x0) return y0;
  // linear scale; the order of the operations fixes the map to the last bit
  return y0 + (c.y1[b] - y0) * ((raw - x0) / (x1 - x0));
}

export function compileMap(conf: MapConf): CompiledMap {
  const biomes = conf.biomes.biomes;
  const biomeIndex = new Map(biomes.map((b, i) => [b.id, i]));
  const colors = biomes.map((b) =>
    new Function(
      "lvl",
      "flore",
      `return [(${b.rgb[0]}) & 0xFF, (${b.rgb[1]}) & 0xFF, (${
        b.rgb[2]
      }) & 0xFF];`,
    ) as ColorFn
  );
  const typeNames = Object.keys(conf.relief.types);
  const curves = new Map(
    typeNames.map((t) => [t, compileCurve(conf.relief.types[t])]),
  );
  const scales = biomes.map((b) =>
    curves.get(b.lvlType) ?? curves.get(typeNames[0])!
  );
  const idx = (id: string) => biomeIndex.get(id) ?? 0;
  const matrix = new Uint8Array(64);
  for (let t = 0; t < 8; t++) {
    for (let h = 0; h < 8; h++) {
      matrix[t * 8 + h] = idx(conf.biomes.matrix[t][h]);
    }
  }
  const special = Object.fromEntries(
    Object.entries(conf.biomes.special).map(([k, id]) => [k, idx(id)]),
  ) as Record<SpecialBiome, number>;
  const itemsByBiome: number[][] = biomes.map(() => []);
  conf.items.items.forEach((it, i) => {
    for (const id of it.b) {
      const bi = biomeIndex.get(id);
      if (bi !== undefined) itemsByBiome[bi].unshift(i);
    }
  });
  return {
    conf,
    simplex: new SimplexNoise(conf.world.seed),
    biomeIndex,
    colors,
    scales,
    matrix,
    special,
    itemsByBiome,
    deposits: compileDeposits(conf.items, biomes.map((b) => b.id), conf.world.seed),
    edgeItem: conf.items.items.map((it) => (conf.items.banks?.keep ?? []).some((w) => it.key.includes(w))),
  };
}
