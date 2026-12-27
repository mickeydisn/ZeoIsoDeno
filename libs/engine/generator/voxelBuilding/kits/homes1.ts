/**
 * Homes, age 1: "Le hameau de huttes". Round and oval huts of mud and reed under thick thatch, a long hut of bark, a
 * shared hearth, a store pit, racks of fish and meat, a small patch, a shade of branches. Straw and earth, no paint. Pure.
 */
import { basket, beam, box, bush, cyl, drawnOut, flat, hutWall, jar, type Model, moved, polar, type Primitive, type Rng, rock, rod, sheet, slabOf, spun, stump, TAU, thatch, turned, worn } from "./homesTools.ts";

/** The way in, on the side N: two posts, a lintel, the dark inside, a hide pulled aside, a little roof of straw. */
function porch(y: number, h: number, rng: Rng, hood = true): Primitive[] {
  const out: Primitive[] = [slabOf("dark", [[-0.25, y - 0.05], [0.25, y - 0.05], [0.25, y + 0.35], [-0.25, y + 0.35]], 0, h), box("hideB", 0.15, 0.035, h - 0.03, -0.18, y - 0.07, 0.02, 0.25), flat("sandB", 0.3, 0.013, 0.006, 9, 0, y - 0.25)];
  for (const s of [-1, 1]) out.push(rod([s * 0.31, y - 0.05, 0], [s * 0.3, y - 0.05, h + 0.06], 0.045, 0.04, "bark", 6), ...(hood ? [rod([s * 0.42, y - 0.48, 0], [s * 0.4, y - 0.46, h + 0.02], 0.038, 0.032, "barkB", 6)] : []));
  out.push(rod([-0.38, y - 0.05, h + 0.05], [0.38, y - 0.05, h + 0.05], 0.04, 0.04, "barkB", 6));
  if (hood) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = 0.56 - i * 0.19, b = a - 0.19, z = h - 0.02 + i * 0.15, p = sheet(["strawB", "straw", "strawC"][i], s > 0 ? [[a, y - 0.62, z], [a, y + 0.42, z], [b, y + 0.42, z + 0.16], [b, y - 0.62, z + 0.16]] : [[-a, y + 0.42, z], [-a, y - 0.62, z], [-b, y - 0.62, z + 0.16], [-b, y + 0.42, z + 0.16]], 0.05);
    if (p) out.push(p);
  }
  if (hood) out.push(rod([0, y - 0.66, h + 0.45], [0, y + 0.4, h + 0.45], 0.05, 0.05, "strawD", 6));
  void rng;
  return out;
}

/** A tuft of straw bound at the top, or a ridge of it with crossed sticks. */
function top(z: number, long: number, rng: Rng): Primitive[] {
  if (!long) return [cyl("strawD", 0.13, 0.07, 0, 0, z - 0.04, 9), cyl("strawC", 0.09, 0.2, 0, 0, z + 0.02, 8, 0.15), cyl("rope", 0.105, 0.04, 0, 0, z + 0.04, 8)];
  const out: Primitive[] = [rod([-long - 0.12, 0, z], [long + 0.12, 0, z], 0.1, 0.1, "strawD", 8)], n = Math.round(long * 5);
  for (let i = 0; i <= n; i++) { const x = -long + (i * 2 * long) / n; out.push(rod([x - 0.05, -0.2, z - 0.09], [x + 0.03, 0.09, z + 0.2], 0.02, 0.016, "bark", 5), rod([x + 0.05, 0.2, z - 0.09], [x - 0.03, -0.09, z + 0.2], 0.02, 0.016, "barkB", 5)); }
  void rng;
  return out;
}

const MUD = ["mud", "mudB", "mud", "mudC"], REED = ["reed", "reedB", "reed"], BARK = ["barkB", "bark", "barkB", "hideC"];

function hut(rng: Rng): Primitive[] {
  const out: Primitive[] = [...worn(1.42, 1.42, rng), ...hutWall(0.94, 0.74, 0, 9, MUD), ...thatch(1.24, 0.72, 1.12, 0, 9, 4), ...top(1.86, 0, rng), ...porch(-0.98, 0.64, rng)];
  for (let i = 0; i < 14; i++) { const [x, y] = polar(1.02, -1 + (i / 13) * (TAU - 1.15)); if (y > -0.85) out.push(rock(["stone1", "stone1B", "stone1C"][i % 3], x, y, 0.05, 0.11, 0.1, 0.08, rng, 0.2, 0)); }
  return [...out, ...jar(0.72, -1.08, 1), ...basket(-0.78, -1.02, 1.2, "leafC"), ...jar(0.95, -0.86, 0.75)];
}

/** An oval hut of reeds; the band under the eave is plaited. */
function oval(rng: Rng): Primitive[] {
  const L = 0.52, out: Primitive[] = [...worn(1.92, 1.42, rng), ...hutWall(0.9, 0.7, L, 7, REED), ...drawnOut([[0.95, 0.36], [0.95, 0.44]], L, 7, (i) => i % 2 ? "barkB" : "rope"), ...thatch(1.2, 0.7, 1.0, L, 7, 4, ["reed", "strawB", "straw"]), ...top(1.71, L, rng), ...porch(-0.94, 0.62, rng)];
  // two hides that dry on the thatch, wood along the wall
  const s = sheet("hide", [[0.72, -1.07, 0.86], [1.12, -1.02, 0.86], [1.02, -0.72, 1.16], [0.76, -0.74, 1.16]], 0.03);
  if (s) out.push(s);
  for (let i = 0; i < 7; i++) out.push(rod([-1.32 + (i % 4) * 0.13, -1.16, 0.07 + Math.floor(i / 4) * 0.12], [-1.32 + (i % 4) * 0.13, -0.86, 0.07 + Math.floor(i / 4) * 0.12], 0.06, 0.06, i % 2 ? "bark" : "barkB", 7));
  return [...out, ...stump(0.95, -1.16, 0.13, 0.2)];
}

/** Two round huts that meet, a covered way in between them. */
function twin(rng: Rng): Primitive[] {
  const one = (r: number, h: number, roles: string[]) => [...hutWall(r, h, 0, 8, roles), ...thatch(r + 0.28, h - 0.02, r * 1.2, 0, 8, 4), ...top(h + r * 1.2 + 0.01, 0, rng)];
  return [...worn(2.4, 1.44, rng), ...moved(one(0.94, 0.76, MUD), -1.12, 0.12), ...moved(one(0.76, 0.64, REED), 1.22, 0.02), ...moved(porch(-0.55, 0.66, rng), 0.2, -0.1), box("mudB", 1.0, 0.7, 0.62, 0.16, 0.1, 0), ...moved(turned(drawnOut([[0.56, 0.66], [0.3, 0.94], [0.05, 1.12]], 0.5, 6, (i) => i % 3 ? "straw" : "strawB"), 0), 0.12, 0.12), ...jar(-0.55, -0.98, 0.95), ...jar(-0.36, -1.12, 0.7), ...stump(1.05, -1.02, 0.13, 0.19), ...stump(1.42, -0.95, 0.11, 0.15), ...basket(1.86, -0.74, 1.1, "yellow")];
}

/** The long hut: bark on bent poles under a long straw roof, a door in the middle, smoke from two hearths. */
function longhut(rng: Rng): Primitive[] {
  const L = 1.18, out: Primitive[] = [...worn(2.48, 1.46, rng), ...hutWall(0.98, 0.8, L, 6, BARK), ...thatch(1.27, 0.8, 1.14, L, 6, 5), ...top(1.96, L, rng), ...porch(-1.0, 0.68, rng)];
  for (const x of [-1.4, -0.85, 0.85, 1.4]) out.push(rod([x, -1.02, 0], [x, -0.98, 0.8], 0.045, 0.04, "bark", 6));
  for (const x of [-1.12, 1.12]) out.push(box("dark", 0.26, 0.04, 0.2, x, -0.99, 0.42), ...[-0.06, 0.06].map((d) => box("barkB", 0.025, 0.05, 0.2, x + d, -1.0, 0.42)));
  // horns over the door, skins on the wall
  out.push(rock("bone", 0, -1.64, 1.1, 0.08, 0.07, 0.1, rng, 0.05, 1), ...[-1, 1].map((s) => rod([s * 0.05, -1.64, 1.13], [s * 0.26, -1.66, 1.3], 0.03, 0.008, "bone", 6)));
  return [...out, ...stump(0.75, -1.28, 0.13, 0.2), ...stump(1.05, -1.3, 0.11, 0.16), ...jar(-0.72, -1.26, 1.05), ...basket(-1.0, -1.22, 1.1), ...[0, 1].map((i) => rock("ivory", -0.6 + i * 0.09, 0, 2.2 + i * 0.2, 0.09 + i * 0.03, 0.09 + i * 0.03, 0.08, rng, 0.2, 0))];
}

/** The shared hearth: a great fire with a pot over it, trunks to sit on, a place worn by everybody. */
function hearth(rng: Rng): Primitive[] {
  const out: Primitive[] = [...worn(2.44, 2.44, rng), flat("sandB", 1.45, 0.013, 0.004, 22), flat("soot", 0.5, 0.016, 0.01, 13)];
  for (let i = 0; i < 12; i++) { const [x, y] = polar(0.52, (i / 12) * TAU); out.push(rock(["stone1", "stone1B", "stone1C"][i % 3], x, y, 0.06, 0.12, 0.1, 0.1, rng, 0.2, 0)); }
  for (let i = 0; i < 6; i++) { const [x, y] = polar(0.34, (i / 6) * TAU + 0.3); out.push(rod([x, y, 0.03], [x * 0.15, y * 0.15, 0.34], 0.05, 0.035, i % 2 ? "bark" : "barkB", 6)); }
  out.push(cyl("ember", 0.2, 0.1, 0, 0, 0.03, 8, 0.12), cyl("flame", 0.17, 0.5, 0, 0, 0.08, 7, 0), cyl("flameB", 0.1, 0.32, 0.05, -0.05, 0.08, 6, 0));
  for (let i = 0; i < 3; i++) { const [x, y] = polar(0.6, i * 2.09 + 0.5); out.push(rod([x, y, 0], [-x * 0.12, -y * 0.12, 1.25], 0.032, 0.026, "bark", 5)); }
  out.push(rod([0, 0, 1.12], [0, 0, 0.82], 0.012, 0.012, "rope", 4), ...spun([[0.08, 0.52], [0.2, 0.6], [0.21, 0.74], [0.16, 0.82]], 9, () => "soot"));
  // trunks and stumps in a ring, open toward the way in
  for (const [a, l] of [[0.35, 0.5], [1.35, 0.55], [2.4, 0.5], [3.35, 0.42]]) { const [x, y] = polar(1.34, a), [u, v] = [-Math.sin(a) * l, Math.cos(a) * l]; out.push(rod([x - u, y - v, 0.13], [x + u, y + v, 0.13], 0.13, 0.12, "bark", 9), rod([x + u, y + v, 0.13], [x + u * 1.03, y + v * 1.03, 0.13], 0.1, 0.1, "cut", 9)); }
  for (const a of [-0.5, -0.95, -2.2, -2.65]) { const [x, y] = polar(1.3, a); out.push(...stump(x, y, 0.13, 0.19)); }
  out.push(...[[0.95, 1.7, 0.3], [-1.55, 1.15, 1.4]].map(([x, y, a]) => box(a < 1 ? "hide" : "hideB", 0.6, 0.42, 0.015, x, y, 0.02, a)));
  return [...out, ...jar(1.7, 0.85, 1.2), ...jar(1.92, 0.62, 0.9), ...basket(-1.85, -0.35, 1.2, "leafC"), ...basket(1.8, -0.7, 1.1, "red")];
}

/** The store pit: a hole lined with stones and clay under a low cone of straw propped open. */
function pit(rng: Rng): Primitive[] {
  const out: Primitive[] = [...worn(0.95, 0.95, rng), flat("dark", 0.44, 0.014, 0.01, 14, 0, 0.05)];
  for (let i = 0; i < 13; i++) { const [x, y] = polar(0.5, (i / 13) * TAU); out.push(rock(["mudC", "stone1", "stone1C"][i % 3], x, y + 0.05, 0.07, 0.12, 0.1, 0.1, rng, 0.2, 0)); }
  for (const [x, y, z] of [[-0.62, -0.4, 0.72], [0.62, -0.4, 0.72], [0.6, 0.6, 0.5], [-0.6, 0.6, 0.5]]) out.push(rod([x, y, 0], [x, y, z], 0.045, 0.035, "bark", 6));
  out.push(...moved(thatch(0.94, 0, 0.62, 0, 7, 3), 0, 0.08, 0.68), ...moved(top(0, 0, rng), 0, 0.08, 1.31));
  return [...out, ...jar(-0.2, -0.12, 0.95), ...jar(0.12, 0.05, 1), ...basket(0.7, -0.66, 1, "yellow"), ...jar(-0.72, -0.68, 0.8)];
}

/** Fish and strips of meat that dry on crossed poles. */
function racks(rng: Rng): Primitive[] {
  const out: Primitive[] = [...worn(0.94, 0.94, rng)];
  for (const y of [0.05, 0.6]) {
    for (const x of [-0.72, 0.72]) for (const d of [-0.18, 0.18]) out.push(rod([x, y + d, 0], [x * 0.98, y - d * 0.35, 1.0], 0.034, 0.026, "bark", 6));
    out.push(rod([-0.84, y, 0.9], [0.84, y, 0.9], 0.03, 0.028, "barkB", 6));
    for (let i = 0; i < 8; i++) { const x = -0.6 + i * 0.17; out.push(y > 0.3 ? box("meat", 0.09, 0.03, 0.3 + (i % 3) * 0.05, x, y, 0.56 - (i % 3) * 0.05) : rock("fish", x, y, 0.72, 0.045, 0.03, 0.17, rng, 0.05, 0), box("rope", 0.02, 0.03, 0.06, x, y, 0.86)); }
  }
  return [...out, cyl("soot", 0.2, 0.012, -0.1, -0.5, 0.012, 9), ...[0, 1, 2, 3].map((i) => rock("stone1B", -0.1 + polar(0.22, i * 1.57)[0], -0.5 + polar(0.22, i * 1.57)[1], 0.05, 0.08, 0.07, 0.06, rng, 0.2, 0)), rock("ivory", -0.1, -0.48, 0.3, 0.08, 0.08, 0.1, rng, 0.2, 0), ...basket(0.5, -0.6, 1.1, "fish")];
}

/** A patch of roots and beans, not in rows. */
function patch(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y, a, b] of [[-0.42, 0.36, 0.44, 0.38], [0.45, 0.42, 0.38, 0.4], [-0.38, -0.44, 0.46, 0.34], [0.46, -0.36, 0.4, 0.4]]) {
    out.push({ shape: "frustum", r0: a, r1: a * 0.8, h: 0.07, sides: 11, role: "soil", pos: [x, y, 0], scale: [1, b / a, 1] } as Primitive);
    for (let i = 0; i < 7; i++) { const [u, v] = polar(i ? a * 0.55 : 0, i * 1.05); out.push(rock(["leaf", "leafC", "leafB"][Math.floor(rng() * 3)], x + u, y + v * (b / a), 0.13, 0.09, 0.09, 0.09, rng, 0.25, 0)); }
  }
  // beans up three poles, a gourd
  for (const [x, y] of [[0.45, 0.42], [-0.42, 0.36]]) { for (let i = 0; i < 3; i++) { const [u, v] = polar(0.22, i * 2.09); out.push(rod([x + u, y + v, 0], [x - u * 0.1, y - v * 0.1, 0.85], 0.02, 0.016, "barkB", 5)); } for (let i = 0; i < 5; i++) out.push(rock(i % 2 ? "leaf" : "leafB", x + (i % 2 - 0.5) * 0.12, y + ((i % 3) - 1) * 0.07, 0.25 + i * 0.12, 0.11 - i * 0.012, 0.11 - i * 0.012, 0.09, rng, 0.25, 0)); }
  return [...out, rock("yellow", 0.62, -0.52, 0.12, 0.09, 0.09, 0.08, rng, 0.05, 1), rock("ochre", 0.3, -0.25, 0.12, 0.1, 0.1, 0.08, rng, 0.05, 1)];
}

/** A shade of branches on four forked posts, mats under it, a hide being scraped. */
function shade(rng: Rng): Primitive[] {
  const out: Primitive[] = [...worn(0.96, 0.96, rng), box("reed", 0.7, 0.5, 0.02, -0.25, 0.25, 0.015, 0.2), box("hideB", 0.5, 0.4, 0.02, 0.42, 0.35, 0.02, -0.3)];
  for (const [x, y, z] of [[-0.8, -0.62, 1.0], [0.8, -0.66, 1.06], [0.76, 0.74, 0.84], [-0.78, 0.76, 0.8]]) out.push(rod([x, y, 0], [x * 0.98, y, z], 0.045, 0.035, "bark", 6));
  for (let i = 0; i < 9; i++) { const x = -0.92 + i * 0.23, s = sheet(["reed", "strawB", "reedB", "straw"][i % 4], [[x, -0.82 - rng() * 0.1, 1.05], [x + 0.25, -0.82 - rng() * 0.08, 1.06], [x + 0.25, 0.9, 0.82], [x, 0.9, 0.82]], 0.05); if (s) out.push(s); }
  out.push(...[-0.62, 0.72].map((y) => rod([-0.95, y, y < 0 ? 1.0 : 0.8], [0.95, y, y < 0 ? 1.05 : 0.83], 0.035, 0.035, "barkB", 6)));
  return [...out, ...stump(-0.45, -0.5, 0.12, 0.18), ...stump(0.35, -0.55, 0.12, 0.18), ...jar(0.7, -0.2, 0.9)];
}

/** The grain place: a wooden mortar and its pestle, baskets of grain, a grinding stone on a mat of straw. */
const mortar = (rng: Rng): Primitive[] => [flat("sandB", 0.39, 0, 0.012, 14), flat("strawB", 0.33, 0.012, 0.008, 11),
  // the mortar and its pestle
  cyl("barkB", 0.12, 0.08, -0.08, 0.16, 0.02, 10, 0.1), cyl("bark", 0.1, 0.12, -0.08, 0.16, 0.1, 10, 0.13), cyl("barkB", 0.13, 0.22, -0.08, 0.16, 0.22, 10, 0.18), cyl("rope", 0.165, 0.035, -0.08, 0.16, 0.34, 10, 0.172),
  cyl("cut", 0.185, 0.03, -0.08, 0.16, 0.44, 10), cyl("straw", 0.14, 0.012, -0.08, 0.16, 0.472, 10),
  rod([-0.08, 0.16, 0.45], [-0.23, 0.2, 0.88], 0.042, 0.035, "cut", 7), rock("cut", -0.235, 0.202, 0.9, 0.055, 0.055, 0.055, rng, 0, 1),
  // two baskets of grain
  ...[[0.21, 0.07, 1.25], [0.07, -0.23, 1.05]].flatMap(([x, y, k]) => [...basket(x, y, k), cyl("yellow", 0.135 * k, 0.085 * k, x, y, 0.175 * k, 10, 0.02)]),
  // the grinding stone and its roller
  rock("stone1", -0.21, -0.13, 0.065, 0.15, 0.13, 0.065, () => 0.5, 0.12, 1), flat("yellow", 0.07, 0.118, 0.016, 9, -0.21, -0.13), rod([-0.29, -0.11, 0.16], [-0.15, -0.16, 0.16], 0.038, 0.038, "stone1C", 8)];
const pile = (): Primitive[] => [...Array.from({ length: 9 }, (_, i) => { const k = i < 4 ? [i, 0] : i < 7 ? [i - 3.5, 1] : [i - 6, 2]; return [rod([-0.3 + k[0] * 0.17, -0.2, 0.09 + k[1] * 0.15], [-0.3 + k[0] * 0.17, 0.3, 0.09 + k[1] * 0.15], 0.082, 0.082, i % 2 ? "bark" : "barkB", 8), rod([-0.3 + k[0] * 0.17, -0.215, 0.09 + k[1] * 0.15], [-0.3 + k[0] * 0.17, -0.2, 0.09 + k[1] * 0.15], 0.065, 0.065, "cut", 8)]; }).flat()];
const frame = (): Primitive[] => { const s = sheet("hide", [[-0.24, 0, 0.3], [0, 0, 0.22], [0.24, 0, 0.3], [0.27, 0, 0.62], [0.2, 0, 0.94], [-0.2, 0, 0.94], [-0.27, 0, 0.62]], 0.03); return [...[-1, 1].flatMap((d) => [rod([d * 0.4, 0, 0], [d * 0.33, 0, 1.15], 0.032, 0.026, "bark", 6), rod([d * 0.36, 0.3, 0], [d * 0.34, 0.01, 0.9], 0.024, 0.02, "barkB", 5)]), ...[0.16, 1.02].map((z) => rod([-0.42, 0, z], [0.42, 0, z], 0.026, 0.026, "barkB", 6)), ...(s ? [s] : []), ...[[-0.24, 0.3], [0.24, 0.3], [0.2, 0.94], [-0.2, 0.94]].map(([x, z]) => beam("rope", [x, 0, z], [x * 1.5, 0, z > 0.6 ? 1.0 : 0.18], 0.016))]; };

/** The totem of the hamlet by the way in: a bent trunk with a hanging hide lamp, no colour but ochre. */
const sign = (rng: Rng): Primitive[] => [rod([0, 0.1, 0], [0.04, 0.08, 0.9], 0.07, 0.055, "bark", 7), rod([0.04, 0.08, 0.86], [-0.02, -0.26, 1.08], 0.045, 0.03, "barkB", 6), rod([-0.02, -0.25, 1.08], [-0.02, -0.25, 0.9], 0.01, 0.01, "rope", 4), cyl("hide", 0.05, 0.16, -0.02, -0.25, 0.72, 8, 0.1), cyl("flameB", 0.06, 0.06, -0.02, -0.25, 0.86, 7, 0.02), rock("bone", 0.05, 0.02, 0.97, 0.09, 0.08, 0.1, rng, 0.05, 1), ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "stone1" : "stone1C", polar(0.22, i * 1.26)[0], 0.08 + polar(0.2, i * 1.26)[1], 0.05, 0.1, 0.09, 0.08, rng, 0.2, 0))];
const tuft = (rng: Rng): Primitive[] => [...Array.from({ length: 9 }, (_, i) => rod([0, 0, 0.02], [polar(0.26, i * 0.7)[0], polar(0.26, i * 0.7)[1], 0.26 + (i % 3) * 0.1], 0.03, 0.008, i % 3 ? "leaf" : "strawC", 4)), rock("stone1", 0.24, 0.22, 0.04, 0.11, 0.09, 0.08, rng, 0.2, 0)];
const berries = (rng: Rng): Primitive[] => [...bush(0, 0, 0, 0.24, rng), ...[0, 1, 2, 3, 4].map((i) => rock("red", Math.cos(i * 1.3) * 0.18, Math.sin(i * 1.3) * 0.18, 0.24, 0.035, 0.035, 0.035, rng, 0, 0))];
const stones = (rng: Rng): Primitive[] => [rock("stone1", 0, 0.05, 0.1, 0.24, 0.19, 0.15, rng, 0.18, 1), rock("stone1C", 0.24, -0.1, 0.05, 0.12, 0.11, 0.08, rng, 0.2, 0), ...bush(-0.24, -0.12, 0, 0.11, rng)];

const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
export const HOMES1: Record<string, Model> = {
  hearth: one(5, 5, hearth), hut: one(3, 3, hut), oval: one(4, 3, oval), twin: one(5, 3, twin), longhut: one(5, 3, longhut), pit: one(2, 2, pit), racks: one(2, 2, racks), patch: one(2, 2, patch), shade: one(2, 2, shade),
  sign1: one(1, 1, sign), plants1: { w: 1, d: 1, parts: { A: tuft, B: stones, C: berries } }, thing1: { w: 1, d: 1, parts: { A: mortar, B: pile, C: frame } },
};
