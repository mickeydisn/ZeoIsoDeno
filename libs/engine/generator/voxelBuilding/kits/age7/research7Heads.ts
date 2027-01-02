/**
 * The place of knowledge of age 7, the ends of the wings of the engineers (`study7`): `control7` the room of control, a bridge
 * of dark glass before its screens; `gym7` the training, a centrifuge that turns a cabin on an open deck. Three tiles wide, the
 * front to N, the last rows those of the hall (headTools.ts). Drafts. Pure.
 */
import { deck } from "./craft7Heads.ts";
import { beam, box, cyl, disc, H, type Model, moved, type Primitive, Q, rock, rod, type Rng, sides, slab, spun, TAU, turned } from "../quarters/electricTools.ts";
import { hallRows, head } from "../drawing/headTools.ts";
import { blade, corners, foot, type Front, loft, R, shell, Z0 } from "./homes7.ts";
import { LORE7 } from "./research7.ts";
import { stripes } from "./store7.ts";

const behind = (rows: number, y0: number, rng: Rng): Primitive[] => hallRows(LORE7.study7, [0, 1, 2].slice(0, rows), y0, "Line", rng);
/** The wall that closes the hall of the engineers where a trade begins, at y: plates of steel, a door of light. */
const wall7 = (y: number): Primitive[] => [box("hull7", 2.44, 0.06, 1.8, 0, y, Z0 + 0.06), box("hull7C", 2.2, 0.08, 0.7, 0, y, Z0 + 1.86), box("gold7", 2.6, 0.1, 0.07, 0, y, Z0 + 1.83), box("lit7", 0.5, 0.05, 0.75, -0.55, y - 0.02, Z0 + 0.1), box("hull7D", 0.03, 0.06, 0.75, -0.55, y - 0.025, Z0 + 0.1), ...[-0.6, 0, 0.6].map((x) => box("lit7", 0.4, 0.05, 0.26, x, y - 0.03, Z0 + 2.08))];

function control(rng: Rng): Primitive[] {
  // a bridge: it leans out over the ground, one band of dark glass where the screens shine
  const F: Front = [[Z0, 0.0], [Z0 + 0.7, 0.12], [Z0 + 0.8, 0.14], [Z0 + 1.75, 0.34], [Z0 + 1.95, 0.3]], S: Primitive[] = [...foot("End", "glow7"), ...shell("End", F, (k) => ["hull7", "gold7", "glass7", "hull7"][k]), ...loft("End", "ind7", Z0 + 1.95, Z0 + 2.2, 0.2, -0.1), ...loft("End", "hull7", Z0 + 2.2, Z0 + 2.26, -0.14, -0.14)], z = Z0 + 2.26;
  for (const { d, x1 } of sides("End")) {
    const s: Primitive[] = [];
    for (let i = 0; i < 6; i++) {
      const x = -1.25 + i * 0.5;
      if (x < -0.6 || x > (d % 2 && x1 ? 1.5 : 0.6)) if (!(d === 1 && x > -0.6) && !(d === 3 && x < 0.6)) continue;
      s.push(...blade("hull7", x + 0.25, F.slice(2, 4), 0.05, 0.05), ...blade(["glow7", "circ7", "lit7"][(i + d) % 3], x, [[Z0 + 0.98, 0.18], [Z0 + 1.34, 0.255]], 0.02, 0.32), ...blade("chip7", x, [[Z0 + 1.42, 0.272], [Z0 + 1.62, 0.314]], 0.02, 0.32), box("hull7D", 0.34, 0.03, 0.05, x, -H - 0.09, Z0 + 0.38));
    }
    S.push(...turned(s, d * Q));
  }
  S.push(...corners("End", [0.2, 0.5, 0.8], (i) => i === 1 ? blade("glow7", 0, [[Z0 + 0.98, 0.18], [Z0 + 1.34, 0.255]], 0.02, 0.3, R) : blade("hull7", 0, F.slice(2, 4), 0.05, 0.05, R)));
  // on the roof: the map of the sky, the voices
  S.push(cyl("hull7C", 0.74, 0.12, 0, 0.0, z, 24), ...spun([[0.7, z + 0.12], [0.6, z + 0.4], [0.36, z + 0.6], [0.06, z + 0.68]], 24, (i, k) => i % 6 === 0 ? "gold7" : k === 1 ? "glass7C" : "glass7", 0, 0), cyl("gold7", 0.72, 0.05, 0, 0, z + 0.1, 24));
  S.push(rod([0.82, -0.74, z], [0.82, -0.74, z + 1.5], 0.04, 0.02, "hull7", 6), ...[0.6, 0.9, 1.2].map((h) => box("hull7C", 0.4 - h * 0.18, 0.03, 0.03, 0.82, -0.74, z + h)), rock("fuel7", 0.82, -0.74, z + 1.55, 0.06, 0.06, 0.06, rng, 0, 1), ...spun([[0.05, z + 0.42], [0.2, z + 0.46], [0.3, z + 0.58]], 14, () => "chr7", -0.8, -0.7), rod([-0.8, -0.7, z], [-0.8, -0.7, z + 0.42], 0.04, 0.04, "hull7C", 6));
  return [...moved(S, 0, -0.5), ...behind(1, 1, rng)];
}
function gym(rng: Rng): Primitive[] {
  const y = -1.18, z = Z0 + 0.08, out: Primitive[] = [...deck(-1), ...behind(2, 0.5, rng), ...wall7(0.5)];
  // the ring: its floor marked, its low wall, the pivot, the arm, the cabin, the weight
  out.push(slab("ind7", disc(1.12, 0, y, 28), z, z + 0.04), slab("chr7", disc(0.98, 0, y, 28), z + 0.04, z + 0.05), slab("ind7B", disc(0.92, 0, y, 28), z + 0.05, z + 0.06));
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, b = ((i + 1) / 28) * TAU; out.push(beam(i % 4 < 2 ? "haz7" : "hull7D", [Math.cos(a) * 1.13, y + Math.sin(a) * 1.13, z + 0.32], [Math.cos(b) * 1.13, y + Math.sin(b) * 1.13, z + 0.32], 0.05)); if (i % 2) out.push(rod([Math.cos(a) * 1.13, y + Math.sin(a) * 1.13, z], [Math.cos(a) * 1.13, y + Math.sin(a) * 1.13, z + 0.32], 0.02, 0.02, "hull7", 5)); }
  out.push(cyl("hull7C", 0.34, 0.5, 0, y, z + 0.04, 20, 0.26), cyl("gold7", 0.28, 0.08, 0, y, z + 0.54, 20));
  const arm: Primitive[] = [box("hull7", 1.9, 0.2, 0.18, -0.05, 0, z + 0.64), box("gold7", 1.92, 0.08, 0.06, -0.05, 0, z + 0.82), box("hull7D", 0.36, 0.5, 0.4, 0.78, 0, z + 0.54), cyl("ind7", 0.2, 0.24, 0, 0, z + 0.8, 16)];
  arm.push(rod([-0.92, -0.32, z + 0.72], [-0.92, 0.32, z + 0.72], 0.29, 0.29, "chr7", 16), rod([-0.92, -0.4, z + 0.72], [-0.92, -0.3, z + 0.72], 0.2, 0.27, "fuel7", 16), rod([-0.92, 0.3, z + 0.72], [-0.92, 0.4, z + 0.72], 0.27, 0.2, "fuel7", 16), box("glass7", 0.05, 0.34, 0.2, -1.2, 0, z + 0.68));
  out.push(...moved(turned(arm, -0.85), 0, y));
  // where one waits: a bench, mats, weights against the wall
  out.push(box("plast7", 0.6, 0.26, 0.05, 0.6, 0.24, z), box("sky7D", 0.6, 0.26, 0.05, -0.1, 0.24, z), rod([-0.98, 0.2, z + 0.12], [-0.7, 0.2, z + 0.12], 0.03, 0.03, "chr7", 6), ...[-1, -0.7].map((x) => rod([x - 0.03, 0.2, z + 0.12], [x + 0.03, 0.2, z + 0.12], 0.11, 0.11, "hull7D", 12)));
  return [...out, ...stripes(-0.55, 0.55, -2.24, Z0 - 0.02, 0.1)];
}
export const LORE7_HEADS: Record<string, Model> = { control7: head(4, control), gym7: head(5, gym) };
