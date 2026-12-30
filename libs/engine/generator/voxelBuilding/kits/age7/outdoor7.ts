/**
 * What age 7 brings to the camp of harvest, the mines and the farm: `oilwell7` the pump on black oil, `drill7` the drill that
 * works alone, `drone7` the nest of the drones that sow, `fieldbot7` the robots of the fields. They stand apart, in the steel,
 * the orange and the line of light of their age. Drafts. Pure.
 */
import { ground7, pipe } from "./craft7Apart.ts";
import { hoop } from "./craft7Heads.ts";
import { beam, box, cyl, disc, type Model, moved, one, type Primitive, Q, rock, rod, round, type Rng, slab, spun, turned } from "../quarters/electricTools.ts";
import { drone, mast, stripes } from "./store7.ts";

/** The pump: its beam rocks over the well, a drum of oil, its small cabinet. */
function oilwell(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground7(3, 3, 0.4), slab("oil7", disc(0.42, -0.85, 0.1, 16), 0.1, 0.12)];
  // the frame, the beam, its head like a hammer, the weight that turns
  for (const s of [-1, 1]) out.push(beam("haz7", [-0.3, s * 0.34 + 0.1, 0.1], [0.05, s * 0.1 + 0.1, 1.75], 0.11), beam("haz7", [0.45, s * 0.34 + 0.1, 0.1], [0.05, s * 0.1 + 0.1, 1.75], 0.11), beam("haz7", [-0.16, s * 0.24 + 0.1, 0.8], [0.3, s * 0.24 + 0.1, 0.8], 0.07));
  out.push(rod([0.05, -0.12, 1.78], [0.05, 0.32, 1.78], 0.13, 0.13, "hull7D", 14), beam("hull7", [-0.8, 0.1, 2.1], [0.95, 0.1, 1.62], 0.2), beam("fuel7", [-0.55, 0.1, 2.16], [0.6, 0.1, 1.84], 0.08));
  out.push(beam("fuel7", [-0.88, 0.1, 2.36], [-0.98, 0.1, 1.98], 0.24), beam("fuel7", [-0.98, 0.1, 2.0], [-0.86, 0.1, 1.68], 0.24), rod([-0.98, 0.1, 1.95], [-0.87, 0.1, 0.6], 0.025, 0.025, "chr7", 6), cyl("hull7C", 0.16, 0.34, -0.86, 0.1, 0.1, 14), cyl("fuel7", 0.2, 0.08, -0.86, 0.1, 0.42, 14), cyl("glow7", 0.1, 0.08, -0.86, 0.1, 0.5, 12));
  for (const s of [-1, 1]) out.push(rod([0.95, 0.1 + s * 0.24, 0.72], [0.95, 0.1 + s * 0.32, 0.72], 0.4, 0.4, "hull7D", 18), beam("chr7", [0.95, 0.1 + s * 0.35, 0.72], [0.9, 0.1 + s * 0.12, 1.62], 0.06), rod([0.95, 0.1 + s * 0.33, 0.72], [0.95, 0.1 + s * 0.36, 0.72], 0.12, 0.12, "haz7", 12));
  out.push(box("hull7", 0.4, 0.44, 0.62, 0.95, 0.1, 0.1));
  // the drum it fills, the pipe that goes there, the cabinet
  out.push(cyl("hull7D", 0.46, 0.08, 0.72, -0.92, 0.1, 18), cyl("hull7", 0.41, 0.72, 0.72, -0.92, 0.18, 18), cyl("oil7", 0.42, 0.3, 0.72, -0.92, 0.36, 18), ...spun([[0.41, 0.9], [0.24, 1.02], [0.05, 1.06]], 18, (i) => i > 6 && i < 11 ? "chr7" : "hull7B", 0.72, -0.92), ...pipe("oil7", 0.07, [-0.86, 0.1, 0.3], [-0.86, -0.92, 0.3], [0.35, -0.92, 0.3]));
  out.push(box("hull7", 0.44, 0.36, 0.7, -0.9, 1.05, 0.1), box("glow7", 0.03, 0.2, 0.2, -1.13, 1.05, 0.5), box("sun7", 0.5, 0.42, 0.04, -0.9, 1.05, 0.82), ...moved(stripes(-0.5, 0.5, 0, 0.1, 0.05), -0.3, -1.3), rock("oil7", -0.3, 0.7, 0.12, 0.16, 0.12, 0.03, rng, 0.2, 0));
  return out;
}
/** The drill: four legs with claws, a mast, its screw that bites the rock. */
function drill(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("soil7", disc(0.62, 0, 0, 14), 0, 0.05), ...[[-0.42, -0.28, 0.16], [0.4, -0.36, 0.13], [0.42, 0.34, 0.18], [-0.36, 0.42, 0.13], [0.05, -0.52, 0.11]].map(([x, y, k], i) => rock(i % 2 ? "stone1B" : "stone1", x, y, 0.06, k, k, k * 0.8, rng, 0.3, 0))];
  // the screw
  for (let i = 0; i < 10; i++) { const a = i * 0.9, z = 0.1 + i * 0.09; out.push(beam("chr7", [Math.cos(a) * 0.05, Math.sin(a) * 0.05, z], [Math.cos(a) * 0.24, Math.sin(a) * 0.24, z + 0.02], 0.09), beam("chr7", [-Math.cos(a) * 0.05, -Math.sin(a) * 0.05, z], [-Math.cos(a) * 0.24, -Math.sin(a) * 0.24, z + 0.02], 0.09)); }
  out.push(cyl("hull7C", 0.1, 1.0, 0, 0, 0.06, 12), cyl("hull7D", 0.3, 0.16, 0, 0, 1.0, 16));
  // the body, its eye, its batteries, the mast and its motor
  out.push(slab("hull7", round([-0.5, 0.5, -0.5, 0.5], 0.2), 1.12, 1.5), slab("fuel7", round([-0.52, 0.52, -0.52, 0.52], 0.21), 1.26, 1.36), slab("hull7D", round([-0.42, 0.42, -0.42, 0.42], 0.18), 1.5, 1.54));
  for (const d of [0, 3]) out.push(...turned([box("hull7D", 0.44, 0.04, 0.16, 0, -0.52, 1.22), box("glow7", 0.12, 0.05, 0.08, -0.1, -0.53, 1.26), box("glow7", 0.12, 0.05, 0.08, 0.1, -0.53, 1.26)], d * Q));
  out.push(...mast(0, 0, 1.54, 1.3, 0.17, "haz7", 0.05), box("hull7C", 0.44, 0.44, 0.3, 0, 0, 2.1), box("glow7", 0.46, 0.3, 0.05, 0, 0, 2.2), box("hull7", 0.46, 0.46, 0.08, 0, 0, 2.84), rock("fuel7", 0, 0, 2.98, 0.07, 0.07, 0.07, rng, 0, 1));
  for (let i = 0; i < 4; i++) out.push(...turned([beam("hull7C", [0.36, 0, 1.3], [0.98, 0, 1.0], 0.15), rod([0.96, -0.1, 1.0], [0.96, 0.1, 1.0], 0.1, 0.1, "hull7D", 10), beam("fuel7", [0.97, 0, 1.0], [1.08, 0, 0.12], 0.12), cyl("hull7D", 0.17, 0.08, 1.08, 0, 0, 10, 0.1)], (i + 0.5) * Q));
  // what it brings up
  out.push(...moved([box("hull7", 0.36, 0.3, 0.2, 0, 0, 0), rock("stone1", -0.06, 0, 0.24, 0.13, 0.12, 0.1, rng, 0.3, 0), rock("cop7", 0.09, 0.03, 0.24, 0.09, 0.09, 0.08, rng, 0.3, 0)], 0, -0.86));
  return out;
}
/** The nest: a tree of steel, a drone on each branch, seeds in tubs of glass, one that leaves. */
function nest(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground7(2, 2, 0.35), slab("leafC", round([-1, 1, -1, 1], 0.35, -0.24), 0.1, 0.12), cyl("hull7D", 0.3, 0.12, 0, 0, 0.1, 16), rod([0, 0, 0.15], [0, 0, 2.15], 0.11, 0.07, "hull7", 12), cyl("glow7", 0.12, 0.05, 0, 0, 1.25, 12)];
  for (const [i, [a, z]] of ([[Q * 2.6, 0.95], [Q * 3.7, 1.35], [Q * 0.4, 1.0], [Q * 1.5, 1.6]] as const).entries()) { const x = Math.cos(a) * 0.56, y = Math.sin(a) * 0.56; out.push(beam("hull7", [0, 0, z - 0.14], [x, y, z], 0.07), slab("hull7C", disc(0.27, x, y, 6), z, z + 0.05), slab("glow7", disc(0.2, x, y, 6), z + 0.05, z + 0.055)); if (i !== 1) out.push(...drone(x, y, z + 0.08, ["leafC", "", "haz7", "leafC"][i])); }
  out.push(...drone(0.1, -0.42, 2.25, "leafC"), ...[[0.0, -0.44], [0.14, -0.5], [0.2, -0.36]].map(([x, y], i) => rock("haz7", x, y, 2.08 - i * 0.12, 0.03, 0.03, 0.04, rng, 0, 0)));
  // the seeds
  for (const [x, y, r] of [[-0.62, -0.62, "leafC"], [-0.3, -0.72, "haz7"], [0.62, -0.62, "soil7"]] as const) out.push(cyl("hull7C", 0.15, 0.06, x, y, 0.1, 12), cyl(r, 0.115, 0.24, x, y, 0.16, 12), cyl("glass7C", 0.12, 0.14, x, y, 0.4, 12), cyl("hull7", 0.14, 0.05, x, y, 0.54, 12));
  return [...out, ...spun([[0.07, 2.15], [0.24, 2.24], [0.3, 2.34]], 16, (i) => i % 4 ? "hull7" : "chr7")];
}
/** The robots of the fields: a row of young plants, one that hoes astride it, one that waters. */
function fields(rng: Rng): Primitive[] {
  const out: Primitive[] = [slab("pad7", round([-0.96, 0.96, -0.96, 0.96], 0.3), 0, 0.05), slab("glow7", round([-0.93, 0.93, -0.93, 0.93], 0.28), 0, 0.065), slab("soil7", round([-0.88, 0.88, -0.88, 0.88], 0.25), 0, 0.09)];
  for (const x of [-0.6, -0.2, 0.2, 0.6]) out.push(box("wood6B", 0.2, 1.56, 0.06, x, 0, 0.08), ...[-0.65, -0.4, -0.15, 0.1, 0.35, 0.6].map((y, i) => rock(i % 2 ? "leafC" : "leaf", x, y, 0.2, 0.09, 0.09, 0.08 + ((i + Math.round(x * 5)) % 3 ? 0 : 0.05), rng, 0.2, 0)));
  // the one that hoes: a bridge on four wheels, tools under it, sun cells on its back
  const y = 0.2, z = 0.72;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(rod([sx * 0.44 - 0.05, y + sy * 0.36, 0.23], [sx * 0.44 + 0.05, y + sy * 0.36, 0.23], 0.17, 0.17, "hull7D", 14), rod([sx * 0.44 - 0.06, y + sy * 0.36, 0.23], [sx * 0.44 + 0.06, y + sy * 0.36, 0.23], 0.07, 0.07, "fuel7", 10), beam("hull7", [sx * 0.42, y + sy * 0.34, 0.25], [sx * 0.36, y + sy * 0.26, z], 0.07));
  out.push(slab("hull7", round([-0.46, 0.46, y - 0.38, y + 0.38], 0.16), z, z + 0.18), slab("fuel7", round([-0.47, 0.47, y - 0.39, y + 0.39], 0.165), z + 0.05, z + 0.1), box("sun7", 0.74, 0.5, 0.03, 0, y + 0.06, z + 0.18), box("hull7", 0.76, 0.03, 0.035, 0, y + 0.06, z + 0.18));
  for (const x of [-0.2, 0.2]) out.push(rod([x, y, z], [x, y, 0.32], 0.03, 0.03, "chr7", 6), beam("chr7", [x - 0.08, y, 0.32], [x + 0.08, y, 0.24], 0.05));
  // its head: two eyes on a neck, that look at the row
  out.push(rod([0, y - 0.34, z + 0.14], [0, y - 0.46, z + 0.42], 0.035, 0.035, "hull7C", 8), box("hull7", 0.34, 0.18, 0.18, 0, y - 0.5, z + 0.4), box("glow7", 0.09, 0.03, 0.08, -0.08, y - 0.6, z + 0.45), box("glow7", 0.09, 0.03, 0.08, 0.08, y - 0.6, z + 0.45), box("hull7D", 0.03, 0.16, 0.2, -0.18, y - 0.5, z + 0.39));
  // the one that waters: a ball on a wheel, its arm of rain
  out.push(...moved([rod([-0.05, 0, 0.18], [0.05, 0, 0.18], 0.15, 0.15, "hull7D", 14), rock("chr7", 0, 0, 0.46, 0.19, 0.19, 0.19, rng, 0, 2), ...hoop("sky7C", 0, 0.46, 0.195, 0.04, 16), box("glow7", 0.12, 0.03, 0.06, 0, -0.19, 0.46), beam("hull7", [0, 0, 0.62], [0.24, -0.16, 0.78], 0.045), ...[0, 1, 2].map((i) => rod([0.24 + i * 0.03, -0.16 - i * 0.03, 0.76], [0.28 + i * 0.05, -0.2 - i * 0.05, 0.3], 0.012, 0.012, "ice6", 4))], -0.64, -0.68, 0.06));
  return out;
}
export const OUTDOOR7: Record<string, Model> = { oilwell7: one(3, 3, oilwell), drill7: one(3, 3, drill), drone7: one(2, 2, nest), fieldbot7: one(2, 2, fields) };
