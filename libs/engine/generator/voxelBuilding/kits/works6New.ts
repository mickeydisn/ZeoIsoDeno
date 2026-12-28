/**
 * Works of age 6 redrawn to say what their text says (documents/refonte-ages/kits-age6.html): the engine that runs on steam,
 * the wagon that is a big crate on four wheels, the passage under a true hall, the yard of tarred sleepers, the steam mill
 * and its oven. The mill, the cannery, the ink and the crystals are ends of wings now: their kinds change with them (kits6New.ts). Pure.
 */
import { back, floor, gateway, quay, skeleton, track, wheel } from "./crafts6RailHeads.ts";
import { bigCan, CRAFTS6_APART, tin } from "./crafts6Apart.ts";
import { sheds } from "./crafts6Halls.ts";
import { hall6, hangar6 } from "./halls6New.ts";
import { above } from "./redraw6Tools.ts";
import { apron, archway, beam, box, cable, coil, crate, cyl, disc, drawn, drum, flywheel, insulator, type Model, moved, neck6, one, pipes, portal, type Primitive, Q, ribbon, rock, rod, type Rng, sheet, slab, spun, turned, type Vec3, works6 } from "./electricTools.ts";
import { hallRows, head } from "./headTools.ts";

const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, () => 0.5, 0, 1);
/** White steam rising from x, y, z, `k` big, leaning to the east. */
export const puffs = (x: number, y: number, z: number, k: number): Primitive[] => ([[0, 0, 0, 0.5], [0.35, 0.1, 0.5, 0.68], [0.1, -0.2, 0.95, 0.6], [0.75, 0.05, 1.15, 0.8], [1.3, 0.1, 1.55, 0.55]] as const)
  .map(([a, b, c, r], i) => rock(i % 2 ? "shell6C" : "ivory", x + a * k, y + b * k, z + c * k, r * k, r * k, r * k * 0.85, () => 0.5, 0, 1));

// ---------- loco6: a steam engine and its tender leave the hangar ----------
const X = -0.2;
/** Coal: a black heap in a tray. */
const coal = (x: number, y: number, z: number, a: number, b: number, rng: Rng): Primitive[] => Array.from({ length: 9 }, (_, i) => rock(i % 3 ? "soot" : "coalB", x + ((i % 3) - 1) * a * 0.55, y + (Math.floor(i / 3) - 1) * b * 0.55, z, a * 0.4, b * 0.4, 0.13, rng, 0.25, 0));
function steamEngine(rng: Rng): Primitive[] {
  const Z = 0.92, along = (role: string, y0: number, y1: number, r: number, z = Z, x = X, n = 16) => rod([x, y0, z], [x, y1, z], r, r, role, n), out: Primitive[] = [];
  // the frame, four great wheels a side with their rod, two small ones in front
  out.push(box("nav6", 0.5, 2.5, 0.1, X, -1.75, 0.42), box("red6", 0.86, 0.1, 0.17, X, -3.02, 0.36));
  for (const s of [-1, 1]) {
    for (const y of [-2.2, -1.68, -1.16]) out.push(...wheel(X + s * 0.36, y, 0.36, 0.25, "x", 0.08), rod([X + s * 0.41, y, 0.36], [X + s * 0.415, y, 0.36], 0.2, 0.2, "red6", 12), ball("chr6", X + s * 0.43, y, 0.42, 0.045));
    out.push(...wheel(X + s * 0.34, -2.68, 0.26, 0.15, "x"), beam("chr6", [X + s * 0.46, -2.2, 0.42], [X + s * 0.46, -1.16, 0.42], 0.055), beam("chr6", [X + s * 0.46, -2.62, 0.5], [X + s * 0.46, -1.68, 0.42], 0.045), rod([X + s * 0.4, -2.85, 0.52], [X + s * 0.4, -2.5, 0.52], 0.13, 0.13, "red6B", 10), rod([X + s * 0.4, -2.87, 0.52], [X + s * 0.4, -2.85, 0.52], 0.1, 0.1, "chr6", 10));
    out.push(box("nav6B", 0.2, 1.75, 0.04, X + s * 0.38, -1.75, 0.66), rod([X + s * 0.26, -3.05, 0.45], [X + s * 0.26, -3.18, 0.45], 0.07, 0.07, "chr6", 10));
  }
  // the boiler, its hoops of copper, the smoke box and its round door
  out.push(along("tea6B", -2.62, -0.95, 0.38), along("nav6", -2.98, -2.6, 0.4), along("nav6B", -3.02, -2.97, 0.34), along("cop6", -3.05, -3.02, 0.09));
  for (const y of [-2.58, -2.15, -1.7, -1.25]) out.push(along("cop6C", y - 0.03, y + 0.03, 0.4));
  // the funnel, the dome of copper, the whistle, the lamp
  out.push(cyl("nav6", 0.13, 0.42, X, -2.8, 1.24, 12), cyl("nav6", 0.14, 0.18, X, -2.8, 1.62, 12, 0.24), cyl("cop6", 0.25, 0.05, X, -2.8, 1.8, 12), ...puffs(X, -2.8, 1.98, 0.3));
  out.push(cyl("cop6C", 0.19, 0.18, X, -1.95, 1.22, 12), ball("cop6C", X, -1.95, 1.4, 0.19), cyl("cop6", 0.05, 0.24, X, -1.45, 1.26, 8), ball("cop6C", X, -1.45, 1.52, 0.06));
  out.push(rod([X, -3.0, 1.36], [X, -3.12, 1.36], 0.11, 0.11, "cop6", 12), rod([X, -3.12, 1.36], [X, -3.14, 1.36], 0.085, 0.085, "lit6", 12));
  // the cab, its window, its bowed roof, the glow of the fire
  out.push(box("tea6", 0.9, 0.62, 0.86, X, -0.66, 0.62), box("shell6C", 0.92, 0.64, 0.05, X, -0.66, 1.0), box("lit6", 0.93, 0.34, 0.26, X, -0.66, 1.12), box("lit6", 0.6, 0.64, 0.2, X, -0.66, 1.16), drawn("nav6", [[X - 0.54, 1.48], [X + 0.54, 1.48], [X + 0.3, 1.64], [X - 0.3, 1.64]], "y", -1.06, -0.26));
  // the tender: a tank of the same green, its coal
  out.push(box("nav6", 0.7, 0.86, 0.1, X, 0.1, 0.42), box("tea6", 0.88, 0.8, 0.52, X, 0.1, 0.52), box("cop6C", 0.9, 0.82, 0.05, X, 0.1, 0.9), ...coal(X, 0.1, 1.08, 0.7, 0.66, rng));
  for (const s of [-1, 1]) for (const y of [-0.15, 0.32]) out.push(...wheel(X + s * 0.36, y, 0.3, 0.18, "x", 0.08));
  return out;
}
function loco(rng: Rng): Primitive[] {
  const out: Primitive[] = [...floor(-3.46, 0.5), ...track(-3.4, 0.5, X), ...quay(), ...steamEngine(rng), ...gateway()];
  // the water crane and the coal bin on the open side
  out.push(cyl("cop6", 0.08, 1.75, -1.02, 0.12, 0.05, 10), cyl("shell6C", 0.14, 0.1, -1.02, 0.12, 0.05, 10), ball("cop6C", -1.02, 0.12, 1.86, 0.12), rod([-1.02, 0.12, 1.8], [-0.36, 0.12, 1.8], 0.055, 0.055, "cop6", 8), cyl("azu6", 0.08, 0.3, -0.36, 0.12, 1.5, 8));
  out.push(box("wood6B", 0.3, 0.5, 0.16, -1.02, -0.5, 0.05), ...coal(-1.02, -0.5, 0.22, 0.26, 0.42, rng));
  return [...out, ...hallRows(hangar6, [0, 1, 2], 0.5)];
}

// ---------- wagon6: a big crate of planks hung over its four wheels ----------
const C = -1.0;
function crateWagon(): Primitive[] {
  const L = 1.1, W = 0.5, z = 1.75, h = 0.92, out: Primitive[] = [];
  // the body: planks between posts of iron, a cross brace a side, a sliding door ajar on what it carries
  out.push(box("nav6", 2 * W + 0.02, 2 * L + 0.02, 0.1, 0, C, z), box("wood6", 2 * W, 2 * L, h, 0, C, z + 0.1));
  for (let i = 1; i < 6; i++) out.push(box("wood6B", 2 * W + 0.012, 2 * L + 0.012, 0.022, 0, C, z + 0.1 + i * 0.153));
  for (const s of [-1, 1]) {
    for (const y of [-L, -0.38, 0.38, L]) out.push(box("nav6", 0.05, 0.08, h, s * (W + 0.02), C + y * 0.98, z + 0.1));
    for (const t of [-1, 1]) out.push(beam("nav6", [s * (W + 0.025), C + t * 0.42, z + 0.14], [s * (W + 0.025), C + t * 1.03, z + h + 0.05], 0.045));
    out.push(box("red6B", 0.05, 0.5, h - 0.1, s * (W + 0.03), C + 0.1, z + 0.14), box("nav6", 0.03, 0.22, h - 0.14, s * (W + 0.01), C - 0.24, z + 0.16), box("shell6C", 0.06, 0.24, 0.05, s * (W + 0.035), C + 0.1, z + 0.55));
  }
  for (const x of [-W, -0.18, 0.18, W]) out.push(box("nav6", 0.08, 0.05, h, x * 0.96, C - L - 0.02, z + 0.1));
  out.push(beam("nav6", [-0.46, C - L - 0.025, z + 0.14], [0.46, C - L - 0.025, z + h + 0.05], 0.045), drawn("shell6B", [[-W - 0.08, z + h + 0.1], [W + 0.08, z + h + 0.1], [0.3, z + h + 0.27], [-0.3, z + h + 0.27]], "y", C - L - 0.08, C + L + 0.08));
  // the crane that holds it
  for (const y of [C - 0.62, C + 0.62]) {
    out.push(box("nav6", 0.3, 0.3, 0.14, 0, y, 4.38), rod([0, y, 4.4], [0, y, 3.5], 0.02, 0.02, "nav6", 6), box("och6B", 0.2, 0.2, 0.12, 0, y, 3.42), box("och6", 1.14, 0.1, 0.1, 0, y, 3.34));
    for (const s of [-1, 1]) out.push(rod([s * 0.53, y, 3.34], [s * 0.53, y, z + 0.05], 0.018, 0.018, "chr6B", 6), box("cop6", 0.08, 0.12, 0.08, s * 0.54, y, z));
  }
  // its four wheels wait on the track, the frame of springs over them
  out.push(box("nav6", 0.62, 1.9, 0.08, 0, C, 0.52), box("azu6", 0.5, 1.7, 0.06, 0, C, 0.6));
  for (const y of [C - 0.62, C + 0.62]) { out.push(rod([-0.36, y, 0.36], [0.36, y, 0.36], 0.04, 0.04, "chr6", 8)); for (const s of [-1, 1]) out.push(...wheel(s * 0.3, y, 0.36, 0.25, "x", 0.08), box("cop6", 0.06, 0.4, 0.06, s * 0.38, y, 0.46)); }
  return out;
}
function wagon(): Primitive[] {
  const out: Primitive[] = [...floor(-2.46, 0.5), ...track(-2.4, 0.45, 0), ...skeleton(), ...crateWagon(), ...back()];
  // planks to nail and spare wheels
  for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "wood6B" : "wood6", 0.36 - i * 0.03, 1.1, 0.06, 0.82, -1.7, 0.055 + i * 0.065));
  for (const v of [-0.55, -0.1]) out.push(rod([-0.95, v, 0.3], [-0.6, v, 0.3], 0.03, 0.03, "chr6", 8), ...wheel(-0.93, v, 0.3, 0.23, "x"), ...wheel(-0.62, v, 0.3, 0.23, "x"));
  return [...out, ...hallRows(hangar6, [0, 2], 0.5)];
}

// ---------- gate6: the hall itself goes on over the arch ----------
/** Where the second floor of the hall starts. */
const GATE = 1.6;
/** On both fronts beside the arch: a window, and the ribs of copper that come down from the floor above. */
const beside: Primitive[] = [-1, 1].flatMap((s) => [box("glass6B", 0.5, 0.04, 0.62, s * 1.03, -1.19, 0.45), ...ribbon(s * 1.03 - 0.25, s * 1.03 + 0.25, -1.21, 0.45, 0.62, 0.25, 0.6, s + 3), box("cop6", 0.08, 0.08, GATE, s * 1.4, -1.2, 0), box("azu6", 0.72, 0.07, 0.07, s * 1.05, -1.2, 1.2)]);
/** The passage: an arch of ivory and copper to walk under, and over it the very floors and roof of the hall. */
const through = (rng: Rng): Primitive[] => [...archway(GATE, "shell6", "cop6"), ...[1, 3].flatMap((d) => turned(beside, d * Q)), ...above(hall6.parts.Line(rng), GATE)];

// ---------- sleeper6: wood goes pale into the tar, and comes out black ----------
/** A stack of sleepers, laid crosswise layer on layer; `n` a layer. */
function stackOf(x: number, y: number, z: number, layers: number, roles: [string, string], len = 0.86, n = 4): Primitive[] {
  return Array.from({ length: layers }, (_, l) => Array.from({ length: n }, (_, i) => {
    const o = ((i + 0.5) / n - 0.5) * len;
    return l % 2 ? box(roles[(i + l) % 2], len / n - 0.05, len, 0.14, x + o, y, z + l * 0.15) : box(roles[(i + l) % 2], len, len / n - 0.05, 0.14, x, y + o, z + l * 0.15);
  })).flat();
}
const PALE: [string, string] = ["wood6", "wood6B"], TARRED: [string, string] = ["soot", "coalB"];
function sleepers(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.94, 1.94, -1.44, 1.44], 0.4)];
  // the works at the back, and the crane on its roof that carries a giant stack
  out.push(...works6({ x: 0.1, y: 0.9, w: 3.5, d: 1.0, floors: [1.25, 1.0], bands: ["cop6", "tea6"], docks: [[0, 0.95]], doors: [[0, -1.1]] }), box("slab6B", 3.3, 0.8, 0.04, 0.1, 0.9, 2.42));
  out.push(...stackOf(-0.75, 0.9, 2.46, 4, PALE, 0.8, 3), ...stackOf(0.45, 0.9, 2.46, 6, TARRED, 0.8, 3));
  for (const x of [-1.5, 1.7]) for (const y of [0.5, 1.3]) out.push(box("och6", 0.1, 0.1, 1.75, x, y, 2.3));
  for (const x of [-1.5, 1.7]) out.push(box("och6", 0.13, 1.0, 0.13, x, 0.9, 4.0));
  out.push(box("och6B", 3.5, 0.16, 0.18, 0.1, 0.9, 4.12), box("nav6", 0.36, 0.34, 0.2, -0.75, 0.9, 3.95), rod([-0.75, 0.9, 3.95], [-0.75, 0.9, 3.4], 0.02, 0.02, "nav6", 6), box("och6", 0.5, 0.08, 0.08, -0.75, 0.9, 3.36), ...[-0.2, 0, 0.2].map((o) => box("wood6", 0.16, 0.8, 0.14, -0.75 + o, 0.9, 3.2)));
  // the great tank of hot tar, lying on its cradles, its round door open to the west
  const Y = -0.22, Z = 0.62;
  out.push(...drum([0.85, Y, Z], 1.9, 0.48, "x", "nav6B", "cop6", "nav6", 5), ...[0.2, 1.45].map((x) => box("slab6D", 0.2, 0.8, 0.3, x, Y, 0)));
  out.push(rod([-0.16, Y, Z], [-0.1, Y, Z], 0.54, 0.54, "cop6", 18), rod([-0.18, Y, Z], [-0.15, Y, Z], 0.43, 0.43, "amb6", 18), rod([-0.2, Y, Z], [-0.17, Y, Z], 0.33, 0.33, "soil6", 14));
  // its door swung aside, its pipe and its little funnel
  out.push(rod([-0.3, Y + 0.62, Z], [-0.22, Y + 0.6, Z], 0.46, 0.46, "nav6", 18), rod([-0.34, Y + 0.62, Z], [-0.3, Y + 0.62, Z], 0.16, 0.16, "cop6", 10));
  out.push(cyl("nav6", 0.1, 0.5, 1.5, Y, 1.05, 10), cyl("cop6", 0.14, 0.06, 1.5, Y, 1.5, 10), ...pipes([[0.6, Y, 1.05], [0.6, Y, 1.35], [0.6, 0.42, 1.35]], 0.06, "cop6", "cop6B", 8));
  // a truck of pale sleepers going in on its rails
  for (const s of [-1, 1]) out.push(box("chr6B", 1.7, 0.05, 0.05, -1.0, Y + s * 0.24, 0.05));
  for (let i = 0; i < 6; i++) out.push(box("soil6", 0.12, 0.72, 0.04, -1.7 + i * 0.28, Y, 0.02));
  for (const x of [-1.4, -0.75]) for (const s of [-1, 1]) out.push(...wheel(x, Y + s * 0.24, 0.17, 0.1, "y", 0.05));
  out.push(box("nav6", 1.1, 0.6, 0.06, -1.08, Y, 0.24));
  for (let l = 0; l < 3; l++) for (let i = 0; i < 3; i++) out.push(box(PALE[(i + l) % 2], 1.0, 0.17, 0.15, -1.08, Y + (i - 1) * 0.19, 0.31 + l * 0.16));
  // in front: the pale stack, the black stack with its drips, a pot of tar and its brush
  out.push(...stackOf(-0.7, -1.05, 0.03, 3, PALE, 0.62, 3), ...stackOf(0.95, -1.05, 0.03, 5, TARRED, 0.68, 3));
  for (const [x, y] of [[0.5, -1.3], [1.4, -0.75], [1.45, -1.25]]) out.push(slab("soot", disc(0.1 + rng() * 0.05, x, y, 9), 0.02, 0.035));
  return [...out, cyl("cop6B", 0.17, 0.26, 0.1, -1.12, 0.03, 12, 0.2), cyl("nav6", 0.17, 0.02, 0.1, -1.12, 0.28, 12), rod([0.1, -1.12, 0.25], [0.28, -1.05, 0.72], 0.022, 0.022, "wood6", 6)];
}

// ---------- mill6: a boiler, a fly wheel, the grain on the roof and the oven at the street ----------
/** A round loaf, cut on top. */
const loaf = (x: number, y: number, z: number, r: number): Primitive[] => [rock("cop6C", x, y, z + r * 0.45, r, r * 0.8, r * 0.6, () => 0.5, 0, 1), ...[-0.35, 0.1, 0.5].map((t) => box("ivory", r * 0.1, r * 0.8, 0.02, x + t * r, y, z + r * (1.02 - Math.abs(t) * 0.25), 0.35))];
const ear = (x: number, y: number, z: number): Primitive[] => [rod([x, y, z], [x, y, z + 1.35], 0.035, 0.03, "och6", 6), ...[0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((s) => rock(i % 2 ? "och6" : "amb6", x + s * 0.14, y, z + 0.25 + i * 0.22, 0.16, 0.035, 0.2, () => 0.5, 0, 0))), rock("amb6", x, y, z + 1.42, 0.12, 0.035, 0.2, () => 0.5, 0, 0)];
/** The end of a wing of the halls, three wide and four long: the mill goes on from the hall, the engine and the oven at the street. */
function mill(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.46, 1.46, -1.96, 1.96], 0.3)];
  out.push(...works6({ x: 0, y: 0.7, w: 2.4, d: 2.5, floors: [1.35, 1.0, 1.0], bands: ["azu6", "och6"], doors: [[0, 0.72]], blank: [[0, -1.2, 0.1, 0, 3.3]] }));
  // the sign of the ear of wheat
  const sy = -0.55;
  out.push(box("shell6C", 1.06, 0.06, 1.7, -0.55, sy - 0.03, 1.5), box("azu6", 0.94, 0.09, 1.58, -0.55, sy - 0.04, 1.56), ...ear(-0.55, sy - 0.12, 1.66));
  // on the roof: the great funnel of grain on its legs
  const R = 3.36, fx = 0.1, fy = 0.75;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(box("cop6", 0.12, 0.12, 1.15, fx + a * 0.68, fy + b * 0.68, R));
  out.push(...spun([[0.16, R + 0.1], [0.2, R + 0.4], [0.98, R + 1.1]], 14, (i) => i % 2 ? "shell6B" : "shell6", fx, fy), ...spun([[1.0, R + 1.08], [1.0, R + 1.75]], 14, (i) => i % 2 ? "shell6" : "shell6C", fx, fy), cyl("cop6", 1.05, 0.08, fx, fy, R + 1.06, 14), cyl("azu6", 1.02, 0.16, fx, fy, R + 1.36, 14), cyl("cop6", 1.05, 0.08, fx, fy, R + 1.72, 14), cyl("och6", 0.92, 0.42, fx, fy, R + 1.78, 14, 0.1));
  // before the front: the boiler lying on its bed, its fire to the west, its tall funnel and the steam
  const B = -1.0, zb = 0.7;
  out.push(box("cor6B", 1.66, 0.8, 0.3, -0.42, B, 0), ...drum([-0.42, B, zb], 1.6, 0.42, "x", "cop6", "cop6C", "nav6", 4), rod([-1.27, B, zb], [-1.23, B, zb], 0.36, 0.36, "nav6", 16), rod([-1.3, B, zb - 0.08], [-1.27, B, zb - 0.08], 0.19, 0.19, "amb6", 12), cyl("cop6C", 0.14, 0.18, 0.02, B, 1.08, 12), ball("cop6C", 0.02, B, 1.28, 0.14));
  out.push(cyl("cor6B", 0.26, 0.4, -0.95, B, 1.0, 12, 0.22), cyl("shell6", 0.2, 3.3, -0.95, B, 1.38, 12, 0.16), ...[2.0, 2.9, 3.8].map((z) => cyl("cor6", 0.215, 0.18, -0.95, B, z, 12, 0.205)), cyl("cop6", 0.23, 0.1, -0.95, B, 4.64, 12), ...puffs(-0.95, B, 4.9, 0.45));
  // the steam turns the fly wheel, at the east end of the boiler
  out.push(...flywheel([0.78, B, 0.78], 0.6, 0.14, "x", "azu6", "shell6C", 6), rod([0.42, B, 0.78], [0.95, B, 0.78], 0.07, 0.07, "nav6", 10), box("nav6B", 0.12, 0.24, 0.72, 0.98, B, 0));
  // at the street: the oven and its mouth of fire, the loaves on their board, the sacks
  const ox = -0.95, oy = -1.62;
  out.push(cyl("cor6B", 0.36, 0.28, ox, oy + 0.06, 0.02, 14), rock("shell6", ox, oy + 0.06, 0.3, 0.36, 0.34, 0.36, () => 0.5, 0, 2), ...moved(portal(ox, oy - 0.2, 0.3, 0.28, "cor6B", "amb6"), 0, 0, 0.24));
  out.push(box("wood6B", 0.9, 0.3, 0.36, 0, -1.66, 0.02), box("wood6", 1.0, 0.4, 0.06, 0, -1.66, 0.38), ...loaf(-0.3, -1.68, 0.44, 0.16), ...loaf(0.06, -1.68, 0.44, 0.15), ...loaf(0.36, -1.64, 0.44, 0.11));
  for (const [x, y] of [[0.85, -1.7], [1.15, -1.52], [1.18, -1.8]]) out.push(cyl("ivory", 0.15, 0.3, x, y, 0.02, 10, 0.12), cyl("azu6", 0.153, 0.06, x, y, 0.12, 10, 0.145), rock("ivory", x, y, 0.35, 0.08, 0.08, 0.07, rng, 0.1, 0));
  return out;
}

// ---------- cannery6: the works go on from the hall, the giant tin stands at the street ----------
function cannery(): Primitive[] {
  const out: Primitive[] = [...apron([-1.46, 1.46, -1.96, 1.96], 0.3)], tx = -0.55, ty = -1.05;
  out.push(...works6({ x: 0, y: 0.7, w: 2.4, d: 2.5, floors: [1.3, 1.15, 1.15], bands: ["gre6", "tea6"], doors: [[0, 0.72]], blank: [[0, -1.2, 0.2, 0, 3.6]] }), ...bigCan(tx, ty, 0.05, 0.8, 4.0));
  // a belt out of the tin, tins on it, their pile at its foot
  const A: Vec3 = [0.2, -1.3, 1.1], B: Vec3 = [1.05, -1.6, 0.5], at = (t: number): Vec3 => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  out.push(box("tea6", 0.1, 0.4, 0.4, 0.24, -1.3, 1.02), box("nav6", 0.12, 0.3, 0.28, 0.25, -1.3, 1.08), beam("nav6", A, B, 0.2));
  for (const t of [0.4, 0.95]) { const [x, y, z] = at(t); out.push(rod([x, y, 0], [x, y, z], 0.03, 0.03, "chr6", 6)); }
  for (const t of [0.2, 0.5, 0.8]) { const [x, y, z] = at(t); out.push(...tin(x, y, z + 0.08, 0.1)); }
  for (const [x, z] of [[0.86, 0.03], [1.06, 0.03], [1.26, 0.03], [0.96, 0.23], [1.16, 0.23], [1.06, 0.43]]) out.push(...tin(x, -1.8, z, 0.1));
  // on the roof: sheds of glass, a short stack
  out.push(...sheds(-1.0, 0.45, 0.1, 1.7, 3.76, 3), ...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "shell6C" : "red6", 0.17, 0.22, 0.85, 1.3, 3.76 + i * 0.22, 12)), cyl("chr6", 0.18, 0.04, 0.85, 1.3, 4.64, 12));
  return [...out, ...crate(1.2, -0.95, 0.02, 0.3)];
}

// ---------- ink6, crystal6: as they are, a tube of glass takes them into the hall ----------
const { ink6, crystal6 } = CRAFTS6_APART;
const ink = (rng: Rng): Primitive[] => [...ink6.parts.Lone(rng), ...neck6(0, 0.95, 3)];
/** The current comes to the crystals: two insulators on the hall side, their cables to the ring of the dome. */
const crystals = (rng: Rng): Primitive[] => [...crystal6.parts.Lone(rng), ...neck6(0, 1.1, 3), ...[-1, 1].flatMap((s) => [box("nav6", 0.3, 0.3, 0.5, s * 1.18, 0.95, 0.02), box("amb6", 0.31, 0.31, 0.06, s * 1.18, 0.95, 0.36), ...insulator(s * 1.18, 0.95, 0.52, 1.4, "amb6"), ...cable([s * 1.18, 0.95, 1.05], [s * 0.3, 0.2, 2.72], 0.12, "cop6D", 0.028), ...coil(s * 1.2, 0.45, 0.02, 0.15, 0.5)])];

/** The redrawn works, by the names they replace. */
export const WORKS6_NEW: Record<string, Model> = { loco6: head(7, loco), wagon6: head(5, wagon), gate6: { ...hall6, parts: { ...hall6.parts, Line: through } }, sleeper6: one(4, 3, sleepers), mill6: head(4, mill), cannery6: head(4, cannery), ink6: head(3, ink), crystal6: head(3, crystals) };
