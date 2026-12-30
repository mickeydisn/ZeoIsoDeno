/**
 * Works, age 5: what the quarter turns about: the court with its turntable and its water tower, the passage where the rails
 * go through a hall, the covered way, the ways of dark setts. Pure.
 */
import { gallery } from "../../homes/homes3.ts";
import { homeGround } from "../../homes/homesGrounds.ts";
import { flat, polar, TAU } from "../../homes/homesTools.ts";
import { bay, beam, board, box, cyl, dressed, girder, lantern, type Model, moved, one, pilasters, pipes, type Primitive, Q, rails, rock, rod, type Rng, sheet, spun, turned, type Vec3, vent, wagon } from "./crafts5Tools.ts";

/** The court: rings of setts, a turntable with a small steam engine on it, a water tower, a wagon of coal, lamps. */
function turntable(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("gro5D", 2.5, 0, 0.01, 30)];
  for (let k = 0; k < 6; k++) { const r = 1.4 + k * 0.196, n = Math.round(r * 13); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * TAU, [x, y] = polar(r, a); if (k < 5 || rng() < 0.65) out.push(box(k === 0 || k === 4 ? "cemB" : ["gro5", "gro5B", "gro5C"][Math.floor(rng() * 3)], 0.165, (TAU * r) / n - 0.03, 0.014, x, y, 0.008, a)); } }
  // the pit and its rim, the bridge that turns
  out.push(...spun([[1.3, 0], [1.3, 0.09], [1.16, 0.09], [1.16, 0.03]], 24, (i) => i % 3 ? "base5B" : "yel5"), cyl("steel5D", 1.17, 0.02, 0, 0, 0.02, 24));
  const bridge: Primitive[] = [box("steel5", 2.3, 0.62, 0.07, 0, 0, 0.05), ...[-0.36, 0.36].flatMap((y) => girder("yel5", [-1.12, y, 0.12], [1.12, y, 0.12], 0.13, 0.04)), ...rails(-1.15, 1.15, 0, "x", 0.11)];
  // the engine on it: boiler, cab, dome, chimney, its red wheels
  const e: Primitive[] = [box("sig5", 1.42, 0.42, 0.09, 0.02, 0, 0.34), rod([-0.62, 0, 0.66], [0.3, 0, 0.66], 0.235, 0.235, "teal5", 14), rod([-0.68, 0, 0.66], [-0.62, 0, 0.66], 0.2, 0.225, "steel5", 14), ...[-0.5, -0.12, 0.22].map((x) => rod([x, 0, 0.66], [x + 0.05, 0, 0.66], 0.245, 0.245, "brass5", 14)), cyl("steel5", 0.075, 0.34, -0.48, 0, 0.86, 9), ...spun([[0.075, 1.18], [0.13, 1.27], [0.1, 1.29]], 9, () => "brass5", -0.48, 0), ...spun([[0.12, 0.86], [0.12, 0.98], [0.05, 1.08], [0.01, 1.1]], 9, () => "brass5", -0.05, 0)];
  e.push(box("teal5B", 0.46, 0.5, 0.36, 0.5, 0, 0.42), ...[[0.3, -0.22], [0.7, -0.22], [0.3, 0.22], [0.7, 0.22]].map(([x, y]) => box("teal5B", 0.05, 0.05, 0.32, x, y, 0.78)), box("lit4", 0.34, 0.36, 0.2, 0.5, 0, 0.78), box("steel5", 0.62, 0.62, 0.05, 0.5, 0, 1.08), ...[-0.42, -0.02, 0.4].flatMap((x) => [-0.2, 0.2].map((y) => rod([x, y - 0.03, 0.31], [x, y + 0.03, 0.31], 0.155, 0.155, "sig5B", 12))), ...[-0.24, 0.24].map((y) => box("steel5C", 0.92, 0.025, 0.05, 0, y, 0.29)), box("sig5", 0.06, 0.52, 0.11, -0.72, 0, 0.3), rock("lit4", -0.7, 0, 0.93, 0.05, 0.06, 0.06, rng, 0, 1));
  out.push(...turned([...bridge, ...e], 0.42));
  // the water tower behind, its arm
  const x = 1.23, y = 1.23;
  out.push(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => beam("steel5", [x + a * 0.22, y + b * 0.22, 0], [x + a * 0.18, y + b * 0.18, 1.3], 0.07)), ...[0.4, 0.86].map((z) => box("steel5B", 0.44 - z * 0.06, 0.44 - z * 0.06, 0.04, x, y, z)), cyl("steel5", 0.46, 0.07, x, y, 1.28, 14), ...spun([[0.42, 1.34], [0.42, 1.98]], 14, (i) => i % 2 ? "crate5" : "crate5B", x, y), ...[1.42, 1.66, 1.86].flatMap((z) => spun([[0.435, z], [0.435, z + 0.05]], 14, () => "steel5", x, y)), ...spun([[0.52, 1.96], [0.02, 2.34]], 14, (i) => i % 2 ? "zinc5" : "zinc5B", x, y), rock("brass5", x, y, 2.36, 0.05, 0.05, 0.06, rng, 0, 0), ...pipes([[x - 0.2, y - 0.2, 1.32], [x - 0.55, y - 0.55, 1.32], [x - 0.55, y - 0.55, 0.95]], 0.05, "teal5"));
  // a wagon of coal on its stub, two lamps
  out.push(...moved(turned([...rails(-0.36, 0.36, 0), ...wagon(0, 0, "crate5", 0.56), ...Array.from({ length: 6 }, (_, i) => rock("coal", -0.18 + (i % 3) * 0.17, i < 3 ? -0.05 : 0.05, 0.4, 0.09, 0.08, 0.08, rng, 0.25, 0))], Q / 2), -1.22, 1.22));
  for (const [a, b] of [[-1.24, -1.24], [1.24, -1.24]]) { const c = a + (a < 0 ? 0.26 : -0.26); out.push(cyl("base5", 0.12, 0.12, a, b, 0, 8), rod([a, b, 0.1], [a, b, 1.35], 0.035, 0.028, "steel5", 7), rod([a, b, 1.32], [c, b, 1.4], 0.02, 0.02, "steel5", 5), cyl("steel5", 0.11, 0.07, c, b, 1.32, 9, 0.03), rock("lit4", c, b, 1.3, 0.06, 0.06, 0.05, rng, 0, 1)); }
  return out;
}

// ---------- the passage through a row ----------
const H = 1.2, TOP = 2.05, M = 1.5;
/** As a hall Line: the row goes along y, one walks along x under an arch of steel; a lantern of glass over it. */
function through(): Primitive[] {
  const out: Primitive[] = [box("gro5D", 2.8, 0.98, 0.012, 0, 0, 0), ...Array.from({ length: 40 }, (_, i) => box(["gro5", "gro5B", "gro5C"][i % 3], 0.22, 0.16, 0.012, -1.25 + (i % 10) * 0.277, -0.38 + Math.floor(i / 10) * 0.25, 0.01))];
  for (const s of [-1, 1]) out.push(box("red5", 2 * H, M - 0.52, TOP, 0, s * (M + 0.52) / 2, 0));
  out.push(box("red5", 2 * H, 1.06, TOP - 1.34, 0, 0, 1.34), box("tar5", 2 * H - 0.1, 2 * M, 0.02, 0, 0, TOP), box("steel5", 2 * H, 1.06, 0.05, 0, 0, 1.3), ...[-0.9, -0.3, 0.3, 0.9].map((x) => box("yel5", 0.07, 1.04, 0.09, x, 0, 1.24)));
  const side: Primitive[] = [];
  // the arch of riveted steel, the board, the windows of the piers
  for (const s of [-1, 1]) side.push(...moved(pilasters(M - 0.6, TOP), s * (M + 0.6) / 2, -H), ...moved(bay(0, 0.42, 0.42, 0.9, s > 0 ? "lit4" : "pane5"), s * 1.05, -H), box("steel5", 0.13, 0.2, 1.36, s * 0.54, -H - 0.02, 0), box("yel5", 0.15, 0.22, 0.28, s * 0.54, -H - 0.02, 0.05), ...[0.45, 0.7, 0.95, 1.2].map((z) => rock("steel5C", s * 0.54, -H - 0.13, z, 0.025, 0.025, 0.025, () => 0.5, 0, 0)));
  const p = (t: number): Vec3 => [-0.54 * Math.cos(t), -H - 0.05, 1.02 + 0.32 * Math.sin(t)];
  for (let i = 0; i < 10; i++) { const a = p((i / 10) * Math.PI), b = p(((i + 1) / 10) * Math.PI), s = sheet("steel5B", [a, b, [b[0], b[1], 1.4], [a[0], a[1], 1.4]], 0.05); if (s) side.push(s); side.push(beam("yel5", a, b, 0.06)); }
  side.push(box("steel5", 1.24, 0.2, 0.09, 0, -H - 0.02, 1.38), ...moved(board(0, 1.54, 1.1, 0.24), 0, -H), box("cem", 3.0, 0.16, 0.09, 0, -H, TOP - 0.02), box("red5", 3.0, 0.1, 0.14, 0, -H + 0.05, TOP + 0.05), box("cem", 3.02, 0.17, 0.05, 0, -H + 0.05, TOP + 0.19));
  out.push(...turned(side, Q), ...turned(side, 3 * Q));
  // its sides, seen over a hall or where none stands: pillars, windows, the cornice goes on
  for (const d of [0, 2]) out.push(...turned([...moved(pilasters(2 * H, TOP), 0, -M), ...[-0.6, 0.6].flatMap((x) => moved(bay(x, 0.42, 0.42, 0.9, x > 0 ? "lit4" : "pane5"), 0, -M)), box("cem", 2 * H + 0.1, 0.1, 0.09, 0, -M, TOP - 0.02)], d * Q));
  // the lantern over the passage, the crane beam that sticks out over the way
  out.push(...lantern(0, 0, TOP, 1.3, 0.56, 0.5), box("yel5", 3.0, 0.1, 0.12, 0, 0, TOP + 0.24), ...[-1, 1].flatMap((s) => [box("sig5", 0.1, 0.14, 0.16, s * 1.5, 0, TOP + 0.22), rod([s * 1.44, 0, TOP + 0.24], [s * 1.44, 0, TOP - 0.16], 0.014, 0.014, "steel5D", 5), rod([s * 1.44, -0.05, TOP - 0.18], [s * 1.44, 0.05, TOP - 0.18], 0.045, 0.045, "sig5", 8)]), ...vent(0.8, 1.1, TOP), ...vent(0.8, -1.1, TOP));
  return out;
}
/** Its other parts are those of the hall, `hall` (crafts5.ts). */
export const passage = (hall: Model): Model => ({ ...hall, parts: { ...hall.parts, Line: dressed({ w: 3, d: 3, parts: { Line: through } }).parts.Line } });

/** The setts of the homes of age 4 in the grey of the works. */
const GREY: Record<string, string> = { sett: "gro5", settB: "gro5B", settC: "gro5C", settD: "gro5D" };
export const CRAFTS5_COURT: Record<string, Model> = {
  turntable: one(5, 5, turntable), gallery5: gallery("zinc5", "steel5", "gro5"),
  ground5: { w: 1, d: 1, parts: Object.fromEntries(Object.entries(homeGround(4).parts).map(([k, draw]) => [k, (r: Rng) => draw(r).map((p) => ({ ...p, role: GREY[p.role] ?? p.role }))])) },
};
