/**
 * The trapper's house (kind trapper): stretched pelts on frames and a wicker trap in its stall, pale pelts hanging
 * in the bay, a small pelt on a frame on the wall, a pelt on a frame on the mast.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp.ts";
import { turnPrim } from "../../parts.ts";
import { box, moved, turned } from "../hameauOutils.ts";
import { awning } from "../slimHouse.ts";
import { bar, plate, roundel } from "../slimParts.ts";
import { fringe, ragged } from "../slimRoofs.ts";
import { bay, blade, floor, hash, type HarvestTrade, logWall, mast } from "./common.ts";

/** A point of the sign's plane (u to the right, z up), in world space. */
const at = (u: number, z: number): [number, number, number] => [u * Math.SQRT1_2, -u * Math.SQRT1_2, z];

/** A hide laced inside a square frame, standing, facing north and south. */
function stretched(x: number, y: number, w: number, h: number, role: string): Primitive[] {
  const a = x - w / 2, b = x + w / 2, out: Primitive[] = [];
  for (const px of [a, b]) out.push(rod([px, y, 0], [px, y, h + 0.1], 0.022, 0.018, "polePale", 6));
  for (const z of [0.1, h + 0.05]) out.push(rod([a - 0.04, y, z], [b + 0.04, y, z], 0.018, 0.018, "polePale", 5));
  out.push(box(role, w * 0.7, 0.026, (h - 0.05) * 0.78, x, y, 0.18), box(role, w * 0.86, 0.022, 0.05, x, y, 0.17), box(role, w * 0.86, 0.022, 0.05, x, y, h * 0.93));
  out.push(box("hideSpot", w * 0.22, 0.032, h * 0.3, x + w * 0.05, y, 0.1 + h * 0.3));
  return out;
}

/** A wicker trap: a long basket of hoops and rods, its mouth open. */
function trap(x: number, y: number, a: number): Primitive[] {
  const out: Primitive[] = [];
  const hoop = (px: number, r: number) => {
    for (let i = 0; i < 8; i++) {
      const p = (i / 8) * Math.PI * 2, q = ((i + 1) / 8) * Math.PI * 2;
      out.push(rod([px, Math.cos(p) * r, r + Math.sin(p) * r], [px, Math.cos(q) * r, r + Math.sin(q) * r], 0.012, 0.012, "wickerDark", 4));
    }
  };
  [[-0.16, 0.11], [-0.02, 0.1], [0.11, 0.07]].forEach(([px, r]) => hoop(px, r));
  for (let i = 0; i < 7; i++) {
    const p = (i / 7) * Math.PI * 2;
    out.push(rod([-0.16, Math.cos(p) * 0.11, 0.11 + Math.sin(p) * 0.11], [0.2, 0, 0.07], 0.009, 0.009, "wicker", 4));
  }
  return moved(turned(out, a), x, y);
}

export const TRAPPER: HarvestTrade = {
  kind: "trapper",
  palette: {
    roof_trapper: "#332c27", furDB: "#2b2420",
    pelt: "#b8976c", peltB: "#a4824f", peltPale: "#e6d6b4", hideSpot: "#d9c7a0",
    wicker: "#9a7544", wickerDark: "#735431",
    trodden: "#8a7456", pole: "#8a6b47",
    furGrey: "#85807a", furGreyB: "#75706a", furDark: "#4d4845", furPale: "#cabda3", furCream: "#dccfb4", stake: "#a08661", stakeDark: "#6a553c", earthTrap: "#8a7350", wolfEye: "#f0b429", wolfNose: "#221d1b", wolfMouth: "#8d3a34",
  },
  stripe: "furDB",
  wall: logWall,
  goods: (rng) => {
    const out: Primitive[] = [rod([-0.4, -0.5, 0.6], [0.4, -0.5, 0.6], 0.008, 0.008, "rope", 4)];
    // pelts hanging from the rope by their hind legs
    [-0.27, 0, 0.27].forEach((x, i) => {
      const role = i === 1 ? "peltB" : "pelt", h = 0.24 + rng() * 0.05, y = -0.51;
      out.push(box(role, 0.14, 0.035, h, x, y, 0.56 - h), box(role, 0.2, 0.03, 0.06, x, y, 0.56 - h));
      for (const d of [-0.05, 0.05]) out.push(box(role, 0.035, 0.03, 0.09, x + d, y, 0.54));
      out.push(box(role, 0.07, 0.035, 0.08, x, y, 0.5 - h), box("hideSpot", 0.05, 0.045, h * 0.6, x, y, 0.6 - h));
    });
    return out;
  },
  mark: () => [
    // a small pelt on a tiny frame: two posts, a bar, the hide between them
    rod([0.2, -0.55, 0.76], [0.2, -0.55, 0.98], 0.012, 0.01, "polePale", 4),
    rod([0.4, -0.55, 0.76], [0.4, -0.55, 0.98], 0.012, 0.01, "polePale", 4),
    rod([0.17, -0.55, 0.96], [0.43, -0.55, 0.96], 0.01, 0.01, "polePale", 4),
    box("pelt", 0.18, 0.02, 0.16, 0.3, -0.55, 0.86),
  ],
  works: (rng) => [
    floor("trodden"),
    // two hides stretched on their frames, the trap on the ground, a pelt beside it
    ...stretched(-0.23, -0.52, 0.34, 0.46, "pelt"), ...stretched(0.22, -0.48, 0.3, 0.4, "peltB"),
    ...trap(0.14, -0.64, 0.15), rock("pelt", -0.24, -0.65, 0.035, 0.13, 0.05, 0.022, rng, 0.3),
  ],
  emblem: () => [
    ...mast(),
    // a great pelt spread out: the head, the body, the four legs and the tail
    blade("peltPale", 0.095, [[-0.14, 2.38], [0.14, 2.38], [0.19, 2.2], [0.13, 1.99], [-0.13, 1.99], [-0.19, 2.2]]),
    blade("peltPale", 0.09, [[-0.07, 2.52], [0.07, 2.52], [0.09, 2.37], [-0.09, 2.37]]),
    ...[-1, 1].flatMap((s) => [
      rod(at(0.1 * s, 2.3), at(0.33 * s, 2.45), 0.055, 0.035, "peltPale", 5),
      rod(at(0.1 * s, 2.06), at(0.32 * s, 1.9), 0.055, 0.035, "peltPale", 5),
    ]),
    rod(at(0, 2.0), at(0, 1.82), 0.04, 0.015, "pelt", 5),
    blade("pelt", 0.11, [[-0.08, 2.32], [0.08, 2.32], [0.05, 2.08], [-0.05, 2.08]]),
  ],
  own: {
    // a tent of grey and cream furs over a fence of stakes; its end is open, hung with pelts, a wolf howls at its point
    end: "gable",
    look: {
      base: "furGrey",
      cover: (t) => [
        ...ragged(t, ["furGrey", "furGreyB"], -0.05, 0.32, 0.065, 7, 0.09), ...ragged(t, ["furPale", "furCream"], 0.32, 0.64, 0.05, 7, 0.1), ...ragged(t, ["furGreyB", "furGrey"], 0.68, 1, 0.035, 7, 0.09),
        ...fringe(t, ["furCream", "furGrey", "furPale"], 13, 0.24),
      ],
      trim: { band: "furDark", gutter: "furPale", ridge: "furCream", thick: 0.07 },
      gable: { role: "furDark", y: -0.05 },
    },
    wall: (how) => [
      ...stakes(), ...(how === "door" ? [box("stakeDark", 0.5, 0.06, 0.88, 0, -0.51, 0), box("furDark", 0.4, 0.05, 0.82, 0, -0.53, 0), plate("furCream", 0.04, [[-0.2, 0.1], [-0.2, 0.82], [0.02, 0.82], [-0.08, 0.1]], -0.565)] : how === "window" ? pelt(0, 0.86, 0.9, -0.53, "furCream", "furGrey") : pelt(0, 0.86, 0.8, -0.53, "pelt", "hideSpot")),
    ],
    mark: () => [],
    open: (rng) => [...bay("stake", "stakeDark"), ...TRAPPER.goods(rng)],
    stall: (rng) => [...bay("stake", "stakeDark"), ...TRAPPER.works(rng), ...awning(["furGrey", "furCream"])],
    corner: () => [rod([-0.46, -0.46, 0], [-0.46, -0.46, 1.03], 0.085, 0.07, "stakeDark", 7)],
    head: (cell, rng) => {
      const m = cell === 0 ? 1 : -1, out: Primitive[] = [
        box("earthTrap", 1.04, 1, 0.025, -0.02 * m, -0.04, 0), ...stakes().map((p) => ({ ...p, pos: [p.pos![0], p.pos![1] + 0.8, p.pos![2]] as [number, number, number] })),
        ...[[-0.46, -0.46], [-0.46, 0.34], [0.44, -0.46]].map(([x, y]) => rod([x * m, y, 0], [x * m, y, 1.03], 0.06, 0.05, "stakeDark", 7)), rod([-0.5, -0.3, 0.95], [0.5, -0.3, 0.95], 0.025, 0.025, "stake", 6), rod([-0.5, 0.1, 0.95], [0.5, 0.1, 0.95], 0.025, 0.025, "stake", 6),
        ...pelt(-0.16 * m, 0.94, 1.15, -0.3, "furGrey", "furPale"), ...pelt(0.2 * m, 0.94, 1.1, -0.29, "pelt", "hideSpot"), ...pelt(-0.05 * m, 0.94, 1.2, 0.1, "furCream", "furPale"), ...pelt(0.3 * m, 0.94, 1.1, 0.1, "peltB", "hideSpot"),
      ];
      // a cage of withies in front of one half, two traps before the other
      if (cell) return [...out, ...cage(0.12, -0.6)];
      return [...out, ...trap(0.16, -0.62, 0.2), rock("furCream", -0.2, -0.56, 0.04, 0.16, 0.1, 0.035, rng, 0.25)];
    },
    front: (tail) => [
      bar("stake", 0.08, [-1.02, 1.16], [0.24, 2.3], 0.08, -0.66), bar("stake", 0.08, [-0.24, 2.3], [1.02, 1.16], 0.08, -0.6), box("stakeDark", 2.08, 0.09, 0.09, 0, -0.48, 1.03),
      ...(tail ? pelt(0, 1.72, 1.25, -0.2, "furCream", "furPale") : [
        // tails hung in the open gable
        box("stake", 0.95, 0.06, 0.06, 0, -0.44, 1.52), ...[-0.32, -0.12, 0.1, 0.3].flatMap((x, i) => [plate(i % 2 ? "furCream" : "furGrey", 0.09, [[x - 0.03, 1.52], [x + 0.03, 1.52], [x + 0.07, 1.28], [x, 1.14], [x - 0.07, 1.28]], -0.44), plate("furDark", 0.1, [[x - 0.045, 1.22], [x + 0.045, 1.22], [x, 1.13]], -0.44)]),
      ]),
    ],
    // a great skin laced in its frame, along the side
    feature: () => {
      const y = -0.68, z = 0.55, out: Primitive[] = [
        ...[-0.4, 0.4].map((x) => rod([x * 1.05, y - 0.04, 0], [x, y + 0.04, 1.12], 0.034, 0.028, "stake", 6)), ...[0.1, 1.02].map((h) => rod([-0.48, y, h], [0.48, y, h], 0.028, 0.028, "stake", 6)),
        plate("furCream", 0.045, [[-0.3, 0.2], [-0.24, 0.5], [-0.32, 0.86], [-0.1, 0.9], [0, 0.98], [0.1, 0.9], [0.32, 0.86], [0.24, 0.5], [0.3, 0.2], [0, 0.14]].filter((_, i) => i !== 1 && i !== 7) as [number, number][], y),
        plate("pelt", 0.06, [[-0.14, 0.32], [-0.17, 0.6], [0, 0.82], [0.17, 0.6], [0.14, 0.32]], y),
      ];
      for (const [x, h] of [[-0.3, 0.24], [0.3, 0.24], [-0.31, 0.82], [0.31, 0.82], [-0.3, z], [0.3, z]]) out.push(bar("rope", 0.02, x < 0 ? [-0.41, h + (h - z) * 0.3] : [x, h], x < 0 ? [x, h] : [0.41, h + (h - z) * 0.3], 0.02, y));
      return out.map((p) => turnPrim(p, 3));
    },
    tipAt: [0.55, -0.12],
    tip: () => [
      // the ruff and the chest, the head thrown back, the open jaws
      plate("furDark", 0.42, [[-0.22, -0.16], [-0.25, 0.06], [0.36, 0.06], [0.38, -0.16]]),
      plate("furGrey", 0.36, [[-0.2, -0.05], [-0.24, 0.2], [-0.14, 0.52], [0.16, 0.6], [0.3, 0.3], [0.36, -0.05]]), plate("furCream", 0.38, [[-0.25, -0.05], [-0.29, 0.16], [-0.19, 0.46], [-0.06, 0.36], [-0.08, -0.05]]),
      plate("furDark", 0.3, [[0.1, 0.56], [0.2, 0.6], [0.4, 0.28], [0.44, -0.02], [0.3, 0.1]]),
      plate("furGrey", 0.3, [[-0.2, 0.52], [-0.18, 0.74], [-0.02, 0.84], [0.17, 0.72], [0.18, 0.5], [-0.05, 0.4]]),
      plate("furGrey", 0.18, [[-0.2, 0.68], [-0.37, 1.04], [-0.25, 1.1], [0.0, 0.82]]), plate("furCream", 0.15, [[-0.22, 0.48], [-0.47, 0.74], [-0.42, 0.83], [-0.17, 0.64]]), plate("wolfMouth", 0.12, [[-0.17, 0.6], [-0.36, 0.84], [-0.26, 0.9], [-0.12, 0.72]]),
      plate("wolfNose", 0.12, [[-0.39, 1.02], [-0.38, 1.11], [-0.27, 1.14], [-0.26, 1.06]]), ...[[-0.31, 0.93], [-0.4, 0.8]].map(([x, z]) => bar("bone", 0.13, [x, z], [x + (z > 0.9 ? -0.05 : 0.02), z + (z > 0.9 ? -0.05 : 0.07)], 0.03)),
      ...[-0.1, 0.1].map((y) => plate("furDark", 0.07, [[0.02, 0.8], [0.27, 1.0], [0.17, 0.66]], y)), roundel("wolfEye", 0.315, -0.09, 0.73, 0.035, 0, 7),
    ],
  },
};

/** A fence of split stakes along N, two withies across it. */
function stakes(): Primitive[] {
  return [
    box("stakeDark", 1, 0.06, 1, 0, -0.42, 0), ...Array.from({ length: 8 }, (_, i) => rod([-0.4375 + i * 0.125, -0.455, 0], [-0.4375 + i * 0.125, -0.455, 0.94 + hash(i, 2) * 0.07], 0.064, 0.056, i % 3 ? "stake" : "logA", 6)),
    ...[0.24, 0.76].map((z) => box("rope", 1, 0.03, 0.035, 0, -0.515, z)),
  ];
}
/** A pelt hung by its hind legs from (x, z), `k` times its size, in the plane (x, z). */
function pelt(x: number, z: number, k: number, y: number, role: string, belly: string): Primitive[] {
  const P = (...uv: [number, number][]) => uv.map(([u, v]) => [x + u * k, z + v * k] as [number, number]);
  return [
    plate(role, 0.045, P([-0.12, -0.42], [-0.1, -0.12], [0.1, -0.12], [0.12, -0.42], [0, -0.5]), y), plate(role, 0.04, P([-0.14, -0.02], [-0.07, 0], [0.0, -0.16], [-0.1, -0.18]), y), plate(role, 0.04, P([0.0, -0.16], [0.07, 0], [0.14, -0.02], [0.1, -0.18]), y),
    plate(role, 0.04, P([-0.2, -0.47], [-0.19, -0.38], [-0.08, -0.34], [-0.08, -0.44]), y), plate(role, 0.04, P([0.08, -0.34], [0.19, -0.38], [0.2, -0.47], [0.08, -0.44]), y),
    plate(role, 0.05, P([-0.06, -0.56], [-0.05, -0.46], [0.05, -0.46], [0.06, -0.56], [0, -0.62]), y), plate(belly, 0.055, P([-0.055, -0.4], [-0.05, -0.17], [0.05, -0.17], [0.055, -0.4]), y),
  ];
}
/** A cage of withies. */
const cage = (x: number, y: number): Primitive[] => [
  ...[0, 0.26].map((z) => box("stakeDark", 0.4, 0.24, 0.03, x, y, z)), box("wPit", 0.3, 0.14, 0.23, x, y, 0.03), ...[-0.18, -0.108, -0.036, 0.036, 0.108, 0.18].flatMap((d) => [-0.105, 0.105].map((e) => box("wicker", 0.025, 0.025, 0.24, x + d, y + e, 0.02))),
  ...[-0.05, 0.05].flatMap((e) => [-0.185, 0.185].map((d) => box("wicker", 0.025, 0.025, 0.24, x + d, y + e, 0.02))),
];
