/**
 * Works, age 5: the trades that share the halls' power, ore and steel, each with its passage into a hall (`neck`) and made
 * from its single building: the steam foundry, the rail mill, the boiler shop, the machine shop, the gear cutters, the
 * pipe works, the steam engine. Pure.
 */
import { bay, beam, box, cone, crate, cyl, drum, embers, flags, flywheel, gantry, gateDoor, girder, type Model, moved, neck5, one, onSide, patch, pilasters, pipes, type Primitive, rails, rock, rod, type Rng, sawtooth, spun, stack, steam, vent, wagon } from "./crafts5Tools.ts";

// ---------- the steam foundry (fonderie_vapeur): the hooped cupola under its wide orange crown ----------
function foundry(rng: Rng): Primitive[] {
  const h = 1.35, out: Primitive[] = [patch(1.86, 1.2, 0, -0.78, rng, "coalB"), ...flags(-1.8, 1.8, -1.8, 0.3, 6, rng)];
  // the casting house at the back under its orange teeth, its passage to the hall
  out.push(box("red5", 2.35, 1.35, h, 0.62, 1.12, 0), ...sawtooth(-0.56, 1.8, 0.44, 1.8, h, 0.52, 2, "ora5"), ...onSide(0, 0.62, 0.44, [...pilasters(2.35, h, [0.35]), ...bay(0.76, 0.3, 0.55, 0.62, "lit4"), box("red5D", 0.86, 0.05, 0.96, -0.36, -0.01, 0), box("cem", 1.0, 0.09, 0.09, -0.36, -0.01, 0.96), ...moved(embers(0.7, 0.8, rng), -0.36, 0)]), ...onSide(1, 1.8, 1.12, [...pilasters(1.35, h), ...bay(0, 0.3, 0.6, 0.62)]), ...onSide(2, 0.62, 1.8, [...pilasters(2.35, h), ...bay(-0.7, 0.3, 0.5, 0.62), ...bay(0.75, 0.3, 0.5, 0.62)]));
  out.push(...neck5(0.5, 1.8, 4), ...vent(1.45, 1.55, h + 0.12));
  // the cupola: a square foot of brick, a black shaft in rusty hoops, the crown and its fire
  const x = -1.15, y = 0.62;
  out.push(box("base5", 1.5, 1.5, 0.1, x, y, 0), box("red5", 1.36, 1.36, 0.56, x, y, 0.08), box("cem", 1.44, 1.44, 0.07, x, y, 0.62));
  for (let s = 0; s < 4; s++) out.push(...onSide(s, x + [0, 0.68, 0, -0.68][s], y + [-0.68, 0, 0.68, 0][s], [box("red5D", 0.5, 0.05, 0.42, 0, -0.01, 0.1), box("cem", 0.62, 0.07, 0.06, 0, -0.01, 0.52), ...moved(embers(0.42, 0.4, rng), 0, 0, 0.1)]));
  out.push(...spun([[0.6, 0.68], [0.6, 2.72], [0.56, 2.9]], 14, (i, k) => (i + k) % 4 ? "steel5" : "steel5B", x, y), ...[0.72, 1.3, 1.88, 2.46].flatMap((z) => spun([[0.63, z], [0.63, z + 0.13]], 14, () => "ora5B", x, y)));
  out.push(...spun([[0.56, 2.86], [0.86, 3.06], [0.86, 3.24], [0.56, 3.24], [0.5, 3.12]], 14, (_i, k) => ["ora5B", "ora5", "ora5", "fireB"][k], x, y), cyl("fireB", 0.57, 0.02, x, y, 3.17, 14), rock("fire", x, y, 3.22, 0.38, 0.38, 0.12, rng, 0.25, 1), rock("hot", x - 0.06, y - 0.06, 3.28, 0.2, 0.2, 0.12, rng, 0.25, 1));
  // the skip that climbs to the crown
  for (const d of [0, 0.32]) out.push(...girder("steel5", [1.0, 1.2 + d, 1.9], [-0.62, 0.6 + d, 2.8], 0.16), rod([1.0, 1.2 + d, 1.3], [1.0, 1.2 + d, 2.02], 0.04, 0.04, "steel5", 6));
  out.push(box("yel5", 0.34, 0.3, 0.24, 0.1, 1.09, 2.5, 0.35), rock("coal", 0.1, 1.09, 2.76, 0.14, 0.13, 0.07, rng, 0.2, 0));
  // the gantry, its ladle over the moulds, the river of iron
  out.push(...gantry(0.62, -1.62, 0.02, 1.36, 0.52, 0.32), ...spun([[0.17, 0.56], [0.25, 0.92], [0.27, 0.95]], 12, (i) => i % 3 ? "steel5" : "steel5B", 0.62, -0.77), cyl("fire", 0.23, 0.02, 0.62, -0.77, 0.92, 12), cyl("hot", 0.12, 0.02, 0.62, -0.77, 0.935, 9), rod([0.36, -0.77, 0.86], [0.88, -0.77, 0.86], 0.03, 0.03, "sig5", 6));
  out.push(box("sandYB", 1.7, 1.42, 0.06, -0.72, -0.96, 0), box("steel5D", 0.18, 1.36, 0.05, -1.2, -0.72, 0.025), box("fire", 0.1, 1.4, 0.05, -1.2, -0.7, 0.035));
  for (let i = 0; i < 4; i++) out.push(box("steel5D", 1.02, 0.2, 0.05, -0.55, -0.46 - i * 0.32, 0.025), ...[0, 1].map((k) => box(i < 2 ? "fire" : i < 3 ? "fireB" : "rust", 0.4, 0.12, 0.05, -0.82 + k * 0.5, -0.46 - i * 0.32, 0.035)));
  // the ingots on their wagon, the rails that take them away
  out.push(...rails(0.15, 1.95, -1.55), ...wagon(1.42, -1.55, "steel5B", 0.84));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) out.push(box((i + k) % 2 ? "steelL" : "steelB", 0.22, 0.32, 0.1, 1.18 + i * 0.24, -1.55, 0.42 + k * 0.11));
  return [...out, ...cone("coal", 1.5, -0.35, 0.34, 0.34), ...stack(1.52, 0.14, 0, 4.3, 0.2)];
}

/** The trade's colour where the camera sees it (the slopes turn away): the ends of the teeth, their ridges and rakes. */
function roofs(x0: number, x1: number, y0: number, y1: number, z: number, rise: number, tint: string): Primitive[] {
  const d = (y1 - y0) / 2;
  return [...sawtooth(x0, x1, y0, y1, z, rise, 2, tint, tint), ...[0, 1].flatMap((i) => { const a = y0 + i * d, q = a + 0.16; return [box(tint, x1 - x0 + 0.18, 0.13, 0.07, (x0 + x1) / 2, q, z + rise + 0.05), ...[x0, x1].flatMap((x) => [beam(`${tint}B`, [x, q, z + rise + 0.07], [x, a + d, z + 0.08], 0.09), beam(`${tint}B`, [x, a, z + 0.05], [x, q, z + rise + 0.07], 0.09)])]; })];
}

// ---------- the shop of red brick each of the other trades has at its back ----------
/** Its middle (x, y), `w` x `dp`, its saw-tooth roof in `tint`; pilasters and windows all round, a door on `doorAt` of the front. */
function shop(x: number, y: number, w: number, dp: number, h: number, tint: string, doorAt?: number, rise = 0.46): Primitive[] {
  const win = (l: number, skip?: number): Primitive[] => { const n = Math.max(1, Math.round(l / 0.66)); return Array.from({ length: n }, (_, i) => -l / 2 + ((i + 0.5) * l) / n).flatMap((u, i) => skip !== undefined && Math.abs(u - skip) < 0.45 ? [] : bay(u, 0.3, Math.min(0.46, l / n - 0.22), h - 0.68, i % 2 ? "lit4" : "pane5")); };
  return [box("red5", w, dp, h, x, y, 0), ...roofs(x - w / 2, x + w / 2, y - dp / 2, y + dp / 2, h, rise, tint),
    ...onSide(0, x, y - dp / 2, [...pilasters(w, h), ...win(w, doorAt), ...(doorAt === undefined ? [] : gateDoor(doorAt, 0.46, Math.min(0.82, h - 0.4)))]),
    ...[1, 3].flatMap((s) => onSide(s, x + (s === 1 ? w : -w) / 2, y, [...pilasters(dp, h), ...win(dp)])), ...onSide(2, x, y + dp / 2, [...pilasters(w, h), ...win(w)])];
}

// ---------- the rail mill (laminoir): two violet rolling stands, the glowing bar through them, the long rails ----------
function rail(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(2.3, 0.78, -0.1, -0.68, rng, "coalB"), ...flags(-2.4, 2.4, -1.45, 0.3, 7, rng)];
  out.push(...shop(0.68, 0.86, 2.3, 1.0, 1.3, "vio5", -0.1), ...neck5(0, 1.36, 3));
  // the two stands: cheeks of violet iron, their rolls above and below the bar, the screw under its red cap
  const y = -0.55;
  for (const x of [-1.2, 0.35]) {
    out.push(box("steel5D", 0.62, 1.02, 0.1, x, y, 0));
    for (const e of [-0.36, 0.36]) out.push(box("vio5B", 0.48, 0.2, 1.36, x, y + e, 0.08), box("vio5", 0.54, 0.24, 0.1, x, y + e, 0.08), ...[-0.15, 0.15].map((a) => rod([x + a, y + e - 0.11, 1.26], [x + a, y + e + 0.11, 1.26], 0.035, 0.035, "steel5C", 6)));
    for (const z of [0.36, 0.8]) out.push(rod([x, y - 0.3, z], [x, y + 0.3, z], 0.17, 0.17, "vio5", 12), rod([x, y - 0.5, z], [x, y + 0.5, z], 0.06, 0.06, "steel5C", 8));
    out.push(box("vio5", 0.58, 0.96, 0.22, x, y, 1.42), box("vio5B", 0.62, 1.0, 0.05, x, y, 1.64), cyl("sig5", 0.14, 0.2, x, y, 1.69, 10), cyl("sig5B", 0.17, 0.05, x, y, 1.87, 10), cyl("steel5C", 0.05, 0.1, x, y, 1.92, 8), box("yel5", 0.6, 0.98, 0.05, x, y, 1.45));
  }
  // the glowing rail across the front, on its roller table
  for (let i = 0; i < 18; i++) { const x = -2.3 + i * 0.23; if (Math.abs(x + 1.2) > 0.3 && Math.abs(x - 0.35) > 0.3) out.push(rod([x, y - 0.22, 0.44], [x, y + 0.22, 0.44], 0.055, 0.055, "steel5C", 8), ...(i % 2 ? [-0.24, 0.24].map((e) => box("steel5", 0.07, 0.05, 0.46, x, y + e, 0)) : [])); }
  out.push(box("fire", 1.55, 0.2, 0.11, -1.58, y, 0.52), box("hot", 1.5, 0.09, 0.02, -1.58, y, 0.63), box("fireB", 1.55, 0.2, 0.11, -0.04, y, 0.52), box("hot", 1.5, 0.07, 0.02, -0.04, y, 0.63), box("fire", 1.4, 0.19, 0.11, 1.42, y, 0.52), box("fireB", 1.3, 0.08, 0.02, 1.42, y, 0.63), box("hot", 0.05, 0.2, 0.11, -2.37, y, 0.52));
  // the finished rails piled on their bearers, behind on the left
  for (const x of [-2.2, -1.55, -0.85]) out.push(box("crate5D", 0.12, 1.05, 0.14, x, 0.62, 0));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 5 - k; i++) { const v = 0.2 + i * 0.2 + k * 0.1; out.push(box("steel5C", 1.74, 0.13, 0.035, -1.55, v, 0.14 + k * 0.13), box("steel5B", 1.74, 0.05, 0.06, -1.55, v, 0.175 + k * 0.13), box("zinc5C", 1.74, 0.09, 0.035, -1.55, v, 0.235 + k * 0.13)); }
  // the wagon that takes them away
  out.push(...rails(-0.5, 2.45, -1.22), ...wagon(1.35, -1.22, "vio5", 1.15));
  for (let i = 0; i < 3; i++) out.push(box("zinc5C", 1.4, 0.08, 0.07, 1.35, -1.34 + i * 0.12, 0.42), ...(i < 2 ? [box("steel5C", 1.4, 0.08, 0.07, 1.35, -1.28 + i * 0.12, 0.49)] : []));
  return [...out, ...stack(2.2, 0.12, 0, 3.15, 0.17, true), ...stack(2.2, 0.86, 0, 3.6, 0.17)];
}

// ---------- the boiler shop (chaudronnerie): the giant riveted boiler on its cradles, the two small ones ----------
function boiler(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(1.7, 0.85, -0.2, -0.55, rng, "coalB"), ...flags(-1.9, 1.9, -1.45, 0.3, 6, rng)];
  out.push(...shop(0.72, 0.9, 2.2, 0.95, 1.25, "lag5", -0.25), ...neck5(0.5, 1.375, 3));
  const x = -0.42, y = -0.56, z = 1.02, r = 0.82;
  for (const e of [-0.72, 0.68]) out.push(box("steel5", 0.3, 1.34, 0.24, x + e, y, 0), box("yel5B", 0.32, 1.36, 0.05, x + e, y, 0.24), ...[-0.5, 0.5].map((v) => box("steel5", 0.26, 0.22, 0.34, x + e, y + v, 0.26)));
  out.push(...drum([x, y, z], 2.2, r, "x", "gro5C", "lag5", "lag5", 5));
  // the rivets along the hoops and round the end, the manhole
  for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) { const a = -0.3 + (k / 8) * (Math.PI + 0.6); out.push(box("steel5D", 0.035, 0.035, 0.035, x - 1.045 + (i * 2.1) / 4, y + Math.cos(a) * r * 1.055, z + Math.sin(a) * r * 1.055 - 0.018)); }
  const end = x - 1.1 - r * 0.16;
  for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; out.push(box("cem", 0.03, 0.05, 0.05, end - 0.005, y + Math.cos(a) * r * 0.44, z + Math.sin(a) * r * 0.44 - 0.025)); }
  out.push(rod([end - 0.05, y, z], [end + 0.02, y, z], 0.2, 0.2, "lag5B", 12), rod([end - 0.08, y, z], [end - 0.03, y, z], 0.07, 0.07, "brass5", 8));
  // the brass dome, the safety valve, the gauge
  out.push(...spun([[0.26, z + r - 0.08], [0.26, z + r + 0.16], [0.2, z + r + 0.3], [0.07, z + r + 0.38], [0.01, z + r + 0.4]], 12, (i, k) => k === 0 ? "brass5B" : i % 3 ? "brass5" : "brass5B", x - 0.35, y), cyl("brass5B", 0.29, 0.06, x - 0.35, y, z + r + 0.13, 12), cyl("steel5", 0.09, 0.22, x + 0.6, y, z + r - 0.03, 8), cyl("sig5", 0.12, 0.06, x + 0.6, y, z + r + 0.19, 8));
  // the two small boilers beside, on their feet
  for (const v of [0.6, 1.14]) out.push(...[-0.25, 0.25].map((e) => box("steel5", 0.12, 0.46, 0.18, -1.35 + e, v, 0)), ...drum([-1.35, v, 0.4], 0.8, 0.26, "x", "gro5C", "steel5", "lag5", 3), cyl("brass5", 0.07, 0.12, -1.35, v, 0.64, 8));
  // the yellow gantry over it, the plates and the brazier of the riveters
  out.push(...gantry(0.3, -1.38, 0.24, 2.42, 0.5, 0.42));
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "steel5B" : "zinc5", 0.66 - i * 0.04, 0.5, 0.05, 1.36, -0.95, 0.06 * i, i * 0.12));
  out.push(cyl("steel5D", 0.14, 0.26, 1.35, -0.3, 0, 9, 0.17), rock("fire", 1.35, -0.3, 0.28, 0.13, 0.13, 0.08, rng, 0.25, 1), rock("hot", 1.32, -0.33, 0.32, 0.07, 0.07, 0.06, rng, 0.25, 1));
  return [...out, ...stack(1.74, 0.12, 0, 3.4, 0.18)];
}

// ---------- the machine shop (atelier_machines): the yellow A-frame over the blue machine on its turning plate ----------
function tool(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(1.38, 0.82, -0.08, -0.6, rng, "coalB"), ...flags(-1.4, 1.4, -1.4, 0.3, 5, rng)];
  out.push(...shop(0.36, 0.92, 1.9, 0.92, 1.2, "azu5", 0.45), ...neck5(0, 1.38, 3));
  const x = -0.18, y = -0.62;
  out.push(cyl("steel5D", 0.78, 0.09, x, y, 0, 18), cyl("zinc5", 0.72, 0.1, x, y, 0.08, 18), cyl("steel5B", 0.62, 0.04, x, y, 0.18, 18));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; out.push(box(i % 2 ? "yel5" : "steel5D", 0.09, 0.09, 0.03, x + Math.cos(a) * 0.68, y + Math.sin(a) * 0.68, 0.18, a)); }
  // the blue machine: its bed, the round housing, the spindle and its handwheel
  out.push(box("blue5B", 0.96, 0.54, 0.2, x, y, 0.22), box("blue5", 0.36, 0.5, 0.42, x + 0.27, y, 0.42), box("azu5", 0.4, 0.54, 0.06, x + 0.27, y, 0.84), ...drum([x - 0.14, y, 0.72], 0.46, 0.3, "x", "blue5", "steel5C", "azu5", 3), rod([x - 0.52, y, 0.72], [x - 0.36, y, 0.72], 0.08, 0.08, "steel5C", 10), cyl("steel5C", 0.09, 0.2, x + 0.27, y, 0.9, 10), cyl("brass5", 0.12, 0.05, x + 0.27, y, 1.08, 10), ...flywheel([x + 0.1, y - 0.33, 0.55], 0.17, 0.04, "y", "sig5", "cem", 4), box("cem", 0.2, 0.02, 0.14, x + 0.33, y - 0.26, 0.56), box("sig5", 0.05, 0.02, 0.05, x + 0.33, y - 0.28, 0.6));
  // the tall A frame astride, its beam, trolley and the gear it lifts
  const top = 2.34;
  for (const e of [-1.18, 0.86]) {
    for (const v of [-0.52, 0.52]) out.push(beam("yel5", [e, y + v, 0.04], [e, y + v * 0.12, top], 0.11), box("steel5", 0.2, 0.18, 0.07, e, y + v, 0));
    out.push(beam("yel5B", [e, y - 0.34, 0.85], [e, y + 0.34, 0.85], 0.07), beam("yel5B", [e, y - 0.21, 1.5], [e, y + 0.21, 1.5], 0.06));
  }
  out.push(box("yel5", 2.34, 0.2, 0.18, -0.16, y, top), box("cem", 2.36, 0.12, 0.035, -0.16, y, top + 0.18), box("yel5B", 2.34, 0.26, 0.04, -0.16, y, top - 0.02), ...[-1.3, 0.98].map((e) => box("sig5", 0.06, 0.24, 0.24, e, y, top - 0.03)), box("steel5", 0.3, 0.3, 0.16, x, y, top - 0.17), rod([x, y, top - 0.15], [x, y, 1.68], 0.018, 0.018, "steel5D", 5), ...flywheel([x, y, 1.46], 0.18, 0.09, "y", "steel5C", "steel5", 5, 9));
  // the small blue engines on their bench, on the left
  out.push(box("crate5D", 0.5, 1.02, 0.16, -1.18, 0.72, 0));
  for (const v of [0.4, 0.74, 1.06]) out.push(box("blue5", 0.32, 0.26, 0.2, -1.18, v, 0.16), ...drum([-1.18, v, 0.46], 0.24, 0.11, "x", "azu5", "steel5", "blue5", 2), cyl("steel5C", 0.04, 0.1, -1.18, v, 0.54, 8), cyl("brass5", 0.055, 0.03, -1.18, v, 0.63, 8));
  out.push(...crate(1.14, -1.14, 0, 0.3, 0.26, 0.2), ...crate(1.18, -0.72, 0, 0.24, 0.2, -0.1));
  return [...out, ...stack(1.27, 0.16, 0, 3.05, 0.16)];
}

// ---------- the gear cutters (taillerie_engrenages): two giant toothed wheels on dark A bearings ----------
function gear(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(1.38, 0.76, -0.05, -0.68, rng, "coalB"), ...flags(-1.4, 1.4, -1.4, 0.3, 5, rng)];
  out.push(...shop(0.38, 0.9, 1.9, 0.94, 1.2, "och5", 0.3), ...neck5(0, 1.37, 3));
  const y = -0.6;
  // the two wheels meshing, each between its two bearings
  for (const [x, z, r, teeth] of [[-0.55, 1.08, 0.82, 16], [0.82, 0.82, 0.5, 11]]) {
    out.push(...flywheel([x, y, z], r, 0.2, "y", "och5B", "och5", r > 0.6 ? 8 : 6, teeth), rod([x, y - 0.13, z], [x, y + 0.13, z], r * 0.3, r * 0.3, "brass5", 12));
    for (const v of [-0.26, 0.26]) out.push(...[-1, 1].map((s) => beam("steel5", [x + s * r * 0.56, y + v, 0.06], [x + s * 0.04, y + v, z + 0.04], 0.11)), box("steel5D", r * 1.4, 0.16, 0.09, x, y + v, 0), box("steel5", 0.2, 0.12, 0.2, x, y + v, z - 0.1), rod([x, y + v * 1.3, z], [x, y + v * 0.8, z], 0.07, 0.07, "steel5C", 10));
    out.push(rod([x, y - 0.3, z], [x, y + 0.3, z], 0.06, 0.06, "steel5C", 8));
  }
  // the small brass gears cut and waiting, the rough blanks
  const cog = (x: number, v: number, z: number, r: number): Primitive[] => [cyl("brass5", r, 0.08, x, v, z, 12), cyl("brass5B", r * 0.3, 0.11, x, v, z, 8), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return box("brass5", r * 0.36, r * 0.36, 0.08, x + Math.cos(a) * r * 1.08, v + Math.sin(a) * r * 1.08, z, a); })];
  out.push(box("crate5D", 0.5, 0.5, 0.18, -1.14, 0.2, 0), ...cog(-1.14, 0.2, 0.18, 0.2), ...cog(-1.18, 0.72, 0, 0.22), ...cog(0.3, -1.2, 0, 0.17), ...cog(0.76, -1.16, 0, 0.12));
  for (let i = 0; i < 5; i++) out.push(rock(i % 2 ? "steel5C" : "cemB", -1.25 + (i % 4) * 0.17 + (i > 3 ? 0.08 : 0), -1.18 + (i % 3) * 0.06, i > 3 ? 0.18 : 0.07, 0.12, 0.11, 0.1, rng, 0.25, 0));
  out.push(...drum([1.22, -0.12, 0.3], 0.34, 0.2, "x", "steel5B", "steel5", "steel5C", 3), box("steel5D", 0.36, 0.34, 0.12, 1.22, -0.12, 0));
  return [...out, ...stack(1.27, -1.14, 0, 2.7, 0.14), ...vent(0.9, 0.95, 1.5)];
}

// ---------- the pipe works (tuyauterie): the great teal arch over the round copper furnace ----------
function pipe(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(1.82, 0.82, -0.05, -0.62, rng, "coalB"), ...flags(-1.9, 1.9, -1.45, 0.3, 6, rng)];
  out.push(...shop(0.22, 0.9, 2.45, 0.95, 1.22, "teal5", 0.55), ...neck5(-0.5, 1.375, 3));
  const x = -0.3, y = -0.66;
  // the copper furnace, its mouth and its collar
  out.push(cyl("base5", 0.66, 0.12, x, y, 0, 14), ...spun([[0.58, 0.1], [0.6, 0.5], [0.5, 0.72], [0.34, 0.84]], 14, (i, k) => (i + k) % 3 ? "ora5B" : "ora5", x, y), ...[0.16, 0.46].flatMap((z) => spun([[0.63, z], [0.63, z + 0.08]], 14, () => "brass5B", x, y)), cyl("cem", 0.38, 0.14, x, y, 0.82, 14), cyl("fireB", 0.27, 0.03, x, y, 0.95, 12), rock("fire", x, y, 0.99, 0.17, 0.17, 0.08, rng, 0.25, 1), ...onSide(3, x - 0.59, y, [box("steel5D", 0.34, 0.06, 0.34, 0, -0.01, 0.14), ...embers(0.26, 0.24, rng).map((p) => moved([p], 0, -0.01, 0.16)[0])]));
  // the great arch: out of the ground, over the furnace, into the shop
  out.push(...pipes([[-1.32, y, 0], [-1.32, y, 1.5], [-0.98, y, 1.92], [0.48, y, 1.92], [0.88, y, 1.5], [0.88, 0.2, 1.5], [0.88, 0.62, 1.2]], 0.19, "teal5", "brass5", 12), cyl("steel5", 0.3, 0.14, -1.32, y, 0, 12), cyl("brass5B", 0.27, 0.1, -1.32, y, 0.14, 12));
  // the red valve wheel on the arch, the branch that feeds the furnace
  out.push(rod([x, y, 1.92], [x, y, 1.0], 0.07, 0.07, "teal5C", 10), rod([x, y, 1.36], [x, y, 1.44], 0.11, 0.11, "brass5", 10), rod([x, y - 0.18, 1.92], [x, y - 0.4, 1.92], 0.035, 0.035, "steel5C", 8), ...flywheel([x, y - 0.4, 1.92], 0.27, 0.06, "y", "sig5", "sig5", 5), cyl("steel5C", 0.08, 0.18, 0.2, y, 2.06, 8), cyl("cem", 0.11, 0.07, 0.2, y, 2.22, 10));
  // the stacks of copper pipes on their racks, on the left
  for (const e of [-1.8, -1.2]) out.push(box("crate5D", 0.1, 0.96, 0.1, e, 0.38, 0), ...[-0.1, 0.86].map((v) => box("crate5D", 0.08, 0.06, 0.48, e, v, 0)));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 5 - k; i++) { const v = 0.04 + i * 0.17 + k * 0.085; out.push(rod([-1.97, v, 0.19 + k * 0.145], [-1.02, v, 0.19 + k * 0.145], 0.082, 0.082, (i + k) % 2 ? "ora5" : "ora5B", 8), rod([-1.99, v, 0.19 + k * 0.145], [-1.96, v, 0.19 + k * 0.145], 0.045, 0.045, "steel5D", 8)); }
  // teal elbows waiting at the front, on the right
  for (const [a, b] of [[0.75, -1.2], [1.35, -0.78]]) out.push(...pipes([[a, b, 0.13], [a + 0.42, b, 0.13], [a + 0.42, b + 0.28, 0.13]], 0.11, "teal5", "cem", 10));
  return [...out, ...crate(1.62, -1.2, 0, 0.3, 0.24, 0.15), ...stack(1.72, 0.3, 0, 3.3, 0.18)];
}

// ---------- the steam engine (machine_vapeur): the hooped boiler, the red-spoked flywheel, the brass arm, the black chimney ----------
function engine(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(1.82, 0.85, -0.02, -0.56, rng, "coalB"), ...flags(-1.9, 1.9, -1.45, 0.3, 6, rng)];
  // the engine house, its wall of glass behind the wheel
  const h = 1.85, bx = -0.12, w = 2.7, front = 0.42, dp = 0.95;
  out.push(box("red5", w, dp, h, bx, front + dp / 2, 0), ...roofs(bx - w / 2, bx + w / 2, front, front + dp, h, 0.46, "zinc5"), ...onSide(0, bx, front, [...pilasters(w, h, [-0.03]), ...bay(-0.69, 0.22, 1.12, 1.3, "sky5B"), ...bay(0.35, 0.3, 0.48, 1.05, "lit4"), ...bay(1.02, 0.3, 0.4, 1.05)]));
  for (const s of [1, 3]) out.push(...onSide(s, bx + (s === 1 ? w : -w) / 2, front + dp / 2, [...pilasters(dp, h), ...bay(0, 0.34, 0.48, 1.0, s === 3 ? "lit4" : "pane5")]));
  out.push(...onSide(2, bx, front + dp, [...pilasters(w, h), ...bay(-0.7, 0.34, 0.6, 1.0), ...bay(0.7, 0.34, 0.6, 1.0)]), ...neck5(0.5, front + dp, 3));
  // the flywheel in its pit, on its bearing
  const fx = -0.95, fz = 1.3, fy = 0.08;
  out.push(box("base5", 1.5, 0.34, 0.14, fx, fy, 0), box("steel5D", 1.2, 0.12, 0.02, fx, fy, 0.14), ...flywheel([fx, fy, fz], 1.08, 0.18, "y", "steel5", "sig5", 8), rod([fx, fy - 0.13, fz], [fx, fy + 0.13, fz], 0.27, 0.27, "sig5B", 12));
  for (const v of [-0.17, 0.17]) out.push(...[-1, 1].map((s) => beam("steel5B", [fx + s * 0.48, fy + v, 0.12], [fx + s * 0.05, fy + v, fz], 0.11)), box("brass5B", 0.2, 0.08, 0.18, fx, fy + v, fz - 0.09));
  // the great boiler: cream, black hoops, brass dome, on brick feet
  const x = 0.36, y = -0.72, z = 0.82, r = 0.56;
  for (const e of [-0.55, 0.5]) out.push(box("red5B", 0.28, 0.92, 0.3, x + e, y, 0), box("cem", 0.32, 0.96, 0.05, x + e, y, 0.3), box("steel5", 0.24, 0.7, 0.14, x + e, y, 0.34));
  out.push(...drum([x, y, z], 1.6, r, "x", "cemB", "steel5", "cem", 4), rod([x - 0.9, y, z], [x - 0.87, y, z], 0.24, 0.24, "steel5B", 12), rod([x - 0.93, y, z], [x - 0.9, y, z], 0.08, 0.08, "brass5", 8));
  out.push(...spun([[0.22, z + r - 0.06], [0.22, z + r + 0.16], [0.15, z + r + 0.28], [0.01, z + r + 0.34]], 12, (i) => i % 3 ? "brass5" : "brass5B", x + 0.05, y), cyl("brass5B", 0.25, 0.05, x + 0.05, y, z + r + 0.11, 12), cyl("steel5", 0.035, 0.14, x + 0.05, y, z + r + 0.32, 6));
  // the brass cylinder at the front and the arm that drives the wheel
  out.push(box("steel5", 0.62, 0.46, 0.3, -1.5, -0.9, 0), ...drum([-1.5, -0.9, 0.5], 0.5, 0.2, "x", "brass5", "brass5B", "brass5B", 3), rod([-1.27, -0.9, 0.5], [-1.0, -0.9, 0.5], 0.045, 0.045, "steel5C", 8));
  const elbow: [number, number, number] = [-1.74, -0.36, 2.12], crank: [number, number, number] = [fx + 0.16, -0.2, fz + 0.36];
  out.push(beam("brass5B", [-1.02, -0.86, 0.5], elbow, 0.13), beam("brass5", elbow, crank, 0.13), rod([elbow[0], elbow[1] - 0.12, elbow[2]], [elbow[0], elbow[1] + 0.12, elbow[2]], 0.11, 0.11, "steel5C", 10), rod([-1.02, -1.0, 0.5], [-1.02, -0.76, 0.5], 0.09, 0.09, "steel5C", 10), rod([crank[0], -0.29, crank[2]], [crank[0], fy, crank[2]], 0.075, 0.075, "steel5C", 10), rod([fx, -0.17, fz], [crank[0], -0.17, crank[2]], 0.05, 0.05, "sig5B", 8));
  // the steam to the other halls
  out.push(...pipes([[x + 0.55, y, z + r - 0.05], [x + 0.55, y, 1.66], [x + 0.55, front, 1.66]], 0.1, "steel5C", "brass5", 10), ...pipes([[x + 0.8, y, z], [1.62, y, z], [1.62, -0.1, z]], 0.09, "steel5C", "brass5", 10));
  // the thick black chimney, above everything
  const cx = 1.62, cy = 0.1;
  out.push(box("base5", 0.74, 0.74, 0.34, cx, cy, 0), box("cem", 0.8, 0.8, 0.07, cx, cy, 0.34), ...spun([[0.32, 0.4], [0.28, 2.1], [0.23, 3.86]], 10, (i, k) => (i + k) % 3 ? "tar5" : "steel5", cx, cy), ...[[0.325, 0.55], [0.3, 1.8], [0.27, 2.9]].flatMap(([q, v]) => spun([[q, v], [q, v + 0.1]], 10, () => "base5B", cx, cy)), ...spun([[0.23, 3.82], [0.33, 3.92], [0.33, 4.08], [0.21, 4.08]], 10, (_i, k) => ["base5", "base5B", "base5"][k], cx, cy), cyl("coal", 0.22, 0.02, cx, cy, 4.05, 10), ...steam(cx, cy, 4.2, 0.7, rng));
  return [...out, ...cone("coal", 1.5, -1.16, 0.3, 0.28)];
}

export const CRAFTS5_HEAVY: Record<string, Model> = { foundry5: one(4, 4, foundry), rail5: one(5, 3, rail), boiler5: one(4, 3, boiler), tool5: one(3, 3, tool), gear5: one(3, 3, gear), pipe5: one(4, 3, pipe), engine5: one(4, 3, engine) };
