/**
 * Homes, age 5: "Les grands immeubles": the single houses of the town in rows that join, turn and fork: the block of
 * pale stone under its blue mansard (immeuble_a), the corner block and its dome (immeuble_coin), the house of red brick
 * under a lagoon roof (maison_brique), and between them lofts of steel and glass, a covered passage, a winter garden,
 * a lift tower. The square and its things are in homes5Yard.ts. Pure.
 */
import { HOMES5_COURT } from "./homes5Court.ts";
import { HOMES5_YARD } from "./homes5Yard.ts";
import { throughWall } from "./homes3.ts";
import { quoins } from "./homesTools.ts";
import { JOINS } from "./researchTools.ts";
import { archN, awning, beam, box, cyl, gableWall, M, mid, moved, rock, rod, roofY, type Roof, runsOf, sheet, spun, one5, Q, type Rng, type Vec3, balcony5, BAYS, door5, dormer5, F, G, H, HOMES5_PALETTE, joined5, leaning, lines, mansard, type Model, party, type Primitive, shop5, sidesOf, stack5, tall, turned, walls } from "./homes5Tools.ts";

export { HOMES5_PALETTE };

// ---------- on the flat top of a mansard: each row its own whole things ----------
function roofRows(part: string, z: number): Primitive[] {
  const y = JOINS[part][2] ? 0.98 : 0.64; // row 2, drawn in from a closed back
  return [
    ...stack5(0.12, -0.66, z), // row 0: a stack and its pots
    ...stack5(-0.56, 0, z, 0.28, 3, "y"), // row 1: a stack beside the skylight
    // row 2: a stack on the other side, a zinc vent, a hatch
    ...stack5(0.46, y, z, 0.4, 2), cyl("iron5B", 0.07, 0.26, -0.5, y - 0.1, z, 8), cyl("mans5D", 0.13, 0.05, -0.5, y - 0.1, z + 0.26, 8, 0.05), box("mans5B", 0.3, 0.3, 0.14, -0.08, y, z), box("trim5", 0.34, 0.34, 0.03, -0.08, y, z + 0.14),
  ];
}
/** A side of a row seen over a lower neighbour: a thin wall and the end of the mansard at y, just inside the row. */
function rowEnd(y: number, role: string, roof: string, top: number): Primitive[] {
  const w = 2 * H - 0.02;
  return [box(role, w, 0.03, top, 0, y, 0), box("trim5", w, 0.03, 0.07, 0, y + 0.004, top - 0.03), leaning(roof, [-H + 0.01, H - 0.01, y - 0.015, y + 0.015], [false, true, false, true], top + 0.04, top + 0.84, 0.36), box("flat5", 2 * H - 0.74, 0.03, 0.14, 0, y, top + 0.83)];
}

// ---------- the block (immeuble_a): shops, four floors of pale stone, a blue mansard ----------
const block = joined5((part) => {
  const floors = 4, top = G + floors * F, out: Primitive[] = [...walls(part, "pale5", top), ...mansard(part, top + 0.06, "mans5"), ...party(part, floors, { ad: ["mans5D", "yel5", "trim5"] })];
  for (const { d, x0, x1, door } of sidesOf(part)) {
    out.push(...turned([
      ...lines(x0, x1, floors, "pale5D"), ...(door ? [...door5(), ...shop5(-0.86, "green5", ["trim5", "green5B"], 0.6), ...shop5(0.86, "red5", ["trim5", "red5"], 0.6)] : [-0.86, 0, 0.86].flatMap((x, i) => shop5(x, ["green5", "mans5D", "red5"][i], undefined, i === 1 ? 0.66 : 0.6))),
      ...[0, 1, 2, 3].flatMap((f) => [-0.9, -0.3, 0.3, 0.9].flatMap((x, i) => tall(x, G + f * F + 0.14, 0.25, 0.55, (i * 3 + f * 2 + d) % 7 === 0))), ...[0, 3].flatMap((f) => balcony5(x0 > -M ? x0 + 0.08 : x0, x1 < M ? x1 - 0.08 : x1, G + f * F + 0.08)), ...[1, 2].flatMap((f) => [-0.9, 0.9].flatMap((x) => balcony5(x - 0.2, x + 0.2, G + f * F + 0.08, -H, 0.14))),
      ...BAYS.flatMap((x, i) => dormer5(x, top + 0.06, "trim5", "mans5D", i === (d + 1) % 3)),
    ], d * Q));
  }
  return [...out, ...roofRows(part, top + 0.9), ...(part === "End" ? [-0.52] : part === "Line" ? [-1.48, -0.52, -0.48, 0.48, 0.52, 1.48] : []).flatMap((y) => rowEnd(y, "pale5", "mans5", top))];
});

// ---------- the corner block (immeuble_coin): taupe stone, five floors, a round tower under its dome of glass ----------
const TR = 0.42;
/** The round tower at (cx, cy): `from` 0 on the ground with its door, or G, corbelled over a door; windows look the ways in `looks`. */
function tower(cx: number, cy: number, from: number, r: number, looks: number[]): Primitive[] {
  const top = G + 5 * F, z2 = 6.5, n = 16, ph = Math.PI / n, ring = (z: number, grow: number, h: number, role = "trim5"): Primitive[] => [cyl(role, r + grow, h, cx, cy, z, n)];
  const at = (prims: Primitive[], a: number) => moved(turned(prims, a), cx, cy);
  const out: Primitive[] = [...spun([[r, from], [r, top], [r, z2]], n, (i) => i % 2 ? "taupe5" : "taupe5^0.04", cx, cy, ph), ...ring(G - 0.06, 0.07, 0.09), ...[1, 2, 3, 4].flatMap((f) => ring(G + f * F - 0.03, 0.035, 0.045)), ...ring(top - 0.04, 0.09, 0.11), ...ring(z2 - 0.08, 0.1, 0.12)];
  if (from) out.push(...spun([[0.06, from - 0.34], [r * 0.55, from - 0.2], [r + 0.02, from]], n, (_, k) => k ? "trim5" : "trim5B", cx, cy, ph));
  else out.push(...ring(0, 0.04, 0.16, "taupe5D"), ...at(moved(door5().filter((p) => p.role !== "gran5B"), 0, H - r - 0.01), -Q / 2), ...[0, -Q].flatMap((a) => at([box("iron5", 0.26, 0.05, 0.72, 0, -r + 0.01, 0.16), box("lit5", 0.21, 0.05, 0.62, 0, -r - 0.004, 0.21)], a)));
  looks.forEach((a, j) => {
    for (let f = 0; f < 5; f++) out.push(...at(tall(0, G + f * F + 0.16, 0.16, 0.52, (f * 2 + j) % 5 === 1, "trim5", -r), a));
    out.push(...at(tall(0, top + 0.28, 0.16, 0.62, j === 1, "trim5", -r), a));
  });
  // the balcony that goes round under the dome, then the dome: glass and taupe on brass ribs
  out.push(...spun([[r + 0.12, top + 0.19], [r + 0.12, top + 0.215]], n, () => "iron5", cx, cy, ph));
  for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n + ph; out.push(rod([cx + Math.cos(a) * (r + 0.12), cy + Math.sin(a) * (r + 0.12), top + 0.05], [cx + Math.cos(a) * (r + 0.12), cy + Math.sin(a) * (r + 0.12), top + 0.21], 0.008, 0.008, "iron5", 4)); }
  const prof: [number, number][] = [[r + 0.08, z2 + 0.03], [r + 0.04, z2 + 0.22], [r - 0.07, z2 + 0.46], [r - 0.22, z2 + 0.62], [0.1, z2 + 0.71]];
  out.push(...spun(prof, n, (i, k) => i % 2 ? (k === 3 ? "mansT5D" : "mansT5") : (k % 2 ? "pane5" : "sky5B"), cx, cy, 0));
  for (let i = 0; i < n; i += 2) { const a = (i * 2 * Math.PI) / n; for (let k = 0; k < 4; k++) out.push(rod([cx + Math.cos(a) * prof[k][0], cy + Math.sin(a) * prof[k][0], prof[k][1]], [cx + Math.cos(a) * prof[k + 1][0], cy + Math.sin(a) * prof[k + 1][0], prof[k + 1][1]], 0.012, 0.012, "brass5", 4)); }
  return [...out, cyl("mansT5D", 0.13, 0.08, cx, cy, z2 + 0.69, 10), cyl("sky5", 0.085, 0.15, cx, cy, z2 + 0.76, 8), cyl("mansT5", 0.12, 0.09, cx, cy, z2 + 0.9, 8, 0.02), cyl("brass5", 0.025, 0.24, cx, cy, z2 + 0.97, 6, 0.012), rock("brass5", cx, cy, z2 + 1.1, 0.055, 0.055, 0.055, () => 0.5, 0, 1)];
}
const corner = joined5((part) => {
  const floors = 5, top = G + floors * F, middle = part === "Line" || part === "Fork", out: Primitive[] = [...walls(part, "taupe5", top), ...mansard(part, top + 0.06, "mansT5"), ...party(part, floors, { ad: ["red5", "trim5", "yel5"] })];
  for (const { d, x0, x1 } of sidesOf(part)) {
    // where the tower stands on this front: its middle, the right end of the west, the left end of the north
    const mode = middle ? "mid" : d === 0 ? "left" : d === 3 ? "right" : "none", back = middle && d === 1; // the back has no tower: row 1 is filled
    const xs = back ? [-1.13, -0.73, -0.22, 0.22, 0.73, 1.13] : mode === "mid" ? [-1.13, -0.73, 0.73, 1.13] : mode === "left" ? [-0.47, 0.04, 0.55, 1.01] : mode === "right" ? [-1.08, -0.7, -0.24, 0.24] : [-0.9, -0.3, 0.3, 0.9];
    const runs: [number, number][] = back ? [[-1.42, -0.52], [-0.42, 0.42], [0.52, 1.42]] : mode === "mid" ? [[-1.42, -0.52], [0.52, 1.42]] : mode === "left" ? [[-0.66, 1.14]] : mode === "right" ? [[-1.14, 0.66]] : [[-1.12, 1.12]];
    const shops: [number, number][] = mode === "mid" ? [[-0.9, 0.66], [0.9, 0.66]] : mode === "left" ? [[-0.34, 0.56], [0.29, 0.56], [0.91, 0.5]] : mode === "right" ? [[-0.86, 0.6], [0, 0.66]] : [[-0.86, 0.6], [0, 0.66], [0.86, 0.6]];
    out.push(...turned([
      ...lines(x0, x1, floors, "taupe5D"), ...shops.flatMap(([x, w]) => shop5(x, "mansT5D", ["yel5", "trim5"], w)), ...(mode === "mid" ? door5() : []),
      ...[0, 1, 2, 3, 4].flatMap((f) => xs.flatMap((x, i) => tall(x, G + f * F + 0.14, mode === "mid" || mode === "right" ? 0.2 : 0.24, 0.55, (i * 3 + f * 2 + d) % 7 === 0))),
      ...runs.flatMap(([a, b]) => [...balcony5(a, b, G + F + 0.08), ...balcony5(a, b, G + 4 * F + 0.08)]),
      ...xs.flatMap((x, i) => dormer5(x, top + 0.06, "trim5", "mansT5D", i === (d + 1) % 4)),
    ], d * Q));
  }
  out.push(...(middle ? tower(-H + 0.08, 0, G + 0.14, 0.37, [-Q, -Q * 1.5, -Q * 0.5]) : tower(-H + 0.15, -H + 0.15, 0, TR, [0, -Q / 2, -Q])));
  return [...out, ...roofRows(part, top + 0.9)];
});

// ---------- the house of red brick (maison_brique): three floors, a gable under lagoon tiles ----------
const BRICK: Roof = { half: H, z: G + 2 * F, rise: 0.9, eave: 0.13, tiles: ["lagoon5", "lagoon5", "lagoon5B"], line: "lagoon5D", ridge: "lagoon5D", board: "trim5", courses: 5 };
/** A roof light lying on the slope of side s (-1 west, 1 east) of a ridge along y, `up` nearer the ridge. */
function light(s: number, y: number, up = 0): Primitive[] {
  const k = BRICK.rise / H, z = (x: number) => BRICK.z + BRICK.rise - k * x, q = (x0: number, x1: number, y0: number, y1: number, lift: number, role: string) => sheet(role, [[s * (x0 - up), y0, z(x0 - up) + lift], [s * (x1 - up), y0, z(x1 - up) + lift], [s * (x1 - up), y1, z(x1 - up) + lift], [s * (x0 - up), y1, z(x0 - up) + lift]], 0.03);
  return [q(0.42, 0.82, y - 0.24, y + 0.24, 0.07, "iron5"), q(0.46, 0.78, y - 0.2, y - 0.015, 0.09, "sky5"), q(0.46, 0.78, y + 0.015, y + 0.2, 0.09, "sky5B")].filter((p): p is Primitive => !!p);
}
const chimneyB = (x: number, y: number): Primitive[] => [box("bri5", 0.24, 0.24, 1.0, x, y, BRICK.z + 0.35), box("trim5B", 0.29, 0.29, 0.05, x, y, BRICK.z + 1.22), box("bri5D", 0.25, 0.25, 0.08, x, y, BRICK.z + 1.35), cyl("lagoon5D", 0.19, 0.08, x, y, BRICK.z + 1.43, 8), cyl("lagoon5", 0.14, 0.05, x, y, BRICK.z + 1.51, 8, 0.11)];
const brick = joined5((part) => {
  const floors = 2, top = BRICK.z, open = JOINS[part], lone = part === "Lone", over = H + BRICK.eave * 0.85, out: Primitive[] = [...walls(part, "bri5", top), ...party(part, floors, { ad: ["yel5", "red5", "trim5"], attic: G + 2 * F + 0.16 })];
  const gables = [0, 1, 2, 3].map((s) => !open[s] && (open[(s + 2) % 4] || (lone && s % 2 === 0)));
  if (open[0] || open[2] || lone) {
    const y0 = open[0] ? -M : -over, y1 = open[2] ? M : over;
    out.push(...roofY(BRICK, y0, y1, !open[0], !open[2]), box("lagoon5B", 0.17, (y1 - y0) * 0.82, 0.1, 0, mid(y0, y1), top + BRICK.rise), 
      // one roof light a row, the middle one higher; where a wing crosses, only clear of the valleys
      ...(open[1] || open[3] ? [-1.04, ...(open[2] ? [1.04] : [])].flatMap((y) => light(-1, y)) : [-0.86, 0, 0.86].flatMap((y) => light(-1, y, y ? 0 : 0.2))));
  }
  if (open[1] || open[3]) {
    const y0 = open[1] ? -M : gables[1] ? -over : 0, y1 = open[3] ? M : gables[3] ? over : 0;
    out.push(...turned([...roofY(BRICK, y0, y1, gables[1], gables[3]), box("lagoon5B", 0.17, (y1 - y0) * 0.82, 0.1, 0, mid(y0, y1), top + BRICK.rise), ...light(1, -1.04)], Q));
  }
  for (let s = 0; s < 4; s++) {
    if (gables[s]) out.push(...turned([gableWall("bri5", H, top, BRICK.rise - 0.03, -H, 0.12), box("trim5", 1.9, 0.05, 0.05, 0, -H, top - 0.02), ...[-0.24, 0.24].flatMap((x) => tall(x, top + 0.14, 0.24, 0.34, x > 0 && s === 0))], s * Q));
    if (open[s]) out.push(...turned([gableWall("bri5B", H, top, BRICK.rise - 0.06, -M, 0.06)], s * Q));
  }
  for (const { d, x0, x1, door } of sidesOf(part)) {
    // along the length (east, west) a window a row, whole in it; the gable fronts keep theirs close
    const long = d % 2 === 1, at = long ? 0.86 : 0.72, ww = long ? 0.36 : 0.4;
    out.push(...turned([
      box("gran5", x1 - x0 + 0.06, 0.1, 0.18, mid(x0, x1), -H, 0), box("trim5", x1 - x0 + 0.05, 0.08, 0.07, mid(x0, x1), -H, G - 0.05), box("trim5", x1 - x0 + 0.05, 0.06, 0.045, mid(x0, x1), -H, G + F - 0.03), box("trim5", x1 - x0 + 0.08, 0.12, 0.07, mid(x0, x1), -H, top - 0.04),
      ...[0, 1, 2, 3, 4].flatMap((i) => [box("bri5C", 0.16, 0.012, 0.06, x0 + 0.3 + ((i * 0.618) % 1) * (x1 - x0 - 0.6), -H - 0.004, 0.3 + i * 0.52), box("bri5B", 0.2, 0.012, 0.06, x0 + 0.3 + ((i * 0.381 + 0.4) % 1) * (x1 - x0 - 0.6), -H - 0.004, 0.55 + i * 0.45)]),
      ...(x0 > -M ? quoins(x0 + 0.05, -H + 0.05, 0.18, top - 0.24, "trim5", "trim5B") : []), ...(x1 < M ? quoins(x1 - 0.05, -H + 0.05, 0.18, top - 0.24, "trim5", "trim5B") : []),
      ...(door ? [...door5(0, "bri5D"), box("gran5", 0.74, 0.22, 0.03, 0, -H - 0.14, 0), box("iron5", 0.66, 0.24, 0.04, 0, -H - 0.1, 1.0), ...[-at, at].flatMap((x) => tall(x, 0.3, long ? ww : 0.44, 0.55, x < 0))] : [-at, 0, at].flatMap((x, i) => tall(x, 0.3, ww - 0.02, 0.55, (i + d) % 3 === 0))),
      ...[0, 1].flatMap((f) => [-at, 0, at].flatMap((x, i) => tall(x, G + f * F + 0.12, ww, 0.57, (i + f * 2 + d) % 5 === 1))),
      ...(long ? [...balcony5(-0.36, 0.36, G + 0.07), ...balcony5(-1.13, -0.59, G + F + 0.07), ...balcony5(0.59, 1.13, G + F + 0.07)] : [...balcony5(-0.4, 0.4, G + 0.07), ...balcony5(-1.08, -0.38, G + F + 0.07), ...balcony5(0.38, 1.08, G + F + 0.07)]),
    ], d * Q));
  }
  return [...out, ...chimneyB(part === "Fork" ? -0.62 : 0.3, part === "Turn" ? -0.3 : part === "Fork" ? 0.62 : 0.9)];
});

// ---------- the loft: red brick between steel, a studio of glass under saw teeth ----------
/** An outside stair of iron along N from x = a to b, one flight a floor. */
function fireStair(a: number, b: number, floors: number): Primitive[] {
  const out: Primitive[] = [], y = -H - 0.15;
  for (let f = 0; f < floors; f++) {
    const z = G + f * F, [p, q] = f % 2 ? [b, a] : [a, b];
    out.push(box("iron5B", b - a + 0.16, 0.27, 0.035, mid(a, b), y, z - 0.035), box("iron5", b - a + 0.16, 0.02, 0.025, mid(a, b), y - 0.12, z + 0.22), ...[a - 0.06, mid(a, b), b + 0.06].map((x) => box("iron5", 0.018, 0.018, 0.25, x, y - 0.12, z)));
    if (f + 1 < floors) out.push(beam("iron5", [p, y - 0.1, z], [q, y - 0.1, z + F], 0.045), beam("iron5", [p, y - 0.1, z + 0.22], [q, y - 0.1, z + F + 0.22], 0.022), ...Array.from({ length: 6 }, (_, i) => box("iron5B", 0.1, 0.2, 0.02, p + ((q - p) * (i + 0.5)) / 6, y, z + (F * (i + 0.5)) / 6)));
  }
  return [...out, ...[-0.08, 0.08].map((d) => rod([a + 0.1 + d, y - 0.1, 0.18], [a + 0.1 + d, y - 0.1, G], 0.012, 0.012, "iron5", 4)), ...[0.3, 0.45, 0.6, 0.75, 0.9].map((z) => box("iron5", 0.16, 0.02, 0.018, a + 0.1, y - 0.1, z))];
}
/** A saw-tooth shed along x from y to y + 0.64: its upright glass toward N, the zinc falling behind. */
function tooth(x0: number, x1: number, y: number, z: number): Primitive[] {
  const h = 0.52, d = 0.64, n = Math.max(2, Math.round((x1 - x0) / 0.3)), w = x1 - x0, m = mid(x0, x1);
  return [
    { shape: "hull", role: "mans5", planes: [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, -1, 0, -(y + 0.06)], [0, 0, -1, -z], [0, h / d, 1, z + h + (h / d) * y]] } as Primitive,
    box("sky5B", w - 0.04, 0.04, h - 0.1, m, y + 0.05, z + 0.04), box("iron5", w, 0.07, 0.06, m, y + 0.05, z + h - 0.06), box("iron5", w, 0.07, 0.05, m, y + 0.05, z),
    ...Array.from({ length: n + 1 }, (_, i) => box("iron5", 0.03, 0.05, h - 0.02, x0 + 0.015 + (i * (w - 0.03)) / n, y + 0.035, z)),
    ...Array.from({ length: n - 1 }, (_, i) => beam("mans5D", [x0 + ((i + 1) * w) / n, y + 0.07, z + h - 0.02], [x0 + ((i + 1) * w) / n, y + d, z + 0.02], 0.02)),
    ...[x0 + 0.015, x1 - 0.015].map((x) => beam("trim5B", [x, y + 0.05, z + h], [x, y + d, z + 0.02], 0.05)),
  ];
}
const loft = joined5((part) => {
  const floors = 3, top = G + floors * F, out: Primitive[] = [...walls(part, "bri5", top), ...party(part, floors, { frame: "iron5", ad: ["lagoon5D", "trim5", "wood5"] })];
  for (const { box: [x0, x1, y0, y1] } of runsOf(part)) {
    out.push(box("iron5B", x1 - x0, y1 - y0, 0.06, mid(x0, x1), mid(y0, y1), top));
    // one shed a row, whole inside it (drawn in from the back wall when that is closed)
    for (const c of [-1, 0, 1]) out.push(...tooth(x0 + 0.02, x1 - 0.02, Math.min(c - 0.28, y1 - 0.56), top + 0.06));
  }
  for (const { d, x0, x1, door } of sidesOf(part)) {
    const cols = [-1.17, -0.4, 0.4, 1.17], front: Primitive[] = [box("gran5", x1 - x0 + 0.06, 0.1, 0.16, mid(x0, x1), -H, 0), box("iron5", x1 - x0 + 0.06, 0.13, 0.09, mid(x0, x1), -H, top - 0.03), box("trim5B", x1 - x0 + 0.1, 0.16, 0.04, mid(x0, x1), -H, top + 0.06)];
    for (let f = 0; f < floors; f++) front.push(box("iron5B", x1 - x0 + 0.02, 0.07, 0.09, mid(x0, x1), -H, G + f * F - 0.07));
    for (const x of cols) {
      front.push(box("iron5", 0.11, 0.1, top, x, -H - 0.01, 0), box("iron5B", 0.045, 0.02, top, x, -H - 0.065, 0));
      for (let z = 0.3; z < top - 0.1; z += 0.28) front.push(box("brass5", 0.022, 0.015, 0.022, x, -H - 0.078, z));
    }
    for (const [i, x] of [-0.785, 0, 0.785].entries()) {
      for (let f = -1; f < floors; f++) {
        const z = f < 0 ? 0.24 : G + f * F + 0.14, h = f < 0 ? 0.62 : 0.5, w = 0.5, lit = (i + f * 2 + d + 5) % 5 === 0;
        if (f < 0 && door && i === 1) { front.push(box("trim5", 0.66, 0.06, 0.94, 0, -H, 0), box("green5", 0.56, 0.06, 0.86, 0, -H - 0.012, 0.02), box("iron5", 0.02, 0.06, 0.86, 0, -H - 0.022, 0.02), beam("green5B", [-0.27, -H - 0.05, 0.05], [-0.01, -H - 0.05, 0.85], 0.03), beam("green5B", [0.27, -H - 0.05, 0.05], [0.01, -H - 0.05, 0.85], 0.03), box("lit5", 0.5, 0.04, 0.07, 0, -H - 0.03, 0.9)); continue; }
        front.push(box("iron5", w + 0.04, 0.05, h + 0.05, x, -H - 0.003, z - 0.025), box(lit ? "lit5" : "pane5", w - 0.02, 0.05, h - 0.02, x, -H - 0.012, z - 0.005), ...[-0.15, 0, 0.15].map((dx) => box("iron5", 0.018, 0.05, h, x + dx, -H - 0.02, z)), box("iron5", w, 0.05, 0.018, x, -H - 0.02, z + h * 0.66), box("trim5B", w + 0.08, 0.1, 0.035, x, -H - 0.02, z - 0.055), box("bri5D", w + 0.06, 0.04, 0.06, x, -H - 0.005, z + h + 0.025));
      }
    }
    if (d === 3) front.push(...fireStair(-1.08, -0.6, floors + 1)); // in row 2
    // the hoist and its bale
    else if (d === 0) front.push(box("iron5", 0.08, 0.34, 0.08, 0.4, -H - 0.11, top - 0.2), beam("iron5", [0.4, -H, top - 0.55], [0.4, -H - 0.24, top - 0.2], 0.035), rod([0.4, -H - 0.24, G + F + 0.5], [0.4, -H - 0.24, top - 0.14], 0.007, 0.007, "iron5", 4), cyl("brass5", 0.05, 0.05, 0.4, -H - 0.24, G + F + 0.46, 8), box("wood5", 0.28, 0.24, 0.24, 0.4, -H - 0.22, G + F + 0.2), box("wood5D", 0.3, 0.26, 0.04, 0.4, -H - 0.22, G + F + 0.3));
    out.push(...turned(front, d * Q));
  }
  return out;
});

// ---------- the covered passage: an arch of iron and glass under three floors, a barrel of glass across the roof ----------
/** A barrel of glass along x from x0 to x1, its axis at z; glazed at the ends in `cap`. */
function barrel(x0: number, x1: number, z: number, r: number, cap: boolean[]): Primitive[] {
  const n = 8, pt = (i: number, x: number, g = 0): Vec3 => [x, -Math.cos((i / n) * Math.PI) * (r + g), z + Math.sin((i / n) * Math.PI) * (r + g)], out: (Primitive | null)[] = [];
  const ribs = Math.round((x1 - x0) / 0.36);
  for (let i = 0; i < n; i++) out.push(sheet(i % 2 ? "sky5" : "sky5B", [pt(i, x0), pt(i, x1), pt(i + 1, x1), pt(i + 1, x0)], 0.03));
  for (let k = 0; k <= ribs; k++) { const x = x0 + (k * (x1 - x0)) / ribs; for (let i = 0; i < n; i++) out.push(rod(pt(i, x, 0.012), pt(i + 1, x, 0.012), k && k < ribs ? 0.016 : 0.035, k && k < ribs ? 0.016 : 0.035, "iron5", 4)); }
  [x0, x1].forEach((x, j) => {
    if (!cap[j]) return;
    out.push(sheet("pane5", Array.from({ length: n + 1 }, (_, i) => pt(i, x)), 0.03));
    for (let i = 2; i < n; i += 2) out.push(rod([x + (j ? 0.03 : -0.03), 0, z], pt(i, x + (j ? 0.03 : -0.03)), 0.012, 0.012, "iron5", 4));
  });
  return [...out.filter((p): p is Primitive => !!p), rod([x0, 0, z + r + 0.02], [x1, 0, z + r + 0.02], 0.03, 0.03, "brass5", 6)];
}
const clock = (z: number): Primitive[] => [rod([0, -H, z], [0, -H - 0.07, z], 0.25, 0.25, "iron5", 16), rod([0, -H - 0.04, z], [0, -H - 0.09, z], 0.2, 0.2, "trim5", 16), ...Array.from({ length: 12 }, (_, i) => box("iron5", 0.022, 0.012, 0.022, Math.sin((i * Math.PI) / 6) * 0.165, -H - 0.095, z + Math.cos((i * Math.PI) / 6) * 0.165 - 0.011)), beam("iron5", [0, -H - 0.1, z], [0, -H - 0.1, z + 0.15], 0.022), beam("iron5", [0, -H - 0.1, z], [0.1, -H - 0.1, z - 0.04], 0.025), box("brass5", 0.04, 0.02, 0.04, 0, -H - 0.11, z - 0.02)];
/** A front of the passage house from x0 to x1: its windows, the clock over the arch in the middle. */
function gateFront(x0: number, x1: number, arch: boolean, d: number): Primitive[] {
  const top = G + 3 * F, w = x1 - x0, m = mid(x0, x1), out: Primitive[] = [box("trim5", w + 0.08, 0.14, 0.07, m, -H, G + F - 0.04), box("trim5", w + 0.05, 0.07, 0.045, m, -H, G + 2 * F - 0.03), box("trim5", w + 0.14, 0.2, 0.09, m, -H, top - 0.02), box("trim5B", w + 0.08, 0.12, 0.05, m, -H, top - 0.07)];
  if (x0 > -M) out.push(...quoins(x0 + 0.05, -H + 0.05, G + F, top - G - F - 0.1, "trim5", "trim5B"));
  if (x1 < M) out.push(...quoins(x1 - 0.05, -H + 0.05, G + F, top - G - F - 0.1, "trim5", "trim5B"));
  if (arch) {
    // the glazed band over the arch, and the clock
    out.push(box("iron5", 1.24, 0.06, 0.36, 0, -H, 1.47), box("lit5", 1.16, 0.05, 0.29, 0, -H - 0.016, 1.5), ...Array.from({ length: 9 }, (_, i) => box("iron5", 0.022, 0.05, 0.3, -0.56 + i * 0.14, -H - 0.028, 1.5)), ...clock(G + F + 0.42));
    for (const s of [-1, 1]) out.push(box("iron5", 0.07, 0.1, 1.84, s * 0.66, -H - 0.01, 0), box("brass5", 0.11, 0.13, 0.07, s * 0.66, -H - 0.01, 1.82), ...tall(s * 0.93, 0.34, 0.26, 0.9, s < 0, "iron5"));
  } else out.push(...[-0.76, 0, 0.76].flatMap((x, i) => tall(x, 0.3, 0.36, 0.9, (i + d) % 2 === 0, "iron5")), box("iron5", w + 0.06, 0.1, 0.07, m, -H, 1.46));
  out.push(box("gran5", arch ? 0.6 : w + 0.06, 0.1, 0.16, arch ? -0.92 : m, -H, 0), ...(arch ? [box("gran5", 0.6, 0.1, 0.16, 0.92, -H, 0)] : []));
  for (let f = 1; f < 3; f++) for (const [i, x] of [-0.93, -0.5, 0.5, 0.93].entries()) out.push(...tall(x, G + f * F + 0.13, 0.25, 0.55, (i + f + d) % 4 === 0));
  for (const x of arch ? [-0.93, 0.93] : [-0.93, -0.5, 0, 0.5, 0.93]) out.push(...tall(x, 1.53, 0.22, 0.26, x > 0.7 && d % 2 === 0, "iron5"));
  if (!arch) for (let f = 1; f < 3; f++) out.push(...tall(0, G + f * F + 0.13, 0.25, 0.55, f === 2));
  return [...out, ...balcony5(-1.1, 1.1, G + F + 0.06, -H, 0.18)];
}
const gateRoof = (part: string, top: number): Primitive[] => { const [, e, , w] = JOINS[part]; return [...mansard(part, top + 0.06, "mans5", 0.5, 0.26).slice(0, -6), ...barrel(w ? -M : -H - 0.03, e ? M : H + 0.03, top + 0.42, 0.6, [!w, !e]), ...stack5(-0.4, 0.92, top + 0.6, 0.3), ...stack5(0.4, -0.92, top + 0.6, 0.3)]; };
function passage5(): Primitive[] {
  const top = G + 3 * F, out: Primitive[] = [box("pav5", 2 * H, 1.04, 0.02, 0, 0, 0), ...Array.from({ length: 40 }, (_, i) => box(["pav5B", "pav5C", "pav5D"][i % 3], 0.17, 0.13, 0.012, -1.1 + ((i * 0.618) % 1) * 2.2, -0.42 + ((i * 0.381) % 1) * 0.84, 0.016))];
  for (const s of [-1, 1]) out.push(box("pale5", 2 * H - 0.2, M - 0.55, 1.46, 0, s * mid(0.55, M), 0));
  out.push(box("pale5", 2 * H, 2 * M, G + F - 1.42, 0, 0, 1.42), box("bri5", 2 * H, 2 * M, top - G - F, 0, 0, G + F), box("trim5B", 2 * H - 0.24, 1.0, 0.03, 0, 0, 1.4));
  for (const d of [1, 3]) out.push(...turned([...throughWall(-M, M, -H, 1.46, 1.0, 1.4, "pale5", "iron5"), ...gateFront(-M, M, true, d),
    rod([0, -H - 0.02, 1.43], [0, -H - 0.22, 1.43], 0.012, 0.012, "iron5", 4), rod([0, -H - 0.22, 1.34], [0, -H - 0.22, 1.43], 0.007, 0.007, "iron5", 4), box("lit5", 0.1, 0.1, 0.13, 0, -H - 0.22, 1.2), box("iron5", 0.14, 0.14, 0.025, 0, -H - 0.22, 1.33)], d * Q));
  return [...out, ...party("Line", 3), ...gateRoof("Line", top)];
}
const gateHouse = joined5((part) => {
  const top = G + 3 * F, out: Primitive[] = [...walls(part, "pale5", G + F), ...runsOf(part).map(({ box: [x0, x1, y0, y1] }) => box("bri5", x1 - x0, y1 - y0, top - G - F, mid(x0, x1), mid(y0, y1), G + F)), ...party(part, 3), ...gateRoof(part, top)];
  for (const { d, x0, x1, door } of sidesOf(part)) out.push(...turned([...gateFront(x0, x1, door, d), ...(door ? [...archN(0, -H - 0.02, 1.0, 0, 1.4, "iron5", "wood5D", false, 0.04), box("iron5", 0.03, 0.04, 1.36, 0, -H - 0.07, 0), ...[-0.2, 0.2].map((x) => box("lit5", 0.2, 0.03, 0.3, x, -H - 0.06, 0.6)), box("gran5B", 1.1, 0.22, 0.04, 0, -H - 0.11, 0)] : [])], d * Q));
  return out;
});
const gate: Model = { ...gateHouse, parts: { ...gateHouse.parts, Line: passage5 } };

// ---------- the winter garden: a low pale wall, cast iron, curved glass in strips over palms and orange trees ----------
const palm = (x: number, y: number, h: number): Primitive[] => [
  cyl("trim5B", 0.16, 0.18, x, y, 0, 8, 0.19), rod([x, y, 0.15], [x + 0.04, y, h], 0.05, 0.03, "bark", 6),
  ...Array.from({ length: 7 }, (_, i) => { const a = (i * Math.PI * 2) / 7 + x * 3, c = Math.cos(a), s = Math.sin(a), tip: Vec3 = [x + c * 0.46, y + s * 0.46, h - 0.06]; return [sheet(i % 2 ? "leaf" : "leafC", [[x + 0.04, y, h], [x + c * 0.27 - s * 0.11, y + s * 0.27 + c * 0.11, h + 0.13], tip, [x + c * 0.27 + s * 0.11, y + s * 0.27 - c * 0.11, h + 0.13]], 0.02), beam("hedge", [x + 0.04, y, h + 0.01], tip, 0.012)]; }).flat().filter((p): p is Primitive => !!p),
];
const orange = (x: number, y: number, rng: Rng): Primitive[] => [box("wood5", 0.26, 0.26, 0.22, x, y, 0), box("trim5", 0.29, 0.29, 0.03, x, y, 0.21), rod([x, y, 0.2], [x, y, 0.55], 0.028, 0.025, "bark", 5), rock("leaf", x, y, 0.72, 0.24, 0.24, 0.23, rng, 0.1, 1), ...[[-0.2, -0.1, 0.74], [-0.08, -0.22, 0.66], [0.1, -0.2, 0.82], [-0.22, 0.06, 0.66], [-0.08, -0.08, 0.93]].map(([dx, dy, z]) => rock("yel5", x + dx, y + dy, z, 0.045, 0.045, 0.045, rng, 0, 0))];
/** The curved glass over a run along y from y0 to y1: strips between iron ribs, open slots, a lantern on top. */
function vault(y0: number, y1: number, n: boolean, s: boolean): Primitive[] {
  const prof: [number, number][] = [[H, 1.38], [1.1, 1.66], [0.88, 1.86], [0.58, 1.99], [0.34, 2.03]], out: (Primitive | null)[] = [], len = y1 - y0, k = Math.round(len / 0.34), step = len / k;
  for (const side of [-1, 1]) {
    for (let j = 0; j <= k; j++) { const y = Math.min(y1 - 0.02, Math.max(y0 + 0.02, y0 + j * step)); for (let i = 0; i < prof.length - 1; i++) out.push(rod([side * prof[i][0], y, prof[i][1]], [side * prof[i + 1][0], y, prof[i + 1][1]], 0.022, 0.022, "iron5", 4)); }
    for (let j = 0; j < k; j++) for (let i = 0; i < prof.length - 1; i++) {
      const [a, za] = prof[i], [b, zb] = prof[i + 1], u = y0 + j * step, v = u + step * (i > 1 ? 0.55 : 0.4);
      out.push(sheet(i % 2 ? "sky5" : "sky5B", [[side * a, u, za], [side * a, v, za], [side * b, v, zb], [side * b, u, zb]], 0.012));
    }
    for (const [a, z] of [prof[0], prof[2], prof[4]]) out.push(rod([side * a, y0, z], [side * a, y1, z], 0.022, 0.022, "iron5", 4));
  }
  // the lantern along the ridge
  const l0 = n ? y0 + 0.3 : y0, l1 = s ? y1 - 0.3 : y1, m = mid(l0, l1), l = l1 - l0;
  out.push(...[-1, 1].map((x) => box("pane5", 0.03, l, 0.16, x * 0.3, m, 2.03)), ...roofY({ half: 0.3, z: 2.19, rise: 0.17, eave: 0.06, tiles: ["sky5", "sky5B"], line: "iron5", ridge: "brass5", board: "iron5", courses: 2, thick: 0.035 }, l0, l1, n, s));
  for (const y of [l0, l1]) out.push(box("iron5", 0.66, 0.035, 0.17, 0, y, 2.02));
  for (let y = l0 + 0.25; y < l1; y += 0.34) out.push(rod([0, y, 2.36], [0, y, 2.47], 0.012, 0.004, "iron5", 4));
  return out.filter((p): p is Primitive => !!p);
}
const winter = joined5((part) => {
  const rng = (() => { let i = 0; return () => (i++ * 0.618) % 1; })() as Rng, open = JOINS[part], [n, e, s, w] = open, out: Primitive[] = [];
  for (const { box: [x0, x1, y0, y1] } of runsOf(part)) out.push(box("pav5C", x1 - x0, y1 - y0, 0.04, mid(x0, x1), mid(y0, y1), 0));
  for (let i = 0; i < 36; i++) out.push(box(i % 2 ? "pav5" : "trim5B", 0.26, 0.26, 0.008, -0.94 + (i % 6) * 0.376, -0.94 + Math.floor(i / 6) * 0.376, 0.038));
  for (const { d, x0, x1, door } of sidesOf(part)) {
    const front: Primitive[] = [], runs: [number, number][] = door ? [[x0, -0.34], [0.34, x1]] : [[x0, x1]], posts = [-H + 0.04, -0.77, -0.36, 0.36, 0.77, H - 0.04];
    for (const [a, b] of runs) front.push(box("pale5", b - a, 0.14, 0.32, mid(a, b), -H + 0.06, 0), box("trim5", b - a + 0.02, 0.18, 0.04, mid(a, b), -H + 0.06, 0.32));
    for (const x of posts) front.push(box("iron5", 0.055, 0.07, 1.36, x, -H + 0.04, 0), box("brass5", 0.08, 0.09, 0.04, x, -H + 0.04, 1.08));
    front.push(box("iron5", x1 - x0, 0.08, 0.05, mid(x0, x1), -H + 0.04, 1.08), box("trim5", x1 - x0 + 0.06, 0.15, 0.09, mid(x0, x1), -H + 0.03, 1.34), box("iron5", x1 - x0 + 0.08, 0.17, 0.03, mid(x0, x1), -H + 0.03, 1.43));
    for (let x = x0 + 0.1; x < x1; x += 0.2) front.push(box("pane5", 0.11, 0.03, 0.2, x, -H + 0.05, 1.13));
    // the little arches of cast iron between the posts
    for (let i = 0; i < 5; i++) { const a = posts[i], b = posts[i + 1], r = (b - a) / 2; for (let j = 0; j < 6; j++) { const t = (j * Math.PI) / 6, u = ((j + 1) * Math.PI) / 6; front.push(rod([a + r - r * Math.cos(t), -H + 0.04, 0.86 + 0.2 * Math.sin(t)], [a + r - r * Math.cos(u), -H + 0.04, 0.86 + 0.2 * Math.sin(u)], 0.016, 0.016, "iron5", 4)); } if (!door || i !== 2) front.push(box("iron5", 0.022, 0.03, 0.72, a + r, -H + 0.05, 0.34)); }
    if (door) front.push(box("green5", 0.05, 0.05, 0.86, -0.33, -H + 0.02, 0.02), box("green5", 0.05, 0.05, 0.86, 0.33, -H + 0.02, 0.02), box("green5B", 0.04, 0.3, 0.8, -0.34, -H - 0.1, 0.03), box("gran5B", 0.7, 0.24, 0.04, 0, -H - 0.12, 0), ...[-0.42, 0.42].map((x) => rock("lit5", x, -H - 0.04, 0.8, 0.045, 0.045, 0.065, () => 0.5, 0, 1)));
    out.push(...turned(front, d * Q));
  }
  // the vaults; an end that is closed shows its half moon of iron
  const along = (y0: number, y1: number, cn: boolean, cs: boolean) => vault(y0, y1, cn, cs);
  const gables = [0, 1, 2, 3].map((k) => !open[k] && (open[(k + 2) % 4] || (part === "Lone" && k % 2 === 0)));
  if (n || s || part === "Lone") out.push(...along(n ? -M : -H, s ? M : H, !n, !s));
  if (e || w) out.push(...turned(along(e ? -M : gables[1] ? -H : 0, w ? M : gables[3] ? H : 0, gables[1], gables[3]), Q));
  for (let k = 0; k < 4; k++) if (gables[k]) out.push(...turned([[-0.6, 1.99], [0, 2.03], [0.6, 1.99]].flatMap(([x, z]) => [rod([x * 0.45, -H + 0.03, 1.45], [x, -H + 0.03, z], 0.016, 0.016, "iron5", 4)]), k * Q));
  return [...out, ...palm(-0.2, 0.15, 1.45), ...palm(0.66, -0.5, 1.15), ...palm(0.5, 0.72, 1.3), ...orange(-0.72, -0.7, rng), ...orange(-0.75, 0.05, rng), ...orange(-0.05, -0.74, rng), ...orange(-0.62, 0.75, rng), ...orange(0.75, 0.15, rng), box("wood5D", 0.5, 0.18, 0.04, 0.1, -0.3, 0.22), ...[-0.08, 0.28].map((x) => box("iron5", 0.04, 0.16, 0.2, x, -0.3, 0.02))];
});

// ---------- the lift tower: a pavilion of cream stone with its terrace, a cage of iron and glass, its cabin and wheel, footbridges to the house behind ----------
/** The foot of the lift: walls a by b half wide around py, the arched door under its awning, windows all round, the terrace. */
function liftFoot(py: number): Primitive[] {
  const a = 0.87, b = 0.75, top = 1.24, z = top + 0.26, bulb = () => 0.5;
  const out: Primitive[] = [box("gran5", 2 * a + 0.1, 2 * b + 0.1, 0.14, 0, 0, 0), box("pale5", 2 * a, 2 * b, top, 0, 0, 0), box("trim5B", 2 * a + 0.08, 2 * b + 0.08, 0.05, 0, 0, top - 0.07), box("trim5", 2 * a + 0.16, 2 * b + 0.16, 0.09, 0, 0, top - 0.02), leaning("lagoon5", [-a - 0.05, a + 0.05, -b - 0.05, b + 0.05], [true, true, true, true], top + 0.07, z - 0.05, 0.3), box("trim5", 2 * a, 2 * b, 0.06, 0, 0, z - 0.06), box("flat5", 2 * a - 0.04, 2 * b - 0.04, 0.02, 0, 0, z - 0.01)];
  for (let d = 0; d < 4; d++) {
    const w = d % 2 ? b : a, y = -(d % 2 ? a : b), f: Primitive[] = [box("pale5D", 2 * w, 0.012, 0.012, 0, y, 0.42), box("pale5D", 2 * w, 0.012, 0.012, 0, y, 0.7), box("pale5D", 2 * w, 0.012, 0.012, 0, y, 0.98)];
    for (const x of [-w + 0.07, w - 0.07]) f.push(box("trim5", 0.15, 0.05, top - 0.16, x, y, 0.14));
    if (d === 0) {
      f.push(...archN(0, y - 0.02, 0.42, 0.04, 0.86, "trim5", "wood5"), box("lit5", 0.3, 0.03, 0.14, 0, y - 0.05, 0.64), box("wood5D", 0.022, 0.03, 0.62, 0, y - 0.05, 0.02), rock("brass5", 0.07, y - 0.07, 0.36, 0.022, 0.022, 0.022, bulb, 0, 0), box("gran5B", 0.66, 0.24, 0.05, 0, y - 0.11, 0), ...awning(0, y - 0.03, 1.17, 0.66, ["red5", "trim5"], 0.26));
      for (const x of [-0.56, 0.56]) f.push(...tall(x, 0.34, 0.26, 0.54, true, "trim5", y), ...awning(x, y - 0.03, 1.12, 0.42, ["red5", "trim5"], 0.16), rock("lit5", x * 0.56, y - 0.06, 0.66, 0.035, 0.035, 0.055, bulb, 0, 1));
    } else for (const x of d === 2 ? [-0.52, 0, 0.52] : [-0.36, 0.36]) f.push(...archN(x, y - 0.01, 0.25, 0.32, 0.66, "trim5", (x > 0) === (d === 1) ? "lit5" : "pane5"), box("wood5", 0.025, 0.05, 0.56, x, y - 0.035, 0.34), box("trim5", 0.38, 0.11, 0.045, x, y - 0.03, 0.28));
    for (let x = -w + 0.2; x < w - 0.1; x += 0.3) f.push(beam("lagoon5D", [x, y - 0.052, top + 0.075], [x, y + 0.001, z - 0.055], 0.022));
    // the balustrade of the terrace
    const r = y + 0.02, n = Math.round((2 * w) / 0.14);
    f.push(box("trim5", 2 * w, 0.07, 0.04, 0, r, z + 0.17), ...Array.from({ length: n - 1 }, (_, i) => box("trim5B", 0.04, 0.04, 0.18, -w + ((i + 1) * 2 * w) / n, r, z - 0.01)));
    out.push(...turned(f, d * Q));
  }
  for (const x of [-a + 0.05, a - 0.05]) for (const y of [-b + 0.05, b - 0.05]) out.push(box("trim5", 0.13, 0.13, 0.24, x, y, z - 0.01), cyl("pot5", 0.06, 0.12, x, y, z + 0.23, 8, 0.09), rock("leaf", x, y, z + 0.42, 0.11, 0.11, 0.1, bulb, 0, 1), ...[[-0.06, -0.05, "red5"], [0.07, -0.02, "yel5"], [0, 0.07, "red5"]].map(([dx, dy, c]) => rock(c as string, x + (dx as number), y + (dy as number), z + 0.49, 0.035, 0.035, 0.035, bulb, 0, 0)));
  // flower boxes along the terrace
  for (const [x, y, w, d] of [[-0.45, -b + 0.16, 0.44, 0.13], [0.45, -b + 0.16, 0.44, 0.13], [-a + 0.16, 0, 0.13, 0.62], [a - 0.16, -0.14, 0.13, 0.5]]) out.push(box("wood5D", w, d, 0.1, x, y, z), ...[-1, 0, 1].flatMap((i) => [rock(i ? "leaf" : "leafC", x + (w > d ? i * w * 0.33 : 0), y + (w > d ? 0 : i * d * 0.33), z + 0.14, 0.085, 0.085, 0.08, bulb, 0, 1), rock(i ? "yel5" : "red5", x + (w > d ? i * w * 0.33 : 0.03), y + (w > d ? -0.04 : i * d * 0.33), z + 0.21, 0.035, 0.035, 0.035, bulb, 0, 0)]));
  return moved(out, 0, py);
}
/** A footbridge of iron from the cage (y0) to the house behind (y1), its deck at z, a door in the cage. */
function liftBridge(y0: number, y1: number, z: number): Primitive[] {
  const l = y1 - y0, m = mid(y0, y1);
  return [box("iron5", 0.56, l, 0.07, 0, m, z - 0.07), box("wood5", 0.46, l, 0.025, 0, m, z), box("trim5", 0.62, 0.08, 0.1, 0, y1, z - 0.09),
    ...[-1, 1].flatMap((s) => [box("iron5", 0.04, l, 0.04, s * 0.27, m, z + 0.29), box("brass5", 0.02, l, 0.02, s * 0.27, m, z + 0.16), ...Array.from({ length: 6 }, (_, i) => box("iron5", 0.022, 0.022, 0.3, s * 0.27, y0 + 0.03 + (i * (l - 0.06)) / 5, z)), beam("iron5", [s * 0.24, y0, z - 0.42], [s * 0.24, y1 - 0.12, z - 0.05], 0.045), beam("iron5", [s * 0.24, y0, z - 0.2], [s * 0.24, mid(y0, m), z - 0.2], 0.025)]),
    box("trim5", 0.36, 0.05, 0.6, 0, y0 + 0.02, z), box("wood5", 0.28, 0.05, 0.54, 0, y0 + 0.035, z), box("lit5", 0.2, 0.05, 0.2, 0, y0 + 0.045, z + 0.28)];
}
/** A winding stair of iron round its post at x, y: from z0 up to z1, where it lands toward the west. */
function liftStair(x: number, y: number, z0: number, z1: number): Primitive[] {
  const n = 12, r = 0.25, at = (i: number, d: number, up: number): Vec3 => { const t = Math.PI + ((i - n) * Math.PI * 2.3) / n; return [x + Math.cos(t) * d, y + Math.sin(t) * d, z0 + (i * (z1 - z0)) / n + up]; };
  const out: Primitive[] = [cyl("iron5", 0.035, z1 - z0 + 0.34, x, y, z0, 7), rock("brass5", x, y, z1 + 0.37, 0.045, 0.045, 0.045, () => 0.5, 0, 1)];
  for (let i = 1; i <= n; i++) out.push(beam("trim5", at(i, 0.02, -0.02), at(i, r, -0.02), 0.11), rod(at(i, r, 0), at(i, r, 0.28), 0.012, 0.012, "iron5", 4), rod(at(i - 1, r, 0.28), at(i, r, 0.28), 0.022, 0.022, "iron5", 5));
  return out;
}
function lift(): Primitive[] {
  const cy = 0.12, r = 0.46, z0 = 1.56, z1 = 4.34, h = (z1 - z0 - 0.08) / 4, out: Primitive[] = [...liftFoot(0.12)];
  for (const x of [-r, r]) for (const y of [cy - r, cy + r]) out.push(box("iron5", 0.085, 0.085, z1 - z0, x, y, z0 - 0.02));
  out.push(box("trim5B", 2 * r + 0.18, 2 * r + 0.18, 0.12, 0, cy, z0 - 0.04));
  // glass in the back and the east side, bay by bay behind the lattice; the two other sides stay open on the cabin
  for (let k = 0; k < 4; k++) {
    const z = z0 + 0.02 + k * h;
    out.push(box(k % 2 ? "sky5B" : "sky5", 2 * r - 0.1, 0.02, h - 0.07, 0, cy + r - 0.03, z + 0.06), box(k % 2 ? "sky5" : "sky5B", 0.02, 2 * r - 0.1, h - 0.07, r - 0.03, cy, z + 0.06));
    for (const s of [-1, 1]) {
      const u = z + (s < 0 ? 0 : h), v = z + (s < 0 ? h : 0);
      out.push(beam("iron5B", [-r, cy - r - 0.01, u], [r, cy - r - 0.01, v], 0.022), beam("iron5B", [-r - 0.01, cy - r, u], [-r - 0.01, cy + r, v], 0.022), beam("iron5", [-r, cy + r, u], [r, cy + r, v], 0.022), beam("iron5", [r, cy - r, u], [r, cy + r, v], 0.022));
    }
  }
  for (let k = 0; k <= 4; k++) { const z = z0 + 0.02 + k * h; for (const s of [-1, 1]) out.push(box("iron5", 2 * r, 0.05, 0.055, 0, cy + s * r, z), box("iron5", 0.05, 2 * r, 0.055, s * r, cy, z)); }
  out.push(box("trim5", 0.5, 0.05, 0.72, 0, cy - r - 0.02, z0), box("wood5", 0.4, 0.05, 0.64, 0, cy - r - 0.035, z0), ...[-0.1, 0.1].map((x) => box("lit5", 0.13, 0.05, 0.3, x, cy - r - 0.045, z0 + 0.28)), box("lagoon5D", 0.6, 0.18, 0.05, 0, cy - r - 0.07, z0 + 0.72), rock("lit5", 0, cy - r - 0.1, z0 + 0.82, 0.045, 0.045, 0.06, () => 0.5, 0, 1));
  const c = 2.45;
  out.push(box("wood5D", 0.72, 0.72, 0.07, 0, cy, c), box("lit5", 0.66, 0.66, 0.6, 0, cy, c + 0.07), box("wood5", 0.74, 0.74, 0.09, 0, cy, c + 0.67), cyl("brass5", 0.09, 0.07, 0, cy, c + 0.76, 8), ...[-0.34, 0, 0.34].flatMap((d) => [box("wood5", 0.045, 0.02, 0.6, d, cy - 0.34, c + 0.07), box("wood5", 0.02, 0.045, 0.6, -0.34, cy + d, c + 0.07)]), box("wood5", 0.68, 0.02, 0.2, 0, cy - 0.34, c + 0.07), box("wood5", 0.02, 0.68, 0.2, -0.34, cy, c + 0.07));
  for (const x of [-0.1, 0.1]) out.push(rod([x, cy, c + 0.76], [x, cy, z1 + 0.2], 0.01, 0.01, "iron5", 4));
  out.push(box("trim5", 1.1, 1.1, 0.1, 0, cy - 0.03, z1 - 0.04));
  // the wheel, its plane to the camera, between four posts under the roof
  const wz = z1 + 0.33, wy = cy - 0.06, pt = (i: number, d: number): Vec3 => [Math.cos((i * Math.PI) / 8) * d, wy - 0.34, wz + Math.sin((i * Math.PI) / 8) * d];
  for (let i = 0; i < 16; i++) out.push(rod(pt(i, 0.26), pt(i + 1, 0.26), 0.035, 0.035, "brass5", 5));
  for (let i = 0; i < 16; i += 2) out.push(rod(pt(0, 0), pt(i, 0.25), 0.014, 0.014, "iron5", 4));
  out.push(rod([0, wy - 0.39, wz], [0, wy + 0.2, wz], 0.05, 0.05, "iron5", 6), box("iron5B", 0.3, 0.26, 0.2, 0, wy + 0.12, z1 + 0.06));
  for (const x of [-r, r]) for (const y of [cy - r, cy + r]) out.push(box("iron5", 0.065, 0.065, 0.62, x, y, z1 + 0.04));
  out.push(box("trim5B", 1.08, 1.08, 0.07, 0, cy - 0.03, z1 + 0.62), ...spun([[0.82, z1 + 0.68], [0.55, z1 + 0.86], [0.04, z1 + 1.18]], 4, (i, k) => k ? "lagoon5" : (i % 2 ? "lagoon5B" : "lagoon5"), 0, cy - 0.03, Q / 2), cyl("brass5", 0.02, 0.18, 0, cy - 0.03, z1 + 1.14, 5), rock("brass5", 0, cy - 0.03, z1 + 1.34, 0.045, 0.045, 0.045, () => 0.5, 0, 1));
  return [...out, ...liftBridge(cy + r, 1.31, 2.45), ...liftBridge(cy + r, 1.31, 3.6), ...liftStair(0.55, 0.56, z0 - 0.08, 2.45)];
}

export const HOMES5: Record<string, Model> = { block5: block, corner5: corner, brick5: brick, loft5: loft, gate5: gate, winter5: winter, lift5: one5(2, 2, lift), ...HOMES5_COURT, ...HOMES5_YARD };
