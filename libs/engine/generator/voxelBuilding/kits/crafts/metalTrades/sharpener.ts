/**
 * The sharpener of age 3 (kind sharp3): the cut stone and the arched bays of the town's workshops, a timber framed
 * storey, a roof of steel blue slates under a lit lantern, axes and scythes all along the walls, a water wheel and its
 * trough on the side, a huge grindstone over the timber gable with an axe on its rim.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { turnPrim } from "../../../model/parts.ts";
import { wheel as waterWheel } from "../../forged/forgedParts.ts";
import { box } from "../../drawing/hameauOutils.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { fringe, ragged, ribs, rows } from "../../houses/slimRoofs.ts";
import { arc, hash, tilted } from "../../harvest/trades/logWalls.ts";
import type { AtelierTrade } from "../trades/walls.ts";
import { bigStack, FLOOR, groundFloor, marquee, quoins } from "../trades/industry.ts";

const EAVE_Z = 1.5;

/** A felling axe hung head up at (x, z), `h` long, its blade to the side `s`. */
const axe = (x: number, z: number, h: number, y: number, s: number): Primitive[] => {
  const top = z + h;
  return [
    bar("shHaft", 0.04, [x, z], [x, top], 0.035, y), bar("shRed", 0.046, [x, z], [x, z + h * 0.18], 0.045, y),
    plate("shIron", 0.05, [[x - 0.035, top - 0.11], [x - 0.035, top], [x + 0.035, top], [x + 0.035, top - 0.11]], y - 0.012),
    s > 0 ? plate("shSteel", 0.035, [[x + 0.035, top - 0.09], [x + 0.035, top - 0.02], [x + 0.13, top + 0.04], [x + 0.13, top - 0.15]], y - 0.012)
      : plate("shSteel", 0.035, [[x - 0.13, top - 0.15], [x - 0.13, top + 0.04], [x - 0.035, top - 0.02], [x - 0.035, top - 0.09]], y - 0.012),
  ];
};

/** A scythe: a long snath from (x, z) up to (x + dx, z + h), its curved blade at the top, back toward -dx. */
const scythe = (x: number, z: number, dx: number, h: number, y: number): Primitive[] => {
  const s = Math.sign(dx) || 1, tx = x + dx, tz = z + h, r = h * 0.42;
  return [
    bar("shHaft", 0.035, [x, z], [tx, tz], 0.032, y),
    ...(s > 0 ? arc("shSteel", 0.03, [tx - 0.04, tz - r], r, Math.PI * 0.47, Math.PI * 0.93, 0.09, 0.012, y - 0.015, 6)
      : arc("shSteel", 0.03, [tx + 0.04, tz - r], r, Math.PI * 0.53, Math.PI * 0.07, 0.09, 0.012, y - 0.015, 6)),
  ];
};

/** A grindstone on its axle, facing the front: its stone, the worn face, the iron hub. */
const stone = (x: number, z: number, r: number, y: number, t: number): Primitive[] => [
  roundel("shStoneB", t, x, z, r, y, 16), roundel("shStone", t + 0.03, x, z, r * 0.9, y, 16), roundel("shStoneB", t + 0.045, x, z, r * 0.56, y, 14),
  roundel("shStoneHi", t + 0.06, x, z, r * 0.49, y, 14), roundel("wIron", t + 0.12, x, z, r * 0.2, y, 8), roundel("shSteel", t + 0.15, x, z, r * 0.08, y, 6),
];

/** A trough of cut stone full of water. */
const trough = (x: number, y: number, w: number, d: number, h: number): Primitive[] => [
  box("cut", w, d, h, x, y, 0), box("shWater", w - 0.07, d - 0.07, 0.012, x, y, h),
  ...[-1, 1].flatMap((s) => [box("cutTop", w + 0.02, 0.045, 0.05, x, y + s * (d / 2 - 0.02), h), box("cutTop", 0.045, d - 0.07, 0.05, x + s * (w / 2 - 0.02), y, h)]),
];

/** A star of sparks thrown from (x, z) toward `a` (radians, 0 to the right). */
const sparks = (x: number, z: number, a: number, y: number, k = 1): Primitive[] =>
  Array.from({ length: 11 }, (_, i) => {
    const b = a + (hash(i, 7) - 0.5) * 1.5, from = (0.05 + hash(i, 3) * 0.2) * k, to = from + (0.08 + hash(i, 5) * 0.13) * k;
    return bar(i % 3 ? "shSpark" : "wGlow", 0.035, [x + Math.cos(b) * from, z + Math.sin(b) * from], [x + Math.cos(b) * to, z + Math.sin(b) * to], 0.035 * k, y + (hash(i, 9) - 0.5) * 0.12);
  });

/** A window of small panes in the timber storey. */
const casement = (x: number, z: number): Primitive[] => [
  box("beamDark", 0.25, 0.05, 0.3, x, -0.51, z), box("shLit", 0.19, 0.03, 0.24, x, -0.535, z + 0.03),
  box("beamDark", 0.022, 0.03, 0.24, x, -0.55, z + 0.03), box("beamDark", 0.19, 0.03, 0.022, x, -0.55, z + 0.15), box("cutTop", 0.3, 0.12, 0.035, x, -0.52, z - 0.035),
];

/** The treadle grindstone of the yard, over its water, and the sparks of the blade on it. */
const treadle = (x: number): Primitive[] => [
  ...trough(x, -0.64, 0.36, 0.2, 0.12), ...stone(x, 0.3, 0.2, -0.64, 0.07),
  ...[-0.2, 0.2].map((d) => bar("beamDark", 0.06, [x + d, 0], [x, 0.3], 0.04, -0.71)),
  ...sparks(x + 0.17, 0.4, 0.5, -0.7, 0.65),
];

export const SHARPENER: AtelierTrade = {
  kind: "sharp3",
  group: "iron3",
  palette: {
    tint_sharp3: "#4d6c8c", shSlate: "#4a6078", shSlateA: "#5d758f", shSlateB: "#3d516a", shSlateLine: "#2c3a4d",
    shHaft: "#c99a62", shRed: "#a8402f", shIron: "#4d5660", shSteel: "#d3dee6", shStone: "#d2c3a0", shStoneB: "#9e8f6f", shStoneHi: "#e8dcbc",
    shWater: "#58a8cc", shSpark: "#ffd84a", shLit: "#ffc76a",
  },
  // a rack of axes over a trough in the bay
  goods: () => [
    box("beamDark", 0.62, 0.04, 0.035, 0, -0.55, 0.56), ...[-0.22, -0.07, 0.08, 0.22].flatMap((x, i) => axe(x, 0.24, 0.36, -0.565, i < 2 ? -1 : 1)),
    ...trough(0, -0.62, 0.56, 0.2, 0.15),
  ],
  works: () => [
    ...treadle(-0.2),
    // the blades done, leaning on their rail
    box("beamDark", 0.34, 0.04, 0.035, 0.25, -0.6, 0.36), ...[0.09, 0.41].map((x) => box("beamDark", 0.035, 0.05, 0.4, x, -0.6, 0)),
    ...[0.15, 0.27, 0.39].flatMap((x) => axe(x, 0.03, 0.4, -0.64, 1)),
  ],
  own: {
    end: "gable",
    look: {
      base: "shSlate",
      cover: (t) => [
        ...ragged(t, ["shSlateA", "shSlate", "shSlateB"], 0.02, 0.45, 0.03, 7, 0.015), ...ragged(t, ["shSlate", "shSlateA"], 0.52, 0.96, 0.022, 7, 0.015),
        ...rows(t, "shSlateLine", [0.24, 0.49, 0.74], 0.04, 0.035), ...ribs(t, "shSlateLine", 2, 0.02, 0.04), ...fringe(t, ["shSlateLine", "shSlateB"], 8, 0.04),
      ],
      trim: { band: "beamDark", gutter: "shSlateLine", ridge: "shSlateLine" },
      gable: { role: "plaster", y: -0.47 },
      lantern: ["shLit", "beamDark", "shSlate"],
    },
    // the town's ground floor: cut stone, arches; tools hung on the blind ones
    wall: (how) => [...groundFloor("cut", how === "blank" ? "window" : how), ...(how === "door" ? [...axe(-0.31, 0.3, 0.38, -0.6, -1), ...axe(0.31, 0.3, 0.38, -0.6, 1)] : how === "window" ? [...scythe(-0.43, 0.1, 0.22, 0.6, -0.61), ...scythe(0.43, 0.1, -0.22, 0.6, -0.625)] : [])],
    // the timber framed storey: posts, braces, a lit casement, the rail of tools between them
    upper: (how) => [
      box("plaster", 1, 0.09, EAVE_Z - FLOOR + 0.02, 0, -0.45, FLOOR - 0.02), box("beamDark", 1.02, 0.12, 0.08, 0, -0.48, FLOOR), box("beamDark", 1.02, 0.12, 0.08, 0, -0.48, EAVE_Z - 0.08),
      ...[-0.46, -0.16, 0.16, 0.46].map((x) => box("beamDark", 0.065, 0.1, EAVE_Z - FLOOR, x, -0.48, FLOOR)),
      ...(how === "blank" ? [] : casement(0, FLOOR + 0.17)),
      ...[-0.31, 0.31].flatMap((x) => axe(x, FLOOR + 0.1, 0.42, -0.53, Math.sign(x))),
      ...(how === "blank" ? [...scythe(-0.11, FLOOR + 0.1, 0.2, 0.44, -0.53), ...scythe(0.11, FLOOR + 0.1, -0.2, 0.44, -0.545)] : []),
    ],
    open: (rng) => groundFloor("cut", "bay", SHARPENER.goods(rng)),
    stall: (rng) => [...groundFloor("cut", "bay"), box("trodden", 0.94, 0.3, 0.02, 0, -0.62, 0), ...SHARPENER.works(rng), ...marquee("tint_sharp3")],
    corner: () => quoins("cut", "cutTop", EAVE_Z),
    // the timber gable over the front: its frame, crossed scythes under the peak, axes on each side
    front: (tail) => {
      const y = -0.55, z = EAVE_Z;
      const out: Primitive[] = [
        plate("plaster", 0.12, [[-1.08, z], [-0.66, z + 0.62], [0.66, z + 0.62], [1.08, z]], y),
        box("beamDark", 2.18, 0.17, 0.1, 0, y, z - 0.04), box("beamDark", 1.38, 0.17, 0.08, 0, y, z + 0.6), box("cutTop", 1.46, 0.24, 0.05, 0, y, z + 0.67),
        bar("beamDark", 0.17, [-1.08, z + 0.03], [-0.66, z + 0.64], 0.09, y), bar("beamDark", 0.17, [0.66, z + 0.64], [1.08, z + 0.03], 0.09, y),
        ...[-0.47, 0.47].map((x) => box("beamDark", 0.07, 0.15, 0.58, x, y, z + 0.04)),
      ];
      for (const x of [-0.66, 0.66]) out.push(...axe(x, z + 0.11, 0.42, y - 0.1, Math.sign(x)));
      out.push(...scythe(-0.3, z + 0.08, 0.56, 0.5, y - 0.09), ...scythe(0.3, z + 0.08, -0.56, 0.5, y - 0.115));
      if (!tail) out.push(box("cut", 2.2, 0.2, 0.05, 0, y, z - 0.09));
      return out;
    },
    feature: (rng) => [
      // the water wheel that turns the stones, over its trough, against the side wall; the stove's stack over it
      ...trough(-0.66, 0.02, 0.26, 0.78, 0.2),
      ...[...waterWheel(0, -0.7, 0.66, 0.5, "wTimberHi", "woodDark", { thick: 0.12, spokes: 8 }), ...waterWheel(0, -0.56, 0.66, 0.5, "wTimberHi", "woodDark", { thick: 0.05, spokes: 0 }), ...stone(0, 0.66, 0.2, -0.74, 0.1)].map((p) => turnPrim(p, 3)),
      box("brickB", 0.3, 0.26, 0.24, -0.3, 0.3, 1.62), ...bigStack(-0.3, 0.3, 1.84, 0.8, 0.12, rng, false, 2),
    ],
    tipAt: [0.12, -0.35],
    tip: () => {
      // the great stone on its trestle over the gable, an axe laid on its rim, the sparks where they meet
      const r = 0.56, z = 0.62, at = tilted(-0.3, 0.08, z + r + 0.055, 1.3), P = (...uv: [number, number][]) => uv.map(([u, v]) => at(u, v));
      const out: Primitive[] = [];
      for (const y of [-0.2, 0.2]) {
        for (const s of [-1, 1]) out.push(bar("beamDark", 0.08, [s * 0.46, -0.3], [0, z], 0.11, y));
        out.push(bar("beamDark", 0.08, [-0.34, -0.1], [0.34, -0.1], 0.07, y));
      }
      out.push(...stone(0, z, r, 0, 0.22));
      out.push(bar("wIron", 0.05, [0, z], [0.22, z - 0.2], 0.055, -0.24), box("shHaft", 0.07, 0.14, 0.07, 0.22, -0.29, z - 0.235));
      out.push(
        bar("shHaft", 0.09, at(-0.66, 0.03), at(0.03, 0.03), 0.1), bar("shRed", 0.11, at(-0.68, 0.03), at(-0.46, 0.03), 0.125),
        plate("shIron", 0.14, P([-0.1, -0.05], [-0.1, 0.12], [0.11, 0.12], [0.11, -0.05])),
        plate("shIron", 0.09, P([0.11, -0.03], [0.11, 0.1], [0.25, 0.19], [0.25, -0.12])), plate("shSteel", 0.06, P([0.25, -0.12], [0.25, 0.19], [0.32, 0.22], [0.32, -0.15])),
        ...sparks(0.4, z + r - 0.05, 0.35, 0, 1.3),
      );
      return out;
    },
  },
};
