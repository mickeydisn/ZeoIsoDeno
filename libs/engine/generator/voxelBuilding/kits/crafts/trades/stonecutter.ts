/**
 * The stonecutter's house (kind stonecutter): thick ashlar under a terrace one works on, a derrick at its corner, a giant
 * mallet and chisel in a block on the front.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, cyl } from "../../drawing/hameauOutils.ts";
import { type AtelierTrade } from "./walls.ts";
import { plate } from "../../houses/slimParts.ts";
import { arch } from "./industry.ts";

/** A thick wall of great cut stones along N. */
const ashlar = (): Primitive[] => {
  const out: Primitive[] = [box("ashlarB", 1, 0.1, 1.01, 0, -0.43, 0)];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) { const a = Math.max(-0.5, -0.5 + i * 0.4 - (r % 2) * 0.2), b = Math.min(0.5, -0.1 + i * 0.4 - (r % 2) * 0.2); if (b - a > 0.05) out.push(box((r + i) % 3 ? "ashlar" : "ashlarTop", b - a - 0.022, 0.05, 0.23, (a + b) / 2, -0.47, 0.01 + r * 0.25)); }
  return out;
};

export const STONECUTTER: AtelierTrade = {
  kind: "stonecutter",
  group: "stone2",
  palette: { ashlar: "#c4b698", ashlarB: "#b3a485", ashlarTop: "#ddd1b4", awningSand: "#c78a4a", malletHead: "#a8622c", chiselSteel: "#59626b", chiselTip: "#e0b04a", tint_stonecutter: "#7b7570" },
  goods: () => [
    // a stack of squared blocks, two rows, with a mallet on top
    box("stonePale", 0.24, 0.2, 0.2, -0.26, -0.5, 0), box("stoneMid", 0.24, 0.2, 0.2, 0, -0.5, 0), box("stonePale", 0.24, 0.2, 0.2, 0.26, -0.5, 0),
    box("stoneMid", 0.22, 0.18, 0.18, -0.13, -0.5, 0.2), box("stonePale", 0.22, 0.18, 0.18, 0.13, -0.5, 0.2),
    box("wTimber", 0.12, 0.06, 0.06, -0.13, -0.5, 0.38),
  ],
  works: () => [
    // a dressing bench on its trestles, a block half cut, the chisel lying on it, the dust at the foot
    box("wTimber", 0.6, 0.22, 0.06, -0.05, -0.5, 0.3),
    box("woodDark", 0.06, 0.06, 0.3, -0.3, -0.5, 0), box("woodDark", 0.06, 0.06, 0.3, 0.2, -0.5, 0),
    box("stonePale", 0.3, 0.2, 0.2, -0.12, -0.5, 0.36), box("stoneMid", 0.3, 0.22, 0.02, -0.12, -0.5, 0.5),
    rod([0.1, -0.5, 0.36], [0.22, -0.5, 0.5], 0.012, 0.012, "wIron", 4),
    box("stoneMid", 0.2, 0.2, 0.04, 0.3, -0.56, 0),
  ],
  mark: () => [
    // a block and a chisel on a board
    box("wOchre", 0.3, 0.03, 0.2, 0.26, -0.55, 0.55), box("stonePale", 0.14, 0.03, 0.12, 0.26, -0.56, 0.6),
  ],
  own: {
    // the quarrymen's terrace: thick ashlar, a flat roof one works on, a derrick on its corner
    look: {
      base: "roof_stone2", parapet: ["ashlar", "ashlarTop"], trim: { band: "ashlarTop", gutter: "ashlarTop", ridge: "ashlarTop" },
    },
    wall: (how) => [
      ...ashlar(),
      ...(how === "door" ? [...arch(0, 0, 0.42, 0.78, "ashlarTop", -0.5, "beamDark", 6), ...[0.2, 0.46].map((z) => box("wIron", 0.36, 0.02, 0.04, 0, -0.525, z))] : how === "window" ? [...arch(0, 0.36, 0.26, 0.42, "ashlarTop", -0.5, "glass", 6), box("ashlarTop", 0.42, 0.1, 0.05, 0, -0.52, 0.31)] : []),
    ],
    upper: () => [box("ashlar", 1, 0.09, 0.13, 0, -0.43, 1)],
    open: (rng) => [...ashlar(), ...arch(0, 0, 0.72, 0.84, "ashlarTop", -0.49, "wPit", 8), ...STONECUTTER.goods(rng).map((p) => ({ ...p, pos: [p.pos![0] * 0.8, p.pos![1] - 0.12, p.pos![2]] as [number, number, number] }))],
    // buttresses of great stones
    corner: () => [0, 1, 2, 3, 4].map((i) => box(i % 2 ? "ashlarTop" : "ashlar", 0.27 - i * 0.012, 0.27 - i * 0.012, 0.21, -0.46, -0.46, i * 0.222)),
    top: (cell, t) => {
      const z = t.z1 + 0.05;
      if (cell === 0) {
        // the derrick on the corner: its tripod, the jib over the edge, the block it lifts
        const foot = [-0.24, -0.02], head: [number, number, number] = [foot[0], foot[1], z + 1.12];
        return [
          ...[[-0.2, -0.24], [0.24, 0.0], [-0.16, 0.26]].map(([x, y]) => rod([foot[0] + x * 0.9, foot[1] + y, z], head, 0.05, 0.04, "wTimber", 5)), box("beamDark", 0.13, 0.13, 0.16, head[0], head[1], head[2] - 0.06),
          rod([foot[0] + 0.3, foot[1], z + 1.0], [foot[0] - 0.62, foot[1], z + 1.3], 0.055, 0.045, "wTimber", 5), cyl("wOchre", 0.07, 0.05, foot[0] - 0.56, foot[1], z + 1.18, 8), rod([foot[0] - 0.56, foot[1], z + 1.22], [foot[0] - 0.56, foot[1], z + 0.5], 0.015, 0.015, "wRope", 4),
          box("ashlarTop", 0.3, 0.3, 0.26, foot[0] - 0.56, foot[1], z + 0.22), box("wRope", 0.31, 0.05, 0.27, foot[0] - 0.56, foot[1], z + 0.22), box("wRope", 0.05, 0.31, 0.27, foot[0] - 0.56, foot[1], z + 0.22),
        ];
      }
      if (cell === 1) return [box("ashlar", 0.36, 0.3, 0.24, 0.08, 0.05, z), box("ashlarTop", 0.3, 0.26, 0.2, 0.05, 0.05, z + 0.24, 0.3)];
      // blocks waiting, squared or rough; a trap door on some
      if (cell === 5) return [box("beamDark", 0.4, 0.34, 0.07, 0, 0.1, z), box("wTimber", 0.34, 0.28, 0.03, 0, 0.1, z + 0.07), box("wIron", 0.03, 0.28, 0.02, 0.08, 0.1, z + 0.1)];
      // the canvas under which the stones are dressed
      if (cell === 3) return [
        ...[[-0.3, -0.24], [0.26, -0.24], [-0.3, 0.3], [0.26, 0.3]].map(([x, y]) => rod([x, y, z], [x, y, z + (y < 0 ? 0.5 : 0.66)], 0.028, 0.025, "wTimber", 5)),
        ...[0, 1, 2, 3, 4].map((i) => box(i % 2 ? "linen" : "awningSand", 0.13, 0.68, 0.025, -0.28 + i * 0.13, 0.03, z + 0.57, 0, 0.27)),
        box("ashlarTop", 0.26, 0.22, 0.18, -0.02, 0.04, z),
      ];
      return cell === 4 ? [box("ashlar", 0.26, 0.24, 0.2, -0.2, 0, z, 0.1), box("ashlarTop", 0.22, 0.24, 0.17, 0.08, 0.02, z, -0.08), box("ashlarTop", 0.22, 0.2, 0.17, -0.1, 0.02, z + 0.2, 0.2), box("wTimber", 0.05, 0.4, 0.04, 0.3, 0.02, z)] : [];
    },
    // on the front: a dressed block, the mallet and the chisel driven in it
    tipAt: [0.5, -0.32],
    tip: () => [
      box("ashlarTop", 0.62, 0.4, 0.3, 0, 0, 0), box("ashlarB", 0.63, 0.41, 0.04, 0, 0, 0.13),
      // the chisel, its foot in the stone; the mallet against its head
      plate("chiselSteel", 0.13, [[-0.2, 0.28], [-0.17, 0.74], [-0.03, 0.74], [-0.08, 0.28]]), plate("chiselTip", 0.17, [[-0.19, 0.72], [-0.18, 0.86], [-0.01, 0.86], [-0.02, 0.72]]),
      plate("wTimberHi", 0.1, [[0.06, 1.0], [0.11, 1.09], [0.62, 0.81], [0.57, 0.72]]), plate("malletHead", 0.27, [[-0.2, 0.95], [-0.02, 1.28], [0.19, 1.165], [0.01, 0.835]]), plate("chiselSteel", 0.28, [[-0.172, 1.0], [-0.139, 1.06], [0.071, 0.945], [0.038, 0.885]]),
    ],
  },
};
