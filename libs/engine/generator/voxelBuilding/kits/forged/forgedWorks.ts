/**
 * The worked buildings of the hand ages (3 x 3): the sawyer's frame saw (age 2) and
 * the great hearth forge (age 3). Tarred beams, stone, forged iron, big wooden wheels.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { beam, block, courses, foot, glowWindow, lampPost, pipe, rivets, stain, streaks, tagged, wheel } from "./forgedParts.ts";
import { BELLOWS, GLOW, ROCK, TURN, WHEEL } from "./forgedMoving.ts";
import { box, cyl, smoke, type Rng } from "../drawing/hameauOutils.ts";
import { SMOKE_PART } from "../industry/worksMoving.ts";


/** The sawyer: a shingled roof over the back, and in front a great log under a frame saw driven by a big wooden wheel. */
export function sawFrame(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 51, 0.05, "wDust"), ...stain("wSawn", 0.85, 0.35, 0.74, 0.06, 3), ...stain("wSawn", 0.7, -0.55, -0.55, 0.058, 8), ...stain("wOil", 0.4, -0.8, 0.9, 0.062, 5)];
  // the foot: heavy sleepers under everything
  for (const y of [-1.3, -0.35, 0.3, 1.0]) out.push(...block("wTimber", 2.5 - Math.abs(y) * 0.25, 0.2, 0.1, 0, y, 0.03, "wTimberHi", 0.04), ...rivets([-0.9, y, 0.15], [0.9, y, 0.15], 3));
  // the roof on six tarred posts, the sawn stock in its shade
  for (const x of [-1.22, 0, 1.22]) out.push(...beam([x, -1.3, 0.1], [x, -1.3, 1.62], 0.1), ...beam([x, -0.76, 0.1], [x, -0.76, 1.24], 0.1));
  out.push(...courses(0, 2.62, -1.42, 1.76, -0.7, 1.3, 6, ["wShingle", "wShingleB", "wShingleHi"], 11, 11));
  for (let i = 0; i < 3; i++) out.push(...block(i % 2 ? "wSawn" : "wEnd", 1.0, 0.55, 0.13, -0.6, -0.82, 0.1 + i * 0.17));
  // the great log, pointing at us, squared by the saw on top: pale wood, dark bark, the growth rings at the end
  const lx = 0.3, lz = 0.53, r = 0.42;
  out.push(rod([lx, -0.3, lz], [lx, 1.25, lz], r, r * 0.96, "wTimber", 11), rod([lx, 1.25, lz], [lx, 1.27, lz], r * 0.88, r * 0.88, "wEnd", 11),
    rod([lx, 1.27, lz], [lx, 1.28, lz], r * 0.58, r * 0.58, "wTimber", 11), rod([lx, 1.28, lz], [lx, 1.29, lz], r * 0.44, r * 0.44, "wEnd", 9), rod([lx, 1.29, lz], [lx, 1.297, lz], r * 0.14, r * 0.14, "wTimberB", 6));
  for (const [a, y0] of [[0.5, -0.1], [2.4, 0.1], [2.8, 0.4], [0.2, 0.5]]) out.push(rod([lx + Math.cos(a) * r, y0, lz + Math.sin(a) * r], [lx + Math.cos(a) * r, y0 + 0.7, lz + Math.sin(a) * r], 0.04, 0.035, "wTimberB", 4));
  for (const y of [-0.05, 1.02]) out.push(rod([lx, y, lz], [lx, y + 0.09, lz], r * 1.05, r * 1.05, "wIron", 11));
  out.push(box("wEnd", 0.52, 1.5, 0.05, lx, 0.48, lz + r - 0.04), ...[-0.13, 0.13].map((d) => box("wTimberB", 0.02, 1.4, 0.012, lx + d, 0.46, lz + r + 0.008)), box("wPit", 0.05, 0.62, 0.014, lx, 0.96, lz + r + 0.01));
  // the gantry that straddles it
  for (const x of [lx - 0.6, lx + 0.6]) out.push(...beam([x, 0.62, 0.1], [x, 0.62, 1.7], 0.1), ...beam([x, 0.12, 0.1], [x, 0.56, 1.1], 0.06, "wTimber", false));
  out.push(...beam([lx - 0.76, 0.56, 1.78], [lx + 0.76, 0.56, 1.78], 0.085));
  // the frame saw, sawing: a pale sash and a broad bright blade with big teeth
  const saw: Primitive[] = [
    box("wSawn", 0.98, 0.11, 0.12, lx, 0.72, 1.5), box("wSawn", 0.98, 0.11, 0.12, lx, 0.72, 0.56),
    ...[-0.45, 0.45].map((d) => box("wSawn", 0.08, 0.09, 1.0, lx + d, 0.72, 0.56)),
    box("wPlateHi", 0.56, 0.04, 0.94, lx - 0.04, 0.77, 0.6),
    ...Array.from({ length: 5 }, (_, i) => rod([lx + 0.22, 0.77, 0.72 + i * 0.17], [lx + 0.4, 0.77, 0.64 + i * 0.17], 0.09, 0.006, "wPlateHi", 4)),
  ];
  out.push(...tagged(ROCK, saw));
  // the great wheel on its trestle, faded ochre on the rim, and the crank rope to the sash
  const [wx, wy, wz] = WHEEL;
  out.push(...beam([wx - 0.42, wy - 0.2, 0.08], [wx, wy - 0.2, wz], 0.1), ...beam([wx + 0.42, wy - 0.2, 0.08], [wx, wy - 0.2, wz], 0.1), rod([wx, wy - 0.3, wz], [wx, wy, wz], 0.09, 0.09, "wIron", 8));
  out.push(...tagged(TURN, [...wheel(wx, wy, wz, 0.51, "wOchre", "wTimber", { thick: 0.085, spokes: 6, teeth: 10 }), rod([wx + 0.25, wy + 0.16, wz + 0.2], [wx + 0.25, wy + 0.24, wz + 0.2], 0.06, 0.06, "wIronHi", 6)]));
  out.push(rod([wx, wy - 0.12, wz + 0.62], [lx - 0.4, 0.66, 1.62], 0.03, 0.03, "wRope", 5));
  // the sawn planks, stacked with their sticks: the output
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 5)); i++) {
    const z = 0.13 + i * 0.13;
    for (const dx of [-0.17, 0.17]) out.push(...block((i + (dx > 0 ? 1 : 0)) % 3 ? "wEnd" : "wSawn", 0.31, 1.02 - rng() * 0.1, 0.09, 1.12 + dx, 0.66, z, "", 0.02));
    for (const y of [0.3, 1.0]) out.push(box("wTar", 0.68, 0.08, 0.04, 1.12, y, z + 0.09));
  }
  out.push(cyl("wTimberB", 0.15, 0.24, -0.15, 1.18, 0.06, 8), cyl("wEnd", 0.12, 0.02, -0.15, 1.18, 0.3, 8), rod([-0.15, 1.18, 0.3], [0.02, 1.2, 0.62], 0.025, 0.025, "wTimberHi", 5), box("wIronHi", 0.16, 0.05, 0.11, -0.15, 1.18, 0.28, 0.2));
  out.push(...lampPost(-1.25, 1.22, 1.15));
  return out;
}

/** A tier of the hearth: a core faced with big stones, each standing out a little. */
function stones(w: number, d: number, h: number, x: number, y: number, z: number, rows: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [box("wSoot", w - 0.12, d - 0.12, h, x, y, z)], rh = h / rows;
  for (let j = 0; j < rows; j++) {
    const n = Math.max(2, Math.round(w / 0.42)), m = Math.max(2, Math.round(d / 0.45));
    const tone = () => rng() < 0.3 ? "wStoneB" : rng() < 0.15 ? "wStoneHi" : "wStone";
    for (let i = 0; i < n; i++) {
      for (const s of [-1, 1]) out.push(...block(tone(), w / n - 0.06, 0.13 + rng() * 0.1, rh - 0.05, x - w / 2 + (w / n) * (i + 0.5) + (j % 2 ? 0.05 : -0.03), y + s * (d / 2 - 0.08), z + j * rh, "", 0.05));
    }
    for (let i = 1; i < m - 1; i++) for (const s of [-1, 1]) out.push(...block(tone(), 0.16, d / m - 0.02, rh - 0.02, x + s * (w / 2 - 0.08), y - d / 2 + (d / m) * (i + 0.5), z + j * rh, "", 0.03));
  }
  const nc = Math.round(w / 0.36);
  for (let i = 0; i < nc; i++) out.push(...block(i % 3 === 1 ? "wSoot" : "wStoneB", w / nc - 0.04, d + 0.02 + rng() * 0.08, 0.07 + rng() * 0.03, x - w / 2 + (w / nc) * (i + 0.5), y, z + h, "", 0.04));
  return out;
}

/** The forge: one great stone hearth with its glowing mouth and black chimney, bellows on one side, anvil in front. */
export function hearthForge(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 21), ...stain("wSoot", 0.6, -0.2, 0.35, 0.12, 2), ...stain("wOil", 0.35, 0.8, 0.8, 0.122, 4)];
  const hx = -0.32, hy = -0.55;
  out.push(...stones(2.05, 1.3, 0.78, hx, hy, 0.12, 3, rng));
  // the mouth, ringed with old red bricks, under a brick hood
  const front = hy + 0.66;
  out.push(...glowWindow(hx, front, 0.2, 0.86, 0.54, 3));
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI;
    out.push(box("wRed", 0.17, 0.1, 0.13, hx - Math.cos(a) * 0.52, front + 0.02, 0.66 + Math.sin(a) * 0.2, 0, 0, a - Math.PI / 2));
  }
  out.push({ shape: "hull", role: "wBrickB", pos: [hx, hy - 0.08, 0.95], planes: [[0, 0, -1, 0], [0, 0, 1, 0.72], [1, 0, 0.55, 0.82], [-1, 0, 0.55, 0.82], [0, 1, 0.55, 0.56], [0, -1, 0.55, 0.56]] });
  out.push(...block("wIron", 1.72, 1.2, 0.1, hx, hy - 0.08, 0.93, "wIronHi", 0.03), ...rivets([hx - 0.75, hy + 0.54, 0.98], [hx + 0.75, hy + 0.54, 0.98], 6, 0.045));
  // iron ribs on the corners of the hood, soot licking down from the chimney
  for (const s of [-1, 1]) for (const t of [-1, 1]) out.push(rod([hx + s * 0.82, hy - 0.08 + t * 0.56, 1.0], [hx + s * 0.43, hy - 0.08 + t * 0.26, 1.69], 0.045, 0.04, "wIron", 4));
  out.push(...[-0.2, 0.04, 0.24].map((x, i) => rod([hx + x, hy + 0.13, 1.66], [hx + x * 1.3, hy + 0.33 + i * 0.05, 1.3 - i * 0.04], 0.07, 0.02, "wSoot", 4)));
  // the chimney, square, strapped, black with soot at the top
  out.push(...block("wBrickB", 0.68, 0.62, 0.62, hx, hy - 0.2, 1.62, "wBrickHi"), ...block("wBrick", 0.58, 0.52, 0.34, hx, hy - 0.2, 2.24), ...block("wSoot", 0.6, 0.54, 0.2, hx, hy - 0.2, 2.56),
    ...block("wIron", 0.76, 0.7, 0.09, hx, hy - 0.2, 2.74, "wIronHi", 0.02), box("wPit", 0.44, 0.38, 0.02, hx, hy - 0.2, 2.83),
    ...[1.82, 2.34].map((z) => box("wIron", 0.72, 0.66, 0.06, hx, hy - 0.2, z)), ...streaks(hx - 0.3, hx + 0.3, hy + 0.11, 1.82, 3, 0.2, 7));
  out.push(...smoke(hx, hy - 0.2, 3.05, 3, rng, 0.2).map((p) => ({ ...p, role: "wSoot", part: SMOKE_PART })));
  // on the warm ledge: soot, a few live coals, the tongs and a bar heating
  for (const [x, y] of [[-0.82, 0.35], [0.8, 0.5], [0.86, -0.2]]) out.push(...stain("wPit", 0.22, hx + x, hy + y, 0.995 + x * 0.004, 6));
  for (let i = 0; i < 7; i++) out.push(rock("wSoot", hx - 0.93 + rng() * 0.16, hy + rng() * 0.6 - 0.05, 1.02, 0.09, 0.08, 0.06, rng, 0.25, 0));
  out.push(...tagged(GLOW, [box("wGlow", 0.07, 0.07, 0.03, hx - 0.86, hy + 0.2, 1.05), box("wGlowHi", 0.05, 0.05, 0.03, hx - 0.92, hy + 0.35, 1.05)]));
  out.push(rod([hx + 0.82, hy - 0.35, 1.02], [hx + 0.92, hy + 0.5, 1.02], 0.022, 0.022, "wIronHi", 4), rod([hx + 0.95, hy - 0.35, 1.02], [hx + 0.9, hy + 0.5, 1.02], 0.022, 0.022, "wIronHi", 4));
  // the bellows: a pear of boards and pleated leather, its brass nozzle in the hearth
  const [bx, by] = BELLOWS;
  const pear = (role: string, z: number, h: number, k: number): Primitive => {
    const nose = 0.09 * k, tail = 0.4 * k, len = 0.66, slope = (tail - nose) / len, n = Math.hypot(slope, 1);
    return { shape: "hull", role, pos: [bx, by, z], planes: [[0, 0, -1, 0], [0, 0, 1, h], [-1, 0, 0, 0], [1, 0, 0, len], [1, 1, 0, len + tail - 0.14], [1, -1, 0, len + tail - 0.14], [-slope / n, 1 / n, 0, nose / n], [-slope / n, -1 / n, 0, nose / n]] };
  };
  out.push(...pipe([[hx + 0.96, by, 0.5], [bx + 0.04, by, 0.5]], 0.075, "wBrass", "wBrassHi"), pear("wTar", 0.12, 0.2, 1), ...block("wStoneB", 0.2, 0.34, 0.14, bx + 0.45, by, 0));
  out.push(...tagged(ROCK, [
    pear("wHide", 0.33, 0.08, 0.96), pear("wTar", 0.41, 0.07, 0.78), pear("wHide", 0.48, 0.08, 0.9), pear("wTar", 0.56, 0.06, 0.74),
    pear("wTimberHi", 0.62, 0.09, 1.05), pear("wTimber", 0.71, 0.025, 0.72), ...rivets([bx + 0.14, by, 0.75], [bx + 0.52, by, 0.75], 3, 0.055, "wBrassHi"),
    rod([bx + 0.6, by, 0.72], [bx + 0.7, by, 0.92], 0.05, 0.04, "wIron", 6), rod([bx + 0.7, by - 0.14, 0.92], [bx + 0.7, by + 0.14, 0.92], 0.045, 0.045, "wTimberHi", 6),
  ]));
  // a slate lean-to over the coal at the back right, and the coal
  for (const x of [0.78, 1.36]) out.push(...beam([x, -0.72, 0.1], [x, -0.72, 0.92], 0.075));
  out.push(...courses(1.02, 0.66, -1.4, 1.34, -0.66, 0.98, 3, ["wSlateB", "wSlate", "wSlate"], 4, 3), ...beam([0.78, -1.32, 0.1], [0.78, -1.32, 1.24], 0.075), ...beam([1.36, -1.32, 0.1], [1.36, -1.32, 1.24], 0.075));
  for (let i = 0; i < 9; i++) out.push(rock("wSoot", 0.85 + rng() * 0.45, -1.05 + rng() * 0.45, 0.16 + rng() * 0.12, 0.16, 0.14, 0.12, rng, 0.25, 0));
  // the anvil on its stump, big and clear in front
  const ax = -0.66, ay = 0.74;
  out.push(cyl("wTimberB", 0.32, 0.3, ax, ay, 0.08, 9), cyl("wEnd", 0.27, 0.012, ax, ay, 0.38, 9), cyl("wIron", 0.34, 0.06, ax, ay, 0.28, 9), ...block("wIron", 0.4, 0.28, 0.14, ax, ay, 0.39), ...block("wPlate", 0.74, 0.37, 0.19, ax, ay, 0.53, "wPlateHi", 0.04),
    box("wPlateHi", 0.7, 0.3, 0.014, ax, ay, 0.72), rod([ax + 0.36, ay, 0.64], [ax + 0.68, ay, 0.64], 0.12, 0.015, "wPlate", 6), rod([ax - 0.18, ay, 0.77], [ax + 0.2, ay + 0.4, 0.78], 0.034, 0.034, "wTimberHi", 5), box("wIron", 0.24, 0.14, 0.12, ax - 0.18, ay, 0.73, -0.75));
  // the quench trough, iron bound, and the bars made
  out.push(...block("wTimber", 0.78, 0.44, 0.3, 0.45, 0.95, 0.1, "wTimberHi"), box("wWater", 0.66, 0.32, 0.012, 0.45, 0.95, 0.402), ...[0.16, 0.74].map((x) => box("wIron", 0.07, 0.47, 0.33, x, 0.95, 0.1)));
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 7)); i++) out.push(...block(i % 3 ? "wIronHi" : "wRust", 0.11, 0.5, 0.075, 1.03 + (i % 3) * 0.13, 0.82 + (i % 2) * 0.03, 0.12 + Math.floor(i / 3) * 0.08, "", 0.02));
  out.push(...lampPost(-1.27, 1.18, 1.25));
  return out;
}
