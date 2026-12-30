/**
 * Works, age 5: the heads of the fine trades, each the end of a wing of the halls (`Body.head`): the gear cutters (the
 * gears in the gable), the machine shop (the machine under its great trestle), the pipe works (the pipe porch). The front
 * looks to N; the last row joins the hall behind it, wall to wall and roof to roof. Pure.
 */
import { CRAFTS5 } from "./crafts5.ts";
import { head, hallRows } from "../../drawing/headTools.ts";
import { bay, beam, board, box, crate, cyl, dressed, embers, flags, flywheel, type Model, moved, onSide, pilasters, pipes, type Primitive, rock, rod, type Rng, sawtooth, spun, stack, steam, vent } from "./crafts5Tools.ts";

const H = 1.2, TOP = 1.62;
const seam = (y0: number): Primitive[] => hallRows(CRAFTS5.hall5, [0], y0);

// ---------- the gear cutters: the front has no wall, three brass gears mesh in the gable ----------
function gear(rng: Rng): Primitive[] {
  const out: Primitive[] = [...seam(0.5), box("gro5D", 2.5, 0.5, 0.014, 0, -1.2, 0), ...flags(-1.1, 1.1, -1.44, -0.98, 4, rng)];
  // the walls and their bays, the dark inside
  out.push(box("red5", 2 * H, 1.45, TOP, 0, -0.225, 0), box("steel5D", 2 * H - 0.3, 0.03, TOP - 0.12, 0, -0.962, 0), box("cem", 2 * H, 0.12, 0.1, 0, -0.97, TOP - 0.1));
  out.push(...onSide(1, H, -0.225, [...pilasters(1.45, TOP), ...bay(-0.3, 0.32, 0.46, 0.88, "lit4"), ...bay(0.32, 0.32, 0.46, 0.88, "pane5")]));
  // the W side: a low steel door, a window
  out.push(...onSide(3, -H, -0.225, [...pilasters(1.45, TOP), ...bay(-0.3, 0.32, 0.46, 0.88, "lit4"), box("cem", 0.5, 0.05, 0.84, 0.34, 0, 0), box("steel5B", 0.38, 0.06, 0.76, 0.34, -0.015, 0), box("steel5D", 0.3, 0.07, 0.035, 0.34, -0.018, 0.22), box("steel5D", 0.3, 0.07, 0.035, 0.34, -0.018, 0.55), box("brass5", 0.05, 0.09, 0.05, 0.22, -0.025, 0.4)]));
  // the ochre teeth: the last one as the hall's, a small one behind the second gear
  out.push(...sawtooth(-H, H, -0.5, 0.5, TOP, 0.66, 1, "och5"), ...sawtooth(-H, H, -0.97, -0.5, TOP, 0.5, 1, "och5"));
  // the brick front piers, their stone caps
  for (const s of [-1, 1]) {
    const x = s * 1.3;
    out.push(box("red5B", 0.2, 0.36, 2.0, x, -1.12, 0), box("base5", 0.24, 0.4, 0.22, x, -1.12, 0), box("cem", 0.24, 0.4, 0.06, x, -1.12, 1.2), box("red5D", 0.22, 0.38, 0.05, x, -1.12, 1.82), box("cem", 0.24, 0.42, 0.1, x, -1.12, 2.0), box("cemB", 0.16, 0.3, 0.07, x, -1.12, 2.1));
  }
  // the three gears that mesh
  for (const [x, z, r, w, teeth, spokes] of [[-0.17, 1.2, 0.9, 0.22, 20, 8], [0.72, 2.35, 0.5, 0.19, 12, 6], [0.89, 0.71, 0.28, 0.16, 8, 4]]) {
    out.push(...flywheel([x, -1.2, z], r, w, "y", "brass5", "brass5B", spokes, teeth), rod([x, -1.2 - w / 2 - 0.03, z], [x, -1.2 + w / 2 + 0.03, z], r * 0.27, r * 0.27, "brass5B", 12));
    out.push(rod([x, -1.36, z], [x, -0.95, z], 0.05, 0.05, "steel5C", 8), rod([x, -1.4, z], [x, -1.34, z], 0.08, 0.08, "sig5", 8));
  }
  // the bearing of the second gear on its post
  out.push(box("steel5", 0.1, 0.1, 2.4 - TOP, 0.72, -0.95, TOP), box("steel5B", 0.2, 0.12, 0.18, 0.72, -0.95, 2.26));
  // the dark A frame under the great gear, its bearing
  for (const s of [-1, 1]) out.push(beam("steel5", [-0.17 + s * 0.72, -1.39, 0.04], [-0.17 + s * 0.05, -1.39, 1.2], 0.09), box("steel5D", 0.24, 0.12, 0.07, -0.17 + s * 0.72, -1.39, 0));
  out.push(beam("steel5B", [-0.6, -1.39, 0.5], [0.26, -1.39, 0.5], 0.06), box("steel5B", 0.24, 0.08, 0.22, -0.17, -1.39, 1.09));
  // small gears leaning on the piers
  for (const [x, r] of [[-1.18, 0.2], [1.22, 0.15]]) out.push(...flywheel([x, -1.37, r * 1.13], r, 0.07, "y", "brass5B", "brass5", 4, 8));
  return [...out, ...stack(0.85, 0.9, TOP - 0.05, 2.2, 0.15), ...vent(-0.75, 1.12, TOP + 0.15), ...steam(0.85, 0.9, TOP + 2.2, 0.5, rng)];
}

// ---------- the machine shop: a roofless bay, the blue machine on its turning plate under the yellow trestle ----------
function tool(rng: Rng): Primitive[] {
  const out: Primitive[] = [...seam(0.5), box("gro5D", 2.3, 1.94, 0.014, 0, -0.47, 0), ...flags(-1.05, 1.05, -1.42, 0.44, 7, rng)];
  // the end wall to the hall: two blue shop windows, the board, the blue ridge
  out.push(box("red5", 2 * H, 0.14, TOP, 0, 0.56, 0), ...moved([...pilasters(2 * H, TOP), ...bay(-0.56, 0.32, 0.72, 0.72, "azu5"), ...bay(0.56, 0.32, 0.72, 0.72, "azu5")], 0, 0.49), ...moved([...board(0, 1.25, 0.9, 0.17, "azu5B")], 0, 0.514));
  out.push(box("azu5", 2 * H + 0.14, 0.14, 0.08, 0, 0.66, TOP + 0.69), box("azu5B", 2 * H + 0.16, 0.06, 0.04, 0, 0.66, TOP + 0.77));
  // the low walls and their stone coping
  for (const s of [-1, 1]) {
    const x = s * 1.13;
    out.push(box("red5", 0.14, 1.94, 0.75, x, -0.47, 0), box("base5", 0.19, 1.94, 0.2, x, -0.47, 0), box("cemB", 0.17, 1.94, 0.035, x, -0.47, 0.2), box("cem", 0.22, 1.96, 0.08, x, -0.47, 0.75));
    out.push(box("red5B", 0.24, 0.22, 0.86, x, -1.33, 0.01), box("base5", 0.28, 0.24, 0.22, x, -1.33, 0), box("cem", 0.28, 0.25, 0.08, x, -1.33, 0.86));
  }
  // the turning plate and its toothed rim
  const cy = -0.48;
  out.push(cyl("steel5D", 0.95, 0.09, 0, cy, 0, 20), cyl("zinc5", 0.86, 0.1, 0, cy, 0.08, 20), cyl("steel5B", 0.74, 0.04, 0, cy, 0.18, 20));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; out.push(box(i % 2 ? "yel5" : "steel5D", 0.11, 0.11, 0.035, Math.cos(a) * 0.87, cy + Math.sin(a) * 0.87, 0.175, a)); }
  // the blue machine: bed, round housing, spindle, red handwheels
  out.push(box("blue5B", 1.3, 0.66, 0.24, 0, cy, 0.22), box("steel5C", 1.22, 0.07, 0.03, 0, cy - 0.27, 0.46), box("blue5", 0.48, 0.6, 0.5, 0.37, cy, 0.46), box("azu5", 0.54, 0.66, 0.07, 0.37, cy, 0.96));
  out.push(...drum3(-0.2, cy, 0.82), rod([-0.7, cy, 0.82], [-0.48, cy, 0.82], 0.1, 0.1, "steel5C", 10), rod([-0.76, cy, 0.82], [-0.69, cy, 0.82], 0.04, 0.04, "brass5", 8));
  out.push(cyl("steel5C", 0.12, 0.23, 0.37, cy, 1.03, 10), cyl("brass5", 0.16, 0.07, 0.37, cy, 1.25, 10), cyl("brass5B", 0.07, 0.05, 0.37, cy, 1.32, 8));
  out.push(...flywheel([0.16, cy - 0.41, 0.62], 0.22, 0.05, "y", "sig5", "cem", 4), rod([0.16, cy - 0.41, 0.62], [0.16, cy - 0.28, 0.62], 0.04, 0.04, "steel5C", 8), box("cem", 0.26, 0.02, 0.18, 0.45, cy - 0.31, 0.62), box("sig5", 0.07, 0.02, 0.07, 0.45, cy - 0.325, 0.67), ...flywheel([0.7, cy, 0.72], 0.17, 0.05, "x", "sig5", "cem", 4), rod([0.6, cy, 0.72], [0.7, cy, 0.72], 0.035, 0.035, "steel5C", 8));
  // the great trestle: an A on each low wall, the beam across, its red ends
  const y = -0.55, top = 2.75;
  for (const s of [-1, 1]) {
    const x = s * 1.13;
    for (const v of [-1.25, 0.15]) out.push(beam("yel5", [x, v, 0.82], [x, y + (v - y) * 0.08, top], 0.12), box("steel5", 0.2, 0.2, 0.07, x, v, 0.82));
    out.push(beam("yel5B", [x, -1.04, 1.4], [x, -0.07, 1.4], 0.07), beam("yel5B", [x, -0.83, 2.0], [x, -0.29, 2.0], 0.06), box("sig5", 0.1, 0.26, 0.26, s * 1.29, y, top - 0.04));
  }
  out.push(box("yel5", 2.5, 0.2, 0.2, 0, y, top), box("yel5B", 2.48, 0.27, 0.045, 0, y, top - 0.025), box("cem", 2.48, 0.12, 0.035, 0, y, top + 0.2));
  // the trolley, its chain, the grey gear wheel it lifts
  out.push(box("steel5", 0.34, 0.32, 0.15, 0, y, top - 0.17), box("sig5", 0.2, 0.2, 0.08, 0, y, top + 0.235), rod([0, y, top - 0.15], [0, y, 2.26], 0.02, 0.02, "steel5D", 5));
  for (let z = 2.3; z < 2.55; z += 0.08) out.push(box("steel5C", 0.06, 0.05, 0.04, 0, y, z));
  out.push(...flywheel([0, y, 2.04], 0.21, 0.1, "y", "steel5C", "steel5B", 5, 10));
  // the tool boards inside the E wall
  for (const v of [-0.85, -0.25]) {
    out.push(box("crate5", 0.04, 0.48, 0.46, 1.045, v, 0.26), box("crate5D", 0.05, 0.52, 0.035, 1.042, v, 0.72));
    for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "steel5" : "sig5", 0.02, 0.035, 0.2 + (i % 3) * 0.05, 1.015, v - 0.16 + i * 0.11, 0.38), box("steel5C", 0.02, 0.08, 0.05, 1.009, v - 0.16 + i * 0.11, 0.58 + (i % 3) * 0.03));
  }
  return [...out, ...crate(0.84, 0.26, 0, 0.28, 0.24, 0.15), ...crate(-0.86, 0.28, 0, 0.24, 0.2, -0.1)];
}
/** The round housing of the machine, along x. */
const drum3 = (x: number, y: number, z: number): Primitive[] => [rod([x - 0.3, y, z], [x + 0.32, y, z], 0.35, 0.35, "blue5", 14), ...[-0.29, -0.02, 0.24].map((d) => rod([x + d, y, z], [x + d + 0.06, y, z], 0.37, 0.37, "azu5", 14)), rod([x - 0.35, y, z], [x - 0.3, y, z], 0.22, 0.33, "steel5C", 14)];

// ---------- the pipe works: the teal portal before the hall, the copper furnace glowing inside it ----------
function pipe(rng: Rng): Primitive[] {
  // the two rows of the hall, the first tooth teal
  const out: Primitive[] = [...hallRows(CRAFTS5.hall5, [0], 0).map((p) => p.role === "zinc5" || p.role === "zinc5B" ? { ...p, role: p.role.replace("zinc5", "teal5") } : p), ...seam(1)];
  // its front wall of brick, the round copper window, the teal door
  out.push(box("red5", 2 * H, 0.15, TOP + 0.35, 0, 0.026, 0), box("base5", 2 * H + 0.06, 0.18, 0.2, 0, 0.026, 0), box("cem", 2 * H + 0.1, 0.2, 0.08, 0, 0.026, TOP + 0.35));
  for (const x of [-1.2, -0.46, 0.46, 1.2]) out.push(box("red5B", 0.16, 0.08, TOP + 0.31, x, -0.07, 0.01), box("cem", 0.2, 0.11, 0.06, x, -0.07, 1.62));
  out.push(rod([0, -0.04, 1.52], [0, -0.09, 1.52], 0.3, 0.3, "ora5", 16), rod([0, -0.08, 1.52], [0, -0.105, 1.52], 0.22, 0.22, "lit4", 16), box("ora5B", 0.44, 0.025, 0.03, 0, -0.115, 1.505), box("ora5B", 0.03, 0.03, 0.44, 0, -0.118, 1.3));
  out.push(box("cem", 0.66, 0.05, 1.06, 0, -0.06, 0), box("teal5", 0.52, 0.06, 0.98, 0, -0.08, 0), box("teal5B", 0.025, 0.075, 0.98, 0, -0.084, 0), box("teal5B", 0.5, 0.072, 0.05, 0, -0.082, 0.6));
  // the paved court
  out.push(box("gro5D", 2.56, 1.92, 0.014, 0, -1.0, 0), ...flags(-1.15, 1.15, -1.93, -0.1, 8, rng));
  // the giant pipes: out of the front wall, forward to their feet, joined by the great arch
  const r = 0.24, py = -1.59;
  for (const x of [-0.95, 0.95]) out.push(...pipes([[x, -0.05, 1.2], [x, py, 1.2]], r, "teal5", "brass5", 12), rock("teal5B", x, py, 1.2, 0.3, 0.3, 0.3, () => 0.5, 0, 1), cyl("steel5", 0.3, 0.12, x, py, 0, 12), cyl("brass5", 0.28, 0.12, x, py, 0.11, 12), cyl("brass5B", 0.3, 0.06, x, -0.11, 1.17, 12, 0.3));
  out.push(...pipes([[-0.95, py, 0.2], [-0.95, py, 2.1], [-0.6, py, 2.45], [0.6, py, 2.45], [0.95, py, 2.1], [0.95, py, 0.2]], r, "teal5", "brass5", 12));
  // the red valve wheel, the drooping spout and what it pours
  out.push(rod([0, py - 0.18, 2.45], [0, py - 0.31, 2.45], 0.045, 0.045, "steel5C", 8), ...flywheel([0, py - 0.29, 2.45], 0.3, 0.07, "y", "sig5", "sig5", 5));
  out.push(...pipes([[0, py, 2.4], [0, -1.12, 2.3], [0, -0.87, 1.98], [0, -0.85, 1.7]], 0.12, "teal5C", "brass5", 10), rod([0, -0.85, 1.71], [0, -0.85, 1.58], 0.13, 0.17, "brass5B", 10), rod([0, -0.85, 1.6], [0, -0.85, 1.17], 0.035, 0.05, "fireB", 8));
  // the round copper furnace, its mouth and fire
  const y = -0.85;
  out.push(cyl("base5", 0.78, 0.13, 0, y, 0, 16), ...spun([[0.7, 0.12], [0.72, 0.6], [0.6, 0.86], [0.41, 1.0]], 16, (i, k) => (i + k) % 3 ? "ora5B" : "ora5", 0, y), ...[0.19, 0.55].flatMap((z) => spun([[0.755, z], [0.755, z + 0.09]], 16, () => "brass5B", 0, y)));
  out.push(cyl("cem", 0.46, 0.16, 0, y, 0.98, 16), cyl("fireB", 0.32, 0.03, 0, y, 1.14, 14), rock("fire", 0, y, 1.18, 0.2, 0.2, 0.09, rng, 0.25, 1), rock("hot", -0.05, y - 0.05, 1.23, 0.1, 0.1, 0.07, rng, 0.25, 1));
  out.push(...onSide(0, 0, y - 0.73, [box("steel5D", 0.48, 0.1, 0.46, 0, 0, 0.1), box("brass5", 0.54, 0.08, 0.06, 0, -0.012, 0.56), ...moved(embers(0.36, 0.32, rng), 0, -0.05, 0.14)]));
  // the copper tubes stacked low along the E side
  for (const v of [-1.15, -0.45]) out.push(box("crate5D", 0.52, 0.09, 0.07, 1.17, v, 0));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - k; i++) { const x = 0.98 + i * 0.17 + k * 0.085, z = 0.15 + k * 0.145; out.push(rod([x, -1.28, z], [x, -0.26, z], 0.082, 0.082, (i + k) % 2 ? "ora5" : "ora5B", 8), rod([x, -1.3, z], [x, -1.27, z], 0.046, 0.046, "steel5D", 8)); }
  return [...out, ...crate(-0.98, -0.5, 0, 0.3, 0.24, 0.15), ...stack(0.8, 1.3, TOP - 0.05, 2.3, 0.17), ...steam(0.8, 1.3, TOP + 2.3, 0.5, rng)];
}

export const CRAFTS5_FINE_HEADS: Record<string, Model> = { gear5: dressed(head(3, gear)), tool5: dressed(head(3, tool)), pipe5: dressed(head(4, pipe)) };
