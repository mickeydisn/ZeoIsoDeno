/**
 * The coast salters (age 4) as cut shapes: three buildings of bleached and tarred wood under sea blue roofs, with white
 * salt. The salt works (pitched shingles), the salt loft (whitewash, steep dark blue) and the driftwood yard (tarred
 * boards under an upturned hull). Each has a house alone, ends, rows, bends and Ts, a wing end and two different annexes
 * (cutKit.ts, the shell in outpostsCutShell.ts). Fronts to -y. Pure.
 */
import { box, cyl, rock, rod, turned, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dome, dot, F, face, H, type P, pennant, pyramid, range, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";

const rng = () => 0.5;
const barrel = (x: number, y: number, z: number, top = "salt", k = 1): P => [cyl("driftB", 0.11 * k, 0.26 * k, x, y, z, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.05 * k, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.19 * k, 10), cyl(top, 0.09 * k, 0.02, x, y, z + 0.26 * k, 10)];
const sack = (x: number, y: number, z: number, role = "clothB"): P => [dot(role, x, y, z + 0.11, 0.12, 0.13), cyl("rope", 0.05, 0.05, x, y, z + 0.22, 7, 0.02)];
const heap = (x: number, y: number, z: number, r: number, h: number): P => [cyl("salt", r, h, x, y, z, 11, 0.015), ...range(5).map((i) => dot(i % 2 ? "saltB" : "salt", x + Math.cos(i * 2.4) * r, y + Math.sin(i * 2.4) * r, z + 0.02, 0.05, 0.035))];
const lamp = (x: number, y: number, z: number): P => [box("flameB", 0.08, 0.08, 0.1, x, y, z), box("tar", 0.13, 0.13, 0.03, x, y, z + 0.1)];
const fish = (x: number, y: number, z: number): P => [rock("fish", x, y, z, 0.03, 0.025, 0.09, rng, 0.05, 1), rod([x, y, z + 0.08], [x, y, z + 0.15], 0.006, 0.006, "rope", 4)];
/** A life ring of rope on the wall. */
const buoy = (x: number, z: number): P => [rod([x, F, z], [x, F - 0.04, z], 0.13, 0.13, "salt", 12), rod([x, F - 0.04, z], [x, F - 0.05, z], 0.07, 0.07, "seaD", 12), ...[-1, 1].flatMap((k) => [box("cloth", 0.05, 0.02, 0.06, x + k * 0.1, F - 0.045, z - 0.03), box("cloth", 0.06, 0.02, 0.05, x, F - 0.045, z + k * 0.1 - 0.025)])];
/** A window: frame, glass, a cross, sill, shutters and a hood. */
function window(x: number, z: number, w: number, h: number, frame: string, shutter: string): P {
  return [box(frame, w + 0.08, 0.04, h + 0.08, x, F - 0.008, z - 0.04), box("flameB", w, 0.03, h, x, F - 0.024, z), box(frame, 0.028, 0.02, h, x, F - 0.042, z), box(frame, w, 0.02, 0.028, x, F - 0.042, z + h / 2),
    box("driftB", w + 0.16, 0.12, 0.035, x, F - 0.05, z - 0.07), ...[-1, 1].flatMap((k) => [box(shutter, 0.11, 0.03, h + 0.04, x + k * (w / 2 + 0.11), F - 0.015, z - 0.02), box("salt", 0.11, 0.012, 0.025, x + k * (w / 2 + 0.11), F - 0.034, z + h * 0.7), box("salt", 0.11, 0.012, 0.025, x + k * (w / 2 + 0.11), F - 0.034, z + h * 0.2)])];
}
/** A plank door under a little roof. */
function door(x: number, wide: number, tall: number, leaf: string, roof: string): P {
  const z = tall + 0.13;
  return [box("driftB", wide + 0.13, 0.07, tall + 0.07, x, F, 0), box(leaf, wide, 0.05, tall, x, F - 0.025, 0), ...range(3).map((i) => box("seaD", 0.012, 0.012, tall - 0.04, x - wide / 4 + i * wide / 4, F - 0.055, 0.02)),
    box("salt", wide - 0.06, 0.012, 0.035, x, F - 0.058, 0.16), box("salt", wide - 0.06, 0.012, 0.035, x, F - 0.058, tall - 0.18), dot("copper", x + wide / 4, F - 0.07, 0.33, 0.025), box("plankC", wide + 0.22, 0.24, 0.05, x, F - 0.11, 0),
    ...face(roof, [[x - wide / 2 - 0.15, F, z + 0.13], [x + wide / 2 + 0.15, F, z + 0.13], [x + wide / 2 + 0.15, F - 0.27, z], [x - wide / 2 - 0.15, F - 0.27, z]], 0.045),
    ...[-1, 1].map((k) => rod([x + k * (wide / 2 + 0.09), F, z - 0.19], [x + k * (wide / 2 + 0.09), F - 0.21, z], 0.018, 0.018, "driftB", 4)), ...lamp(x + wide / 2 + 0.15, F - 0.06, tall - 0.2)];
}
const corner = (post: string, cap: string) => (x: number, y: number, h: number): P => [box("tar", 0.33, 0.33, 0.19, x, y, 0), box(post, 0.21, 0.21, h + 0.05, x, y, 0), box(cap, 0.27, 0.27, 0.07, x, y, h + 0.04), cyl("rope", 0.145, 0.06, x, y, 0.3, 10)];
const porthole = (frame: string) => (h: number): P => [rod([0, -H - 0.04, h + 0.24], [0, -H - 0.09, h + 0.24], 0.16, 0.16, frame, 12), rod([0, -H - 0.09, h + 0.24], [0, -H - 0.1, h + 0.24], 0.11, 0.11, "flameB", 12), box(frame, 0.22, 0.015, 0.024, 0, -H - 0.108, h + 0.228), box(frame, 0.024, 0.015, 0.22, 0, -H - 0.108, h + 0.13)];

// ---------- the three shells ----------

const SALT: Style = {
  h: 0.98, wall: "plankC", seam: "plankB", base: "tar", post: "salt", roof: ["sea", "seaB", "sea", "seaC"], ridge: "plankC", rise: 0.68, profile: "pitch",
  skin: (mid, len, h) => range(Math.max(1, Math.round(len / 0.15))).map((i, _, all) => box(i % 3 ? "plankB" : "plank", i % 3 ? 0.018 : 0.11, 0.012, h - 0.2, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.004, 0.16)),
  corner: corner("salt", "seaD"),
  eye: (h) => porthole("salt")(h),
  dress: (look, mid, len, h) => {
    if (look === "door") return door(mid, 0.44, 0.66, "sea", "seaB");
    if (look === "win") return window(mid, 0.4, Math.min(0.36, len - 0.4), 0.3, "salt", "seaD");
    // the drying shelf of salt cakes
    if (look === "tech") return [...[0.36, 0.62].flatMap((z) => [box("driftB", 0.7, 0.18, 0.035, mid, F - 0.08, z), ...range(4).map((i) => box(i % 2 ? "salt" : "saltB", 0.11, 0.11, 0.08, mid - 0.24 + i * 0.16, F - 0.09, z + 0.035))]), ...[-1, 1].map((k) => rod([mid + k * 0.33, F - 0.16, 0], [mid + k * 0.33, F - 0.16, 0.66], 0.022, 0.022, "driftB", 5))];
    return [...barrel(mid - 0.22, F - 0.13, 0, "brine"), ...sack(mid + 0.08, F - 0.13, 0), ...sack(mid + 0.3, F - 0.12, 0), ...buoy(mid, Math.min(h - 0.26, 0.62))];
  },
};

const LOFT: Style = {
  h: 1.08, wall: "salt", seam: "saltB", base: "stoneB", post: "driftB", roof: ["seaD", "seaB", "seaD", "seaD"], ridge: "salt", rise: 0.86, profile: "pitch",
  skin: (mid, len, h) => [box("driftB", len, 0.015, 0.055, mid, F - 0.006, 0.55), ...range(Math.max(1, Math.round(len / 0.26))).map((i, _, all) => box(i % 2 ? "stone" : "stoneB", len / all.length - 0.02, 0.03, 0.12, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.02, 0.17 + (i % 2) * 0.02)),
    ...[0.72, 0.89].map((z) => box("saltB", len, 0.008, 0.012, mid, F - 0.002, Math.min(z, h - 0.1)))],
  corner: (x, y, h) => [box("stoneB", 0.33, 0.33, 0.19, x, y, 0), ...range(6).map((i) => box(i % 2 ? "stone" : "stoneB", i % 2 ? 0.26 : 0.31, i % 2 ? 0.31 : 0.26, (h - 0.14) / 6, x, y, 0.17 + i * (h - 0.14) / 6)), box("seaD", 0.33, 0.33, 0.06, x, y, h + 0.05)],
  eye: (h) => [box("driftB", 0.36, 0.05, 0.4, 0, -H - 0.06, h + 0.07), box("sea", 0.29, 0.03, 0.34, 0, -H - 0.085, h + 0.1), box("seaD", 0.018, 0.012, 0.34, 0, -H - 0.102, h + 0.1), rod([0, -H - 0.05, h + 0.55], [0, -H - 0.36, h + 0.55], 0.026, 0.026, "driftB", 5), rod([0, -H - 0.33, h + 0.55], [0, -H - 0.33, h + 0.3], 0.008, 0.008, "rope", 4), ...sack(0, -H - 0.33, h + 0.06)],
  dress: (look, mid, len, h) => {
    if (look === "door") return [...door(mid, 0.56, 0.68, "driftB", "seaD")];
    if (look === "win") return [...window(mid, 0.66, Math.min(0.26, len - 0.4), 0.24, "driftB", "sea")];
    // the chute of salt
    if (look === "tech") return [box("driftB", 0.3, 0.05, 0.28, mid, F - 0.01, 0.62), box("dark", 0.22, 0.03, 0.2, mid, F - 0.03, 0.66), ...face("plankB", [[mid - 0.11, F - 0.04, 0.68], [mid + 0.11, F - 0.04, 0.68], [mid + 0.14, F - 0.36, 0.3], [mid - 0.14, F - 0.36, 0.3]]), ...face("salt", [[mid - 0.07, F - 0.07, 0.69], [mid + 0.07, F - 0.07, 0.69], [mid + 0.09, F - 0.35, 0.34], [mid - 0.09, F - 0.35, 0.34]], 0.012), ...heap(mid, F - 0.42, 0, 0.2, 0.26)];
    return [...range(3).flatMap((i) => sack(mid - 0.26 + i * 0.26, F - 0.13, 0)), ...range(2).flatMap((i) => sack(mid - 0.13 + i * 0.26, F - 0.11, 0.2, i ? "clothB" : "block")), ...window(mid, Math.min(0.72, h - 0.34), 0.18, 0.16, "driftB", "sea")];
  },
};

const HULL: Style = {
  h: 0.92, wall: "driftB", seam: "tar", base: "tar", post: "drift", roof: ["seaB", "sea", "plankC", "sea", "seaB", "seaD", "drift", "seaD"], strakes: true, ridge: "driftB", rise: 0.78, profile: "vault",
  skin: (mid, len, h) => [...[0.34, 0.52, 0.7].filter((z) => z < h - 0.1).map((z) => box("tar", len, 0.014, 0.022, mid, F - 0.004, z)), ...range(Math.max(1, Math.round(len / 0.42))).map((i, _, all) => box("drift", 0.05, 0.022, h - 0.2, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.006, 0.16))],
  corner: (x, y, h) => [rod([x, y, 0], [x, y, h + 0.1], 0.15, 0.11, "drift", 8), cyl("tar", 0.18, 0.16, x, y, 0, 9), cyl("rope", 0.135, 0.1, x, y, h - 0.3, 9), dot("driftB", x, y, h + 0.12, 0.11, 0.06)],
  eye: (h) => [...porthole("drift")(h), ...[-1, 1].map((k) => rod([k * 0.7, -H - 0.07, h + 0.02], [-k * 0.1, -H - 0.07, h + 0.62], 0.022, 0.022, "driftB", 5))],
  dress: (look, mid, len) => {
    if (look === "door") return door(mid, 0.52, 0.62, "seaD", "driftB");
    if (look === "win") return [rod([mid, F + 0.02, 0.52], [mid, F - 0.03, 0.52], 0.17, 0.17, "salt", 12), rod([mid, F - 0.03, 0.52], [mid, F - 0.042, 0.52], 0.12, 0.12, "flameB", 12), box("salt", 0.25, 0.015, 0.022, mid, F - 0.05, 0.51), box("salt", 0.022, 0.015, 0.25, mid, F - 0.05, 0.395)];
    // a net hung to dry with its floats
    if (look === "tech") {
      const w = Math.min(0.36, len / 2 - 0.08);
      return [rod([mid - w - 0.04, F - 0.05, 0.74], [mid + w + 0.04, F - 0.05, 0.74], 0.016, 0.016, "drift", 5), ...range(7).map((i) => rod([mid - w + i * w / 3, F - 0.04, 0.74], [mid - w + i * w / 3 + 0.04, F - 0.1, 0.24], 0.006, 0.006, "rope", 4)), ...range(4).map((i) => rod([mid - w, F - 0.075, 0.32 + i * 0.11], [mid + w, F - 0.075, 0.32 + i * 0.11], 0.006, 0.006, "rope", 4)), ...range(4).map((i) => dot(i % 2 ? "seaC" : "clothC", mid - w + 0.08 + i * w * 0.55, F - 0.09, 0.66 - (i % 2) * 0.16, 0.05))];
    }
    // bleached wood stacked
    return range(9).flatMap((i) => {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2, n = i - [0, 4, 7][row], x = mid - 0.27 + n * 0.17 + row * 0.085, z = 0.08 + row * 0.13;
      return [rod([x, F, z], [x, F - 0.2, z], 0.07, 0.065, i % 2 ? "drift" : "plank", 7), rod([x, F - 0.2, z], [x, F - 0.215, z], 0.045, 0.045, "salt", 7)];
    });
  },
};

const salt = shellOf(SALT), loft = shellOf(LOFT), hull = shellOf(HULL);

// ---------- what the roofs bear ----------

/** A brick chimney from z, its smoke. */
const chimney = (x: number, y: number, z: number, h: number, smoke = true): P => [box("plankB", 0.24, 0.24, h, x, y, z), box("tar", 0.3, 0.3, 0.06, x, y, z + h), box("salt", 0.26, 0.26, 0.05, x, y, z + h - 0.14), cyl("tar", 0.07, 0.11, x, y, z + h + 0.06, 8),
  ...smoke ? range(3).map((i) => rock(i % 2 ? "steam" : "steamB", x + 0.09 * i, y + 0.05 * i, z + h + 0.3 + i * 0.2, 0.1 + i * 0.04, 0.1 + i * 0.04, 0.08 + i * 0.03, rng, 0.1, 1)) : []];
/** A dormer on a slope facing side `k` (-1 west, 1 east), its own little pitched roof. */
function dormer(k: number, y: number, z: number, wall: string, roof: string): P {
  const x0 = k * 0.52, x1 = k * 0.92, t = z + 0.3;
  return [box(wall, 0.46, 0.4, 0.34, k * 0.68, y, z - 0.04), box("salt", 0.03, 0.24, 0.2, k * 0.915, y, z + 0.06), box("flameB", 0.03, 0.17, 0.14, k * 0.928, y, z + 0.09), box("salt", 0.02, 0.022, 0.16, k * 0.945, y, z + 0.08),
    ...[-1, 1].flatMap((j) => face(roof, [[x0, y + j * 0.28, t - 0.02], [x1 + k * 0.08, y + j * 0.28, t - 0.02], [x1 + k * 0.08, y, t + 0.19], [x0, y, t + 0.19]], 0.04)), ...face(wall, [[x1, y - 0.2, t], [x1, y + 0.2, t], [x1, y, t + 0.15]]), rod([x0, y, t + 0.2], [x1 + k * 0.1, y, t + 0.2], 0.03, 0.03, "salt", 5)];
}
/** A louvred lantern astride the ridge, under its own pitched roof. */
function louvre(y: number, z: number, roof: readonly string[], len = 0.62): P {
  return [box("plankC", 0.46, len, 0.34, 0, y, z - 0.08), ...[-1, 1].flatMap((k) => range(3).map((i) => box("tar", 0.02, len - 0.12, 0.035, k * 0.235, y, z + 0.04 + i * 0.065))),
    ...[-1, 1].flatMap((k) => face(roof[0], [[k * 0.34, y - len / 2 - 0.07, z + 0.25], [k * 0.34, y + len / 2 + 0.07, z + 0.25], [0, y + len / 2 + 0.07, z + 0.52], [0, y - len / 2 - 0.07, z + 0.52]], 0.04)),
    ...[-1, 1].flatMap((j) => face("salt", [[-0.23, y + j * len / 2, z + 0.26], [0.23, y + j * len / 2, z + 0.26], [0, y + j * len / 2, z + 0.47]])), rod([0, y - len / 2 - 0.1, z + 0.53], [0, y + len / 2 + 0.1, z + 0.53], 0.035, 0.035, "salt", 5)];
}
const vane = (x: number, y: number, z: number): P => [rod([x, y, z], [x, y, z + 0.42], 0.018, 0.012, "iron", 5), dot("copper", x, y, z + 0.14, 0.045), rock("fish", x, y, z + 0.42, 0.16, 0.025, 0.055, rng, 0.05, 1), ...face("copper", [[x - 0.14, y, z + 0.42], [x - 0.24, y, z + 0.5], [x - 0.24, y, z + 0.34]])];

const ROWS = [["win", "tech"], ["door", "win"], ["plain", "win"]] as const;
const saltParts: CutParts = salt.parts({
  rows: ROWS,
  row: (at) => at === 0 ? [...dormer(-1, 0, salt.zr(0.75), "plankC", "seaD"), ...dormer(1, 0, salt.zr(0.75), "plankC", "seaD")] : at === 1 ? louvre(0, salt.top, SALT.roof) : chimney(0.62, 0, salt.zr(0.62) - 0.1, 0.62),
  lone: () => [...chimney(0.58, 0.4, salt.zr(0.58) - 0.1, 0.62), ...dormer(-1, 0.1, salt.zr(0.75), "plankC", "seaD")],
  end: () => [...louvre(0.1, salt.top, SALT.roof, 0.5), ...vane(0, -1.3, salt.top + 0.05)],
  knot: () => [...pyramid(SALT.roof, 0, 0, salt.top + 0.2, 0.46, 0.36, "salt"), box("plankC", 0.56, 0.56, 0.36, 0, 0, salt.top - 0.14), ...[-1, 1].flatMap((k) => [box("tar", 0.3, 0.02, 0.1, 0, k * 0.285, salt.top + 0.04), box("tar", 0.02, 0.3, 0.1, k * 0.285, 0, salt.top + 0.04)]), ...vane(0, 0, salt.top + 0.55)],
});
const loftParts: CutParts = loft.parts({
  rows: [["win", "tech"], ["door", "plain"], ["tech", "win"]],
  row: (at) => at === 0 ? [...dormer(-1, 0, loft.zr(0.72), "salt", "seaB"), ...dormer(1, 0, loft.zr(0.72), "salt", "seaB")] : at === 1 ? [...dormer(1, 0, loft.zr(0.72), "salt", "seaB"), ...vane(0, 0, loft.top + 0.05)] : louvre(0, loft.top, LOFT.roof, 0.5),
  lone: () => [...dormer(-1, 0, loft.zr(0.72), "salt", "seaB"), ...dormer(1, 0, loft.zr(0.72), "salt", "seaB"), ...vane(0, 0.3, loft.top + 0.05)],
  end: () => vane(0, -1.3, loft.top + 0.05),
  knot: () => louvre(0, loft.top, LOFT.roof, 0.46),
});
/** A skylight astride the keel. */
const skylight = (y: number, z: number): P => [box("driftB", 0.44, 0.5, 0.18, 0, y, z - 0.08), box("flameB", 0.46, 0.34, 0.07, 0, y, z - 0.01), box("driftB", 0.48, 0.03, 0.09, 0, y, z - 0.02), dome("tar", 0, y, z + 0.08, 0.3, 0.17, 10)];
const hullParts: CutParts = hull.parts({
  rows: [["win", "tech"], ["door", "plain"], ["plain", "win"]],
  row: (at) => at === 0 ? skylight(0, hull.top) : at === 1 ? [rod([0, -0.5, hull.top + 0.1], [0, 0.5, hull.top + 0.1], 0.04, 0.04, "drift", 6), ...[-0.3, 0, 0.3].map((y) => rod([0, y, hull.top], [0, y, hull.top + 0.12], 0.025, 0.025, "driftB", 5))] : chimney(0.6, 0, hull.zr(0.6) - 0.12, 0.55, false),
  lone: () => [...skylight(0.15, hull.top), ...pennant(0, -1.15, hull.top, 0.6, "driftB", "sea")],
  end: () => pennant(0, -1.2, hull.top, 0.65, "driftB", "cloth"),
  knot: () => [...skylight(0, hull.top), ...pennant(0, 0, hull.top + 0.2, 0.55, "driftB", "sea")],
});

// ---------- the salt works: the boiling house, the brine pump, the light ----------

/** The end of a wing: the boiling house, its tower of steam between two great chimneys, the pans at its door. */
function boiler(): P {
  const h = 2.35, out: P = [...salt.wing()];
  out.push(box("plankC", 0.82, 0.82, h - 0.8, 0, 0, 0.8), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("salt", 0.1, 0.1, h - 0.8, i * 0.41, j * 0.41, 0.8)), ...[1.7, h - 0.06].map((z) => box("driftB", 0.93, 0.93, 0.08, 0, 0, z)),
    ...range(4).map((i) => box("tar", 0.5, 0.02, 0.035, 0, -0.42, 1.88 + i * 0.09)), ...range(4).map((i) => box("tar", 0.02, 0.5, 0.035, -0.42, 0, 1.88 + i * 0.09)),
    ...louvre(0, h + 0.1, SALT.roof, 0.72), ...chimney(-0.3, 0.3, h - 0.1, 1.15), ...chimney(0.3, -0.3, h - 0.1, 0.75));
  for (const x of [-0.8, 0.8]) out.push(box("stoneB", 0.5, 0.24, 0.17, x, -1.36, 0), box("dark", 0.2, 0.02, 0.09, x, -1.482, 0.02), box("flame", 0.11, 0.02, 0.06, x, -1.49, 0.02), box("iron", 0.52, 0.26, 0.06, x, -1.35, 0.17), box("salt", 0.44, 0.2, 0.02, x, -1.35, 0.22), ...heap(x, -1.35, 0.23, 0.12, 0.1));
  return out;
}
/** The bend: the wind mill that draws the brine, a tall tower of boards on the outer corner, its great sails. */
function pump(): P {
  const c = -1, out: P = [...salt.bend()], h = 2.7;
  out.push(box("stoneB", 0.92, 0.92, 0.22, c, c, 0), cyl("plankC", 0.45, h, c, c, 0, 8, 0.33), ...[0.9, 1.75, 2.5].map((z) => cyl("driftB", 0.46 - z * 0.044, 0.08, c, c, z, 8)), ...[1.3, 2.05].map((z) => box("flameB", 0.15, 0.04, 0.2, c, c - 0.43 + z * 0.042, z)),
    cyl("plankB", 0.46, 0.09, c, c, h, 8), ...cone(["sea", "seaB"], c, c, h + 0.09, 0.45, 0.72, 8, "salt"));
  const hub: Vec3 = [c, c - 0.45, 2.5];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, u = [Math.cos(a), Math.sin(a)], p = (r: number, o: number): Vec3 => [hub[0] + u[0] * r - u[1] * o, hub[1], hub[2] + u[1] * r + u[0] * o];
    out.push(rod(hub, p(0.64, 0), 0.034, 0.024, "driftB", 5), ...face("salt", [p(0.14, 0.03), p(0.62, 0.03), p(0.6, 0.22), p(0.14, 0.14)]), ...[0.3, 0.46].map((r) => rod(p(r, 0), p(r, 0.19), 0.01, 0.01, "driftB", 4)));
  }
  out.push(rod([c, c - 0.3, 2.5], [c, c - 0.48, 2.5], 0.085, 0.085, "tar", 8), ...pennant(c, c, h + 0.75, 0.4, "driftB", "cloth"), ...barrel(c - 0.32, c - 0.33, 0.22, "brine"));
  return out;
}
/** The T: the tall light of the salters over the meeting of the ways. */
function light(): P {
  const z = salt.top - 0.35, out: P = [...salt.fork()];
  const round = (i: number, r: number, v: number): Vec3 => [Math.cos(i * 0.628) * r, Math.sin(i * 0.628) * r, v];
  out.push(cyl("salt", 0.46, 0.85, 0, 0, z, 12, 0.41), cyl("sea", 0.415, 0.45, 0, 0, z + 0.85, 12, 0.385), cyl("salt", 0.385, 0.8, 0, 0, z + 1.3, 12, 0.32), ...[[0.45, -0.43], [1.6, -0.35]].map(([v, y]) => box("flameB", 0.13, 0.05, 0.2, 0, y, z + v)),
    cyl("driftB", 0.47, 0.09, 0, 0, z + 2.1, 12), ...range(10).map((i) => rod(round(i, 0.44, z + 2.19), round(i, 0.44, z + 2.38), 0.016, 0.016, "iron", 4)), ...range(10).map((i) => rod(round(i, 0.44, z + 2.38), round(i + 1, 0.44, z + 2.38), 0.014, 0.014, "iron", 4)),
    cyl("flameB", 0.26, 0.42, 0, 0, z + 2.19, 8), ...range(8).map((i) => rod([Math.cos(i * 0.785) * 0.27, Math.sin(i * 0.785) * 0.27, z + 2.19], [Math.cos(i * 0.785) * 0.27, Math.sin(i * 0.785) * 0.27, z + 2.61], 0.022, 0.022, "tar", 4)),
    cyl("salt", 0.37, 0.07, 0, 0, z + 2.61, 8), ...cone(["seaD", "seaB"], 0, 0, z + 2.68, 0.39, 0.46, 8, "salt"), ...vane(0, 0, z + 3.1));
  return out;
}

// ---------- the salt loft: the wharf, the silo, the weigh tower ----------

/** The end of a wing: the hoist house, a tall gable standing over the wharf, its loads on the hook. */
function wharf(): P {
  const h = 3.1, w = 0.92, top = h + 0.72, out: P = [...loft.wing()];
  out.push(box("salt", w, w, h - 0.9, 0, 0, 0.9), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("driftB", 0.09, 0.09, h - 0.9, i * 0.41, j * 0.41, 0.9)), ...[1.82, 2.55, h - 0.05].map((z) => box("driftB", 0.93, 0.93, 0.07, 0, 0, z)));
  for (const k of [-1, 1]) out.push(...face("seaB", [[k * 0.45, -0.45, h], [k * 0.45, 0.45, h], [0, 0.45, top], [0, -0.45, top]], 0.05), ...face("salt", [[-0.42, k * 0.42, h], [0.42, k * 0.42, h], [0, k * 0.42, top - 0.08]]), rod([k * 0.45, -0.45, h], [0, -0.45, top + 0.02], 0.022, 0.022, "salt", 4));
  out.push(rod([0, -0.45, top + 0.02], [0, 0.45, top + 0.02], 0.028, 0.028, "salt", 6), box("driftB", 0.44, 0.04, 0.54, 0, -0.43, 1.94), box("dark", 0.34, 0.03, 0.46, 0, -0.447, 1.96), rod([0, -0.4, h + 0.2], [0, -0.47, h + 0.2], 0.035, 0.035, "tar", 6), rod([0, -0.465, h + 0.2], [0, -0.465, 1.96], 0.01, 0.01, "rope", 4), ...sack(0, -0.38, 1.98),
    box("flameB", 0.03, 0.2, 0.22, -0.425, 0, 2.1), box("flameB", 0.03, 0.2, 0.22, 0.425, 0, 2.1), box("salt", 0.28, 0.03, 0.26, 0, -0.43, 2.68), box("flameB", 0.2, 0.02, 0.19, 0, -0.448, 2.72), ...vane(0, 0, top + 0.02));
  for (const x of [-0.95, -0.7, 0.72, 0.96]) out.push(...barrel(x, -1.36, 0, x < 0 ? "salt" : "brine"));
  out.push(...barrel(-0.82, -1.36, 0.28));
  return out;
}
/** The bend: the tall round silo of salt on the outer corner, its chute. */
function silo(): P {
  const c = -1, h = 2.7, out: P = [...loft.bend()];
  out.push(cyl("stoneB", 0.47, 0.3, c, c, 0, 14), cyl("salt", 0.45, h, c, c, 0, 14, 0.41), ...[0.62, 1.3, 2.0, 2.55].map((z) => cyl("driftB", 0.462 - z * 0.015, 0.08, c, c, z, 14)), ...[1.62, 2.28].map((z) => box("flameB", 0.14, 0.05, 0.2, c, c - 0.43 + z * 0.015, z)),
    cyl("driftB", 0.47, 0.09, c, c, h, 14), ...cone(["seaD", "seaB"], c, c, h + 0.09, 0.46, 0.95, 14, "salt"), ...vane(c, c, h + 1.02),
    box("driftB", 0.24, 0.06, 0.26, c, c - 0.43, 0.82), ...face("plankB", [[c - 0.11, c - 0.45, 0.9], [c + 0.11, c - 0.45, 0.9], [c + 0.13, c - 0.49, 0.34], [c - 0.13, c - 0.49, 0.34]]), ...face("salt", [[c - 0.07, c - 0.47, 0.9], [c + 0.07, c - 0.47, 0.9], [c + 0.09, c - 0.51, 0.34], [c - 0.09, c - 0.51, 0.34]], 0.012), ...heap(c, c - 0.36, 0.3, 0.13, 0.14));
  return out;
}
/** The T: the weigh tower, square and tall under its pyramid, the great scales hung before it. */
function weigh(): P {
  const z = LOFT.h, h = 1.85, out: P = [...loft.fork()];
  out.push(box("salt", 0.84, 0.84, h, 0, 0, z - 0.05), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => box("driftB", 0.1, 0.1, h, x * 0.41, y * 0.41, z - 0.05)), ...[z + 0.68, z + 1.2, z + h - 0.09].map((v) => box("driftB", 0.92, 0.92, 0.07, 0, 0, v)),
    ...[0, 1, 2, 3].flatMap((s) => turned([box("sea", 0.3, 0.03, 0.36, 0, -0.425, z + 1.32), box("flameB", 0.2, 0.02, 0.27, 0, -0.44, z + 1.36), box("salt", 0.02, 0.02, 0.27, 0, -0.455, z + 1.36)], s * Math.PI / 2)),
    ...pyramid(["seaD", "seaB"], 0, 0, z + h - 0.02, 0.45, 0.95, "salt"), ...vane(0, 0, z + h + 0.9));
  out.push(rod([0, -0.42, z + 1.17], [0, -0.48, z + 1.17], 0.03, 0.03, "tar", 5), rod([-0.36, -0.47, z + 1.17], [0.36, -0.47, z + 1.17], 0.022, 0.022, "iron", 5), ...[-0.33, 0.33].flatMap((x) => [rod([x, -0.47, z + 1.17], [x, -0.47, z + 0.9], 0.007, 0.007, "rope", 4), cyl("copper", 0.11, 0.04, x, -0.47, z + 0.86, 10), dot("salt", x, -0.47, z + 0.93, 0.07, 0.05)]));
  return out;
}

// ---------- the driftwood yard: the slip, the net lofts, the mast ----------

/** A boat: a clinker hull from y0 to y1 about x, its keel at z. */
function boat(x: number, y0: number, y1: number, z: number, w: number): P {
  const out: P = [], n = 8, mid = (y0 + y1) / 2, half = (y1 - y0) / 2;
  const at = (i: number, k: number, lift: number): Vec3 => {
    const y = y0 + i * (y1 - y0) / n, t = (y - mid) / half, b = Math.max(0.03, Math.sqrt(1 - t * t * 0.96));
    return [x + k * w * b, y, z + lift + t * t * 0.14];
  };
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
    out.push(...face("seaD", [at(i, 0, 0), at(i + 1, 0, 0), at(i + 1, k * 0.8, 0.12), at(i, k * 0.8, 0.12)]), ...face("salt", [at(i, k * 0.8, 0.12), at(i + 1, k * 0.8, 0.12), at(i + 1, k, 0.27), at(i, k, 0.27)]), rod(at(i, k, 0.28), at(i + 1, k, 0.28), 0.026, 0.026, "driftB", 5));
  }
  out.push(box("plankC", w * 1.5, 0.09, 0.03, x, mid - 0.2, z + 0.2), box("plankC", w * 1.5, 0.09, 0.03, x, mid + 0.25, z + 0.2), rod([x, y0, z + 0.14], [x, y0 - 0.06, z + 0.52], 0.035, 0.022, "driftB", 5));
  return out;
}
/** The end of a wing: the slip, the great doors open on a boat, the tall sail loft above. */
function slip(): P {
  const z = HULL.h, out: P = [...hull.wing("plain")];
  out.push(box("dark", 0.94, 0.06, 0.72, 0, F - 0.04, 0), ...[-1, 1].flatMap((k) => [box("seaD", 0.07, 0.27, 0.7, k * 0.55, F - 0.15, 0), ...[0.12, 0.5].map((v) => box("salt", 0.085, 0.26, 0.05, k * 0.55, F - 0.15, v))]), box("drift", 1.3, 0.14, 0.1, 0, F - 0.05, 0.72));
  out.push(...boat(0, -1.46, -1.02, 0.09, 0.34), rod([-0.42, -1.36, 0.05], [0.42, -1.36, 0.05], 0.05, 0.05, "driftB", 8));
  out.push(...netLoft(0, 0, 3.05, 0.72), ...buoy(0.92, z - 0.36), ...pennant(0, -0.4, 3.05 + 0.58, 0.45, "driftB", "sea"));
  return out;
}
/** A tall tarred net loft: narrow, boarded, a steep roof of its own. */
function netLoft(x: number, y: number, h: number, w: number): P {
  const out: P = [box("stoneB", w + 0.1, w + 0.1, 0.18, x, y, 0), box("tar", w, w, h, x, y, 0), ...range(Math.round(h / 0.22)).map((i) => box("dark", w + 0.015, w + 0.015, 0.018, x, y, 0.3 + i * 0.22)),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("drift", 0.07, 0.07, h, x + i * w / 2, y + j * w / 2, 0))];
  out.push(box("salt", w * 0.4, 0.03, 0.3, x, y - w / 2 - 0.005, h - 0.5), box("seaD", w * 0.3, 0.02, 0.24, x, y - w / 2 - 0.025, h - 0.47));
  const e = w / 2 + 0.08, top = h + w * 0.8;
  for (const k of [-1, 1]) out.push(...face(k < 0 ? "sea" : "seaB", [[x + k * e, y - e, h - 0.04], [x + k * e, y + e, h - 0.04], [x, y + e, top], [x, y - e, top]], 0.05), ...face("tar", [[x - w / 2, y + k * w / 2, h - 0.02], [x + w / 2, y + k * w / 2, h - 0.02], [x, y + k * w / 2, top - 0.1]]),
    rod([x - e, y + k * e, h - 0.03], [x, y + k * e, top + 0.02], 0.03, 0.03, "salt", 4), rod([x + e, y + k * e, h - 0.03], [x, y + k * e, top + 0.02], 0.03, 0.03, "salt", 4));
  out.push(rod([x, y - e, top + 0.02], [x, y + e, top + 0.02], 0.035, 0.035, "salt", 5));
  return out;
}
/** The bend: three tall net lofts round the outer corner, the fish drying on their fronts. */
function lofts(): P {
  const out: P = [...hull.bend(), ...netLoft(-1, -1, 2.7, 0.72), ...netLoft(0, -1, 1.85, 0.6), ...netLoft(-1, 0, 1.55, 0.6)];
  for (const [x, y, w, z] of [[-1, -1, 0.72, 1.55], [0, -1, 0.6, 0.95]]) out.push(rod([x - w / 2, y - w / 2 - 0.04, z], [x + w / 2, y - w / 2 - 0.04, z], 0.01, 0.01, "rope", 4), ...range(4).flatMap((i) => fish(x - w * 0.34 + i * w * 0.23, y - w / 2 - 0.06, z - 0.16)));
  return out;
}
/** The T: the great mast with its crow's nest and furled sails, on a round house of its own. */
function mast(): P {
  const z = hull.top - 0.3, out: P = [...hull.fork()];
  out.push(cyl("driftB", 0.44, 0.9, 0, 0, z, 10), ...[0.14, 0.76].map((v) => cyl("tar", 0.455, 0.06, 0, 0, z + v, 10)), ...range(3).map((i) => box("flameB", 0.13, 0.04, 0.2, -0.22 + i * 0.22, -0.43 + Math.abs(i - 1) * 0.06, z + 0.38, (i - 1) * 0.5)),
    ...cone(["sea", "seaB"], 0, 0, z + 0.9, 0.46, 0.55, 10, "salt"), rod([0, 0, z + 1.2], [0, 0, 4.5], 0.08, 0.045, "drift", 8));
  for (const [v, w] of [[3.15, 0.46], [3.95, 0.36]]) out.push(rod([-w, 0, v], [w, 0, v], 0.035, 0.035, "driftB", 6), rod([-w + 0.04, -0.06, v - 0.09], [w - 0.04, -0.06, v - 0.09], 0.09, 0.09, "salt", 8), ...[-0.6, 0, 0.6].map((k) => rod([k * w, -0.07, v - 0.19], [k * w, -0.05, v + 0.03], 0.016, 0.016, "rope", 4)));
  out.push(cyl("driftB", 0.19, 0.2, 0, 0, 3.45, 9, 0.24), cyl("iron", 0.245, 0.025, 0, 0, 3.62, 9), ...[-1, 1].flatMap((k) => [rod([k * 0.45, 0, 3.15], [0, 0, 4.4], 0.007, 0.007, "rope", 4), rod([0, k * 0.45, z + 0.95], [0, 0, 3.45], 0.007, 0.007, "rope", 4)]), ...pennant(0, 0, 4.45, 0.35, "driftB", "cloth"));
  return out;
}

export const COAST_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    saltworks: { kind: "csalt", head: "cboil", bend: "cpump", fork: "clight", name: "La saunerie", looks: ["aux lucarnes", "au lanterneau", "à la cheminée"] },
    saltloft: { kind: "cloft", head: "cwharf", bend: "csilo", fork: "cweigh", name: "Le grenier à sel", looks: ["aux lucarnes", "à la girouette", "au lanterneau"] },
    saltyard: { kind: "chull", head: "cslip", bend: "cnets", fork: "cmast", name: "Le chantier de bois flotté", looks: ["à la verrière", "à la quille", "à la cheminée"] },
  },
  names: {
    csalt: "Saunerie", cboil: "Chaufferie aux poêles", cpump: "Moulin à saumure", clight: "Phare des sauniers",
    cloft: "Grenier à sel", cwharf: "Quai au palan", csilo: "Silo à sel", cweigh: "Tour du poids",
    chull: "Halle à coque renversée", cslip: "Cale et sa barque", cnets: "Séchoirs à filets", cmast: "Grand mât de vigie",
  },
  own: { csalt: saltParts, cloft: loftParts, chull: hullParts },
  joined: {
    cboil: { Head: boiler }, cpump: { Turn: pump }, clight: { Fork: light },
    cwharf: { Head: wharf }, csilo: { Turn: silo }, cweigh: { Fork: weigh },
    cslip: { Head: slip }, cnets: { Turn: lofts }, cmast: { Fork: mast },
  },
};
