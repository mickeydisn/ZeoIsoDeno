/**
 * The annexes of age 6 that are a part of their house. On the podium of a house, in place of what it has there
 * (houseTower.ts, `flat`): `lift6`, capsules on their rails up the corner to a garden in the sky, and `magnet6`, the great
 * horseshoe on its drum, in a bend; `bistro6`, a terrace under a giant parasol, and `bulb6`, the great lamp in its screw,
 * over a crossing. `winter6`, a glasshouse that opens like a lotus, is the round end of a wing. Pure.
 */
import { CRAFT6_KINDS, HOME6_KINDS } from "../../building/grow/families/quarters6Kinds.ts";
import { apron, beam, box, cyl, disc, drawn, hedge, insulator, layer, type Model, moved, planter, portal, type Primitive, Q, ribbon, rock, rod, type Rng, sheet, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";
import { hall6 } from "./halls6New.ts";
import { hallRows, head } from "./headTools.ts";
import { palm, table, tree } from "./homes6Apart.ts";
import { HOMES6_TOWERS, terraces } from "./homes6Towers.ts";
import { hostsOf, round, type Tower, towerModels } from "./houseTower.ts";

const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, () => 0.5, 0, 1);
/** A path of straight pieces through `pts`. */
const path = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));
/** The new roof of a podium: a rim round its edge, `floor` inside it. `r`: its round corners. */
const roofOf = (part: string, z: number, r: number, floor: string): Primitive[] => [...layer(part, "shell6C", z - 0.03, z + 0.07, 0.05, r), ...layer(part, floor, z, z + 0.09, -0.12, r)];
/** A pane of four corners that need not lie flat. */
const pane = (role: string, [a, b, c, d]: Vec3[]): Primitive[] => [sheet(role, [a, b, c], 0.02), sheet(role, [a, c, d], 0.02)].filter((p): p is Primitive => !!p);

// ---------- lift6: rails up the corner, capsules of coral, a saucer of gardens on a slender stem ----------
/** The stem and the saucer stand here, the rails climb there: the corner that looks at us. */
const STEM = -0.36, FOOT = -1.21;
/** A capsule on the rails: its shell, its ring of lit windows, who rides it. */
const capsule = (x: number, y: number, z: number, role: string): Primitive[] => [
  ...spun([[0.04, z - 0.3], [0.2, z - 0.24], [0.29, z - 0.08]], 14, () => role, x, y), ...spun([[0.29, z - 0.08], [0.3, z + 0.14]], 14, (i) => i % 3 ? "lit6" : "glass6C", x, y), ...spun([[0.31, z + 0.13], [0.24, z + 0.29], [0.1, z + 0.36], [0.02, z + 0.37]], 14, (_, k) => k ? role : "shell6C", x, y),
  cyl("shell6C", 0.315, 0.04, x, y, z - 0.1, 14),
];
/** The two rails and their ties, along the points of the middle line. */
function rails(pts: Vec3[]): Primitive[] {
  const d = 0.13, side = (s: number) => pts.map(([x, y, z]): Vec3 => [x + s * d, y - s * d, z]);
  return [...path("chr6", side(1), 0.055), ...path("chr6", side(-1), 0.055), ...pts.map((_, i) => beam("glow6", side(1)[i], side(-1)[i], 0.04))];
}
const lift: Tower<number> = {
  base: ({ ridge: P, at }, r) => {
    const { ring } = round(16), up = Array.from({ length: 9 }, (_, i): Vec3 => [FOOT, FOOT, 0.12 + (i * (at - 0.12)) / 8]);
    return [
      ...roofOf("Turn", P, r, "leafB"), ...moved([...ring([[0.86, P], [0.86, P + 0.16], [0.6, P + 0.17]], () => "shell6C"), ...ring([[0.5, P], [0.5, at]], (i) => i % 2 ? "glass6" : "glass6C"), ...ring([[0.53, at - 0.2], [0.53, at - 0.12]], () => "cor6")], STEM, STEM),
      // the platform at the foot, the first capsule against the corner
      slab("slab6C", disc(0.27, FOOT, FOOT), 0, 0.1), slab("cor6", disc(0.24, FOOT, FOOT), 0.1, 0.12), ...rails(up), ...capsule(FOOT + 0.02, FOOT + 0.02, 1.5, "cor6"),
    ];
  },
  top: (rng) => {
    const { ring, each, apothem } = round(16), Z = 2.75, D: [number, number][] = [[0.52, Z - 0.42], [0.86, Z - 0.2], [1.1, Z - 0.02]], T = Z + 0.4;
    const bend = Array.from({ length: 9 }, (_, i): Vec3 => { const t = i / 8, k = FOOT + 0.36 * t * t * t; return [k, k, t * (Z - 0.1)]; });
    return [
      ...moved([
        // the stem of glass, its rings
        ...ring([[0.5, 0], [0.42, 1.2], [0.52, Z - 0.42]], (i) => i % 2 ? "glass6" : "glass6C"), ...[0.35, 0.95, 1.55, 2.1].flatMap((z) => ring([[0.5, z], [0.53, z + 0.04], [0.5, z + 0.08]], () => "shell6C")),
        // the saucer: a hull of ivory, a belt of lit windows, a coral brim
        ...ring(D, (_, k) => k ? "shell6" : "shell6B"), ...ring([[1.06, Z - 0.02], [1.06, Z + 0.26]], (i) => i % 3 ? "lit6" : "glass6B"), ...each(() => [box("chr6", 0.03, 0.04, 0.28, 0.2, -apothem(1.06), Z - 0.02)]),
        ...ring([[1.06, Z + 0.24], [1.13, Z + 0.28], [1.13, Z + 0.38], [1.02, T], [0.98, T - 0.06]], (_, k) => k === 1 ? "cor6" : "shell6C"), ...ring([[1.1, Z - 0.05], [1.12, Z - 0.02], [1.08, Z + 0.01]], () => "glow6"), slab("leafB", disc(1.0, 0, 0, 24), T - 0.08, T - 0.04),
        // the garden in the sky: trees, a pavilion of light
        ...tree(0.42, 0.3, T - 0.04, 0.3, 0.42, rng), ...tree(-0.34, 0.52, T - 0.04, 0.24, 0.3, rng), ...tree(0.6, -0.3, T - 0.04, 0.2, 0.2, rng), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ball(i % 2 ? "leaf" : "leafC", Math.cos(i * 0.8 + 2.4) * 0.84, Math.sin(i * 0.8 + 2.4) * 0.84, T + 0.03, 0.12)),
        ...spun([[0.26, T - 0.04], [0.27, T + 0.2], [0.2, T + 0.36], [0.02, T + 0.44]], 12, (i, k) => k ? "cor6" : i % 2 ? "lit6" : "glass6C", -0.25, -0.25),
      ], STEM, STEM),
      ...rails(bend), ...capsule(bend[4][0], bend[4][1], bend[4][2], "min6"),
    ];
  },
};

// ---------- bistro6: a low round room, its terrace on the roof under a giant parasol ----------
const bistro: Tower<number> = {
  base: ({ ridge: P, at }, r) => {
    const { ring, each, apothem, side } = round(16), R = 1.1, a = apothem(R), w = side(R);
    return [
      ...roofOf("Fork", P, r, "wood6"), ...ring([[R + 0.1, P], [R + 0.1, P + 0.12], [R, P + 0.13]], () => "shell6B"), ...ring([[R, P + 0.1], [R, at]], (i) => i % 3 ? "lit6" : "glass6B"),
      ...each(() => [box("shell6C", 0.05, 0.05, at - P - 0.1, -w / 2, -a, P + 0.1), box("chr6", w, 0.04, 0.03, 0, -a - 0.005, P + 0.42)]),
    ];
  },
  top: (rng) => {
    const n = 16, { ring, each, apothem, side } = round(n), R = 1.1, C = 1.7, hem = 1.46, rib: [number, number][] = [[hem, C], [1.2, C + 0.24], [0.8, C + 0.48], [0.36, C + 0.64], [0.05, C + 0.7]], stripe = (i: number) => i % 2 ? "cor6" : "shell6C";
    const stool = (i: number) => turned(table(0, -0.72, ["cor6", "min6", "och6"][i % 3], rng).filter((_, k) => k > 2 || k === 1), (i / 5) * TAU + 0.3);
    return [
      // the awning over the windows, scalloped
      ...ring([[R, 0.14], [R + 0.3, -0.02], [R + 0.3, -0.09]], stripe), ...ring([[R, 0.02], [R + 0.04, 0.16], [R + 0.04, 0.26], [0.4, 0.27]], () => "shell6C"), slab("wood6", disc(R - 0.06, 0, 0, 24), 0.24, 0.28),
      // the rail, the tables, the bar round the mast
      ...each(() => [box("chr6", 0.03, 0.03, 0.3, 0, -apothem(R) + 0.02, 0.26), box("chr6", side(R), 0.03, 0.03, 0, -apothem(R) + 0.02, 0.55)]), ...moved([0, 1, 2, 3, 4].flatMap(stool), 0, 0, 0.28),
      ...spun([[0.28, 0.28], [0.3, 0.6]], 12, (i) => i % 2 ? "min6" : "min6B"), cyl("shell6C", 0.36, 0.05, 0, 0, 0.6, 14), rod([0, 0, 0.6], [0, 0, C + 0.7], 0.07, 0.06, "wood6B", 10),
      // the parasol: stripes of coral and ivory, its valance, its stays, a golden knob
      ...ring(rib, stripe), ...ring([[hem, C - 0.17], [hem, C + 0.01]], (i) => i % 2 ? "cor6B" : "shell6B"), ...each((i) => i % 2 ? [rod([0, 0, C - 0.3], [0, -1.25, C + 0.1], 0.022, 0.022, "wood6", 5)] : []), ...each(() => [ball("lit6", 0, -apothem(hem) + 0.06, C - 0.22, 0.055)]),
      ball("och6", 0, 0, C + 0.8, 0.13),
    ];
  },
};

// ---------- magnet6: a round works, the huge red horseshoe upright on its coil ----------
const magnet: Tower<null> = {
  base: ({ ridge: P, at }) => { const { ring } = round(20); return [...roofOf("Turn", P, 0.5, "slab6B"), ...ring([[1.2, P], [1.2, P + 0.16], [1.12, P + 0.2]], () => "red6"), ...ring([[1.1, P + 0.18], [1.1, at]], (i) => i % 4 ? "glass6B" : "lit6")]; },
  top: () => {
    const n = 20, R = 1.1, { ring, each, apothem, side } = round(n), a = apothem(R), w = side(R), F = 0.86, A = 0.9, B = 0.44, Z = F + 0.42 + A, T = Z + 0.5, out: Primitive[] = [];
    out.push(...ring([[R, 0], [R, F]], (i) => i % 3 ? "glass6" : "lit6"), ...each((i) => [box(i % 2 ? "chr6" : "cop6", 0.05, 0.06, F, -w / 2, -a, 0)]), ...ring([[R + 0.02, 0.1], [R + 0.07, 0.13], [R + 0.07, 0.27], [R + 0.02, 0.3]], () => "red6"), ...ring([[R, F - 0.08], [R + 0.14, F - 0.02], [R + 0.14, F + 0.08], [0.3, F + 0.09]], (_, k) => k === 1 ? "glow6" : "shell6C"));
    // the coil, its collar, insulators about it
    for (let i = 0; i < 4; i++) out.push(...ring([[0.78, F + 0.08 + i * 0.08], [0.9, F + 0.12 + i * 0.08], [0.78, F + 0.16 + i * 0.08]], () => i % 2 ? "cop6" : "cop6B"));
    out.push(cyl("shell6C", 0.84, 0.05, 0, 0, F + 0.4, 20), ...[0, 1, 2, 3].flatMap((i) => insulator(Math.cos(i * Q) * 1.02, Math.sin(i * Q) * 1.02, F + 0.08, 1.1)));
    // the horseshoe, seen from every side: a half ring and two arms, poles of chrome and gold
    const at = (r: number, t: number): [number, number] => [Math.cos(t) * r, Z + Math.sin(t) * r], shoe: Primitive[] = [];
    for (let i = 0; i < 14; i++) { const t = Math.PI * (1 + i / 14), u = Math.PI * (1 + (i + 1) / 14); shoe.push(drawn("red6", [at(A, t), at(A, u), at(B, u), at(B, t)], "y", -0.25, 0.25)); }
    for (const s of [-1, 1]) { const x = (s * (A + B)) / 2, k = A - B; shoe.push(box("red6", k, 0.5, T - Z, x, 0, Z), box("shell6C", k + 0.05, 0.55, 0.07, x, 0, T), box("chr6", k, 0.5, 0.26, x, 0, T + 0.07), box("och6", k + 0.06, 0.56, 0.08, x, 0, T + 0.33)); }
    for (const [rise, d] of [[0.06, 0], [0.24, -0.14], [0.4, 0.12]]) shoe.push(...path("glow6", Array.from({ length: 9 }, (_, i): Vec3 => { const t = i / 8; return [-0.5 + t, d, T + 0.42 + Math.sin(t * Math.PI) * rise + (i % 2 ? 0.06 : 0)]; }), 0.05));
    return [...out, ...shoe];
  },
};

// ---------- bulb6: over the crossing, a great lamp in its screw of copper ----------
const bulb: Tower<null> = {
  base: ({ ridge: P, at }) => {
    const { ring, each } = round(16), out: Primitive[] = [...roofOf("Fork", P, 0.5, "slab6B"), ...ring([[1.14, P], [1.14, P + 0.12], [0.98, P + 0.2], [0.86, P + 0.34]], (_, k) => k ? "nav6B" : "och6"), ...ring([[0.8, P], [0.74, at]], () => "nav6")];
    // small lamps all round its foot
    return [...out, ...each((i) => i % 2 ? [] : [cyl("cop6", 0.075, 0.1, 0, -1.02, P + 0.14, 8), ball(i % 4 ? "lit6" : "shell6C", 0, -1.02, P + 0.34, 0.13)])];
  },
  top: () => {
    const n = 18, { ring } = round(n), K = 1.42, out: Primitive[] = [];
    // the screw
    for (let i = 0; i < 5; i++) out.push(...ring([[0.58, i * 0.14 - 0.04], [0.74, i * 0.14 + 0.03], [0.58, i * 0.14 + 0.1]], () => i % 2 ? "cop6" : "cop6C"));
    // the glass that swells above it, a filament on each corner
    const z = 0.12, glass = [[0.4, 0.38], [0.44, 0.56], [0.64, 0.84], [0.8, 1.12], [0.83, 1.38], [0.74, 1.66], [0.54, 1.88], [0.28, 2.0], [0.01, 2.05]].map(([r, u]): [number, number] => [r * K, z + u * K]), p = (d: number, r: number, up: number): Vec3 => [Math.cos(d - 1.5 * Q) * r * K, Math.sin(d - 1.5 * Q) * r * K, z + up * K], wire: Primitive[] = [];
    out.push(...ring(glass, (i, k) => k > 6 ? "shell6C" : (i + 2) % 6 ? "lit6" : "amb6"));
    for (const s of [-1, 1]) wire.push(...path("nav6", [p(s * 0.09, 0.5, 0.6), p(s * 0.17, 0.83, 1.08), p(s * 0.34, 0.86, 1.46)], 0.04));
    wire.push(...path("cor6", Array.from({ length: 9 }, (_, i) => p(-0.34 + i * 0.085, 0.87, i % 2 ? 1.6 : 1.42)), 0.075));
    // four arms of chrome hold it, a light at its point
    for (let i = 0; i < 4; i++) out.push(...turned(wire, i * Q), ...turned([...path("chr6", [[0, -0.95, -0.4], [0, -1.12, 0.35], [0, -1.16, 1.0], [0, -1.02, 1.32]], 0.07), ball("glow6", 0, -1.02, 1.36, 0.09)], i * Q + Q / 2));
    return [...out, cyl("chr6", 0.14, 0.12, 0, 0, z + 2.04 * K, 10), ball("glow6", 0, 0, z + 2.04 * K + 0.2, 0.12)];
  },
};

// ---------- winter6: a glasshouse that opens like a lotus, its palms out of it ----------
function winter(rng: Rng): Primitive[] {
  const n = 8, C = -0.12, P = HOME6_KINDS.lift6.tower!.ring6.flat!, out: Primitive[] = [];
  const row: Model = { w: 3, d: 3, parts: { Line: (g) => [...terraces("Line", g, 3, "cor6").body, ...roofOf("Line", P, 0.62, "leafB")] } };
  out.push(...apron([-1.46, 1.46, -1.48, 0.6], 0.7, "slab6C", "min6"), ...hallRows(row, [1], 0.5, "Line", rng), box("glass6", 2.3, 0.1, P - 0.05, 0, 0.5, 0), ...[0.06, 0.78, 1.46].flatMap((z) => ribbon(-1.15, 1.15, 0.44, z, 0.6, 0.3, 0.45, z * 10)), ...[0.68, 1.36].flatMap((z) => [box("shell6C", 2.42, 0.24, 0.1, 0, 0.46, z), ...hedge(-1.12, 1.12, 0.4, z + 0.08, rng, 0.11)]));
  /** Where a petal stands at the height t (0..1), `u` across it. */
  const petal = (i: number, r0: number, r1: number, h: number, wide: number, roles: string[], rim: string): Primitive[] => {
    const a = ((i + 0.5) / n) * TAU;
    if (Math.sin(a) * r1 > 0.6) return []; // the wall of the house is there
    const at = (t: number, u: number): Vec3 => {
      const r = r0 + (r1 - r0) * Math.sin(t * 1.9) / Math.sin(1.45), w = wide * Math.sin((0.3 + t * 0.68) * Math.PI) ** 0.75 * u, c = r - 0.35 * w * w;
      return [Math.cos(a) * c - Math.sin(a) * w, Math.sin(a) * c + Math.cos(a) * w, 0.36 + t * h];
    }, T = [0, 0.2, 0.42, 0.64, 0.82, 0.95], p: Primitive[] = [];
    T.slice(1).forEach((t, k) => { for (const [u, v] of [[-1, 0], [0, 1]]) p.push(...pane(roles[(k + (u ? 1 : 0)) % roles.length], [at(T[k], u), at(T[k], v), at(t, v), at(t, u)])); for (const u of [-1, 0, 1]) p.push(rod(at(T[k], u), at(t, u), 0.022, 0.022, u ? rim : "chr6", 5)); });
    return [...p, rod(at(0.95, -1), at(0.95, 1), 0.024, 0.024, rim, 5)];
  };
  const flower: Primitive[] = [
    ...round(16).ring([[1.12, 0], [1.14, 0.26], [1.06, 0.34], [0.9, 0.36]], (_, k) => k === 1 ? "min6" : "shell6C"), ...round(16).ring([[1.13, 0.1], [1.16, 0.13], [1.13, 0.16]], () => "glow6"), slab("soil6", disc(1.0, 0, 0, 20), 0.28, 0.35),
    ...Array.from({ length: n }, (_, i) => petal(i, 0.9, 1.36, 2.05, 0.52, ["glass6", "glass6C"], "min6")).flat(), ...Array.from({ length: n }, (_, i) => petal(i + 0.5, 0.62, 0.84, 2.5, 0.3, ["glass6C", "ice6"], "shell6C")).flat(),
    // the palms and the flowers inside
    ...palm(0, 0, 0.35, 3.1, 1.45, rng), ...palm(0.2, -0.24, 0.35, 2.5, 1.0, rng), ...palm(-0.26, 0.1, 0.35, 2.7, 1.0, rng), ...Array.from({ length: 10 }, (_, i) => ball(["leaf", "leafC", "rose"][i % 3], Math.cos(i * 0.63) * 0.95, Math.sin(i * 0.63) * 0.95, 0.44, i % 3 === 2 ? 0.07 : 0.13)),
  ];
  return [...out, ...moved(flower, 0, C), ...moved(portal(0, 0, 0.44, 0.7, "min6"), 0, C - 1.14), ...planter(-1.22, -1.16, 0.02, 0.16, rng), ...planter(1.22, -1.16, 0.02, 0.16, rng, "cor6")];
}

const { ring6, wave6, prow6 } = HOMES6_TOWERS;
/** The houses of the residence, the round corners of their podiums. */
const RESIDENCE: Record<string, [Model, number]> = { ring6: [ring6, 0.62], wave6: [wave6, 0.62], prow6: [prow6, 1.05] };
const on = <D>(kinds: typeof HOME6_KINDS, kind: string, houses: Record<string, [Model, D]>, joint: "Turn" | "Fork", tower: Tower<D>, dress: D) => towerModels(kind, hostsOf(kinds[kind].tower!, houses), { [joint]: tower }, [dress]);
export const HOMES6_ANNEXES: Record<string, Model> = { ...on(HOME6_KINDS, "lift6", RESIDENCE, "Turn", lift, 0), ...on(HOME6_KINDS, "bistro6", RESIDENCE, "Fork", bistro, 0), winter6: head(3, winter) };
const WORKS: Record<string, [Model, null]> = { hall6: [hall6, null] };
export const CRAFTS6_ANNEXES: Record<string, Model> = { ...on(CRAFT6_KINDS, "magnet6", WORKS, "Turn", magnet, null), ...on(CRAFT6_KINDS, "bulb6", WORKS, "Fork", bulb, null) };
