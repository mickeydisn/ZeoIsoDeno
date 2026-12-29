/**
 * The tall ruins of the dungeons of ages 4 to 7: cells of three tiles by three, several storeys high (`tallCell`), and
 * the great corner annexes plugged into their angles, two a dungeon (front to -y, about the middle of their three
 * tiles). Their colours are those of DUNGEON_PALETTE. Pure.
 */
import { box, cyl, type Primitive, rock, rod, type Rng, sheet, turned, type Vec3 } from "./homesTools.ts";
import { HALF, innerAngles, MID, ruinRoof, stretches, waysOf } from "./dungeonsLate.ts";
import { RICH_CELLS } from "./dungeonsRich.ts";
import { RICH_ANNEXES } from "./dungeonsRichThings.ts";
import { gableWall, hallPart, type HallStyle } from "./researchTools.ts";

type P = Primitive[];
type Draw = (rng: Rng, w: number) => P;

const face = (role: string, pts: Vec3[], thick = 0.08): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const frustum = (role: string, r0: number, r1: number, h: number, sides: number, x: number, y: number, z: number, phase = 0): Primitive => ({ shape: "frustum", r0, r1, h, sides, role, pos: [x, y, z], phase });
const orb = (role: string, x: number, y: number, z: number, r: number): Primitive => ({ shape: "blob", detail: 1, role, jitter: 0.02, seed: 5, pos: [x, y, z], scale: [r, r, r] });
const curb = (edge: string, top: string): P => [box(edge, 2.94, 2.94, 0.16, 0, 0, 0), box(top, 2.66, 2.66, 0.04, 0, 0, 0.16)];
const rubble = (rng: Rng, roles: readonly string[], n: number): P => range(n).map(() => rock(pick(rng, roles), (rng() - 0.5) * 2.2, (rng() - 0.5) * 2.2, 0.25, 0.2 + rng() * 0.2, 0.18 + rng() * 0.18, 0.12 + rng() * 0.16, rng, 0.45, 0));

// ---------- the storeys ----------

export interface Tall {
  /** A module drawn its own way, the rest unread. */
  cell?(joined: readonly boolean[], rng: Rng): P;
  wall: string;
  trim: string;
  floor: string;
  /** The corner posts, proud of the wall. */
  post: string;
  /** The windows, and the rare lit one. */
  hole: string;
  lit: string;
  /** Storeys of a wing, and the height of one; the crossing has one more. */
  storeys: number;
  h: number;
  /** How ruined, 0 to 1. */
  broken: number;
  /** The roof that runs over all the cells: pitched (`rise`), or flat with its band along the outside. */
  roof: { pitched: string; rib: string; rise: number } | { flat: string; band: string };
  /** What stands on the crossing; `z`: the head of its walls. */
  crown(rng: Rng, z: number): P;
}

export const TALLS: Record<string, Tall> = {
  // age 4: the tower houses of the holy city, blue stone under verdigris
  clergy: {
    cell: RICH_CELLS.clergy,
    wall: "sl", trim: "pale", floor: "slD", post: "slB", hole: "black", lit: "glassB", storeys: 3, h: 1.35, broken: 0.35,
    roof: { pitched: "verd", rib: "verdD", rise: 1.2 },
    crown: (_rng, z) => [box("sl", 0.8, 0.8, 1.6, 0, 0, z), frustum("verd", 0.62, 0.02, 1.9, 4, 0, 0, z + 1.6, 0.785), rod([0, 0, z + 3.4], [0, 0, z + 3.9], 0.035, 0.035, "black", 4), rod([-0.18, 0, z + 3.7], [0.18, 0, z + 3.7], 0.03, 0.03, "black", 4)],
  },
};

/**
 * One module of a tall ruin, about its middle, built as `ruinCell` is (`hallPart`): the crossing of a T or an L is a
 * tower a storey higher, with its own roof and, over the wings, walls on all sides.
 */
export function tallCell(r: Tall, joined: readonly boolean[], rng: Rng): P {
  if (r.cell) return r.cell(joined, rng);
  const real = waysOf(joined), many = real.filter(Boolean).length, keep = many >= 2 && !(many === 2 && (real[0] && real[2] || real[1] && real[3]));
  // the tower is roofed as a module alone
  const open = keep ? [false, false, false, false] : real;
  const storeys = r.storeys + (keep ? 1 : 0), H = storeys * r.h, wing = r.storeys * r.h, top = 0.14 + H;
  const out: P = [box(r.trim, 3, 3, 0.14, 0, 0, 0), box(r.floor, 2.8, 2.8, 0.05, 0, 0, 0.14)];
  const closed = [0, 1, 2, 3].filter((s) => !open[s]);
  const door = many % 2 === 1 || many === 0 ? (!real[0] ? 0 : !real[3] ? 3 : -1) : -1;
  const pitched = "pitched" in r.roof ? r.roof : null, rise = pitched?.rise ?? 0.04;
  let n = 0;
  const style: HallStyle = {
    roof: "pitched" in r.roof ? ruinRoof(rng, r.roof.pitched, r.roof.rib, r.floor, top + 0.08, rise, keep ? 0 : r.broken * 0.7) : ruinRoof(rng, r.roof.flat, r.roof.band, r.roof.flat, top + 0.08, rise, 0, 1),
    body: () => [],
    wall: (x0, x1, _door, gable) => {
      const s = closed[n++], w: P = [], front = s === 0 || s === 3;
      // over a wing, the face of the tower stands on the edge of its module
      const above = keep && real[s], y = -HALF + 0.13 - (above ? MID - HALF : 0);
      stretches(above ? -HALF : x0, above ? HALF : x1).forEach(([x, wide], i) => {
        // a breach takes the top storey of a stretch at most
        const stand = !above && i > 0 && i < 4 && rng() < r.broken * (front ? 0.3 : 0.12) ? storeys - 1 : storeys;
        for (let k = above ? r.storeys : 0; k < stand; k++) {
          const z = 0.14 + k * r.h;
          if (k === 0 && s === door && i === 2) {
            w.push(box("void", wide, 0.3, r.h * 0.75, x, y, z), box(r.wall, wide, 0.26, r.h * 0.25, x, y, z + r.h * 0.75), box(r.trim, wide + 0.26, 0.36, 0.14, x, y, z + r.h * 0.75));
            continue;
          }
          w.push(box(r.wall, wide, 0.26, r.h, x, y, z), box(r.trim, wide, 0.32, 0.12, x, y, z + r.h - 0.12));
          if (i === 1 || i === 3) w.push(box(rng() < 0.12 ? r.lit : r.hole, 0.28, 0.3, r.h * 0.48, x, y, z + r.h * 0.24));
        }
        // the broken head of a stretch
        if (stand < storeys) w.push(rock(r.wall, x, y, 0.14 + stand * r.h, 0.26, 0.14, 0.14 + rng() * 0.16, rng, 0.45, 0));
      });
      if (gable && pitched) w.push(gableWall(r.wall, HALF, top + 0.08, rise - 0.06, -HALF, 0.2));
      return w;
    },
  };
  out.push(...hallPart(style, open.some(Boolean) ? "ruin" : "Lone", open), ...innerAngles(r.wall, real, 0.14, keep ? wing : H));
  // posts proud at the outer corners; the tower has its four
  [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([sx, sy], s) => {
    const free = !real[s] && !real[(s + 1) % 4], z = free ? 0.14 : 0.14 + wing;
    if (free || keep) out.push(box(r.post, 0.4, 0.4, top + 0.25 - z, sx * (HALF - 0.08), sy * (HALF - 0.08), z), box(r.trim, 0.5, 0.5, 0.12, sx * (HALF - 0.08), sy * (HALF - 0.08), top + 0.25));
  });
  if (keep) out.push(...r.crown(rng, top + (pitched ? 0.08 : 0.12)));
  out.push(...rubble(rng, [r.wall, r.trim], 3));
  return out;
}

// ---------- the corner annexes ----------

export const TALL_ANNEXES: Record<string, Draw> = { ...RICH_ANNEXES };
