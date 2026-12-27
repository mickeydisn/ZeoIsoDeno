/**
 * Homes, age 2: what stands about the log cabins and the big lodges of homes3.ts. The great hall, five tiles long under
 * cedar shingles; the green with its sweep well; a table under a straw roof, the wood shed, the kitchen garden, the
 * orchard, small things. Warm wood, no fence. Pure.
 */
import { beam, box, bush, cyl, flat, gableWall, jar, type Model, moved, pane, polar, type Primitive, Q, type Rng, rock, rod, type Roof, roofY, sheet, slabOf, spun, stump, TAU, turned, worn } from "./homesTools.ts";

const CEDAR: Roof = { half: 1.1, z: 1.42, rise: 1.62, eave: 0.24, tiles: ["cedar", "cedarB", "cedar", "cedarC"], line: "cedarD", ridge: "logD", board: "logD", courses: 9, thick: 0.09 };
const LONG = 2.12;
const log = (a: [number, number, number], b: [number, number, number], r = 0.09, i = 0): Primitive => rod(a, b, r, r, i % 2 ? "log" : "logB", 7);
const flowers = (x: number, y: number, c: string[], n: number, rng: Rng): Primitive[] => Array.from({ length: n }, (_, i) => { const [u, v] = polar(0.1 + rng() * 0.22, i * 2.4); return [rock("leaf", x + u, y + v, 0.05, 0.08, 0.08, 0.07, rng, 0.2, 0), rock(c[i % c.length], x + u, y + v, 0.14, 0.045, 0.045, 0.045, rng, 0.1, 0)]; }).flat();

/** One end of the great hall, seen along N: logs, a carved sun, the boards crossed over the ridge. */
function end(): Primitive[] {
  const y = -LONG, out: Primitive[] = [box("stone1B", 2.3, 0.18, 0.16, 0, y, 0), box("stone1", 2.34, 0.1, 0.05, 0, y - 0.04, 0.13)];
  for (let i = 0; i < 7; i++) out.push(log([-1.24, y, 0.27 + i * 0.17], [1.24, y, 0.27 + i * 0.17], 0.092, i));
  out.push(gableWall("woodD", 1.1, CEDAR.z, CEDAR.rise, y - 0.03, 0.1), box("ochreP", 2.24, 0.06, 0.07, 0, y - 0.06, CEDAR.z - 0.03));
  for (let i = -4; i <= 4; i++) out.push(box("logD", 0.02, 0.03, CEDAR.rise * (1 - Math.abs(i) * 0.2) - 0.05, i * 0.22, y - 0.04, CEDAR.z));
  out.push(rod([0, y - 0.02, 2.16], [0, y - 0.09, 2.16], 0.27, 0.27, "ochreP", 14), rod([0, y - 0.05, 2.16], [0, y - 0.12, 2.16], 0.15, 0.15, "redP", 12));
  for (const s of [-1, 1]) out.push(...pane(s * 0.55, y - 0.1, 0.52, { w: 0.28, h: 0.42, frame: "cut", bar: "logD", shutter: "redP", lit: s > 0 }), beam("logD", [s * 0.03, y - 0.27, 2.92], [-s * 0.3, y - 0.27, 3.42], 0.08), beam("ochreP", [-s * 0.3, y - 0.27, 3.42], [-s * 0.42, y - 0.27, 3.36], 0.06));
  return out;
}
/** The great hall: long along x, its porch in the middle of the front, the smoke lantern on the ridge. */
function hall(): Primitive[] {
  const out: Primitive[] = [box("logD", 2 * LONG - 0.06, 2.12, CEDAR.z, 0, 0, 0), ...turned(roofY(CEDAR, -LONG - 0.24, LONG + 0.24, true, true), Q), ...turned(end(), Q), ...turned(end(), -Q)];
  for (const s of [0, 2]) {
    const wall: Primitive[] = [box("stone1B", 2 * LONG + 0.1, 0.18, 0.16, 0, -1.08, 0)];
    for (let i = 0; i < 7; i++) wall.push(log([-LONG - 0.12, -1.06, 0.2 + i * 0.17], [LONG + 0.12, -1.06, 0.2 + i * 0.17], 0.092, i));
    for (const x of [-1.42, 1.42]) wall.push(box("logD", 0.13, 0.16, 1.36, x, -1.14, 0), box("ochreP", 0.16, 0.18, 0.06, x, -1.145, 0.98));
    for (const x of s ? [-1.78, -0.7, 0.05, 0.75, 1.78] : [-1.78, -1.0, 1.0, 1.78]) wall.push(...pane(x, -1.16, 0.5, { w: 0.25, h: 0.42, frame: "cut", bar: "logD", shutter: "redP", lit: Math.abs(x) === 1 }));
    out.push(...turned(wall, s * Q));
  }
  // the porch: carved posts under a gable of its own, a step of flat stones
  const porch: Roof = { ...CEDAR, half: 0.5, z: 1.12, rise: 0.74, eave: 0.12, courses: 4, thick: 0.07 };
  out.push(...roofY(porch, -1.47, -0.72, true, false), gableWall("wood", 0.5, 1.12, 0.74, -1.4, 0.06), rod([0, -1.4, 1.38], [0, -1.44, 1.38], 0.12, 0.12, "ochreP", 12));
  for (const s of [-1, 1]) out.push(box("logD", 0.12, 0.12, 1.14, s * 0.47, -1.36, 0), box("redP", 0.15, 0.15, 0.06, s * 0.47, -1.36, 0.72), box("ochreP", 0.15, 0.15, 0.05, s * 0.47, -1.36, 0.8));
  out.push(box("logD", 0.72, 0.08, 1.0, 0, -1.14, 0), box("woodD", 0.56, 0.08, 0.92, 0, -1.17, 0), box("ochreP", 0.03, 0.09, 0.92, 0, -1.175, 0), box("stone1C", 0.86, 0.32, 0.07, 0, -1.32, 0, 0.04));
  // smoke goes out under a little roof
  out.push(box("woodD", 0.66, 0.34, 0.34, 0, 0, 2.86), box("dark", 0.5, 0.36, 0.14, 0, 0, 2.98), ...turned(roofY({ ...CEDAR, half: 0.2, z: 3.18, rise: 0.26, eave: 0.12, courses: 2, thick: 0.05 }, -0.44, 0.44, true, true), Q));
  return out;
}

/** The green: worn ways that cross under the feet, a round well with its sweep, a trunk to sit on, flowers. */
function well(rng: Rng): Primitive[] {
  const out: Primitive[] = [...moved(worn(1.28, 1.2, rng, ["sandC", "sand", "soil"]), 0.05, 0)];
  // four ways in, each with its bend
  for (let d = 0; d < 4; d++) for (let i = 0; i < 6; i++) { const t = i / 5; out.push(...turned([flat("sandC", 0.42 + rng() * 0.07, 0.0005 * (i + 1), 0.011, 11, Math.sin(t * 3 + d) * 0.22, -2.14 + t * 1.2)], d * Q)); }
  // the grass between them is round where the way about it turns, and ragged along it
  for (let d = 0; d < 4; d++) {
    const r = 1.0 + (d % 2) * 0.25, c = 2.5 - r, arc = Array.from({ length: 7 }, (_, i): [number, number] => { const [x, y] = polar(r, (i / 6) * Q); return [c + x, c + y]; }), round = arc.slice(1).map((p, i) => slabOf("sandC", [[2.5, 2.5], arc[i], p], 0, 0.0115));
    const edge = Array.from({ length: 7 }, () => flat("sandC", 0.1 + rng() * 0.13, 0, 0.0112, 9, -2 + rng() * 4, 2.42));
    out.push(...turned([...round, ...edge], d * Q));
  }
  for (let i = 0; i < 12; i++) { const [x, y] = polar(0.44, (i / 12) * TAU); out.push(rock(["stone1", "stone1B", "stone1C"][i % 3], x, y, 0.1, 0.15, 0.13, 0.14, rng, 0.16, 0), rock(["stone1C", "stone1", "stone1B"][i % 3], x, y, 0.3, 0.14, 0.12, 0.12, rng, 0.16, 0)); }
  out.push(...spun([[0.36, 0], [0.36, 0.36]], 12, () => "stone1B"), cyl("water", 0.36, 0.012, 0, 0, 0.27, 12));
  // the sweep: a forked trunk, a long pole with a stone behind, the bucket over the water
  out.push(rod([1.0, 0.66, 0], [1.0, 0.66, 1.3], 0.1, 0.075, "bark", 8), ...[-1, 1].map((s) => rod([1.0, 0.66, 1.2], [1.0 + s * 0.11, 0.66 - s * 0.16, 1.56], 0.05, 0.035, "bark", 6)));
  out.push(rod([1.86, 1.23, 0.86], [0, 0, 2.02], 0.075, 0.035, "cut", 7), rock("stone1B", 1.82, 1.2, 0.76, 0.18, 0.16, 0.16, rng, 0.15, 1), rod([0, 0, 2.02], [0, 0, 0.78], 0.012, 0.012, "rope", 4), cyl("wood", 0.1, 0.18, 0, 0, 0.6, 9, 0.125), cyl("iron", 0.122, 0.025, 0, 0, 0.7, 9));
  // a trunk to sit on, stumps, jars
  out.push(rod([-1.75, 1.1, 0.14], [-0.95, 1.66, 0.14], 0.14, 0.13, "bark", 9), rod([-0.95, 1.66, 0.14], [-0.94, 1.667, 0.14], 0.11, 0.11, "cut", 9), ...stump(-1.55, 1.75, 0.14, 0.2), ...jar(0.62, -0.5, 1.1), ...jar(0.8, -0.32, 0.85));
  out.push(...bush(1.7, -1.6, 0, 0.26, rng), ...bush(-1.72, -1.62, 0, 0.22, rng, ["leafC", "leaf"]), ...flowers(1.32, -1.76, ["yellow", "ivory"], 6, rng), ...flowers(-1.32, -1.74, ["rose", "ivory"], 6, rng), ...flowers(1.72, 1.78, ["yellow", "rose"], 7, rng), ...flowers(-1.95, 0.8, ["ivory", "yellow"], 4, rng));
  return out;
}

/** A table and two trunks under a straw roof on four posts, open all round. */
function porch(rng: Rng): Primitive[] {
  const straw: Roof = { half: 0.72, z: 1.02, rise: 0.62, eave: 0.2, tiles: ["straw", "strawB", "straw", "strawC"], line: "strawD", ridge: "strawD", board: "logD", courses: 4, thick: 0.07 };
  const out: Primitive[] = [...worn(0.95, 0.95, rng), ...turned(roofY(straw, -0.94, 0.94, true, true), Q)];
  for (const x of [-0.78, 0.78]) { for (const y of [-0.66, 0.66]) out.push(rod([x, y, 0], [x, y, 1.04], 0.06, 0.05, "logD", 7)); out.push(log([x, -0.74, 1.02], [x, 0.74, 1.02], 0.05)); }
  out.push(box("cut", 1.04, 0.4, 0.06, 0, 0, 0.4), ...[-0.38, 0.38].map((x) => box("logD", 0.09, 0.3, 0.4, x, 0, 0)), log([-0.5, -0.42, 0.13], [0.5, -0.42, 0.13], 0.11), log([-0.5, 0.42, 0.13], [0.5, 0.42, 0.13], 0.11, 1));
  return [...out, ...jar(-0.2, 0.02, 0.6).map((p) => moved([p], 0, 0, 0.46)[0]), cyl("ochre", 0.08, 0.05, 0.2, 0.05, 0.46, 8, 0.1)];
}
/** Split wood in rows under a roof of shingles that leans, a saw horse before it. */
function shed(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y, z] of [[-0.82, 0, 1.24], [0.82, 0, 1.24], [-0.82, 0.8, 0.84], [0.82, 0.8, 0.84]]) out.push(rod([x, y, 0], [x, y, z], 0.06, 0.05, "logD", 7));
  for (let i = 0; i < 5; i++) { const a = -0.24 + i * 0.244, z = (y: number) => 1.3 - (y + 0.02) * 0.5, s = sheet(["shake", "shakeB"][i % 2], [[-0.96, a, z(a) + 0.02], [0.96, a, z(a) + 0.02], [0.96, a + 0.25, z(a + 0.25)], [-0.96, a + 0.25, z(a + 0.25)]], 0.05); if (s) out.push(s); }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 9 - (j % 2); i++) { const x = -0.66 + i * 0.165 + (j % 2) * 0.08, z = 0.09 + j * 0.145; out.push(rod([x, 0.12, z], [x, 0.72, z], 0.08, 0.08, (i + j) % 2 ? "bark" : "barkB", 7), rod([x, 0.105, z], [x, 0.12, z], 0.062, 0.062, i % 3 ? "cut" : "wood", 7)); }
  for (const x of [-0.5, 0.1]) out.push(...[-1, 1].map((s) => rod([x, -0.55 - s * 0.2, 0], [x, -0.55 + s * 0.13, 0.5], 0.035, 0.03, "log", 6)));
  return [...out, rod([-0.72, -0.55, 0.42], [0.36, -0.55, 0.42], 0.09, 0.085, "bark", 8), rod([0.36, -0.55, 0.42], [0.375, -0.55, 0.42], 0.07, 0.07, "cut", 8), ...stump(0.68, -0.6, 0.14, 0.22), ...bush(-0.82, -0.75, 0, 0.12, rng)];
}
/** A fence of wattle along x from a to b at y: stakes, three woven rods. */
const wattle = (a: number, b: number, y: number): Primitive[] => {
  const n = Math.max(2, Math.round((b - a) / 0.19)), w = (b - a) / n;
  return [...Array.from({ length: n + 1 }, (_, i) => rod([a + i * w, y, 0], [a + i * w, y, 0.36 + (i % 3) * 0.015], 0.032, 0.026, "logD", 6)),
    ...[0.11, 0.25].flatMap((z, j) => Array.from({ length: n }, (_, i) => { const s = (i + j) % 2 ? 0.033 : -0.033; return rod([a + i * w, y - s, z], [a + (i + 1) * w, y + s, z], 0.042, 0.042, j ? "log" : "logB", 5); }))];
};
/** The kitchen garden: a wattle fence open at its gate, beds of cabbages, carrots and leeks, beans on poles, a big straw man, a water butt. */
function garden(rng: Rng): Primitive[] {
  const out: Primitive[] = [...wattle(-0.87, -0.23, -0.87), ...wattle(0.23, 0.87, -0.87)];
  for (let s = 1; s < 4; s++) out.push(...turned(wattle(-0.87, 0.87, -0.87), s * Q));
  for (const x of [-0.23, 0.23]) out.push(rod([x, -0.87, 0], [x, -0.87, 0.56], 0.055, 0.05, "logD", 7), cyl("strawB", 0.075, 0.09, x, -0.87, 0.55, 8, 0.01));
  out.push(...moved(turned([...[0.06, 0.16, 0.26].map((x) => box("cut", 0.06, 0.035, 0.34, x, 0, 0.04)), box("log", 0.3, 0.05, 0.045, 0.16, 0, 0.11), box("log", 0.3, 0.05, 0.045, 0.16, 0, 0.29)], Q * 0.85), -0.22, -0.84));
  for (let i = 0; i < 6; i++) out.push(flat(i % 2 ? "sandC" : "sand", 0.11 + rng() * 0.02, 0.001 * i, 0.012, 9, (rng() - 0.5) * 0.05, -0.8 + i * 0.17));
  // the beds, side by side
  for (const [j, y] of [-0.6, -0.23, 0.14].entries()) for (const s of [-1, 1]) {
    const x = s * 0.47, kind = (j + (s > 0 ? 1 : 0)) % 3;
    out.push(box("soil", 0.66, 0.33, 0.09, x, y, 0), box("barkB", 0.64, 0.05, 0.03, x, y, 0.085));
    for (let i = 0; i < (kind === 1 ? 5 : kind ? 2 : 3); i++) {
      const X = x + (kind === 1 ? -0.24 + i * 0.12 : kind ? -0.14 + i * 0.29 : -0.2 + i * 0.2), Y = y + (kind === 1 ? (i % 2 ? 0.06 : -0.06) : 0);
      if (!kind) out.push(rock("leafB", X, Y, 0.13, 0.12, 0.12, 0.06, rng, 0.25, 0), rock("leafC", X, Y, 0.18, 0.085, 0.085, 0.08, rng, 0.1, 1));
      else if (kind === 1) out.push(rock("ochre", X, Y, 0.125, 0.052, 0.052, 0.06, rng, 0.08, 0), rock(i % 2 ? "leaf" : "leafC", X, Y, 0.21, 0.05, 0.05, 0.075, rng, 0.3, 0));
      else out.push(rock("ochre", X, Y, 0.17, 0.12, 0.12, 0.09, rng, 0.05, 1), rod([X, Y, 0.24], [X + 0.02, Y, 0.3], 0.018, 0.012, "logD", 5), rock("leafB", X + 0.11, Y + 0.08, 0.11, 0.08, 0.07, 0.03, rng, 0.25, 0));
    }
  }
  // the beans along the back: a ridge of poles leant together, leaves and pods up them
  out.push(box("soil", 1.3, 0.36, 0.08, -0.17, 0.58, 0), rod([-0.8, 0.58, 0.86], [0.46, 0.58, 0.86], 0.022, 0.022, "bark", 5));
  for (const [i, x] of [-0.72, -0.44, -0.16, 0.12, 0.38].entries()) for (const s of [-1, 1]) {
    out.push(rod([x, 0.58 + s * 0.17, 0], [x, 0.58 - s * 0.05, 1.04], 0.022, 0.016, "barkB", 5));
    for (let k = 0; k < 3; k++) { const z = 0.24 + k * 0.23, Y = 0.58 + s * (0.17 - z * 0.21); out.push(rock(["leafB", "leaf", "leafC"][(k + i) % 3], x + (k % 2 ? 0.04 : -0.04), Y, z, 0.095 - k * 0.012, 0.065, 0.095, rng, 0.3, 0)); }
    if ((i + s) % 2) out.push(rock("red", x + 0.07, 0.58 + s * 0.14, 0.45, 0.025, 0.025, 0.07, rng, 0, 0));
  }
  // the straw man in the middle
  out.push(rod([0, -0.1, 0], [0, -0.1, 0.9], 0.035, 0.035, "bark", 6), rod([-0.34, -0.1, 0.73], [0.34, -0.1, 0.73], 0.028, 0.028, "bark", 5), box("redP", 0.29, 0.17, 0.34, 0, -0.1, 0.46), box("logD", 0.31, 0.19, 0.045, 0, -0.1, 0.52), box("ochreP", 0.09, 0.012, 0.09, 0.06, -0.19, 0.62));
  for (const s of [-1, 1]) out.push(rod([s * 0.13, -0.1, 0.73], [s * 0.28, -0.1, 0.73], 0.065, 0.05, "redP", 7), cyl("straw", 0.05, 0.09, s * 0.33, -0.1, 0.66, 7, 0.02));
  out.push(rock("straw", 0, -0.1, 0.93, 0.12, 0.11, 0.13, rng, 0.05, 1), ...[-0.045, 0.045].map((x) => box("dark", 0.028, 0.02, 0.028, x, -0.215, 0.94)), cyl("strawB", 0.23, 0.035, 0, -0.1, 1.01, 11), cyl("strawB", 0.13, 0.15, 0, -0.1, 1.035, 10, 0.07), cyl("redP", 0.125, 0.035, 0, -0.1, 1.05, 10));
  // the water butt and its dipper, a basket of roots
  out.push(...spun([[0.14, 0], [0.18, 0.2], [0.15, 0.42]], 11, (i) => i % 2 ? "wood" : "cut", 0.65, 0.6), cyl("water", 0.135, 0.012, 0.65, 0.6, 0.39, 11), cyl("logD", 0.172, 0.03, 0.65, 0.6, 0.08, 11), cyl("logD", 0.172, 0.03, 0.65, 0.6, 0.31, 11), rod([0.62, 0.55, 0.4], [0.8, 0.46, 0.5], 0.018, 0.018, "logD", 5));
  out.push(cyl("reed", 0.08, 0.14, 0.67, 0.38, 0, 9, 0.115), cyl("reedB", 0.12, 0.025, 0.67, 0.38, 0.13, 9), ...[[0, 0], [0.05, 0.03], [-0.05, -0.02], [0.02, -0.05]].map(([u, v]) => rock("ochre", 0.67 + u, 0.38 + v, 0.17, 0.042, 0.042, 0.055, rng, 0.1, 0)));
  return out;
}
/** Two fruit trees in flower and in fruit, a ladder, a hive of straw. */
function orchard(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y, k, c] of [[-0.42, 0.42, 1, "red"], [0.48, -0.08, 0.8, "yellow"]] as [number, number, number, string][]) {
    out.push(rod([x, y, 0], [x + 0.04, y - 0.02, 0.62 * k], 0.075 * k, 0.055 * k, "bark", 7));
    for (const [i, [u, v, z, s]] of [[0, 0, 0.95, 0.36], [0.24, -0.12, 0.84, 0.25], [-0.23, 0.1, 0.86, 0.26], [0.04, 0.05, 1.22, 0.24]].entries()) out.push(rock(i % 2 ? "leafC" : "leaf", x + u * k, y + v * k, z * k, s * k, s * k, s * k * 0.86, rng, 0.15, 1));
    for (let i = 0; i < 8; i++) { const [u, v] = polar(0.34 * k, i * 0.8 + 2.6); out.push(rock(c, x + u, y + v, (0.78 + (i % 3) * 0.13) * k, 0.045, 0.045, 0.045, rng, 0, 0)); }
  }
  for (const s of [-0.09, 0.09]) out.push(rod([-0.12 + s, -0.2, 0], [-0.28 + s, 0.2, 0.95], 0.022, 0.02, "cut", 5));
  for (let i = 1; i < 6; i++) out.push(rod([-0.23 - i * 0.026, -0.2 + i * 0.066, i * 0.158], [-0.01 - i * 0.026, -0.2 + i * 0.066, i * 0.158], 0.016, 0.016, "cut", 5));
  out.push(...stump(-0.62, -0.58, 0.17, 0.16), ...spun([[0.17, 0.17], [0.19, 0.26], [0.17, 0.36], [0.1, 0.46], [0.01, 0.5]], 10, (_, k) => k % 2 ? "strawB" : "straw", -0.62, -0.58), box("dark", 0.07, 0.03, 0.05, -0.62, -0.765, 0.2));
  return [...out, ...flowers(0.1, -0.68, ["ivory", "yellow", "rose"], 7, rng), ...flowers(0.7, 0.68, ["rose", "ivory"], 5, rng), ...bush(-0.82, 0.02, 0, 0.12, rng)];
}

/** Small things: a wood pile with its axe, barrels, a bench of half a trunk with flowers. */
const pile = (rng: Rng): Primitive[] => [...[0, 1, 2].flatMap((j) => Array.from({ length: 4 - j }, (_, i) => { const x = -0.27 + i * 0.17 + j * 0.085, z = 0.09 + j * 0.145; return [rod([x, -0.02, z], [x, 0.4, z], 0.082, 0.082, (i + j) % 2 ? "bark" : "barkB", 8), rod([x, -0.035, z], [x, -0.02, z], 0.065, 0.065, "cut", 8)]; }).flat()), ...stump(0.16, -0.27, 0.13, 0.2), rod([0.14, -0.27, 0.24], [-0.12, -0.33, 0.48], 0.02, 0.02, "cut", 5), box("iron", 0.05, 0.13, 0.09, 0.14, -0.27, 0.19), ...bush(-0.32, -0.25, 0, 0.09, rng)];
const seat = (rng: Rng): Primitive[] => [rod([-0.38, 0.08, 0.2], [0.38, 0.08, 0.2], 0.12, 0.11, "log", 8), box("cut", 0.76, 0.2, 0.03, 0, 0.08, 0.29), ...[-0.24, 0.24].map((x) => box("logD", 0.09, 0.2, 0.14, x, 0.08, 0)), ...flowers(0.24, -0.25, ["yellow", "rose"], 4, rng), ...flowers(-0.28, -0.24, ["ivory", "yellow"], 3, rng)];
const tub = (rng: Rng): Primitive[] => [...[[-0.16, 0.12, 1], [0.18, 0.08, 0.82]].flatMap(([x, y, k]) => [...spun([[0.13 * k, 0], [0.165 * k, 0.18 * k], [0.13 * k, 0.38 * k]], 10, (i) => i % 2 ? "wood" : "cut", x, y), cyl(k < 1 ? "water" : "woodD", 0.12 * k, 0.012, x, y, 0.37 * k, 10), cyl("logD", 0.16 * k, 0.03, x, y, 0.08 * k, 10), cyl("logD", 0.16 * k, 0.03, x, y, 0.27 * k, 10)]), ...bush(0.02, -0.25, 0, 0.11, rng)];
/** By the way in: two carved posts and a board under its own small roof, a lamp of horn. */
const sign = (): Primitive[] => [...[-0.3, 0.3].flatMap((x) => [rod([x, 0, 0], [x, 0, 1.0], 0.055, 0.05, "logD", 7), box("ochreP", 0.12, 0.12, 0.05, x, 0, 0.72)]), box("cut", 0.54, 0.05, 0.34, 0, -0.01, 0.34), rod([0, -0.03, 0.51], [0, -0.06, 0.51], 0.1, 0.1, "redP", 11), ...turned(roofY({ ...CEDAR, half: 0.12, z: 0.96, rise: 0.16, eave: 0.08, courses: 2, thick: 0.04 }, -0.44, 0.44, true, true), Q), box("lit", 0.1, 0.1, 0.13, 0.43, -0.08, 0.6), box("iron", 0.13, 0.13, 0.025, 0.43, -0.08, 0.73)];

const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
export const HOMES2: Record<string, Model> = {
  hall2: one(5, 3, hall), well: one(5, 5, well), porch2: one(2, 2, porch), shed2: one(2, 2, shed), garden2: one(2, 2, garden), orchard2: one(2, 2, orchard), sign2: one(1, 1, sign),
  thing2: { w: 1, d: 1, parts: { A: pile, B: tub, C: seat } },
};
