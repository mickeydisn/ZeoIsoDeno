/**
 * The buildings of the age-7 dungeon (the research centre razed under its broken ring) as cut shapes, laid as the nave
 * is (dungeonsCut.ts): laboratories of white panels under what is left of their shells, casemates of battered
 * concrete under their slabs, an instrument field of blue screens in red frames. Walls at x or y = ±H, the same height
 * at every edge of a tile. Each has its wing end and two tall annexes. Pure.
 */
import { H, pick, range, THICK, torn } from "./dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rock, rod, sheet, turned, type Vec3 } from "./homesTools.ts";

type P = Primitive[];
type Parts = Readonly<Record<string, (rng: Rng, at: number) => P>>;

/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;
type Look = "window" | "plain" | "breach" | "door" | "stub";

/** What one of the three buildings is made of. */
interface Shell {
  kind: "lab" | "casemate" | "field";
  /** The height of its walls. */
  h: number;
  floor: string;
  slab: readonly string[];
}
const LAB: Shell = { kind: "lab", h: 1.25, floor: "concC", slab: ["whiteD", "conc"] };
const CASE: Shell = { kind: "casemate", h: 0.85, floor: "padB", slab: ["pad", "concB"] };
const FIELD: Shell = { kind: "field", h: 1.1, floor: "concB", slab: ["conc", "padB"] };

const face = (role: string, pts: Vec3[], thick = 0.05): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const orb = (role: string, x: number, y: number, z: number, r: number): Primitive => ({ shape: "blob", detail: 1, role, jitter: 0.02, seed: 5, pos: [x, y, z], scale: [r, r, r] });
const frustum = (role: string, r0: number, r1: number, h: number, sides: number, x: number, y: number, z: number, phase = 0): Primitive => ({ shape: "frustum", r0, r1, h, sides, role, pos: [x, y, z], phase });
const debris = (x: number, y: number, rx: number, ry: number, rng: Rng, n = 8, roles: readonly string[] = ["concB", "whiteD", "orange7", "pad"]): P =>
  range(n).map((i) => rock(pick(rng, roles), x + (rng() - 0.5) * 2 * rx, y + (rng() - 0.5) * 2 * ry, 0.1 + (i % 3) * 0.04, 0.09 + rng() * 0.09, 0.08 + rng() * 0.08, 0.07 + rng() * 0.07, rng, 0.45, 0));
/** A ring of rods: flat at `z` about (x, y). */
const hoop = (x: number, y: number, z: number, r: number, t: number, role: string, n = 12): P =>
  range(n).map((i) => { const a = i * 6.283 / n, b = (i + 1) * 6.283 / n; return rod([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], t, t, role, 4); });
/** A ring standing in the face -y. */
const eye = (x: number, y: number, z: number, r: number, t: number, role: string, n = 12): P =>
  range(n).map((i) => { const a = i * 6.283 / n, b = (i + 1) * 6.283 / n; return rod([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], t, t, role, 6); });
/** A band of orange and black on the face -y. */
const stripes = (x: number, y: number, z: number, l: number, h = 0.12): P => {
  const n = Math.max(1, Math.round(l / 0.17));
  return range(n).map((i) => box(i % 2 ? "orange7" : "burnt", l / n, 0.03, h, x - l / 2 + (i + 0.5) * l / n, y, z));
};

// ---------- walls ----------

/** Upright panels of the laboratories from x0 to x1, up to `top`, around one hole. */
function panels(x0: number, x1: number, top: (x: number) => number, rng: Rng, hole?: [number, number, number, number]): P {
  const out: P = [], n = Math.max(1, Math.round((x1 - x0) / 0.34)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w, high = top(x), role = rng() < 0.2 ? "whiteB" : "white";
    const spans: [number, number][] = hole && x > hole[0] && x < hole[1] ? [[0, hole[2]], [hole[3], high]] : [[0, high]];
    for (const [a, b] of spans) if (Math.min(b, high) - a > 0.05) out.push(box(role, w - 0.02, THICK - 0.06, Math.min(b, high) - a, x, -H, a), box("whiteD", w, THICK - 0.12, Math.min(b, high) - a, x, -H, a));
  }
  return out;
}
/** Courses of thick concrete, their foot wider than their head. */
function blocks(x0: number, x1: number, top: (x: number) => number, rng: Rng, hole?: [number, number, number, number]): P {
  const out: P = [], tall = 0.285;
  for (let j = 0; j < 9; j++) {
    const z = j * tall, deep = j === 0 ? THICK + 0.18 : j === 1 ? THICK + 0.07 : THICK - 0.02;
    for (let a = x0; a < x1 - 0.02;) {
      let w = a === x0 && j % 2 ? 0.34 : 0.62;
      if (x1 - a - w < 0.22) w = x1 - a;
      let parts: [number, number][] = [[a, a + w]];
      if (hole && z + tall > hole[2] + 0.01 && z < hole[3] - 0.01) parts = parts.flatMap(([p, q]) => ([[p, Math.min(q, hole[0])], [Math.max(p, hole[1]), q]] as [number, number][]).filter(([s, t]) => t - s > 0.05));
      for (const [p, q] of parts) {
        const high = Math.min(top((p + q) / 2), z + tall);
        if (high - z < tall * 0.45) continue;
        out.push(box(pick(rng, ["conc", "conc", "concB", "concC"]), q - p - 0.014, deep, high - z - 0.012, (p + q) / 2, -H, z), box("pad", q - p, deep - 0.06, high - z - 0.002, (p + q) / 2, -H, z));
      }
      a += w;
    }
  }
  return out;
}

/** One tile of wall on side `s`, from `a` to `b` along it (seen from outside, left to right). */
function wall(st: Shell, s: number, a: number, b: number, look: Look, rng: Rng): P {
  const mid = (a + b) / 2, len = b - a, y = -H - THICK / 2, h = st.h, out: P = [];
  const flat = (_x: number) => h, gap = (x: number) => Math.min(h, 0.22 + Math.abs(x - mid) * 2);
  // a plain stretch of white or of concrete has its head knocked off, whole again at both edges
  const torne = look === "plain" && st.kind !== "field";
  const bitten = (x: number) => torne ? h - Math.max(0, 0.55 - Math.abs(x - mid) * 1.5) : h;
  const stubs: [number, number][] = torne ? [[a, mid - 0.3], [mid + 0.3, b]] : [[a, b]];
  if (torne) out.push(...debris(mid, -1.3, 0.25, 0.09, rng, 3), ...debris(mid, -0.83, 0.25, 0.12, rng, 2));
  if (st.kind === "lab") {
    if (look === "breach") {
      out.push(...panels(a, b, gap, rng), ...debris(mid, -1.3, 0.3, 0.1, rng, 5), ...debris(mid, -0.82, 0.3, 0.16, rng, 4), box("white", 0.4, 0.06, 0.55, mid + 0.05, -H - 0.3, 0.02, 0.2, 0.55));
    } else if (look === "door") {
      out.push(...panels(a, b, flat, rng, [mid - 0.3, mid + 0.3, 0, 0.95]), ...[-1, 1].map((k) => box("orange7", 0.09, 0.34, 0.95, mid + k * 0.34, -H, 0)), box("orange7", 0.82, 0.36, 0.11, mid, -H, 0.95), box("navyB", 0.26, 0.06, 0.9, mid - 0.16, -H, 0.02));
    } else if (look === "window") {
      // a ribbon of glass, the whole tile long
      out.push(...panels(a, b, flat, rng, [a - 1, b + 1, 0.55, 0.95]), box("cyanB", len - 0.08, 0.08, 0.4, mid, -H, 0.55), ...[-0.5, -0.17, 0.17, 0.5].map((t) => box("whiteD", 0.05, THICK - 0.02, 0.4, mid + t * (len - 0.05), -H, 0.55)), box("whiteD", len, THICK, 0.05, mid, -H, 0.52));
    } else {
      out.push(...panels(a, b, bitten, rng));
      if (look === "plain") out.push(box("navyB", 0.42, 0.04, 0.34, mid, y + 0.01, 0.3), ...[0.37, 0.46, 0.55].map((z) => box("concB", 0.34, 0.03, 0.03, mid, y - 0.01, z)));
    }
    if (look !== "breach") {
      if (look !== "door") out.push(box("orange7", len, THICK - 0.01, 0.11, mid, -H, 0.16), box("conc", len, THICK + 0.05, 0.1, mid, -H, 0));
      // the rounded coping
      out.push(...stubs.map(([p, q]) => rod([p, -H, h], [q, -H, h], 0.13, 0.13, "whiteB", 8)));
    }
  } else if (st.kind === "casemate") {
    if (look === "breach") {
      out.push(...blocks(a, b, gap, rng), ...debris(mid, -1.3, 0.3, 0.1, rng, 6, ["conc", "concB", "pad"]), ...debris(mid, -0.8, 0.3, 0.16, rng, 4, ["conc", "concB", "pad"]),
        ...[-0.16, 0.02, 0.18].map((dx) => rod([mid + dx, -H, 0.25], [mid + dx * 1.9, -H - 0.1, 0.72], 0.017, 0.017, "gantry", 4)));
    } else if (look === "door") {
      out.push(...blocks(a, b, flat, rng, [mid - 0.3, mid + 0.3, 0, 0.82]), box("navyB", 0.58, 0.14, 0.8, mid, -H, 0), ...stripes(mid, -H - 0.09, 0.34, 0.54), box("cyan", 0.14, 0.03, 0.08, mid, -H - 0.09, 0.6));
    } else if (look === "window") {
      // a deep slit under its brow
      out.push(...blocks(a, b, flat, rng, [mid - 0.34, mid + 0.34, 0.5, 0.69]), box("navy", 0.68, 0.08, 0.19, mid, -H + 0.04, 0.5), box("cyan", 0.4, 0.03, 0.05, mid, -H - 0.01, 0.57), box("concC", 0.82, 0.16, 0.07, mid, y - 0.03, 0.71));
    } else {
      out.push(...blocks(a, b, bitten, rng));
      if (look === "plain") out.push(...stripes(mid, y - 0.005, 0.3, len - 0.14, 0.13));
    }
    if (look !== "breach") out.push(...stubs.map(([p, q]) => box("concC", q - p, THICK + 0.16, 0.13, (p + q) / 2, -H, h)));
  } else {
    // a low footing, and over it the screens between their red posts
    out.push(box("conc", len, THICK + 0.02, 0.3, mid, -H, 0), box("whiteD", len, THICK + 0.07, 0.05, mid, -H, 0.3));
    const screen = (role: string, z: number, tall: number): P => [
      box(role, len - 0.1, 0.1, tall, mid, -H, z), ...[-0.17, 0.17].map((t) => box("cyanB", 0.022, 0.13, tall, mid + t * len, -H, z)), box("cyanB", len - 0.1, 0.125, 0.022, mid, -H, z + tall * 0.5),
    ];
    if (look === "breach") out.push(box("navyB", 0.34, 0.1, 0.3, a + 0.2, -H, 0.33), box("navyB", len * 0.6, 0.05, 0.42, mid + 0.08, -H - 0.28, 0.02, 0.15, 0.9), ...debris(mid, -0.82, 0.3, 0.16, rng, 4, ["navyB", "gantry", "whiteD"]));
    else if (look === "door") out.push(box("burnt", 0.56, THICK + 0.1, 0.02, mid, -H, 0.35), ...[-1, 1].map((k) => box("whiteB", 0.14, 0.26, h - 0.35, mid + k * 0.34, -H, 0.35)), box("orange7", 0.82, 0.28, 0.12, mid, -H, h - 0.1));
    else if (look === "window") out.push(...screen("navyB", 0.35, h - 0.4));
    else if (look === "plain") out.push(...screen("white", 0.35, h - 0.4), box("orange7", len - 0.1, 0.14, 0.09, mid, -H, 0.52));
    else out.push(...screen("navyB", 0.35, (h - 0.4) * 0.55));
    out.push(box("gantry", 0.11, 0.17, h - 0.3, a + 0.055, -H, 0.3), box("gantry", 0.11, 0.17, h - 0.3, b - 0.055, -H, 0.3));
    if (look === "window" || look === "plain" || look === "door") out.push(box("gantry", len, 0.17, 0.08, mid, -H, h - 0.04));
  }
  return turned(out, s * Q);
}

/** A pier at a corner. */
function pier(st: Shell, x: number, y: number): P {
  if (st.kind === "lab") return [cyl("white", 0.25, st.h + 0.08, x, y, 0, 10), cyl("orange7", 0.265, 0.11, x, y, 0.16, 10), cyl("whiteB", 0.28, 0.09, x, y, st.h + 0.08, 10), orb("whiteB", x, y, st.h + 0.17, 0.2)];
  if (st.kind === "casemate") return [frustum("concB", 0.47, 0.34, st.h + 0.2, 4, x, y, 0, 0.785), box("concC", 0.56, 0.56, 0.14, x, y, st.h + 0.2), box("orange7", 0.2, 0.2, 0.07, x, y, st.h + 0.34)];
  return [box("conc", 0.4, 0.4, 0.36, x, y, 0), box("gantry", 0.22, 0.22, st.h + 0.02, x, y, 0.36), box("whiteB", 0.3, 0.3, 0.07, x, y, st.h + 0.38), orb("cyan", x, y, st.h + 0.53, 0.09)];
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
  ...pier(st, c === 0 || c === 1 ? H : -H, c === 1 || c === 2 ? H : -H),
];

/** What is left of the curved shell of a laboratory on one side (`side` -1 west, 1 east), from y = a to b. */
const shell = (side: number, a: number, b: number, n = 3): P => {
  const at = (i: number): [number, number] => [side * (H - 0.62 * (1 - Math.cos(i * 0.38))), LAB.h + 0.07 + 0.82 * Math.sin(i * 0.38)];
  return range(n).flatMap((i) => {
    const [x0, z0] = at(i), [x1, z1] = at(i + 1), far = i === n - 1 ? b - (b - a) * 0.4 : b;
    return face(i === 1 ? "cyanB" : i % 2 ? "whiteB" : "white", [[x0, a, z0], [x1, a, z1], [x1, far, z1], [x0, far, z0]], 0.08);
  });
};
/** A vat of the laboratory, its liquid lit; `broken`: its glass gone. */
const vat = (x: number, y: number, broken = false): P => [
  cyl("pad", 0.23, 0.16, x, y, 0.06, 10),
  ...(broken ? [cyl("cyan", 0.3, 0.015, x + 0.08, y - 0.06, 0.07, 9), cyl("cyanB", 0.18, 0.2, x, y, 0.22, 10)] : [cyl("cyan", 0.18, 0.55, x, y, 0.22, 10), cyl("whiteB", 0.21, 0.09, x, y, 0.77, 10), cyl("orange7", 0.08, 0.08, x, y, 0.86, 8)]),
];
const bench = (x: number, y: number, a: number): P => [box("white", 0.56, 0.26, 0.05, x, y, 0.3, a), box("navyB", 0.48, 0.2, 0.24, x, y, 0.06, a), box("cyan", 0.16, 0.04, 0.13, x, y, 0.35, a)];
/** A slab of the casemate laid on one wall (`side`) and on two props inside. */
const lid = (side: number, a: number, b: number): P => [
  box("concC", 0.82, b - a, 0.15, side * (H - 0.26), (a + b) / 2, CASE.h + 0.14), box("concB", 0.66, b - a - 0.12, 0.05, side * (H - 0.26), (a + b) / 2, CASE.h + 0.29), box("orange7", 0.07, b - a, 0.05, side * (H - 0.66), (a + b) / 2, CASE.h + 0.29),
  ...[a + 0.14, b - 0.14].map((y) => box("pad", 0.14, 0.14, CASE.h + 0.14, side * (H - 0.6), y, 0)),
];
const crate = (x: number, y: number, z: number, a: number, role = "orange7"): P => [box(role, 0.32, 0.32, 0.26, x, y, z, a), box("burnt", 0.34, 0.34, 0.04, x, y, z + 0.11, a)];
/** A panel of cells on its short mast, tipped to the sky (`tip` toward -x or +x). */
const solar = (x: number, y: number, z: number, tip: number, w = 0.8, d = 0.78): P => {
  const dz = w * 0.28 * tip, x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2, at = (u: number) => z - dz + 2 * dz * u;
  return [
    rod([x, y, 0.06], [x, y, z], 0.08, 0.07, "whiteD", 6), box("pad", 0.24, 0.24, 0.1, x, y, 0.06),
    ...face("navyB", [[x0, y0, at(0)], [x1, y0, at(1)], [x1, y1, at(1)], [x0, y1, at(0)]], 0.07),
    ...[0, 0.5, 1].map((u) => rod([x0 + w * u, y0, at(u) + 0.04], [x0 + w * u, y1, at(u) + 0.04], 0.018, 0.018, "cyanB", 4)),
    ...[y0, y, y1].map((v) => rod([x0, v, at(0) + 0.04], [x1, v, at(1) + 0.04], 0.018, 0.018, "white", 4)),
  ];
};
/** A rack of the computing array, its lamps. */
const rack = (x: number, y: number, h: number, a = 0): P => [box("white", 0.34, 0.3, h, x, y, 0.06, a), box("burnt", 0.36, 0.32, 0.05, x, y, h + 0.06, a), ...[0.3, 0.55, 0.8].map((t) => box("cyan", 0.22, 0.32, 0.035, x, y, 0.06 + h * t, a))];

// ---------- the straight rows, one tile long about y = 0 ----------

/** The laboratory: 0 its benches under half a shell, 1 burst, 2 the tube of the accelerator. */
function labRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(LAB, -H, H, -0.5, 0.5, rng),
    ...wall(LAB, W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "breach" : "plain", rng),
    ...wall(LAB, E, -0.5, 0.5, look === 2 ? "door" : "window", rng),
  ];
  if (look === 0) out.push(...shell(-1, -0.5, 0.5), ...vat(-0.45, 0.18), ...vat(0, 0.18, true), ...bench(0.45, -0.18, 0.2), ...debris(-0.3, -0.25, 0.2, 0.15, rng, 3));
  if (look === 1) out.push(...face("white", [[-0.95, -0.35, 0.12], [-0.1, -0.45, 0.16], [0.05, 0.3, 0.62], [-0.75, 0.42, 0.4]], 0.08), ...face("cyanB", [[0.1, -0.1, 0.1], [0.65, -0.3, 0.14], [0.75, 0.35, 0.28]], 0.06), ...vat(0.55, 0.15, true), ...debris(0, 0, 0.8, 0.4, rng, 10));
  if (look === 2) out.push(...[-0.3, 0.3].map((y) => box("pad", 0.6, 0.14, 0.32, 0, y, 0.06)), rod([0, -0.5, 0.64], [0, 0.5, 0.64], 0.3, 0.3, "white", 12),
    ...[-0.3, 0.3].map((y) => rod([0, y - 0.07, 0.64], [0, y + 0.07, 0.64], 0.37, 0.37, "orange7", 12)), rod([0, -0.04, 0.64], [0, 0.04, 0.64], 0.34, 0.34, "cyan", 12), ...debris(0.68, 0, 0.12, 0.35, rng, 3), ...shell(1, -0.5, 0.5, 2));
  return out;
}

/** The casemate: 0 its stores under the slab, 1 holed by the fire from above, 2 a rocket on its cradles. */
function casemateRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(CASE, -H, H, -0.5, 0.5, rng),
    ...wall(CASE, W, -0.5, 0.5, look === 0 ? "plain" : look === 1 ? "breach" : "window", rng),
    ...wall(CASE, E, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "plain" : "door", rng),
  ];
  if (look === 0) out.push(...lid(-1, -0.5, 0.5), ...crate(0.1, -0.2, 0.06, 0.2), ...crate(0.52, -0.15, 0.06, -0.15, "whiteD"), ...crate(0.25, 0.25, 0.06, 0.5, "whiteD"), ...crate(0.12, -0.2, 0.32, 0.6, "cyanB"));
  if (look === 1) out.push(...hoop(0.05, 0, 0.11, 0.46, 0.09, "pad", 10), cyl("burnt", 0.42, 0.03, 0.05, 0, 0.07, 10), rock("cyan", 0.1, 0, 0.14, 0.16, 0.14, 0.12, rng, 0.4, 0),
    box("concC", 0.75, 0.55, 0.14, -0.6, -0.02, 0.22, 0.25, -0.42), ...debris(0.55, 0, 0.35, 0.4, rng, 7, ["conc", "concC", "pad", "gantry"]));
  if (look === 2) out.push(...[-0.28, 0.28].map((y) => box("pad", 0.66, 0.16, 0.24, 0, y, 0.06)), rod([0, -0.5, 0.52], [0, 0.34, 0.52], 0.24, 0.24, "white", 12), rod([0, 0.34, 0.52], [0, 0.5, 0.52], 0.24, 0.05, "orange7", 12),
    rod([0, -0.2, 0.52], [0, -0.08, 0.52], 0.255, 0.255, "orange7", 12), ...[-1, 1].map((s) => box("orange7", 0.28, 0.22, 0.05, s * 0.34, -0.36, 0.49)), ...lid(1, -0.5, 0.5));
  return out;
}

/** The instrument field: 0 a panel tipped to the sky, 1 the panel down, 2 the racks of the array. */
function fieldRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(FIELD, -H, H, -0.5, 0.5, rng),
    ...wall(FIELD, W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "breach" : "plain", rng),
    ...wall(FIELD, E, -0.5, 0.5, look === 0 ? "plain" : look === 1 ? "window" : "door", rng),
  ];
  if (look === 0) out.push(...solar(0, 0, 1.05, -1, 1.15, 0.86), ...debris(0.55, 0, 0.15, 0.35, rng, 3, ["whiteD", "navyB"]));
  if (look === 1) out.push(rod([0.45, 0.1, 0.06], [0.3, 0.1, 0.5], 0.08, 0.07, "whiteD", 6), ...face("navyB", [[-0.75, -0.4, 0.09], [0.2, -0.45, 0.45], [0.3, 0.35, 0.55], [-0.65, 0.4, 0.11]], 0.07),
    rod([-0.7, 0, 0.14], [0.25, -0.05, 0.54], 0.02, 0.02, "cyanB", 4), rod([-0.8, 0.25, 0.09], [0.75, -0.3, 0.09], 0.035, 0.035, "orange7", 6), ...debris(0.55, -0.1, 0.3, 0.35, rng, 6, ["whiteD", "navyB", "gantry", "conc"]));
  if (look === 2) out.push(...[-0.42, 0.42].flatMap((x, i) => [...rack(x, -0.22, 0.68 - i * 0.2), ...rack(x, 0.22, 0.6 + i * 0.12)]), box("burnt", 0.12, 1, 0.025, 0, 0, 0.07), box("cyan", 0.04, 1, 0.02, 0, 0, 0.095));
  return out;
}

// ---------- the frames of the other parts ----------

/** The gable row that closes a wing. */
function end(st: Shell, rng: Rng): P {
  const y = -H - THICK / 2, out: P = [
    ...floor(st, -H, H, -H, -0.5, rng),
    ...wall(st, W, 0.5, H - 0.1, "stub", rng), ...wall(st, E, 0.1 - H, -0.5, "stub", rng), ...pier(st, -H, -H), ...pier(st, H, -H),
    ...debris(-0.8, -1.36, 0.2, 0.08, rng, 4),
  ];
  if (st.kind === "lab") {
    // a rounded front, its porthole and its sliding door
    const high = (x: number) => st.h + 0.8 * Math.sqrt(Math.max(0, 1 - (x / H) ** 2));
    const arc = (i: number): Vec3 => { const x = -H + i * 2 * H / 10; return [x, -H, high(x)]; };
    out.push(...panels(-H + 0.1, H - 0.1, high, rng, [-0.4, 0.4, 0, 0.95]), ...range(10).map((i) => rod(arc(i), arc(i + 1), 0.13, 0.13, i === 7 ? "orange7" : "whiteB", 8)),
      box("navy", 0.8, 0.08, 0.93, 0, -H + 0.05, 0), box("cyanB", 0.34, 0.06, 0.85, -0.22, -H - 0.04, 0.02), ...[-1, 1].map((s) => box("orange7", 0.1, 0.36, 0.95, s * 0.45, -H, 0)), box("orange7", 1.02, 0.38, 0.11, 0, -H, 0.95),
      rod([0, y + 0.04, 1.52], [0, y - 0.01, 1.52], 0.29, 0.29, "cyan", 14), ...eye(0, y - 0.02, 1.52, 0.3, 0.06, "navyB", 14), box("navyB", 0.56, 0.03, 0.035, 0, y - 0.03, 1.5), box("navyB", 0.035, 0.03, 0.56, 0, y - 0.035, 1.24),
      ...stripes(-0.78, y - 0.005, 0.5, 0.42), ...stripes(0.78, y - 0.005, 0.5, 0.42));
  } else if (st.kind === "casemate") {
    // the blast door of the casemate in its thick frame
    out.push(...blocks(-H + 0.1, -0.62, () => st.h + 0.3, rng), ...blocks(0.62, H - 0.1, () => st.h + 0.3, rng), ...[-1, 1].map((s) => frustum("concB", 0.32, 0.2, 1.5, 4, s * 0.62, -H, 0, 0.785)),
      box("concC", 1.66, 0.5, 0.24, 0, -H, 1.26), box("concB", 1.0, 0.4, 0.14, 0, -H, 1.5), box("navyB", 1.0, 0.2, 1.26, 0, -H, 0), ...stripes(0, -H - 0.12, 1.06, 0.92), ...stripes(0, -H - 0.12, 0.08, 0.92),
      rod([0, -H - 0.08, 0.64], [0, -H - 0.18, 0.64], 0.3, 0.3, "conc", 12), ...eye(0, -H - 0.2, 0.64, 0.24, 0.035, "orange7"), ...range(3).map((i) => { const a = i * 2.094 + 0.5; return rod([0, -H - 0.21, 0.64], [Math.cos(a) * 0.22, -H - 0.21, 0.64 + Math.sin(a) * 0.22], 0.035, 0.035, "burnt", 4); }),
      box("cyan", 0.24, 0.05, 0.1, 0, -H - 0.26, 1.33));
  } else {
    // the gate of the field: two pylons of red, the screen they bear
    out.push(box("conc", 2 * H, THICK + 0.02, 0.3, 0, -H, 0), box("whiteD", 2 * H, THICK + 0.07, 0.05, 0, -H, 0.3),
      ...[-1, 1].flatMap((s) => [frustum("gantry", 0.24, 0.13, 1.9, 4, s * 0.55, -H, 0.3, 0.785), box("whiteB", 0.3, 0.3, 0.09, s * 0.55, -H, 2.2), orb("cyan", s * 0.55, -H, 2.39, 0.11),
        box("navyB", 0.36, 0.1, 0.72, s * 0.9, -H, 0.35), box("cyanB", 0.025, 0.13, 0.72, s * 0.9, -H, 0.35), box("gantry", 0.45, 0.16, 0.07, s * 0.89, -H, 1.07)]),
      box("burnt", 0.86, 0.3, 0.02, 0, -H, 0.35), box("navy", 1.02, 0.16, 0.66, 0, -H, 1.2), box("gantry", 1.14, 0.22, 0.09, 0, -H, 1.12), box("gantry", 1.14, 0.22, 0.09, 0, -H, 1.86),
      ...eye(0, -H - 0.12, 1.53, 0.24, 0.035, "cyan", 14), orb("aetherB", 0, -H - 0.11, 1.53, 0.08), box("cyan", 0.86, 0.04, 0.03, 0, -H - 0.09, 1.52));
  }
  return out;
}

/** A bend (open east and south): the outer walls on the north and west, their corner, the inner angle. */
const bend = (st: Shell, rng: Rng, corner = true): P => [
  ...crossing(st, false, rng),
  ...wall(st, N, -H + 0.1, -0.5, "stub", rng), ...wall(st, N, -0.5, 0.5, "window", rng), ...wall(st, N, 0.5, 1.5, "plain", rng),
  ...wall(st, W, -1.5, -0.5, "plain", rng), ...wall(st, W, -0.5, 0.5, "window", rng), ...wall(st, W, 0.5, H - 0.1, "stub", rng),
  ...(corner ? pier(st, -H, -H) : []), ...angle(st, 1, rng),
];
// the long wall of each T is its own: glass about a door; a slit between striped flanks; a white screen, a gap, a blue one
const TEES: Record<Shell["kind"], readonly Look[]> = { lab: ["window", "door", "window"], casemate: ["plain", "window", "plain"], field: ["plain", "breach", "window"] };
/** A T (open north, east and south): the west wall runs through, the two inner angles. */
const tee = (st: Shell, rng: Rng): P => [
  ...crossing(st, true, rng),
  ...TEES[st.kind].flatMap((l, i) => wall(st, W, -1.5 + i, -0.5 + i, l, rng)),
  ...angle(st, 0, rng), ...angle(st, 1, rng),
];
/** The back and the sides of the end of a wing (front to -y), its front left to what stands there. */
const bay = (st: Shell, rng: Rng): P => {
  const low = st.kind === "casemate" ? blocks : panels, h = st.kind === "field" ? 0.35 : st.h * 0.75;
  const out: P = [...floor(st, -H, H, -H, 1.5, rng), ...pier(st, -H, -H), ...pier(st, H, -H),
    ...low(-H + 0.1, -0.6, torn(-H, -0.6, h, 0.5, rng), rng), ...low(0.6, H - 0.1, torn(0.6, H, h, 0.5, rng), rng)];
  for (const [a, b, look] of [[0.5, H - 0.1, "stub"], [-0.5, 0.5, "window"], [-1.5, -0.5, "plain"]] as const) out.push(...wall(st, W, a, b, look, rng));
  for (const [a, b, look] of [[0.1 - H, -0.5, "stub"], [-0.5, 0.5, "plain"], [0.5, 1.5, "window"]] as const) out.push(...wall(st, E, a, b, look, rng));
  return out;
};

const partsOf = (st: Shell, row: (look: number, rng: Rng) => P, turnIn: (rng: Rng) => P, forkIn: (rng: Rng) => P): Parts => ({
  End: (rng) => end(st, rng),
  Line: (rng, at) => row(at, rng),
  Turn: (rng) => [...bend(st, rng), ...turnIn(rng)],
  Fork: (rng) => [...tee(st, rng), ...forkIn(rng)],
});

export const LAB_PARTS = partsOf(LAB, labRow,
  (rng) => [...shell(-1, -1.0, 0.45), ...vat(-0.5, -0.55), ...vat(-0.05, -0.65), ...vat(-0.65, -0.05, true), ...bench(0.45, 0.35, -0.7), ...debris(0.2, 0.2, 0.45, 0.45, rng, 6)],
  // the table of the model, its lit globe
  (rng) => [cyl("navyB", 0.62, 0.34, 0, 0, 0.06, 12), cyl("white", 0.7, 0.07, 0, 0, 0.4, 12), cyl("cyan", 0.45, 0.02, 0, 0, 0.47, 12), orb("cyanB", 0, 0, 0.82, 0.24), ...hoop(0, 0, 0.82, 0.38, 0.025, "orange7", 12), ...bench(0.65, 0.75, 0.6), ...bench(0.65, -0.75, -0.6), ...debris(-0.65, 0.75, 0.2, 0.2, rng, 4)]);
export const CASEMATE_PARTS = partsOf(CASE, casemateRow,
  (rng) => [...lid(-1, -1.0, 0.4), ...crate(-0.1, -0.7, 0.06, 0.3), ...crate(0.3, -0.62, 0.06, -0.2, "whiteD"), ...crate(0.08, -0.66, 0.32, 0.8, "cyanB"), ...debris(0.3, 0.4, 0.4, 0.35, rng, 8, ["conc", "concC", "pad"])],
  // the map table of the command, its lamps
  (rng) => [box("pad", 1.3, 1.3, 0.3, 0, 0, 0.06), box("concC", 1.45, 1.45, 0.09, 0, 0, 0.36), box("navy", 1.05, 1.05, 0.02, 0, 0, 0.45), ...[0.18, 0.36].flatMap((r) => hoop(0, 0, 0.49, r, 0.02, "cyan", 14)), orb("orange7", 0.18, 0.12, 0.54, 0.08), ...crate(-0.7, 0.9, 0.06, 0.4, "whiteD"), ...crate(0.8, -0.85, 0.06, -0.3)]);
export const FIELD_PARTS = partsOf(FIELD, fieldRow,
  (rng) => [...solar(-0.4, -0.4, 1.0, -1, 0.95, 0.95), ...rack(0.5, -0.65, 0.65, 0.2), ...rack(-0.65, 0.5, 0.5, -0.3), ...debris(0.3, 0.3, 0.45, 0.45, rng, 6, ["whiteD", "navyB", "gantry", "conc"])],
  // where the cables of the array meet
  (rng) => [cyl("conc", 0.75, 0.12, 0, 0, 0.06, 8), cyl("white", 0.42, 0.45, 0, 0, 0.18, 8), cyl("cyan", 0.44, 0.07, 0, 0, 0.42, 8), cyl("orange7", 0.3, 0.14, 0, 0, 0.63, 8), ...[[1, 0], [0, 1], [0, -1]].map(([x, y]) => rod([x * 0.35, y * 0.35, 0.14], [x * 1.5, y * 1.5, 0.14], 0.08, 0.08, "orange7", 6)), ...rack(0.7, 0.7, 0.55), ...debris(-0.7, -0.65, 0.2, 0.2, rng, 4)]);

// ---------- the ends of a wing (front to -y) ----------

/** A rocket stage stuck nose first through the floor of the laboratory, its engines to the sky. */
function wreck(rng: Rng): P {
  const at = (t: number): Vec3 => [0.3 - t * 0.62, 0.2 - t * 0.2, 0.1 + t * 2.7];
  const tube = (a: number, b: number, r: number, role: string) => rod(at(a), at(b), r, r, role, 12);
  return [
    ...bay(LAB, rng),
    cyl("burnt", 0.85, 0.05, 0.25, 0.15, 0.06, 12), ...hoop(0.28, 0.18, 0.14, 0.78, 0.11, "pad", 11),
    tube(0, 1, 0.52, "white"), tube(0.34, 0.46, 0.55, "orange7"), tube(0.74, 0.8, 0.545, "navyB"), tube(1, 1.05, 0.55, "burnt"),
    ...[-0.24, 0.24].flatMap((dx) => [rod([at(1.03)[0] + dx, at(1.03)[1], at(1.03)[2]], [at(1.22)[0] + dx * 1.3, at(1.22)[1], at(1.22)[2]], 0.13, 0.23, "navy", 10)]),
    ...face("orange7", [at(0.55), [-0.95, 0, 1.5], [-0.95, 0, 2.35], at(0.86)], 0.07), ...face("orange7", [at(0.55), [0.85, 0.2, 1.9], [0.75, 0.2, 2.75], at(0.86)], 0.07),
    ...debris(0, -1.0, 0.7, 0.3, rng, 8),
  ];
}
/** The mast of the casemate: its dish hung low on an arm, its lamp far above. */
function mast(rng: Rng): P {
  const c: Vec3 = [0.3, -0.45, 1.85], N = 12, at = (i: number, r: number, d: number): Vec3 => { const a = i / N * 6.283; return [c[0] + Math.cos(a) * r, c[1] - d * 0.85 - Math.sin(a) * r * 0.5, c[2] + Math.sin(a) * r * 0.85 - d * 0.5]; };
  const out: P = [
    ...bay(CASE, rng),
    box("concB", 1.0, 1.0, 0.45, -0.1, 0.35, 0.06), box("concC", 1.1, 1.1, 0.1, -0.1, 0.35, 0.51),
    rod([-0.1, 0.35, 0.6], [-0.1, 0.35, 3.3], 0.17, 0.1, "whiteD", 8), ...[1.3, 2.2].map((z) => cyl("orange7", 0.18, 0.18, -0.1, 0.35, z, 8)), orb("cyan", -0.1, 0.35, 3.43, 0.16),
    ...[-1, 1].map((s) => rod([-0.1, 0.35, 2.6], [-0.1 + s * 0.85, 0.75, 0.1], 0.025, 0.025, "burnt", 4)),
    rod([-0.1, 0.35, 1.75], c, 0.08, 0.07, "gantry", 6),
  ];
  for (let i = 0; i < N; i++) {
    if (i === 1) continue;
    out.push(...face(i % 2 ? "white" : "whiteB", [at(0, 0, 0), at(i, 0.72, 0.22), at(i + 1, 0.72, 0.22)]), rod(at(i, 0.72, 0.22), at(i + 1, 0.72, 0.22), 0.045, 0.045, "orange7", 4));
  }
  out.push(rod(at(0, 0, 0), at(0, 0, 0.55), 0.035, 0.035, "burnt", 4), orb("cyan", ...at(0, 0, 0.58), 0.1), ...crate(-0.75, -0.65, 0.06, 0.3), ...debris(0.5, -1.1, 0.4, 0.2, rng, 5, ["conc", "whiteD", "pad"]));
  return out;
}
/** A module of the station come down into the field, on its side, its wings bent. */
function capsule(rng: Rng): P {
  const tube = (x0: number, x1: number, r: number, role: string) => rod([x0, 0.1, 0.75], [x1, 0.1, 0.75], r, r, role, 14);
  return [
    ...bay(FIELD, rng),
    ...[-0.5, 0.45].map((x) => box("pad", 0.24, 0.9, 0.3, x, 0.1, 0.06)),
    tube(-0.85, 0.8, 0.55, "white"), tube(-0.55, -0.4, 0.58, "orange7"), tube(0.35, 0.5, 0.58, "orange7"), tube(-0.98, -0.85, 0.36, "navyB"), tube(0.8, 0.95, 0.4, "whiteD"), tube(0.95, 1.0, 0.22, "cyan"),
    ...[-0.18, 0.12].map((x) => box("cyan", 0.18, 0.05, 0.18, x, -0.46, 0.73)),
    rod([0, 0.1, 1.3], [0, 0.1, 1.65], 0.09, 0.08, "whiteD", 8),
    ...face("navyB", [[-0.06, -0.1, 1.6], [-0.9, -0.3, 2.15], [-0.75, 0.35, 2.35], [0, 0.3, 1.7]], 0.06), ...face("navyB", [[0.06, -0.1, 1.6], [0.95, -0.2, 1.75], [0.95, 0.55, 2.0], [0.06, 0.3, 1.7]], 0.06),
    rod([-0.06, 0.1, 1.64], [-0.83, 0.02, 2.28], 0.025, 0.025, "cyanB", 4), rod([0.06, 0.1, 1.64], [0.95, 0.17, 1.9], 0.025, 0.025, "cyanB", 4),
    ...debris(0, -0.95, 0.8, 0.25, rng, 8, ["whiteD", "orange7", "burnt", "conc"]),
  ];
}

// ---------- the annexes of the bends: where the two outer walls would meet ----------

/** The observatory: a drum of white under a split dome, the great tube out of its slit. */
function observatory(rng: Rng): P {
  const c = -0.45, r = 0.92, base = 2.15, n = 12;
  const at = (i: number, k: number): Vec3 => { const b = k / 4 * 1.42, a = i / n * 6.283; return [c + Math.cos(a) * Math.cos(b) * r, c + Math.sin(a) * Math.cos(b) * r, base + Math.sin(b) * r]; };
  const out: P = [
    ...bend(LAB, rng, false),
    cyl("conc", 1.02, 0.3, c, c, 0, 12), cyl("white", 0.9, base - 0.3, c, c, 0.3, 12), cyl("orange7", 0.93, 0.14, c, c, 0.55, 12), cyl("navyB", 0.92, 0.3, c, c, 1.5, 12), cyl("cyanB", 0.935, 0.1, c, c, 1.6, 12), cyl("whiteB", 1.0, 0.14, c, c, base - 0.14, 12),
    cyl("navy", r * 0.6, 0.05, c, c, base, 12),
  ];
  // the dome, its slit toward the eye
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (!(i === 1 && k < 4)) out.push(...face((i + k) % 7 === 3 ? "cyanB" : i % 2 ? "white" : "whiteB", [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]));
  for (const i of [1, 2]) out.push(...range(4).map((k) => rod(at(i, k), at(i, k + 1), 0.05, 0.05, "orange7", 4)));
  out.push(cyl("whiteD", 0.17, 0.14, c, c, base + r - 0.02, 8),
    rod([c, c, base + 0.25], [c + 0.9, c + 0.9, base + 1.05], 0.2, 0.17, "navyB", 10), rod([c + 0.8, c + 0.8, base + 0.96], [c + 0.95, c + 0.95, base + 1.09], 0.22, 0.22, "orange7", 10), rod([c + 0.95, c + 0.95, base + 1.09], [c + 0.97, c + 0.97, base + 1.11], 0.13, 0.13, "cyan", 10),
    ...debris(0.35, -0.7, 0.3, 0.25, rng, 5), ...vat(-0.55, 0.75));
  return out;
}
/** The radar keep: a tower of concrete, the great dish turned to the eye and the sky. */
function radar(rng: Rng): P {
  const c = -0.5, z = 3.35, n = 14;
  const at = (i: number, r: number, d: number): Vec3 => { const a = i / n * 6.283, u = Math.cos(a) * r, v = Math.sin(a) * r, q = 0.707; return [c + u * q + d * 0.57 - v * 0.34, c - u * q + d * 0.57 - v * 0.34, z + v * 0.87 + d * 0.5]; };
  const out: P = [
    ...bend(CASE, rng, false),
    frustum("concB", 1.36, 1.1, 1.0, 4, c, c, 0, 0.785), box("concC", 1.66, 1.66, 0.13, c, c, 1.0), frustum("conc", 1.02, 0.86, 0.95, 4, c, c, 1.13, 0.785), box("concC", 1.36, 1.36, 0.14, c, c, 2.08),
    ...[0.66, 0].map((d) => box("cyan", d ? 0.05 : 0.5, d ? 0.5 : 0.05, 0.12, c + d, c + (d ? 0 : 0.66), 1.55)), box("orange7", 1.4, 1.4, 0.07, c, c, 2.02),
    cyl("whiteD", 0.3, 0.65, c, c, 2.22, 10), rod([c, c, 2.75], at(0, 0, -0.1), 0.17, 0.14, "gantry", 6),
  ];
  for (let i = 0; i < n; i++) out.push(...face(i % 2 ? "white" : "whiteB", [at(i, 0.45, 0), at(i, 1.12, 0.3), at(i + 1, 1.12, 0.3), at(i + 1, 0.45, 0)]), ...face("whiteD", [at(0, 0, -0.1), at(i, 0.45, 0), at(i + 1, 0.45, 0)]), rod(at(i, 1.12, 0.3), at(i + 1, 1.12, 0.3), 0.05, 0.05, i % 2 ? "orange7" : "cyan", 4));
  out.push(...[1, 6, 10].map((i) => rod(at(i, 1.08, 0.3), at(0, 0, 0.85), 0.03, 0.03, "burnt", 4)), orb("cyan", ...at(0, 0, 0.9), 0.13), ...crate(0.45, -0.75, 0.06, 0.2), ...crate(-0.7, 0.55, 0.06, -0.4, "whiteD"));
  return out;
}
/** The launch gantry: a tower of red girders, the rocket it still holds. */
function gantry(rng: Rng): P {
  const c = -0.4, x = -0.95, y = -0.95;
  const out: P = [...bend(FIELD, rng, false), box("conc", 1.7, 1.7, 0.2, c - 0.12, c - 0.12, 0), box("burnt", 0.9, 0.9, 0.02, c + 0.1, c + 0.1, 0.2)];
  const legs: [number, number][] = [[x - 0.24, y - 0.24], [x + 0.24, y - 0.24], [x + 0.24, y + 0.24], [x - 0.24, y + 0.24]];
  for (const [s, t] of legs) out.push(rod([s, t, 0.2], [s, t, 4.3], 0.075, 0.06, "gantry", 4));
  for (let z = 0.3; z < 3.9; z += 0.72) legs.forEach(([s, t], i) => { const [u, v] = legs[(i + 1) % 4]; out.push(rod([s, t, z], [u, v, z + 0.72], 0.035, 0.035, "gantry", 4), rod([s, t, z + 0.72], [u, v, z + 0.72], 0.035, 0.035, "gantry", 4)); });
  const rx = c + 0.18, ry = c + 0.18;
  out.push(box("whiteD", 0.62, 0.62, 0.1, x, y, 4.3), orb("cyan", x, y, 4.55, 0.13),
    cyl("navy", 0.3, 0.3, rx, ry, 0.22, 10), ...[0, 2.1, 4.2].map((a) => box("orange7", 0.5, 0.1, 0.75, rx + Math.cos(a) * 0.48, ry + Math.sin(a) * 0.48, 0.3, a)),
    cyl("white", 0.44, 2.85, rx, ry, 0.45, 12), ...[[1.15, "orange7"], [2.6, "navyB"]].map(([z, role]) => cyl(role as string, 0.46, 0.2, rx, ry, z as number, 12)),
    frustum("whiteB", 0.44, 0.08, 1.0, 12, rx, ry, 3.3), cyl("orange7", 0.09, 0.18, rx, ry, 4.28, 8),
    ...[1.75, 3.0].map((z) => rod([x + 0.2, y + 0.2, z], [rx - 0.28, ry - 0.28, z], 0.08, 0.08, "gantry", 4)),
    ...debris(0.55, -0.8, 0.3, 0.2, rng, 4, ["whiteD", "burnt", "gantry"]), ...rack(-0.75, 0.7, 0.55, -0.2));
  return out;
}

// ---------- the annexes of the Ts ----------

/** The small ring: a gate of white on two piers over the meeting of the ways, the echo of the one in the sky. */
function ringGate(rng: Rng): P {
  const z = 2.15, R = 1.2, out: P = [...tee(LAB, rng), box("navy", 1.1, 2.3, 0.08, 0, 0, 0.06)];
  const at = (a: number, r: number): Vec3 => [0, Math.cos(a) * r, z + Math.sin(a) * r];
  for (const s of [-1, 1]) out.push(box("conc", 0.72, 0.5, 0.45, 0, s * 0.95, 0), box("white", 0.56, 0.36, 1.05, 0, s * 0.95, 0.45), box("orange7", 0.6, 0.4, 0.14, 0, s * 0.95, 1.2));
  for (let i = 0; i < 20; i++) {
    if (i === 3) continue;
    const a = i * 0.314, b = a + 0.314;
    out.push(rod(at(a, R), at(b, R), 0.21, 0.21, i % 5 === 2 ? "orange7" : "white", 8), rod(at(a, R - 0.24), at(b, R - 0.24), 0.045, 0.045, "cyan", 4));
  }
  out.push(orb("cyanB", 0, 0, z, 0.36), orb("aetherB", 0.1, 0, z, 0.24), ...[0.55, 2.6, 4.71].map((a) => rod([0, 0, z], at(a, R - 0.2), 0.025, 0.025, "cyan", 4)),
    rock("whiteD", 0.6, 0.45, 0.2, 0.28, 0.22, 0.18, rng, 0.45, 0), ...debris(-0.6, -0.3, 0.25, 0.5, rng, 4));
  return out;
}
/** The silo: a great collar of concrete, its two doors open, the nose of what never left. */
function silo(rng: Rng): P {
  const out: P = [...tee(CASE, rng), cyl("concB", 1.04, 0.85, 0, 0, 0, 8), cyl("concC", 1.1, 0.14, 0, 0, 0.85, 8), ...hoop(0, 0, 1.02, 0.82, 0.085, "orange7", 14), cyl("burnt", 0.74, 0.02, 0, 0, 0.99, 12),
    cyl("white", 0.45, 1.3, 0, 0, 1.0, 12), cyl("orange7", 0.47, 0.18, 0, 0, 1.75, 12), cyl("navyB", 0.47, 0.12, 0, 0, 2.15, 12), frustum("whiteB", 0.45, 0.06, 0.95, 12, 0, 0, 2.3), orb("cyan", 0, 0, 3.28, 0.09)];
  // the two halves of its lid, stood open north and south
  for (const s of [-1, 1]) out.push(...face("conc", [[-0.72, s * 0.86, 0.99], [0.72, s * 0.86, 0.99], [0.5, s * 1.22, 2.0], [-0.5, s * 1.22, 2.0]], 0.15), ...[-0.3, 0.3].map((x) => rod([x, s * 0.82, 0.99], [x * 0.8, s * 1.08, 1.55], 0.06, 0.05, "gantry", 6)), rod([-0.5, s * 1.22, 2.03], [0.5, s * 1.22, 2.03], 0.055, 0.055, "orange7", 4));
  out.push(...range(8).map((i) => { const a = i * 0.785 + 0.39; return box(i % 2 ? "cyan" : "burnt", 0.05, 0.2, 0.14, Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.45, a); }), ...debris(0.95, 0.9, 0.2, 0.2, rng, 3, ["conc", "pad"]));
  return out;
}
/** The needle of the array: white and lit, its rings held on their struts. */
function needle(rng: Rng): P {
  const out: P = [...tee(FIELD, rng), cyl("conc", 1.0, 0.2, 0, 0, 0.06, 8), cyl("navyB", 0.66, 0.35, 0, 0, 0.26, 8), cyl("cyan", 0.68, 0.07, 0, 0, 0.5, 8), frustum("white", 0.42, 0.05, 3.9, 6, 0, 0, 0.6), cyl("orange7", 0.36, 0.2, 0, 0, 1.15, 6)];
  for (const [x, y] of [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]]) out.push(box("pad", 0.26, 0.26, 0.18, x, y, 0.06), rod([x, y, 0.2], [x * 0.18, y * 0.18, 1.9], 0.085, 0.05, "gantry", 4));
  for (const [z, r] of [[2.2, 0.78], [2.95, 0.56], [3.6, 0.38]]) out.push(...hoop(0, 0, z, r, 0.06, "whiteB", 14), ...hoop(0, 0, z - 0.06, r - 0.02, 0.022, "cyan", 14), ...[0, 1, 2].map((i) => { const a = i * 2.094 + 0.4; return rod([0, 0, z], [Math.cos(a) * r, Math.sin(a) * r, z], 0.025, 0.025, "navyB", 4); }));
  out.push(orb("aetherB", 0, 0, 4.62, 0.17), ...debris(0.9, -0.2, 0.2, 0.5, rng, 4, ["whiteD", "navyB", "conc"]));
  return out;
}

export const LAUNCH_JOINED: Readonly<Record<string, Record<string, (rng: Rng) => P>>> = {
  dlwreck: { Head: wreck }, dldome: { Turn: observatory }, dlring: { Fork: ringGate },
  dlmast: { Head: mast }, dlradar: { Turn: radar }, dlsilo: { Fork: silo },
  dlcapsule: { Head: capsule }, dlgantry: { Turn: gantry }, dlneedle: { Fork: needle },
};
