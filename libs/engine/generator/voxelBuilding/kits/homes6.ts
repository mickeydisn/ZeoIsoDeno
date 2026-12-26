/**
 * Homes, age 6: round houses of ivory in stacked floors, their glass set back behind terraces that are gardens. Those
 * that stand apart are in homes6Apart.ts, the court and the garden things in homes6Yard.ts. Pure.
 */
import { HOMES6_APART } from "./homes6Apart.ts";
import { HOMES6_YARD } from "./homes6Yard.ts";
import { archway, band, beam, box, cyl, disc, dome, drawn, hedge, joined, JOINS, layer, type Model, moved, planter, portal, type Primitive, Q, ribbon, type Rng, rock, rod, round, sheet, sides, slab, smoothGround, TAU, turned, vault, type Vec3 } from "./electricTools.ts";
/** The side doors, the stacked floors and the garden roof of a house `floors` high, its front bands in `role`. */
export function terraces(part: string, rng: Rng, floors: number, role: string, r = 0.62): { body: Primitive[]; top: number } {
  const F = 0.68, out: Primitive[] = [...layer(part, "slab6D", 0, 0.06, 0.1, r), ...layer(part, "pane6", 0.06, 0.66, -0.14, r), ...layer(part, "shell6C", 0.66, 0.78, 0.06, r), ...band(part, "glow6", 0.63, 0.04, 0.03, r)];
  for (let f = 1; f < floors; f++) {
    const z = 0.78 + (f - 1) * F, back = f % 2 ? -0.16 : -0.1;
    out.push(...layer(part, f % 2 ? "glass6" : "glass6B", z, z + F - 0.12, back, r), ...layer(part, "shell6", z + F - 0.12, z + F, 0.04, r));
    // a parapet of enamel, the green behind it
    out.push(...layer(part, f % 2 ? role : "shell6C", z, z + 0.13, 0.05, r), ...layer(part, "soil6", z + 0.1, z + 0.135, 0.0, r));
  }
  const top = 0.78 + (floors - 1) * F;
  for (const { d, x0, x1, door } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -1.5 ? x0 : x0 + r * 0.8, b = x1 === 1.5 ? x1 : x1 - r * 0.8;
    for (let f = 1; f < floors; f++) { const z = 0.78 + (f - 1) * F, y = -1.2 + (f % 2 ? 0.16 : 0.1); s.push(...ribbon(a, b, y, z + 0.13, F - 0.25, 0.3, 0.42, f * 3 + d), ...(f % 2 ? hedge(a, b, -1.17, z + 0.12, rng, 0.11) : [])); }
    s.push(...(door ? [...ribbon(a, -0.4, -1.06, 0.06, 0.57, 0.28, 0.6, d), ...ribbon(0.4, b, -1.06, 0.06, 0.57, 0.28, 0.6, d + 2), ...moved(portal(0, 0, 0.5, 0.56, role), 0, -1.08), box("shell6C", 1.0, 0.34, 0.06, 0, -1.28, 0.66), box("glow6", 1.0, 0.03, 0.03, 0, -1.45, 0.675)] : ribbon(a, b, -1.06, 0.06, 0.57, 0.28, 0.5, d)));
    out.push(...turned(s, d * Q));
  }
  // over a lower neighbour its joint is seen: bars and light there too
  JOINS[part].forEach((open, d) => { if (open) for (let f = 1; f < floors; f++) out.push(...turned(ribbon(-1, 1, -1.49, 0.91 + (f - 1) * F, F - 0.25, 0.3, 0.42, f * 5 + d), d * Q)); });
  return { body: out, top };
}
/** The great house: five floors, a garden and a dome of glass on its roof. */
const ring6: Model = joined((part, rng) => {
  const { body, top } = terraces(part, rng, 5, "cor6");
  body.push(...lawn(part, top), ...dome(0.2, 0.2, top + 0.14, 0.62, 0.52), cyl("shell6B", 0.7, 0.08, 0.2, 0.2, top + 0.1, 16));
  for (let i = 0; i < 7; i++) body.push(rock(i % 3 ? "leaf" : "leafC", -0.85 + rng() * 0.35 + (i > 3 ? i * 0.24 - 0.6 : 0), i > 3 ? -0.85 : -0.8 + i * 0.45, top + 0.22, 0.15, 0.15, 0.13, rng, 0.2, 0));
  return body;
});
/** A roof of grass in its rim. */
const lawn = (part: string, z: number, r = 0.62): Primitive[] => [...layer(part, "shell6C", z, z + 0.12, 0.05, r), ...layer(part, "leafB", z + 0.09, z + 0.13, -0.06, r)];
/** The low house: three floors in mint, a roof one lives on: trees, a pergola, sun panels in petals. */
const wave6: Model = joined((part, rng) => {
  const { body, top } = terraces(part, rng, 3, "min6", 0.8), z = top + 0.13;
  body.push(...lawn(part, top, 0.8), slab("slab6C", disc(0.62, 0.3, 0.3), z, z + 0.02), slab("min6", disc(0.3, 0.3, 0.3), z, z + 0.035));
  for (const [x, y] of [[-0.75, -0.55], [-0.7, 0.6], [0.55, -0.8]]) body.push(cyl("bark", 0.035, 0.24, x, y, z, 6), rock("leaf", x, y, z + 0.38, 0.22, 0.22, 0.2, rng, 0.2, 0), rock("leafC", x - 0.08, y - 0.08, z + 0.46, 0.12, 0.12, 0.11, rng, 0.2, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, p = (r: number, up: number): Vec3 => [0.3 + Math.cos(a) * r, 0.3 + Math.sin(a) * r, z + up]; const e = (r: number, up: number, o: number): Vec3 => [0.3 + Math.cos(a + o) * r, 0.3 + Math.sin(a + o) * r, z + up]; for (const [role, k, h] of [["shell6C", 1, 0], ["azu6B", 0.88, 0.012]] as const) { const l = sheet(role, [e(0.12, 0.52 + h, -0.4), e(0.56 * k, 0.68 + h, -0.42 * k), e(0.56 * k, 0.68 + h, 0.42 * k), e(0.12, 0.52 + h, 0.4)], 0.02); if (l) body.push(l); } body.push(beam("chr6", p(0.02, 0.4), p(0.4, 0.58), 0.02)); }
  return [...body, rod([0.3, 0.3, z], [0.3, 0.3, z + 0.54], 0.045, 0.035, "chr6", 8), rock("glow6", 0.3, 0.3, z + 0.6, 0.08, 0.08, 0.08, rng, 0, 1)];
});
/** The tall house: six floors, very round, a fin of light up its front, a pool under a wing on its roof. */
const prow6: Model = joined((part, rng) => {
  const { body, top } = terraces(part, rng, 6, "azu6", 1.05), z = top + 0.12;
  body.push(...layer(part, "shell6C", top, z, 0.05, 1.05), ...layer(part, "wood6", z - 0.02, z + 0.015, -0.08, 1.05), slab("shell6C", round([-0.75, 0.35, -0.62, 0.1], 0.3), z, z + 0.08), slab("glass6", round([-0.75, 0.35, -0.62, 0.1], 0.3, -0.07), z, z + 0.09));
  // the wing on its posts, plants, the lift house
  body.push(...[[-0.7, 0.5], [0.7, 0.5]].map(([x, y]) => rod([x, y, z], [x, y, z + 0.6], 0.03, 0.03, "chr6", 6)), drawn("shell6", [[0.05, 0.62], [0.9, 0.5], [0.95, 0.56], [0.1, 0.74]].map(([a, u]): [number, number] => [a, z + u]), "x", -0.95, 0.95), box("glow6", 1.8, 0.03, 0.03, 0, 0.06, z + 0.63), slab("azu6", disc(0.24, 0.55, 0.3), z, z + 0.5), ...planter(0.72, -0.3, z, 0.15, rng), ...planter(-0.2, 0.55, z, 0.14, rng, "yellow"));
  const s = sides(part).find((o) => o.door)!;
  body.push(...turned([-0.42, 0.42].flatMap((x) => [box("shell6C", 0.09, 0.2, top - 0.6, x, -1.24, 0.78), box("glow6", 0.03, 0.03, top - 0.7, x, -1.35, 0.84)]), s.d * Q));
  return body;
});
/** The passage: an arch under two floors of homes, a garden bridge over them. */
function through(rng: Rng): Primitive[] {
  const z = 1.24, F = 0.68, out: Primitive[] = [...archway(z, "shell6", "cor6")];
  for (const d of [1, 3]) for (const t of [-1, 1]) out.push(...turned([box("pane6", 0.68, 0.04, 0.8, t * 1.06, -1.2, 0.12), ...ribbon(t * 1.06 - 0.33, t * 1.06 + 0.33, -1.22, 0.13, 0.78, 0.22, 0.6, d + t)], d * Q));
  for (let f = 0; f < 2; f++) {
    const y = z + f * F;
    out.push(...layer("Line", f ? "glass6B" : "glass6", y, y + F - 0.12, -0.14, 0), ...layer("Line", "shell6", y + F - 0.12, y + F, 0.04, 0), ...layer("Line", f ? "shell6C" : "ros6", y, y + 0.13, 0.05, 0), ...layer("Line", "soil6", y + 0.1, y + 0.135, 0, 0));
    for (const d of [0, 1, 2, 3]) out.push(...turned(d % 2 ? [...ribbon(-1.45, 1.45, -1.06, y + 0.13, F - 0.25, 0.3, 0.45, f * 3 + d), ...(f ? [] : hedge(-1.4, 1.4, -1.17, y + 0.12, rng, 0.11))] : ribbon(-1, 1, -1.49, y + 0.13, F - 0.25, 0.3, 0.45, f * 3 + d), d * Q));
  }
  const top = z + 2 * F;
  // the bridge of glass along the roof
  out.push(...lawn("Line", top, 0), ...vault({ half: 0.42, z: top + 0.16, rise: 0.62, b0: -1.45, b1: 1.45, axis: "y", role: "glass6C", rib: "chr6", ribs: 5, glass: false }));
  for (const x of [-0.85, 0.85]) for (let i = 0; i < 5; i++) out.push(rock(i % 2 ? "leaf" : "leafC", x + rng() * 0.1, -1.2 + i * 0.58, top + 0.23, 0.17, 0.17, 0.14, rng, 0.2, 0));
  return out;
}
export const HOMES6: Record<string, Model> = { ring6, wave6, prow6, gate6: { ...ring6, parts: { ...ring6.parts, Line: through } }, ...HOMES6_APART, ...HOMES6_YARD, ground6: smoothGround(["slab6C", "ros6", "slab6"], "min6") };
