/**
 * The buildings of the age-5 dungeon (the foundry) as cut shapes, laid as the nave is (dungeonsCut.ts): broken foundry
 * halls of rusty brick, gutted kilns of dark stone under low vaults, sheds down to their beams. Walls at x or y = ±H,
 * the same height at every edge of a tile. Each has its wing end and two tall annexes of iron and fire. Pure.
 */
import { COURSE, H, heap, move, pick, range, THICK, torn } from "./dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rock, rod, spun, turned, type Vec3 } from "./homesTools.ts";

type P = Primitive[];
type Parts = Readonly<Record<string, (rng: Rng, at: number) => P>>;

/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;
type Look = "window" | "plain" | "breach" | "door" | "stub";

/** What one of the three buildings is made of. */
interface Shell {
  /** The height of its walls, and of the iron posts over them (0: none). */
  h: number;
  posts: number;
  bricks: readonly string[];
  cap: string;
  floor: string;
  slab: readonly string[];
  /** The head of its gable. */
  gable: number;
}
const HALL: Shell = { h: 1.7, posts: 2.15, bricks: ["ox", "oxB", "oxB", "oxB", "slag"], cap: "soot", floor: "sootB", slab: ["soot", "quarry"], gable: 2.7 };
const KILN: Shell = { h: 1.15, posts: 0, bricks: ["quarryB", "quarryB", "quarry", "slagB"], cap: "cinderB", floor: "quarry", slab: ["soot", "slagB"], gable: 2.0 };
const SHED: Shell = { h: 0.55, posts: 1.8, bricks: ["slag", "slagB", "quarryB"], cap: "steelB", floor: "quarry", slab: ["quarryB", "sootB"], gable: 1.3 };

const debris = (x: number, y: number, rx: number, ry: number, rng: Rng, n = 8, roles: readonly string[] = ["oxB", "soot", "slag", "quarryB"]): P =>
  range(n).map((i) => rock(pick(rng, roles), x + (rng() - 0.5) * 2 * rx, y + (rng() - 0.5) * 2 * ry, 0.1 + (i % 3) * 0.04, 0.1 + rng() * 0.1, 0.09 + rng() * 0.08, 0.08 + rng() * 0.08, rng, 0.45, 0));

/** Courses of bricks from x0 to x1 on the line y = -H, up to `top`; sooty toward the head. */
function bricks(st: Shell, x0: number, x1: number, top: (x: number) => number, rng: Rng, holes: [number, number, number, number][] = []): P {
  const out: P = [];
  for (let j = 0; j < 12; j++) {
    const z = j * COURSE;
    for (let a = x0; a < x1 - 0.02;) {
      let w = a === x0 && j % 2 ? 0.24 + rng() * 0.1 : 0.42 + rng() * 0.22;
      if (x1 - a - w < 0.2) w = x1 - a;
      let parts: [number, number][] = [[a, a + w]];
      for (const [h0, h1, z0, z1] of holes) {
        if (z + COURSE <= z0 + 0.01 || z >= z1 - 0.01) continue;
        parts = parts.flatMap(([p, q]) => ([[p, Math.min(q, h0)], [Math.max(p, h1), q]] as [number, number][]).filter(([s, t]) => t - s > 0.05));
      }
      for (const [p, q] of parts) {
        const high = top((p + q) / 2);
        if (z + COURSE * 0.5 > high) continue;
        const role = z + COURSE * 1.5 > high && rng() < 0.4 ? "sootB" : pick(rng, st.bricks);
        out.push(box(role, q - p - 0.018, THICK - 0.02 + rng() * 0.012, COURSE - 0.018, (p + q) / 2, -H, z), box("dMortar", q - p, THICK - 0.07, COURSE - 0.004, (p + q) / 2, -H, z));
      }
      a += w;
    }
  }
  return out;
}

/** One tile of wall on side `s`, from `a` to `b` along it (seen from outside, left to right). */
function wall(st: Shell, s: number, a: number, b: number, look: Look, rng: Rng): P {
  const mid = (a + b) / 2, y = -H - THICK / 2, h = st.h, out: P = [];
  const flat = (_x: number) => h;
  if (look === "breach") {
    out.push(...bricks(st, a, b, (x) => Math.min(h, 0.3 + Math.floor(Math.abs(x - mid) / 0.17) * COURSE), rng), ...debris(mid, -1.28, 0.3, 0.12, rng, 6), ...debris(mid, -0.85, 0.3, 0.18, rng, 5),
      rod([mid - 0.4, -H, h * 0.75], [mid + 0.2, -0.75, 0.1], 0.05, 0.05, "steelB", 4));
  } else if (look === "door") {
    const tall = Math.min(h, 1.2);
    out.push(...bricks(st, a, b, flat, rng, [[mid - 0.3, mid + 0.3, 0, tall]]), ...[-1, 1].map((k) => box("steelB", 0.09, 0.38, tall, mid + k * 0.33, -H, 0)));
    if (h > 1) out.push(box("soot", 0.82, 0.4, 0.14, mid, -H, tall), box("hazard", 0.3, 0.42, 0.06, mid, -H, tall + 0.04));
  } else if (look === "window" && h > 1) {
    const z0 = h * 0.3, z1 = h - 0.3;
    out.push(...bricks(st, a, b, flat, rng, [[mid - 0.22, mid + 0.22, z0, z1]]), box("soot", 0.56, 0.36, 0.08, mid, -H, z0 - 0.06), box("steelB", 0.56, 0.36, 0.1, mid, -H, z1),
      rod([mid, y + 0.1, z0], [mid + (rng() - 0.5) * 0.12, y + 0.1, z1], 0.02, 0.02, "soot", 4), rod([mid - 0.22, y + 0.1, (z0 + z1) / 2], [mid + 0.05, y + 0.1, (z0 + z1) / 2 - 0.06], 0.02, 0.02, "soot", 4));
  } else {
    out.push(...bricks(st, a, b, flat, rng));
    // a streak of rust, a pipe
    if (look === "plain" && h > 1) out.push(rod([a, y - 0.05, h * 0.66], [b, y - 0.05, h * 0.66], 0.055, 0.055, "oxC", 6), box("soot", 0.1, 0.14, 0.14, mid, y - 0.04, h * 0.66 - 0.07));
    if (look === "plain" && h <= 1) out.push(box("oxC", b - a - 0.1, 0.05, h * 0.7, mid, y - 0.02, 0.05), box("ox", 0.16, 0.06, h * 0.75, mid + 0.2, y - 0.04, 0.03));
  }
  if (look !== "breach" && look !== "door") out.push(box(st.cap, b - a, THICK + 0.05, 0.07, mid, -H, h));
  return turned(out, s * Q);
}

/** A pier at a corner: brick buttress, and the iron post over it; torn: cut short and bent. */
function pier(st: Shell, x: number, y: number, rng: Rng, broken = false): P {
  const h = broken ? st.h * 0.55 : st.h + 0.1;
  const out: P = [box(pick(rng, st.bricks), 0.42, 0.42, h, x, y, 0), box(st.cap, 0.48, 0.48, 0.1, x, y, h)];
  if (st.posts && !broken) {
    out.push(box("soot", 0.16, 0.16, st.posts - h, x, y, h), box("steelB", 0.26, 0.26, 0.07, x, y, st.posts));
    if (st === SHED) out.push(box("hazard", 0.19, 0.19, 0.22, x, y, 1.0));
  } else if (st.posts) out.push(rod([x, y, h], [x + 0.18, y - 0.04, h + 0.55], 0.06, 0.05, "soot", 4));
  return out;
}

function floor(st: Shell, x0: number, x1: number, y0: number, y1: number, rng: Rng): P {
  return [
    box(st.floor, x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
    ...range(Math.ceil((x1 - x0) * (y1 - y0) * 1.2)).map(() => box(pick(rng, st.slab), 0.26, 0.22, 0.012 + rng() * 0.012, x0 + 0.15 + rng() * Math.max(0, x1 - x0 - 0.3), y0 + 0.15 + rng() * Math.max(0, y1 - y0 - 0.3), 0.06, rng() * 0.3)),
  ];
}
/** The floor of a whole 3x3 open to the east and south, and to the north when `north`. */
const crossing = (st: Shell, north: boolean, rng: Rng): P => [...floor(st, -H, H, -H, H, rng), ...floor(st, H, 1.5, -H, H, rng), ...floor(st, -H, H, H, 1.5, rng), ...(north ? floor(st, -H, H, -1.5, -H, rng) : [])];

/** The inner angle of the corner `c` (0 NE, 1 SE): a short return on each of the two ways that go on, and their pier. */
const angle = (st: Shell, c: number, rng: Rng): P => [
  ...wall(st, c, H + 0.12, 1.5, "stub", rng), ...wall(st, (c + 1) % 4, -1.5, -H - 0.12, "stub", rng),
  ...pier(st, c === 0 || c === 1 ? H : -H, c === 1 || c === 2 ? H : -H, rng),
];

/** A rail on its sleepers along y. */
const rails = (x: number, y0: number, y1: number): P => [
  ...range(Math.round((y1 - y0) / 0.25)).map((i) => box("sootB", 0.52, 0.1, 0.025, x, y0 + 0.12 + i * 0.25, 0.07)),
  ...[-1, 1].map((s) => box("steel", 0.05, y1 - y0, 0.05, x + s * 0.17, (y0 + y1) / 2, 0.09)),
];
/** The ends of an iron truss of the roof at `y`, its middle gone; `z` its springing. */
const truss = (y: number, z: number, long = 0.7, role = "soot"): P => [-1, 1].flatMap((s) => {
  const x = s * H, tip = x - s * long, rise = z + long * 0.42;
  return [rod([x, y, z], [tip, y, rise], 0.055, 0.055, role, 4), rod([x, y, z], [tip + s * 0.12, y, z], 0.04, 0.04, role, 4), rod([tip + s * 0.12, y, z], [tip + s * 0.12, y, rise - 0.05], 0.028, 0.028, "steelB", 4)];
});
/** What is left of a sheet roof on one side (`side` -1 west, 1 east), from y = a to b. */
const sheets = (side: number, z: number, a: number, b: number, rng: Rng, roles = ["steelB", "oxB", "ox"]): P => {
  const n = 4, w = (b - a) / n;
  return range(n).filter(() => rng() < 0.82).map((i) => {
    const y = a + i * w + w / 2, x = side * (H - 0.22 - rng() * 0.08);
    return box(pick(rng, roles), 0.52 + rng() * 0.14, w - 0.025, 0.035, x, y, z + 0.14, 0, 0, side * 0.36);
  });
};
/** A ladle hung or set down, full of metal or cold. */
const ladle = (x: number, y: number, z: number, k: number, hot = true): P => [
  { shape: "frustum", r0: 0.2 * k, r1: 0.3 * k, h: 0.36 * k, sides: 10, role: "soot", pos: [x, y, z] },
  cyl("steelB", 0.31 * k, 0.05 * k, x, y, z + 0.33 * k, 10), cyl(hot ? "molten" : "slagB", 0.24 * k, 0.02 * k, x, y, z + 0.385 * k, 10),
];
const cog = (x: number, y: number, z: number, r: number, role: string): P => [cyl(role, r, 0.09, x, y, z, 14), cyl("soot", r * 0.3, 0.12, x, y, z, 8), ...range(8).map((i) => box(role, r * 0.34, r * 0.28, 0.09, x + Math.cos(i * 0.785) * r, y + Math.sin(i * 0.785) * r, z, i * 0.785))];
/** A chimney shaft, banded, its mouth alight. */
const shaft = (x: number, y: number, z: number, r: number, h: number, role = "oxB"): P => [
  { shape: "frustum", r0: r, r1: r * 0.68, h, sides: 10, role, pos: [x, y, z] },
  ...[0.35, 0.7].map((t) => cyl("soot", r * (1 - t * 0.32) + 0.03, 0.09, x, y, z + h * t, 10)),
  cyl("hazard", r * 0.74, 0.16, x, y, z + h - 0.3, 10), cyl("soot", r * 0.8, 0.14, x, y, z + h, 10), cyl("molten", r * 0.48, 0.03, x, y, z + h + 0.14, 10),
];
/** A mouth of fire on the face -y at (x, y). */
const mouth = (x: number, y: number, z: number, w: number): P => [
  box("soot", w + 0.18, 0.1, w * 0.95, x, y, z), box("molten", w, 0.12, w * 0.7, x, y - 0.01, z + 0.04), box("moltenB", w * 0.55, 0.14, w * 0.3, x, y - 0.015, z + 0.05), box("steelB", w + 0.26, 0.16, 0.08, x, y - 0.02, z + w * 0.95),
];
/** A low dome of firebrick; `open`: gutted, its crown gone. */
const dome = (x: number, y: number, r: number, open: boolean, rng: Rng): P => [
  cyl("soot", r * 0.82, 0.05, x, y, 0.06, 10),
  ...(open
    ? [...range(10).filter((i) => i !== 6 && i !== 7).map((i) => { const a = i * 0.628; return box(i % 2 ? "ox" : "oxB", r * 0.62, 0.14, 0.2 + rng() * 0.3, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, 0.06, a + Q); }), cyl("molten", r * 0.35, 0.04, x, y, 0.1, 8), ...debris(x, y, r * 0.5, r * 0.5, rng, 5, ["oxB", "cinderB", "soot"])]
    : [...spun([[r, 0.06], [r * 0.93, 0.36], [r * 0.68, 0.62], [r * 0.3, 0.76]], 10, (i) => i % 2 ? "ox" : "oxB", x, y), cyl("soot", r * 0.32, 0.12, x, y, 0.76, 8), ...mouth(x, y - r + 0.02, 0.1, r * 0.55)]),
];

// ---------- the straight rows, one tile long about y = 0 ----------

/** The hall: 0 under its truss, 1 burst, 2 the way of the ladle cart. */
function hallRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(HALL, -H, H, -0.5, 0.5, rng),
    ...wall(HALL, W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "breach" : "door", rng),
    ...wall(HALL, E, -0.5, 0.5, look === 2 ? "door" : "plain", rng),
    // the buttresses that bear the crane way, and its beam
    ...[-1, 1].flatMap((s) => (look === 1 && s < 0 ? [] : [box("soot", 0.14, 0.14, HALL.posts, s * (H - 0.22), 0.42, 0), box("steelB", 0.1, 1, 0.12, s * (H - 0.22), 0, 1.8)])),
  ];
  if (look === 0) out.push(...truss(0, 1.92, 0.75), ...sheets(1, 1.98, -0.5, 0.5, rng), ...range(3).map((i) => box(i === 1 ? "molten" : "slagC", 0.24, 0.42, 0.14, -0.4 + i * 0.34, -0.02, 0.07)), ...debris(0.1, 0.35, 0.4, 0.1, rng, 3));
  if (look === 1) out.push(...truss(0.1, 1.92, 0.4), rod([-0.9, -0.3, 0.2], [0.75, 0.25, 1.15], 0.07, 0.07, "soot", 4), rod([-0.5, 0.35, 0.12], [0.5, -0.3, 0.2], 0.06, 0.06, "steelB", 4), ...heap(-0.2, 0, 0.4, 0.28, 0.25, rng, 4, false), ...debris(0, 0, 0.6, 0.35, rng, 9), box("oxB", 0.6, 0.55, 0.035, 0.5, -0.1, 0.25, 0.3, 0.35));
  if (look === 2) out.push(...rails(0, -0.5, 0.5), box("steelB", 0.6, 0.6, 0.1, 0, 0, 0.2), ...[-1, 1].flatMap((s) => [-0.2, 0.2].map((y) => rod([s * 0.2, y, 0.17], [s * 0.3, y, 0.17], 0.09, 0.09, "soot", 8))), ...ladle(0, 0, 0.3, 1.1), ...truss(0.3, 1.92, 0.55), ...sheets(-1, 1.98, -0.5, 0.5, rng));
  return out;
}

/** The kilns: 0 a dome kiln whole, 1 gutted, 2 the wagon of the kiln on its rail. */
function kilnRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(KILN, -H, H, -0.5, 0.5, rng),
    ...wall(KILN, W, -0.5, 0.5, look === 1 ? "breach" : "plain", rng),
    ...wall(KILN, E, -0.5, 0.5, look === 2 ? "door" : "stub", rng),
  ];
  if (look === 0) out.push(...dome(-0.35, 0, 0.48, false, rng), rod([-0.35, 0, 0.8], [-0.35, 0, 1.55], 0.1, 0.09, "soot", 8), ...range(6).map((i) => box(i % 2 ? "ox" : "cinder", 0.22, 0.13, 0.1, 0.55 + (i % 2) * 0.05, -0.3 + Math.floor(i / 2) * 0.28, 0.07 + (i > 3 ? 0.1 : 0))));
  if (look === 1) out.push(...dome(0.28, 0, 0.48, true, rng), ...debris(-0.55, 0, 0.3, 0.35, rng, 8), rod([-0.9, 0.3, 0.15], [-0.3, -0.25, 0.1], 0.08, 0.08, "soot", 8));
  if (look === 2) out.push(...rails(0.15, -0.5, 0.5), box("soot", 0.56, 0.7, 0.14, 0.15, 0, 0.14), ...range(6).map((i) => box(i === 2 || i === 3 ? "molten" : "oxB", 0.24, 0.2, 0.16, 0.02 + (i % 2) * 0.27, -0.23 + Math.floor(i / 2) * 0.23, 0.28)), ...debris(-0.65, 0.1, 0.2, 0.3, rng, 4));
  return out;
}

/** The shed: 0 half its sheets left, 1 a beam come down, 2 the scrap it stored. */
function shedRow(look: number, rng: Rng): P {
  const out: P = [
    ...floor(SHED, -H, H, -0.5, 0.5, rng),
    ...wall(SHED, W, -0.5, 0.5, look === 1 ? "breach" : look === 0 ? "plain" : "stub", rng),
    ...wall(SHED, E, -0.5, 0.5, look === 2 ? "door" : "stub", rng),
    // the posts and the two runs of the eaves
    ...[-1, 1].flatMap((s) => [box("soot", 0.14, 0.14, SHED.posts, s * H, 0, 0), rod([s * H, -0.5, SHED.posts], [s * H, 0.5, SHED.posts], 0.055, 0.055, "steelB", 4)]),
  ];
  if (look === 0) out.push(rod([-H, 0, 1.8], [0, 0, 2.3], 0.055, 0.055, "soot", 4), rod([0, 0, 2.3], [H, 0, 1.8], 0.055, 0.055, "soot", 4), rod([0, -0.5, 2.3], [0, 0.5, 2.3], 0.045, 0.045, "ox", 4), ...sheets(-1, 1.86, -0.5, 0.5, rng, ["oxC", "ox", "steelB"]), ...debris(0.3, 0, 0.35, 0.35, rng, 3));
  if (look === 1) out.push(rod([H, -0.05, 1.8], [-0.55, 0.15, 0.14], 0.07, 0.07, "soot", 4), rod([-H, 0, 1.8], [-0.55, 0, 2.05], 0.055, 0.055, "soot", 4), box("oxC", 0.55, 0.6, 0.035, 0.15, -0.12, 0.14, 0.4, 0.14), box("steelB", 0.4, 0.5, 0.035, -0.4, 0.2, 0.09, -0.5), ...debris(0.2, 0.1, 0.55, 0.3, rng, 5, ["oxC", "steelB", "hazard", "quarry"]));
  if (look === 2) out.push(...cog(-0.45, -0.05, 0.07, 0.3, "oxB"), ...range(3).map((i) => rod([0.2 + i * 0.16, -0.38, 0.14], [0.2 + i * 0.16, 0.38, 0.14], 0.07, 0.07, i === 1 ? "steel" : "oxC", 8)), rod([0.28, -0.38, 0.27], [0.28, 0.38, 0.27], 0.07, 0.07, "steelB", 8), rod([-H, 0, 1.8], [H, 0, 1.8], 0.05, 0.05, "soot", 4), rod([0, 0, 1.8], [0, 0, 1.15], 0.015, 0.015, "steel", 4), box("hazard", 0.12, 0.12, 0.14, 0, 0, 1.02));
  return out;
}

// ---------- the frames of the other parts ----------

/** The gable row that closes a wing: a great door, the wall stepped up over it. */
function end(st: Shell, rng: Rng): P {
  const high = (x: number) => st.gable - Math.floor(Math.abs(x) / 0.2) * COURSE * (st === SHED ? 0.25 : 1);
  const tall = st === SHED ? 0.9 : Math.min(st.h - 0.2, 1.2), y = -H - THICK / 2;
  return [
    ...floor(st, -H, H, -H, -0.5, rng),
    ...bricks(st, -0.5, 0.5, high, rng, [[-0.34, 0.34, 0, tall]]),
    ...bricks(st, -H + 0.1, -0.5, torn(-H, -0.5, st.h, 0.3, rng), rng), ...bricks(st, 0.5, H - 0.1, torn(0.5, H, st.h, 0.5, rng), rng),
    ...[-1, 1].map((s) => box("steelB", 0.1, 0.4, tall, s * 0.37, -H, 0)), box("soot", 0.95, 0.42, 0.13, 0, -H, tall),
    // one leaf of the door left, hanging
    box("oxB", 0.34, 0.06, tall - 0.1, -0.17, -H - 0.06, 0.04, 0, 0, -0.06), box("hazard", 0.34, 0.07, 0.08, -0.17, -H - 0.065, tall * 0.55, 0, 0, -0.06),
    ...(st === HALL ? range(10).map((i) => { const a = i * 0.628, b = a + 0.628; return rod([Math.cos(a) * 0.26, y, 1.95 + Math.sin(a) * 0.26], [Math.cos(b) * 0.26, y, 1.95 + Math.sin(b) * 0.26], 0.05, 0.05, i === 7 ? "soot" : "oxC", 4); }) : []),
    ...(st === KILN ? mouth(0.75, y - 0.01, 0.12, 0.28) : []),
    ...(st === SHED ? [rod([-H, -H, 1.8], [0, -H, 2.25], 0.05, 0.05, "soot", 4), rod([0, -H, 2.25], [H, -H, 1.8], 0.05, 0.05, "soot", 4), rod([0, -H, 1.3], [0, -H, 2.25], 0.035, 0.035, "steelB", 4)] : []),
    ...debris(-0.8, -1.32, 0.2, 0.1, rng, 4),
    ...wall(st, W, 0.5, H - 0.1, "stub", rng), ...wall(st, E, 0.1 - H, -0.5, "stub", rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng),
  ];
}

/** A bend (open east and south): the outer walls on the north and west, their corner, the inner angle. */
const bend = (st: Shell, rng: Rng, corner = true): P => [
  ...crossing(st, false, rng),
  ...wall(st, N, -H + 0.1, -0.5, "stub", rng), ...wall(st, N, -0.5, 0.5, "window", rng), ...wall(st, N, 0.5, 1.5, st === SHED ? "breach" : "plain", rng),
  ...wall(st, W, -1.5, -0.5, "plain", rng), ...wall(st, W, -0.5, 0.5, "window", rng), ...wall(st, W, 0.5, H - 0.1, "stub", rng),
  ...(corner ? pier(st, -H, -H, rng) : []), ...angle(st, 1, rng),
];
/** A T (open north, east and south): the west wall runs through, the two inner angles. */
const tee = (st: Shell, rng: Rng): P => [
  ...crossing(st, true, rng),
  ...wall(st, W, -1.5, -0.5, "window", rng), ...wall(st, W, -0.5, 0.5, "plain", rng), ...wall(st, W, 0.5, 1.5, "window", rng),
  ...angle(st, 0, rng), ...angle(st, 1, rng),
];
/** The back and the sides of the end of a wing (front to -y), its front left to what stands there. */
const bay = (st: Shell, rng: Rng): P => {
  const out: P = [...floor(st, -H, H, -H, 1.5, rng), ...pier(st, -H, -H, rng), ...pier(st, H, -H, rng),
    ...bricks(st, -H + 0.1, -0.45, torn(-H, -0.45, st.h, 0.4, rng), rng), ...bricks(st, 0.45, H - 0.1, torn(0.45, H, st.h, 0.5, rng), rng)];
  // (west is seen from south to north, east from north to south)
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

export const FOUNDRY_PARTS = partsOf(HALL, hallRow,
  (rng) => [...truss(0.45, 1.92, 0.5), ...ladle(-0.35, -0.3, 0.06, 1.3, false), box("slagC", 0.4, 0.24, 0.14, 0.45, -0.6, 0.07, 0.4), ...debris(0.1, 0.3, 0.4, 0.4, rng, 6)],
  // the casting floor where the ways meet: its channels and pig moulds
  (rng) => [box("soot", 0.9, 0.9, 0.05, 0, 0, 0.06), box("molten", 0.1, 0.8, 0.012, 0, 0, 0.11), ...[-0.25, 0.05, 0.3].map((y) => box("moltenB", 0.56, 0.08, 0.012, 0, y, 0.112)), ...debris(-0.6, 0.5, 0.25, 0.3, rng, 5)]);
export const KILN_PARTS = partsOf(KILN, kilnRow,
  (rng) => [...dome(-0.3, -0.3, 0.6, false, rng), ...debris(0.6, -0.6, 0.25, 0.25, rng, 5)],
  (rng) => [...dome(0, 0, 0.62, true, rng), ...shaft(-0.65, -0.65, 0.06, 0.2, 1.4, "quarryB")]);
export const SHED_PARTS = partsOf(SHED, shedRow,
  (rng) => [rod([-H, -H, 1.8], [H, H, 1.8], 0.055, 0.055, "soot", 4), rod([0, 0, 1.8], [-H, H, 1.8], 0.045, 0.045, "steelB", 4), ...cog(-0.35, -0.35, 0.07, 0.34, "ox"), ...debris(0.2, 0.1, 0.5, 0.5, rng, 7, ["oxC", "steel", "hazard", "quarry"])],
  (rng) => [rod([-H, -H, 1.8], [H, H, 1.8], 0.055, 0.055, "soot", 4), rod([-H, H, 1.8], [0.3, -0.3, 1.8], 0.055, 0.055, "soot", 4), ...range(3).map((i) => box(i === 1 ? "steel" : "oxC", 0.8, 0.22, 0.14, -0.35, -0.3 + i * 0.3, 0.07, 0.1)), ...debris(0.4, 0.3, 0.3, 0.4, rng, 6, ["oxC", "steelB", "hazard"])]);

// ---------- the ends of a wing (front to -y) ----------

/** The blast furnace: its belly of rusty plate, its mouth to the front, the pipes over it. */
function furnace(rng: Rng): P {
  return [
    ...bay(HALL, rng),
    cyl("soot", 0.92, 0.2, 0, 0.1, 0.06, 8),
    { shape: "frustum", r0: 0.9, r1: 0.62, h: 1.9, sides: 8, role: "oxB", pos: [0, 0.1, 0.26], phase: 0.39 },
    ...[[0.55, 0.86], [1.2, 0.77], [1.85, 0.68]].map(([z, r]) => cyl("soot", r, 0.11, 0, 0.1, z, 8, r - 0.03)),
    { shape: "frustum", r0: 0.62, r1: 0.4, h: 0.7, sides: 8, role: "ox", pos: [0, 0.1, 2.16], phase: 0.39 },
    ...shaft(0, 0.1, 2.86, 0.36, 1.1, "steelB"),
    box("soot", 0.62, 0.5, 0.7, 0, -0.72, 0.06), ...mouth(0, -0.98, 0.12, 0.42),
    // the runner to the front
    box("soot", 0.3, 0.42, 0.08, 0, -1.18, 0.06), box("molten", 0.13, 0.42, 0.012, 0, -1.19, 0.14),
    ...[-1, 1].flatMap((s) => [rod([s * 0.95, 0.75, 0.06], [s * 0.95, 0.75, 2.4], 0.11, 0.11, "steelB", 8), rod([s * 0.95, 0.75, 2.4], [s * 0.4, 0.25, 2.75], 0.11, 0.1, "steelB", 8)]),
    ...ladle(0.78, -0.75, 0.06, 1, false), ...debris(-0.75, -0.75, 0.25, 0.25, rng, 6),
  ];
}

/** The boiler house: two drums on their cradles, their faces to the front, a stack behind. */
function boiler(rng: Rng): P {
  const drum = (x: number, z: number, r: number, role: string): P => [
    rod([x, -0.85, z], [x, 0.75, z], r, r, role, 12), ...[-0.55, 0, 0.5].map((y) => rod([x, y - 0.05, z], [x, y + 0.05, z], r * 1.08, r * 1.08, "soot", 12)),
    rod([x, -0.92, z], [x, -0.85, z], r * 0.82, r * 0.82, "steelB", 12), rod([x, -0.94, z], [x, -0.91, z], r * 0.22, r * 0.22, "hazard", 8),
  ];
  return [
    ...bay(KILN, rng),
    ...[-0.5, 0.45].flatMap((y) => [-0.5, 0.5].map((x) => box("quarry", 0.7, 0.3, 0.42, x, y, 0.06))),
    ...drum(-0.5, 0.86, 0.43, "ox"), ...drum(0.5, 0.82, 0.39, "steelB"),
    rod([-0.5, -0.1, 1.25], [-0.5, -0.1, 1.85], 0.09, 0.09, "steel", 8), rod([-0.5, -0.1, 1.85], [0.5, -0.1, 1.85], 0.09, 0.09, "steel", 8), rod([0.5, -0.1, 1.85], [0.5, -0.1, 1.2], 0.09, 0.09, "steel", 8),
    cyl("hazard", 0.14, 0.04, 0, -0.1, 1.92, 10),
    ...shaft(0, 0.95, 0.06, 0.3, 2.5), ...mouth(0, -0.72, 0.1, 0.24),
    ...debris(0.1, -1.2, 0.6, 0.12, rng, 6),
  ];
}

/** The great hammer: its two legs of iron, the ram over the hot billet. */
function hammer(rng: Rng): P {
  return [
    ...bay(SHED, rng),
    box("soot", 1.5, 0.9, 0.16, 0, -0.1, 0.06), box("steelB", 0.6, 0.55, 0.42, 0, -0.15, 0.22), box("soot", 0.7, 0.62, 0.1, 0, -0.15, 0.64),
    box("molten", 0.5, 0.18, 0.13, 0.08, -0.17, 0.74), box("moltenB", 0.24, 0.2, 0.14, 0.02, -0.17, 0.745),
    ...[-1, 1].flatMap((s) => [rod([s * 0.75, -0.1, 0.2], [s * 0.34, -0.1, 2.35], 0.17, 0.13, "oxB", 6), box("soot", 0.42, 0.52, 0.2, s * 0.75, -0.1, 0.16)]),
    box("soot", 1.05, 0.5, 0.42, 0, -0.1, 2.3), box("hazard", 1.08, 0.53, 0.1, 0, -0.1, 2.46),
    cyl("steelB", 0.24, 0.55, 0, -0.1, 2.72, 10), cyl("soot", 0.28, 0.09, 0, -0.1, 3.27, 10),
    rod([0, -0.1, 2.3], [0, -0.1, 1.55], 0.08, 0.08, "steel", 8), box("steelB", 0.44, 0.4, 0.5, 0, -0.15, 1.1), box("soot", 0.5, 0.46, 0.09, 0, -0.15, 1.1),
    ...cog(-0.7, 0.75, 0.07, 0.36, "oxB"), ...range(3).map((i) => box("slagC", 0.5, 0.14, 0.13, 0.62, 0.45 + i * 0.22, 0.06)),
    ...debris(0, -1.15, 0.7, 0.15, rng, 6),
  ];
}

// ---------- the annexes of the bends: where the two outer walls would meet ----------

/** The great chimney of the hall, on its square foot. */
function chimney(rng: Rng): P {
  const c = -0.55;
  return [
    ...bend(HALL, rng, false),
    ...move(range(5).flatMap((j) => [box(j % 2 ? "oxB" : "ox", 1.3 - (j % 2) * 0.03, 1.3 - (j % 2) * 0.03, COURSE - 0.02, 0, 0, j * COURSE), box("dMortar", 1.23, 1.23, COURSE, 0, 0, j * COURSE)]), c, c),
    box("soot", 1.44, 1.44, 0.14, c, c, 1.5), ...mouth(c, c + 0.68, 0.1, 0.34),
    ...shaft(c, c, 1.64, 0.58, 3.1), ...shaft(0.35, -0.75, 0.06, 0.19, 1.9, "steelB"),
    rod([c + 0.3, c, 2.6], [0.35, -0.75, 1.7], 0.1, 0.1, "steelB", 8),
    ...ladle(0.2, 0.35, 0.06, 0.9), ...debris(-0.4, 0.6, 0.4, 0.3, rng, 6),
  ];
}

/** The bottle kiln: a great neck of firebrick, split, the fire still in it. */
function bottle(rng: Rng): P {
  const c = -0.45;
  return [
    ...bend(KILN, rng, false),
    cyl("soot", 0.98, 0.16, c, c, 0.06, 10),
    ...spun([[0.9, 0.2], [0.94, 0.9], [0.78, 1.55], [0.42, 2.15], [0.3, 2.95]], 10, (i) => i === 2 ? "oxB" : i % 2 ? "ox" : "oxC", c, c),
    ...[[0.55, 0.95], [1.3, 0.87], [2.2, 0.43]].map(([z, r]) => cyl("soot", r, 0.08, c, c, z, 10)),
    cyl("soot", 0.36, 0.14, c, c, 2.95, 10), cyl("molten", 0.22, 0.03, c, c, 3.09, 10),
    ...mouth(c, c + 0.93, 0.12, 0.44), ...move(turned(mouth(0, 0, 0.12, 0.36), Q), c + 0.93, c),
    ...range(8).map((i) => box(i % 2 ? "cinder" : "oxB", 0.24, 0.14, 0.1, 0.35 + (i % 3) * 0.2, 0.3 + Math.floor(i / 3) * 0.22, 0.06 + (i % 2) * 0.05, rng() * 0.6)),
    ...debris(0.6, -0.65, 0.3, 0.25, rng, 6),
  ];
}

/** The crane at the corner: a leg of girders, its jib over the bend, a hook and its load. */
function derrick(rng: Rng): P {
  const c = -0.6, at = (s: number, t: number, z: number): Vec3 => { const r = 0.52 - z * 0.07; return [c + s * r, c + t * r, z]; };
  const out: P = [...bend(SHED, rng, false), box("soot", 1.2, 1.2, 0.14, c, c, 0.06)];
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod(at(s, t, 0.2), at(s, t, 3.6), 0.085, 0.07, "hazard", 4));
  for (let z = 0.3; z < 3.4; z += 0.8) for (const s of [-1, 1]) out.push(rod(at(-1, s, z), at(1, s, z + 0.8), 0.035, 0.035, "soot", 4), rod(at(s, -1, z), at(s, 1, z + 0.8), 0.035, 0.035, "soot", 4), rod(at(-1, s, z), at(1, s, z), 0.035, 0.035, "hazard", 4), rod(at(s, -1, z), at(s, 1, z), 0.035, 0.035, "hazard", 4));
  out.push(box("oxB", 0.75, 0.75, 0.55, c, c, 3.6), box("amber", 0.34, 0.05, 0.22, c, c + 0.39, 3.8), box("soot", 0.9, 0.9, 0.1, c, c, 4.15),
    rod([c, c, 4.2], [0.65, 0.65, 4.45], 0.1, 0.07, "hazard", 4), rod([c, c, 4.25], [c, c, 5.0], 0.06, 0.04, "soot", 4), rod([c, c, 5.0], [0.65, 0.65, 4.45], 0.018, 0.018, "steel", 4),
    box("soot", 0.4, 0.4, 0.35, c - 0.25, c - 0.25, 4.25), rod([0.62, 0.62, 4.42], [0.62, 0.62, 1.55], 0.018, 0.018, "steel", 4), ...ladle(0.62, 0.62, 1.1, 1),
    ...cog(0.35, -0.6, 0.07, 0.3, "oxB"), ...debris(-0.3, 0.65, 0.35, 0.25, rng, 5, ["oxC", "steel", "quarry"]));
  return out;
}

// ---------- the annexes of the Ts ----------

/** The crucible: a great tank of molten metal on four legs, over the meeting of the ways. */
function crucible(rng: Rng): P {
  return [
    ...tee(HALL, rng),
    box("soot", 1.5, 1.5, 0.08, 0, 0, 0.06), box("molten", 0.55, 0.55, 0.012, 0, 0, 0.14),
    ...[-1, 1].flatMap((s) => [-1, 1].flatMap((t) => [box("steelB", 0.18, 0.18, 1.7, s * 0.68, t * 0.68, 0.06), box("soot", 0.3, 0.3, 0.12, s * 0.68, t * 0.68, 0.06)])),
    { shape: "frustum", r0: 0.45, r1: 0.95, h: 0.55, sides: 12, role: "oxB", pos: [0, 0, 1.35] },
    cyl("ox", 0.95, 1.35, 0, 0, 1.9, 12), ...[2.05, 2.55, 3.1].map((z) => cyl("soot", 1.0, 0.11, 0, 0, z, 12)),
    cyl("steelB", 1.04, 0.14, 0, 0, 3.25, 12), cyl("molten", 0.84, 0.03, 0, 0, 3.39, 12), cyl("moltenB", 0.45, 0.035, 0.1, -0.1, 3.395, 10),
    // the spout and what runs from it
    box("steelB", 0.3, 0.3, 0.12, 0, -1.05, 3.2), box("molten", 0.1, 0.08, 1.9, 0, -1.18, 1.35),
    ...ladle(0, -1.15, 0.9, 0.85), rod([0.95, 0.2, 2.6], [1.2, 0.3, 0.1], 0.1, 0.1, "steel", 8),
    ...debris(-0.8, 0.9, 0.2, 0.25, rng, 4),
  ];
}

/** The hoist that fed the kilns: a square tower of brick and iron, its bucket, its wheel on the head. */
function hoist(rng: Rng): P {
  const out: P = [...tee(KILN, rng), ...rails(0, -1.5, 1.5)];
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("quarryB", 0.32, 0.32, 1.3, s * 0.62, t * 0.62, 0), box("soot", 0.15, 0.15, 2.5, s * 0.62, t * 0.62, 1.3));
  for (const z of [1.9, 3.0]) for (const s of [-1, 1]) out.push(rod([-0.62, s * 0.62, z], [0.62, s * 0.62, z], 0.045, 0.045, "steelB", 4), rod([s * 0.62, -0.62, z], [s * 0.62, 0.62, z], 0.045, 0.045, "steelB", 4));
  for (const s of [-1, 1]) out.push(rod([-0.62, s * 0.62, 1.9], [0.62, s * 0.62, 3.0], 0.03, 0.03, "soot", 4), rod([s * 0.62, -0.62, 3.0], [s * 0.62, 0.62, 1.9], 0.03, 0.03, "soot", 4));
  out.push(box("oxB", 1.55, 1.55, 0.14, 0, 0, 3.8), ...sheets(-1, 3.95, -0.75, 0.75, rng), ...cog(0, 0, 3.95, 0.42, "ox"),
    rod([0, 0, 3.8], [0, 0, 1.75], 0.02, 0.02, "steel", 4),
    { shape: "frustum", r0: 0.28, r1: 0.46, h: 0.55, sides: 4, role: "oxC", pos: [0, 0, 1.2], phase: 0.785 }, cyl("molten", 0.3, 0.04, 0, 0, 1.75, 8),
    ...debris(-0.7, 0, 0.2, 0.8, rng, 6));
  return out;
}

/** The great wheel of the works, half sunk in its pit, its shaft broken. */
function greatWheel(rng: Rng): P {
  const R = 1.0, z = 1.25, at = (a: number, r: number, y: number): Vec3 => [Math.cos(a) * r, y, z + Math.sin(a) * r];
  const out: P = [...tee(SHED, rng), box("soot", 2.0, 0.7, 0.06, 0, 0, 0.06), box("dMortar", 1.8, 0.45, 0.012, 0, 0, 0.12)];
  for (let i = 0; i < 16; i++) {
    const a = i * 0.393, b = a + 0.393;
    if (i !== 2) out.push(rod(at(a, R, 0), at(b, R, 0), 0.11, 0.11, i % 5 ? "oxB" : "ox", 6), rod(at(a + 0.19, R, 0), at(a + 0.19, R + 0.24, 0), 0.085, 0.06, "oxB", 4));
    if (i % 3 === 0) out.push(rod(at(0, 0, 0), at(a, R, 0), 0.055, 0.055, "oxC", 6));
  }
  out.push(rod([0, -0.45, z], [0, 0.45, z], 0.17, 0.17, "steelB", 10), rod([0, -0.48, z], [0, -0.45, z], 0.1, 0.1, "hazard", 8),
    ...[-0.34, 0.34].flatMap((y) => [-1, 1].map((s) => rod([s * 0.55, y, 0.1], [0, y, z], 0.09, 0.07, "soot", 4))),
    ...cog(-0.55, 0.8, 0.07, 0.34, "oxC"), rod([0.4, -0.75, 0.16], [1.1, -0.35, 0.14], 0.11, 0.11, "steel", 8), ...debris(0.3, 0.8, 0.45, 0.25, rng, 6, ["oxC", "steel", "quarry", "soot"]));
  return out;
}

export const FOUNDRY_JOINED: Readonly<Record<string, Record<string, (rng: Rng) => P>>> = {
  dfurnace: { Head: furnace }, dstack: { Turn: chimney }, dcrucible: { Fork: crucible },
  dboiler: { Head: boiler }, dbottle: { Turn: bottle }, dhoist: { Fork: hoist },
  dhammer: { Head: hammer }, dderrick: { Turn: derrick }, dwheel: { Fork: greatWheel },
};
