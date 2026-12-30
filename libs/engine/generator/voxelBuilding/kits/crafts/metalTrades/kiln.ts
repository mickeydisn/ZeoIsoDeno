/**
 * The brickmaker's house (kind kiln): brick below and plaster above under low red tiles, a great bottle kiln swelling out
 * of its side, a giant pile of new bricks at the tip of the roof.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, grown, moved } from "../../drawing/hameauOutils.ts";
import { turnPrim } from "../../../model/parts.ts";
import { ribs, rows } from "../../houses/slimRoofs.ts";
import { awning } from "../../houses/slimHouse.ts";
import { type AtelierTrade, door, floor, window } from "../trades/walls.ts";
import { arch } from "../trades/industry.ts";

/** Bricks stacked in courses, `n` long, each course on the joints of the last. */
const stack = (x: number, y: number, n: number, courses: number, z = 0): Primitive[] =>
  Array.from({ length: n * courses }, (_, k) => { const i = k % n, r = Math.floor(k / n); return box((i + r) % 2 ? "newBrick" : "newBrickB", 0.125, 0.13, 0.066, x + (i - (n - 1) / 2) * 0.135 + (r % 2) * 0.02, y, z + r * 0.075); });
/** The wall: courses of brick to the sill, plaster and posts over it. */
const half = (): Primitive[] => {
  const out: Primitive[] = [box("kilnPlaster", 1, 0.09, 1, 0, -0.43, 0), box("kilnWallB", 1, 0.115, 0.44, 0, -0.43, 0), box("brickPale", 1.0, 0.15, 0.06, 0, -0.43, 0.43), box("beamDark", 1, 0.08, 0.08, 0, -0.46, 0.92)];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { const a = Math.max(-0.5, -0.5 + i * 0.25 - (r % 2) * 0.125), b = Math.min(0.5, -0.25 + i * 0.25 - (r % 2) * 0.125); if (b - a > 0.05) out.push(box((r + i) % 3 ? "kilnWall" : "brickPale", b - a - 0.018, 0.04, 0.088, (a + b) / 2, -0.483, 0.01 + r * 0.104)); }
  for (const x of [-0.46, 0.46]) out.push(box("beamDark", 0.07, 0.07, 0.46, x, -0.465, 0.48));
  return out;
};
const arched = (w: number, h: number): Primitive[] => [...half(), ...arch(0, 0, w, h, "brickPale", -0.515, "wPit", 8)];

export const KILN: AtelierTrade = {
  kind: "kiln",
  group: "fire2",
  palette: { tint_kiln: "#b84f34", kilnPlaster: "#e2cfa6", kilnWall: "#a65540", kilnWallB: "#7d3d2e", newBrick: "#e58a55", newBrickB: "#d6733f", brickJoint: "#f0dcb8", redTile: "#97402d", redTileDark: "#6f2c1f", redTilePale: "#ad5038", bottle: "#a9583f", bottleDark: "#8a4532" },
  goods: () => [...stack(-0.14, -0.6, 3, 4), ...stack(0.24, -0.58, 2, 2)],
  works: () => [
    // the moulding table with its mould and wet bricks, the dry ones stacked beside
    box("wTimber", 0.44, 0.22, 0.05, -0.18, -0.6, 0.28), ...[-0.36, 0].map((x) => box("beamDark", 0.06, 0.18, 0.28, x, -0.6, 0)), box("beamDark", 0.2, 0.15, 0.06, -0.26, -0.6, 0.33), box("clayWet", 0.15, 0.1, 0.07, -0.26, -0.6, 0.33), box("clayWet", 0.13, 0.13, 0.07, -0.06, -0.6, 0.33),
    ...stack(0.26, -0.6, 2, 5),
  ],
  own: {
    look: { base: "redTile", trim: { band: "beamDark", gutter: "redTileDark", ridge: "redTilePale", thick: 0.05 }, cover: (t) => [...rows(t, "redTileDark", [0.12, 0.3, 0.48, 0.66, 0.84], 0.035), ...rows(t, "redTilePale", [0.04, 0.4, 0.76], 0.07, 0.018), ...ribs(t, "redTileDark", 8, 0.02, 0.022)] },
    wall: (how, rng) => [...half(), ...(how === "door" ? door("beamDark") : how === "window" ? window("beamDark", rng() < 0.5 ? -0.14 : 0.14, 0.52) : [])],
    open: (rng) => [...arched(0.7, 0.82), ...KILN.goods(rng)],
    stall: (rng) => [...arched(0.76, 0.72), floor("trodden"), ...KILN.works(rng), ...awning(["tint_kiln", "linen"])],
    corner: () => [box("kilnWall", 0.2, 0.2, 0.46, -0.46, -0.46, 0), box("brickPale", 0.23, 0.23, 0.06, -0.46, -0.46, 0.44), box("beamDark", 0.13, 0.13, 0.5, -0.45, -0.45, 0.5)],
    feature: (rng) => {
      // the bottle kiln against the side: its glowing mouth, its bands of iron, the smoke of its neck
      const x = -0.4, y = 0.02;
      const ring = (z: number, r: number, h = 0.045): Primitive => cyl("wIron", r, h, x, y, z, 14);
      return [
        { shape: "lathe", sides: 14, role: "bottle", pos: [x, y, 0], profile: [[0.45, 0], [0.47, 0.5], [0.46, 0.9], [0.38, 1.3], [0.25, 1.68], [0.17, 2.0], [0.16, 2.5], [0, 2.5]] },
        cyl("bottleDark", 0.49, 0.1, x, y, 0, 14), ring(0.95, 0.465), ring(1.32, 0.385), ring(1.7, 0.255), cyl("brickPale", 0.2, 0.09, x, y, 2.47, 12), cyl("wGlow", 0.13, 0.012, x, y, 2.56, 10),
        ...moved([...arch(0, 0.02, 0.36, 0.5, "brickPale", -0.48, "wGlow", 7), box("wGlowHi", 0.2, 0.02, 0.18, 0, -0.5, 0.02), ...[-0.09, 0.09].map((d) => box("wIron", 0.03, 0.03, 0.4, d, -0.5, 0.02))].map((p) => turnPrim(p, 3)), x, y),
        ...[0, 1, 2].map((i) => rock("smoke", x - 0.03 * i, y + 0.05 * i, 2.7 + i * 0.2, 0.1 + i * 0.04, 0.1 + i * 0.04, 0.08 + i * 0.02, rng, 0.2, 0)),
        ...[0, 1, 2].map((i) => rod([-0.78, 0.36 + (i % 2) * 0.09, 0.05 + (i >> 1) * 0.08], [-0.5, 0.36 + (i % 2) * 0.09, 0.05 + (i >> 1) * 0.08], 0.045, 0.045, "wTimberB", 6)),
      ];
    },
    top: (cell, t) => cell === 4 || cell === 3 ? [box("kilnWall", 0.24, 0.24, 0.62, 0.05, 0.1, t.z1 + 0.2), box("brickPale", 0.31, 0.31, 0.07, 0.05, 0.1, t.z1 + 0.82), cyl("wPit", 0.07, 0.012, 0.05, 0.1, t.z1 + 0.89, 8)] : [],
    // giant bricks, each course across the last, one askew on top
    tipAt: [0.42, 0.32],
    tip: () => grown([
      box("redTileDark", 0.86, 0.86, 0.3, 0, 0, -0.35), box("brickJoint", 0.76, 0.76, 0.55, 0, 0, -0.05),
      ...[0, 1, 2].flatMap((r) => [-0.285, 0, 0.285].map((d, i) => { const role = (i + r) % 2 ? "newBrick" : "newBrickB", z = -0.04 + r * 0.195; return r % 2 ? box(role, 0.25, 0.84, 0.165, d, 0, z) : box(role, 0.84, 0.25, 0.165, 0, d, z); })),
      box("newBrick", 0.6, 0.27, 0.18, -0.02, 0.02, 0.55, 0.6),
    ], 0.85),
  },
};
