/**
 * The quarter of research restyled, seen by the owner on 2026-12-28 (documents/refonte-ages/kits-age6.html):
 * roofs of grey slate on the brick halls of age 5, the indigo kept for the domes; the pieces of age 6 on a foot of the same
 * brick, ivory, glass and copper over it (dress6New.ts): the laboratory with its tall room of experiments and its portholes. Pure.
 */
import { polyNormal } from "../../../../../asset/voxelEnv/primitives.ts";
import { modelFaces } from "../../../../../asset/voxelEnv/stylize.ts";
import { tape, telegraph, yard } from "../../homes/age5/annexes5.ts";
import { FAMILIES } from "../../../../building/grow/quarters/quarters.ts";
import { brickFloor, dress6, window6 } from "./dress6New.ts";
import { hostsOf, round as faces, type Tower, towerModels } from "../../houses/houseTower.ts";
import { RESEARCH3 } from "../research3.ts";
import { RESEARCH4 } from "../research4.ts";
import { head } from "../../drawing/headTools.ts";
import { brain } from "./research6Heads.ts";
import { vent } from "../../crafts/age5/crafts5Tools.ts";
import { band, beam, box, cyl, joined, JOINS, layer, type Model, moved, portal, type Primitive, Q, neck6, ribbon, type Rng, rock, rod, sides, spun, turned, coil } from "../../quarters/electricTools.ts";
import { seen, without } from "../../quarters/redraw6Tools.ts";
import { RESEARCH5 } from "./research5.ts";
import { RESEARCH5_HEADS } from "./research5Heads.ts";
import { labTower } from "./research5Halls.ts";

// ---------- age 5: slate ----------
const SLATE = "zinc5B";
/** The large slopes of indigo turned to slate; what is small keeps the colour of the quarter. */
export const slated = (prims: Primitive[]): Primitive[] => prims.map((p) => {
  if (p.shape !== "hull" || p.role !== "ind6") return p;
  const s = seen(p), h = s.high - s.low;
  if (s.low < 1.2 || h < 0.35) return p;
  // a large piece, or a part of a slope cut by a tower
  return h > 0.8 || modelFaces([p]).some((f) => { const nz = polyNormal(f.pts)[2]; return nz > 0.3 && nz < 0.95; }) ? { ...p, role: SLATE } : p;
});
const inSlate = (m: Model): Model => ({ ...m, parts: Object.fromEntries(Object.entries(m.parts).map(([k, draw]) => [k, (rng: Rng) => slated(draw(rng))])) });

// ---------- age 6: the laboratory ----------
const F = 0.78, FLOORS: Record<string, number> = { Lone: 3, End: 4, Line: 4, Turn: 5, Fork: 4 };
/** What stands behind the glass, 1.3 high, along N at x: a flask, a coil with its spark, a column that bubbles, a globe. */
const SHOW: ((x: number) => Primitive[])[] = [
  (x) => [...spun([[0.02, 0.1], [0.24, 0.14], [0.32, 0.36], [0.25, 0.56]], 14, () => "tea6", x), ...spun([[0.25, 0.56], [0.09, 0.74], [0.08, 1.08], [0.13, 1.12]], 14, () => "glass6C", x), ...[[-0.1, 0.3], [0.06, 0.42], [0.02, 0.22]].map(([a, z]) => rock("glow6", x + a, -0.29, z, 0.04, 0.04, 0.04, () => 0.5, 0, 0))],
  (x) => [...coil(x, 0, 0.04, 0.17, 0.78), rod([x, 0, 0.8], [x, 0, 0.95], 0.05, 0.05, "brass5", 8), rock("chr6", x, 0, 1.08, 0.2, 0.2, 0.12, () => 0.5, 0, 1)],
  (x) => [-0.17, 0.17].flatMap((a, i) => [cyl("brass5", 0.14, 0.08, x + a, 0, 0.04, 12), cyl(i ? "cor6" : "ind6C", 0.11, i ? 0.55 : 0.8, x + a, 0, 0.12, 12), cyl("glass6C", 0.11, i ? 0.45 : 0.2, x + a, 0, i ? 0.67 : 0.92, 12), cyl("brass5", 0.14, 0.08, x + a, 0, 1.12, 12)]),
];
const TALL = 2 * F;
/** The tall room on a side: lit glass between piers, a thing of science in each bay. */
function room(x0: number, x1: number, z: number, seed: number): Primitive[] {
  const a = x0 === -1.5 ? -1.5 : -0.86, b = x1 === 1.5 ? 1.5 : 0.86, n = b - a > 2.2 ? 3 : 2, w = (b - a) / n, out: Primitive[] = [box("lit6", b - a, 0.04, TALL - 0.16, (a + b) / 2, -1.0, z + 0.02)];
  for (let i = 0; i < n; i++) out.push(...moved(SHOW[(i + seed) % 3](0), a + (i + 0.5) * w, -1.12, z + 0.04));
  for (let i = 0; i <= n; i++) out.push(box("shell6C", 0.09, 0.2, TALL - 0.12, a + i * w, -1.16, z));
  return [...out, box("chr6", b - a, 0.04, 0.035, (a + b) / 2, -1.23, z + 0.36)];
}
/** A closed floor on a side: a row of portholes in rings of brass. */
function holes(x0: number, x1: number, z: number, seed: number): Primitive[] {
  const a = x0 === -1.5 ? -1.5 : -0.9, b = x1 === 1.5 ? 1.5 : 0.9, n = Math.round((b - a) / 0.5), out: Primitive[] = [];
  for (let i = 0; i < n; i++) { const x = a + ((i + 0.5) * (b - a)) / n; out.push(rod([x, -1.23, z], [x, -1.17, z], 0.17, 0.17, "brass5", 14), rod([x, -1.245, z], [x, -1.18, z], 0.125, 0.125, (i * 3 + seed) % 5 < 2 ? "lit6" : "pane6", 14)); }
  return out;
}
function lab(part: string, rng: Rng): Primitive[] {
  const r = 0.5, count = FLOORS[part], z1 = 0.3 + F, z2 = z1 + TALL, top = 0.3 + count * F;
  // the ground floor of brick, the tall room set back in its frame, the closed floors of ivory
  const out: Primitive[] = brickFloor(part, z1);
  out.push(...layer(part, "glass6", z1, z2 - 0.12, -0.2, r), ...layer(part, "shell6C", z2 - 0.12, z2 + 0.06, 0.05, r), ...band(part, "cop6", z2 + 0.06, 0.05, 0.06, r));
  out.push(...layer(part, "shell6", z2 + 0.1, top - 0.1, 0, r), ...layer(part, "shell6C", top - 0.1, top, 0.04, r), ...(count > 3 ? band(part, "glow6", top - 0.13, 0.03, 0.03, r) : []));
  for (const { d, x0, x1, door } of sides(part)) {
    const one: Primitive[] = door ? portal(0, -1.21, 0.52, 0.7, "cop6") : [];
    one.push(...room(x0, x1, z1, d));
    for (let f = 3; f < count; f++) one.push(...holes(x0, x1, 0.3 + (f + 0.55) * F, f + d));
    // two pipes up the wall, from the tall room over the roof
    const px = x1 === 1.5 ? 1.18 : 0.98;
    if (x1 === 1.5) for (const [k, role] of [[0, "cop6"], [0.17, "tea6"]] as const) one.push(rod([px + k, -1.29, 0.3], [px + k, -1.29, top + 0.28], 0.06, 0.06, role, 8), ...[z1 - 0.1, z2, top - 0.05].map((z) => box("brass5", 0.15, 0.17, 0.05, px + k, -1.25, z)), rock(role, px + k, -1.29, top + 0.28, 0.07, 0.07, 0.07, () => 0.5, 0, 1), rod([px + k, -1.29, top + 0.28], [px + k, -0.95, top + 0.28], 0.06, 0.06, role, 8), cyl(role, 0.06, 0.28, px + k, -0.95, top, 8));
    out.push(...turned(one, d * Q));
  }
  JOINS[part].forEach((open, d) => { if (open) for (let f = 1; f < count; f++) out.push(...turned(ribbon(-1.1, 1.1, -1.505, 0.36 + f * F, F - 0.3, 0.28, 0.4, f * 5 + d), d * Q)); });
  // the roof: its instruments kept, its garden gone, hoods in its place
  const zt = top + 0.02;
  out.push(...layer(part, "zinc5C", top, zt, -0.1, r), ...without(labTower(part, rng, zt), (s) => s.high < zt + 0.42 && /^(leaf|bush|rose|soil|shell6B)/.test(s.role)));
  for (const { d, x0, x1 } of sides(part)) out.push(...turned([x0 === -1.5 ? -1.1 : -0.62, x1 === 1.5 ? 0.62 : 0.3].flatMap((x) => vent(x, -0.98, zt, 1.1)), d * Q));
  return [...dress6(out), ...(part === "Line" ? [beam("cop6", [0.95, -1.4, zt + 0.1], [0.95, 1.4, zt + 0.1], 0.06)] : [])];
}
const { study5 } = RESEARCH5, { calc5, press5, basin5 } = RESEARCH5_HEADS;
const lab6 = joined(lab);
/** A round foot of brick about the middle, `R` its wall: windows, a belt of stone, the light. */
function roundFoot(n: number, R: number, top: number, door = 0): Primitive[] {
  const { ring, each, apothem } = faces(n), g = R + 0.05;
  return [...ring([[g + 0.06, 0], [g + 0.06, 0.16], [g, 0.18]], () => "base5"), ...ring([[g, 0.16], [g, top - 0.1]], () => "red5"), ...ring([[g, top - 0.12], [g + 0.06, top - 0.1], [g + 0.06, top], [R - 0.02, top + 0.01]], () => "cem"), ...ring([[R + 0.03, top], [R + 0.03, top + 0.03], [R - 0.02, top + 0.035]], () => "glow6"),
    ...each((i) => top < 0.9 || i === door || i % 2 ? [] : window6(0, -apothem(g) - 0.005, 0.36, 0.24, top - 0.64, i % 4 === 2))];
}
/** The telegraph on its foot of brick: its round office of ivory, a dome of glass on ribs of copper, its mast. */
const telegraph6 = (): Primitive[] => [
  ...yard("slab6", "glow6"), ...dress6(telegraph(), { red5: "shell6", base5: "shell6", ind6: "glass6", ind6B: "glass6C", sky5: "glass6B", lit4: "lit6", cem: "shell6C" }), ...moved(roundFoot(16, 1.17, 0.66), 0, -0.1), ...moved(portal(0, -1.25, 0.46, 0.86, "cop6"), 0, -0.1), ...dress6(neck6(0, 1.1, 3, "brass5")),
];
/** The recording studio, the hinge between the two ages: in a bend of the brick halls, on their brick, ivory over it. */
const reels: Tower<null> = { base: (house, dress) => [...dress6(tape.base(house, dress)), ...roundFoot(16, 1.17, 1.02), ...portal(0, -1.27, 0.46, 0.8, "cop6")], top: (rng, dress) => dress6(tape.top(rng, dress), { och6: "glow6" }) };
/** The slate roofs of age 5, and the pieces of age 6 in the dress of theirs. */
export const RESEARCH_STYLE: Readonly<Record<string, Model>> = { study5: inSlate(study5), calc5: inSlate(calc5), press5: inSlate(press5), basin5: inSlate(basin5), wire6: head(3, telegraph6), brain6: head(4, (rng) => brainFoot(dress6(brain(rng, lab6)))), lab6 };
/** The thinking machine: bricks at the foot of its glass hall, open before the door. */
function brainFoot(prims: Primitive[]): Primitive[] {
  const out = [...prims];
  for (const s of [-1, 1]) out.push(box("red5", 0.1, 1.5, 0.34, s * 1.2, -0.65, 0.1), box("cem", 0.15, 1.52, 0.06, s * 1.2, -0.65, 0.44), box("red5", 0.42, 0.1, 0.34, s * 0.54, -1.9, 0.1), box("cem", 0.44, 0.15, 0.06, s * 0.54, -1.9, 0.44));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Q / 4, x = s * (0.7 + Math.sin(a) * 0.5), y = -1.4 - Math.cos(a) * 0.5; out.push(box("red5", 0.23, 0.1, 0.34, x, y, 0.1, s * a), box("cem", 0.25, 0.15, 0.06, x, y, 0.44, s * a)); }
  return out;
}
/** Its models are in RESEARCH_MODELS (research.ts). */
export const RESEARCH_TOWERS_STYLE: Readonly<Record<string, Model>> = towerModels("tape6", hostsOf(FAMILIES.research5.own.tape6.tower!, { study5: [inSlate(study5), null], wing: [RESEARCH4.wing, null], script: [RESEARCH3.script, null] }), { Turn: reels }, [null]);
