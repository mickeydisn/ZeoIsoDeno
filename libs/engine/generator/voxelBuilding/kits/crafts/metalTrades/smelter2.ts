/**
 * The iron smelter's house of age 2 (kind smelter): thick stone under dark tiles, its corner a great cone of baked clay
 * with the iron running red at its foot, the bellows beside it, a giant ingot fresh from the fire held in tongs on the gable.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, heap } from "../../drawing/hameauOutils.ts";
import { bar, roundel } from "../../houses/slimParts.ts";
import { rows } from "../../houses/slimRoofs.ts";
import { awning } from "../../houses/slimHouse.ts";
import { type AtelierTrade, door, floor, window } from "../trades/walls.ts";
import { arch } from "../trades/industry.ts";
import { rubble, toCorner } from "../trades/shapes.ts";

const STONES = ["ironStone", "ironStoneB", "ironStoneC", "ironStone"];
/** The furnace's middle. */
const AT = -0.12;
const arched = (w: number, h: number): Primitive[] => [...rubble(STONES, 1, 2, "ironStoneB"), ...arch(0, 0, w, h, "ironStoneC", -0.5, "wPit", 8)];

export const SMELTER2: AtelierTrade = {
  kind: "smelter",
  group: "fire2",
  palette: { tint_smelter: "#8c4a30", ironStone: "#96887a", ironStoneB: "#77695d", ironStoneC: "#b0a08d", sootTile: "#4a4146", sootTileDark: "#332c30", sootTilePale: "#635860", furnaceClay: "#b3683c", furnaceClayB: "#8e4c2b", tongs: "#3b3d42", bloom: "#ff5a1f", bloomHi: "#ffb04a", bellowsHide: "#7d4c30" },
  goods: (rng) => [box("wTimber", 0.42, 0.24, 0.05, -0.18, -0.58, 0), ...[[-0.28, 0.05], [-0.08, 0.05], [-0.18, 0.13]].map(([x, z]) => box("wIronHi", 0.17, 0.2, 0.08, x, -0.58, z)), ...heap(["wRust", "wRustHi", "wRustB"], 0.22, -0.58, 0.15, 0.11, 9, 0.1, 0.2, rng)],
  works: (rng) => [
    // the basket of charcoal, the ore, the anvil stone with a bar still red
    ...heap(["wRust", "wRustHi"], -0.28, -0.6, 0.13, 0.1, 8, 0.09, 0.2, rng), box("ironStoneC", 0.24, 0.22, 0.26, 0.04, -0.6, 0), box("bloom", 0.26, 0.09, 0.06, 0.06, -0.6, 0.26), cyl("wickerDark", 0.12, 0.2, 0.33, -0.6, 0, 9, 0.15), ...heap(["coal", "coalHi"], 0.33, -0.6, 0.1, 0.1, 6, 0.08, 0.05, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.19] as [number, number, number] })),
  ],
  own: {
    end: "gable",
    look: { base: "sootTile", gable: { role: "ironStoneB" }, trim: { band: "furnaceClayB", gutter: "ironStoneC", ridge: "sootTileDark", thick: 0.05 }, cover: (t) => [...rows(t, "sootTileDark", [0.12, 0.3, 0.48, 0.66, 0.84], 0.035), ...rows(t, "sootTilePale", [0.21, 0.57], 0.08, 0.018)] },
    wall: (how, rng) => [...rubble(STONES, 1, how.length, "ironStoneB"), ...(how === "door" ? door("beamDark") : how === "window" ? window("furnaceClayB", rng() < 0.5 ? -0.14 : 0.14) : [])],
    open: (rng) => [...arched(0.72, 0.82), ...SMELTER2.goods(rng)],
    stall: (rng) => [...arched(0.76, 0.72), floor("trodden"), ...SMELTER2.works(rng), ...awning(["tint_smelter", "linen"])],
    corner: () => [0, 1, 2, 3].map((i) => box(i % 2 ? "ironStoneC" : "ironStoneB", 0.29 - i * 0.02, 0.29 - i * 0.02, 0.24, -0.45, -0.45, i * 0.25)),
    head: (cell) => cell === 1 ? null : [...rubble(STONES, 1, 4, "ironStoneB"), box("ironStoneB", 0.09, 1, 1, -0.43, 0, 0)],
    front: (tail) => {
      const y = -0.54, out: Primitive[] = [];
      // stones in the gable, its coping, the vent of the fires
      for (const [x, z, w] of [[-0.56, 1.2, 0.26], [-0.26, 1.2, 0.3], [0.08, 1.2, 0.34], [0.42, 1.2, 0.3], [0.68, 1.2, 0.18], [-0.4, 1.37, 0.24], [0.4, 1.37, 0.24]]) out.push(box((w * 100) % 4 ? "ironStoneC" : "ironStone", w - 0.03, 0.09, 0.14, x, -0.5, z));
      out.push(roundel("ironStoneC", 0.1, 0, 1.46, 0.19, y + 0.01, 10), roundel(tail ? "wPit" : "wGlow", 0.12, 0, 1.46, 0.13, y + 0.01, 10), bar("wIron", 0.14, [-0.13, 1.46], [0.13, 1.46], 0.03, y + 0.01));
      return out;
    },
    feature: (rng) => {
      // the bloomery: a cone of clay on its ring of stones, cracked and banded; at its foot the tap hole and the iron
      const prof: [number, number][] = [[0.55, 0], [0.54, 0.45], [0.47, 1.0], [0.36, 1.65], [0.27, 2.15], [0.31, 2.25], [0.31, 2.35], [0, 2.35]], at = (z: number) => { const i = prof.findIndex(([, h]) => h >= z), [r0, z0] = prof[Math.max(0, i - 1)], [r1, z1] = prof[i]; return r0 + ((r1 - r0) * (z - z0)) / Math.max(0.01, z1 - z0); };
      return [
        { shape: "lathe", sides: 13, role: "furnaceClay", pos: [AT, AT, 0], profile: prof }, cyl("ironStoneB", 0.61, 0.14, AT, AT, 0, 13), cyl("ironStoneC", 0.58, 0.12, AT, AT, 0.14, 13),
        ...[0.7, 1.25, 1.8].map((z) => cyl("furnaceClayB", at(z) + 0.02, 0.08, AT, AT, z, 13, at(z + 0.08) + 0.02)), cyl("bloom", 0.25, 0.02, AT, AT, 2.35, 10),
        ...[[0, 0, 0.16], [0.07, 0.05, 0.1], [-0.08, 0.02, 0.09]].map(([dx, dy, s], i) => rock(i ? "bloomHi" : "bloom", AT + dx, AT + dy, 2.46 + i * 0.05, s, s, s * 1.1, rng, 0.25, 0)), ...[0, 1].map((i) => rock("smoke", AT + 0.05 + 0.06 * i, AT + 0.05 * i, 2.8 + i * 0.2, 0.12 + i * 0.03, 0.12 + i * 0.03, 0.09, rng, 0.2, 0)),
        ...toCorner([box("ironStoneB", 0.56, 0.2, 0.56, 0, -0.47, 0), ...arch(0, 0.02, 0.36, 0.46, "ironStoneC", -0.59, "bloom", 7), box("bloomHi", 0.18, 0.03, 0.18, 0, -0.605, 0.02), box("bloom", 0.13, 0.2, 0.03, 0, -0.65, 0), box("bloom", 0.22, 0.07, 0.025, 0, -0.72, 0)], AT, AT),
        // the bellows on the side, its nozzle in the furnace
        { shape: "hull", role: "bellowsHide", pos: [-0.66, 0.36, 0.2], planes: [[1, 0, 0, 0.13], [-1, 0, 0, 0.13], [0, 1, 0, 0.12], [0, -1, 0, 0.3], [0, -0.5, 1, 0.16], [0, -0.35, -1, 0.02]] }, box("wTimberHi", 0.3, 0.44, 0.035, -0.66, 0.27, 0.36, 0, 0.4), box("wTimber", 0.06, 0.06, 0.2, -0.66, 0.42, 0), rod([-0.66, 0.44, 0.44], [-0.66, 0.6, 0.52], 0.025, 0.025, "wTimberHi", 5), rod([-0.62, 0.08, 0.22], [-0.5, -0.06, 0.18], 0.045, 0.03, "wIron", 6),
      ];
    },
    top: (cell, t) => cell === 4 || cell === 3 ? [box("ironStoneB", 0.3, 0.3, 0.42, 0.02, 0.16, t.z1 + 0.25), box("wIron", 0.36, 0.36, 0.05, 0.02, 0.16, t.z1 + 0.67), box("bloom", 0.31, 0.16, 0.09, 0.02, 0.16, t.z1 + 0.5), box("bloom", 0.16, 0.31, 0.09, 0.02, 0.16, t.z1 + 0.5)] : [],
    tipAt: [0.47, -0.3],
    // the tongs planted in the gable, their jaws on the red ingot
    tip: () => [
      ...[-1, 1].flatMap((s) => [bar("tongs", 0.1, [-s * 0.2, -0.2], [s * 0.05, 0.2], 0.09, s * 0.06), bar("tongs", 0.1, [s * 0.03, 0.18], [s * 0.36, 0.44], 0.1, s * 0.06), bar("tongs", 0.18, [s * 0.345, 0.4], [s * 0.3, 0.76], 0.1, 0)]), rod([0, -0.14, 0.17], [0, 0.14, 0.17], 0.075, 0.075, "wIronHi", 8),
      { shape: "hull", role: "bloom", pos: [0, 0, 0.5], planes: [[1, 0, 0.3, 0.29], [-1, 0, 0.3, 0.29], [0, 1, 0.3, 0.4], [0, -1, 0.3, 0.4], [0, 0, 1, 0.3], [0, 0, -1, 0]] },
      { shape: "hull", role: "bloomHi", pos: [0, 0, 0.8], planes: [[1, 0, 0.3, 0.14], [-1, 0, 0.3, 0.14], [0, 1, 0.3, 0.25], [0, -1, 0.3, 0.25], [0, 0, 1, 0.012], [0, 0, -1, 0]] },
    ],
  },
};
