/**
 * Works, age 5: the fine trades that stand apart, each with its own door to the street (no passage into a hall) and made
 * from its single building: the drawing office, the compass maker, the map maker, the steam sawmill, the pulley maker,
 * the crate works, the stoneware cannery. Pure.
 */
import { bay, beam, belt, board, box, cone, crate, cyl, drum, embers, flags, flywheel, gabled, gateDoor, type Model, moved, one, onSide, patch, pipes, type Primitive, rock, rod, type Rng, sheet, spun, stack, steam, turned, vent, Q } from "./crafts5Tools.ts";

const TAU = Math.PI * 2;
/** A building of the trade: walls, a foot, piers, a cornice and windows on four sides, its door on the front at x = 0. */
function house(x: number, y: number, w: number, dp: number, h: number, wall = "red5", pier = "red5B", floors = 1): Primitive[] {
  const fh = h / floors;
  const face = (l: number, door?: number): Primitive[] => {
    const n = Math.max(1, Math.round(l / 0.6)), out = [box("base5", l + 0.06, 0.09, 0.18, 0, 0, 0), box("cem", l + 0.08, 0.12, 0.08, 0, 0, h - 0.08), ...[-l / 2 + 0.06, l / 2 - 0.06].map((u) => box(pier, 0.14, 0.1, h - 0.08, u, -0.01, 0))];
    for (let f = 0; f < floors; f++) {
      if (f) out.push(box("cemB", l + 0.05, 0.08, 0.05, 0, 0, f * fh));
      for (let i = 0; i < n; i++) { const u = -l / 2 + ((i + 0.5) * l) / n; if (!f && door !== undefined && Math.abs(u - door) < 0.47) continue; out.push(...bay(u, f * fh + 0.27, Math.min(0.42, l / n - 0.2), Math.min(0.55, fh - 0.45), (i + f) % 2 ? "lit4" : "pane5")); }
    }
    return door === undefined ? out : [...out, ...gateDoor(door, 0.46, Math.min(0.8, fh - 0.2))];
  };
  return [box(wall, w, dp, h, x, y, 0), ...onSide(0, x, y - dp / 2, face(w, -x)), ...onSide(1, x + w / 2, y, face(dp)), ...onSide(2, x, y + dp / 2, face(w)), ...onSide(3, x - w / 2, y, face(dp))];
}
/** A round plate facing N: its middle, radius, thickness. */
const disc = (role: string, x: number, y: number, z: number, r: number, t = 0.05, n = 20): Primitive => rod([x, y, z], [x, y - t, z], r, r, role, n);

// ---------- the drawing office (bureau_dessin): the slate-blue roof, the blue boards, the giant brass compasses ----------
function draw(rng: Rng): Primitive[] {
  const h = 1.5, out: Primitive[] = [patch(1.38, 0.72, 0, -0.7, rng), ...flags(-1.4, 1.4, -1.45, 0.1, 6, rng)];
  out.push(...house(0.1, 0.75, 2.5, 1.24, h, "red5", "red5B", 2), ...gabled({ x: 0.1, y: 0.75, lx: 2.5, ly: 1.24, h: 0, z: h, rise: 0.78, along: "x", wall: "red5" }, "blue5"));
  for (const x of [-1.14, 1.34]) out.push({ shape: "hull", role: "red5B", planes: [[-1, 0, 0, -(x - 0.04)], [1, 0, 0, x + 0.04], [0, 0, -1, -h], [0, -0.78 / 0.62, 1, h + 0.78 - (0.78 / 0.62) * 0.75], [0, 0.78 / 0.62, 1, h + 0.78 + (0.78 / 0.62) * 0.75]] });
  // the wide studio window that breaks out of the roof
  out.push(box("red5", 1.3, 0.62, 0.66, 0.35, 0.43, h), ...onSide(0, 0.35, 0.12, [...bay(0, h + 0.13, 1.08, 0.4, "sky5")]), box("cem", 1.42, 0.72, 0.07, 0.35, 0.43, h + 0.66), box("blue5B", 1.34, 0.66, 0.07, 0.35, 0.43, h + 0.73), box("sky5B", 0.9, 0.34, 0.03, 0.35, 0.43, h + 0.8));
  out.push(...stack(-0.8, 1.05, 1.7, 1.05, 0.1), ...moved(board(0, 1.3, 0.4, 0.15, "blue5B"), -0.73, 0.13));
  // two great boards slanted to the light, their blue plans and white lines
  for (const [x, y] of [[0.98, -0.28], [1.0, -0.98]]) {
    const at = (u: number, v: number, up: number): [number, number, number] => [x + u, y + v * 0.42, 0.46 + v * 0.36 + up];
    const face = (role: string, u0: number, u1: number, v0: number, v1: number, up: number) => { const s = sheet(role, [at(u0, v0, up), at(u1, v0, up), at(u1, v1, up), at(u0, v1, up)], 0.03); if (s) out.push(s); };
    face("crate5", -0.46, 0.46, -0.56, 0.56, 0), face("azu5", -0.39, 0.39, -0.45, 0.47, 0.03);
    for (const v of [-0.22, 0.08, 0.3]) face("paper", -0.3, 0.3 - Math.abs(v) * 0.5, v, v + 0.035, 0.045);
    face("paper", -0.18, -0.155, -0.36, 0.38, 0.046), face("paper", 0.14, 0.165, -0.32, 0.2, 0.046);
    for (const u of [-0.38, 0.38]) out.push(beam("crate5D", [x + u, y - 0.17, 0], [x + u, y - 0.14, 0.36], 0.06), beam("crate5D", [x + u, y + 0.2, 0], [x + u, y + 0.14, 0.58], 0.06));
    out.push(beam("crate5D", [x - 0.46, y - 0.25, 0.27], [x + 0.46, y - 0.25, 0.27], 0.05));
  }
  // the rack of rolled plans
  for (const x of [-1.36, -0.66]) out.push(box("crate5D", 0.07, 0.3, 0.42, x, -0.08, 0));
  for (let i = 0; i < 5; i++) { const y = -0.15 + (i % 3) * 0.12 + (i > 2 ? 0.06 : 0), z = i > 2 ? 0.55 : 0.43; out.push(rod([-1.44, y, z], [-0.58, y, z], 0.07, 0.07, i % 2 ? "azu5B" : "azu5", 9), rod([-1.46, y, z], [-1.44, y, z], 0.045, 0.045, "paper", 8)); }
  // the giant pair of compasses astride its sheet
  const cx = -1.0, cy = -0.88, top: [number, number, number] = [cx, cy, 2.05];
  out.push(box("paper", 0.9, 0.8, 0.025, cx, cy, 0.01, 0.12));
  for (let i = 0; i < 18; i++) { const a = (i / 20) * TAU; out.push(box("blue5", 0.09, 0.025, 0.012, cx + Math.cos(a) * 0.34, cy + Math.sin(a) * 0.3, 0.035, a + TAU / 4)); }
  for (const s of [-1, 1]) {
    const foot: [number, number, number] = [cx + s * 0.4, cy, 0.04], mid: [number, number, number] = [cx + s * 0.11, cy, 1.45];
    out.push(rod(top, mid, 0.085, 0.08, "brass5", 8), rod(mid, [cx + s * 0.37, cy, 0.27], 0.08, 0.055, "brass5", 8), rod([cx + s * 0.37, cy, 0.27], foot, 0.05, 0.008, s < 0 ? "steel5" : "blue5", 8), disc("brass5B", mid[0], cy - 0.06, mid[2], 0.075, 0.05, 10));
  }
  out.push(beam("brass5B", [cx - 0.22, cy, 0.95], [cx + 0.22, cy, 0.95], 0.05), disc("brass5B", cx, cy + 0.08, 2.05, 0.17, 0.16, 14), disc("brass5", cx, cy - 0.08, 2.05, 0.09, 0.03, 10), rod([cx, cy, 2.18], [cx, cy, 2.45], 0.05, 0.05, "brass5", 8), rock("brass5B", cx, cy, 2.45, 0.08, 0.08, 0.06, () => 0.5, 0, 1));
  return out;
}

// ---------- the compass maker (boussolier): the great white dial on the front gable of a dark house, red lodestones ----------
function compass(rng: Rng): Primitive[] {
  const h = 1.2, y = 0.66, fy = -0.04, out: Primitive[] = [patch(1.38, 0.72, 0, -0.72, rng), ...flags(-1.4, 1.4, -1.45, 0, 6, rng)];
  out.push(...house(0, y, 2.2, 1.4, h, "tar5", "steel5"), ...gabled({ x: 0, y, lx: 2.2, ly: 1.4, h: 0, z: h, rise: 0.95, along: "y", wall: "tar5" }, "steel5"));
  // the dial: brass rings, black marks, the red needle
  const z = 1.88, r = 0.78;
  out.push(disc("brass5B", 0, fy + 0.1, z, r + 0.1, 0.16, 28), disc("brass5", 0, fy - 0.05, z, r + 0.04, 0.05, 28), disc("paper", 0, fy - 0.08, z, r - 0.06, 0.04, 28), disc("brass5", 0, fy - 0.1, z, 0.29, 0.025, 20), disc("paperB", 0, fy - 0.12, z, 0.25, 0.015, 20));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, k = i % 4 ? i % 2 ? 0.07 : 0.11 : 0.18, p = (q: number): [number, number, number] => [Math.sin(a) * q, fy - 0.14, z + Math.cos(a) * q]; out.push(beam("steel5D", p(r - 0.11 - k), p(r - 0.11), i % 4 ? 0.03 : 0.065)); }
  const tip = (role: string, a: number, l: number) => { const at = (b: number, q: number): [number, number, number] => [Math.sin(b) * q, fy - 0.16, z + Math.cos(b) * q], s = sheet(role, [at(a - TAU / 4, 0.11), at(a, l), at(a + TAU / 4, 0.11)], 0.04); if (s) out.push(s); };
  tip("sig5", 0.7, 0.66), tip("steel5", 0.7 + TAU / 2, 0.62);
  out.push(disc("brass5", 0, fy - 0.18, z, 0.1, 0.05, 14), disc("brass5B", 0, fy - 0.06, z + r + 0.17, 0.11, 0.08, 12), ...flywheel([0, fy - 0.03, z + r + 0.34], 0.14, 0.06, "y", "brass5", "brass5", 0));
  // red lodestones in their iron-bound tub, the brass cases on the bench
  out.push(box("crate5D", 0.66, 0.5, 0.2, -1.05, -0.95, 0), box("steel5D", 0.69, 0.53, 0.04, -1.05, -0.95, 0.14));
  for (const [a, b, c, k] of [[-0.18, -0.05, 0.28, 0.17], [0.12, 0.04, 0.3, 0.2], [0, -0.1, 0.45, 0.14], [-0.1, 0.1, 0.32, 0.15], [0.22, -0.12, 0.24, 0.11]]) out.push(rock(k > 0.16 ? "sig5B" : "sig5", -1.05 + a, -0.95 + b, c, k, k * 0.85, k * 0.9, rng, 0.35, 0));
  for (const [x, v, k] of [[-1.28, -0.35, 0.13], [-0.82, -0.42, 0.1]]) out.push(rock("sig5B", x, v, k * 0.7, k, k, k, rng, 0.35, 0));
  out.push(box("crate5", 0.8, 0.42, 0.07, 1.02, -0.72, 0.38), ...[0.68, 1.36].map((x) => box("crate5D", 0.07, 0.36, 0.38, x, -0.72, 0)));
  for (const x of [0.76, 1.03, 1.3]) out.push(cyl("brass5B", 0.12, 0.09, x, -0.72, 0.45, 14), cyl("brass5", 0.13, 0.025, x, -0.72, 0.54, 14), cyl("paper", 0.095, 0.015, x, -0.72, 0.56, 14), beam("sig5", [x - 0.06, -0.76, 0.583], [x + 0.06, -0.68, 0.583], 0.022));
  // the spare wheel against the wall, the spyglass
  out.push(...flywheel([1.3, -0.14, 0.36], 0.33, 0.07, "y", "crate5", "crate5B", 8), rod([0.62, -1.22, 0.12], [1.28, -1.16, 0.16], 0.075, 0.095, "brass5", 10), rod([0.56, -1.23, 0.11], [0.66, -1.215, 0.125], 0.095, 0.095, "brass5B", 10), box("crate5D", 0.12, 0.2, 0.08, 0.95, -1.19, 0));
  return [...out, ...stack(-0.82, 1.15, 1.25, 1.4, 0.1)];
}

// ---------- the map maker (cartographe): the blue globe in its brass ring on a round tower, pale stone, red tiles ----------
function map(rng: Rng): Primitive[] {
  const h = 1.15, out: Primitive[] = [patch(1.38, 0.72, 0, -0.72, rng), ...flags(-1.4, 1.4, -1.45, 0, 6, rng)];
  out.push(...house(0.3, 0.8, 2.1, 1.2, h, "cem", "cemB"), ...gabled({ x: 0.3, y: 0.8, lx: 2.1, ly: 1.2, h: 0, z: h, rise: 0.72, along: "x", wall: "cem" }, "red5"), ...stack(1.05, 1.1, 1.4, 1.1, 0.1));
  // the round tower at the corner
  const x = -0.9, y = -0.02, th = 1.5;
  out.push(cyl("base5", 0.54, 0.2, x, y, 0, 12), cyl("cem", 0.49, th, x, y, 0, 12), cyl("cemB", 0.55, 0.09, x, y, 0.8, 12), cyl("red5", 0.58, 0.1, x, y, th, 12), cyl("cem", 0.55, 0.07, x, y, th + 0.1, 12));
  for (const s of [0, 3]) out.push(...onSide(s, x + (s ? -0.48 : 0), y + (s ? 0 : -0.48), [...bay(0, 0.26, 0.24, 0.36, "lit4"), ...bay(0, 1.02, 0.24, 0.28)]));
  // the globe: seas and lands, its ring of brass and its meridian
  const z = th + 0.93, r = 0.57, n = 16, rings = 9;
  const land = new Set(["9:6", "10:6", "9:5", "10:5", "11:5", "10:4", "8:6", "10:3", "11:3", "13:4", "13:3", "14:3", "14:4", "12:7", "8:2", "9:2", "7:6", "2:5", "3:4", "1:6", "4:6", "15:2"]);
  out.push(...spun(Array.from({ length: rings + 1 }, (_, k): [number, number] => { const a = -TAU / 4 + (k / rings) * (TAU / 2); return [k === 0 || k === rings ? 0 : Math.cos(a) * r, z + Math.sin(a) * r]; }), n, (i, k) => land.has(`${i}:${k}`) ? (i + k) % 2 ? "crate5" : "crate5B" : (i + k) % 3 ? "azu5" : "azu5B", x, y));
  out.push(cyl("brass5B", 0.16, 0.16, x, y, th + 0.16, 10, 0.08), ...spun([[0.61, z - 0.07], [0.72, z - 0.07], [0.72, z + 0.02], [0.61, z + 0.02], [0.61, z - 0.07]], 20, (_i, k) => k === 2 ? "brass5" : "brass5B", x, y));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + TAU / 8, c = Math.cos(a), s = Math.sin(a); out.push(beam("brass5B", [x + c * 0.46, y + s * 0.46, th + 0.17], [x + c * 0.66, y + s * 0.66, z - 0.06], 0.055)); }
  const arc = (a: number): [number, number, number] => [x + Math.cos(a) * 0.63 * 0.707, y - Math.cos(a) * 0.63 * 0.707, z + Math.sin(a) * 0.63];
  for (let i = 0; i < 14; i++) out.push(beam("brass5", arc(-TAU / 4 + (i / 14) * (TAU / 2)), arc(-TAU / 4 + ((i + 1) / 14) * (TAU / 2)), 0.05));
  out.push(rod([x, y, z + r - 0.02], [x, y, z + r + 0.2], 0.03, 0.03, "brass5", 8), rock("brass5", x, y, z + r + 0.23, 0.07, 0.07, 0.07, () => 0.5, 0, 1));
  // crates of rolled maps, the table with a map spread under its red compasses
  const rolls = (cx: number, cy: number, a: number) => { out.push(...crate(cx, cy, 0, a, a * 0.7)); for (let i = 0; i < 4; i++) { const u = cx + (i % 2 - 0.5) * a * 0.45, v = cy + (i > 1 ? 0.5 : -0.5) * a * 0.45; out.push(rod([u, v, a * 0.6], [u + (rng() - 0.6) * 0.18, v, a * 0.7 + 0.28 + (i % 3) * 0.06], 0.05, 0.05, i % 2 ? "paper" : "paperB", 8)); } };
  rolls(-1.2, -0.98, 0.36), rolls(-0.76, -1.18, 0.32);
  out.push(box("crate5B", 0.8, 0.62, 0.06, 1.0, -0.72, 0.42), ...[[-0.33, -0.24], [0.33, -0.24], [0.33, 0.24], [-0.33, 0.24]].map(([a, b]) => box("crate5D", 0.06, 0.06, 0.42, 1.0 + a, -0.72 + b, 0)), box("paper", 0.66, 0.5, 0.015, 1.0, -0.72, 0.48));
  for (const [a, b, lx, ly] of [[-0.16, 0.08, 0.2, 0.17], [0.12, -0.08, 0.17, 0.2], [0.2, 0.13, 0.12, 0.09]]) out.push(box("och5", lx, ly, 0.012, 1.0 + a, -0.72 + b, 0.495, 0.5), box("och5B", lx * 0.6, ly * 0.6, 0.014, 1.03 + a, -0.7 + b, 0.497, 0.2));
  out.push(beam("sig5", [0.85, -0.8, 0.5], [1.0, -0.7, 0.82], 0.035), beam("sig5", [1.14, -0.82, 0.5], [1.0, -0.7, 0.82], 0.035), rod([1.22, -0.55, 0.53], [0.8, -0.5, 0.53], 0.045, 0.045, "paperB", 8));
  return out;
}

// ---------- the steam sawmill (scierie_vapeur): the toothed blade in its log, the open glazed shed, the green boiler ----------
function saw(rng: Rng): Primitive[] {
  const out: Primitive[] = [patch(1.9, 0.75, 0, -0.7, rng), ...flags(-1.9, 1.9, -1.45, 0.2, 7, rng)];
  // the shed on posts, under it the brick lodge with the door
  out.push(...house(-0.1, 1.04, 1.3, 0.66, 1.05, "red5", "red5B"));
  for (const x of [-1.86, -0.95, 0.78]) for (const y of [0.3, 1.34]) out.push(box("steel5", 0.14, 0.14, 0.08, x, y, 0), box("crate5D", 0.09, 0.09, 1.48, x, y, 0), beam("crate5D", [x, y, 1.16], [x + (x > 0 ? -0.3 : 0.3), y, 1.46], 0.05));
  for (const y of [0.3, 1.34]) out.push(box("steel5", 2.82, 0.1, 0.1, -0.54, y, 1.46));
  out.push(...gabled({ x: -0.54, y: 0.82, lx: 2.74, ly: 1.12, h: 0, z: 1.56, rise: 0.54, along: "x", open: true }, "crate5"));
  for (const x of [-1.86, 0.78]) out.push(beam("steel5", [x, 0.28, 1.56], [x, 0.82, 2.08], 0.06), beam("steel5", [x, 1.36, 1.56], [x, 0.82, 2.08], 0.06), beam("steel5", [x, 0.82, 1.54], [x, 0.82, 2.08], 0.05), beam("steel5", [x, 0.3, 1.54], [x, 1.34, 1.54], 0.07));
  // planks stacked under the shed
  for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "crate5" : "sandY", 0.74, 0.5, 0.09, -1.4, 0.82 + (i % 2) * 0.03, i * 0.11 + 0.04));
  // the great blade, its carriage and the log it cuts
  const x = -1.18, y = -0.72, z = 0.78, r = 0.68;
  out.push(box("base5", 1.56, 0.56, 0.12, x, y, 0), box("steel5", 1.5, 0.46, 0.2, x, y, 0.1), box("yel5", 1.56, 0.04, 0.07, x, y - 0.25, 0.24));
  out.push(disc("steel5C", x, y + 0.03, z, r, 0.06, 28), disc("steelL", x, y - 0.035, z, r * 0.72, 0.012, 24), disc("steel5", x, y - 0.05, z, 0.2, 0.03, 16), disc("sig5", x, y - 0.08, z, 0.13, 0.04, 12), disc("brass5", x, y - 0.12, z, 0.05, 0.03, 8));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, at = (b: number, q: number): [number, number, number] => [x + Math.cos(b) * q, y - 0.01, z + Math.sin(b) * q], s = sheet("steelL", [at(a, r - 0.02), at(a + 0.04, r + 0.15), at(a + TAU / 20, r - 0.02)], 0.045); if (s && z + Math.sin(a) * r > 0.3) out.push(s); }
  for (const [a, b] of [[-1.98, x - 0.03], [x + 0.03, -0.52]]) out.push(rod([a, y - 0.06, 0.5], [b, y - 0.06, 0.5], 0.2, 0.2, "crate5B", 10), ...[a, b].map((u, i) => rod([u, y - 0.06, 0.5], [u + (i ? 0.012 : -0.012), y - 0.06, 0.5], 0.17, 0.17, "sandY", 10)));
  for (let i = 0; i < 9; i++) out.push(rock("sandY", x + (rng() - 0.5) * 0.7, y - 0.34 - rng() * 0.12, 0.04, 0.08, 0.07, 0.05, rng, 0.3, 0));
  // the logs waiting and the planks cut, to the right
  const log = (u: number, v: number, w: number) => out.push(rod([u, v - 0.4, w], [u, v + 0.4, w], 0.15, 0.15, "crate5B", 9), rod([u, v - 0.4, w], [u, v - 0.415, w], 0.125, 0.125, "sandY", 9), rod([u, v - 0.416, w], [u, v - 0.425, w], 0.05, 0.05, "crate5", 7));
  log(0.73, -0.82, 0.15), log(1.04, -0.82, 0.15), log(1.35, -0.82, 0.15), log(0.885, -0.82, 0.42), log(1.195, -0.82, 0.42), log(1.04, -0.82, 0.69);
  for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "crate5" : "sandY", 0.34, 0.86, 0.08, 1.76, -0.84, 0.03 + i * 0.1, (i % 2) * 0.04));
  // the green boiler, its steam pipe, its drive belt and the dark chimney
  out.push(box("red5", 0.72, 0.96, 0.22, 1.42, 0.38, 0), box("cem", 0.78, 1.02, 0.05, 1.42, 0.38, 0.2), ...drum([1.42, 0.38, 0.62], 0.92, 0.38, "y", "gre5", "steel5", "gre5B", 4), cyl("brass5", 0.14, 0.2, 1.42, 0.25, 0.94, 10), rock("brass5", 1.42, 0.25, 1.16, 0.15, 0.15, 0.1, () => 0.5, 0, 1), ...onSide(0, 1.42, -0.1, embers(0.3, 0.22, rng)));
  out.push(...pipes([[1.42, 0.62, 0.95], [1.42, 0.62, 1.3], [0.92, 0.62, 1.3]], 0.065, "steel5C"), beam("tar5", [-1.18, -0.45, 0.2], [0.98, -0.05, 0.3], 0.07));
  out.push(box("base5", 0.52, 0.52, 0.4, 1.6, 1.18, 0), ...spun([[0.19, 0.4], [0.15, 2.7]], 10, (i, k) => (i + k) % 4 ? "steel5" : "steel5B", 1.6, 1.18), ...[1.1, 1.9, 2.65].flatMap((v) => spun([[0.215, v], [0.215, v + 0.09]], 10, () => "steel5C", 1.6, 1.18)), cyl("coal", 0.13, 0.02, 1.6, 1.18, 2.74, 10), ...steam(1.6, 1.18, 2.86, 0.8, rng));
  return out;
}

// ---------- the pulley maker (poulieur): the great yellow wheel in its A frames, the iron hoist and its crate ----------
function pulley(rng: Rng): Primitive[] {
  const h = 1.3, out: Primitive[] = [patch(1.38, 0.74, 0, -0.7, rng), ...flags(-1.4, 1.4, -1.45, 0, 6, rng)];
  // the timber house on its brick base, the front gable
  out.push(...house(0.4, 0.82, 1.9, 1.16, h, "crate5B", "crate5D"));
  for (const [u, v, w, d] of [[-0.45, 0.22, 0.2, 0.04], [0.89, 0.22, 0.92, 0.04], [-0.57, 0.82, 0.04, 1.2]]) out.push(box("red5", w, d, 0.26, u, v, 0));
  for (const u of [-0.4, 0.44, 0.84]) out.push(box("crate5D", 0.05, 0.04, h - 0.26, u, 0.23, 0.24));
  out.push(...gabled({ x: 0.4, y: 0.82, lx: 1.9, ly: 1.16, h: 0, z: h, rise: 0.82, along: "y", wall: "crate5B" }, "timber"));
  out.push(...onSide(0, 0.4, 0.22, [...bay(0, h + 0.14, 0.34, 0.3, "lit4")]));
  // the wheel, seen from the side, between its two A frames
  const x = -0.98, y = -0.5, z = 1.18, r = 0.8;
  out.push(...flywheel([x, y, z], r, 0.2, "x", "och5", "och5B", 8), ...flywheel([x, y, z], r * 0.55, 0.12, "x", "och5B", "och5", 0), rod([x - 0.36, y, z], [x + 0.36, y, z], 0.07, 0.07, "steel5", 8), rod([x - 0.14, y, z], [x + 0.14, y, z], 0.18, 0.18, "brass5", 12));
  for (const u of [x - 0.27, x + 0.27]) out.push(...[-1, 1].map((s) => beam("crate5B", [u, y + s * 0.78, 0.05], [u, y + s * 0.05, z + 0.1], 0.12)), box("steel5", 0.16, 0.22, 0.2, u, y, z - 0.08), beam("crate5D", [u, y - 0.46, 0.48], [u, y + 0.46, 0.48], 0.07), ...[-1, 1].map((s) => box("steel5D", 0.2, 0.22, 0.06, u, y + s * 0.78, 0)));
  // the hoist: a mast, its jib, two blocks and the crate in the air
  out.push(box("steel5", 0.28, 0.28, 0.1, 1.32, -0.18, 0), box("steel5B", 0.11, 0.11, 2.3, 1.32, -0.18, 0), beam("steel5", [1.32, -0.18, 2.3], [0.88, -1.02, 2.3], 0.11), beam("steel5B", [1.32, -0.18, 1.7], [1.03, -0.74, 2.26], 0.07));
  out.push(...flywheel([0.92, -0.95, 2.16], 0.13, 0.07, "x", "och5", "och5B", 4), rod([0.92, -0.95, 2.06], [0.92, -0.95, 1.14], 0.014, 0.014, "steel5D", 5), rock("sig5", 0.92, -0.95, 1.18, 0.07, 0.07, 0.09, () => 0.5, 0, 1));
  for (const s of [-1, 1]) for (const t of [-1, 1]) out.push(rod([0.92, -0.95, 1.14], [0.92 + s * 0.17, -0.95 + t * 0.17, 0.86], 0.011, 0.011, "steel5D", 4));
  out.push(...crate(0.92, -0.95, 0.5, 0.42, 0.36));
  // small pulleys turned and waiting, a coil of rope
  for (const [u, v, k, w] of [[0.62, -0.3, 0.19, 0], [0.64, -0.3, 0.14, 0.1], [1.25, -0.75, 0.2, 0]]) out.push(cyl("och5", k, 0.09, u, v, w, 12), cyl("och5B", k * 0.6, 0.11, u, v, w, 12), cyl("steel5", k * 0.18, 0.13, u, v, w, 8));
  out.push(...spun([[0.19, 0], [0.19, 0.14], [0.1, 0.14], [0.1, 0]], 12, (_i, k) => k === 1 ? "sandY" : "sandYB", -0.66, -1.24));
  return [...out, ...stack(1.0, 1.15, 1.45, 1.2, 0.1)];
}

// ---------- the crate works (caisserie): the open shed with the white blade and a crate being built, the crates stacked by its side ----------
function crates(rng: Rng): Primitive[] {
  const h = 1.64, cx = 0.18, out: Primitive[] = [patch(1.38, 0.74, 0, -0.7, rng), ...flags(-1.4, 1.4, -1.45, 0, 6, rng), box("cem", 1.98, 1.3, 0.05, cx, -0.2, 0)];
  // the brick back wall of the shed: a closed room, its door and windows behind, lit arched windows toward the saw
  out.push(...moved(turned(house(0, 0, 1.84, 0.88, h - 0.04), 2 * Q), cx, 0.81));
  // the brick piers with their stone caps, the beams and braces
  for (const s of [-1, 1]) {
    const x = cx + s * 0.85, y = -0.72;
    out.push(box("base5", 0.24, 0.24, 0.2, x, y, 0), box("red5B", 0.17, 0.17, h - 0.18, x, y, 0.18), box("cem", 0.25, 0.25, 0.08, x, y, h - 0.14), box("crate5D", 0.1, 1.14, 0.1, x, -0.18, h - 0.06), beam("crate5D", [x, y, h - 0.4], [x - s * 0.3, y, h - 0.02], 0.06));
  }
  out.push(box("crate5D", 1.86, 0.1, 0.11, cx, -0.72, h - 0.065));
  // the big plank roof with its glass ridge, open on its front gable
  out.push(...gabled({ x: cx, y: 0.19, lx: 1.9, ly: 2.14, h: 0, z: h, rise: 0.68, along: "y", open: true }, "crate5"));
  const gable = (y: number, role: string) => { const s = sheet(role, [[cx - 0.95, y, h], [cx + 0.95, y, h], [cx, y, h + 0.66]], 0.04); if (s) out.push(s); };
  gable(1.25, "red5");
  // the sign of the works on both gables: a crate on a cream board
  for (const [y, s] of [[-0.88, -1], [1.29, 1]]) out.push(box("steel5", 0.52, 0.05, 0.44, cx, y, h + 0.07), box("cem", 0.45, 0.05, 0.37, cx, y + s * 0.015, h + 0.105), ...crate(cx, y + s * 0.03, h + 0.16, 0.25, 0.25));
  for (const s of [-1, 1]) out.push(beam("crate5D", [cx + s * 0.86, -0.74, h - 0.02], [cx, -0.74, h + 0.59], 0.06));
  out.push(...stack(0.74, 1.02, h, 0.9, 0.14), ...vent(cx, 0.3, h + 0.7));
  // the saw table, the great white blade and its belt from the red wheel
  const sx = 0.54, sy = -0.5, z = 0.7, r = 0.46;
  for (const u of [-0.42, 0.42]) out.push(box("steel5", 0.1, 0.44, 0.4, sx + u, sy, 0));
  out.push(box("steel5C", 1.02, 0.54, 0.08, sx, sy, 0.4), box("yel5", 1.04, 0.04, 0.07, sx, sy - 0.28, 0.4));
  out.push(disc("paper", sx - 0.08, sy + 0.03, z, r, 0.06, 24), disc("steelL", sx - 0.08, sy - 0.03, z, r * 0.4, 0.012, 20), disc("sig5", sx - 0.08, sy - 0.045, z, 0.11, 0.04, 12), disc("brass5", sx - 0.08, sy - 0.085, z, 0.045, 0.03, 8));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, at = (b: number, q: number): [number, number, number] => [sx - 0.08 + Math.cos(b) * q, sy, z + Math.sin(b) * q], s = sheet("paper", [at(a, r - 0.02), at(a + 0.05, r + 0.1), at(a + TAU / 16, r - 0.02)], 0.05); if (s && z + Math.sin(a) * r > 0.46) out.push(s); }
  out.push(...flywheel([sx + 0.44, sy - 0.33, 0.27], 0.19, 0.06, "y", "sig5", "sig5B", 6), beam("tar5", [sx + 0.44, sy - 0.33, 0.46], [sx - 0.08, sy - 0.08, z + 0.1], 0.04), beam("tar5", [sx + 0.44, sy - 0.33, 0.09], [sx - 0.08, sy - 0.08, z - 0.12], 0.04));
  // the crate half built at the front: its floor and posts, two sides up, pale new planks, the others begun
  const hx = -0.08, hy = -1.04;
  out.push(box("crate5B", 0.6, 0.52, 0.07, hx, hy, 0.02), ...[-1, 1].flatMap((s) => [-1, 1].map((t) => box("crate5D", 0.065, 0.065, 0.54, hx + s * 0.28, hy + t * 0.24, 0.06))));
  for (let i = 0; i < 3; i++) out.push(box("sandY", 0.63, 0.055, 0.14, hx, hy + 0.28, 0.09 + i * 0.17), box("sandYB", 0.055, 0.51, 0.14, hx - 0.32, hy, 0.09 + i * 0.17));
  out.push(box("sandY", 0.63, 0.055, 0.14, hx, hy - 0.28, 0.09), box("sandYB", 0.055, 0.51, 0.14, hx + 0.32, hy, 0.09));
  // the finished crates in regular tiers along the left side
  [1, 2, 2, 3].forEach((n, i) => { for (let k = 0; k < n; k++) out.push(...crate(-1.17, -0.34 + i * 0.49, k * 0.37, 0.43, 0.36, 0, (i + k) % 2 ? "sandYB" : "crate5")); });
  // the great open crate at the front corner, straw in it
  const bx = -1.06, by = -1.07;
  out.push(box("crate5D", 0.66, 0.6, 0.04, bx, by, 0), ...[-1, 1].flatMap((s) => [box("crate5", 0.66, 0.06, 0.4, bx, by + s * 0.3, 0), box("crate5B", 0.06, 0.6, 0.4, bx + s * 0.33, by, 0), box("cem", 0.72, 0.075, 0.05, bx, by + s * 0.3, 0.39), box("cem", 0.075, 0.54, 0.05, bx + s * 0.33, by, 0.392)]));
  for (let i = 0; i < 9; i++) out.push(rock(i % 2 ? "sandY" : "sandYB", bx + (i % 3 - 1) * 0.18, by + (Math.floor(i / 3) - 1) * 0.14, 0.34, 0.14, 0.11, 0.1, rng, 0.3, 0));
  // planks along the right side, a few sawn ones in front
  for (let i = 0; i < 4; i++) for (const u of [1.24, 1.36]) out.push(box((i + (u > 1.3 ? 1 : 0)) % 2 ? "crate5" : "sandY", 0.11, 1.3 - i * 0.06, 0.08, u, 0.2 + i * 0.02, 0.02 + i * 0.09));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) out.push(box((i + k) % 2 ? "crate5" : "sandY", 0.76, 0.13, 0.065, 0.86 - i * 0.02, -1.3 + k * 0.15, i * 0.08));
  return out;
}

// ---------- the stoneware cannery (conserverie_gres): the round brick kiln and its chimney, the press, the jars ----------
function pot(rng: Rng): Primitive[] {
  const h = 1.15, out: Primitive[] = [patch(1.38, 0.74, 0, -0.7, rng), ...flags(-1.4, 1.4, -1.45, 0, 6, rng)];
  out.push(...house(0.45, 0.86, 1.92, 1.08, h, "red5", "red5B"), ...gabled({ x: 0.45, y: 0.86, lx: 1.92, ly: 1.08, h: 0, z: h, rise: 0.6, along: "x", wall: "red5" }, "zinc5"), ...vent(0.95, 0.86, h + 0.62));
  // the kiln: drum, hoops, dome, chimney, the glowing mouth
  const x = -0.94, y = 0.08;
  out.push(cyl("base5", 0.63, 0.1, x, y, 0, 16), ...spun([[0.56, 0.08], [0.6, 0.66], [0.62, 0.72], [0.52, 0.99], [0.36, 1.14], [0.2, 1.22]], 16, (i, k) => k > 1 ? i % 4 ? "red5B" : "red5" : (i + k) % 4 ? "red5" : "red5C", x, y));
  for (const [v, k] of [[0.2, 0.595], [0.64, 0.62], [0.95, 0.545]]) out.push(...spun([[k, v], [k, v + 0.09]], 16, () => "steel5B", x, y));
  out.push(box("base5B", 0.46, 0.46, 0.18, x, y, 1.15), ...spun([[0.19, 1.31], [0.15, 2.4]], 8, (i, k) => (i + k) % 3 ? "red5D" : "red5B", x, y), ...[1.33, 1.9, 2.36].flatMap((v) => spun([[0.21, v], [0.21, v + 0.09]], 8, () => "steel5C", x, y)), cyl("coal", 0.12, 0.02, x, y, 2.45, 8), ...steam(x, y, 2.58, 0.65, rng));
  out.push(box("red5D", 0.4, 0.1, 0.4, x, y - 0.6, 0.06), box("cem", 0.52, 0.14, 0.08, x, y - 0.6, 0.46), ...onSide(0, x, y - 0.63, embers(0.34, 0.34, rng)));
  // a stoneware jar with its cream lid
  const jar = (u: number, v: number, w: number, k = 1) => out.push(...spun([[0.09 * k, w], [0.13 * k, w + 0.09 * k], [0.12 * k, w + 0.22 * k], [0.08 * k, w + 0.27 * k]], 10, (i) => i % 4 ? "crate5" : "crate5B", u, v), cyl("paper", 0.105 * k, 0.06 * k, u, v, w + 0.26 * k, 10), cyl("crate5D", 0.132 * k, 0.03 * k, u, v, w + 0.12 * k, 10));
  // the belt of jars along the right side
  out.push(box("steel5D", 0.4, 0.05, 0.56, 1.24, 0.305, 0.18), ...belt([1.26, 0.3, 0.38], [1.26, -1.2, 0.38], 0.3));
  for (const v of [0.08, -0.28, -0.66, -1.02]) jar(1.26, v, 0.4);
  // the sealing press and its long lever
  const px = 0.72, py = -0.74;
  out.push(box("crate5", 0.52, 0.52, 0.3, px, py, 0), box("crate5D", 0.55, 0.55, 0.05, px, py, 0.26));
  jar(px, py, 0.31, 1.15);
  out.push(cyl("steel5", 0.14, 0.14, px, py, 0.69, 10), cyl("steel5C", 0.05, 0.22, px, py, 0.83, 8), box("steel5", 0.09, 0.09, 1.2, px, py + 0.34, 0), beam("yel5", [px, py + 0.34, 1.18], [px, py - 0.44, 1.02], 0.09), rock("sig5", px, py - 0.47, 1.01, 0.09, 0.09, 0.09, () => 0.5, 0, 1), box("brass5", 0.14, 0.14, 0.08, px, py + 0.34, 1.14));
  // the giant preserve jar in front of the kiln: a stoneware foot, pale glass full of fruit in 3 layers, a cream cloth lid tied with red string
  const gx = -0.3, gy = -1.02, JR = 0.38, RING = 0.31, BALL = 0.11;
  out.push(cyl("crate5", 0.34, 0.08, gx, gy, 0, 12), ...spun([[0.34, 0.08], [0.36, 0.14], [JR, 0.2], [JR, 0.96], [0.36, 1.0]], 12, () => "shell6C", gx, gy));
  // fruit balls in 3 rings of 8, red, orange and yellow in turn; each ball bulges 0.04 out of the glass
  const FRUIT3 = ["red6", "ora5", "yel5"];
  for (const z of [0.3, 0.52, 0.74]) for (let j = 0; j < 8; j++) {
    const a = (j / 8) * TAU, fx = gx + Math.cos(a) * RING, fy = gy + Math.sin(a) * RING, r = BALL;
    out.push(...spun([[0, z - r], [r * 0.85, z - r * 0.6], [r, z], [r * 0.85, z + r * 0.6], [0, z + r]], 8, () => FRUIT3[(j + Math.round(z * 10)) % 3], fx, fy));
  }
  out.push(cyl("paper", JR, 0.06, gx, gy, 1.0, 12), cyl("red6", JR + 0.005, 0.03, gx, gy, 0.97, 12), rod([gx, gy - JR - 0.005, 0.97], [gx - 0.05, gy - JR - 0.01, 0.8], 0.012, 0.01, "red6", 4));
  // a wooden tray with 6 fruit balls beside the jar
  out.push(box("wood6", 0.4, 0.36, 0.06, -1.0, -1.3, 0), box("wood6B", 0.36, 0.32, 0.02, -1.0, -1.3, 0.06));
  const TRAY = [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08], [0, -0.08], [0, 0.08]];
  TRAY.forEach(([dx, dy], i) => {
    const z = i < 4 ? 0.16 : 0.2986, r = 0.08;
    out.push(...spun([[0, z - r], [r * 0.85, z - r * 0.6], [r, z], [r * 0.85, z + r * 0.6], [0, z + r]], 8, () => (i % 2 ? "red6" : "yel5"), -1.0 + dx, -1.3 + dy));
  });
  // the salt heap and its stones, out of the way of the jar
  out.push(...cone("salt", 1.0, -1.22, 0.2, 0.25), ...[[0.42, -1.36], [0.3, -0.92]].map(([u, v]) => rock("saltB", u, v, 0.08, 0.13, 0.12, 0.1, rng, 0.3, 0)), rock("crate5B", 0.62, -1.38, 0.14, 0.14, 0.12, 0.17, rng, 0.12, 1));
  return out;
}

export const CRAFTS5_FINE: Record<string, Model> = { draw5: one(3, 3, draw), compass5: one(3, 3, compass), map5: one(3, 3, map), saw5: one(4, 3, saw), pulley5: one(3, 3, pulley), crate5: one(3, 3, crates), pot5: one(3, 3, pot) };
