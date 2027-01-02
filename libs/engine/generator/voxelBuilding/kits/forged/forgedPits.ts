/**
 * The worked places where the ground is dug: the iron and copper mines and the coal
 * pit head (3 x 3), the quarry with its treadwheel crane (2 x 2).
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { bay, beam, block, foot, glowWindow, heap, ladder, lampPost, rivets, stack, stain, tagged, wheel } from "./forgedParts.ts";
import { GLOW, HEADGEAR, PIT_WHEEL, TREAD, TURN } from "./forgedMoving.ts";
import { box, cyl, type Rng } from "../drawing/hameauOutils.ts";

/** What each mine brings up: the lumps of its heap and the paint of its wheel. */
const ORES = { iron: { lumps: ["wRust", "wRustB", "wIron", "wRustB"], paint: "wOchre" }, copper: { lumps: ["wCopper", "wSage", "wCopper"], paint: "wSage" } };

/** A mine cart on its way out, full. */
const cart = (x: number, y: number, lumps: string[], rng: Rng): Primitive[] => [
  ...block("wIron", 0.42, 0.46, 0.27, x, y, 0.24, "wIronHi", 0.03), ...[-1, 1].flatMap((s) => [-1, 1].map((t) => rod([x + s * 0.2, y + t * 0.15, 0.2], [x + s * 0.27, y + t * 0.15, 0.2], 0.09, 0.09, "wSoot", 8))),
  ...heap(lumps, 6, x, y, 0.16, 0.09, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], 0.54] as Vec3 })),
];

/** The sleepers and two bright rails from y0 to y1. */
const rails = (x: number, y0: number, y1: number): Primitive[] => [
  ...Array.from({ length: 5 }, (_, i) => box("wTar", 0.6, 0.1, 0.04, x, y0 + ((y1 - y0) * (i + 0.5)) / 5, 0.09)),
  ...[-0.19, 0.19].map((d) => box("wIronHi", 0.05, y1 - y0, 0.05, x + d, (y0 + y1) / 2, 0.13)),
];

/** The mine: a timbered gallery in the rock, and before it the head frame with its great wheel that winds. */
export function mine(rng: Rng, fill: number, ore: keyof typeof ORES): Primitive[] {
  const { lumps, paint } = ORES[ore];
  const out: Primitive[] = [...foot(2.9, 2.9, 61, 0.08), ...stain(lumps[1], 0.5, 0.75, 0.6, 0.1, 3)];
  // the rock: a few big masses at the back, lighter on top
  for (const [x, y, z, rx, ry, h] of [[-0.88, -0.8, 0.37, 0.5, 0.5, 0.5], [0.0, -0.78, 0.55, 0.68, 0.43, 0.62], [0.82, -0.78, 0.35, 0.48, 0.54, 0.46], [-0.96, -0.2, 0.2, 0.38, 0.38, 0.3], [1.02, -0.18, 0.18, 0.34, 0.38, 0.28], [-0.35, -0.93, 1.02, 0.45, 0.35, 0.22], [0.4, -0.82, 1.0, 0.4, 0.36, 0.25]]) out.push(rock(z > 0.9 ? "wRockHi" : x < 0.1 && x > -0.1 ? "wRockB" : "wRock", x, y, z, rx, ry, h, rng, 0.22, 1));
  // the mouth, as high as a man: black, a lamp deep inside, two thick posts and a strapped lintel
  out.push(box("wPit", 0.84, 0.12, 0.86, 0, -0.5, 0.08), ...tagged(GLOW, [box("wGlow", 0.22, 0.02, 0.18, 0.18, -0.43, 0.5)]));
  for (const x of [-0.5, 0.5]) out.push(...beam([x, -0.4, 0.08], [x * 0.94, -0.4, 1.05], 0.13, "wTimber"));
  out.push(...beam([-0.72, -0.38, 1.1], [0.72, -0.38, 1.1], 0.15, "wTimber"), ...rivets([-0.4, -0.22, 1.1], [0.4, -0.22, 1.1], 4, 0.06));
  out.push(...rails(0, -0.4, 1.2), ...cart(0, 0.82, lumps, rng), ...bay(0, 1.22, 1.3));
  // the head frame astride the rails, its wheel high and clear
  const [wx, wy, wz] = HEADGEAR;
  for (const s of [-1, 1]) out.push(...beam([wx + s * 0.72, wy + 0.32, 0.08], [wx + s * 0.34, wy - 0.02, wz], 0.1), ...beam([wx + s * 0.62, wy - 0.42, 0.08], [wx + s * 0.34, wy - 0.02, wz], 0.09));
  out.push(...beam([wx - 0.56, wy + 0.18, 0.78], [wx + 0.56, wy + 0.18, 0.78], 0.07, "wTimber"), rod([wx - 0.4, wy - 0.04, wz], [wx + 0.4, wy - 0.04, wz], 0.07, 0.07, "wIron", 8));
  out.push(...tagged(TURN, wheel(wx, wy + 0.06, wz, 0.48, paint, "wSawn", { thick: 0.085, spokes: 6 })));
  out.push(rod([wx + 0.46, wy + 0.06, wz], [wx + 0.44, wy + 0.2, 0.55], 0.018, 0.018, "wRope", 4));
  // the ore won on the east; the ladder to the wheel and the props on the west
  out.push(...heap(lumps, 5 + Math.round(fill * 16), 0.95, 0.66, 0.44, 0.15, rng), ...ladder([-0.78, 0.66, 0.09], [-0.5, 0.36, 1.25]));
  for (let i = 0; i < 4; i++) out.push(rod([-1.3, 0.3 + i * 0.17, 0.16 + (i % 2) * 0.09], [-0.95, 0.3 + i * 0.17, 0.16 + (i % 2) * 0.09], 0.08, 0.08, i % 2 ? "wTimber" : "wTimberB", 7));
  out.push(...lampPost(-1.18, 1.15, 1.1), ...lampPost(1.22, 0.14, 0.95));
  return out;
}

/** The coal mine: the winding house and its chimney, the tall iron head frame over the shaft, the cage and the coal. */
export function pitHead(rng: Rng, fill: number): Primitive[] {
  const coal = ["wSoot", "wPit", "wSoot"], [wx, wy, wz] = PIT_WHEEL;
  const out: Primitive[] = [...foot(2.9, 2.9, 67, 0.08, "wSlabHi"), ...stain("wSoot", 0.45, 0.85, 0.65, 0.1, 9)];
  // the winding house: brick, iron roof, a door at true size, a lit window, its sooted stack
  out.push(...block("wBrick", 0.95, 0.8, 0.84, -0.82, -0.62, 0.08, "wBrickHi"), ...block("wIron", 1.06, 0.92, 0.1, -0.82, -0.62, 0.92, "wIronHi", 0.04), ...rivets([-1.25, -0.2, 1.01], [-0.4, -0.2, 1.01], 5));
  out.push(box("wTar", 0.36, 0.04, 0.69, -1.03, -0.21, 0.09), box("wBrassHi", 0.04, 0.03, 0.05, -0.92, -0.18, 0.44), ...glowWindow(-0.57, -0.21, 0.34, 0.26, 0.36, 1));
  out.push(...stack(-1.08, -1.04, 0.98, 0.85, 0.13, "wBrickB", 13, "wSoot"));
  // the shaft: a stone collar, the black hole, the cage half out
  out.push(...block("wStoneB", 0.72, 0.6, 0.2, wx, wy, 0.08, "wStoneHi"), box("wPit", 0.5, 0.4, 0.02, wx, wy, 0.28));
  for (const s of [-1, 1]) for (const t of [-1, 1]) out.push(rod([wx + s * 0.18, wy + t * 0.14, 0.28], [wx + s * 0.18, wy + t * 0.14, 0.8], 0.025, 0.025, "wIronHi", 4));
  out.push(...block("wRed", 0.46, 0.38, 0.07, wx, wy, 0.8, "wOchre", 0.02), rod([wx, wy, 0.86], [wx, wy, wz - 0.4], 0.016, 0.016, "wRope", 4));
  // the head frame: four riveted legs, braces, a gallery and the great wheel on top
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) out.push(...beam([wx + s * 0.55, wy + t * 0.42, 0.08], [wx + s * 0.22, wy + t * 0.14, wz], 0.07, "wIron"));
    out.push(rod([wx + s * 0.47, wy + 0.36, 0.45], [wx + s * 0.29, wy + 0.2, 1.4], 0.03, 0.03, "wRust", 4), rod([wx + s * 0.29, wy + 0.2, 0.9], [wx + s * 0.39, wy + 0.28, 0.45], 0.03, 0.03, "wRust", 4));
  }
  out.push(...[0.78, 1.42].flatMap((z) => {
    const k = 1 - (z / wz) * 0.6, hx = 0.55 * k + 0.02, hy = 0.42 * k + 0.02;
    return [-1, 1].map((t) => rod([wx - hx, wy + t * hy, z], [wx + hx, wy + t * hy, z], 0.04, 0.04, "wIronHi", 4));
  }));
  out.push(...block("wIron", 0.66, 0.44, 0.06, wx, wy, wz - 0.42, "wIronHi", 0.02), rod([wx - 0.3, wy + 0.22, wz - 0.18], [wx + 0.3, wy + 0.22, wz - 0.18], 0.018, 0.018, "wOchre", 4));
  out.push(...tagged(TURN, wheel(wx, wy + 0.04, wz, 0.44, "wRed", "wSawn", { thick: 0.085, spokes: 8 })), rod([wx, wy - 0.16, wz], [wx, wy + 0.04, wz], 0.07, 0.07, "wIron", 8));
  // the winding rope down to the house
  out.push(rod([wx - 0.06, wy - 0.02, wz + 0.41], [-0.5, -0.5, 1.0], 0.016, 0.016, "wRope", 4), ...ladder([wx + 0.72, wy + 0.3, 0.09], [wx + 0.34, wy + 0.22, wz - 0.4]));
  // out by the front: rails, the tub of coal, the bay, the coal heap on the east
  out.push(...rails(wx, wy + 0.3, 1.2), ...cart(wx, 0.72, coal, rng), ...bay(0.1, 1.24, 1.5));
  out.push(...heap(coal, 5 + Math.round(fill * 16), -0.78, 0.6, 0.42, 0.15, rng), ...lampPost(-1.25, 1.14, 1.15), ...lampPost(1.24, 0.85, 1.0));
  return out;
}

/** The quarry: a stepped face of pale stone, the treadwheel crane lifting a block, the cut blocks ready. */
export function quarry(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(1.9, 1.9, 71, 0.07), ...stain("wStoneHi", 0.45, -0.3, -0.1, 0.09, 6)];
  // the face, in three benches of big blocks
  for (const [x, w, d, h, tone] of [[-0.62, 0.55, 0.42, 0.78, "wStone"], [-0.08, 0.5, 0.36, 1.05, "wStoneHi"], [0.45, 0.52, 0.34, 0.86, "wStone"]] as [number, number, number, number, string][]) {
    out.push(...block(tone, w, d, h * 0.55, x, -0.7, 0.07, "wSlabHi", 0.08), ...block("wStoneB", w * 0.8, d * 0.8, h * 0.45, x + 0.03, -0.73, 0.07 + h * 0.55, "wStone", 0.1));
  }
  out.push(...block("wStoneHi", 0.62, 0.22, 0.3, -0.45, -0.42, 0.07, "wSlabHi", 0.04), ...ladder([0.02, -0.34, 0.08], [0.02, -0.52, 0.98]));
  // the treadwheel: two rims, the boards a man walks on, turning
  const [tx, ty, tz] = TREAD, r = 0.42;
  out.push(...tagged(TURN, [
    ...[-0.13, 0.13].flatMap((d) => wheel(tx, ty + d, tz, r, "wTimberHi", "wTimber", { thick: 0.045, spokes: 6 })),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return rod([tx + Math.cos(a) * r, ty - 0.13, tz + Math.sin(a) * r], [tx + Math.cos(a) * r, ty + 0.13, tz + Math.sin(a) * r], 0.028, 0.028, i % 3 ? "wSawn" : "wOchre", 4);
    }),
  ]));
  for (const d of [-0.22, 0.22]) out.push(...beam([tx - 0.2, ty + d, 0.07], [tx, ty + d, tz], 0.06), ...beam([tx + 0.3, ty + d, 0.07], [tx, ty + d, tz], 0.06));
  // the jib and the block on its rope
  out.push(...beam([tx, ty - 0.24, 0.07], [tx, ty - 0.24, 1.55], 0.075), ...beam([tx + 0.12, ty - 0.24, 1.5], [-0.42, 0.0, 1.66], 0.06), ...beam([tx, ty - 0.24, 0.95], [0.05, -0.12, 1.57], 0.035, "wTimber", false));
  out.push(cyl("wIron", 0.06, 0.06, -0.42, 0.0, 1.58, 8), rod([-0.42, 0.0, 1.6], [-0.42, 0.0, 0.72], 0.014, 0.014, "wRope", 4), ...block("wStoneHi", 0.36, 0.3, 0.24, -0.42, 0.0, 0.48, "wSlabHi", 0.05), box("wIron", 0.4, 0.05, 0.27, -0.42, 0.0, 0.47));
  // the cut blocks on the bay: what goes away
  for (let i = 0; i < Math.max(2, Math.ceil(fill * 6)); i++) out.push(...block(i % 2 ? "wSlab" : "wStoneHi", 0.28, 0.24, 0.17, -0.55 + (i % 3) * 0.31, 0.52, 0.09 + Math.floor(i / 3) * 0.18, "wSlabHi", 0.035));
  out.push(...bay(-0.22, 0.78, 1.0, 0.06));
  out.push(rod([0.3, 0.62, 0.1], [0.55, 0.72, 0.12], 0.025, 0.025, "wTimberHi", 5), box("wPlate", 0.14, 0.09, 0.09, 0.3, 0.62, 0.08, 0.4));
  for (let i = 0; i < 7; i++) out.push(rock(i % 2 ? "wStone" : "wStoneHi", -0.82 + rng() * 0.3, -0.05 + rng() * 0.35, 0.11, 0.09, 0.08, 0.06, rng, 0.25, 0));
  out.push(...lampPost(0.78, 0.72, 0.95));
  return out;
}
