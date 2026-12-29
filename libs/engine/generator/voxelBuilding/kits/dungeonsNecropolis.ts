/**
 * The buildings of the age-3 dungeon (the drowned necropolis, pale stone given back to the desert) as cut shapes, laid
 * as the nave is (dungeonsCut.ts): the peristyle, an open colonnade about its pools; the hall of tombs, low and thick
 * under its heavy cornice; the archive, tall and narrow walled under what is left of its blue vault. Walls at x or
 * y = ±H, the same height at every edge of a tile. Each has its wing end and two tall annexes. Pure.
 */
import { H, pick, range, THICK } from "./dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rock, rod, sheet, turned, type Vec3 } from "./homesTools.ts";

type P = Primitive[];
type Parts = Readonly<Record<string, (rng: Rng, at: number) => P>>;

/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;
type Look = "window" | "plain" | "breach" | "door" | "stub";

/** What one of the three buildings is made of. */
interface Shell {
  kind: "peri" | "tomb" | "archive";
  /** The height of its walls. */
  h: number;
  floor: string;
  slab: readonly string[];
}
const PERI: Shell = { kind: "peri", h: 1.45, floor: "flag", slab: ["limeC", "flagB"] };
const TOMB: Shell = { kind: "tomb", h: 0.95, floor: "basaltB", slab: ["basalt", "flagB"] };
const ARCH: Shell = { kind: "archive", h: 1.6, floor: "flagB", slab: ["flag", "limeD"] };

const face = (role: string, pts: Vec3[], thick = 0.05): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const orb = (role: string, x: number, y: number, z: number, r: number): Primitive => ({ shape: "blob", detail: 1, role, jitter: 0.02, seed: 5, pos: [x, y, z], scale: [r, r, r] });
const frustum = (role: string, r0: number, r1: number, h: number, x: number, y: number, z: number, sides = 4, phase = Q / 2): Primitive => ({ shape: "frustum", r0, r1, h, sides, role, pos: [x, y, z], phase });
const STONE = ["lime", "lime", "limeB", "limeC"] as const;
const debris = (x: number, y: number, rx: number, ry: number, rng: Rng, n = 6, roles: readonly string[] = ["lime", "limeB", "limeD"]): P =>
  range(n).map((i) => rock(pick(rng, roles), x + (rng() - 0.5) * 2 * rx, y + (rng() - 0.5) * 2 * ry, 0.1 + (i % 3) * 0.035, 0.08 + rng() * 0.09, 0.07 + rng() * 0.08, 0.06 + rng() * 0.07, rng, 0.45, 0));
/** Sand blown in, lying low. */
const drift = (x: number, y: number, rx: number, ry: number, rng: Rng): P => [rock("duneC", x, y, 0.07, rx, ry, 0.13, rng, 0.2, 1), rock("ashC", x + rx * 0.3, y - ry * 0.3, 0.06, rx * 0.6, ry * 0.6, 0.09, rng, 0.2, 1)];
/** A sheet of still water over the floor, weeds on it. */
const pool = (x: number, y: number, sx: number, sy: number, rng: Rng, weeds = 3): P => [
  box("water", sx, sy, 0.025, x, y, 0.06),
  ...range(weeds).map((i) => cyl(i % 2 ? "weed" : "waterB", 0.06 + rng() * 0.07, 0.008, x + (rng() - 0.5) * (sx - 0.25), y + (rng() - 0.5) * (sy - 0.25), 0.085, 7)),
];
/** A column of drums on its base: whole with its capital, or snapped. */
function column(x: number, y: number, z: number, h: number, rng: Rng, whole = true, r = 0.11): P {
  const out: P = [box("limeD", r * 2.7, r * 2.7, 0.07, x, y, z)], n = Math.max(1, Math.round(h / 0.27));
  for (let i = 0; i < n; i++) out.push(cyl(i % 2 ? "lime" : "limeB", r - i * r * 0.025, h / n - 0.014, x + (rng() - 0.5) * 0.02, y + (rng() - 0.5) * 0.02, z + 0.07 + i * h / n, 9));
  if (whole) out.push(cyl("lapis", r * 1.02, 0.06, x, y, z + h * 0.84, 9), cyl("limeC", r, 0.11, x, y, z + 0.07 + h, 9, r * 1.55), box("limeC", r * 3, r * 3, 0.06, x, y, z + 0.18 + h));
  else out.push(rock("limeC", x, y, z + 0.07 + h, r * 0.85, r * 0.85, r * 0.65, rng, 0.45, 0));
  return out;
}
const drum = (x: number, y: number, a: number, r = 0.12, l = 0.3): Primitive => rod([x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2, 0.06 + r], [x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, 0.06 + r], r, r, "limeB", 9);
const jar = (x: number, y: number, z: number, k = 1): P => [cyl("clay", 0.08 * k, 0.17 * k, x, y, z, 8, 0.11 * k), cyl("clay", 0.11 * k, 0.07 * k, x, y, z + 0.17 * k, 8, 0.05 * k), cyl("boneB", 0.06 * k, 0.03, x, y, z + 0.24 * k, 8)];
/** A tomb of stone, its lid in place or slid aside. */
const coffin = (x: number, y: number, open: boolean, a = 0): P => [
  box("limeC", 0.4, 0.74, 0.3, x, y, 0.06, a), box("lapis", 0.43, 0.1, 0.09, x, y - 0.2, 0.17, a),
  ...(open ? [box("void", 0.28, 0.6, 0.012, x, y, 0.36, a), box("lime", 0.44, 0.78, 0.08, x + 0.2, y + 0.05, 0.3, a + 0.35, 0, 0.32)]
    : [box("lime", 0.46, 0.8, 0.09, x, y, 0.36, a), box("gold", 0.16, 0.46, 0.07, x, y - 0.03, 0.45, a), orb("goldB", x, y + 0.25, 0.53, 0.09)]),
];
const palm = (x: number, y: number, h: number): P => [
  rod([x, y, 0.06], [x + 0.08, y + 0.04, h], 0.065, 0.045, "stakeB", 6),
  ...range(6).flatMap((i) => { const a = i * 1.047 + 0.3, c = Math.cos(a), s = Math.sin(a), bx = x + 0.08, by = y + 0.04; return face("palm", [[bx, by, h], [bx + c * 0.28 - s * 0.09, by + s * 0.28 + c * 0.09, h + 0.1], [bx + c * 0.55, by + s * 0.55, h - 0.17], [bx + c * 0.28 + s * 0.09, by + s * 0.28 - c * 0.09, h + 0.1]], 0.03); }),
];

// ---------- walls ----------

/** Courses of pale stone from x0 to x1, up to `top`, around one hole, on the face y = -H. */
function courses(x0: number, x1: number, top: (x: number) => number, rng: Rng, thick = THICK, foot = 0.12, hole?: [number, number, number, number]): P {
  const out: P = [], tall = 0.19;
  for (let j = 0; j < 12; j++) {
    const z = j * tall, deep = j === 0 ? thick + foot : j === 1 ? thick + foot * 0.45 : thick;
    for (let a = x0; a < x1 - 0.02;) {
      let w = a === x0 && j % 2 ? 0.26 : 0.46;
      if (x1 - a - w < 0.18) w = x1 - a;
      let parts: [number, number][] = [[a, a + w]];
      if (hole && z + tall > hole[2] + 0.01 && z < hole[3] - 0.01) parts = parts.flatMap(([p, q]) => ([[p, Math.min(q, hole[0])], [Math.max(p, hole[1]), q]] as [number, number][]).filter(([s, t]) => t - s > 0.04));
      for (const [p, q] of parts) {
        const high = Math.min(top((p + q) / 2), z + tall);
        if (high - z < tall * 0.45) continue;
        out.push(box(j === 0 ? "limeD" : pick(rng, STONE), q - p - 0.012, deep, high - z - 0.012, (p + q) / 2, -H, z), box("limeD", q - p, deep - 0.05, high - z - 0.002, (p + q) / 2, -H, z));
      }
      a += w;
    }
  }
  return out;
}

/** One tile of wall on side `s`, from `a` to `b` along it (seen from outside, left to right). */
function wall(st: Shell, s: number, a: number, b: number, look: Look, rng: Rng): P {
  const mid = (a + b) / 2, len = b - a, y = -H - THICK / 2, h = st.h, out: P = [];
  const flat = (_x: number) => h, gap = (x: number) => Math.min(h, 0.2 + Math.abs(x - mid) * 2.1);
  if (st.kind === "peri") {
    // a low stylobate, two columns a tile, the architrave on them
    out.push(...courses(a, b, () => 0.19, rng, THICK, 0.14));
    const n = Math.max(1, Math.round(len / 0.5)), at = range(n).map((i) => a + (i + 0.5) * len / n);
    at.forEach((x, i) => {
      const whole = look !== "breach" || i === 0;
      out.push(...column(x, -H, 0.19, whole ? h - 0.43 : 0.2 + rng() * 0.45, rng, whole));
    });
    const beam = (p: number, q: number): P => [box("limeC", q - p, THICK + 0.02, 0.17, (p + q) / 2, -H, h - 0.06), box("lapis", q - p, THICK + 0.04, 0.05, (p + q) / 2, -H, h - 0.01), box("limeD", q - p, THICK + 0.1, 0.05, (p + q) / 2, -H, h + 0.11)];
    if (look === "breach") out.push(...beam(a, a + len * 0.45), rod([mid - 0.05, -H - 0.05, 0.3], [b - 0.06, -H - 0.02, h - 0.35], 0.09, 0.09, "limeC", 6), drum(mid, -1.34, 0.3, 0.1), drum(mid + 0.12, -0.78, 1.9, 0.11), ...debris(mid, -1.3, 0.25, 0.08, rng, 3));
    else out.push(...beam(a, b));
    if (look === "plain") out.push(box("limeB", len - 0.04, 0.12, 0.6, mid, -H, 0.19), box("limeC", len - 0.04, 0.17, 0.07, mid, -H, 0.79), box("lapis", len - 0.3, 0.13, 0.12, mid, -H - 0.005, 0.48));
    if (look === "door") out.push(...face("limeC", [[a + 0.04, -H - 0.1, h + 0.14], [b - 0.04, -H - 0.1, h + 0.14], [mid, -H - 0.1, h + 0.58]], 0.14), orb("gold", mid, y - 0.05, h + 0.28, 0.1), box("goldB", 0.3, 0.05, 0.07, mid, y - 0.03, h - 0.04));
  } else if (st.kind === "tomb") {
    // thick courses, the wide foot, the flaring cornice
    const torne = look === "plain";
    const bitten = (x: number) => torne ? h - Math.max(0, 0.42 - Math.abs(x - mid) * 1.3) : h;
    const top = look === "breach" ? gap : bitten;
    out.push(...courses(a, b, top, rng, THICK + 0.06, 0.2, look === "door" ? [mid - 0.24, mid + 0.24, 0, 0.74] : undefined));
    const cornice = (p: number, q: number): P => [box("lapis", q - p, THICK + 0.11, 0.07, (p + q) / 2, -H, h - 0.02), box("limeC", q - p, THICK + 0.16, 0.09, (p + q) / 2, -H, h + 0.05), box("limeC", q - p, THICK + 0.27, 0.08, (p + q) / 2, -H, h + 0.14)];
    if (look === "breach") out.push(...debris(mid, -1.32, 0.3, 0.09, rng, 5), ...drift(mid, -0.85, 0.3, 0.2, rng));
    else out.push(...(torne ? [...cornice(a, mid - 0.24), ...cornice(mid + 0.24, b)] : cornice(a, b)));
    if (look === "door") out.push(box("void", 0.48, 0.1, 0.74, mid, -H + 0.08, 0), ...[-1, 1].map((k) => box("lapis", 0.09, THICK + 0.18, 0.76, mid + k * 0.29, -H, 0)), box("gold", 0.68, THICK + 0.2, 0.08, mid, -H, 0.76));
    // a false door: frame in frame, painted
    if (look === "window") out.push(box("limeC", 0.56, 0.06, 0.74, mid, y - 0.06, 0.12), box("lapis", 0.4, 0.04, 0.62, mid, y - 0.1, 0.12), box("limeB", 0.25, 0.04, 0.5, mid, y - 0.12, 0.12), box("void", 0.09, 0.03, 0.4, mid, y - 0.14, 0.12), orb("gold", mid, y - 0.12, 0.69, 0.065));
    if (torne) out.push(...debris(mid, -1.34, 0.22, 0.08, rng, 3));
  } else {
    // a tall thin wall between its buttresses, a blue frieze under the coping
    const top = look === "breach" ? gap : flat;
    const hole: [number, number, number, number] | undefined = look === "window" ? [mid - 0.13, mid + 0.13, 0.57, 1.14] : look === "door" ? [mid - 0.24, mid + 0.24, 0, 0.95] : undefined;
    out.push(...courses(a, b, top, rng, THICK - 0.08, 0.14, hole));
    if (look !== "breach") out.push(box("gold", len, THICK - 0.04, 0.04, mid, -H, h - 0.3), box("lapis", len, THICK - 0.05, 0.14, mid, -H, h - 0.26), box("limeD", len, THICK + 0.08, 0.09, mid, -H, h));
    else out.push(...debris(mid, -1.3, 0.3, 0.09, rng, 5), ...debris(mid, -0.85, 0.3, 0.14, rng, 3, ["clay", "limeB", "boneB"]));
    for (const x of len > 0.7 ? [a + 0.07, b - 0.07] : []) out.push(box("limeB", 0.14, 0.14, h * 0.62, x, y - 0.02, 0), box("limeC", 0.16, 0.17, 0.07, x, y - 0.02, h * 0.62));
    if (look === "window") out.push(box("void", 0.26, 0.04, 0.57, mid, -H + 0.08, 0.57), ...[-1, 1].map((k) => box("limeC", 0.21, 0.07, 0.07, mid + k * 0.085, y + 0.01, 1.18, 0, 0, k * 0.65)), box("limeC", 0.36, 0.09, 0.06, mid, y + 0.01, 0.51), box("lapisB", 0.035, 0.03, 0.57, mid, -H + 0.04, 0.57));
    if (look === "door") out.push(box("void", 0.48, 0.06, 0.95, mid, -H + 0.07, 0), ...[-1, 1].map((k) => rod([mid + k * 0.32, y + 0.02, 0.95], [mid, y + 0.02, 1.27], 0.055, 0.055, "goldB", 4)));
    if (look === "plain") out.push(...[0.5, 0.78].flatMap((z) => [box("limeD", 0.46, 0.04, 0.03, mid, y + 0.005, z), ...[-0.13, 0.02, 0.15].map((dx) => box("clay", 0.09, 0.03, 0.14, mid + dx, y + 0.005, z + 0.03))]));
  }
  return turned(out, s * Q);
}

/** A pier at a corner. */
function pier(st: Shell, x: number, y: number, rng: Rng): P {
  if (st.kind === "peri") return [box("limeD", 0.46, 0.46, 0.19, x, y, 0), ...column(x, y, 0.19, st.h - 0.36, rng, true, 0.16)];
  if (st.kind === "tomb") return [frustum("limeB", 0.44, 0.33, st.h + 0.12, x, y, 0), box("lapis", 0.5, 0.5, 0.07, x, y, st.h + 0.1), box("limeC", 0.6, 0.6, 0.11, x, y, st.h + 0.17), frustum("limeD", 0.27, 0.02, 0.2, x, y, st.h + 0.28)];
  return [box("limeD", 0.38, 0.38, 0.16, x, y, 0), box("limeB", 0.3, 0.3, st.h, x, y, 0.16), box("lapis", 0.34, 0.34, 0.14, x, y, st.h - 0.26), box("limeC", 0.4, 0.4, 0.08, x, y, st.h + 0.16), frustum("gold", 0.16, 0.01, 0.36, x, y, st.h + 0.24)];
}

function floor(st: Shell, x0: number, x1: number, y0: number, y1: number, rng: Rng): P {
  return [
    box(st.floor, x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
    ...range(Math.ceil((x1 - x0) * (y1 - y0) * 1.1)).map(() => box(pick(rng, st.slab), 0.28, 0.23, 0.01 + rng() * 0.012, x0 + 0.16 + rng() * Math.max(0, x1 - x0 - 0.32), y0 + 0.16 + rng() * Math.max(0, y1 - y0 - 0.32), 0.052, rng() * 0.3)),
  ];
}
/** The floor of a whole 3x3 open to the east and south, and to the north when `north`. */
const crossing = (st: Shell, north: boolean, rng: Rng): P => [...floor(st, -H, H, -H, H, rng), ...floor(st, H, 1.5, -H, H, rng), ...floor(st, -H, H, H, 1.5, rng), ...(north ? floor(st, -H, H, -1.5, -H, rng) : [])];

/** The inner angle of the corner `c` (0 NE, 1 SE). */
const angle = (st: Shell, c: number, rng: Rng): P => [
  ...wall(st, c, H + 0.12, 1.5, "stub", rng), ...wall(st, (c + 1) % 4, -1.5, -H - 0.12, "stub", rng),
  ...pier(st, H, c === 1 ? H : -H, rng),
];

// ---------- the roofs that are left ----------

/** Slabs corbelled out from one wall of the tombs (`side` -1 west, 1 east), from y = a to b. */
const corbels = (side: number, a: number, b: number): P => [
  ...[0, 1, 2].map((i) => box(i === 1 ? "limeB" : "lime", 0.3, b - a - i * 0.08, 0.11, side * (H - 0.12 - i * 0.2), (a + b) / 2, TOMB.h + 0.18 + i * 0.11)),
  box("lapis", 0.1, b - a - 0.2, 0.04, side * (H - 0.52), (a + b) / 2, TOMB.h + 0.51),
  box("limeD", 0.16, 0.16, TOMB.h + 0.14, side * (H - 0.5), a + 0.14, 0.05),
];
/** What is left of the blue vault of the archive over one side (`side` -1 west, 1 east), from y = a to b. */
const vault = (side: number, a: number, b: number, n = 3): P => {
  const at = (i: number): [number, number] => [side * (H - 0.75 * (1 - Math.cos(i * 0.4))), ARCH.h + 0.08 + 0.75 * Math.sin(i * 0.4)];
  return [
    ...range(n).flatMap((i) => {
      const [x0, z0] = at(i), [x1, z1] = at(i + 1), far = i === n - 1 ? b - (b - a) * 0.45 : b;
      return face(i % 2 ? "lapisB" : "lapis", [[x0, a, z0], [x1, a, z1], [x1, far, z1], [x0, far, z0]], 0.08);
    }),
    ...[a, (a + b) / 2].flatMap((y) => range(n).map((i) => { const [x0, z0] = at(i), [x1, z1] = at(i + 1); return rod([x0, y, z0 + 0.05], [x1, y, z1 + 0.05], 0.05, 0.05, "gold", 4); })),
  ];
};
/** Shelves of clay tablets, along y. */
const shelves = (x: number, y: number, l: number, h: number, rng: Rng): P => [
  ...[-l / 2, l / 2].map((d) => box("woodB", 0.24, 0.05, h, x, y + d, 0.06)),
  ...range(Math.floor(h / 0.27)).flatMap((j) => [box("wood", 0.26, l, 0.035, x, y, 0.1 + j * 0.27), ...range(Math.floor(l / 0.12)).filter(() => rng() < 0.8).map((i) => box(pick(rng, ["clay", "boneB", "clay", "lapisB"]), 0.18, 0.07, 0.1 + rng() * 0.08, x, y - l / 2 + 0.09 + i * 0.12, 0.13 + j * 0.27))]),
];
const tablets = (x: number, y: number, r: number, rng: Rng, n = 7): P => range(n).map(() => box(pick(rng, ["clay", "boneB", "clay"]), 0.17, 0.11, 0.035, x + (rng() - 0.5) * 2 * r, y + (rng() - 0.5) * 2 * r, 0.07 + rng() * 0.04, rng() * 3));

// ---------- the straight rows, one tile long about y = 0 ----------

/** The peristyle: 0 its long pool, 1 gone under the water, 2 the sand and a palm. */
function periRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(PERI, -H, H, -0.5, 0.5, rng),
    ...wall(PERI, W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "breach" : "plain", rng),
    ...wall(PERI, E, -0.5, 0.5, look === 2 ? "door" : "window", rng),
  ];
  if (look === 0) out.push(...pool(0, 0, 0.82, 1, rng, 4), ...[-1, 1].map((s) => box("limeC", 0.13, 1, 0.11, s * 0.47, 0, 0.05)), ...debris(-0.78, 0.15, 0.1, 0.25, rng, 2));
  if (look === 1) out.push(...pool(0, 0, 1.96, 1, rng, 6), drum(-0.35, -0.1, 0.5, 0.15, 0.4), drum(0.2, 0.18, 0.2, 0.14, 0.3), ...column(0.5, -0.2, 0.0, 0.35, rng, false, 0.13), box("limeC", 0.9, 0.2, 0.13, -0.15, 0.22, 0.08, 0.35, -0.16));
  if (look === 2) out.push(...drift(-0.35, 0.05, 0.65, 0.42, rng), ...palm(-0.35, 0.05, 1.35), ...jar(0.45, -0.25, 0.06), ...jar(0.62, 0.02, 0.06, 0.8), drum(0.35, 0.28, 0.9, 0.11));
  return out;
}

/** The hall of tombs: 0 under its corbels, 1 flooded, 2 the stair that goes down. */
function tombRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(TOMB, -H, H, -0.5, 0.5, rng),
    ...wall(TOMB, W, -0.5, 0.5, look === 0 ? "plain" : look === 1 ? "breach" : "window", rng),
    ...wall(TOMB, E, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "plain" : "door", rng),
  ];
  if (look === 0) out.push(...corbels(-1, -0.5, 0.5), ...coffin(-0.22, 0, false), ...coffin(0.48, 0, false), ...jar(0.85, 0.28, 0.06, 0.8));
  if (look === 1) out.push(...pool(0, 0, 1.96, 1, rng, 4), ...coffin(-0.45, 0, true), ...coffin(0.4, 0.02, true, 0.2), ...debris(0.75, -0.2, 0.15, 0.2, rng, 3));
  if (look === 2) out.push(box("void", 0.9, 0.88, 0.012, 0, 0, 0.075), ...range(4).map((i) => box(i % 2 ? "limeD" : "flagB", 0.76, 0.17, 0.2 - i * 0.048, 0, -0.33 + i * 0.19, 0.07)),
    ...[-1, 1].map((s) => box("limeC", 0.14, 0.96, 0.22, s * 0.51, 0, 0.05)), ...jar(-0.82, -0.2, 0.06), ...jar(-0.78, 0.15, 0.06, 0.85), ...corbels(1, -0.5, 0.5));
  return out;
}

/** The archive: 0 under its vault, 1 fallen in, 2 its long shelves. */
function archiveRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(ARCH, -H, H, -0.5, 0.5, rng),
    ...wall(ARCH, W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "breach" : "plain", rng),
    ...wall(ARCH, E, -0.5, 0.5, look === 0 ? "plain" : look === 1 ? "window" : "door", rng),
  ];
  if (look === 0) out.push(...vault(-1, -0.5, 0.5), ...shelves(-0.68, 0, 0.82, 1.1, rng), ...shelves(0.2, 0, 0.82, 0.82, rng), ...tablets(0.7, 0, 0.2, rng, 3));
  if (look === 1) out.push(...face("lapis", [[-0.9, -0.4, 0.1], [-0.05, -0.35, 0.14], [0, 0.3, 0.55], [-0.75, 0.4, 0.34]], 0.08), rod([-0.85, 0, 0.3], [0, -0.05, 0.4], 0.035, 0.035, "gold", 4),
    box("wood", 0.24, 0.78, 0.55, 0.42, 0, 0.1, 0.2, 0, 0.9), ...tablets(0.45, 0, 0.35, rng, 12), ...debris(-0.2, 0, 0.6, 0.35, rng, 6), ...drift(0.75, 0.25, 0.25, 0.22, rng));
  if (look === 2) out.push(...shelves(-0.55, 0, 0.82, 1.1, rng), ...shelves(0.08, 0, 0.82, 0.82, rng), ...jar(0.62, -0.22, 0.06, 1.2), ...jar(0.66, 0.2, 0.06), ...tablets(0.4, 0.1, 0.2, rng, 3));
  return out;
}

// ---------- the frames of the other parts ----------

/** The gable row that closes a wing. */
function end(st: Shell, rng: Rng): P {
  const y = -H - THICK / 2, out: P = [
    ...floor(st, -H, H, -H, -0.5, rng),
    ...wall(st, W, 0.5, H - 0.1, "stub", rng), ...wall(st, E, 0.1 - H, -0.5, "stub", rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng),
  ];
  if (st.kind === "peri") {
    // a temple front: four columns under a broken pediment
    out.push(...courses(-H, H, () => 0.19, rng, THICK, 0.14), ...[-0.55, -0.2, 0.2, 0.55].flatMap((x, i) => column(x * 1.15, -H, 0.19, i === 3 ? 0.6 : st.h - 0.43, rng, i !== 3)),
      box("limeC", 1.75, THICK + 0.02, 0.17, -0.38, -H, st.h - 0.06), box("lapis", 1.75, THICK + 0.04, 0.05, -0.38, -H, st.h - 0.01), box("limeD", 1.75, THICK + 0.1, 0.05, -0.38, -H, st.h + 0.11),
      ...face("limeC", [[-1.25, -H - 0.04, st.h + 0.15], [0.45, -H - 0.04, st.h + 0.15], [0.45, -H - 0.04, st.h + 0.53], [0, -H - 0.04, st.h + 0.75]], 0.16), orb("gold", -0.05, y - 0.03, st.h + 0.36, 0.14),
      drum(0.72, -1.33, 0.15, 0.13, 0.34), rock("limeC", 0.3, -1.33, 0.14, 0.2, 0.15, 0.12, rng, 0.4, 0));
  } else if (st.kind === "tomb") {
    // two battered flanks and the sealed door between them
    out.push(...[-1, 1].flatMap((s) => [frustum("lime", 0.56, 0.4, 1.35, s * 0.62, -H, 0), box("lapis", 0.62, 0.62, 0.08, s * 0.62, -H, 1.2), box("limeC", 0.72, 0.72, 0.11, s * 0.62, -H, 1.35)]),
      box("limeB", 0.74, 0.3, 0.92, 0, -H, 0), box("void", 0.46, 0.06, 0.74, 0, -H - 0.15, 0), box("limeD", 0.5, 0.08, 0.44, 0.07, -H - 0.19, 0, 0, 0, 0.1), box("gold", 0.82, 0.38, 0.09, 0, -H, 0.92), box("limeC", 0.9, 0.44, 0.1, 0, -H, 1.01),
      orb("goldB", 0, -H - 0.22, 1.05, 0.11), ...drift(-0.55, -1.33, 0.4, 0.17, rng));
  } else {
    // a tall pointed gable and its round blue window
    const high = (x: number) => st.h + 0.85 * Math.max(0, 1 - Math.abs(x) / 0.95);
    out.push(...courses(-H + 0.1, H - 0.1, high, rng, THICK - 0.06, 0.14, [-0.27, 0.27, 0, 0.95]),
      ...[-1, 1].map((s) => rod([s * 0.95, -H, st.h + 0.06], [0, -H, st.h + 0.93], 0.075, 0.075, "lapis", 4)), orb("gold", 0, -H, st.h + 1.04, 0.11),
      box("void", 0.54, 0.06, 0.95, 0, -H + 0.06, 0), ...[-1, 1].map((s) => box("lapis", 0.08, 0.3, 0.98, s * 0.33, -H, 0)), box("gold", 0.78, 0.32, 0.08, 0, -H, 0.98),
      rod([0, y + 0.08, 1.5], [0, y + 0.02, 1.5], 0.25, 0.25, "goldB", 12), rod([0, y + 0.04, 1.5], [0, y - 0.005, 1.5], 0.18, 0.18, "lapisB", 12), ...tablets(0.6, -1.36, 0.1, rng, 3));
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
// the long wall of each T is its own: two screens about a pediment; false doors about a painted bite; a slit, a gap, a door
const TEES: Record<Shell["kind"], readonly Look[]> = { peri: ["plain", "door", "plain"], tomb: ["window", "plain", "window"], archive: ["window", "breach", "door"] };
/** A T (open north, east and south): the west wall runs through, the two inner angles. */
const tee = (st: Shell, rng: Rng): P => [
  ...crossing(st, true, rng),
  ...TEES[st.kind].flatMap((l, i) => wall(st, W, -1.5 + i, -0.5 + i, l, rng)),
  ...angle(st, 0, rng), ...angle(st, 1, rng),
];
/** The back and the sides of the end of a wing (front to -y), its front left to what stands there. */
const bay = (st: Shell, rng: Rng): P => {
  const out: P = [...floor(st, -H, H, -H, 1.5, rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng),
    ...courses(-H + 0.1, -0.7, () => 0.45, rng), ...courses(0.7, H - 0.1, () => 0.3, rng)];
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

export const PERI_PARTS = partsOf(PERI, periRow,
  // a corner of the court: the basin, the palm in its sand
  (rng) => [...pool(0.1, 0.1, 1.0, 1.0, rng, 5), ...[-1, 1].flatMap((s) => [box("limeC", 1.2, 0.13, 0.11, 0.1, 0.1 + s * 0.55, 0.05), box("limeC", 0.13, 1.2, 0.11, 0.1 + s * 0.55, 0.1, 0.05)]), ...drift(-0.55, -0.55, 0.45, 0.42, rng), ...palm(-0.55, -0.55, 1.5), drum(0.75, -0.7, 0.4)],
  // the round altar where the ways meet
  (rng) => [cyl("limeD", 0.7, 0.12, 0, 0, 0.06, 12), cyl("limeC", 0.55, 0.14, 0, 0, 0.18, 12), cyl("lapis", 0.36, 0.3, 0, 0, 0.32, 10), cyl("limeC", 0.44, 0.09, 0, 0, 0.62, 10), cyl("gold", 0.2, 0.12, 0, 0, 0.71, 10, 0.3), orb("ember", 0, 0, 0.9, 0.12), drum(0.75, 0.75, 2.3), ...debris(-0.6, 0.7, 0.25, 0.25, rng, 4)]);
export const TOMB_PARTS = partsOf(TOMB, tombRow,
  (rng) => [...corbels(-1, -0.9, 0.45), ...coffin(-0.35, -0.3, false, Q), ...coffin(0.2, 0.35, true, 0.7), ...jar(-0.75, -0.75, 0.06), ...jar(-0.45, -0.8, 0.06, 0.8), ...drift(0.55, -0.7, 0.4, 0.3, rng)],
  // the tomb of a prince on its step
  (rng) => [box("limeD", 1.3, 1.5, 0.13, 0, 0, 0.06), box("limeB", 1.05, 1.25, 0.11, 0, 0, 0.19), box("limeC", 0.6, 0.96, 0.34, 0, 0, 0.3), box("lapis", 0.64, 1.0, 0.09, 0, 0, 0.42), box("gold", 0.68, 1.04, 0.09, 0, 0, 0.64), box("goldB", 0.3, 0.7, 0.12, 0, -0.05, 0.73), orb("goldB", 0, 0.33, 0.88, 0.15),
    ...[-1, 1].flatMap((s) => [...jar(s * 0.5, -0.6, 0.3), ...jar(s * 0.5, 0.6, 0.3)]), ...debris(0.7, -0.8, 0.2, 0.2, rng, 3)]);
export const ARCHIVE_PARTS = partsOf(ARCH, archiveRow,
  (rng) => [...vault(-1, -0.9, 0.45), ...shelves(-0.65, -0.15, 0.95, 1.1, rng), ...turned(shelves(-0.68, -0.25, 0.8, 0.82, rng), Q), ...box2Desk(0.3, 0.3), ...tablets(0.2, -0.1, 0.45, rng, 6)],
  // the great table of the scribes, their lamp
  (rng) => [box("limeD", 0.14, 1.2, 0.34, -0.3, 0, 0.06), box("limeD", 0.14, 1.2, 0.34, 0.3, 0, 0.06), box("wood", 0.95, 1.45, 0.08, 0, 0, 0.4), ...range(9).map((i) => box(i % 4 === 1 ? "lapisB" : i % 2 ? "boneB" : "clay", 0.2, 0.14, 0.035, -0.28 + (i % 3) * 0.28, -0.45 + Math.floor(i / 3) * 0.42, 0.48, rng() - 0.5)),
    cyl("gold", 0.09, 0.3, 0, 0.2, 0.48, 8, 0.05), orb("emberB", 0, 0.2, 0.84, 0.07), ...jar(0.72, -0.72, 0.06), ...tablets(0.6, 0.75, 0.25, rng, 5)]);
/** A low desk of the archive. */
function box2Desk(x: number, y: number): P {
  return [box("woodB", 0.1, 0.34, 0.28, x - 0.2, y, 0.06), box("woodB", 0.1, 0.34, 0.28, x + 0.2, y, 0.06), box("wood", 0.6, 0.42, 0.06, x, y, 0.34), box("boneB", 0.22, 0.16, 0.03, x, y, 0.4, 0.3)];
}

// ---------- the ends of a wing (front to -y) ----------

/** The mausoleum: a cella among columns under its drum and its dome of lapis. */
function mausoleum(rng: Rng): P {
  const c = 0.15, out: P = [
    ...bay(PERI, rng),
    box("limeD", 1.9, 1.9, 0.14, 0, c, 0.06), box("limeB", 1.66, 1.66, 0.14, 0, c, 0.2), box("lime", 1.0, 1.0, 1.45, 0, c + 0.1, 0.34), box("void", 0.36, 0.06, 0.86, 0, c - 0.42, 0.34), box("gold", 0.52, 0.09, 0.09, 0, c - 0.43, 1.2),
  ];
  for (const [x, y] of [[-0.68, -0.68], [-0.25, -0.68], [0.25, -0.68], [0.68, -0.68], [-0.68, 0], [0.68, 0], [-0.68, 0.68], [0.68, 0.68]]) out.push(...column(x, y + c, 0.34, 1.22, rng, true, 0.095));
  out.push(box("limeC", 1.72, 1.72, 0.18, 0, c, 1.79), box("lapis", 1.76, 1.76, 0.06, 0, c, 1.83), box("limeB", 1.1, 1.1, 0.24, 0, c, 1.97), cyl("limeC", 0.66, 0.2, 0, c, 2.21, 14));
  for (const [r0, r1, z, h] of [[0.62, 0.56, 2.41, 0.24], [0.56, 0.4, 2.65, 0.26], [0.4, 0.14, 2.91, 0.2]]) out.push(cyl("lapis", r0, h, 0, c, z, 14, r1));
  out.push(cyl("gold", 0.09, 0.55, 0, c, 3.11, 7, 0.01), drum(-0.85, -1.25, 0.4), ...debris(0.6, -1.25, 0.3, 0.18, rng, 4));
  return out;
}
/** The head of a fallen king, sunk to the chin in the water, its hand beside it. */
function kingHead(rng: Rng): P {
  const t = 0.2, k = 1.2, z = 0.02, y = 0.2;
  return [
    ...bay(TOMB, rng), ...pool(0, -0.1, 1.95, 2.1, rng, 6),
    box("lime", k, k * 0.85, k * 1.1, 0, y, z, 0, 0, t), box("lapis", k * 1.14, k * 0.92, k * 0.2, k * 0.12, y + 0.05, z + k * 1.04, 0, 0, t), box("gold", k * 1.16, k * 0.94, k * 0.08, k * 0.11, y, z + k * 1.0, 0, 0, t),
    ...[-0.45, -0.15, 0.15, 0.45].map((d) => box("goldB", 0.11, k * 0.96, 0.03, k * 0.17 + d, y + 0.05, z + k * 1.25 - d * t, 0, 0, t)),
    ...[-1, 1].flatMap((s) => [box("lapisB", 0.16, 0.5, 1.05, s * 0.68, y + 0.25, z, 0, 0, t), box("limeC", 0.34, 0.07, 0.11, s * 0.27 + z, y - 0.54, z + 0.87 - s * 0.05, 0, 0, t), box("void", 0.23, 0.08, 0.1, s * 0.27, y - 0.56, z + 0.77 - s * 0.05, 0, 0, t)]),
    box("limeB", 0.21, 0.25, 0.4, 0.01, y - 0.6, z + 0.45, 0, 0, t), box("limeD", 0.46, 0.08, 0.09, 0, y - 0.55, z + 0.27, 0, 0, t),
    // the fingers of a great hand
    ...range(4).map((i) => rod([0.3 + i * 0.17, -1.2, 0.17], [0.36 + i * 0.18, -0.74, 0.17], 0.085, 0.065, "limeC", 6)), box("limeC", 0.66, 0.26, 0.24, 0.55, -1.26, 0.04),
    ...debris(-0.75, -0.95, 0.25, 0.25, rng, 5),
  ];
}
/** The stele of the kings: a great obelisk on its steps, two lesser ones before it. */
function obelisks(rng: Rng): P {
  const one = (x: number, y: number, z: number, h: number, r: number): P => [frustum("limeC", r, r * 0.66, h, x, y, z), frustum("gold", r * 0.66, 0.005, r * 1.15, x, y, z + h),
    ...[0.18, 0.55].map((f) => box("lapis", r * 1.45 * (1 - f * 0.34), r * 1.45 * (1 - f * 0.34), 0.11, x, y, z + h * f))];
  return [
    ...bay(ARCH, rng),
    box("limeD", 1.6, 1.6, 0.16, 0, 0.2, 0.06), box("limeB", 1.2, 1.2, 0.18, 0, 0.2, 0.22), box("lime", 0.8, 0.8, 0.34, 0, 0.2, 0.4), box("goldB", 0.34, 0.04, 0.16, 0, -0.22, 0.49),
    ...one(0, 0.2, 0.74, 3.0, 0.4),
    ...one(-0.72, -0.75, 0.06, 1.25, 0.2), ...one(0.72, -0.75, 0.06, 0.75, 0.2),
    rod([0.55, -1.32, 0.18], [-0.2, -1.22, 0.16], 0.12, 0.08, "limeC", 4), ...tablets(0, -0.8, 0.3, rng, 6), ...drift(0.8, 0.6, 0.3, 0.45, rng),
  ];
}

// ---------- the annexes of the bends: where the two outer walls would meet ----------

/** The pylon of kings: tapered, banded, an obelisk on its head. */
function pylon(rng: Rng): P {
  const c = -0.46;
  return [
    ...bend(PERI, rng, false),
    box("limeD", 1.9, 1.9, 0.2, c, c, 0), frustum("lime", 1.28, 0.9, 2.55, c, c, 0.2), box("lapis", 1.5, 1.5, 0.17, c, c, 1.85), box("gold", 1.53, 1.53, 0.05, c, c, 2.02), box("limeC", 1.5, 1.5, 0.14, c, c, 2.75), box("limeC", 1.68, 1.68, 0.12, c, c, 2.89),
    // its false door and banners of gold toward the eye
    box("void", 0.36, 0.2, 0.75, c, c - 0.82, 0.2), box("gold", 0.5, 0.24, 0.09, c, c - 0.8, 0.95), ...[-0.4, 0.4].map((d) => box("goldB", 0.11, 0.3, 0.85, c + d, c - 0.62, 1.05)),
    frustum("limeC", 0.36, 0.23, 1.45, c, c, 3.01), frustum("gold", 0.23, 0.005, 0.42, c, c, 4.46),
    ...debris(0.45, -0.85, 0.25, 0.2, rng, 4), ...drift(-1.15, 0.75, 0.3, 0.35, rng),
  ];
}
/** The stepped pyramid, its stair and its cap of gold. */
function pyramid(rng: Rng): P {
  const c = -0.45, out: P = [...bend(TOMB, rng, false)];
  [1.95, 1.62, 1.29, 0.96, 0.66].forEach((s, i) => out.push(box(i % 2 ? "lime" : "limeB", s, s, 0.44, c, c, i * 0.5), box(i === 2 ? "lapis" : "limeC", s + 0.1, s + 0.1, 0.06, c, c, i * 0.5 + 0.44)));
  out.push(...range(11).map((i) => box(i % 2 ? "limeC" : "flagB", 0.42, 0.09, 0.19 * (i + 1), c, c - 1.0 + i * 0.066, 0)), box("void", 0.22, 0.05, 0.3, c, c - 0.33, 2.06), box("limeC", 0.5, 0.5, 0.11, c, c, 2.5), frustum("gold", 0.4, 0.005, 0.62, c, c, 2.61),
    ...debris(0.55, -0.9, 0.3, 0.2, rng, 5), ...jar(0.7, 0.3, 0.06));
  return out;
}
/** The round tower of the books of the dead, its dome of lapis broken open. */
function domeTower(rng: Rng): P {
  const c = -0.45, n = 14, r = 0.9;
  const at = (i: number, k: number): Vec3 => { const a = i / n * 6.283, b = k / 4 * 1.45; return [c + Math.cos(a) * Math.cos(b) * r, c + Math.sin(a) * Math.cos(b) * r, 2.82 + Math.sin(b) * r * 1.05]; };
  const out: P = [
    ...bend(ARCH, rng, false),
    cyl("limeD", 1.04, 0.28, c, c, 0, n), cyl("lime", 0.9, 1.6, c, c, 0.28, n), cyl("lapis", 0.93, 0.12, c, c, 0.7, n), cyl("limeC", 1.02, 0.14, c, c, 1.88, n), cyl("limeB", 0.66, 0.62, c, c, 2.02, n), cyl("limeC", 0.96, 0.18, c, c, 2.64, n),
    ...range(10).map((i) => cyl("limeC", 0.075, 0.62, c + Math.cos(i * 0.628) * 0.86, c + Math.sin(i * 0.628) * 0.86, 2.02, 7)),
    cyl("void", 0.62, 0.02, c, c, 2.82, n), ...shelves(c, c, 0.6, 0.55, rng).map((p) => ({ ...p, pos: p.pos ? [p.pos[0], p.pos[1], p.pos[2] + 2.76] as Vec3 : p.pos })),
    box("void", 0.4, 0.3, 0.95, c, c - 0.8, 0.28),
  ];
  // the quarter of the dome toward the eye has fallen
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    if ((i === 9 || i === 10) && k > 0 || i === 8 && k > 2 || i === 11 && k > 1) continue;
    out.push(...face(i % 2 ? "lapis" : "lapisB", [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], 0.07));
  }
  for (const i of [1, 5, 13]) out.push(...range(4).map((k) => rod(at(i, k), at(i, k + 1), 0.04, 0.04, "gold", 4)));
  out.push(cyl("gold", 0.1, 0.6, c, c, 2.82 + r, 7, 0.01), ...face("lapis", [[0.25, -1.3, 0.1], [0.85, -1.05, 0.12], [0.6, -0.65, 0.55]], 0.08), ...tablets(0.5, 0.2, 0.35, rng, 6));
  return out;
}

// ---------- the annexes of the Ts ----------

/** The gate of triumph astride the crossing: two piers, their vault, its attic fallen on one side. */
function triumph(rng: Rng): P {
  const out: P = [...tee(PERI, rng), box("flagB", 1.2, 2.3, 0.03, 0, 0, 0.07)];
  for (const s of [-1, 1]) out.push(box("limeD", 0.86, 0.72, 0.2, 0, s * 0.92, 0.06), box("lime", 0.72, 0.56, 2.1, 0, s * 0.92, 0.26), box("limeC", 0.86, 0.68, 0.13, 0, s * 0.92, 1.6), box("lapis", 0.16, 0.6, 0.8, -0.34, s * 0.92, 0.6),
    ...column(-0.55, s * 0.92, 0.06, 1.25, rng, true, 0.11));
  // the stones of the vault
  for (let i = 0; i < 7; i++) {
    const a = (i + 0.5) / 7 * 3.1416, y = Math.cos(a) * 0.72, z = 1.73 + Math.sin(a) * 0.6;
    out.push(box(i === 3 ? "gold" : i % 2 ? "limeC" : "limeB", 0.66, 0.36, 0.3, 0, y, z - 0.15, 0, 0, a - 1.5708));
  }
  out.push(box("limeB", 0.76, 2.4, 0.2, 0, 0, 2.46), box("lapis", 0.8, 2.44, 0.09, 0, 0, 2.66), box("limeC", 0.86, 2.5, 0.11, 0, 0, 2.75), box("lime", 0.68, 1.5, 0.55, 0, 0.42, 2.86), box("gold", 0.04, 1.1, 0.24, -0.35, 0.42, 3.0), box("limeC", 0.78, 1.6, 0.1, 0, 0.42, 3.41),
    rod([0, 0.42, 3.5], [0, 0.42, 3.8], 0.08, 0.08, "gold", 6), orb("goldB", 0, 0.42, 3.95, 0.18),
    rock("limeC", 0.6, -0.4, 0.2, 0.28, 0.24, 0.18, rng, 0.45, 0), ...debris(0.55, 0.15, 0.25, 0.45, rng, 5));
  return out;
}
/** The seated king over the crossing, one arm gone. */
function colossus(rng: Rng): P {
  const out: P = [...tee(TOMB, rng), box("limeD", 1.8, 1.7, 0.22, 0, 0, 0.06), box("limeB", 1.55, 1.45, 0.2, 0, 0, 0.28)];
  // he looks north, up the way that goes on; drawn small, then grown from the top of his steps
  const K = 1.3, up = (z: number) => 0.48 + (z - 0.48) * K;
  const slab = (role: string, sx: number, sy: number, sz: number, x: number, y: number, z: number) => box(role, sx * K, sy * K, sz * K, x * K, y * K, up(z));
  const king: P = [
    slab("lime", 0.95, 0.66, 0.58, 0, 0.24, 0.48), slab("lapis", 0.99, 0.7, 0.08, 0, 0.24, 0.86),
    ...[-1, 1].flatMap((s) => [slab("lime", 0.34, 0.72, 0.3, s * 0.23, -0.1, 0.98), slab("limeB", 0.3, 0.3, 0.55, s * 0.23, -0.44, 0.48), slab("limeC", 0.34, 0.5, 0.14, s * 0.23, -0.55, 0.48)]),
    slab("lapis", 0.74, 0.5, 0.18, 0, 0.22, 1.06), slab("lime", 0.72, 0.42, 0.85, 0, 0.28, 1.2), slab("gold", 0.76, 0.46, 0.12, 0, 0.28, 1.86),
    slab("limeC", 0.2, 0.3, 0.72, -0.48, 0.24, 1.25), slab("limeC", 0.2, 0.62, 0.17, -0.45, -0.02, 1.2), rock("limeD", 0.45 * K, 0.28 * K, up(1.88), 0.14 * K, 0.16 * K, 0.12 * K, rng, 0.4, 0),
    slab("lime", 0.46, 0.4, 0.48, 0, 0.24, 2.05), slab("void", 0.09, 0.03, 0.06, -0.11, 0.03, 2.33), slab("void", 0.09, 0.03, 0.06, 0.11, 0.03, 2.33), slab("limeB", 0.09, 0.09, 0.14, 0, 0.02, 2.19), slab("limeD", 0.16, 0.14, 0.24, 0, 0.0, 1.89),
    slab("lapis", 0.62, 0.48, 0.2, 0, 0.26, 2.52), slab("gold", 0.64, 0.5, 0.05, 0, 0.26, 2.5), ...[-1, 1].map((s) => slab("lapisB", 0.13, 0.34, 0.5, s * 0.31, 0.28, 2.02)), frustum("goldB", 0.28 * K, 0.1 * K, 0.42 * K, 0, 0.3 * K, up(2.72)),
    slab("limeB", 0.98, 0.16, 0.6, 0, 0.62, 0.48),
  ];
  out.push(...king, rod([0.5, 0.95, 0.2], [0.95, 0.55, 0.18], 0.14, 0.1, "limeC", 6), ...jar(0.95, -0.55, 0.06, 1.2), ...debris(0.5, -0.95, 0.35, 0.2, rng, 4));
  return out;
}
/** The tower of the stars: three stages of pale stone, the great golden rings on their head. */
function starTower(rng: Rng): P {
  const out: P = [...tee(ARCH, rng), box("limeD", 1.75, 1.75, 0.2, 0, 0, 0.06)];
  [[1.4, 0.26, 1.35], [1.08, 1.75, 0.95], [0.8, 2.84, 0.7]].forEach(([s, z, h]) => {
    out.push(box("lime", s, s, h, 0, 0, z), box("lapis", s + 0.08, s + 0.08, 0.08, 0, 0, z + h), box("limeC", s + 0.18, s + 0.18, 0.07, 0, 0, z + h + 0.08));
    out.push(box("void", s + 0.02, 0.16, h * 0.42, 0, 0, z + h * 0.34), box("void", 0.16, s + 0.02, h * 0.42, 0, 0, z + h * 0.34));
  });
  const z = 4.2, R = 0.58, ring = (at: (a: number) => Vec3, t: number, role: string): P => range(16).map((i) => rod(at(i * 0.3927), at((i + 1) * 0.3927), t, t, role, 4));
  out.push(cyl("limeC", 0.16, 0.5, 0, 0, 3.69, 8), ...ring((a) => [Math.cos(a) * R, Math.sin(a) * R, z + 0.45], 0.045, "gold"), ...ring((a) => [Math.cos(a) * R * 0.707, -Math.cos(a) * R * 0.707, z + 0.45 + Math.sin(a) * R], 0.045, "gold"),
    ...ring((a) => [Math.cos(a) * R * 0.707, Math.cos(a) * R * 0.707, z + 0.45 + Math.sin(a) * R], 0.03, "goldB"), orb("lapisB", 0, 0, z + 0.45, 0.19), rod([0, 0, z], [0, 0, z + 1.2], 0.025, 0.025, "gold", 4),
    ...debris(0.9, 0.6, 0.2, 0.3, rng, 4), ...tablets(0.8, -0.7, 0.25, rng, 4));
  return out;
}

export const NECRO_JOINED: Readonly<Record<string, Record<string, (rng: Rng) => P>>> = {
  dnmauso: { Head: mausoleum }, dnpylon: { Turn: pylon }, dngate: { Fork: triumph },
  dnking: { Head: kingHead }, dnpyramid: { Turn: pyramid }, dncolossus: { Fork: colossus },
  dnstele: { Head: obelisks }, dndome: { Turn: domeTower }, dnstars: { Fork: starTower },
};
