/**
 * The buildings of the age-6 dungeon (the dead junction about its reactor) as cut shapes, laid as the nave is
 * (dungeonsCut.ts): turbine halls of pale concrete under the ribs of their vaults, low alloy vaults with a violet seam,
 * office blocks with their floors laid bare. Walls at x or y = ±H, the same height at every edge of a tile. Each has
 * its wing end and two tall annexes. Pure.
 */
import { COURSE, H, move, pick, range, THICK, torn } from "./dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rock, rod, spun, turned, type Vec3 } from "./homesTools.ts";

type P = Primitive[];
type Parts = Readonly<Record<string, (rng: Rng, at: number) => P>>;

/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;
type Look = "window" | "plain" | "breach" | "door" | "stub";

/** What one of the three buildings is made of. */
interface Shell {
  kind: "turbine" | "vault" | "office";
  /** The height of its walls. */
  h: number;
  walls: readonly string[];
  cap: string;
  floor: string;
  slab: readonly string[];
}
const TURB: Shell = { kind: "turbine", h: 1.3, walls: ["cement", "cement", "slab6", "slab6B"], cap: "copper", floor: "ash6B", slab: ["ash6", "cementD"] };
const VAULT: Shell = { kind: "vault", h: 0.8, walls: ["alloyB", "alloyB", "alloy"], cap: "alloyC", floor: "alloyD", slab: ["alloy", "alloyB"] };
const OFFICE: Shell = { kind: "office", h: 1.05, walls: ["ash6", "ash6B", "ash6", "cementD"], cap: "cement", floor: "ash6B", slab: ["slab6B", "cementD"] };
/** The head of the upper floor of the offices. */
const UP = 2.15;

const debris = (x: number, y: number, rx: number, ry: number, rng: Rng, n = 8, roles: readonly string[] = ["cementD", "ash6B", "alloyB", "copper"]): P =>
  range(n).map((i) => rock(pick(rng, roles), x + (rng() - 0.5) * 2 * rx, y + (rng() - 0.5) * 2 * ry, 0.1 + (i % 3) * 0.04, 0.09 + rng() * 0.09, 0.08 + rng() * 0.08, 0.07 + rng() * 0.07, rng, 0.45, 0));
const orb = (role: string, x: number, y: number, z: number, r: number): Primitive => ({ shape: "blob", detail: 1, role, jitter: 0.02, seed: 5, pos: [x, y, z], scale: [r, r, r] });
const frustum = (role: string, r0: number, r1: number, h: number, sides: number, x: number, y: number, z: number, phase = 0): Primitive => ({ shape: "frustum", r0, r1, h, sides, role, pos: [x, y, z], phase });
/** A ring of rods: flat at `z` about (x, y). */
const hoop = (x: number, y: number, z: number, r: number, t: number, role: string, n = 12): P =>
  range(n).map((i) => { const a = i * 6.283 / n, b = (i + 1) * 6.283 / n; return rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], t, t, role, 4); });
/** A ring standing in the face -y. */
const eye = (x: number, y: number, z: number, r: number, t: number, role: string, n = 12): P =>
  range(n).map((i) => { const a = i * 6.283 / n, b = (i + 1) * 6.283 / n; return rod([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], t, t, role, 4); });

// ---------- walls ----------

/** Blocks course on course from x0 to x1 on the line y = -H, up to `top`, around the holes. */
function courses(st: Shell, x0: number, x1: number, top: (x: number) => number, rng: Rng, holes: [number, number, number, number][] = []): P {
  const out: P = [], tall = st.kind === "office" ? COURSE * 1.75 : COURSE, long = st.kind === "office" ? 1 : st.kind === "vault" ? 0.7 : 0.55;
  for (let j = 0; j < 12; j++) {
    const z = j * tall;
    for (let a = x0; a < x1 - 0.02;) {
      let w = a === x0 && j % 2 && st.kind === "turbine" ? long * 0.6 : long;
      if (x1 - a - w < 0.2) w = x1 - a;
      let parts: [number, number][] = [[a, a + w]];
      for (const [h0, h1, z0, z1] of holes) {
        if (z + tall <= z0 + 0.01 || z >= z1 - 0.01) continue;
        parts = parts.flatMap(([p, q]) => ([[p, Math.min(q, h0)], [Math.max(p, h1), q]] as [number, number][]).filter(([s, t]) => t - s > 0.05));
      }
      for (const [p, q] of parts) {
        const high = Math.min(top((p + q) / 2), z + tall);
        if (high - z < tall * 0.45) continue;
        out.push(box(pick(rng, st.walls), q - p - 0.016, THICK - 0.03, high - z - 0.014, (p + q) / 2, -H, z), box("alloyD", q - p, THICK - 0.09, high - z - 0.002, (p + q) / 2, -H, z));
      }
      a += w;
    }
  }
  return out;
}

/** One tile of wall on side `s`, from `a` to `b` along it (seen from outside, left to right). */
function wall(st: Shell, s: number, a: number, b: number, look: Look, rng: Rng): P {
  const mid = (a + b) / 2, len = b - a, y = -H - THICK / 2, h = st.h, out: P = [];
  const flat = (_x: number) => h;
  if (look === "breach") {
    out.push(...courses(st, a, b, (x) => Math.min(h, 0.22 + Math.abs(x - mid) * 2.2), rng), ...debris(mid, -1.3, 0.3, 0.1, rng, 6), ...debris(mid, -0.82, 0.3, 0.16, rng, 5),
      rod([mid - 0.3, -H, h * 0.6], [mid + 0.25, -0.7, 0.1], 0.035, 0.035, st.kind === "vault" ? "violet" : "copper", 4));
  } else if (look === "door") {
    const tall = Math.min(h - 0.05, 0.95);
    out.push(...courses(st, a, b, flat, rng, [[mid - 0.3, mid + 0.3, 0, tall]]), ...[-1, 1].map((k) => box(st.kind === "office" ? "copper" : "alloy", 0.09, 0.38, tall, mid + k * 0.33, -H, 0)));
    out.push(box(st.kind === "turbine" ? "copper" : "alloyC", 0.8, 0.4, 0.11, mid, -H, tall));
  } else if (look === "window" && st.kind === "turbine") {
    // a round vent high in the concrete
    out.push(...courses(st, a, b, flat, rng), cyl("alloyD", 0.02, 0.01, mid, y, 0.8, 6), rod([mid, y + 0.03, 0.75], [mid, y - 0.02, 0.75], 0.24, 0.24, "alloyD", 12), ...eye(mid, y - 0.04, 0.75, 0.26, 0.05, "copper"),
      ...[-0.1, 0.05].map((dz) => box("cementD", 0.42, 0.04, 0.05, mid, y - 0.04, 0.75 + dz)));
  } else if (look === "window" && st.kind === "vault") {
    // a slot with the glow behind
    out.push(...courses(st, a, b, flat, rng), box("alloyD", 0.5, 0.06, 0.3, mid, y - 0.01, 0.2), ...[-0.14, 0, 0.14].map((dx) => box("violet", 0.07, 0.06, 0.22, mid + dx, y - 0.025, 0.24)));
  } else if (look === "window") {
    out.push(...courses(st, a, b, flat, rng), ...[-0.22, 0.22].flatMap((dx) => [box("glassV", 0.24, 0.05, 0.46, mid + dx, y, 0.34), box("cement", 0.3, 0.1, 0.06, mid + dx, y, 0.28)]));
  } else {
    out.push(...courses(st, a, b, flat, rng));
    if (look === "plain" && st.kind === "turbine") out.push(rod([a, y - 0.06, 0.42], [b, y - 0.06, 0.42], 0.075, 0.075, "copper", 8), box("alloy", 0.12, 0.18, 0.2, mid, y - 0.05, 0.32));
    if (look === "plain" && st.kind === "vault") out.push(...[-0.24, 0.24].map((dx) => box("alloy", 0.12, 0.08, h - 0.12, mid + dx, y - 0.02, 0.03)));
    if (look === "plain" && st.kind === "office") out.push(box("cementD", len - 0.24, 0.05, 0.5, mid, y - 0.01, 0.3), box("copper", 0.3, 0.04, 0.12, mid + 0.14, y - 0.04, 0.5));
  }
  if (st.kind === "turbine") {
    // a pilaster to a tile, and the copper coping
    if (look === "window" || look === "stub") out.push(box("cement", 0.14, 0.16, h, a + 0.1, y - 0.02, 0));
    if (look !== "breach" && look !== "door") out.push(box("copper", len, THICK + 0.08, 0.08, mid, -H, h));
  } else if (st.kind === "vault") {
    // the battered foot, the violet seam, the heavy coping
    if (look !== "breach" && look !== "door") out.push(box("alloyD", len, 0.16, 0.2, mid, y - 0.04, 0), box("violet", len, 0.035, 0.045, mid, y - 0.005, 0.56), box("alloyC", len, THICK + 0.12, 0.13, mid, -H, h));
  } else {
    // the floor above: its column, its edge beam
    if (look !== "breach") out.push(box("cement", len, THICK + 0.06, 0.09, mid, -H, h), box("alloyB", 0.15, 0.17, UP - h, mid, -H, h), box("cementD", len, THICK + 0.04, 0.16, mid, -H, UP), box("copper", len, THICK + 0.07, 0.045, mid, -H, UP + 0.16));
    else out.push(rod([mid, -H, h * 0.3], [mid + 0.2, -H - 0.12, 1.5], 0.05, 0.04, "alloyB", 4), box("cementD", len * 0.55, THICK, 0.14, mid - 0.15, -H, UP - 0.25, 0, 0.4));
  }
  return turned(out, s * Q);
}

/** A pier at a corner. */
function pier(st: Shell, x: number, y: number, rng: Rng): P {
  if (st.kind === "turbine") return [box("cement", 0.42, 0.42, st.h + 0.14, x, y, 0), box("copper", 0.5, 0.5, 0.09, x, y, st.h + 0.14), box("alloy", 0.2, 0.2, 0.18, x, y, st.h + 0.23)];
  if (st.kind === "vault") return [frustum("alloy", 0.42, 0.31, st.h + 0.2, 4, x, y, 0, 0.785), box("alloyC", 0.5, 0.5, 0.11, x, y, st.h + 0.2), box("violet", 0.16, 0.16, 0.08, x, y, st.h + 0.31)];
  return [box(pick(rng, st.walls), 0.4, 0.4, st.h, x, y, 0), box("cement", 0.46, 0.46, 0.09, x, y, st.h), box("alloyB", 0.2, 0.2, UP - st.h, x, y, st.h), box("cementD", 0.34, 0.34, 0.24, x, y, UP), rod([x, y, UP + 0.2], [x + 0.08, y - 0.03, UP + 0.45 + rng() * 0.25], 0.018, 0.018, "copper", 4)];
}

function floor(st: Shell, x0: number, x1: number, y0: number, y1: number, rng: Rng): P {
  return [
    box(st.floor, x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
    ...range(Math.ceil((x1 - x0) * (y1 - y0) * 1.1)).map(() => box(pick(rng, st.slab), 0.26, 0.22, 0.012 + rng() * 0.012, x0 + 0.15 + rng() * Math.max(0, x1 - x0 - 0.3), y0 + 0.15 + rng() * Math.max(0, y1 - y0 - 0.3), 0.06, rng() * 0.3)),
  ];
}
/** The floor of a whole 3x3 open to the east and south, and to the north when `north`. */
const crossing = (st: Shell, north: boolean, rng: Rng): P => [...floor(st, -H, H, -H, H, rng), ...floor(st, H, 1.5, -H, H, rng), ...floor(st, -H, H, H, 1.5, rng), ...(north ? floor(st, -H, H, -1.5, -H, rng) : [])];

/** The inner angle of the corner `c` (0 NE, 1 SE). */
const angle = (st: Shell, c: number, rng: Rng): P => [
  ...wall(st, c, H + 0.12, 1.5, "stub", rng), ...wall(st, (c + 1) % 4, -1.5, -H - 0.12, "stub", rng),
  ...pier(st, c === 0 || c === 1 ? H : -H, c === 1 || c === 2 ? H : -H, rng),
];

/** A rail on its sleepers along y. */
const rails = (x: number, y0: number, y1: number): P => [
  ...range(Math.round((y1 - y0) / 0.25)).map((i) => box("alloyB", 0.52, 0.1, 0.025, x, y0 + 0.12 + i * 0.25, 0.07)),
  ...[-1, 1].map((s) => box("cement", 0.05, y1 - y0, 0.05, x + s * 0.17, (y0 + y1) / 2, 0.09)),
];
/** What is left of a rib of the turbine vault at `y`: `to` of its ten pieces from each side. */
const rib = (y: number, to: number, from = to): P => {
  const at = (i: number): Vec3 => [-H * Math.cos(i * 0.314), y, TURB.h + 0.95 * Math.sin(i * 0.314)];
  return range(10).filter((i) => i < from || i > 9 - to).map((i) => rod(at(i), at(i + 1), 0.07, 0.07, i % 3 === 1 ? "copper" : "cementD", 4));
};
/** A lid of alloy lying over one side of a vault row. */
const lid = (side: number, rng: Rng): P => [box("alloy", 0.66, 0.94, 0.09, side * 0.82, 0, VAULT.h + 0.14), box("alloyC", 0.12, 0.96, 0.05, side * 0.62, 0, VAULT.h + 0.23), box("violet", 0.1, 0.22, 0.03, side * 0.94, (rng() - 0.5) * 0.4, VAULT.h + 0.23)];
/** A cask of alloy, its violet lid. */
const cask = (x: number, y: number, z: number, r: number, h: number): P => [cyl("alloyC", r, h, x, y, z, 10), cyl("alloyD", r * 1.08, 0.07, x, y, z + h * 0.3, 10), cyl("alloyD", r * 1.08, 0.07, x, y, z + h * 0.72, 10), cyl("violet", r * 0.6, 0.03, x, y, z + h, 10)];
/** What is left of an upper floor on the west, from y = a to b. */
const slab = (a: number, b: number, rng: Rng, wide = 0.75): P => [box("slab6", wide, b - a, 0.09, -H + wide / 2, (a + b) / 2, UP - 0.02), box("copper", 0.04, b - a, 0.12, -H + wide, (a + b) / 2, UP - 0.04), ...debris(-0.7, (a + b) / 2, 0.2, 0.3, rng, 2)];
const desk = (x: number, y: number, a: number): P => [box("copper", 0.44, 0.26, 0.05, x, y, 0.3, a), box("alloyB", 0.36, 0.2, 0.24, x, y, 0.06, a), box("glassV", 0.18, 0.05, 0.14, x, y + 0.04, 0.35, a)];

// ---------- the straight rows, one tile long about y = 0 ----------

/** The turbine hall: 0 its turbine on its bed, 1 the rib come down, 2 the great mains. */
function turbineRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(TURB, -H, H, -0.5, 0.5, rng),
    ...wall(TURB, W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "breach" : "plain", rng),
    ...wall(TURB, E, -0.5, 0.5, look === 2 ? "door" : "plain", rng),
  ];
  if (look === 0) {
    out.push(...rib(0, 3), box("alloyD", 0.9, 0.9, 0.18, 0, 0, 0.06), rod([0, -0.46, 0.66], [0, 0.46, 0.66], 0.44, 0.44, "alloyB", 12),
      ...[-0.3, -0.05, 0.2].map((y) => rod([0, y, 0.66], [0, y + 0.11, 0.66], 0.5, 0.5, y === -0.05 ? "violet" : "copper", 12)), ...debris(0.7, 0.1, 0.15, 0.3, rng, 3));
  }
  if (look === 1) out.push(...rib(0, 1, 3), rod([-0.6, -0.25, 0.15], [0.55, 0.2, 1.15], 0.07, 0.07, "cementD", 4), rod([0.55, 0.2, 1.15], [0.9, 0.3, 0.9], 0.07, 0.07, "copper", 4), box("cementD", 0.7, 0.5, 0.07, -0.1, 0.05, 0.2, 0.4, 0.28), ...debris(0.1, 0, 0.7, 0.35, rng, 11));
  if (look === 2) out.push(...rib(0, 3), ...[-0.35, 0.35].flatMap((x) => [rod([x, -0.5, 0.4], [x, 0.5, 0.4], 0.19, 0.19, x < 0 ? "copper" : "alloyC", 10), rod([x, -0.06, 0.4], [x, 0.06, 0.4], 0.24, 0.24, "alloyD", 10), box("cementD", 0.4, 0.2, 0.2, x, 0.3, 0.06)]),
    ...eye(-0.35, -0.02, 0.72, 0.13, 0.03, "cement", 8), ...debris(0.75, -0.2, 0.15, 0.25, rng, 3));
  return out;
}

/** The vault: 0 its casks under half a lid, 1 cracked and leaking, 2 the cask wagon on its rail. */
function vaultRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(VAULT, -H, H, -0.5, 0.5, rng),
    ...wall(VAULT, W, -0.5, 0.5, look === 1 ? "breach" : "plain", rng),
    ...wall(VAULT, E, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "stub" : "door", rng),
  ];
  if (look === 0) out.push(...[-0.27, 0.22].flatMap((y) => [-0.3, 0.25].flatMap((x) => cask(x, y, 0.06, 0.19, 0.52))), ...lid(-1, rng));
  if (look === 1) out.push(cyl("violet", 0.38, 0.02, 0.12, 0, 0.08, 9), cyl("violetB", 0.17, 0.025, 0.18, -0.03, 0.085, 8), rod([-0.65, -0.3, 0.22], [-0.05, 0.05, 0.22], 0.17, 0.17, "alloyC", 10), rod([-0.14, 0, 0.22], [-0.02, 0.07, 0.22], 0.185, 0.185, "violet", 10),
    box("alloy", 0.6, 0.55, 0.07, 0.55, 0.2, 0.18, 0.7, 0.35), ...debris(0, 0, 0.75, 0.38, rng, 7, ["alloy", "alloyB", "alloyC"]));
  if (look === 2) out.push(...rails(0, -0.5, 0.5), box("alloyD", 0.56, 0.72, 0.13, 0, 0, 0.15), rod([0, -0.32, 0.57], [0, 0.32, 0.57], 0.27, 0.27, "alloyC", 12), ...[-0.18, 0.18].map((y) => rod([0, y - 0.04, 0.57], [0, y + 0.04, 0.57], 0.3, 0.3, "violet", 12)), ...lid(1, rng));
  return out;
}

/** The offices: 0 their desks under the floor above, 1 that floor come down, 2 the archives. */
function officeRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(OFFICE, -H, H, -0.5, 0.5, rng),
    ...wall(OFFICE, W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "plain" : "stub", rng),
    ...wall(OFFICE, E, -0.5, 0.5, look === 0 ? "plain" : look === 1 ? "breach" : "window", rng),
  ];
  if (look === 0) out.push(...slab(-0.5, 0.5, rng), ...desk(0.3, -0.2, 0.15), ...desk(0.15, 0.28, -0.3), ...debris(-0.3, 0, 0.2, 0.35, rng, 3));
  if (look === 1) out.push(box("slab6", 1.4, 0.92, 0.09, -0.3, 0, 0.82, 0, -0.62), box("copper", 0.06, 0.92, 0.1, 0.28, 0, 0.42, 0, -0.62), ...desk(0.65, 0.2, 0.9), ...debris(0.45, -0.1, 0.4, 0.35, rng, 8), rod([-0.2, 0.3, 0.9], [0.2, 0.38, 1.5], 0.018, 0.018, "copper", 4));
  if (look === 2) out.push(...[-0.62, -0.62, 0.55].flatMap((x, i) => { const y = i === 1 ? 0.24 : -0.22; return [box("alloyB", 0.3, 0.42, 0.8, x, y, 0.06), ...[0.25, 0.5, 0.75].map((z) => box("cement", 0.33, 0.28, 0.035, x, y, z))]; }),
    box("slab6B", 0.3, 0.2, 0.02, 0, 0.1, 0.075, 0.6), box("slab6", 0.24, 0.18, 0.02, 0.2, -0.2, 0.08, 1.2), ...slab(-0.5, 0.1, rng, 0.45), ...debris(0.1, 0.2, 0.3, 0.25, rng, 4));
  return out;
}

// ---------- the frames of the other parts ----------

/** The gable row that closes a wing. */
function end(st: Shell, rng: Rng): P {
  const y = -H - THICK / 2, out: P = [
    ...floor(st, -H, H, -H, -0.5, rng),
    ...wall(st, W, 0.5, H - 0.1, "stub", rng), ...wall(st, E, 0.1 - H, -0.5, "stub", rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng),
    ...debris(-0.8, -1.34, 0.2, 0.09, rng, 4),
  ];
  if (st.kind === "turbine") {
    // a round gable under its last rib, the great door and the clock of the works
    const high = (x: number) => st.h + 0.95 * Math.sqrt(Math.max(0, 1 - (x / H) ** 2));
    out.push(...courses(st, -H + 0.1, H - 0.1, high, rng, [[-0.38, 0.38, 0, 1.05]]), ...rib(-H, 5, 5), box("alloyD", 0.74, 0.08, 1.0, 0, -H + 0.06, 0), box("copper", 0.9, 0.4, 0.11, 0, -H, 1.05),
      rod([0, y + 0.02, 1.62], [0, y - 0.03, 1.62], 0.3, 0.3, "slab6", 12), ...eye(0, y - 0.05, 1.62, 0.32, 0.05, "copper"), box("alloyD", 0.04, 0.03, 0.22, 0, y - 0.06, 1.6), box("alloyD", 0.17, 0.03, 0.04, 0.07, y - 0.06, 1.6));
  } else if (st.kind === "vault") {
    // the round door of the vault
    out.push(...courses(st, -H + 0.1, -0.55, () => st.h + 0.2, rng), ...courses(st, 0.55, H - 0.1, () => st.h + 0.2, rng), box("alloy", 1.3, 0.34, 1.35, 0, -H, 0), box("alloyC", 1.42, 0.44, 0.14, 0, -H, 1.35),
      rod([0, y, 0.68], [0, y - 0.09, 0.68], 0.52, 0.52, "alloyB", 12), ...eye(0, y - 0.11, 0.68, 0.52, 0.06, "alloyC"), ...eye(0, y - 0.12, 0.68, 0.34, 0.025, "violet"),
      ...range(3).map((i) => { const a = i * 2.094 + 0.4; return rod([0, y - 0.13, 0.68], [Math.cos(a) * 0.3, y - 0.13, 0.68 + Math.sin(a) * 0.3], 0.04, 0.04, "cement", 4); }), box("violet", 0.2, 0.16, 0.07, 0, -H, 1.49));
  } else {
    // the front of the offices: two floors, a canopy, what is left of a third
    out.push(...courses(st, -0.55, 0.55, () => st.h, rng, [[-0.34, 0.34, 0, 0.82]]), ...courses(st, -H + 0.1, -0.55, () => st.h, rng), ...courses(st, 0.55, H - 0.1, () => st.h, rng),
      box("alloyD", 0.66, 0.08, 0.8, 0, -H + 0.06, 0), box("copper", 1.1, 0.5, 0.07, 0, -H - 0.14, 0.88), box("cement", 2 * H, THICK + 0.06, 0.09, 0, -H, st.h),
      ...[-0.36, 0.36].map((x) => box("alloyB", 0.14, 0.16, UP - st.h, x, -H, st.h)), box("cementD", 0.75, 0.24, 0.7, -0.74, -H, 1.14), box("glassV", 0.5, 0.06, 0.45, -0.74, y + 0.01, 1.26), box("glassV", 0.5, 0.06, 0.45, 0, y + 0.02, 1.26),
      box("cementD", 2 * H, THICK + 0.04, 0.16, 0, -H, UP), box("copper", 2 * H, THICK + 0.07, 0.045, 0, -H, UP + 0.16), ...courses(st, -H + 0.2, 0.05, torn(-H + 0.2, 0.05, 0.6, 0.8, rng), rng).map((p) => move([p], 0, 0, UP + 0.2)[0]));
  }
  return out;
}

/** A bend (open east and south): the outer walls on the north and west, their corner, the inner angle. */
const bend = (st: Shell, rng: Rng, corner = true): P => [
  ...crossing(st, false, rng),
  ...wall(st, N, -H + 0.1, -0.5, "stub", rng), ...wall(st, N, -0.5, 0.5, "window", rng), ...wall(st, N, 0.5, 1.5, "plain", rng),
  ...wall(st, W, -1.5, -0.5, "plain", rng), ...wall(st, W, -0.5, 0.5, "window", rng), ...wall(st, W, 0.5, H - 0.1, "stub", rng),
  ...(corner ? pier(st, -H, -H, rng) : []), ...angle(st, 1, rng),
];
/** A T (open north, east and south): the west wall runs through, its three tiles as `looks` say, the two inner angles. */
const tee = (st: Shell, looks: readonly Look[], rng: Rng): P => [
  ...crossing(st, true, rng),
  ...looks.flatMap((l, i) => wall(st, W, -1.5 + i, -0.5 + i, l, rng)),
  ...angle(st, 0, rng), ...angle(st, 1, rng),
];
// the long wall of each T is its own: two vents about a main; a door between glow and ribs; glazed, gutted, glazed
const TEES: Record<Shell["kind"], readonly Look[]> = { turbine: ["window", "plain", "window"], vault: ["window", "door", "plain"], office: ["plain", "breach", "window"] };
/** The back and the sides of the end of a wing (front to -y), its front left to what stands there. */
const bay = (st: Shell, rng: Rng): P => {
  const out: P = [...floor(st, -H, H, -H, 1.5, rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng),
    ...courses(st, -H + 0.1, -0.55, torn(-H, -0.55, st.h * 0.8, 0.5, rng), rng), ...courses(st, 0.55, H - 0.1, torn(0.55, H, st.h * 0.8, 0.5, rng), rng)];
  for (const [a, b, look] of [[0.5, H - 0.1, "stub"], [-0.5, 0.5, "window"], [-1.5, -0.5, "plain"]] as const) out.push(...wall(st, W, a, b, look, rng));
  for (const [a, b, look] of [[0.1 - H, -0.5, "stub"], [-0.5, 0.5, "plain"], [0.5, 1.5, "window"]] as const) out.push(...wall(st, E, a, b, look, rng));
  return out;
};

const partsOf = (st: Shell, row: (look: number, rng: Rng) => P, turnIn: (rng: Rng) => P, forkIn: (rng: Rng) => P): Parts => ({
  End: (rng) => end(st, rng),
  Line: (rng, at) => row(at, rng),
  Turn: (rng) => [...bend(st, rng), ...turnIn(rng)],
  Fork: (rng) => [...tee(st, TEES[st.kind], rng), ...forkIn(rng)],
});

export const TURBINE_PARTS = partsOf(TURB, turbineRow,
  // a rotor taken out of its casing
  (rng) => [box("alloyD", 1.3, 0.55, 0.14, -0.25, -0.35, 0.06), rod([-0.85, -0.35, 0.55], [0.45, -0.35, 0.55], 0.1, 0.1, "alloyC", 8), ...[-0.6, -0.3, 0, 0.25].map((x, i) => rod([x, -0.35, 0.55], [x + 0.08, -0.35, 0.55], 0.45 - i * 0.05, 0.45 - i * 0.05, i % 2 ? "cement" : "copper", 12)), ...debris(0.3, 0.45, 0.4, 0.3, rng, 6)],
  // the condenser where the mains meet
  (rng) => [box("alloyD", 1.2, 1.2, 0.1, 0, 0, 0.06), cyl("alloyB", 0.5, 0.7, 0, 0, 0.16, 12), cyl("copper", 0.55, 0.1, 0, 0, 0.6, 12), cyl("cementD", 0.3, 0.14, 0, 0, 0.86, 10), ...[[1, 0], [0, 1], [0, -1]].map(([x, y]) => rod([x * 0.4, y * 0.4, 0.35], [x * 1.5, y * 1.5, 0.35], 0.12, 0.12, "copper", 8)), ...debris(-0.6, 0.6, 0.2, 0.2, rng, 4)]);
export const VAULT_PARTS = partsOf(VAULT, vaultRow,
  (rng) => [...cask(-0.45, -0.45, 0.06, 0.34, 0.8), ...cask(0.3, -0.55, 0.06, 0.22, 0.55), ...cask(-0.55, 0.3, 0.06, 0.22, 0.55), ...debris(0.3, 0.3, 0.35, 0.35, rng, 5, ["alloy", "alloyB", "alloyC"])],
  // the turning plate where the rails meet
  (rng) => [cyl("alloyB", 0.85, 0.05, 0, 0, 0.06, 16), ...hoop(0, 0, 0.13, 0.85, 0.04, "violet", 16), ...rails(0, -1.5, 1.5), ...cask(0.62, 0.55, 0.1, 0.2, 0.5), ...debris(-0.65, -0.55, 0.2, 0.2, rng, 4)]);
export const OFFICE_PARTS = partsOf(OFFICE, officeRow,
  (rng) => [box("slab6", 0.95, 1.9, 0.09, -0.65, -0.15, UP - 0.02), box("slab6", 0.95, 0.95, 0.09, 0.3, -0.65, UP - 0.02), box("alloyB", 0.14, 0.14, UP, -0.2, -0.2, 0), ...desk(-0.55, -0.4, 0.8), ...desk(0.45, 0.3, -0.5), ...debris(0.2, 0.3, 0.45, 0.4, rng, 6)],
  // the stair about its well
  (rng) => [...range(10).map((i) => box(i % 2 ? "slab6" : "slab6B", 0.5, 0.2, 0.12, -0.65, 0.95 - i * 0.2, 0.06 + i * 0.2)), box("slab6", 0.95, 0.8, 0.09, -0.65, -0.75, UP - 0.02), ...desk(0.4, 0.4, 0.3), ...debris(0.45, -0.45, 0.35, 0.35, rng, 7)]);

// ---------- the ends of a wing (front to -y) ----------

/** A coil of the people before, still humming. */
function coil(rng: Rng): P {
  return [
    ...bay(TURB, rng),
    box("alloyD", 1.8, 1.8, 0.16, 0, 0, 0.06), cyl("alloy", 0.42, 2.6, 0, 0, 0.22, 10),
    ...range(5).map((i) => cyl(i === 3 ? "violet" : "copper", 0.84 - i * 0.09, 0.2, 0, 0, 0.55 + i * 0.44, 14)), orb("violetB", 0, 0, 3.15, 0.34),
    ...[-1, 1].flatMap((s) => [box("cement", 0.24, 0.24, 0.8, s * 0.7, -0.75, 0.06), rod([s * 0.7, -0.75, 0.86], [s * 0.3, -0.2, 2.3], 0.035, 0.035, "copper", 4)]),
    ...debris(0, -1.2, 0.6, 0.12, rng, 5),
  ];
}
/** A cooling horn, its head broken. */
function horn(rng: Rng): P {
  return [
    ...bay(VAULT, rng),
    cyl("alloyD", 0.98, 0.14, 0, 0, 0.06, 12),
    ...spun([[0.92, 0.2], [0.68, 0.85], [0.54, 1.45], [0.6, 2.05], [0.72, 2.45]], 12, (i) => i === 2 ? "cementD" : "cement", 0, 0),
    cyl("violet", 0.57, 0.1, 0, 0, 1.42, 12), cyl("alloyD", 0.62, 0.03, 0, 0, 2.45, 12), cyl("violet", 0.3, 0.03, 0, 0, 2.48, 10),
    box("alloyD", 0.42, 0.1, 0.45, 0, -0.9, 0.1), box("violet", 0.26, 0.12, 0.3, 0, -0.9, 0.12),
    rock("cementD", 0.75, -0.9, 0.3, 0.3, 0.26, 0.2, rng, 0.45, 0), ...debris(-0.6, -1.0, 0.3, 0.2, rng, 5, ["cement", "cementD"]),
  ];
}
/** The split core: a ring on edge about its violet heart. */
function core(rng: Rng): P {
  const R = 0.95, z = 1.35, at = (a: number): Vec3 => [Math.cos(a) * R, 0.15, z + Math.sin(a) * R];
  return [
    ...bay(OFFICE, rng),
    box("alloy", 1.5, 0.9, 0.42, 0, 0.15, 0.06),
    ...range(13).map((i) => rod(at(-0.4 + i * 0.36), at(-0.4 + (i + 1) * 0.36), 0.14, 0.14, i % 4 ? "alloy" : "alloyC", 8)),
    orb("violet", 0, 0.15, z, 0.44), orb("violetB", 0, -0.18, z, 0.2),
    ...[0.6, 2.54, 4.1, 5.3].map((a) => rod(at(a), [Math.cos(a) * 0.45, 0.15, z + Math.sin(a) * 0.45], 0.045, 0.045, "copper", 4)),
    rod([-0.9, 0.75, 0.06], [-0.9, 0.75, 1.9], 0.08, 0.08, "copper", 8), rod([-0.9, 0.75, 1.9], [-0.4, 0.3, 2.15], 0.07, 0.07, "copper", 8),
    ...debris(0, -0.9, 0.6, 0.25, rng, 8),
  ];
}

// ---------- the annexes of the bends: where the two outer walls would meet ----------

/** The cooling tower of the turbines. */
function cooler(rng: Rng): P {
  const c = -0.45;
  return [
    ...bend(TURB, rng, false),
    cyl("alloyD", 1.02, 0.14, c, c, 0.06, 14),
    ...spun([[0.98, 0.2], [0.74, 1.3], [0.62, 2.4], [0.66, 3.2], [0.78, 3.85]], 14, (i) => i === 3 ? "copper" : i % 2 ? "slab6" : "cement", c, c),
    cyl("alloyD", 0.67, 0.03, c, c, 3.85, 14), cyl("violet", 0.36, 0.035, c, c, 3.87, 12), ...hoop(c, c, 3.86, 0.78, 0.055, "cementD", 14),
    rod([0.6, -0.7, 0.3], [c + 0.6, c, 1.0], 0.13, 0.13, "copper", 8), box("cementD", 0.35, 0.35, 0.3, 0.6, -0.7, 0.06),
    ...debris(0.35, 0.45, 0.35, 0.35, rng, 6),
  ];
}
/** The containment sphere of the vaults, on its legs. */
function tank(rng: Rng): P {
  const c = -0.45, z = 2.0, r = 0.98;
  return [
    ...bend(VAULT, rng, false),
    box("alloyD", 1.8, 1.8, 0.12, c, c, 0.06),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => rod([c + s * 0.85, c + t * 0.85, 0.15], [c + s * 0.6, c + t * 0.6, z], 0.13, 0.11, "alloy", 6)),
    ...spun([[0.3, z - r], [r * 0.72, z - r * 0.7], [r, z], [r * 0.72, z + r * 0.7], [0.3, z + r]], 14, (i) => i % 2 ? "alloyC" : "alloyB", c, c),
    cyl("violet", r + 0.04, 0.12, c, c, z - 0.06, 14), cyl("alloyD", 0.32, 0.2, c, c, z + r - 0.04, 10), orb("violetB", c, c, z + r + 0.3, 0.16),
    rod([c, c, z - r], [c, c, 0.18], 0.11, 0.11, "violet", 8),
    ...cask(0.45, -0.7, 0.06, 0.2, 0.5), ...debris(0.3, 0.5, 0.35, 0.3, rng, 5, ["alloy", "alloyB"]),
  ];
}
/** The stair and lift shaft of the offices, its landings lit. */
function liftShaft(rng: Rng): P {
  const c = -0.55, floors = range(3);
  return [
    ...bend(OFFICE, rng, false),
    box("ash6B", 1.2, 1.2, 4.3, c, c, 0.06),
    ...floors.flatMap((i) => [box("cement", 1.42, 1.42, 0.12, c, c, 1.35 + i * 1.15), box(i === 2 ? "violet" : "glassV", 0.34, 0.06, 0.55, c, c + 0.61, 0.6 + i * 1.15), box(i === 0 ? "violet" : "glassV", 0.06, 0.34, 0.55, c + 0.61, c, 0.6 + i * 1.15)]),
    ...[[-1, -1], [1, -1], [-1, 1]].map(([s, t]) => box("copper", 0.17, 0.17, 4.5, c + s * 0.64, c + t * 0.64, 0.06)),
    box("alloy", 1.45, 1.45, 0.55, c, c, 4.36), box("violet", 1.49, 1.49, 0.09, c, c, 4.56), box("alloyB", 0.6, 0.6, 0.4, c + 0.15, c + 0.15, 4.91, 0.3),
    rod([c - 0.4, c - 0.3, 4.9], [c - 0.55, c - 0.4, 6.0], 0.045, 0.025, "copper", 4),
    ...debris(0.4, 0.4, 0.35, 0.35, rng, 6),
  ];
}

// ---------- the annexes of the Ts ----------

/** The pylon of the grid: its coil and its violet crown on four legs. */
function pylon(rng: Rng): P {
  const out: P = [...tee(TURB, TEES.turbine, rng), box("alloyD", 1.7, 1.7, 0.1, 0, 0, 0.06), cyl("alloy", 0.6, 0.7, 0, 0, 0.16, 12), cyl("violet", 0.63, 0.1, 0, 0, 0.66, 12), cyl("cementD", 0.24, 3.0, 0, 0, 0.86, 10),
    ...range(5).map((i) => cyl(i === 3 ? "violet" : "copper", 0.66 - i * 0.07, 0.15, 0, 0, 1.6 + i * 0.44, 14))];
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([s * 0.85, t * 0.85, 0.16], [s * 0.22, t * 0.22, 4.1], 0.08, 0.055, "alloyC", 5));
  out.push(orb("violet", 0, 0, 4.2, 0.36), ...[-1, 1].flatMap((s) => [rod([0, 0, 3.85], [s * 1.25, 0, 4.55], 0.07, 0.045, "alloy", 5), orb("violetB", s * 1.25, 0, 4.6, 0.13)]), ...debris(0.8, 0.8, 0.2, 0.2, rng, 4));
  return out;
}
/** The signal box of the junction: its cabin on stilts over the ways, the arms of its semaphores. */
function signalBox(rng: Rng): P {
  const out: P = [...tee(VAULT, TEES.vault, rng), ...rails(0, -1.5, 1.5)];
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([s * 0.7, t * 0.7, 0.06], [s * 0.55, t * 0.55, 2.1], 0.085, 0.085, "cementD", 6));
  for (const s of [-1, 1]) out.push(rod([-0.68, s * 0.68, 0.3], [0.58, s * 0.58, 1.9], 0.03, 0.03, "alloyC", 4), rod([s * 0.68, -0.68, 0.3], [s * 0.58, 0.58, 1.9], 0.03, 0.03, "alloyC", 4));
  out.push(box("cement", 1.55, 1.55, 0.12, 0, 0, 2.1), box("copper", 1.35, 1.35, 0.8, 0, 0, 2.22), box("glassV", 1.39, 1.0, 0.34, 0, 0, 2.55), box("glassV", 1.0, 1.39, 0.34, 0, 0, 2.55),
    frustum("alloy", 1.12, 0.45, 0.45, 4, 0, 0, 3.02, 0.785), rod([0, 0, 3.45], [0, 0, 4.7], 0.06, 0.045, "cement", 6));
  for (const [z, s, droop] of [[4.55, 1, 0], [4.1, -1, 0.35]]) out.push(rod([0, 0, z], [s * 0.85, 0, z - droop], 0.075, 0.075, "slab6", 4), rod([s * 0.62, 0, z - droop * 0.73], [s * 0.85, 0, z - droop], 0.085, 0.085, "copper", 4));
  out.push(orb("violet", 0, 0, 4.75, 0.15), ...debris(0.75, -0.8, 0.2, 0.2, rng, 4));
  return out;
}
/** The tower left over the meeting of the wings: its floors laid bare on their posts, leaner as they go. */
function atrium(rng: Rng): P {
  const out: P = [...tee(OFFICE, TEES.office, rng)], s0 = 0.78;
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("alloyB", 0.18, 0.18, t > 0 && s > 0 ? 3.1 : 4.25, s * s0, t * s0, 0.06));
  out.push(box("cement", 1.8, 1.8, 0.14, 0, 0, 2.15), box("cement", 1.8, 1.8, 0.14, 0, 0, 3.15), box("cement", 1.8, 1.0, 0.14, 0, -0.4, 4.2), box("copper", 1.84, 0.06, 0.1, 0, -0.9, 4.24),
    box("ash6", 0.12, 1.5, 0.9, -0.78, 0, 2.29), box("ash6B", 1.5, 0.12, 0.9, 0, -0.78, 2.29), box("glassV", 0.06, 0.45, 0.45, -0.85, -0.35, 2.55), box("violet", 0.45, 0.06, 0.45, 0.3, -0.85, 2.55),
    box("ash6B", 1.0, 0.12, 0.85, -0.25, -0.78, 3.29), box("glassV", 0.4, 0.06, 0.4, -0.3, -0.85, 3.52), box("alloy", 0.7, 0.6, 0.45, -0.25, -0.4, 4.34),
    rod([0.1, -0.4, 4.34], [0.15, -0.4, 5.5], 0.045, 0.02, "alloyC", 4), box("slab6", 0.9, 0.7, 0.09, 0.45, 0.5, 2.9, 0.2, 0.45),
    ...[0, 1, 2].map((i) => rod([0.3 + i * 0.22, 0.55, 3.2], [0.42 + i * 0.26, 0.85, 2.7 + i * 0.12], 0.018, 0.018, "copper", 4)), ...debris(0.3, 0.3, 0.4, 0.4, rng, 6));
  return out;
}

export const JUNCTION_JOINED: Readonly<Record<string, Record<string, (rng: Rng) => P>>> = {
  djcoil: { Head: coil }, djcooler: { Turn: cooler }, djpylon: { Fork: pylon },
  djhorn: { Head: horn }, djtank: { Turn: tank }, djsignal: { Fork: signalBox },
  djcore: { Head: core }, djshaft: { Turn: liftShaft }, djatrium: { Fork: atrium },
};
