/**
 * Decor of the homes of age 5 (kits/homes5.ts): the street things of the big quarter, each the single object of the town
 * made anew at the same scale and in its colours: the lamp of iron, the newspaper kiosk, the poster column, the terrace
 * of the cafe, the carriage and its horse, a small bandstand garden, planters, the stone pier of the gate. Pure.
 */
import { box, cyl, type Model, one5, type Primitive, type Rng, rock, rod, spun } from "./homes5Tools.ts";

const TAU = Math.PI * 2;
/** A point at distance r from the middle, at angle a. */
const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

// thing5 A: the street lamp of dark iron, three lit globes, on a granite foot
const lampA = (r: Rng): Primitive[] => [
  // granite foot
  ...spun([[0.2, 0], [0.19, 0.05], [0.15, 0.08], [0.12, 0.16]], 8, (i) => (i % 2 ? "gran5" : "gran5B")),
  // shaft with two collars
  rod([0, 0, 0.16], [0, 0, 1.42], 0.045, 0.03, "iron5", 7), cyl("iron5", 0.06, 0.05, 0, 0, 0.6, 7, 0.05), cyl("iron5", 0.05, 0.05, 0, 0, 0.9, 7, 0.04),
  // crown
  cyl("iron5", 0.09, 0.04, 0, 0, 1.42, 8, 0.07),
  // three arms, each with its lit globe
  ...[0, 1, 2].flatMap((k) => { const [x, y] = at(0.14, k * (TAU / 3) + 0.4); return [rod([0, 0, 1.44], [x, y, 1.6], 0.015, 0.012, "iron5", 4), rock("lit5", x, y, 1.62, 0.08, 0.08, 0.08, r, 0, 1)]; }),
];

// thing5 B: the newspaper kiosk as in the town: dark green foot, ochre band, wide red brim, big faceted blue-grey dome, gold tip
const kiosk = (): Primitive[] => [
  // dark green lower body, ochre band, the green line over it
  cyl("green5", 0.36, 0.46, 0, 0, 0, 10), cyl("mustard", 0.365, 0.3, 0, 0, 0.46, 10), cyl("green5", 0.375, 0.07, 0, 0, 0.76, 10),
  // wide red brim
  ...spun([[0.39, 0.82], [0.46, 0.84], [0.46, 0.9], [0.38, 0.97]], 10, (i) => (i % 2 ? "red5" : "red5^-0.12")),
  cyl("green5B", 0.36, 0.05, 0, 0, 0.95, 10),
  // big faceted dome and gold tip
  ...spun([[0.36, 0.99], [0.33, 1.11], [0.22, 1.22], [0.06, 1.3], [0, 1.31]], 10, (i) => (i % 2 ? "mans5" : "mans5B")),
  cyl("brass5", 0.04, 0.04, 0, 0, 1.29, 8), ...spun([[0.035, 1.33], [0, 1.43]], 6, () => "brass5"),
  // newspapers on a shelf at the front
  box("green5B", 0.3, 0.1, 0.03, 0, -0.38, 0.42), ...[-0.08, 0.06].flatMap((x, i) => [box("trim5", 0.11, 0.07, 0.04, x, -0.385, 0.45), box(i ? "red5" : "iron5", 0.08, 0.008, 0.012, x, -0.422, 0.47)]),
];

// thing5 C: the poster column: green foot and dome, stone-brown shaft, wide red brim, tall posters in red, blue and cream
const column = (): Primitive[] => {
  const out: Primitive[] = [cyl("green5B", 0.37, 0.07, 0, 0, 0, 10), cyl("green5", 0.33, 0.1, 0, 0, 0.07, 10), cyl("honeyD", 0.265, 1.02, 0, 0, 0.17, 10)];
  ["red5", "blue", "trim5", "red5", "blue", "trim5"].forEach((c, k) => {
    const a = ((165 + k * 60) * Math.PI) / 180, [x, y] = at(0.268, a), [u, v] = at(0.282, a), turn = a + Math.PI / 2;
    out.push(box(c, 0.21, 0.02, 0.72, x, y, 0.32, turn), ...[0.86, 0.5, 0.43].map((z, i) => box(c === "trim5" ? "iron5" : "trim5", i ? 0.13 : 0.16, 0.008, i ? 0.022 : 0.07, u, v, z, turn)));
  });
  return [...out, ...spun([[0.35, 1.18], [0.4, 1.2], [0.4, 1.27], [0.32, 1.33]], 10, (i) => (i % 2 ? "red5" : "red5^-0.12")), ...spun([[0.3, 1.32], [0.27, 1.4], [0.16, 1.47], [0, 1.5]], 10, (i) => (i % 2 ? "green5B" : "green5")), cyl("brass5", 0.03, 0.04, 0, 0, 1.49, 6), ...spun([[0.03, 1.53], [0, 1.6]], 6, () => "brass5")];
};

// cafe5: the terrace: wooden floor, three round tables with chairs, red and cream parasols, two orange trees, a menu board
const tree = (x: number, y: number, r: Rng): Primitive[] => [
  cyl("pot5", 0.15, 0.26, x, y, 0, 10, 0.13), cyl("soil", 0.13, 0.02, x, y, 0.26, 8), rod([x, y, 0.27], [x, y, 0.62], 0.03, 0.025, "bark", 5),
  rock("leafB", x, y, 0.68, 0.26, 0.26, 0.24, r, 0.1, 1), rock("leafC", x + 0.1, y - 0.05, 0.84, 0.15, 0.15, 0.14, r, 0.1, 1),
  ...[0, 1, 2, 3, 4].map((i) => { const [u, v] = at(0.22, i * 1.25 + 0.3); return rock("pot5", x + u, y + v, 0.56 + (i % 2) * 0.16, 0.045, 0.045, 0.045, r, 0.1, 0); }),
];
const chair = (x: number, y: number, ux: number, uy: number): Primitive[] => [
  box("wood5", 0.2, 0.2, 0.04, x, y, 0.3), ...[-0.08, 0.08].flatMap((a) => [-0.08, 0.08].map((b) => rod([x + a, y + b, 0.04], [x + a, y + b, 0.3], 0.012, 0.012, "iron5", 4))),
  ux ? box("wood5D", 0.03, 0.2, 0.26, x + ux * 0.09, y, 0.34) : box("wood5D", 0.2, 0.03, 0.26, x, y + uy * 0.09, 0.34),
];
const table = (x: number, y: number): Primitive[] => [
  cyl("iron5", 0.12, 0.03, x, y, 0.04, 10), cyl("iron5", 0.025, 0.5, x, y, 0.04, 6), cyl("cream", 0.2, 0.035, x, y, 0.54, 12),
];
const parasol = (x: number, y: number): Primitive[] => [rod([x, y, 0.04], [x, y, 1.44], 0.02, 0.015, "iron5", 5), ...spun([[0.46, 1.42], [0.02, 1.62]], 8, (i) => (i % 2 ? "red5" : "cream"), x, y)];
const terrace = (r: Rng): Primitive[] => {
  const out: Primitive[] = [
    // wooden floor with its planks
    box("wood5", 1.96, 1.96, 0.04, 0, 0, 0), ...[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((y) => box("wood5D", 1.96, 0.02, 0.006, 0, y, 0.04)),
  ];
  // three tables, each with two chairs and a parasol
  const sets: [number, number, number, number, number, number][] = [[-0.45, -0.42, -1, 0, 0, 1], [0.5, -0.42, -1, 0, 0, 1], [-0.05, 0.5, 0, -1, 1, 0]];
  for (const [tx, ty, ax, ay, bx, by] of sets) out.push(...table(tx, ty), ...chair(tx + ax * 0.34, ty + ay * 0.34, ax, ay), ...chair(tx + bx * 0.34, ty + by * 0.34, bx, by), ...parasol(tx, ty));
  return [
    ...out, ...tree(-0.85, 0.75, r), ...tree(0.85, 0.78, r),
    // low menu board on two legs at the front
    ...[-0.14, 0.14].map((d) => box("iron5", 0.03, 0.03, 0.22, 0.6 + d, -0.9, 0)), box("wood5D", 0.38, 0.03, 0.28, 0.6, -0.9, 0.22), box("slate", 0.34, 0.03, 0.24, 0.6, -0.91, 0.24),
    ...[0, 1, 2].map((i) => box("cream", 0.24, 0.01, 0.015, 0.6, -0.925, 0.3 + i * 0.06)),
  ];
};

// cab5: the carriage of the town made anew: red coach, blue glass, cream roof, four gold wheels, its driver, the grey horse
const wheel = (x: number, y: number, R: number): Primitive[] => {
  const z = R + 0.02, p = (k: number, r: number): [number, number, number] => [x + r * Math.cos((k * TAU) / 14), y, z + r * Math.sin((k * TAU) / 14)];
  return [
    ...Array.from({ length: 14 }, (_, k) => rod(p(k, R - 0.022), p(k + 1, R - 0.022), 0.022, 0.022, "yel5", 5)),
    ...Array.from({ length: 8 }, (_, k) => rod([x, y, z], p((k * 14) / 8, R - 0.03), 0.011, 0.009, "brass5", 4)),
    rod([x, y - 0.035, z], [x, y + 0.035, z], 0.04, 0.04, "yel5", 8),
  ];
};
const caleche = (r: Rng): Primitive[] => {
  const out: Primitive[] = [];
  // a few setts
  for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) if (!((i === 0 || i === 11) && (j === 0 || j === 3))) out.push(box(["pav5", "pav5B", "pav5C"][(i + j * 2) % 3], 0.14, 0.15, 0.02, -0.85 + i * 0.155, -0.24 + j * 0.16, 0));
  // chassis, axles, wheels
  out.push(box("iron5", 0.72, 0.3, 0.04, 0.45, 0, 0.24), rod([0.12, -0.3, 0.21], [0.12, 0.3, 0.21], 0.018, 0.018, "iron5", 5), rod([0.72, -0.3, 0.26], [0.72, 0.3, 0.26], 0.018, 0.018, "iron5", 5), ...[-0.31, 0.31].flatMap((y) => [...wheel(0.12, y, 0.19), ...wheel(0.72, y, 0.24)]));
  // the coach: red body with its gold lines, blue windows, cream roof with an ochre rim
  out.push(box("red5", 0.6, 0.44, 0.24, 0.45, 0, 0.3), box("yel5", 0.62, 0.46, 0.025, 0.45, 0, 0.54), box("red5", 0.58, 0.42, 0.32, 0.45, 0, 0.56), box("brass5^-0.2", 0.6, 0.44, 0.02, 0.45, 0, 0.32));
  for (const y of [-0.215, 0.215]) out.push(...[0.31, 0.59].map((x) => box("blue", 0.21, 0.012, 0.2, x, y, 0.62)), box("yel5", 0.025, 0.016, 0.52, 0.45, y, 0.32));
  out.push(box("blue", 0.012, 0.3, 0.2, 0.157, 0, 0.62), box("blue", 0.012, 0.3, 0.2, 0.743, 0, 0.62), box("mustard", 0.7, 0.54, 0.05, 0.45, 0, 0.87), box("cream", 0.6, 0.44, 0.04, 0.45, 0, 0.92));
  // the front seat and the driver with his top hat
  out.push(box("wood5D", 0.18, 0.36, 0.05, 0.07, 0, 0.52), box("iron5", 0.04, 0.3, 0.26, 0.13, 0, 0.27), box("wood5D", 0.14, 0.34, 0.03, -0.02, 0, 0.34),
    ...[-0.06, 0.06].flatMap((y) => [rod([0.08, y, 0.6], [-0.03, y, 0.56], 0.035, 0.035, "iron5", 6), rod([-0.03, y, 0.57], [-0.04, y, 0.37], 0.028, 0.028, "iron5", 6)]),
    rod([0.09, 0, 0.56], [0.08, 0, 0.8], 0.085, 0.07, "green5", 8), rock("honey", 0.07, 0, 0.86, 0.06, 0.06, 0.06, r, 0, 1), cyl("iron5", 0.085, 0.018, 0.07, 0, 0.9, 10), cyl("iron5", 0.052, 0.11, 0.07, 0, 0.91, 10), cyl("wood5", 0.055, 0.022, 0.07, 0, 0.925, 10),
    ...[-0.08, 0.08].map((y) => rod([0.07, y, 0.75], [-0.06, y * 0.6, 0.64], 0.025, 0.02, "green5", 5)));
  // shafts and reins
  for (const y of [-0.15, 0.15]) out.push(rod([0.14, y, 0.28], [-0.66, y * 0.93, 0.46], 0.016, 0.016, "wood5D", 5), rod([-0.06, y * 0.3, 0.64], [-0.8, y * 0.45, 0.76], 0.006, 0.006, "iron5", 3));
  // the grey horse: barrel, chest and croup, arched neck, head, ears, mane, tail, four legs
  out.push(rod([-0.62, 0, 0.47], [-0.34, 0, 0.47], 0.125, 0.12, "stone1", 9), rock("stone1", -0.61, 0, 0.48, 0.13, 0.135, 0.14, r, 0, 1), rock("stone1", -0.34, 0, 0.48, 0.13, 0.13, 0.135, r, 0, 1),
    rod([-0.62, 0, 0.5], [-0.72, 0, 0.7], 0.095, 0.065, "stone1", 8), rod([-0.72, 0, 0.7], [-0.77, 0, 0.8], 0.065, 0.055, "stone1", 8), rock("stone1", -0.78, 0, 0.8, 0.065, 0.06, 0.065, r, 0, 1),
    rod([-0.77, 0, 0.81], [-0.91, 0, 0.68], 0.058, 0.036, "stone1", 7), rock("stone1B", -0.91, 0, 0.675, 0.042, 0.042, 0.038, r, 0, 1),
    ...[-0.04, 0.04].flatMap((y) => [rod([-0.76, y, 0.84], [-0.75, y * 1.1, 0.93], 0.022, 0.003, "stone1", 4), box("iron5", 0.018, 0.014, 0.018, -0.82, y * 1.35, 0.8)]),
    ...[0, 1, 2, 3, 4].map((i) => { const t = i / 4; return box("iron5B", 0.07, 0.045, 0.075, -0.74 + 0.16 * t, 0, 0.82 - 0.23 * t); }),
    rod([-0.25, 0, 0.55], [-0.17, 0, 0.48], 0.035, 0.045, "iron5B", 6), rod([-0.17, 0, 0.48], [-0.15, 0, 0.27], 0.045, 0.01, "iron5B", 6),
    box("wood5D", 0.05, 0.27, 0.05, -0.58, 0, 0.55));
  for (const [hip, knee, foot, y] of [[-0.62, -0.66, -0.65, -0.075], [-0.58, -0.55, -0.54, 0.075], [-0.35, -0.31, -0.34, -0.075], [-0.31, -0.26, -0.26, 0.075]]) out.push(rod([hip, y, 0.43], [knee, y, 0.23], 0.042, 0.026, "stone1", 6), rod([knee, y, 0.23], [foot, y, 0.05], 0.024, 0.022, "stone1", 6), box("iron5", 0.055, 0.055, 0.035, foot, y, 0.02));
  return out;
};

// garden5: a small round bandstand of iron among clipped hedges and flower beds, a path of gravel, no fence
const bed = (x: number, y: number, r: Rng): Primitive[] => [
  box("pale5", 0.32, 0.32, 0.1, x, y, 0), box("soil", 0.26, 0.26, 0.02, x, y, 0.1),
  ...Array.from({ length: 9 }, (_, i) => { const u = x + ((i % 3) - 1) * 0.09, v = y + (Math.floor(i / 3) - 1) * 0.09; return [rock("leaf", u, v, 0.14, 0.05, 0.05, 0.05, r, 0.1, 0), rock(["rose", "ivory", "yellow", "red5"][i % 4], u, v, 0.19, 0.045, 0.045, 0.045, r, 0.1, 0)]; }).flat(),
];
const garden = (r: Rng): Primitive[] => {
  const out: Primitive[] = [
    // gravel ground and its path to the front
    cyl("stone1C", 0.7, 0.02, 0, 0, 0, 16), box("stone1C", 0.24, 0.56, 0.025, 0, -0.75, 0),
    // round bandstand: a step, a floor, eight green posts, a rail between them
    cyl("creamB", 0.52, 0.04, 0, 0, 0, 12), cyl("cream", 0.44, 0.04, 0, 0, 0.04, 12),
  ];
  for (let k = 0; k < 8; k++) { const [x, y] = at(0.4, (k * TAU) / 8), [u, v] = at(0.4, ((k + 1) * TAU) / 8); out.push(rod([x, y, 0.08], [x, y, 0.92], 0.03, 0.025, "green5", 5), rod([x, y, 0.5], [u, v, 0.5], 0.012, 0.012, "green5B", 4)); }
  out.push(
    // lagoon roof, its eaves, its finial
    cyl("green5", 0.54, 0.04, 0, 0, 0.88, 8), ...spun([[0.52, 0.9], [0.5, 0.96], [0.36, 1.1], [0.16, 1.26], [0, 1.32]], 8, (i) => (i % 2 ? "lagoon5" : "lagoon5B")),
    rod([0, 0, 1.32], [0, 0, 1.42], 0.018, 0.01, "brass5", 5), rock("brass5", 0, 0, 1.44, 0.04, 0.04, 0.04, r, 0, 1),
  );
  // clipped hedges at the corners
  for (const [x, y] of [[-0.76, -0.76], [0.76, -0.76], [-0.76, 0.76], [0.76, 0.76]]) out.push(rock("hedge", x, y, 0.2, 0.2, 0.2, 0.2, r, 0.04, 1), rock("hedgeB", x + 0.04, y, 0.36, 0.14, 0.14, 0.12, r, 0.04, 1));
  // flower beds at the sides
  return [...out, ...bed(-0.8, 0, r), ...bed(0.8, 0, r), ...bed(0, 0.8, r)];
};

// plants5: A a clipped round hedge in a stone tub, B a flower bed, C a small orange tree in a green box
const plants: Model = { w: 1, d: 1, parts: {
  A: (r) => [cyl("pale5", 0.3, 0.32, 0, 0, 0, 12, 0.26), cyl("trim5", 0.31, 0.04, 0, 0, 0.32, 12, 0.3), cyl("soil", 0.25, 0.02, 0, 0, 0.33, 10), rock("hedge", 0, 0, 0.6, 0.26, 0.26, 0.26, r, 0.05, 1), rock("hedgeB", 0.08, -0.06, 0.72, 0.14, 0.14, 0.14, r, 0.05, 1)],
  B: (r) => [box("pale5", 0.84, 0.84, 0.14, 0, 0, 0), box("soil", 0.76, 0.76, 0.02, 0, 0, 0.14), ...Array.from({ length: 12 }, (_, i) => { const u = ((i % 4) - 1.5) * 0.18, v = (Math.floor(i / 4) - 1) * 0.22; return [rock("leaf", u, v, 0.18, 0.08, 0.08, 0.06, r, 0.1, 0), rock(["rose", "ivory", "yellow", "red5"][i % 4], u, v, 0.26, 0.06, 0.06, 0.06, r, 0.1, 0)]; }).flat()],
  C: (r) => [box("green5", 0.42, 0.42, 0.34, 0, 0, 0), box("soil", 0.36, 0.36, 0.02, 0, 0, 0.34), rod([0, 0, 0.36], [0, 0, 0.62], 0.03, 0.025, "bark", 5), rock("leafB", 0, 0, 0.8, 0.27, 0.27, 0.24, r, 0.12, 1), ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const [u, v] = at(0.2, i * 0.9); return rock("pot5", u, v, 0.7 + (i % 3) * 0.08, 0.045, 0.045, 0.045, r, 0.1, 0); })],
} };

// sign5: the stone pier at the gate, a blue enamel plate with a small white building, a lamp on top
const sign = (): Primitive[] => [
  box("pale5", 0.34, 0.34, 0.98, 0, 0, 0), box("trim5", 0.42, 0.42, 0.08, 0, 0, 0.98),
  box("blue", 0.26, 0.03, 0.3, 0, -0.18, 0.5), box("trim5", 0.12, 0.01, 0.1, 0, -0.205, 0.5), box("slate", 0.14, 0.012, 0.03, 0, -0.205, 0.6), box("glass", 0.03, 0.01, 0.04, 0, -0.205, 0.46),
  cyl("iron5", 0.05, 0.04, 0, 0, 1.06, 7), rod([0, 0, 1.1], [0, 0, 1.2], 0.02, 0.02, "iron5", 5), rock("lit5", 0, 0, 1.23, 0.065, 0.065, 0.065, () => 0.5, 0, 1),
];

const thing5: Model = { w: 1, d: 1, parts: { A: lampA, B: kiosk, C: column } };

export const HOMES5_YARD: Record<string, Model> = {
  thing5, cafe5: one5(2, 2, terrace), cab5: one5(2, 2, caleche), garden5: one5(2, 2, garden), plants5: plants, sign5: one5(1, 1, sign),
};
