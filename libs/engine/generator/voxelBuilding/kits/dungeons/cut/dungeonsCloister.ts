/**
 * The cloister of the age-4 dungeon as a cut shape, laid as the nave is (dungeonsCut.ts): an outer wall at x or y = ±H,
 * a walk under what is left of its lean-to, a colonnade at ±C and the garth in the middle tile. The colonnade has a
 * period of half a tile, so that it runs over any seam. A chapter house ends a wing, a washing fountain takes a bend,
 * the library tower a T. Pure.
 */
import { arch, brazier, COURSE, face, H, type Hole, heap, lancet, masonry, mossAt, move, pick, range, roots, skull, THICK, torn } from "../dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rock, rod, turned, type Vec3 } from "../../homes/homesTools.ts";

/** The height of the wall, the line of the colonnade, the head of its beam. */
const TALL = 1.35, C = 0.62, BEAM = 1.08, Y = -H - THICK / 2;
/** Sides as quarter turns from what is seen along -y. */
const N = 0, E = 1, S = 2, W = 3;

type Look = "window" | "plain" | "arcade" | "breach" | "spout" | "stub";

/** A length of the outer wall on side `s`, from `a` to `b` along it. */
function wall(s: number, a: number, b: number, look: Look, rng: Rng): Primitive[] {
  const mid = (a + b) / 2, out: Primitive[] = [], holes: Hole[] = [];
  let top = (_x: number) => TALL;
  if (look === "arcade") holes.push([mid - 0.36, mid + 0.36, 0.3, 1.14]);
  if (look === "breach") top = (x) => Math.min(TALL, 0.3 + Math.floor(Math.abs(x - mid) / 0.17) * COURSE * 1.4);
  out.push(...masonry(a, b, -H, THICK, top, rng, holes));
  if (look === "window") out.push(...lancet(mid, Y, 0.45, 0.24, 0.65));
  if (look === "plain") out.push(...mossAt(mid, -H, TALL - 0.16, (b - a) * 0.55, THICK + 0.05, rng), ...roots(mid, Y - 0.02, 1.15, rng, 2));
  if (look === "arcade") {
    out.push(cyl("dTrim", 0.06, 0.58, mid, -H, 0.3, 8), box("dTrimB", 0.18, 0.32, 0.08, mid, -H, 0.84), box("dTrim", 0.8, 0.36, 0.06, mid, -H, 0.28),
      ...[-0.18, 0.18].flatMap((d) => arch(mid + d, -H, 0.9, 0.36, 0.2, 0.06)));
  }
  if (look === "breach") out.push(...heap(mid, -1.32, 0.3, 0.07, 0.2, rng, 5), ...heap(mid, -0.85, 0.32, 0.18, 0.32, rng, 6));
  if (look === "spout") {
    out.push(box("dTrimB", 0.42, 0.1, 0.36, mid, -H + 0.17, 0.62), rock("dVerd", mid, -H + 0.25, 0.82, 0.12, 0.07, 0.13, () => 0.5, 0.12, 1),
      rod([mid, -H + 0.3, 0.74], [mid, -H + 0.38, 0.3], 0.025, 0.035, "dWaterB", 6), box("dSD", 0.62, 0.26, 0.26, mid, -H + 0.32, 0), box("dWater", 0.5, 0.16, 0.02, mid, -H + 0.32, 0.26));
  }
  return turned(out, s * Q);
}

/** The colonnade of side `s`, from `a` to `b` along it; `lost`: a shaft has gone down, its arches with it. */
function gallery(s: number, a: number, b: number, rng: Rng, lost = false): Primitive[] {
  const out: Primitive[] = [], inside = (x: number) => x > a - 1e-6 && x < b + 1e-6;
  const shafts = range(12).map((k) => -2.75 + k * 0.5).filter((x) => inside(x - 0.06) && inside(x + 0.06));
  const down = lost && shafts.length ? pick(rng, shafts) : undefined;
  for (const x of shafts) {
    if (x === down) out.push(cyl("dTrimB", 0.07, 0.24, x, -C, 0.06, 8), rod([x - 0.1, -C + 0.16, 0.12], [x + 0.3, -C + 0.34, 0.12], 0.065, 0.065, "dTrim", 8));
    else out.push(box("dTrimB", 0.2, 0.2, 0.08, x, -C, 0.06), cyl("dTrim", 0.065, 0.6, x, -C, 0.14, 8), box("dTrimB", 0.19, 0.19, 0.08, x, -C, 0.72));
  }
  // the arches, each half from its shaft to the middle of the bay, so that a tile holds its own
  const at = (u: number, x: number): Vec3 => [x - 0.25 * Math.cos(u * Math.PI), -C, 0.8 + 0.22 * Math.sqrt(Math.max(0, 1 - Math.abs(1 - 2 * u) ** 1.7))];
  for (let x = -2.5; x <= 2.5; x += 0.5) {
    for (const i of range(6)) {
      const p = at(i / 6, x), q = at((i + 1) / 6, x), m = (p[0] + q[0]) / 2;
      if (inside(m) && !(down !== undefined && Math.abs(x - down) < 0.3)) out.push(rod(p, q, 0.045, 0.045, i % 2 ? "dTrim" : "dTrimB", 4));
    }
  }
  if (down === undefined) out.push(box("dTrimB", b - a, 0.16, 0.08, (a + b) / 2, -C, BEAM - 0.04));
  return turned(out, s * Q);
}

/** What is left of the lean-to over the walk of side `s`, from `a` to `b`, its edge torn. */
function leanTo(s: number, a: number, b: number, rng: Rng): Primitive[] {
  const far = b - rng() * 0.18, z = BEAM + 0.05, high = TALL + 0.12;
  const out = [
    ...face("dVerdB", [[a, -H, high], [far, -H, high], [far - rng() * 0.12, -C + 0.04, z], [a, -C + 0.04, z]], 0.09),
    ...range(3).map((i) => rod([a + (i + 0.5) * ((far - a) / 3), -H, high + 0.05], [a + (i + 0.5) * ((far - a) / 3), -C + 0.02, z + 0.05], 0.022, 0.022, "dVerd", 4)),
  ];
  return turned(out, s * Q);
}

/** The paving of the walk and, within the colonnade, the lawn of the garth: `open` the sides it runs on to (N, E, S, W). */
function floor(x0: number, x1: number, y0: number, y1: number, lawn: readonly (readonly [number, number, number, number])[], rng: Rng): Primitive[] {
  const out: Primitive[] = [box("dFloor", x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0)];
  for (let i = 0; i < (x1 - x0) * (y1 - y0) * 1.4; i++) out.push(box(pick(rng, ["dFloorB", "dSD"]), 0.26, 0.22, 0.012 + rng() * 0.015, x0 + 0.2 + rng() * Math.max(0, x1 - x0 - 0.4), y0 + 0.2 + rng() * Math.max(0, y1 - y0 - 0.4), 0.06, rng() * 0.3));
  for (const [a, b, c, d] of lawn) {
    out.push(box("dMoss", b - a, d - c, 0.04, (a + b) / 2, (c + d) / 2, 0.06));
    for (let i = 0; i < (b - a) * (d - c) * 6; i++) out.push(box("dMossB", 0.12 + rng() * 0.1, 0.1 + rng() * 0.08, 0.012, a + 0.1 + rng() * Math.max(0, b - a - 0.2), c + 0.1 + rng() * Math.max(0, d - c - 0.2), 0.1, rng() * 3));
  }
  return out;
}
/** The low stones about the garth, along side `s` from `a` to `b`. */
const curb = (s: number, a: number, b: number): Primitive[] => turned([box("dSC", b - a, 0.09, 0.13, (a + b) / 2, -C + 0.14, 0.06)], s * Q);

/** A corner pier of the outer wall. */
function pier(x: number, y: number, rng: Rng, n = 5): Primitive[] {
  return [...range(n).map((j) => box(pick(rng, ["dS", "dS", "dSB", "dSC"]), 0.42, 0.42, COURSE - 0.015, x, y, j * COURSE)), box("dTrimB", 0.5, 0.5, 0.09, x, y, n * COURSE)];
}
/** A square shaft where two colonnades meet. */
const corner = (x: number, y: number): Primitive[] => [box("dTrimB", 0.22, 0.22, 0.08, x, y, 0.06), box("dTrim", 0.16, 0.16, 0.86, x, y, 0.14), box("dTrimB", 0.22, 0.22, 0.12, x, y, 1.0)];
/** The inner angle of the corner `c` (0 NE, 1 SE): the outer walls and the colonnades that turn there. */
function angle(c: number, rng: Rng): Primitive[] {
  const sx = c < 2 ? 1 : -1, sy = c === 1 || c === 2 ? 1 : -1, s = (c + 1) % 4;
  return [
    ...wall(c, H + 0.12, 1.5, "stub", rng), ...wall(s, -1.5, -H - 0.12, "stub", rng), ...pier(sx * H, sy * H, rng),
    ...gallery(c, C, 1.5, rng), ...gallery(s, -1.5, -C, rng), ...corner(sx * C, sy * C),
  ];
}

/** A dead tree of the garth. */
function tree(x: number, y: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [rod([x, y, 0.06], [x + 0.05, y - 0.04, 0.95], 0.1, 0.06, "dRoot", 6)];
  for (const [dx, dy, z] of [[-0.38, 0.1, 1.4], [0.34, 0.22, 1.55], [0.2, -0.32, 1.3], [-0.1, -0.14, 1.75]]) {
    out.push(rod([x + 0.04, y - 0.03, 0.9], [x + dx, y + dy, z], 0.042, 0.01, "dRoot", 5), rod([x + dx * 0.6, y + dy * 0.6, z * 0.86], [x + dx * 1.15, y + dy * 0.3, z * 0.95 + 0.1], 0.02, 0.005, "dRoot", 4));
  }
  return [...out, ...heap(x, y, 0.25, 0.25, 0.08, rng, 3)];
}
/** A round basin of black water, its stone stem still up. */
const basin = (r: number): Primitive[] => [cyl("dSC", r, 0.2, 0, 0, 0.1, 8), cyl("dWater", r - 0.08, 0.02, 0, 0, 0.3, 8), cyl("dTrimB", 0.08, 0.34, 0, 0, 0.3, 6), cyl("dTrim", 0.08, 0.1, 0, 0, 0.64, 8, 0.19), cyl("dWaterB", 0.15, 0.02, 0, 0, 0.73, 8)];

// ---------- the cut tiles ----------

/** A row of the straight wing: 0 with its arcades, 1 burst, 2 with its fountain. */
function row(look: number, rng: Rng): Primitive[] {
  const h = 0.5;
  const out: Primitive[] = [
    ...floor(-H, H, -h, h, [[-C + 0.14, C - 0.14, -h, h]], rng), ...curb(W, -h, h), ...curb(E, -h, h),
    ...wall(W, -h, h, look === 0 ? "arcade" : look === 1 ? "breach" : "spout", rng), ...wall(E, -h, h, look === 1 ? "plain" : "arcade", rng),
    ...gallery(E, -h, h, rng), ...gallery(W, -h, h, rng, look === 1),
  ];
  if (look === 0) out.push(...leanTo(E, -h, h, rng), ...tree(0.02, 0.06, rng));
  if (look === 1) {
    out.push(...face("dVerdB", [[-0.5, -0.34, 0.12], [0.2, -0.24, 0.42], [0.3, 0.28, 0.4], [-0.45, 0.34, 0.12]], 0.09),
      cyl("dTrimB", 0.13, 0.2, 0.12, -0.02, 0.1, 8), rod([-0.3, 0.3, 0.2], [0.34, 0.14, 0.2], 0.09, 0.09, "dTrim", 8), ...heap(-0.1, 0, 0.3, 0.3, 0.3, rng, 6));
  }
  if (look === 2) out.push(...leanTo(W, -h, h, rng), ...basin(0.36), ...skull(0.2, -0.36, 0.1, 1.2));
  return out;
}

/** The gable row that closes a wing: its door, the walk and colonnade across. */
function end(rng: Rng): Primitive[] {
  const high = (x: number) => 2.25 - Math.floor(Math.abs(x) / 0.24) * COURSE;
  return [
    ...move(floor(-H, H, -0.5, 0.5, [[-C + 0.14, C - 0.14, -C + 1.12, 0.5]], rng), 0, -1),
    ...masonry(-0.5, 0.5, -H, THICK, high, rng, [[-0.3, 0.3, 0, 0.9]]),
    ...masonry(-H + 0.1, -0.5, -H, THICK, torn(-H, -0.5, TALL, 0.3, rng), rng), ...masonry(0.5, H - 0.1, -H, THICK, torn(0.5, H, TALL, 0.4, rng), rng),
    box("dVoid", 0.6, 0.05, 0.85, 0, -H + 0.08, 0), ...arch(0, Y - 0.02, 0.68, 0.66, 0.36, 0.08), ...lancet(0, Y, 1.3, 0.28, 0.55),
    ...wall(W, 0.5, H - 0.1, "stub", rng), ...wall(E, 0.1 - H, -0.5, "stub", rng), ...pier(-H, -H, rng), ...pier(H, -H, rng),
    ...gallery(N, -C, C, rng), ...gallery(W, 0.5, C, rng), ...gallery(E, -C, -0.5, rng), ...corner(-C, -C), ...corner(C, -C),
  ];
}

/** The floor and the garth of a whole 3x3 open to the east and south, and to the north when `north`. */
function crossing(north: boolean, rng: Rng): Primitive[] {
  const c = C - 0.14;
  return [
    ...floor(-H, H, -H, H, [[-c, c, -c, c], [c, 1.5, -c, c], [-c, c, c, 1.5], ...north ? [[-c, c, -1.5, -c] as const] : []], rng),
    ...move(floor(-(1.5 - H) / 2, (1.5 - H) / 2, -H, H, [], rng), (1.5 + H) / 2, 0), ...move(floor(-H, H, -(1.5 - H) / 2, (1.5 - H) / 2, [], rng), 0, (1.5 + H) / 2),
    ...north ? move(floor(-H, H, -(1.5 - H) / 2, (1.5 - H) / 2, [], rng), 0, -(1.5 + H) / 2) : [],
    // something on each arm of the garth: the tombs of the brothers, a column down
    ...grave(0.92, 0, rng), ...turned(grave(0.92, 0, rng), Q), ...north ? [...heap(0, -0.92, 0.22, 0.2, 0.14, rng, 3), rod([-0.28, -1.0, 0.18], [0.24, -0.82, 0.18], 0.09, 0.09, "dTrim", 8)] : [],
  ];
}
/** A slab on the lawn, its cross leaning. */
const grave = (x: number, y: number, rng: Rng): Primitive[] => {
  const lean = (rng() - 0.5) * 0.3;
  return [box("dSC", 0.5, 0.3, 0.08, x, y, 0.1), box("dTrimB", 0.09, 0.09, 0.44, x + 0.18, y, 0.12, 0, 0, lean), box("dTrimB", 0.09, 0.26, 0.08, x + 0.18 + Math.sin(lean) * 0.3, y, 0.4, 0, 0, lean)];
};

/** A bend (open east and south): the outer walls on the north and west, the colonnade about the corner, the dead tree. */
function turn(rng: Rng): Primitive[] {
  return [
    ...crossing(false, rng),
    ...wall(N, -H + 0.1, -0.5, "stub", rng), ...wall(N, -0.5, 0.5, "arcade", rng), ...wall(N, 0.5, 1.5, "window", rng),
    ...wall(W, -1.5, -0.5, "window", rng), ...wall(W, -0.5, 0.5, "arcade", rng), ...wall(W, 0.5, H - 0.1, "stub", rng), ...pier(-H, -H, rng),
    ...gallery(N, -C, 1.5, rng), ...gallery(W, -1.5, C, rng), ...corner(-C, -C), ...angle(1, rng), ...leanTo(N, -H, 0.5, rng),
    ...tree(0, 0.02, rng), ...heap(0.2, 0.2, 0.3, 0.3, 0.1, rng, 4),
  ];
}

/** A T (open north, east and south): the west wall runs through, the well of the garth. */
function fork(rng: Rng): Primitive[] {
  return [
    ...crossing(true, rng),
    ...wall(W, -1.5, -0.5, "arcade", rng), ...wall(W, -0.5, 0.5, "window", rng), ...wall(W, 0.5, 1.5, "arcade", rng),
    ...gallery(W, -1.5, 1.5, rng), ...angle(0, rng), ...angle(1, rng), ...leanTo(W, -0.7, 1.0, rng),
    // the well, its two posts and what is left of its beam
    cyl("dSC", 0.36, 0.34, 0, 0, 0.1, 8), cyl("dVoid", 0.27, 0.02, 0, 0, 0.44, 8), ...[-1, 1].map((s) => box("dRoot", 0.08, 0.08, s < 0 ? 1.0 : 0.6, 0, s * 0.33, 0.1)),
    rod([0, -0.33, 1.08], [0, 0.1, 0.92], 0.035, 0.035, "dRoot", 5), ...heap(0.25, 0.3, 0.2, 0.2, 0.1, rng, 4),
  ];
}

// ---------- the end of a wing: the chapter house (front to -y) ----------

function chapter(rng: Rng): Primitive[] {
  const gable = (x: number) => 2.4 - Math.floor(Math.abs(x) / 0.34) * COURSE;
  const wheel = (i: number): Vec3 => { const a = (i / 10) * Math.PI * 2; return [Math.cos(a) * 0.24, Y - 0.02, 1.8 + Math.sin(a) * 0.24]; };
  const out: Primitive[] = [
    ...floor(-H, H, -H, 1.5, [], rng),
    // three arches in the front, the middle one the door
    ...masonry(-H + 0.1, H - 0.1, -H, THICK, gable, rng, [[-0.3, 0.3, 0, 1.2], [-0.9, -0.5, 0.45, 1.05], [0.5, 0.9, 0.45, 1.05]]),
    ...arch(0, Y - 0.02, 0.86, 0.68, 0.46, 0.09), ...[-0.7, 0.7].flatMap((x) => arch(x, Y - 0.02, 0.82, 0.46, 0.3, 0.07)),
    ...range(10).filter((i) => i !== 2).map((i) => rod(wheel(i), wheel(i + 1), 0.055, 0.055, i % 2 ? "dTrim" : "dTrimB", 4)),
    box("dVoid", 0.3, 0.04, 0.3, 0, Y, 1.65), ...[0, 1, 2].map((i) => rod(wheel(i * 2 + 4), [0, Y - 0.02, 1.8], 0.028, 0.028, "dTrimB", 4)),
    ...pier(-H, -H, rng, 6), ...pier(H, -H, rng, 4),
  ];
  for (const s of [W, E]) {
    // (west is seen from south to north, east from north to south)
    const rows: [number, number, Look][] = s === W ? [[0.5, H - 0.1, "stub"], [-0.5, 0.5, "window"], [-1.5, -0.5, "window"]] : [[0.1 - H, -0.5, "stub"], [-0.5, 0.5, "window"], [0.5, 1.5, "plain"]];
    for (const [a, b, look] of rows) out.push(...wall(s, a, b, look, rng));
  }
  // the benches of the chapter, the seat of the abbot, the shafts of the lost vault
  for (const s of [-1, 1]) {
    out.push(box("dSD", 0.26, 1.7, 0.2, s * (H - 0.29), 0.05, 0.06), box("dTrimB", 0.3, 1.7, 0.05, s * (H - 0.29), 0.05, 0.26),
      cyl("dTrimB", 0.11, s < 0 ? 1.3 : 0.55, s * 0.48, 0.25, 0.06, 8), cyl("dTrim", 0.17, 0.09, s * 0.48, 0.25, 0.06, 8), ...brazier(s * 0.78, -0.7, 0.06, 0.75));
  }
  out.push(box("dSC", 0.6, 0.34, 0.14, 0, -0.72, 0.06), box("dTrim", 0.4, 0.26, 0.34, 0, -0.72, 0.2), box("dTrim", 0.46, 0.08, 0.6, 0, -0.84, 0.5), box("dBanner", 0.22, 0.28, 0.02, 0, -0.72, 0.54),
    rod([-0.3, 0.75, 0.2], [0.35, 0.55, 0.18], 0.1, 0.1, "dTrimB", 8), ...heap(0.1, 0.4, 0.4, 0.35, 0.2, rng, 6), ...skull(-0.2, 0.05, 0.1, 1.2));
  return out;
}

// ---------- the annex of a bend: the washing fountain ----------

function lavabo(rng: Rng): Primitive[] {
  const R = H / Math.cos(Math.PI / 8), at = (i: number, r: number, z: number): Vec3 => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  const out: Primitive[] = [
    ...crossing(false, rng), ...angle(1, rng),
    ...wall(N, 0.47, 1.5, "window", rng), ...wall(W, -1.5, -0.47, "window", rng), ...wall(N, -0.47, 0.47, "arcade", rng), ...wall(W, -0.47, 0.47, "arcade", rng),
    ...gallery(N, C, 1.5, rng), ...gallery(W, -1.5, -C, rng),
  ];
  // eight piers; the arches between them to the outside, the roof of verdigris half gone
  for (const i of range(8)) {
    const p = at(i, R, 0), h = i === 1 ? 0.7 : 1.75;
    out.push(cyl("dTrimB", 0.13, 0.12, p[0], p[1], 0.06, 8), cyl("dTrim", 0.09, h, p[0], p[1], 0.18, 8), box("dTrimB", 0.24, 0.24, 0.1, p[0], p[1], 0.18 + h));
  }
  // (face i lies between the piers i and i + 1; its middle looks at (i + 1) * 45°)
  for (const i of [2, 3, 4, 5, 6]) {
    const a = at(i, R, 1.9), b = at(i + 1, R, 1.9), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    out.push(rod(a, b, 0.08, 0.08, "dTrimB", 4));
    for (const k of [0, 1]) {
      const from = k ? b : a;
      out.push(rod([from[0], from[1], 1.45], [mid[0], mid[1], 1.84], 0.05, 0.05, "dTrim", 4));
    }
    if (i >= 3 && i <= 5) {
      const top = 2.75 - (i === 5 ? 0.35 : 0), k = i === 5 ? 0.6 : 0.25;
      out.push(...face(i % 2 ? "dVerdB" : "dVerd", [at(i, R, 1.98), at(i + 1, R, 1.98), at(i + 1, R * k, top), at(i, R * k, top)], 0.08), rod(at(i, R, 2.0), at(i, R * k, top + 0.03), 0.04, 0.04, "dVerd", 4));
    } else out.push(rod(at(i, R, 1.98), at(i, R * 0.6, 2.4), 0.04, 0.04, "dRoot", 4));
  }
  // the fountain in two bowls, and its four thin falls
  out.push(cyl("dSD", 0.78, 0.12, 0, 0, 0.1, 8), cyl("dSC", 0.66, 0.26, 0, 0, 0.22, 8), cyl("dWater", 0.56, 0.02, 0, 0, 0.48, 8), cyl("dTrimB", 0.12, 0.55, 0, 0, 0.48, 8),
    cyl("dTrim", 0.12, 0.12, 0, 0, 1.03, 8, 0.32), cyl("dWaterB", 0.26, 0.02, 0, 0, 1.14, 8), cyl("dTrimB", 0.05, 0.3, 0, 0, 1.14, 6), rock("dVerd", 0, 0, 1.52, 0.1, 0.1, 0.12, () => 0.5, 0.1, 1),
    ...[[-1, 0], [0, -1], [1, 0], [0, 1]].map(([x, y]) => rod([x * 0.3, y * 0.3, 1.12], [x * 0.46, y * 0.46, 0.5], 0.018, 0.03, "dWaterB", 5)));
  return out;
}

// ---------- the annex of a T: the library tower ----------

function library(rng: Rng): Primitive[] {
  const out: Primitive[] = [...crossing(true, rng), ...angle(0, rng), ...angle(1, rng), ...wall(W, -1.5, -0.62, "window", rng), ...wall(W, 0.62, 1.5, "window", rng)];
  const x = -0.68, R = 0.58, books = ["dBanner", "dVerd", "dBone", "dRoot", "dVerdB"];
  // the south and east faces whole, the north and west torn open on the shelves
  for (const [s, h, open] of [[N, 1.5, true], [E, 3.0, false], [S, 3.3, false], [W, 1.2, true]] as const) {
    const part = masonry(-R, R, -R, 0.2, torn(-R, R, h, open ? 0.6 : 0.3, rng), rng);
    if (!open) part.push(...s === E ? lancet(0, -R - 0.1, 1.75, 0.3, 0.75) : [], box("dTrimB", 2 * R + 0.14, 0.28, 0.08, 0, -R, 1.5));
    out.push(...move(turned(part, s * Q), x, 0));
  }
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const h = sx < 0 && sy < 0 ? 1.8 : sx > 0 && sy > 0 ? 3.6 : 3.0;
    out.push(box("dSB", 0.24, 0.24, h, x + sx * R, sy * R, 0), box("dTrimB", 0.3, 0.3, 0.09, x + sx * R, sy * R, h));
  }
  // the shelves against the far faces, their books
  for (const z of [0.5, 1.3, 2.1]) {
    out.push(box("dRoot", 0.92, 0.2, 0.05, x, R - 0.22, z), box("dRoot", 0.2, 0.72, 0.05, x + R - 0.22, -0.08, z));
    for (let u = -0.38; u < 0.4; u += 0.24) if (rng() < 0.75) out.push(box(pick(rng, books), 0.09, 0.14, 0.2 + rng() * 0.12, x + u, R - 0.23, z + 0.05, 0, 0, rng() < 0.2 ? 0.3 : 0));
  }
  out.push(...face("dVerdB", [[x + R, R, 3.5], [x - R, R, 3.2], [x - 0.1, 0.1, 4.2]], 0.08), ...face("dVerd", [[x + R, -R, 3.05], [x + R, R, 3.5], [x - 0.1, 0.1, 4.2]], 0.08),
    rod([x - 0.1, 0.1, 4.2], [x - 0.1, 0.1, 4.55], 0.025, 0.025, "dIron", 4));
  // what fell out of it
  for (const i of range(4)) out.push(box(pick(rng, books), 0.2, 0.14, 0.05, 0.05 + rng() * 0.45, -0.4 + rng() * 0.8, 0.11 + (i % 3) * 0.03, rng() * 3));
  out.push(...heap(x, -0.8, 0.45, 0.2, 0.3, rng, 4), rod([-0.2, -0.5, 0.15], [0.4, 0.2, 0.2], 0.05, 0.05, "dRoot", 5), ...brazier(0.34, 0.4, 0.1, 0.8));
  return out;
}

/** The drawing of each part, on its 3x3; `at`: the row of a `Line`. */
export const CLOISTER_PARTS: Readonly<Record<string, (rng: Rng, at: number) => Primitive[]>> = {
  End: end,
  Line: (rng, at) => row(at, rng),
  Turn: turn,
  Fork: fork,
};
/** The parts of what joins the cloister. */
export const CLOISTER_JOINED: Readonly<Record<string, Record<string, (rng: Rng) => Primitive[]>>> = { dchapter: { Head: chapter }, dlavabo: { Turn: lavabo }, dlibrary: { Fork: library } };
