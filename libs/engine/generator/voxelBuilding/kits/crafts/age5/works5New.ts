/**
 * The works of age 5 redrawn (documents/refonte-ages/kits-age5.html). The study office shows the plans of machines, the
 * office of methods counts and times; the pulley maker, the crate works, the stoneware cannery and the compass maker end a
 * wing of the great halls; the yard has pipes and a wagon on its rails. Pure.
 */
import { CRAFTS5 } from "./crafts5.ts";
import { bay, beam, box, crate, dressed, flags, flywheel, gateDoor, type Model, moved, pilasters, type Primitive, rails, rock, rod, type Rng, sheet, turned, vent, wagon } from "./crafts5Tools.ts";
import { head, hallRows } from "../../drawing/headTools.ts";
import { type Seen, seen } from "../../quarters/redraw6Tools.ts";

const H = 1.2, TOP = 1.62, TAU = Math.PI * 2;
const pick = (prims: Primitive[], keep: (s: Seen) => boolean): Primitive[] => prims.filter((p) => keep(seen(p)));
/** The end of a great hall, its front wall at y = 0.49, windows on each side of what `front` puts there; the trade's yard before it. */
const atHall = (front: Primitive[], yard: (rng: Rng) => Primitive[]): Model => head(3, (rng) => [
  ...hallRows(CRAFTS5.hall5, [0], 0.5), box("gro5D", 2.7, 1.94, 0.014, 0, -0.48, 0), ...flags(-1.3, 1.3, -1.42, 0.44, 8, rng),
  box("red5", 2 * H, 0.14, TOP, 0, 0.56, 0), ...moved([...pilasters(2 * H, TOP), ...front], 0, 0.49), ...yard(rng),
]);
const old = (k: string, rng: Rng): Primitive[] => CRAFTS5[k].parts.Lone(rng);
const plain = (s: Seen) => !/^gro5/.test(s.role);

// ---------- trades that end a wing ----------
const pulley5 = atHall([...bay(-0.62, 0.32, 0.5, 0.88, "lit4"), ...gateDoor(0.3, 0.56, 0.98)], (rng) => pick(old("pulley5", rng), (s) => plain(s) && s.y < 0.14 && !(s.z < 0.3 && s.y > 0.1)));
const pot5 = atHall([...gateDoor(0.24, 0.52, 0.98), ...bay(0.86, 0.32, 0.4, 0.88, "lit4")], (rng) => pick(old("pot5", rng), (s) => plain(s) && (s.y < 0.24 || Math.hypot(s.x + 0.94, s.y - 0.08) < 0.66)));
const compass5 = atHall([...bay(-0.76, 0.32, 0.46, 0.7, "lit4"), ...gateDoor(0, 0.5, 0.9), ...bay(0.76, 0.32, 0.46, 0.7, "pane5")], (rng) => {
  const all = old("compass5", rng), dial = pick(all, (s) => s.y < 0.1 && s.y > -0.3 && s.z > 1.05 && s.high - s.low < 1.9 && !(s.role === "steel5" && Math.abs(s.x) > 0.42 && s.high - s.low > 0.5));
  return [...pick(all, (s) => plain(s) && s.y < -0.12 && s.z < 1), ...moved(dial, 0, 0.42, 0.02), ...[-0.4, 0.4].map((x) => beam("steel5", [x, 0.5, 1.5], [x, 0.5, 2.3], 0.09))];
});
const crate5 = atHall([...bay(-0.62, 0.32, 0.5, 0.88, "lit4"), ...gateDoor(0.1, 0.52, 0.98), ...bay(0.78, 0.32, 0.46, 0.88, "pane5")], (rng) => {
  const out = pick(old("crate5", rng), (s) => plain(s) && s.high < 1.35 && s.y < 0.42 && !(s.low < 0.25 && s.high - s.low > 1) && !(Math.abs(Math.abs(s.x - 0.18) - 0.85) < 0.05 && Math.abs(s.y + 0.72) < 0.05) && !(s.role === "cem" && s.high < 0.06));
  // a roof of planks over the saw, leaning on the hall, a strip of glass in it
  const z = (y: number) => 1.42 + (y + 0.95) * 0.22, x0 = -0.6, x1 = 1.36, n = 7;
  for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, s = sheet(i === 3 ? "sky5" : i % 2 ? "crate5" : "crate5B", [[a, -0.95, z(-0.95)], [b, -0.95, z(-0.95)], [b, 0.5, z(0.5)], [a, 0.5, z(0.5)]], 0.05); if (s) out.push(s); }
  out.push(box("crate5D", x1 - x0 + 0.06, 0.09, 0.1, (x0 + x1) / 2, -0.9, z(-0.95) - 0.13));
  for (const x of [x0 + 0.06, x1 - 0.06]) out.push(box("base5", 0.17, 0.17, 0.12, x, -0.9, 0), box("crate5D", 0.1, 0.1, 1.3, x, -0.9, 0.05), beam("crate5D", [x, -0.88, 1.02], [x + (x > 0 ? -0.26 : 0.26), -0.88, 1.32], 0.05));
  // the stack is a tier higher at its back
  return [...out, ...crate(-1.17, 0.15, 0.74, 0.43, 0.36, 0, "sandYB"), ...crate(-1.17, 0.15, 1.11, 0.34, 0.28, 0.2)];
});

// ---------- the two offices ----------
/** The study office: the plans, their boards and compasses, and what they are the plans of: two gears that mesh on the roof. */
const map5: Model = { w: 3, d: 3, parts: { Lone: (rng) => [...old("draw5", rng), box("steel5", 0.5, 0.2, 0.3, -0.62, 0.52, 1.72), ...flywheel([-0.75, 0.36, 2.34], 0.44, 0.13, "y", "brass5", "brass5B", 6, 14), ...flywheel([-0.13, 0.36, 2.72], 0.26, 0.12, "y", "sig5", "sig5B", 4, 9)] } };
/** The office of methods: a stopwatch on its tower, a board where each batch gives more, the batches themselves. */
function methods(rng: Rng): Primitive[] {
  const X = -0.9, Y = -0.02, out = pick(old("map5", rng), (s) => {
    const tower = Math.hypot(s.x - X, s.y - Y) < 0.85 && s.y > -0.62;
    return !(Math.hypot(s.x - X, s.y - Y) < 0.85 && s.low >= 1.4 && s.y < 0.3) && !(s.high < 0.4 && s.y < -0.6 && !/^gro5/.test(s.role)) && !(s.y < -0.35 && s.low < 1.2 && s.high > 0.03 && !tower);
  }).map((p) => "role" in p && /^red5/.test(p.role) && seen(p).high > 1.55 && seen(p).x > -0.3 && seen(p).high - seen(p).low > 0.3 && Math.hypot(seen(p).x - 1.05, seen(p).y - 1.1) > 0.3 ? { ...p, role: "teal5" } : p);
  // the watch looks to the corner of the two streets
  const Z = 2.28, r = 0.62;
  {
    const at = (a: number, k: number, o: number): [number, number, number] => [Math.sin(a) * k, -o, Z + Math.cos(a) * k], disc = (role: string, k: number, o: number, t: number) => rod([0, -o + t, Z], [0, -o, Z], k, k, role, 24), watch: Primitive[] = [disc("brass5B", r + 0.08, 0.2, 0.2), disc("brass5", r + 0.02, 0.24, 0.05), disc("paper", r - 0.06, 0.27, 0.04)];
    // the time gained, in red: a quarter of the dial
    for (let i = 0; i < 6; i++) { const q = sheet("sig5", [at((i / 24) * TAU, 0.05, 0.285), at((i / 24) * TAU, r - 0.12, 0.285), at(((i + 1) / 24) * TAU, r - 0.12, 0.285), at(((i + 1) / 24) * TAU, 0.05, 0.285)], 0.01); if (q) watch.push(q); }
    for (let i = 0; i < 12; i++) watch.push(beam("steel5D", at((i / 12) * TAU, r - (i % 3 ? 0.17 : 0.24), 0.29), at((i / 12) * TAU, r - 0.1, 0.29), i % 3 ? 0.03 : 0.055));
    watch.push(beam("steel5", at(0, 0, 0.31), at(0, r - 0.16, 0.31), 0.05), beam("steel5", at(TAU / 4, 0, 0.31), at(TAU / 4, r - 0.26, 0.31), 0.06), disc("brass5", 0.08, 0.34, 0.06));
    out.push(...moved(turned(watch, -TAU / 8), X, Y));
  }
  out.push(box("brass5B", 0.34, 0.34, 0.5, X, Y, 1.55), rod([X, Y, Z + r], [X, Y, Z + r + 0.2], 0.08, 0.08, "brass5B", 10), rod([X, Y, Z + r + 0.2], [X, Y, Z + r + 0.3], 0.14, 0.14, "sig5", 12));
  // the board: four bars that rise, the line over them
  const bx = 0.5, by = -0.62;
  for (const u of [-0.62, 0.62]) out.push(box("crate5D", 0.08, 0.08, 1.78, bx + u, by, 0), beam("crate5D", [bx + u, by + 0.36, 0], [bx + u, by, 0.9], 0.06));
  out.push(box("crate5", 1.36, 0.07, 0.98, bx, by, 0.78), box("paper", 1.24, 0.04, 0.86, bx, by - 0.03, 0.84));
  [0.18, 0.32, 0.48, 0.66].forEach((h, i) => out.push(box(["azu5", "teal5", "yel5", "sig5"][i], 0.2, 0.05, h, bx - 0.42 + i * 0.28, by - 0.06, 0.88)));
  out.push(...[0, 1, 2].map((i) => beam("steel5D", [bx - 0.42 + i * 0.28, by - 0.095, 1.13 + i * 0.15], [bx - 0.14 + i * 0.28, by - 0.095, 1.28 + i * 0.15], 0.035)));
  // the batches: one crate, then two, then three
  for (const [i, n] of [1, 2, 3].entries()) for (let k = 0; k < n; k++) out.push(...crate(-0.62 + i * 0.44, -1.18, k * 0.27, 0.32, 0.26, 0, k % 2 ? "sandYB" : "crate5"));
  return [...out, ...vent(0.55, 0.8, 1.85)];
}
const draw5: Model = { w: 3, d: 3, parts: { Lone: methods } };

// ---------- the yard ----------
const [A] = Object.values(CRAFTS5.thing5.parts);
const things: Model = { w: 1, d: 1, parts: {
  A,
  B: () => [...[-0.3, 0.3].map((y) => box("crate5D", 0.8, 0.08, 0.07, 0, y, 0)), ...[[-0.24, 0.17], [0, 0.17], [0.24, 0.17], [-0.12, 0.37], [0.12, 0.37], [0, 0.57]].flatMap(([x, z], i) => { const role = i % 3 === 1 ? "sig5" : "teal5"; return [rod([x, -0.44, z], [x, 0.44, z], 0.105, 0.105, role, 10), rod([x, -0.46, z], [x, -0.4, z], 0.12, 0.12, "brass5", 10), rod([x, -0.465, z], [x, -0.45, z], 0.075, 0.075, "steel5D", 10)]; })],
  C: (rng) => [...rails(-0.48, 0.48, 0), ...wagon(0, 0, "sig5", 0.72), ...[[-0.2, 0.06, 0.13], [0.02, -0.05, 0.15], [0.2, 0.06, 0.12], [-0.06, 0.09, 0.12], [0.14, -0.09, 0.1], [-0.22, -0.08, 0.1]].map(([x, y, r]) => rock("steel5D", x, y, 0.42, r, r, r * 0.9, rng, 0.3, 0))],
} };
export const WORKS5_NEW: Record<string, Model> = { pulley5, pot5, compass5, crate5, map5, draw5: dressed(draw5), thing5: dressed(things) };
