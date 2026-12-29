/**
 * The tall ruins of the dungeons of ages 3 to 7: cells of three tiles by three, several storeys high (`tallCell`), and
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
  // age 3: the house of a thousand dead, pale storeys banded in lapis
  sepulchre: {
    wall: "lime", trim: "limeD", floor: "flag", post: "limeC", hole: "void", lit: "lapisB", storeys: 3, h: 1.25, broken: 0.35,
    roof: { flat: "limeB", band: "lapis" },
    crown: (_rng, z) => [box("limeC", 2, 2, 0.35, 0, 0, z + 0.14), frustum("lapis", 1.25, 0.8, 0.5, 4, 0, 0, z + 0.49, 0.785), frustum("gold", 0.8, 0.02, 0.9, 4, 0, 0, z + 0.99, 0.785)],
  },
  // age 4: the tower houses of the holy city, blue stone under verdigris
  clergy: {
    cell: RICH_CELLS.clergy,
    wall: "sl", trim: "pale", floor: "slD", post: "slB", hole: "black", lit: "glassB", storeys: 3, h: 1.35, broken: 0.35,
    roof: { pitched: "verd", rib: "verdD", rise: 1.2 },
    crown: (_rng, z) => [box("sl", 0.8, 0.8, 1.6, 0, 0, z), frustum("verd", 0.62, 0.02, 1.9, 4, 0, 0, z + 1.6, 0.785), rod([0, 0, z + 3.4], [0, 0, z + 3.9], 0.035, 0.035, "black", 4), rod([-0.18, 0, z + 3.7], [0.18, 0, z + 3.7], 0.03, 0.03, "black", 4)],
  },
  // age 5: the works of the foundry, rust and soot, floor on floor
  millworks: {
    wall: "oxB", trim: "soot", floor: "sootB", post: "steelB", hole: "soot", lit: "moltenB", storeys: 3, h: 1.35, broken: 0.4,
    roof: { pitched: "steelB", rib: "soot", rise: 0.8 },
    crown: (_rng, z) => [frustum("ox", 0.55, 0.4, 2.2, 10, 0.3, 0.3, z), cyl("hazard", 0.43, 0.18, 0.3, 0.3, z + 1.8, 10), cyl("soot", 0.46, 0.14, 0.3, 0.3, z + 2.2, 10), cyl("molten", 0.3, 0.04, 0.3, 0.3, z + 2.34, 10)],
  },
  // age 6: the office towers, concrete and copper, their floors laid bare
  highrise: {
    wall: "cement", trim: "cementD", floor: "alloyD", post: "alloyB", hole: "glassV", lit: "violet", storeys: 4, h: 1.15, broken: 0.45,
    roof: { flat: "cementD", band: "copper" },
    crown: (_rng, z) => [box("alloy", 1.3, 1.3, 0.8, 0, 0, z + 0.14), rod([0, 0, z + 0.9], [0, 0, z + 2.9], 0.08, 0.03, "alloyC", 5), orb("violetB", 0, 0, z + 2.95, 0.16)],
  },
  // age 7: the blocks of the research centre, white with orange bands
  control: {
    wall: "white", trim: "orange7", floor: "navy", post: "whiteD", hole: "navy", lit: "cyan", storeys: 4, h: 1.2, broken: 0.45,
    roof: { flat: "whiteB", band: "orange7" },
    crown: (_rng, z) => [box("navy", 1.8, 1.8, 0.8, 0, 0, z + 0.18), box("cyan", 1.84, 1.84, 0.14, 0, 0, z + 0.55), box("white", 2.1, 2.1, 0.14, 0, 0, z + 0.98), rod([0.5, 0.5, z + 1.1], [0.5, 0.5, z + 2.8], 0.06, 0.03, "whiteD", 5), orb("cyan", 0.5, 0.5, z + 2.85, 0.14)],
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

/** Age 3: a pylon of kings, tapered, an obelisk on its head. */
const pylon: Draw = (rng) => [...curb("limeD", "flag"), frustum("lime", 1.85, 1.35, 3.6, 4, 0, 0, 0.2, 0.785), box("lapis", 2.15, 2.15, 0.2, 0, 0, 2.5), box("limeC", 2.35, 2.35, 0.22, 0, 0, 3.8), box("gold", 0.35, 0.08, 1.6, 0, -1.19, 0.8),
  frustum("limeC", 0.55, 0.34, 2.4, 4, 0, 0, 4.02, 0.785), frustum("gold", 0.34, 0.01, 0.6, 4, 0, 0, 6.42, 0.785), ...rubble(rng, ["limeB", "limeD"], 4)];
/** Age 3: a round tomb tower under a dome of lapis. */
const domeTomb: Draw = (rng) => [...curb("limeD", "flag"), cyl("limeB", 1.32, 2, 0, 0, 0.2, 14), cyl("limeC", 1.45, 0.18, 0, 0, 2.2, 14), cyl("lime", 1.05, 1.5, 0, 0, 2.38, 14), cyl("lapis", 1.2, 0.18, 0, 0, 3.88, 14),
  ...range(8).map((i) => cyl("limeC", 0.11, 1.5, Math.cos(i * 0.785) * 1.15, Math.sin(i * 0.785) * 1.15, 2.38, 7)), cyl("lapis", 1.05, 0.55, 0, 0, 4.06, 14, 0.9), cyl("lapis", 0.9, 0.6, 0, 0, 4.61, 14, 0.45), cyl("lapisB", 0.45, 0.3, 0, 0, 5.21, 14, 0.14), cyl("gold", 0.11, 0.8, 0, 0, 5.5, 7, 0.01), box("void", 0.6, 0.12, 1.2, 0, -1.29, 0.2), ...rubble(rng, ["limeB", "limeD"], 3)];
/** Age 5: a great tank of molten metal on its legs. */
const crucible: Draw = (rng) => [...curb("soot", "sootB"), ...[-1, 1].flatMap((s) => [-1, 1].map((t) => box("steelB", 0.28, 0.28, 2, s * 0.95, t * 0.95, 0.2))), cyl("soot", 0.35, 1.8, 0, 0, 0.2, 10),
  frustum("oxB", 0.8, 1.35, 0.7, 12, 0, 0, 1.6), cyl("ox", 1.35, 2.2, 0, 0, 2.3, 12), ...[2.55, 3.3, 4.1].map((z) => cyl("soot", 1.42, 0.14, 0, 0, z, 12)), frustum("steelB", 1.38, 0.5, 0.7, 12, 0, 0, 4.5), cyl("hazard", 0.55, 0.16, 0, 0, 5.1, 12), cyl("molten", 0.4, 0.05, 0, 0, 5.26, 12), box("molten", 0.3, 0.08, 1.1, 0, -1.38, 2.7), rod([1.3, 0, 3], [1.3, -1, 0.3], 0.14, 0.14, "steel", 8), ...rubble(rng, ["slag", "oxB"], 4)];
/** Age 5: a crane tower of girders, its jib over the works, a ladle hung. */
const derrick: Draw = (rng) => {
  const out: P = [...curb("soot", "quarry")], at = (s: number, t: number, z: number): Vec3 => [s * (1.15 - z * 0.11), t * (1.15 - z * 0.11), z];
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod(at(s, t, 0.2), at(s, t, 5), 0.12, 0.09, "hazard", 4));
  for (let z = 0.4; z < 4.9; z += 0.9) for (const s of [-1, 1]) out.push(rod(at(-1, s, z), at(1, s, z + 0.9), 0.05, 0.05, "soot", 4), rod(at(s, -1, z), at(s, 1, z + 0.9), 0.05, 0.05, "soot", 4), rod(at(-1, s, z), at(1, s, z), 0.05, 0.05, "hazard", 4), rod(at(s, -1, z), at(s, 1, z), 0.05, 0.05, "hazard", 4));
  out.push(box("oxB", 1.4, 1.4, 0.9, 0, 0, 5), box("amber", 0.6, 0.06, 0.35, 0, -0.72, 5.35), box("soot", 1.6, 1.6, 0.14, 0, 0, 5.9), rod([0.6, 0, 6.1], [-1.4, -0.3, 6.4], 0.16, 0.1, "hazard", 4), box("soot", 0.7, 0.7, 0.55, 1.05, 0, 5.95), rod([0, 0, 6], [0, 0, 7], 0.08, 0.05, "soot", 4), rod([0, 0, 7], [-1.4, -0.3, 6.4], 0.025, 0.025, "steel", 4), rod([-1.25, -0.3, 6.35], [-1.25, -0.3, 4.2], 0.025, 0.025, "steel", 4), frustum("soot", 0.3, 0.45, 0.55, 10, -1.25, -0.3, 3.65), cyl("molten", 0.38, 0.05, -1.25, -0.3, 4.18, 10), ...rubble(rng, ["quarry", "ox"], 3));
  return out;
};
/** Age 6: the stair and lift shaft, the tallest thing left standing, its landings lit. */
const liftShaft: Draw = (rng) => [...curb("alloyD", "cementD"), box("cementD", 1.9, 1.9, 6, 0, 0, 0.2), ...range(5).flatMap((i) => [box("cement", 2.15, 2.15, 0.14, 0, 0, 1.2 + i * 1.1), box(i === 3 ? "violet" : "glassV", 0.4, 0.08, 0.6, 0, -0.98, 0.5 + i * 1.1)]),
  box("copper", 0.22, 0.22, 6.3, -1.02, -1.02, 0.2), box("copper", 0.22, 0.22, 6.3, 1.02, -1.02, 0.2), box("alloy", 2.2, 2.2, 0.7, 0, 0, 6.2), box("violet", 2.24, 2.24, 0.12, 0, 0, 6.5), box("alloyB", 1, 1, 0.6, 0.3, 0.3, 6.9, 0.3), rod([-0.5, -0.4, 6.9], [-0.7, -0.5, 8.4], 0.06, 0.03, "copper", 4), ...rubble(rng, ["cement", "cementD"], 4)];
/** Age 6: a pylon of the grid, a great coil and its violet crown. */
const pylonGrid: Draw = (rng) => {
  const out: P = [...curb("alloyD", "alloyB"), cyl("alloy", 1.3, 1.1, 0, 0, 0.2, 12), cyl("violet", 1.34, 0.12, 0, 0, 0.9, 12), cyl("cementD", 0.5, 3.4, 0, 0, 1.3, 10), ...range(6).map((i) => cyl(i % 3 === 2 ? "violet" : "copper", 1.2 - i * 0.11, 0.2, 0, 0, 1.6 + i * 0.5, 14))];
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([s * 1.2, t * 1.2, 0.2], [s * 0.35, t * 0.35, 5.2], 0.11, 0.07, "alloyC", 5));
  out.push(orb("violet", 0, 0, 5.2, 0.6), orb("violetB", 0, -0.35, 5.2, 0.35), ...[-1, 1].flatMap((s) => [rod([0, 0, 4.7], [s * 1.4, 0, 5.8], 0.09, 0.05, "alloy", 5), orb("violetB", s * 1.4, 0, 5.85, 0.14)]), ...rubble(rng, ["alloyB", "copper"], 4));
  return out;
};
/** Age 7: a radar keep, a great dish on a drum. */
const radar: Draw = (rng) => {
  const out: P = [...curb("pad", "burnt"), cyl("whiteB", 1.25, 2.6, 0, 0, 0.2, 14), cyl("orange7", 1.3, 0.2, 0, 0, 1.9, 14), cyl("navy", 1.28, 0.35, 0, 0, 2.8, 14), cyl("cyan", 1.31, 0.1, 0, 0, 2.92, 14), cyl("white", 1.4, 0.18, 0, 0, 3.15, 14), box("whiteD", 0.6, 0.6, 1.1, 0, 0.3, 3.33), box("burnt", 0.5, 0.1, 1.1, 0, -1.25, 0.2)];
  // the dish, turned to the eye and the sky
  const N = 14, at = (i: number, r: number, d: number): Vec3 => { const a = i / N * 6.283, u = Math.cos(a) * r, v = Math.sin(a) * r; return [u, -v * 0.6 + d * -0.8, 4.8 + v * 0.8 + d * -0.6]; };
  for (let i = 0; i < N; i++) out.push(...face("white", [at(i, 0.6, 0), at(i, 1.6, 0.45), at(i + 1, 1.6, 0.45), at(i + 1, 0.6, 0)]), ...face("whiteD", [at(0, 0, -0.15), at(i, 0.6, 0), at(i + 1, 0.6, 0)]), rod(at(i, 1.6, 0.45), at(i + 1, 1.6, 0.45), 0.05, 0.05, i % 2 ? "orange7" : "cyan", 4));
  out.push(...[0, 5, 9].map((i) => rod(at(i, 1.5, 0.45), at(0, 0, 1.1), 0.035, 0.035, "burnt", 4)), orb("cyan", ...at(0, 0, 1.15), 0.15), ...rubble(rng, ["whiteD", "orange7"], 4));
  return out;
};
/** Age 7: a launch gantry of red girders, a rocket still held. */
const gantryTower: Draw = (rng) => {
  const out: P = [...curb("pad", "concB")];
  for (const [s, t] of [[-1, 0.2], [-0.35, 0.2], [-0.35, 1.1], [-1, 1.1]]) out.push(rod([s * 1.15, t, 0.2], [s * 1.15, t, 6.6], 0.1, 0.08, "gantry", 4));
  for (let z = 0.4; z < 6; z += 0.8) out.push(rod([-1.15, 0.2, z], [-0.4, 0.2, z + 0.8], 0.04, 0.04, "gantry", 4), rod([-1.15, 1.1, z], [-1.15, 0.2, z + 0.8], 0.04, 0.04, "gantry", 4), box("pad", 0.95, 1.05, 0.07, -0.78, 0.65, z + 0.8));
  out.push(cyl("white", 0.65, 4.2, 0.45, -0.2, 0.5, 12), cyl("orange7", 0.68, 0.3, 0.45, -0.2, 1.6, 12), cyl("navy", 0.68, 0.22, 0.45, -0.2, 3.8, 12), frustum("whiteB", 0.65, 0.05, 1.3, 12, 0.45, -0.2, 4.7), cyl("burnt", 0.5, 0.35, 0.45, -0.2, 0.2, 10), ...[0, 2.1, 4.2].map((a) => box("orange7", 0.6, 0.12, 0.9, 0.45 + Math.cos(a) * 0.75, -0.2 + Math.sin(a) * 0.75, 0.3, a)), ...[2.6, 4.6].map((z) => rod([-0.5, 0.2, z], [0.3, -0.1, z], 0.09, 0.09, "gantry", 4)), orb("cyan", -0.75, 0.65, 6.8, 0.15), ...rubble(rng, ["burnt", "whiteD"], 3));
  return out;
};

export const TALL_ANNEXES: Record<string, Draw> = { pylon, domeTomb, ...RICH_ANNEXES, crucible, derrick, liftShaft, pylonGrid, radar, gantryTower };
