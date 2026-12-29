/**
 * The houses of the outposts, drawn from their cells as the houses two tiles wide of the game (building/grow/research/slim.ts): a
 * cell is a tile, half the width of a house. The roof comes from the cells alone: a slope up from every eave, a hip at an
 * outer corner, a valley at an inner one, a gable at the ends. What each people builds them of is a `HouseStyle`. Then
 * the watch turret of the forest folk. Pure.
 */
import { box, cyl, type Primitive, rod, type Rng, sheet, type Vec3 } from "./homesTools.ts";

export interface CellHouse {
  /** The tiles, x to x + 1 by y to y + 1. */
  cells: [number, number][];
  /** "x,y,side" of the walls that end in a gable (sides N -y, E, S, W). */
  gables: string[];
  door: { x: number; y: number; side: number };
  /** The height of the eaves. */
  eave: number;
  chimney: boolean;
  porch: boolean;
}

/** A point of a tile seen from one of its sides: s along it, t inward. */
export type At = (s: number, t: number, z: number) => Vec3;
/** What a people builds its houses of: colour roles, the walls and the little things. */
export interface HouseStyle {
  /** The four tones of the roof. */
  roof: readonly [string, string, string, string];
  ridge: string;
  hip: string;
  valley: string;
  /** The beam under a gable's roof, the posts and beam of a porch. */
  beam: string;
  porch: string;
  /** Around door and windows, the lit pane, the door's leaf, its step. */
  frame: string;
  glow: string;
  leaf: string;
  step: string;
  chimney: readonly [string, string];
  /** How much the roof rises over a tile (else steep, as the forest's). */
  rise?: number;
  /** Cloth: the roof's tones in bands down the slope, not by lot. */
  striped?: boolean;
  /** A wall from s0 to s1 up to `eave`; `c0`, `c1`: it turns a corner there. */
  wall(at: At, s0: number, s1: number, c0: boolean, c1: boolean, eave: number): Primitive[];
  /** The part of a gable above the eaves, under the slope that rises from its start (`from0`) or its end. */
  gable(at: At, s0: number, s1: number, from0: boolean, eave: number, rise: number): Primitive[];
  /** Over a door with no porch. */
  overDoor(at: At, eave: number): Primitive[];
}

/** Logs laid flat, their cut ends at the corners. */
export const LOG_HOUSE: HouseStyle = {
  roof: ["shake", "shake", "shakeB", "shakeC"], ridge: "logD", hip: "logD", valley: "shakeD", beam: "logD", porch: "shakeC",
  frame: "cut", glow: "flameB", leaf: "red", step: "stone", chimney: ["stone", "stoneB"],
  wall(at, s0, s1, c0, c1, eave) {
    const out: Primitive[] = [];
    for (let k = 0, z = 0.07; z < eave; k++, z += 0.13) {
      out.push(rod(at(s0 - (c0 ? 0.07 : 0), IN, z), at(s1 + (c1 ? 0.07 : 0), IN, z), 0.072, 0.072, k % 2 ? "log" : "logB", 8));
      if (c0) out.push(rod(at(s0 - 0.07, IN, z), at(s0 - 0.088, IN, z), 0.056, 0.056, "cut", 8));
      if (c1) out.push(rod(at(s1 + 0.07, IN, z), at(s1 + 0.088, IN, z), 0.056, 0.056, "cut", 8));
    }
    return out;
  },
  gable(at, s0, s1, from0, eave, rise) {
    const out: Primitive[] = [];
    for (let k = 0, z = 0.07; z < eave + rise - 0.08; k++, z += 0.13) {
      if (z < eave) continue;
      const t = (z - eave) / rise, a = from0 ? Math.max(t, s0) : s0, b = from0 ? s1 : Math.min(1 - t, s1);
      if (b - a > 0.04) out.push(rod(at(a, IN, z), at(b, IN, z), 0.072, 0.072, k % 2 ? "log" : "logB", 8));
    }
    return out;
  },
  overDoor: (at, E) => [-1, 1].flatMap((k) => [rod(at(0.5, -0.03, E - 0.02), at(0.5 + k * 0.2, -0.05, E + 0.14), 0.02, 0.014, "cut", 5), rod(at(0.5 + k * 0.12, -0.04, E + 0.07), at(0.5 + k * 0.12, -0.05, E + 0.18), 0.014, 0.012, "cut", 5)]),
};

const SIDE: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const IN = 0.09, RISE = 0.82, OVER = 0.14;
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const face = (role: string, pts: Vec3[], thick = 0.05): Primitive[] => {
  const clean = pts.filter((p, i) => Math.hypot(...p.map((v, j) => v - pts[(i + 1) % pts.length][j])) > 0.005);
  const s = clean.length > 2 ? sheet(role, clean, thick) : null;
  return s ? [s] : [];
};

export function cellHouseDraw(house: CellHouse, rng: Rng, style: HouseStyle = LOG_HOUSE): Primitive[] {
  const out: Primitive[] = [], has = new Set(house.cells.map(([x, y]) => `${x},${y}`)), E = house.eave;
  const rise = style.rise ?? RISE, roofZ = (t: number) => E + t * rise + 0.03;
  for (const [x, y] of house.cells) {
    const open = [0, 1, 2, 3].filter((d) => !has.has(`${x + SIDE[d][0]},${y + SIDE[d][1]}`));
    const gable = (d: number) => house.gables.includes(`${x},${y},${d}`);
    /** A point of the tile seen from its side d: s along it (0 at side d + 3), t inward. */
    const at = (d: number, s: number, t: number, z: number): Vec3 => {
      const [u, v] = [[s, t], [1 - t, s], [1 - s, 1 - t], [t, 1 - s]][d];
      return [x + u, y + v, z];
    };
    /** A box standing against side d. */
    const slab = (role: string, d: number, s: number, t: number, w: number, deep: number, h: number, z: number): Primitive => {
      const [px, py] = at(d, s, t, 0);
      return box(role, d % 2 ? deep : w, d % 2 ? w : deep, h, px, py, z);
    };

    // the walls
    for (const d of open) {
      const c0 = open.includes((d + 3) % 4), c1 = open.includes((d + 1) % 4), s0 = c0 ? IN : 0, s1 = c1 ? 1 - IN : 1;
      const side: At = (s, t, z) => at(d, s, t, z);
      out.push(...style.wall(side, s0, s1, c0, c1, E));
      if (!gable(d)) continue;
      // the gable: up to the slope that rises from the eave beside it
      const from0 = c0 && !gable((d + 3) % 4);
      out.push(...style.gable(side, s0, s1, from0, E, rise));
      const se = (t: number) => from0 ? t : 1 - t;
      out.push(rod(at(d, se(-OVER), -0.06, roofZ(-OVER) + 0.02), at(d, se(1), -0.06, roofZ(1) + 0.08), 0.045, 0.045, style.beam, 6));
      if (from0) out.push(slab("dark", d, 0.82, IN - 0.05, 0.14, 0.06, 0.14, E + 0.18), slab(style.glow, d, 0.82, IN - 0.07, 0.08, 0.05, 0.08, E + 0.21));
    }

    // the roof
    const eaves = open.filter((d) => !gable(d));
    let slopes = eaves, valley = false;
    if (!eaves.length) {
      const free = [[-1, -1], [1, -1], [1, 1], [-1, 1]].findIndex(([i, j]) => !has.has(`${x + i},${y + j}`));
      slopes = [[0, 3], [0, 1], [2, 1], [2, 3]][Math.max(0, free)], valley = true;
    }
    for (const d of slopes) {
      const other = slopes.find((e) => e !== d), atStart = other === (d + 3) % 4;
      const lo = (t: number) => other !== undefined && atStart && !valley ? t : other !== undefined && !atStart && valley ? Math.max(0, 1 - t) : gable((d + 3) % 4) ? -0.08 : 0;
      const hi = (t: number) => other !== undefined && !atStart && !valley ? 1 - t : other !== undefined && atStart && valley ? Math.max(0, t) : gable((d + 1) % 4) ? 1.08 : 1;
      const N = 5;
      for (let k = 0; k < N; k++) {
        const a = k ? k / N : -OVER, b = (k + 1) / N;
        for (let i = 0; i < 3; i++) {
          const s = (t: number, j: number) => lo(t) + ((Math.max(lo(t), hi(t)) - lo(t)) * j) / 3;
          out.push(...face(style.striped ? style.roof[i === 1 ? 2 : i] : pick(rng, style.roof), [at(d, s(a, i), a, roofZ(a) + 0.035), at(d, s(a, i + 1), a, roofZ(a) + 0.035), at(d, s(b, i + 1), b, roofZ(b)), at(d, s(b, i), b, roofZ(b))]));
        }
      }
      if (hi(1) - lo(1) > 0.1) out.push(rod(at(d, lo(1), 1, roofZ(1) + 0.02), at(d, hi(1), 1, roofZ(1) + 0.02), 0.055, 0.055, style.ridge, 6));
      if (other !== undefined && atStart) {
        const s = (t: number) => valley ? t : t, t0 = valley ? 0 : -OVER;
        out.push(rod(at(d, s(t0), t0, roofZ(t0) + 0.05), at(d, s(1), 1, roofZ(1) + 0.04), 0.04, 0.04, valley ? style.valley : style.hip, 6));
      }
    }

    // the door, or now and then a window
    for (const d of open) {
      if (house.door.x === x && house.door.y === y && house.door.side === d) {
        out.push(slab("dark", d, 0.5, IN - 0.07, 0.3, 0.07, 0.5, 0), slab(style.frame, d, 0.32, IN - 0.08, 0.06, 0.09, 0.54, 0), slab(style.frame, d, 0.68, IN - 0.08, 0.06, 0.09, 0.54, 0), slab(style.frame, d, 0.5, IN - 0.08, 0.46, 0.1, 0.07, 0.52), slab(style.leaf, d, 0.43, IN - 0.11, 0.12, 0.04, 0.38, 0.1), slab(style.step, d, 0.5, -0.06, 0.44, 0.18, 0.04, 0));
        if (house.porch) {
          for (const s of [0.14, 0.86]) out.push(rod(at(d, s, -0.3, 0), at(d, s, -0.3, E + 0.02), 0.045, 0.04, style.beam, 7));
          out.push(...face(style.porch, [at(d, 0.05, -0.4, E - 0.02), at(d, 0.95, -0.4, E - 0.02), at(d, 0.95, 0.06, E + 0.2), at(d, 0.05, 0.06, E + 0.2)]), rod(at(d, 0.05, -0.4, E), at(d, 0.95, -0.4, E), 0.035, 0.035, style.beam, 6));
        } else if (!gable(d)) {
          out.push(...style.overDoor((s, t, z) => at(d, s, t, z), E));
        }
      } else if (rng() < 0.45) {
        out.push(slab(style.frame, d, 0.5, IN - 0.07, 0.28, 0.05, 0.24, 0.19), slab("dark", d, 0.5, IN - 0.09, 0.2, 0.05, 0.17, 0.225), slab(style.glow, d, 0.5, IN - 0.11, 0.07, 0.04, 0.09, 0.26));
      }
    }
  }
  if (house.chimney) {
    const [x, y] = house.cells[house.cells.length - 1];
    out.push(box(style.chimney[0], 0.24, 0.24, 0.62, x + 0.5, y + 0.5, E + 0.35), box(style.chimney[1], 0.29, 0.29, 0.07, x + 0.5, y + 0.5, E + 0.97), box("dark", 0.14, 0.14, 0.03, x + 0.5, y + 0.5, E + 1.04));
  }
  return out;
}

/** The watch turret, one tile about (0, 0). */
export function forestTurret(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("stoneB", 0.42, 0.12, 0, 0, 0, 8)];
  for (let k = 0; k < 11; k++) out.push(cyl(k % 2 ? "log" : "logB", 0.34, 0.125, 0, 0, 0.1 + k * 0.127, 8));
  out.push(box("dark", 0.2, 0.06, 0.34, 0, -0.33, 0.1), box("dark", 0.1, 0.06, 0.14, 0, -0.33, 0.95), box("dark", 0.06, 0.1, 0.14, -0.33, 0, 0.7), cyl("logD", 0.47, 0.08, 0, 0, 1.5, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, b = a + Math.PI / 4, p = (q: number, z: number): Vec3 => [Math.cos(q) * 0.43, Math.sin(q) * 0.43, z];
    out.push(rod(p(a, 1.55), p(a, 1.82), 0.028, 0.028, "cut", 5), rod(p(a, 1.78), p(b, 1.78), 0.024, 0.024, "logD", 5));
    if (i % 2) out.push(rod(p(a, 1.8), p(a, 2.14), 0.035, 0.035, "logD", 6));
  }
  out.push(cyl("shakeB", 0.56, 0.24, 0, 0, 2.1, 8, 0.36), cyl("shake", 0.42, 0.4, 0, 0, 2.3 + rng() * 0.02, 8, 0.01), rod([0, 0, 2.65], [0, 0, 3], 0.018, 0.012, "logD", 5), box("red", 0.24, 0.03, 0.13, 0.13, 0, 2.86));
  return out;
}
