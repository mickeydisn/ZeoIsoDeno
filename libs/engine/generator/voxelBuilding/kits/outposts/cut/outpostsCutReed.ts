/**
 * The reed fishers (age 2) as cut shapes: three buildings of reed, grey wood and red clay, raised on a deck on stilts. The
 * reed hall (an arched mudhif, thick bundled ribs), the potters' house (clay walls, steep thatch) and the drying house
 * (grey planks, sagging thatch). Each has a house alone, ends, rows, bends and Ts, a wing end and two different annexes
 * (cutKit.ts, the shell in outpostsCutShell.ts). Fronts to -y. Pure.
 */
import { box, cyl, rock, rod, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dome, dot, F, face, H, type P, pennant, pyramid, range, shellOf, type Style } from "./outpostsCutShell.ts";
import { moved } from "../../drawing/hameauOutils.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";

const rng = () => 0.5;
/** The height of the deck every house stands on. */
const FL = 0.24;

const jar = (x: number, y: number, z: number, k = 1, role = "clay"): P => [
  { shape: "lathe", sides: 10, role, pos: [x, y, z], profile: [[0.09 * k, 0], [0.16 * k, 0.12 * k], [0.15 * k, 0.24 * k], [0.08 * k, 0.31 * k], [0.1 * k, 0.36 * k], [0, 0.34 * k]] }, cyl("clayB", 0.166 * k, 0.04 * k, x, y, z + 0.13 * k, 10),
];
const basket = (x: number, y: number, z: number, full = "fish"): P => [cyl("reedB", 0.1, 0.18, x, y, z, 10, 0.14), cyl("reedD", 0.146, 0.028, x, y, z + 0.17, 10), cyl(full, 0.11, 0.035, x, y, z + 0.18, 9, 0.05)];
const fish = (x: number, y: number, z: number): P => [rock("fish", x, y, z, 0.032, 0.025, 0.09, rng, 0.05, 1), rod([x, y, z + 0.08], [x, y, z + 0.15], 0.006, 0.006, "rope", 4)];
/** A sheaf of reeds standing, tied at its waist. */
const sheaf = (x: number, y: number, z: number, h: number, role = "reedB"): P => [rod([x, y, z], [x, y, z + h * 0.55], 0.1, 0.055, role, 7), rod([x, y, z + h * 0.55], [x, y, z + h], 0.055, 0.11, role, 7), cyl("reedD", 0.07, 0.05, x, y, z + h * 0.52, 7), dot("reedC", x, y, z + h, 0.095, 0.05)];
/** A great column of bound reeds and its tuft. */
const column = (x: number, y: number, h: number, r = 0.1): P => [
  rod([x, y, 0], [x, y, h], r, r * 0.7, "reed", 8), ...[0.14, 0.34, 0.56, 0.78, 0.96].map((k) => cyl("reedD", r * (1.06 - k * 0.3), 0.04, x, y, h * k, 8)), dot("reedC", x, y, h + 0.09, r * 0.8, 0.15),
];
/** A hanging of teal cloth, its cream stripe. */
const banner = (x: number, y: number, z: number, w = 0.2, h = 0.46): P => [rod([x - w / 2 - 0.04, y, z + h], [x + w / 2 + 0.04, y, z + h], 0.016, 0.016, "greyD", 5), box("teal", w, 0.025, h, x, y - 0.015, z), box("tealB", w, 0.012, 0.055, x, y - 0.031, z + h * 0.62), box("tealB", w * 0.4, 0.012, 0.055, x, y - 0.031, z + h * 0.34)];
/** A doorway: grey posts, a teal hanging, a lintel of bound reed, a lantern. */
function door(x: number, wide: number, tall: number): P {
  return [box("dark", wide, 0.04, tall, x, F - 0.005, 0), ...[-1, 1].map((k) => rod([x + k * (wide / 2 + 0.04), F - 0.04, 0], [x + k * (wide / 2 + 0.04), F - 0.04, tall + 0.04], 0.045, 0.04, "grey", 7)),
    ...[-1, 0, 1].map((i) => box("teal", wide / 3 - 0.014, 0.02, tall - 0.1 - Math.abs(i) * 0.05, x + i * wide / 3, F - 0.04, 0.08 + Math.abs(i) * 0.05)), box("tealB", wide - 0.02, 0.012, 0.045, x, F - 0.056, tall * 0.6),
    rod([x - wide / 2 - 0.13, F - 0.05, tall + 0.08], [x + wide / 2 + 0.13, F - 0.05, tall + 0.08], 0.06, 0.06, "reed", 8), ...[-0.5, 0, 0.5].map((k) => rod([x + k * wide - 0.025, F - 0.05, tall + 0.08], [x + k * wide + 0.025, F - 0.05, tall + 0.08], 0.067, 0.067, "reedD", 8)),
    box("greyB", wide + 0.12, 0.2, 0.035, x, F - 0.1, 0), box("flameB", 0.075, 0.075, 0.095, x + wide / 2 + 0.14, F - 0.07, tall - 0.22), box("greyD", 0.12, 0.12, 0.028, x + wide / 2 + 0.14, F - 0.07, tall - 0.125)];
}
/** A window with its blind of reeds half rolled. */
function window(x: number, z: number, w: number, h: number, frame = "grey"): P {
  return [box(frame, w + 0.09, 0.045, h + 0.09, x, F - 0.01, z - 0.045), box("flameB", w, 0.03, h, x, F - 0.028, z), ...[-0.25, 0, 0.25].map((k) => box("greyD", 0.018, 0.018, h, x + k * w, F - 0.048, z)),
    rod([x - w / 2 - 0.05, F - 0.075, z + h + 0.02], [x + w / 2 + 0.05, F - 0.075, z + h + 0.02], 0.045, 0.045, "reedC", 8), box("greyB", w + 0.16, 0.11, 0.03, x, F - 0.055, z - 0.07)];
}

/** What a house stands on: planks over its footprint, a rim, stilts. */
function deck(open: readonly number[]): P {
  const out: P = [], has = (s: number) => open.includes(s), D = 1.38;
  const plank = (x0: number, x1: number, y0: number, y1: number) => {
    const n = Math.max(1, Math.round((x1 - x0) / 0.19)), w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) out.push(box(i % 3 ? "grey" : "greyB", w - 0.014, y1 - y0, 0.06, x0 + (i + 0.5) * w, (y0 + y1) / 2, FL - 0.06));
    out.push(box("greyD", x1 - x0, y1 - y0, 0.02, (x0 + x1) / 2, (y0 + y1) / 2, FL - 0.08));
  };
  plank(-D, D, -D, D);
  if (has(0)) plank(-D, D, -1.5, -D);
  if (has(2)) plank(-D, D, D, 1.5);
  if (has(3)) plank(-1.5, -D, -D, D);
  if (has(1)) plank(D, 1.5, -D, D);
  for (const x of [-1.27, -0.45, 0.45, 1.27]) for (const y of [-1.27, -0.45, 0.45, 1.27]) if (Math.abs(x) > 1 || Math.abs(y) > 1) out.push(cyl("greyD", 0.06, FL - 0.07, x, y, 0, 7));
  return out;
}
/** A part lifted onto its deck. */
const raised = (open: readonly number[], prims: P): P => [...deck(open), ...moved(prims, 0, 0, FL)];
const OPEN: Record<string, readonly number[]> = { Lone: [], End: [2], Line: [0, 2], Turn: [1, 2], Fork: [0, 1, 2] };
const onDeck = (parts: CutParts): CutParts => Object.fromEntries(Object.entries(parts).map(([k, draw]) => [k, (r: () => number, at: number) => raised(OPEN[k], draw(r, at))]));

/** Stalks standing side by side along a length of wall. */
const stalks = (mid: number, len: number, h: number, roles: readonly string[], step = 0.12): P => {
  const n = Math.max(1, Math.round(len / step)), w = len / n;
  return range(n).map((i) => rod([mid - len / 2 + (i + 0.5) * w, F + 0.07, 0], [mid - len / 2 + (i + 0.5) * w, F + 0.07, h - 0.02], 0.058, 0.052, roles[i % roles.length], 6));
};
const bands = (mid: number, len: number, zs: number[], role = "reedD"): P => zs.map((z) => rod([mid - len / 2, F + 0.005, z], [mid + len / 2, F + 0.005, z], 0.024, 0.024, role, 5));

// ---------- the three shells ----------

const HALL: Style = {
  h: 0.82, wall: "reedB", seam: "reedD", base: "greyB", post: "reedD", roof: ["reed", "reedC", "reed", "reedB"], stripes: true, ridge: "reedD", rise: 0.86, profile: "vault",
  skin: (mid, len, h) => [...stalks(mid, len, h, ["reedB", "reedC"]), ...bands(mid, len, [0.27, h - 0.13])],
  corner: (x, y, h) => column(x, y, h + 0.4, 0.14),
  // the screen of reed lattice in the gable
  eye: (h, top) => [...range(7).map((i) => { const u = -0.6 + i * 0.2; return rod([u, -H - 0.06, h + 0.02], [u, -H - 0.06, top - 0.16 - Math.abs(u) * 0.35], 0.022, 0.022, "reedD", 5); }),
    rod([-0.82, -H - 0.07, h + 0.16], [0.82, -H - 0.07, h + 0.16], 0.03, 0.03, "reedC", 6), rod([-0.6, -H - 0.07, h + 0.34], [0.6, -H - 0.07, h + 0.34], 0.024, 0.024, "reedC", 6)],
  dress: (look, mid, len, h) => {
    if (look === "door") return door(mid, 0.46, 0.62);
    if (look === "win") return window(mid, 0.34, Math.min(0.3, len - 0.4), 0.24);
    // the fishing gear: a net on its pole, its floats
    if (look === "tech") {
      const w = Math.min(0.36, len / 2 - 0.08);
      return [rod([mid - w - 0.05, F - 0.06, 0.7], [mid + w + 0.05, F - 0.06, 0.7], 0.018, 0.018, "greyD", 5), ...range(7).map((i) => rod([mid - w + i * w / 3, F - 0.05, 0.7], [mid - w + i * w / 3 + 0.05, F - 0.11, 0.18], 0.007, 0.007, "rope", 4)), ...range(4).map((i) => rod([mid - w, F - 0.085, 0.27 + i * 0.11], [mid + w, F - 0.085, 0.27 + i * 0.11], 0.007, 0.007, "rope", 4)), ...range(4).map((i) => dot(i % 2 ? "teal" : "clayC", mid - w + 0.08 + i * w * 0.55, F - 0.1, 0.62 - (i % 2) * 0.16, 0.05))];
    }
    return [...basket(mid - 0.24, F - 0.14, 0), ...basket(mid + 0.04, F - 0.14, 0, "flax"), ...jar(mid + 0.3, F - 0.14, 0, 0.8), ...banner(mid, F - 0.02, Math.min(0.42, h - 0.4), 0.16, 0.3)];
  },
};

const POTTERS: Style = {
  h: 0.9, wall: "tealB", seam: "clayB", base: "clayB", post: "clayB", roof: ["clay", "clayB", "clay", "clayC", "clayB", "clay"], strakes: true, ridge: "greyD", rise: 0.82, profile: "pitch",
  skin: (mid, len, h) => [...range(Math.max(1, Math.round(len / 0.2))).flatMap((i, _, all) => [0.24, 0.55].filter((z) => z < h - 0.14).map((z, j) => box((i + j) % 3 ? "clay" : "clayC", len / all.length - 0.05, 0.016, 0.08, mid - len / 2 + (i + 0.5 + (j % 2) * 0.2 - 0.1) * len / all.length, F - 0.002, z))), box("greyD", len, 0.02, 0.055, mid, F - 0.008, h - 0.14)],
  corner: (x, y, h) => [cyl("clayB", 0.19, 0.17, x, y, 0, 9), cyl("clay", 0.14, h - 0.1, x, y, 0.15, 9, 0.12), box("greyD", 0.27, 0.27, 0.07, x, y, h - 0.02), dot("clayB", x, y, h + 0.1, 0.09, 0.07)],
  eye: (h, top) => [rod([0, -H - 0.05, h + 0.26], [0, -H - 0.09, h + 0.26], 0.16, 0.16, "greyD", 12), rod([0, -H - 0.09, h + 0.26], [0, -H - 0.1, h + 0.26], 0.11, 0.11, "flameB", 12), box("greyD", 0.22, 0.015, 0.024, 0, -H - 0.108, h + 0.248), box("greyD", 0.024, 0.015, 0.22, 0, -H - 0.108, h + 0.15),
    ...[-1, 1].map((k) => rod([k * 0.34, -H - 0.07, h + 0.02], [-k * 0.1, -H - 0.07, top - 0.14], 0.022, 0.022, "greyD", 5))],
  dress: (look, mid, len) => {
    if (look === "door") return door(mid, 0.48, 0.64);
    if (look === "win") return window(mid, 0.36, Math.min(0.32, len - 0.4), 0.26);
    // the shelves of pots
    if (look === "tech") return [...[0.3, 0.58].flatMap((z, j) => [box("grey", 0.72, 0.2, 0.035, mid, F - 0.09, z), ...range(4).flatMap((i) => jar(mid - 0.25 + i * 0.17, F - 0.1, z + 0.035, 0.42 + ((i + j) % 2) * 0.1, (i + j) % 3 ? "clay" : "clayC"))]), ...[-1, 1].map((k) => rod([mid + k * 0.34, F - 0.18, 0], [mid + k * 0.34, F - 0.18, 0.62], 0.024, 0.024, "greyD", 5))];
    return [...jar(mid - 0.22, F - 0.15, 0, 1.15), ...jar(mid + 0.08, F - 0.14, 0, 0.85, "clayB"), ...range(6).map((i) => box(i % 2 ? "clay" : "clayC", 0.13, 0.09, 0.07, mid + 0.29 + (i % 2) * 0.02, F - 0.1, Math.floor(i / 2) * 0.075)), ...window(mid, 0.56, 0.16, 0.16)];
  },
};

const DRYING: Style = {
  h: 1.18, wall: "grey", seam: "greyD", base: "greyD", post: "greyD", roof: ["reedG", "reedGB", "reedG", "reedB"], ridge: "teal", rise: 1.0, profile: "sag",
  skin: (mid, len, h) => [...range(Math.max(1, Math.round(len / 0.14))).map((i, _, all) => box(i % 2 ? "greyB" : "grey", len / all.length - 0.018, 0.018, h - 0.02 - (i % 3) * 0.02, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.004, 0)), box("teal", len, 0.02, 0.06, mid, F - 0.014, h - 0.16)],
  corner: (x, y, h) => [rod([x, y, 0], [x, y, h + 0.16], 0.13, 0.11, "greyD", 8), cyl("rope", 0.14, 0.09, x, y, h - 0.28, 9), cyl("rope", 0.145, 0.07, x, y, 0.22, 9), dot("teal", x, y, h + 0.18, 0.09, 0.07)],
  eye: (h, top) => [...banner(0, -H - 0.07, h - 0.03, 0.26, 0.42), rod([0, -H - 0.04, top - 0.2], [0, -H - 0.36, top - 0.16], 0.024, 0.024, "greyD", 5), ...fish(-0.02, -H - 0.3, top - 0.34)],
  dress: (look, mid, len) => {
    if (look === "door") return door(mid, 0.5, 0.64);
    if (look === "win") return window(mid, 0.36, Math.min(0.3, len - 0.4), 0.26, "greyD");
    // the drying frame: two lines of fish
    if (look === "tech") return [...[-1, 1].map((k) => rod([mid + k * 0.36, F - 0.14, 0], [mid + k * 0.36, F - 0.1, 0.78], 0.024, 0.022, "greyD", 5)), ...[0.44, 0.72].flatMap((z) => [rod([mid - 0.38, F - 0.11, z], [mid + 0.38, F - 0.11, z], 0.012, 0.012, "rope", 4), ...range(5).flatMap((i) => fish(mid - 0.26 + i * 0.13, F - 0.12, z - 0.14))])];
    return [...sheaf(mid - 0.25, F - 0.13, 0, 0.6), ...sheaf(mid - 0.04, F - 0.12, 0, 0.52, "reed"), ...basket(mid + 0.24, F - 0.14, 0, "flax"), ...window(mid + 0.1, 0.52, 0.18, 0.16, "greyD")];
  },
};

const hall = shellOf(HALL), pot = shellOf(POTTERS), dry = shellOf(DRYING);

// ---------- what the roofs bear ----------

type Shell = ReturnType<typeof shellOf>;
/** A thick rib of bound reeds arched over a roof whose ridge runs along y. */
function rib(sh: Shell, y: number, r = 0.05): P {
  const n = 12, at = (i: number): Vec3 => { const x = -1.3 + i * 2.6 / n; return [x, y, sh.zr(x) + 0.055]; };
  return [...range(n).map((i) => rod(at(i), at(i + 1), r, r, "reedD", 6)), ...[-1, 1].map((k) => dot("reedC", k * 1.32, y, sh.zr(1.3) + 0.06, r * 1.4))];
}
/** A smoke hood of clay astride the ridge, under its little cone of reeds. */
const smoke = (y: number, z: number, tones: readonly string[] = ["reed", "reedC"]): P => [box("clayB", 0.34, 0.34, 0.3, 0, y, z - 0.1), box("dark", 0.36, 0.16, 0.1, 0, y, z + 0.04), box("dark", 0.16, 0.36, 0.1, 0, y, z + 0.04), ...cone(tones, 0, y, z + 0.2, 0.34, 0.3, 8, "reedD")];
/** A vent of thatch on two slopes' meeting: a small gabled hood. */
function hood(y: number, z: number, wall = "greyD", roof = "reedG"): P {
  return [box(wall, 0.4, 0.5, 0.26, 0, y, z - 0.08), ...[-1, 1].flatMap((k) => [box("dark", 0.02, 0.34, 0.1, k * 0.205, y, z + 0.04), ...face(roof, [[k * 0.34, y - 0.33, z + 0.17], [k * 0.34, y + 0.33, z + 0.17], [0, y + 0.33, z + 0.42], [0, y - 0.33, z + 0.42]], 0.05)]),
    ...[-1, 1].flatMap((j) => face(wall, [[-0.2, y + j * 0.25, z + 0.18], [0.2, y + j * 0.25, z + 0.18], [0, y + j * 0.25, z + 0.36]])), rod([0, y - 0.38, z + 0.43], [0, y + 0.38, z + 0.43], 0.035, 0.035, "teal", 6)];
}
/** A clay chimney from z and its smoke. */
const chimney = (x: number, y: number, z: number, h: number): P => [box("clay", 0.24, 0.24, h, x, y, z), box("clayB", 0.3, 0.3, 0.07, x, y, z + h), box("clayC", 0.27, 0.27, 0.05, x, y, z + h - 0.16), cyl("clayB", 0.07, 0.1, x, y, z + h + 0.06, 8),
  ...range(3).map((i) => rock(i % 2 ? "greyB" : "grey", x + 0.08 * i, y + 0.05 * i, z + h + 0.28 + i * 0.18, 0.08 + i * 0.035, 0.08 + i * 0.035, 0.065 + i * 0.025, rng, 0.1, 1))];
/** Crossed stakes at the gable's ridge. */
const horns = (y: number, z: number): P => [-1, 1].map((k) => rod([k * 0.16, y, z - 0.12], [-k * 0.2, y, z + 0.3], 0.028, 0.02, "greyD", 5));

const ROWS = [["win", "tech"], ["door", "win"], ["plain", "win"]] as const;
const hallParts: CutParts = hall.parts({
  rows: ROWS,
  row: (at) => [...rib(hall, 0), ...at === 0 ? rib(hall, 0.42, 0.03) : at === 1 ? smoke(0, hall.top) : pennant(0, 0, hall.top, 0.5, "greyD", "teal")],
  lone: () => [...rib(hall, -0.55), ...rib(hall, 0), ...rib(hall, 0.55), ...smoke(0.3, hall.top)],
  end: () => [...rib(hall, -0.45), ...rib(hall, 0.25), ...pennant(0, -1.2, hall.top, 0.55, "greyD", "teal")],
  knot: () => [...cone(["reed", "reedC"], 0, 0, hall.top + 0.04, 0.55, 0.5, 10, "reedD"), ...column(0, 0, hall.top + 0.82, 0.05)],
});
const potParts: CutParts = pot.parts({
  rows: [["tech", "win"], ["door", "plain"], ["win", "plain"]],
  row: (at) => at === 0 ? chimney(0.56, 0, pot.zr(0.56) - 0.12, 0.55) : at === 1 ? hood(0, pot.top, "clayB", "clayC") : [...chimney(-0.58, 0, pot.zr(0.58) - 0.12, 0.48)],
  lone: () => [...chimney(0.56, 0.42, pot.zr(0.56) - 0.12, 0.55), ...hood(-0.25, pot.top, "clayB", "clayC")],
  end: () => [...hood(0.1, pot.top, "clayB", "clayC"), ...horns(-1.3, pot.top + 0.04)],
  knot: () => smoke(0, pot.top + 0.04, ["clay", "clayC"]),
});
const dryParts: CutParts = dry.parts({
  rows: [["win", "tech"], ["door", "plain"], ["tech", "win"]],
  row: (at) => at === 0 ? hood(0, dry.top) : at === 1 ? [-0.4, 0.4].flatMap((y) => horns(y, dry.top + 0.04)) : [...pennant(0, 0, dry.top, 0.5, "greyD", "teal")],
  lone: () => [...hood(0.1, dry.top), ...horns(-1.3, dry.top + 0.04), ...horns(1.3, dry.top + 0.04)],
  end: () => horns(-1.3, dry.top + 0.04),
  knot: () => [...hood(0, dry.top + 0.04), ...pennant(0, 0, dry.top + 0.45, 0.45, "greyD", "teal")],
});

// ---------- the reed hall: the porch of columns, the lookout, the pavilion ----------

/** The end of a wing: a great arched porch between four tall columns of reed, banners, the chief's jars. */
function porch(): P {
  const z = hall.top, out: P = [...hall.wing()];
  for (const [x, h] of [[-1.12, z + 0.75], [-0.62, z + 0.35], [0.62, z + 0.35], [1.12, z + 0.75]]) out.push(...column(x, -1.36, h, 0.11));
  const at = (i: number): Vec3 => [-0.62 * Math.cos(i / 8 * Math.PI), -1.36, z + 0.02 + 0.36 * Math.sin(i / 8 * Math.PI)];
  for (let i = 0; i < 8; i++) out.push(rod(at(i), at(i + 1), 0.075, 0.075, "reed", 7), rod(at(i + 0.4), at(i + 0.6), 0.084, 0.084, "reedD", 7));
  out.push(...banner(-0.87, -1.4, 0.42, 0.24, 0.62), ...banner(0.87, -1.4, 0.42, 0.24, 0.62), ...jar(-0.42, -1.36, 0, 1.1), ...jar(0.42, -1.36, 0, 1.1, "clayC"), ...rib(hall, -0.3, 0.07), ...rib(hall, 0.45, 0.04), ...pennant(0, -1.3, z + 0.3, 0.45, "greyD", "teal"));
  return out;
}
/**
 * The bend: the lookout, all openwork: four stilts, their crossed braces, a ladder, a half deck and the high nest under
 * its cone. It stands whole in the corner tile (middle -1, under 0.95 wide).
 */
function lookout(): P {
  const c = -1, out: P = [...hall.bend()], w = (z: number) => 0.45 - z * 0.05;
  const at = (i: number, j: number, z: number): Vec3 => [c + i * w(z), c + j * w(z), z];
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod(at(i, j, 0), at(i, j, 3.0), 0.055, 0.042, "greyD", 7), rod(at(i, j, 3.0), at(i, j, 3.7), 0.032, 0.032, "greyD", 6));
  for (const [z0, z1] of [[0.1, 1.05], [1.05, 2.0], [2.0, 2.95]]) for (const k of [-1, 1]) out.push(rod(at(-1, k, z0), at(1, k, z1), 0.022, 0.022, "reedD", 5), rod(at(1, k, z0), at(-1, k, z1), 0.022, 0.022, "reedD", 5), rod(at(k, -1, z0), at(k, 1, z1), 0.022, 0.022, "reedD", 5), rod(at(k, 1, z0), at(k, -1, z1), 0.022, 0.022, "reedD", 5), rod(at(-1, k, z1), at(1, k, z1), 0.03, 0.03, "reed", 5), rod(at(k, -1, z1), at(k, 1, z1), 0.03, 0.03, "reed", 5));
  out.push(...[-0.1, 0.1].map((d) => rod([c + d, c - 0.46, 0], [c + d, c - 0.32, 3.0], 0.018, 0.018, "grey", 5)), ...range(14).map((i) => rod([c - 0.1, c - 0.45 + i * 0.01, 0.18 + i * 0.2], [c + 0.1, c - 0.45 + i * 0.01, 0.18 + i * 0.2], 0.012, 0.012, "grey", 4)),
    box("grey", 0.93, 0.93, 0.09, c, c, 2.98), box("teal", 0.95, 0.95, 0.04, c, c, 2.93), ...[-1, 1].flatMap((k) => [rod([c - 0.43, c + k * 0.43, 3.38], [c + 0.43, c + k * 0.43, 3.38], 0.032, 0.032, "reed", 6), rod([c + k * 0.43, c - 0.43, 3.38], [c + k * 0.43, c + 0.43, 3.38], 0.032, 0.032, "reed", 6),
      ...range(5).flatMap((i) => [rod([c - 0.34 + i * 0.17, c + k * 0.43, 3.06], [c - 0.34 + i * 0.17, c + k * 0.43, 3.38], 0.02, 0.02, "reedB", 5), rod([c + k * 0.43, c - 0.34 + i * 0.17, 3.06], [c + k * 0.43, c - 0.34 + i * 0.17, 3.38], 0.02, 0.02, "reedB", 5)])]),
    cyl("reedB", 0.46, 0.18, c, c, 3.66, 10, 0.34), ...cone(["reed", "reedC"], c, c, 3.82, 0.45, 0.6, 10, "reedD"), ...pennant(c, c, 4.4, 0.36, "greyD", "teal"));
  return out;
}
/** The T: the round pavilion of the elders, two storeys ringed with columns, whole in the middle tile. */
function pavilion(): P {
  const z = hall.top - 0.3, out: P = [...hall.fork()];
  const ring = (z0: number, r: number, h: number, n: number) => range(n).flatMap((i) => {
    const a = i / n * Math.PI * 2, b = a + Math.PI / n;
    return [rod([Math.cos(a) * r, Math.sin(a) * r, z0], [Math.cos(a) * r, Math.sin(a) * r, z0 + h], 0.038, 0.032, "reed", 7), cyl("reedD", 0.042, 0.035, Math.cos(a) * r, Math.sin(a) * r, z0 + h * 0.72, 7),
      box("flameB", 0.085, 0.085, h * 0.34, Math.cos(b) * (r - 0.11), Math.sin(b) * (r - 0.11), z0 + h * 0.3, b)];
  });
  out.push(cyl("greyB", 0.46, 0.1, 0, 0, z, 12), cyl("reedB", 0.33, 0.66, 0, 0, z + 0.08, 12), ...ring(z + 0.08, 0.42, 0.66, 10),
    cyl("reedD", 0.46, 0.07, 0, 0, z + 0.74, 12), ...cone(["reed", "reedB"], 0, 0, z + 0.8, 0.46, 0.36, 12, "reedD"),
    cyl("reedB", 0.25, 0.54, 0, 0, z + 0.98, 10), cyl("greyB", 0.36, 0.06, 0, 0, z + 1.12, 10), ...ring(z + 1.16, 0.31, 0.36, 8),
    cyl("reedD", 0.37, 0.05, 0, 0, z + 1.52, 10), ...cone(["reedC", "reed"], 0, 0, z + 1.56, 0.45, 0.66, 10, "reedD"), ...pennant(0, 0, z + 2.2, 0.42, "greyD", "teal"));
  return out;
}

// ---------- the potters' house: the kiln, the clay silo, the great chimney ----------

/** The end of a wing: the great dome kiln before the gable, its mouth alight, bricks and jars about. */
function kiln(): P {
  const out: P = [...pot.wing("plain")], y = -1.28;
  out.push(cyl("clayB", 0.64, 0.14, 0, y, 0, 14), dome("clay", 0, y, 0.12, 0.58, 0.72, 14), cyl("clayB", 0.5, 0.05, 0, y, 0.47, 14), box("clayC", 0.46, 0.2, 0.4, 0, y - 0.5, 0.06), box("dark", 0.28, 0.05, 0.28, 0, y - 0.6, 0.1), box("flame", 0.2, 0.03, 0.15, 0, y - 0.63, 0.1), box("flameB", 0.1, 0.02, 0.09, 0, y - 0.65, 0.1),
    ...chimney(0, y, 0.74, 0.34));
  for (let i = 0; i < 9; i++) out.push(box(i % 2 ? "clay" : "clayC", 0.2, 0.11, 0.08, -1.05 + (i % 3) * 0.02, -1.42 + Math.floor(i / 3) * 0.13, (i % 3) * 0.085));
  out.push(...jar(0.82, -1.34, 0, 1.2), ...jar(1.14, -1.28, 0, 0.9, "clayB"), ...chimney(0.78, -0.82, pot.zr(0.78) - 0.14, 0.85), ...hood(0, pot.top, "clayB", "clayC"));
  return out;
}
/** The bend: the bottle kiln of the potters, its swelling belly and narrow neck, whole in the corner tile. */
function store(): P {
  const c = -1, out: P = [...pot.bend()];
  out.push({ shape: "lathe", sides: 14, role: "clay", pos: [c, c, 0], profile: [[0.45, 0], [0.47, 0.5], [0.46, 1.1], [0.38, 1.7], [0.22, 2.25], [0.17, 2.6], [0.17, 3.0], [0.23, 3.1], [0.23, 3.18], [0, 3.18]] },
    ...[[0.475, 0.5], [0.455, 1.15], [0.385, 1.68], [0.205, 2.4], [0.18, 2.95]].map(([r, z]) => cyl("clayB", r, 0.08, c, c, z, 14)), cyl("dark", 0.15, 0.03, c, c, 3.18, 10),
    ...range(3).map((i) => rock(i % 2 ? "greyB" : "grey", c + 0.07 * i, c + 0.04 * i, 3.4 + i * 0.2, 0.11 + i * 0.035, 0.11 + i * 0.035, 0.08 + i * 0.025, rng, 0.1, 1)),
    ...[0, 1].flatMap((k) => [box("clayC", k ? 0.08 : 0.28, k ? 0.28 : 0.08, 0.4, k ? c - 0.45 : c, k ? c : c - 0.45, 0), box("dark", k ? 0.02 : 0.18, k ? 0.18 : 0.02, 0.26, k ? c - 0.495 : c, k ? c : c - 0.495, 0.04), box("flame", k ? 0.01 : 0.12, k ? 0.12 : 0.01, 0.14, k ? c - 0.51 : c, k ? c : c - 0.51, 0.04)]),
    ...jar(c - 0.34, c + 0.34, 0, 0.8), ...jar(c + 0.34, c - 0.36, 0, 0.75, "clayC"));
  return out;
}
/** The T: the tall stack of the great furnace over a tower of its own, whole in the middle tile. */
function stack(): P {
  const z = pot.top - 0.34, out: P = [...pot.fork()];
  out.push(box("clayC", 0.8, 0.8, 0.95, 0, 0, z), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("greyD", 0.1, 0.1, 0.99, i * 0.39, j * 0.39, z)), ...[0.3, 0.62].map((v) => box("clayB", 0.82, 0.82, 0.05, 0, 0, z + v)),
    box("flameB", 0.24, 0.03, 0.22, 0, -0.415, z + 0.68), box("flameB", 0.03, 0.24, 0.22, -0.415, 0, z + 0.68), box("greyD", 0.03, 0.02, 0.22, 0, -0.432, z + 0.68),
    ...pyramid(["clay", "clayC"], 0, 0, z + 0.95, 0.45, 0.42, "reedD"), box("clay", 0.36, 0.36, 1.25, 0, 0, z + 1.1), ...[1.6, 2.0].map((v) => box("clayB", 0.42, 0.42, 0.07, 0, 0, z + v)), ...chimney(0, 0, z + 2.35, 0.3));
  return out;
}

// ---------- the drying house: the boat shed, the sheaf loft, the flax mast ----------

/** A punt of dark wood, along y from y0 to y1. */
function punt(x: number, y0: number, y1: number, z: number): P {
  const mid = (y0 + y1) / 2, len = y1 - y0 - 0.3;
  return [box("logB", 0.36, len, 0.06, x, mid, z), ...[-1, 1].map((k) => box("log", 0.05, len, 0.17, x + k * 0.19, mid, z)), rod([x, y0 + 0.15, z + 0.08], [x, y0 - 0.02, z + 0.24], 0.14, 0.03, "log", 6), rod([x, y1 - 0.15, z + 0.08], [x, y1 + 0.02, z + 0.24], 0.14, 0.03, "log", 6), ...basket(x, mid + 0.1, z + 0.06)];
}
/** The end of a wing: the boat shed, a tall gabled mouth, the punt drawn up on its rollers. */
function boatShed(): P {
  const out: P = [...dry.wing("plain")];
  out.push(box("dark", 0.86, 0.06, 0.74, 0, F - 0.04, 0), ...[-1, 1].map((k) => rod([k * 0.49, F - 0.09, 0], [k * 0.49, F - 0.09, 0.82], 0.075, 0.065, "greyD", 8)), rod([-0.62, F - 0.09, 0.8], [0.62, F - 0.09, 0.8], 0.065, 0.065, "greyD", 8), ...punt(0, -1.95, -1.05, 0.08),
    ...[-1.7, -1.35].map((y) => rod([-0.34, y, 0.04], [0.34, y, 0.04], 0.045, 0.045, "greyD", 7)), rod([0.26, -1.25, 0.2], [0.55, -1.75, 0.55], 0.018, 0.018, "grey", 5), ...sheaf(-0.82, -1.36, 0, 0.72), ...sheaf(0.84, -1.36, 0, 0.66, "reed"));
  // the net loft on the ridge, under 0.96 wide and in front of the middle tile
  const t = dry.top;
  out.push(box("grey", 0.72, 0.84, 0.52, 0, -0.98, t - 0.24), box("flameB", 0.22, 0.02, 0.2, 0, -1.41, t - 0.02), box("teal", 0.74, 0.86, 0.06, 0, -0.98, t + 0.16),
    ...[-1, 1].flatMap((k) => face("reedG", [[k * 0.46, -1.45, t + 0.24], [k * 0.46, -0.54, t + 0.24], [0, -0.54, t + 0.76], [0, -1.45, t + 0.76]], 0.05)), ...[-1, 1].flatMap((j) => face("greyB", [[-0.37, -0.98 + j * 0.42, t + 0.27], [0.37, -0.98 + j * 0.42, t + 0.27], [0, -0.98 + j * 0.42, t + 0.7]])),
    rod([0, -1.48, t + 0.78], [0, -0.53, t + 0.78], 0.045, 0.045, "teal", 6), ...horns(-1.47, t + 0.8));
  return out;
}
/** A granary of woven reed on its own tall legs. */
function granary(x: number, y: number, h: number, w: number): P {
  const out: P = [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => rod([x + i * w * 0.42, y + j * w * 0.42, 0], [x + i * w * 0.42, y + j * w * 0.42, h], 0.05, 0.045, "greyD", 6)), box("greyD", w * 0.8, w * 0.8, h * 0.5, x, y, 0), box("grey", w + 0.1, w + 0.1, 0.08, x, y, h * 0.5), cyl("reedB", w * 0.52, h * 0.5, x, y, h * 0.5 + 0.06, 10, w * 0.56)];
  out.push(...[0.66, 0.84].map((k) => cyl("reedD", w * (0.54 + (k - 0.5) * 0.08), 0.04, x, y, h * k, 10)), box("dark", 0.16, 0.04, 0.22, x, y - w * 0.54, h * 0.68), box("flameB", 0.09, 0.02, 0.12, x, y - w * 0.565, h * 0.72),
    ...cone(["reedG", "reedGB"], x, y, h + 0.04, w * 0.74, w * 0.72, 10, "reedD"), dot("teal", x, y, h + w * 0.72 + 0.1, 0.07));
  return out;
}
/** The bend: three granaries of different heights, each whole on its own tile, sheaves at their feet. */
function granaries(): P {
  return [...dry.bend(), ...granary(-1, -1, 2.45, 0.62), ...granary(0, -1.02, 1.75, 0.58), ...granary(-1.02, 0, 1.55, 0.56), ...sheaf(-1.36, -1.36, 0, 0.7), ...sheaf(-0.62, -1.36, 0, 0.6, "reed"), ...sheaf(-1.36, -0.62, 0, 0.64, "reed")];
}
/** The T: the flax mast on a round house, lines hung with flax from its yards, whole in the middle tile. */
function mast(): P {
  const z = dry.top - 0.34, out: P = [...dry.fork()];
  out.push(cyl("grey", 0.4, 0.95, 0, 0, z, 10), cyl("teal", 0.42, 0.07, 0, 0, z + 0.3, 10), ...range(3).map((i) => box("flameB", 0.12, 0.04, 0.17, -0.19 + i * 0.19, -0.39 + Math.abs(i - 1) * 0.05, z + 0.55, (i - 1) * 0.45)),
    ...cone(["reedG", "reedGB"], 0, 0, z + 0.95, 0.46, 0.55, 10, "reedD"), rod([0, 0, z + 0.95], [0, 0, 4.2], 0.07, 0.045, "greyD", 8));
  for (const [y, w] of [[3.15, 0.46], [3.82, 0.36]]) out.push(rod([-w, 0, y], [w, 0, y], 0.034, 0.034, "grey", 6),
    ...[-0.82, -0.42, 0.42, 0.82].flatMap((k, i) => [box("flax", 0.11, 0.035, 0.34 + (i % 2) * 0.1, k * w, 0, y - 0.4 - (i % 2) * 0.1), box("reedD", 0.12, 0.045, 0.035, k * w, 0, y - 0.07)]),
    ...[-1, 1].map((k) => rod([k * w, 0, y], [0, 0, y + 0.36], 0.007, 0.007, "rope", 4)));
  out.push(...pennant(0, 0, 4.16, 0.38, "greyD", "teal"));
  return out;
}

const deckedEnd = (draw: () => P) => () => raised([2], draw()), deckedTurn = (draw: () => P) => () => raised([1, 2], draw()), deckedFork = (draw: () => P) => () => raised([0, 1, 2], draw());

export const REED_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    reedhall: { kind: "rmud", head: "rporch", bend: "rlook", fork: "rpavil", name: "La maison des roseaux", looks: ["aux arceaux", "à la fumée", "à la flamme"] },
    reedpotters: { kind: "rclay", head: "rkiln", bend: "rstore", fork: "rstack", name: "La maison des potiers", looks: ["à la cheminée", "au lanterneau", "au conduit"] },
    reeddrying: { kind: "rdry", head: "rboat", bend: "rloft", fork: "rflax", name: "Le séchoir", looks: ["au lanterneau", "aux perches", "à la flamme"] },
  },
  names: {
    rmud: "Maison des roseaux", rporch: "Porche aux colonnes", rlook: "Vigie sur pilotis", rpavil: "Pavillon des anciens",
    rclay: "Maison des potiers", rkiln: "Grand four", rstore: "Réserve d’argile", rstack: "Haute cheminée",
    rdry: "Séchoir", rboat: "Hangar à barque", rloft: "Greniers à gerbes", rflax: "Mât à lin",
  },
  own: { rmud: onDeck(hallParts), rclay: onDeck(potParts), rdry: onDeck(dryParts) },
  joined: {
    rporch: { Head: deckedEnd(porch) }, rlook: { Turn: deckedTurn(lookout) }, rpavil: { Fork: deckedFork(pavilion) },
    rkiln: { Head: deckedEnd(kiln) }, rstore: { Turn: deckedTurn(store) }, rstack: { Fork: deckedFork(stack) },
    rboat: { Head: deckedEnd(boatShed) }, rloft: { Turn: deckedTurn(granaries) }, rflax: { Fork: deckedFork(mast) },
  },
};
