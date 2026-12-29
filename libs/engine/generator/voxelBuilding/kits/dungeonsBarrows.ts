/**
 * The buildings of the age-1 dungeon (the barrows of the first peoples) as cut shapes, laid as the nave is
 * (dungeonsCut.ts): the gallery of the howe, low dry stone under its long mound of turf; the lodge of the elders, staves
 * under a steep roof of hides and ribs of bone; the enclosure of stones, open to the sky under its lintels. Walls at
 * x or y = ±H, the same height at every edge of a tile. Each has its wing end and two tall annexes, the small places of
 * age 1 (dungeons.ts) raised on a base where they can be. Pure.
 */
import { DUNGEON_THINGS } from "./dungeons.ts";
import { H, pick, range, THICK } from "./dungeonsRich.ts";
import { box, cyl, moved, type Primitive, Q, type Rng, rock, rod, sheet, turned, type Vec3 } from "./homesTools.ts";

type P = Primitive[];
type Parts = Readonly<Record<string, (rng: Rng, at: number) => P>>;

/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
type Look = "window" | "plain" | "breach" | "door" | "stub";

/** What one of the three buildings is made of. */
interface Shell {
  kind: "howe" | "lodge" | "henge";
  /** The height of its walls. */
  h: number;
  floor: string;
  slab: readonly string[];
  /** The heights of its roof at 0, 0.35, 0.8 and H from the middle line, and the colours of the three bands. */
  roof?: { z: readonly number[]; bands: readonly string[] };
}
const HOWE: Shell = { kind: "howe", h: 0.8, floor: "peat", slab: ["trod", "rockTop"], roof: { z: [1.78, 1.66, 1.3, 0.82], bands: ["turfC", "turf", "turfB"] } };
const LODGE: Shell = { kind: "lodge", h: 1.15, floor: "woodB", slab: ["wood", "trod"], roof: { z: [2.55, 2.12, 1.58, 1.16], bands: ["hideB", "hide", "hideB"] } };
const HENGE: Shell = { kind: "henge", h: 1.45, floor: "trod", slab: ["trodB", "lichenB"] };

const face = (role: string, pts: Vec3[], thick = 0.05): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const STONE = ["lichen", "lichen", "lichenB", "granite"] as const;
const skull = (x: number, y: number, z: number, k = 1, horns = false): P => [
  { shape: "blob", detail: 1, role: "bone", jitter: 0.08, seed: 3, pos: [x, y, z + 0.09 * k], scale: [0.11 * k, 0.11 * k, 0.1 * k] },
  box("boneB", 0.1 * k, 0.07 * k, 0.06 * k, x - 0.02 * k, y - 0.07 * k, z - 0.01),
  box("void", 0.035 * k, 0.03, 0.035 * k, x - 0.05 * k, y - 0.11 * k, z + 0.08 * k), box("void", 0.035 * k, 0.03, 0.035 * k, x + 0.04 * k, y - 0.11 * k, z + 0.08 * k),
  ...(horns ? [-1, 1].flatMap((s) => [rod([x + s * 0.08 * k, y, z + 0.14 * k], [x + s * 0.3 * k, y, z + 0.26 * k], 0.04 * k, 0.028 * k, "boneB", 5), rod([x + s * 0.3 * k, y, z + 0.26 * k], [x + s * 0.36 * k, y, z + 0.48 * k], 0.028 * k, 0.004, "bone", 5)]) : []),
];
const tusk = (pts: Vec3[], r: number): P => pts.slice(1).map((p, i) => rod(pts[i], p, r * (1 - i / pts.length), r * (1 - (i + 1) / pts.length), "bone", 6));
const bones = (x: number, y: number, rx: number, ry: number, rng: Rng, n = 4): P =>
  range(n).map(() => { const a = rng() * 3.2, px = x + (rng() - 0.5) * 2 * rx, py = y + (rng() - 0.5) * 2 * ry; return rod([px - Math.cos(a) * 0.14, py - Math.sin(a) * 0.14, 0.09], [px + Math.cos(a) * 0.14, py + Math.sin(a) * 0.14, 0.09], 0.025, 0.025, "boneB", 5); });
const debris = (x: number, y: number, rx: number, ry: number, rng: Rng, n = 5): P =>
  range(n).map((i) => rock(pick(rng, STONE), x + (rng() - 0.5) * 2 * rx, y + (rng() - 0.5) * 2 * ry, 0.1 + (i % 3) * 0.035, 0.09 + rng() * 0.09, 0.08 + rng() * 0.07, 0.06 + rng() * 0.07, rng, 0.45, 0));
const moss = (x: number, y: number, z: number, r: number, rng: Rng): Primitive => rock("turfB", x, y, z, r, r * 0.8, r * 0.35, rng, 0.35, 0);
/** A standing stone, broader along x. */
const stone = (x: number, y: number, z: number, h: number, r: number, rng: Rng, role = "lichen"): P => [
  { shape: "frustum", r0: r, r1: r * 0.68, h, sides: 5, role, pos: [x, y, z], phase: rng() * 6, scale: [1, 0.7, 1] },
  rock("lichenC", x, y - r * 0.45, z + h * 0.7, r * 0.35, r * 0.18, r * 0.5, rng, 0.3, 0),
];
/** A fire of the dead: its ring and its flame. */
const embers = (x: number, y: number, z: number, rng: Rng): P => [...range(7).map((i) => rock("granite", x + Math.cos(i * 0.9) * 0.22, y + Math.sin(i * 0.9) * 0.22, z + 0.05, 0.08, 0.08, 0.07, rng, 0.2, 0)), cyl("ember", 0.13, 0.3, x, y, z, 7, 0.02), cyl("emberB", 0.06, 0.24, x + 0.03, y - 0.03, z + 0.08, 6, 0.01)];

// ---------- walls ----------

/** Courses of dry stone from x0 to x1 along x about `y`, up to `top`. */
function dry(x0: number, x1: number, y: number, thick: number, top: (x: number) => number, rng: Rng, z0 = 0): P {
  const out: P = [], tall = 0.2;
  for (let j = 0; j < 8; j++) {
    const z = z0 + j * tall;
    for (let a = x0; a < x1 - 0.02;) {
      let w = a === x0 && j % 2 ? 0.2 : 0.3 + rng() * 0.16;
      if (x1 - a - w < 0.16) w = x1 - a;
      const high = Math.min(top(a + w / 2), z + tall);
      if (high - z >= tall * 0.45) out.push(box(pick(rng, STONE), w - 0.02, thick + rng() * 0.05, high - z - 0.02, a + w / 2, y, z), box("rockDark", w, thick - 0.08, high - z - 0.005, a + w / 2, y, z));
      a += w;
    }
  }
  return out;
}

/** One tile of wall on side `s`, from `a` to `b` along it (seen from outside, left to right). */
function wall(st: Shell, s: number, a: number, b: number, look: Look, rng: Rng): P {
  const mid = (a + b) / 2, len = b - a, y = -H, h = st.h, out: P = [];
  const gap = (x: number) => Math.min(h, 0.2 + Math.abs(x - mid) * 1.5);
  if (st.kind === "howe") {
    out.push(...dry(a, b, y, THICK, look === "breach" ? gap : () => h, rng));
    // the turf banked against its foot
    if (look !== "door") out.push(...face(pick(rng, ["turfB", "turf"]), [[a, y - 0.32, 0.01], [b, y - 0.32, 0.01], [b, y - 0.15, 0.34], [a, y - 0.15, 0.34]]));
    if (look === "window") out.push(box("void", 0.34, 0.05, 0.46, mid, y - 0.19, 0.28), ...[-1, 1].flatMap((k) => stone(mid + k * 0.25, y - 0.2, 0, h + 0.14, 0.11, rng)), box("lichenC", 0.7, 0.3, 0.12, mid, y - 0.08, h - 0.04));
    if (look === "door") out.push(box("void", 0.48, 0.06, 0.72, mid, y - 0.18, 0), ...[-1, 1].map((k) => box("lichen", 0.18, 0.4, 0.78, mid + k * 0.33, y - 0.05, 0)), box("lichenC", 0.95, 0.46, 0.18, mid, y - 0.05, 0.76), box("ochre", 0.4, 0.03, 0.08, mid, y - 0.29, 0.81));
    if (look === "plain") out.push(box("lichenC", 0.44, 0.08, 0.66, mid, y - 0.19, 0.1, 0, 0, 0.06), ...[0.3, 0.47, 0.64].map((z) => box("ochre", 0.24 - z * 0.12, 0.03, 0.05, mid, y - 0.24, z)));
    if (look === "breach") out.push(...debris(mid, -1.34, 0.3, 0.08, rng, 4), ...bones(mid, -0.85, 0.3, 0.15, rng, 2));
  } else if (st.kind === "lodge") {
    out.push(...dry(a, b, y, THICK + 0.02, () => 0.19, rng));
    const n = Math.max(1, Math.round(len / 0.165));
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * len / n, off = Math.abs(x - mid);
      if (look === "door" && off < 0.24) continue;
      const top = look === "breach" ? Math.min(h, 0.35 + off * 1.7 + rng() * 0.12) : h - (i % 2) * 0.03;
      out.push(cyl(i % 3 === 1 ? "woodB" : "wood", len / n * 0.52, top - 0.17, x, y, 0.17, 6, len / n * 0.46));
    }
    if (look !== "breach") out.push(box("woodB", len, 0.2, 0.11, mid, y, h - 0.04), box("ochre", len, 0.22, 0.06, mid, y, h - 0.17));
    if (look === "window") out.push(box("void", 0.28, 0.06, 0.34, mid, y - 0.09, 0.55), box("boneB", 0.4, 0.09, 0.05, mid, y - 0.1, 0.89), box("boneB", 0.4, 0.09, 0.05, mid, y - 0.1, 0.5), ...skull(mid, y - 0.13, 0.95, 0.8));
    if (look === "plain") out.push(...face("hide", [[mid - 0.28, y - 0.13, 0.92], [mid + 0.28, y - 0.13, 0.92], [mid + 0.2, y - 0.13, 0.32], [mid - 0.22, y - 0.13, 0.36]], 0.03), box("ochre", 0.22, 0.03, 0.06, mid, y - 0.16, 0.66), box("ochre", 0.06, 0.03, 0.22, mid, y - 0.16, 0.58));
    if (look === "door") out.push(box("void", 0.46, 0.05, 0.88, mid, y + 0.04, 0), ...[-1, 1].flatMap((k) => tusk([[mid + k * 0.33, y - 0.14, 0.05], [mid + k * 0.36, y - 0.18, 0.7], [mid + k * 0.16, y - 0.16, 1.14], [mid - k * 0.05, y - 0.15, 1.28]], 0.09)));
    if (look === "breach") out.push(rod([a + 0.1, -1.34, 0.1], [b - 0.1, -1.4, 0.14], 0.07, 0.07, "woodB", 6), ...debris(mid, -0.85, 0.3, 0.14, rng, 2));
  } else {
    // a bank of turf, standing stones on it, their lintels
    out.push(...face("turfB", [[a, y - 0.34, 0.01], [b, y - 0.34, 0.01], [b, y - 0.08, 0.24], [a, y - 0.08, 0.24]]), box("turf", len, 0.3, 0.22, mid, y + 0.04, 0));
    if (look === "stub") return turned([...out, ...stone(mid, y, 0.15, Math.min(0.85, len * 1.4), Math.min(0.16, len * 0.35), rng, "lichenB")], s * Q);
    const ends = [a + 0.17, b - 0.17], lintel = (p: number, q: number, z: number): P => [box("lichenB", q - p, 0.34, 0.2, (p + q) / 2, y, z), moss((p + q) / 2 + 0.1, y, z + 0.2, 0.14, rng)];
    ends.forEach((x, i) => out.push(...stone(x, y, 0, look === "breach" && i ? 0.55 : h - 0.02 + (look === "door" ? 0.4 : 0), 0.19, rng, i ? "lichen" : "lichenB")));
    if (look === "breach") out.push(rod([a + 0.2, y, h - 0.02], [b - 0.15, y - 0.12, 0.42], 0.13, 0.13, "lichenB", 4), ...debris(mid, -1.34, 0.3, 0.08, rng, 3));
    else out.push(...lintel(a, b, h - 0.04 + (look === "door" ? 0.4 : 0)));
    if (look === "window") out.push(...stone(mid, y, 0.15, 0.6, 0.12, rng, "lichenC"));
    if (look === "plain") out.push(...dry(a + 0.3, b - 0.3, y, 0.2, () => 0.98, rng, 0.2), ...skull(mid, y - 0.14, 0.98, 1.1, true));
    if (look === "door") out.push(box("ochre", 0.45, 0.04, 0.09, mid, y - 0.19, h + 0.42), ...skull(mid, y - 0.2, h + 0.56, 1.3, true));
  }
  return turned(out, s * Q);
}

/** A post at a corner. */
function pier(st: Shell, x: number, y: number, rng: Rng): P {
  if (st.kind === "howe") return [...stone(x, y, 0, st.h + 0.38, 0.27, rng), moss(x, y, 0.06, 0.3, rng)];
  if (st.kind === "lodge") return [cyl("woodB", 0.13, st.h + 0.35, x, y, 0, 7, 0.11), box("ochre", 0.27, 0.27, 0.07, x, y, st.h + 0.1), ...skull(x, y, st.h + 0.33, 1.2)];
  return [...stone(x, y, 0, st.h + 0.25, 0.3, rng, "granite"), moss(x, y, 0.08, 0.32, rng)];
}

function floor(st: Shell, x0: number, x1: number, y0: number, y1: number, rng: Rng): P {
  return [
    box(st.floor, x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
    ...range(Math.ceil((x1 - x0) * (y1 - y0) * 1.1)).map(() => box(pick(rng, st.slab), 0.28, 0.23, 0.01 + rng() * 0.012, x0 + 0.16 + rng() * Math.max(0, x1 - x0 - 0.32), y0 + 0.16 + rng() * Math.max(0, y1 - y0 - 0.32), 0.052, rng() * 0.3)),
  ];
}
/** The floor of a whole 3x3 open to the east and south, and to the north when `north`. */
const crossing = (st: Shell, north: boolean, rng: Rng): P => [...floor(st, -H, H, -H, H, rng), ...floor(st, H, 1.5, -H, H, rng), ...floor(st, -H, H, H, 1.5, rng), ...(north ? floor(st, -H, H, -1.5, -H, rng) : [])];

// ---------- the roofs ----------

/**
 * The roof over the arms `arms` of a middle line (sides N, E, S, W): its height follows the distance to that line, so
 * rows, hips, valleys and crossings meet. `keep`: false for a patch that is gone.
 */
function roof(st: Shell, arms: readonly number[], keep: (x: number, y: number) => boolean = () => true): P {
  const r = st.roof;
  if (!r) return [];
  const u = [-1.5, -H, -0.8, -0.5, -0.35, 0, 0.35, 0.5, 0.8, H, 1.5], out: P = [];
  const dist = (x: number, y: number) => Math.min(...arms.map((s) => {
    const [dx, dy] = DIRS[s], along = x * dx + y * dy, across = Math.abs(x * dy - y * dx);
    return Math.max(across, -along);
  }));
  const high = (d: number) => {
    const at = [0, 0.35, 0.8, H], i = d < 0.35 ? 0 : d < 0.8 ? 1 : 2;
    return r.z[i] + (r.z[i + 1] - r.z[i]) * (d - at[i]) / (at[i + 1] - at[i]);
  };
  for (let i = 0; i < u.length - 1; i++) for (let j = 0; j < u.length - 1; j++) {
    const [x0, x1, y0, y1] = [u[i], u[i + 1], u[j], u[j + 1]], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const c: [number, number][] = cx * cy > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x1, y0], [x1, y1], [x0, y1], [x0, y0]];
    for (const tri of [[c[0], c[1], c[2]], [c[0], c[2], c[3]]]) {
      const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, d = dist(mx, my);
      if (d > H || !keep(mx, my)) continue;
      out.push(...face(r.bands[d < 0.35 ? 0 : d < 0.8 ? 1 : 2], tri.map(([x, y]): Vec3 => [x, y, high(Math.min(H, dist(x, y)))]), 0.07));
    }
  }
  return out;
}
/** The end of a roof seen across y, at `y`. */
function gable(st: Shell, y: number, role: string): P {
  const r = st.roof!, side: [number, number][] = [[H, r.z[3]], [0.8, r.z[2]], [0.35, r.z[1]]];
  return face(role, [...side.map(([x, z]): Vec3 => [-x, y, z]), [0, y, r.z[0]], ...[...side].reverse().map(([x, z]): Vec3 => [x, y, z])], 0.09);
}
/** What lies on a roof over one tile of a row, about y = 0: a stone on the mound, the crossed poles of the lodge. */
function crest(st: Shell, rng: Rng): P {
  const z = st.roof!.z[0];
  if (st.kind === "howe") return [...stone(0, 0, z - 0.1, 0.55, 0.13, rng, "lichenC"), moss(-0.45, 0.2, z - 0.2, 0.18, rng)];
  return [rod([0, -0.5, z + 0.04], [0, 0.5, z + 0.04], 0.06, 0.06, "boneB", 6), ...[-1, 1].flatMap((k) => tusk([[k * 0.42, 0, z - 0.42], [-k * 0.08, 0, z + 0.14], [-k * 0.3, 0, z + 0.42]], 0.07))];
}

/** The inner angle of the corner `c` (0 NE, 1 SE). */
const angle = (st: Shell, c: number, rng: Rng): P => [
  ...wall(st, c, H + 0.12, 1.5, "stub", rng), ...wall(st, (c + 1) % 4, -1.5, -H - 0.12, "stub", rng),
  ...pier(st, H, c === 1 ? H : -H, rng),
];

// ---------- the straight rows, one tile long about y = 0 ----------

const WALLS = (st: Shell, west: Look, east: Look, rng: Rng): P => [...floor(st, -H, H, -0.5, 0.5, rng), ...wall(st, W, -0.5, 0.5, west, rng), ...wall(st, E, -0.5, 0.5, east, rng)];

/** The gallery: 0 under its mound, 1 the mound fallen in, 2 its chamber open, the great slabs bare. */
function howeRow(look: number, rng: Rng): P {
  const out = WALLS(HOWE, look === 0 ? "window" : look === 1 ? "breach" : "plain", look === 2 ? "door" : "window", rng);
  if (look === 0) out.push(...roof(HOWE, [N, S]), ...crest(HOWE, rng));
  if (look === 1) out.push(...roof(HOWE, [N, S], (x, y) => x > 0.35 || Math.abs(y) > 0.35), ...debris(-0.4, 0, 0.35, 0.3, rng, 8), ...bones(-0.2, 0, 0.6, 0.3, rng), ...skull(-0.55, -0.1, 0.1, 1.5, true));
  if (look === 2) out.push(...roof(HOWE, [N, S], (x) => Math.abs(x) > 0.8), ...[-0.28, 0.28].map((y) => box("lichen", 1.9, 0.3, 0.17, 0, y, 1.3, 0.04, 0, 0)), box("lichenC", 0.5, 0.72, 0.22, 0, 0, 0.06), ...skull(0, 0, 0.3, 1.6), ...bones(0.55, 0, 0.15, 0.3, rng, 3));
  return out;
}

/** The lodge: 0 under its hides, 1 stripped to its ribs, 2 the smoke hole over the hearth. */
function lodgeRow(look: number, rng: Rng): P {
  const out = WALLS(LODGE, look === 0 ? "window" : look === 1 ? "breach" : "plain", look === 2 ? "door" : "window", rng);
  if (look === 0) out.push(...roof(LODGE, [N, S]), ...crest(LODGE, rng));
  if (look === 1) {
    out.push(...roof(LODGE, [N, S], (x) => x > -0.01), ...crest(LODGE, rng));
    for (const y of [-0.3, 0.1, 0.42]) out.push(...tusk([[-H, y, 1.12], [-0.82, y, 1.66], [-0.4, y, 2.2], [-0.02, y, 2.55]], 0.075));
    out.push(rod([-0.8, -0.5, 1.58], [-0.8, 0.5, 1.58], 0.035, 0.035, "woodB", 5), ...embers(-0.4, -0.15, 0.06, rng), ...debris(-0.5, 0.3, 0.2, 0.1, rng, 2));
  }
  if (look === 2) out.push(...roof(LODGE, [N, S], (x, y) => Math.abs(x) > 0.35 || Math.abs(y) > 0.35), ...[-0.38, 0.38].map((y) => rod([-0.45, y, 2.08], [0.45, y, 2.08], 0.05, 0.05, "woodB", 5)), ...embers(0, 0, 0.06, rng));
  return out;
}

/** The enclosure: 0 its altar, 1 a stone fallen across, 2 the rack of the skulls. */
function hengeRow(look: number, rng: Rng): P {
  const out = WALLS(HENGE, look === 0 ? "window" : look === 1 ? "breach" : "plain", look === 0 ? "plain" : look === 1 ? "window" : "door", rng);
  if (look === 0) out.push(box("ochre", 1.0, 0.86, 0.012, 0, 0, 0.07), box("trodB", 0.72, 0.6, 0.016, 0, 0, 0.074), box("granite", 0.5, 0.34, 0.24, 0, 0, 0.07), box("lichenC", 0.72, 0.5, 0.13, 0, 0, 0.3), ...skull(0, 0, 0.43, 1.6, true));
  if (look === 1) out.push(rod([-0.8, -0.1, 0.22], [0.55, 0.2, 0.2], 0.2, 0.15, "lichen", 5), moss(-0.2, 0.05, 0.4, 0.2, rng), ...debris(0.65, -0.2, 0.15, 0.2, rng, 3), ...bones(0, -0.25, 0.5, 0.15, rng, 2));
  if (look === 2) out.push(...[-0.55, 0.55].map((x) => cyl("woodB", 0.06, 1.0, x, 0, 0.05, 6)), rod([-0.65, 0, 0.98], [0.65, 0, 0.98], 0.04, 0.04, "wood", 5), ...[-0.32, 0, 0.32].flatMap((x) => skull(x, 0, 0.78, 1.15)), ...embers(0, -0.28, 0.06, rng));
  return out;
}

// ---------- the frames of the other parts ----------

/** The row that closes a wing. */
function end(st: Shell, rng: Rng): P {
  const out: P = [
    ...floor(st, -H, H, -H, -0.5, rng),
    ...wall(st, W, 0.5, H - 0.1, "stub", rng), ...wall(st, E, 0.1 - H, -0.5, "stub", rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng),
    ...wall(st, N, -H + 0.1, -0.5, "stub", rng), ...wall(st, N, -0.5, 0.5, "door", rng), ...wall(st, N, 0.5, H - 0.1, "stub", rng),
  ];
  // the mound ends round; the lodge on its gable
  if (st.kind === "howe") out.push(...roof(st, [S]), ...skull(0, -H - 0.2, 0.98, 1.8, true));
  if (st.kind === "lodge") out.push(...roof(st, [N, S], (_x, y) => y > -H && y < -0.35), ...gable(st, -H, "hide"), ...[-1, 1].flatMap((k) => tusk([[k * 1.2, -H - 0.07, 1.14], [-k * 0.05, -H - 0.07, 2.62], [-k * 0.34, -H - 0.07, 2.96]], 0.1)), ...skull(0, -H - 0.12, 1.6, 2, true));
  return out;
}

/** A bend (open east and south): the outer walls on the north and west, their corner, the inner angle. */
const bend = (st: Shell, rng: Rng, corner = true): P => [
  ...crossing(st, false, rng),
  ...wall(st, N, -H + 0.1, -0.5, "stub", rng), ...wall(st, N, -0.5, 0.5, "window", rng), ...wall(st, N, 0.5, 1.5, "plain", rng),
  ...wall(st, W, -1.5, -0.5, "plain", rng), ...wall(st, W, -0.5, 0.5, "window", rng), ...wall(st, W, 0.5, H - 0.1, "stub", rng),
  ...(corner ? pier(st, -H, -H, rng) : []), ...angle(st, 1, rng),
];
// the long wall of each T is its own: a portal between two carved slabs; skull windows about a painted hide; a gap and a gate of stones
const TEES: Record<Shell["kind"], readonly Look[]> = { howe: ["plain", "door", "plain"], lodge: ["window", "plain", "window"], henge: ["breach", "window", "door"] };
/** A T (open north, east and south): the west wall runs through, the two inner angles. */
const tee = (st: Shell, rng: Rng): P => [
  ...crossing(st, true, rng),
  ...TEES[st.kind].flatMap((l, i) => wall(st, W, -1.5 + i, -0.5 + i, l, rng)),
  ...angle(st, 0, rng), ...angle(st, 1, rng),
];

const partsOf = (st: Shell, row: (look: number, rng: Rng) => P, turnIn: (rng: Rng) => P, forkIn: (rng: Rng) => P): Parts => ({
  End: (rng) => end(st, rng),
  Line: (rng, at) => row(at, rng),
  Turn: (rng) => [...bend(st, rng), ...roof(st, [E, S]), ...turnIn(rng)],
  Fork: (rng) => [...tee(st, rng), ...roof(st, [N, E, S]), ...forkIn(rng)],
});

export const HOWE_PARTS = partsOf(HOWE, howeRow,
  // a stone on the mound where it turns, one where three ways meet
  (rng) => [...stone(0, 0, 1.65, 0.9, 0.2, rng, "lichenC"), ...skull(0, -0.18, 2.15, 1.4, true)],
  (rng) => [...[-0.3, 0.3].flatMap((y) => stone(0, y, 1.62, 0.7, 0.15, rng)), box("lichenB", 0.3, 1.0, 0.17, 0, 0, 2.3)]);
export const LODGE_PARTS = partsOf(LODGE, lodgeRow,
  (rng) => [...tusk([[-0.35, -0.35, 2.3], [0, 0, 2.7], [0.25, 0.25, 3.0]], 0.09), ...tusk([[0.35, 0.35, 2.3], [0, 0, 2.7], [-0.25, -0.25, 3.0]], 0.09), ...skull(0, -0.1, 2.55, 1.6, true), ...debris(0.9, 0.9, 0.1, 0.1, rng, 2)],
  (rng) => [cyl("woodB", 0.09, 1.1, 0, 0, 2.3, 7, 0.06), ...skull(0, -0.05, 3.35, 1.8, true), ...bones(0.9, 0.9, 0.1, 0.1, rng, 1)]);
export const HENGE_PARTS = partsOf(HENGE, hengeRow,
  // the fire in the corner, the old stone where the ways meet
  (rng) => [...embers(-0.45, -0.45, 0.06, rng), ...stone(0.3, -0.55, 0, 0.9, 0.17, rng), ...stone(-0.55, 0.3, 0, 0.75, 0.16, rng, "lichenB"), ...bones(0.2, 0.2, 0.4, 0.4, rng, 5)],
  (rng) => [box("ochre", 1.5, 1.5, 0.012, 0, 0, 0.07, Q / 2), box("trodB", 1.15, 1.15, 0.016, 0, 0, 0.074, Q / 2), ...stone(0, 0, 0, 1.5, 0.34, rng, "granite"), ...skull(0, -0.24, 1.4, 1.8, true), ...embers(-0.6, -0.6, 0.06, rng), ...bones(0.55, 0.55, 0.2, 0.2, rng, 3)]);

// ---------- the ends of a wing (front to -y) ----------

/** The back of the end of a wing, under its roof, and before it an open court with a small place of age 1. */
const bay = (st: Shell, rng: Rng): P => {
  const out: P = [...floor(st, -H, H, -H, 1.5, rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng), ...pier(st, -H, 0.5, rng), ...pier(st, H, 0.5, rng),
    ...dry(-H + 0.1, -0.65, -H, 0.26, () => 0.42, rng), ...dry(0.65, H - 0.1, -H, 0.26, () => 0.3, rng),
    ...roof(st, [N, S], (_x, y) => y > 0.5), ...(st.roof ? gable(st, 0.52, st.kind === "howe" ? "rockDark" : "hideB") : [])];
  for (const [a, b, look] of [[-0.5, 0.5, "window"], [-1.5, -0.5, "plain"]] as const) out.push(...wall(st, W, a, b, look, rng));
  for (const [a, b, look] of [[-0.5, 0.5, "plain"], [0.5, 1.5, "window"]] as const) out.push(...wall(st, E, a, b, look, rng));
  for (const [s, a, b] of [[W, 0.5, H - 0.1], [E, 0.1 - H, -0.5]] as const) out.push(...wall(st, s, a, b, "stub", rng));
  return out;
};
/** The long barrow at the end of the gallery, its passage open to the court. */
const barrowEnd = (rng: Rng): P => [...bay(HOWE, rng), ...moved(DUNGEON_THINGS.barrow(rng, 2.05), 0, -0.3, 0.02)];
/** The hut of bone of the one who speaks to the dead, at the end of the lodge. */
const boneEnd = (rng: Rng): P => [...bay(LODGE, rng), ...moved(DUNGEON_THINGS.bonehut(rng, 2.05), 0, -0.25, 0.02)];
/** The meeting of the standing stones, at the end of the enclosure. */
const menhirEnd = (rng: Rng): P => [...bay(HENGE, rng), ...moved(DUNGEON_THINGS.menhirs(rng, 2), 0, -0.35, 0.02)];

// ---------- the annexes of the bends: where the two outer walls would meet ----------

const C = -0.45;
/** The arms of a bend, their roof stopped at the annex. */
const corner = (st: Shell, rng: Rng): P => [...bend(st, rng, false), ...roof(st, [E, S], (x, y) => x > 0.35 || y > 0.35)];
/** A round footing of dry stone under an annex, `h` high. */
function drum(x: number, y: number, r: number, h: number, rng: Rng): P {
  const n = 12, side = 2 * r * Math.tan(Math.PI / n), out: P = [cyl("rockDark", r - 0.1, h - 0.02, x, y, 0, n)];
  for (let i = 0; i < n; i++) out.push(...moved(turned(dry(-side / 2, side / 2, -r + 0.08, 0.2, () => h, rng), i / n * Math.PI * 2), x, y, 0));
  return out;
}

/** The cairn of steps raised on its drum. */
const cairnTower = (rng: Rng): P => [
  ...corner(HOWE, rng), ...drum(C, C, 1.03, 1.4, rng),
  ...moved(DUNGEON_THINGS.cairn(rng, 2.05), C, C, 1.4), ...debris(0.55, -0.85, 0.2, 0.2, rng, 3),
];
/** The shrine of idols on a platform of logs. */
function totemStage(rng: Rng): P {
  const z = 1.6, out: P = [...corner(LODGE, rng)];
  for (const [x, y] of [[-0.85, -0.85], [0, -0.85], [0.85, -0.85], [-0.85, 0], [-0.85, 0.85], [0.85, 0], [0, 0.85], [0.85, 0.85]]) out.push(cyl("woodB", 0.11, z, C + x, C + y, 0, 7));
  for (const k of [-1, 1]) out.push(rod([C - 0.85, C + k * 0.85, 0.2], [C + 0.85, C + k * 0.85, z - 0.2], 0.05, 0.05, "wood", 5), rod([C + k * 0.85, C - 0.85, z - 0.2], [C + k * 0.85, C + 0.85, 0.2], 0.05, 0.05, "wood", 5));
  out.push(box("wood", 2.0, 2.0, 0.14, C, C, z), box("ochre", 2.03, 2.03, 0.05, C, C, z + 0.03), ...moved(DUNGEON_THINGS.totem(rng, 1.95), C, C, z + 0.14));
  return out;
}
/** The charnel pit on its terrace, two great tusks closing over it. */
const charnel = (rng: Rng): P => [
  ...corner(HENGE, rng), ...drum(C, C, 1.03, 1.15, rng),
  ...moved(DUNGEON_THINGS.ossuary(rng, 2.05), C, C, 1.15),
  ...[-1, 1].flatMap((k) => tusk([[C + k * 0.95, C - k * 0.45, 1.2], [C + k * 1.0, C - k * 0.5, 2.5], [C + k * 0.55, C - k * 0.25, 3.3], [C + k * 0.05, C, 3.6]], 0.2)),
  ...skull(C, C, 3.45, 2.2, true),
];

// ---------- the annexes of the Ts ----------

/** The high howe over the crossing, the great dolmen on its head. */
const dolmenMound = (rng: Rng): P => [
  ...tee(HOWE, rng), ...roof(HOWE, [N, E, S], (x, y) => Math.max(Math.abs(x), Math.abs(y)) > 0.8),
  cyl("turfB", 1.25, 1.0, 0, 0, 0.06, 14, 1.14), cyl("turf", 1.14, 0.9, 0, 0, 1.06, 14, 1.02), cyl("turfC", 1.02, 0.55, 0, 0, 1.96, 14, 0.94),
  ...range(11).map((i) => rock(pick(rng, STONE), Math.cos(i / 11 * 6.283) * 1.02, Math.sin(i / 11 * 6.283) * 1.02, 2.56, 0.17, 0.17, 0.2, rng, 0.25, 0)),
  ...moved(DUNGEON_THINGS.dolmen(rng, 2.3), 0, 0, 2.51),
];
/** The great house of smoke: a round of staves, a tall cone of hides open at its head, ribs of a beast over it. */
function smokeHouse(rng: Rng): P {
  const n = 18, r = 1.05, out: P = [...tee(LODGE, rng), cyl("woodB", r - 0.08, 1.7, 0, 0, 0.06, n)];
  for (let i = 0; i < n; i++) { const a = i / n * 6.283; out.push(cyl(i % 2 ? "wood" : "woodB", 0.13, 1.72 + (i % 2) * 0.1, Math.cos(a) * r, Math.sin(a) * r, 0.06, 6, 0.11)); }
  out.push(cyl("ochre", r + 0.14, 0.12, 0, 0, 1.55, n), cyl("hideB", r + 0.3, 0.6, 0, 0, 1.78, n, r - 0.1), cyl("hide", r - 0.02, 0.75, 0, 0, 2.38, n, 0.6), cyl("hideB", 0.62, 0.65, 0, 0, 3.13, n, 0.28), cyl("void", 0.24, 0.04, 0, 0, 3.78, n));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.283 + 0.3, c = Math.cos(a), s = Math.sin(a), at = (d: number, z: number): Vec3 => [c * d, s * d, z];
    out.push(...tusk([at(r + 0.34, 1.6), at(r + 0.12, 2.45), at(0.7, 3.2), at(0.3, 3.85), at(0.36, 4.3)], 0.11));
  }
  out.push(box("void", 0.5, 0.2, 0.95, 0, -r - 0.02, 0.06), box("boneB", 0.68, 0.24, 0.12, 0, -r - 0.02, 1.0), ...skull(0, -r - 0.18, 1.2, 2.2, true), rock("ember", 0, 0, 3.88, 0.14, 0.14, 0.1, rng, 0.2, 0));
  return out;
}
/** The gate of the sky: two stages of trilithons astride the crossing, the horns of the eldest beast on top. */
function skyGate(rng: Rng): P {
  const out: P = [...tee(HENGE, rng), box("granite", 1.7, 2.3, 0.14, 0, 0, 0.06)];
  for (const [x, y] of [[-0.45, -0.85], [0.45, -0.85], [-0.45, 0.85], [0.45, 0.85]]) out.push(...stone(x, y, 0.2, 2.25, 0.34, rng, "lichenB"));
  out.push(box("lichen", 1.5, 0.55, 0.28, 0, -0.85, 2.38), box("lichen", 1.5, 0.55, 0.28, 0, 0.85, 2.38), box("lichenB", 0.6, 2.4, 0.3, 0, 0, 2.66));
  for (const y of [-0.5, 0.5]) out.push(...stone(0, y, 2.96, 1.05, 0.26, rng));
  out.push(box("lichenC", 0.55, 1.65, 0.28, 0, 0, 4.0), box("ochre", 0.62, 0.7, 0.09, 0, 0, 4.08), ...turned(skull(0, 0, 4.28, 3.2, true), -Q / 2), moss(0, -0.9, 2.66, 0.3, rng), ...debris(0.9, 0.3, 0.15, 0.4, rng, 4));
  return out;
}

export const BARROWS_JOINED: Readonly<Record<string, Record<string, (rng: Rng) => P>>> = {
  dbbarrow: { Head: barrowEnd }, dbcairn: { Turn: cairnTower }, dbdolmen: { Fork: dolmenMound },
  dbbonehut: { Head: boneEnd }, dbtotem: { Turn: totemStage }, dbsmoke: { Fork: smokeHouse },
  dbmenhirs: { Head: menhirEnd }, dbcharnel: { Turn: charnel }, dbskygate: { Fork: skyGate },
};
