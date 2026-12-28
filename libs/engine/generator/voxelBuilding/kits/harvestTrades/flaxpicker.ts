/**
 * The flaxpicker's house: a drying rack hung with flax and clumps in flower in its stall, hanging flax in the
 * opening, a hank of flax with blue blooms on the wall, a big blue flower on the mast. The roof is in slimHouse.ts.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { box, cyl, type Rng } from "../hameauOutils.ts";
import { blade, floor, type HarvestTrade, logWall, mast } from "./common.ts";
import { bar, plate, roundel } from "../slimParts.ts";
import { fringe, NORMAL, ragged, surfaceZ } from "../slimRoofs.ts";

/** A bundle of flax hanging or lying from `at` along `dir`: pale stems tied, the blue flowers at the far end. */
function flax([x, y, z]: Vec3, [dx, dy, dz]: Vec3, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 5; i++) {
    const ox = (i - 2) * 0.022, oy = (rng() - 0.5) * 0.03, end: Vec3 = [x + dx + ox * 2.6, y + dy + oy * 2, Math.max(0.02, z + dz + (rng() - 0.5) * 0.05)];
    out.push(rod([x + ox * 0.4, y + oy * 0.4, z], end, 0.017, 0.022, i % 2 ? "linen" : "linenB", 5), rock("bloom", end[0], end[1], end[2], 0.04, 0.04, 0.038, rng, 0.2, 0));
  }
  out.push(rock("rope", x + dx * 0.25, y + dy * 0.25, z + dz * 0.25, 0.045, 0.035, 0.025, rng, 0.1, 0));
  return out;
}

/** Flax still standing: a clump of thin stems with their blue flowers. */
const flaxClump = (x: number, y: number, rng: Rng): Primitive[] =>
  Array.from({ length: 6 }, () => {
    const px = x + (rng() - 0.5) * 0.14, py = y + (rng() - 0.5) * 0.1, h = 0.18 + rng() * 0.1;
    return [rod([px, py, 0], [px, py, h], 0.008, 0.006, "stem", 4), rock("bloom", px, py, h, 0.028, 0.028, 0.022, rng, 0.2, 0)];
  }).flat();

/** A drying rack: two posts, a pole across, flax hung from it to dry. */
function rack(x: number, y: number, rng: Rng): Primitive[] {
  const h = 0.6, out: Primitive[] = [rod([x - 0.24, y, h], [x + 0.24, y, h], 0.016, 0.016, "polePale", 5)];
  for (const s of [-1, 1]) out.push(rod([x + s * 0.21, y, 0], [x + s * 0.21, y, h + 0.03], 0.022, 0.018, "pole", 6));
  for (const dx of [-0.14, 0, 0.14]) out.push(...flax([x + dx, y, h - 0.02], [0, 0.02, -0.42], rng));
  return out;
}

/** A basket of wicker, its rim and its bands. */
function basket(x: number, y: number, r: number, h: number, inside: string): Primitive[] {
  const out: Primitive[] = [cyl("wicker", r * 0.78, h, x, y, 0, 12, r), cyl(inside, r * 0.86, 0.02, x, y, h - 0.015, 12)];
  for (const [z, k] of [[h, 1.02], [h * 0.55, 0.93]] as const) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, b = ((i + 1) * Math.PI) / 6;
      out.push(rod([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z], [x + Math.cos(b) * r * k, y + Math.sin(b) * r * k, z], 0.022, 0.022, "wickerDark", 4));
    }
  }
  return out;
}

/** A blue flower on the mast: five petals and a dark centre, in the sign's plane. */
function flowerSign(cu: number, cz: number): Primitive[] {
  const out: Primitive[] = [];
  const rays: [number, number][] = [[0.45, 0.12], [0.2, 0.33], [0, 0.35], [-0.2, 0.33], [-0.45, 0.12]];
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5 + Math.PI / 2;
    out.push(blade("bloom", 0.085, rays.map(([d, r]) => [cu + Math.cos(a + d) * r, cz + Math.sin(a + d) * r] as [number, number])));
  }
  out.push(blade("bloomDark", 0.1, Array.from({ length: 8 }, (_, i) => {
    const t = -(i * Math.PI) / 4;
    return [cu + Math.cos(t) * 0.09, cz + Math.sin(t) * 0.09] as [number, number];
  })));
  return out;
}

/** The mark's own jitter is fixed: it is drawn the same every time. */
const still: Rng = () => 0.5;

/** A whitewashed wall along N on its rods, the wattle showing at the foot. */
const wattle = (): Primitive[] => [
  box("daub", 1, 0.09, 1, 0, -0.43, 0), ...[0.04, 0.12, 0.2, 0.28].map((z, i) => rod([-0.5, -0.475, z], [0.5, -0.475, z], 0.04, 0.04, i % 2 ? "daubB" : "polePale", 5)),
  ...[-0.33, 0, 0.33].map((x) => rod([x, -0.49, 0], [x, -0.48, 1], 0.026, 0.022, "bark", 5)), box("bark", 1, 0.05, 0.05, 0, -0.48, 0.94),
];

export const FLAXPICKER: HarvestTrade = {
  kind: "flaxpicker",
  palette: { thatchFlax: "#dcc88f", thatchFlaxB: "#bfa66c", thatchFlaxC: "#ecdcaa", daub: "#e7dcc0", daubB: "#cdbd98", trodden: "#a88f66", bloomPale: "#8ba0ea", flaxHeart: "#f3d65c",
    roof_flaxpicker: "#b8ad8c", flaxStrawB: "#b3a57f",
    bloom: "#6f86d8", bloomDark: "#4a5fae", stem: "#77913f", linen: "#cdbd8a", linenB: "#b4a672",
    retting: "#8b93a3", rope: "#cbb784", wicker: "#9a7544", wickerDark: "#735431", pole: "#8a6b47",
  },
  stripe: "flaxStrawB",
  wall: logWall,
  goods: (rng) => [
    // the bar of the opening with the flax hung from it
    rod([-0.42, -0.5, 0.6], [0.42, -0.5, 0.6], 0.018, 0.018, "polePale", 5),
    rod([-0.42, -0.5, 0], [-0.42, -0.5, 0.64], 0.026, 0.02, "pole", 6), rod([0.42, -0.5, 0], [0.42, -0.5, 0.64], 0.026, 0.02, "pole", 6),
    ...[-0.32, -0.12, 0.1, 0.3].flatMap((x) => flax([x, -0.5, 0.58], [0, 0.0, -0.36], rng)),
    ...flaxClump(0, -0.56, rng),
  ],
  mark: () => [
    // a small bar on the wall with a hank of flax hung from it, blue blooms at the ends
    rod([0.15, -0.55, 0.9], [0.45, -0.55, 0.9], 0.012, 0.012, "polePale", 5),
    box("pole", 0.04, 0.03, 0.04, 0.15, -0.55, 0.9),
    ...[0.2, 0.26, 0.32, 0.38, 0.42].flatMap((x) => [
      rod([x, -0.55, 0.9], [x + 0.01, -0.55, 0.8], 0.01, 0.008, x > 0.3 ? "linen" : "linenB", 4),
      rock("bloom", x + 0.01, -0.55, 0.78, 0.03, 0.03, 0.025, still, 0.2, 0),
    ]),
    rock("rope", 0.32, -0.55, 0.88, 0.04, 0.03, 0.02, still, 0.1, 0),
  ],
  works: (rng) => [
    floor("retting"),
    ...rack(-0.15, -0.53, rng),
    ...basket(0.27, -0.55, 0.13, 0.15, "flaxStrawB"),
    ...flaxClump(0.26, -0.54, rng), ...flaxClump(-0.3, -0.65, rng), ...flaxClump(0.04, -0.66, rng),
  ],
  emblem: () => [
    ...mast(),
    blade("stem", 0.02, [[-0.025, 2.1], [0.025, 2.1], [0.025, 1.95], [-0.025, 1.95]]),
    ...flowerSign(0, 2.27),
  ],
  own: {
    // pale thatch over whitewashed wattle; its end is an open porch where the flax dries, a great flower at its gable
    end: "gable",
    look: {
      base: "thatchFlax",
      cover: (t) => [...ragged(t, ["thatchFlaxB"], -0.02, 0.24, 0.05), ...ragged(t, ["thatchFlaxC", "thatchFlax"], 0.32, 0.6, 0.035), ...ragged(t, ["thatchFlaxC", "thatchFlaxB"], 0.72, 0.97, 0.03), ...fringe(t, ["thatchFlaxB", "thatchFlaxC"])],
      trim: { band: "bark", gutter: "polePale", ridge: "thatchFlaxB", thick: 0.06 },
      gable: { role: "daub", y: -0.3 },
    },
    wall: (how) => [
      ...wattle(),
      ...(how === "door" ? [box("bark", 0.46, 0.09, 0.84, 0, -0.5, 0), box("bloomDark", 0.35, 0.06, 0.76, 0, -0.53, 0), box("polePale", 0.35, 0.02, 0.05, 0, -0.565, 0.2), box("polePale", 0.35, 0.02, 0.05, 0, -0.565, 0.55)] : how === "window" ? [box("bark", 0.36, 0.08, 0.34, 0, -0.49, 0.4), box("glass", 0.26, 0.05, 0.24, 0, -0.52, 0.45), ...[-0.25, 0.25].map((x) => box("bloom", 0.13, 0.04, 0.34, x, -0.5, 0.4))] : []),
    ],
    open: (rng) => [
      box("daub", 1, 0.1, 0.32, 0, -0.44, 0.69), box("wPit", 0.86, 0.03, 0.72, 0, -0.32, 0), ...[-0.46, 0.46].map((x) => box("daub", 0.1, 0.1, 0.72, x, -0.44, 0)), box("bark", 1, 0.12, 0.07, 0, -0.46, 0.67), box("bark", 1, 0.05, 0.05, 0, -0.48, 0.94), ...[-0.42, 0.42].map((x) => box("bark", 0.05, 0.12, 0.7, x, -0.46, 0)),
      ...FLAXPICKER.goods(rng),
    ],
    corner: () => [rod([-0.46, -0.46, 0], [-0.46, -0.46, 1.02], 0.075, 0.065, "bark", 7)],
    head: (cell, rng) => {
      const m = cell === 0 ? 1 : -1, out: Primitive[] = [
        // the wall behind the porch, its posts, the beaten floor
        box("daub", 1, 0.08, 1, 0, 0.42, 0), box("trodden", 1.04, 1.0, 0.025, -0.02 * m, -0.04, 0),
        ...[[-0.46, -0.46], [-0.46, 0.36], [0.42, -0.46]].map(([x, y]) => rod([x * m, y, 0], [x * m, y, 1.02], 0.06, 0.05, "bark", 7)),
        ...[[-0.46, -0.46, 0.0], [0.42, -0.46, 0.0]].map(([x, y]) => rod([x * m, y, 0.72], [(x + (x < 0 ? 0.26 : -0.26)) * m, y, 1.0], 0.03, 0.03, "bark", 5)),
      ];
      // three poles across, the flax hung in curtains from them
      for (const y of [-0.34, -0.02, 0.26]) {
        out.push(rod([-0.5, y, 0.93], [0.5, y, 0.93], 0.02, 0.02, "polePale", 5));
        for (const x of y < -0.3 ? [-0.3, -0.08, 0.14, 0.34] : [-0.36, -0.12, 0.12, 0.36]) out.push(...flax([x, y, 0.92], [0, 0, y < -0.3 ? -0.4 : -0.55], rng));
      }
      if (cell === 0) out.push(...basket(-0.3, -0.62, 0.14, 0.17, "flaxStrawB"), ...flax([-0.42, -0.62, 0.2], [0.24, 0.02, 0.04], rng), ...flaxClump(0.1, -0.64, rng));
      else out.push(...flaxClump(0.3, -0.62, rng), ...flaxClump(0.42, -0.56, rng), ...flaxClump(-0.1, -0.64, rng));
      return out;
    },
    front: (tail) => {
      const out: Primitive[] = [box("bark", 2.1, 0.09, 0.1, 0, -0.5, 1.02)];
      if (tail) return out;
      // the crossed poles of the gable
      out.push(bar("bark", 0.06, [-0.72, 1.14], [0.05, 2.1], 0.07, -0.52), bar("bark", 0.06, [-0.05, 2.1], [0.72, 1.14], 0.07, -0.5), box("bark", 0.08, 0.07, 1.0, 0, -0.48, 1.1), box("bark", 1.0, 0.06, 0.07, 0, -0.47, 1.52));
      return out;
    },
    // a garland of blue flowers under the ridge
    top: (_cell, t) => {
      if (t.shape.notches.length || t.slopes.length !== 1) return [];
      const [nx, ny] = NORMAL[t.slopes[0]], at = (u: number, d: number): [number, number] => [nx * d - ny * u, ny * d + nx * u];
      return [-0.4, -0.2, 0, 0.2, 0.4].flatMap((u, i) => { const [x, y] = at(u, -0.18 + (i % 2) * 0.07); return [rock("bloom", x, y, surfaceZ(t, x, y) + 0.05, 0.065, 0.065, 0.05, still, 0.25, 0), rock("stem", x + 0.05, y + 0.05, surfaceZ(t, x, y) + 0.03, 0.05, 0.05, 0.03, still, 0.25, 0)]; });
    },
    tipAt: [0.5, -0.42],
    tip: () => [
      rod([0, 0, -0.4], [0, 0, 0.42], 0.045, 0.035, "stem", 6), plate("stem", 0.05, [[0.02, 0.02], [0.14, 0.2], [0.34, 0.22], [0.2, 0.06]]), plate("stem", 0.05, [[-0.34, 0.14], [-0.16, 0.14], [-0.02, -0.04], [-0.2, 0.0]]),
      ...[0, 1, 2, 3, 4].map((k) => { const a = Math.PI / 2 + k * 2 * Math.PI / 5; return roundel(k % 2 ? "bloom" : "bloomPale", 0.13 + (k % 2) * 0.02, Math.cos(a) * 0.19, 0.48 + Math.sin(a) * 0.19, 0.165, 0, 9); }),
      roundel("bloomDark", 0.2, 0, 0.48, 0.12, 0, 9), roundel("flaxHeart", 0.24, 0, 0.48, 0.06, 0, 8),
    ],
  },
};
