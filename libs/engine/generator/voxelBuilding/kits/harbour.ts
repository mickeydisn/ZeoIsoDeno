/**
 * Age 5, the roads and the sea: sorting warehouse, port, caravanserai, watchtower and lighthouse (kit "ages").
 * Sailcloth, timber and cut stone.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { tileRoof } from "./bourg.ts";
import { rock, rod, rope } from "./camp.ts";
import { barrel, box, cyl, ground, ladder, post, sack } from "./hameauOutils.ts";
import { type AgePiece, awning, crate, hangingLamp, jar, stock, stoneBlock, tent, wheel } from "./ageTools.ts";

/** Sorting warehouse 4 x 4: an open hall with a sailcloth roof at the back, four bins of sorted goods in front. */
const entrepotTri: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.94, 1, 1, 701)];
  out.push(...stoneBlock(-1.85, 1.85, -1.85, -1.6, 0.8), ...awning(-1.85, 1.85, -1.65, -0.35, 0.85, 1.25, "sail", "sailStripe", 9));
  out.push(...hangingLamp(-1.8, -1.75, 0.8, 0.8), ...hangingLamp(1.55, -1.75, 0.8, 0.8, "flagOchre"));
  // the four bins, each with its own goods
  const bins = [-1.38, -0.46, 0.46, 1.38];
  bins.forEach((x, i) => {
    out.push(box("plankB", 0.82, 0.05, 0.22, x, 0.15, 0), box("plankB", 0.82, 0.05, 0.22, x, 1.3, 0), box("plank", 0.05, 1.15, 0.22, x - 0.4, 0.72, 0), box("plank", 0.05, 1.15, 0.22, x + 0.4, 0.72, 0));
    const goods = stock(fill, x - 0.2, 0.35, 2, 3, 0.4, 0.38, 2, 0.2, (gx, gy, z) => i === 0 ? crate(gx, gy, z, 0.3, rng() * 0.2)
      : i === 1 ? [sack("linen", gx, gy, z + 0.11, 0.18, rng)]
      : i === 2 ? jar(gx, gy, z, 0.13)
      : barrel(gx, gy, 0.3, 0.15));
    out.push(...goods);
  });
  // the hand cart and the big scales
  out.push(box("wood", 0.7, 0.42, 0.12, -1.1, -0.1, 0.2), ...wheel(-1.1, -0.35, 0.2, 0.19, "y"), ...wheel(-1.1, 0.14, 0.2, 0.19, "y"), ...crate(-1.1, -0.1, 0.32, 0.32));
  out.push(post(0.9, -0.1, 1.0, 0.05), rod([0.4, -0.1, 0.98], [1.4, -0.1, 0.98], 0.025, 0.025, "iron", 5), cyl("brass", 0.2, 0.04, 0.45, -0.1, 0.55, 10), cyl("brass", 0.2, 0.04, 1.35, -0.1, 0.55, 10));
  for (const x of [0.45, 1.35]) out.push(rod([x, -0.1, 0.58], [x, -0.1, 0.98], 0.01, 0.01, "rope", 4));
  out.push(...crate(-0.9, 1.7, 0, 0.3, rng() * 0.4));
  return out;
};

/** Port 4 x 4: stone quay to the north, water with a plank pier, a treadwheel crane and a boat with its sail. */
const port: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [];
  out.push(box("river", 3.96, 2.3, 0.04, 0, 0.83, 0), ...stoneBlock(-1.95, 1.95, -1.95, -0.32, 0.18));
  for (let i = 0; i < 8; i++) out.push(box("riverHi", 0.24 + rng() * 0.2, 0.035, 0.006, -1.6 + rng() * 3.2, 0.1 + rng() * 1.7, 0.04));
  // the pier
  for (let i = 0; i < 9; i++) out.push(box(i % 2 ? "plank" : "plankB", 0.95, 0.22, 0.06, -0.45, -0.22 + i * 0.245, 0.17));
  for (const y of [0.3, 1.15, 1.9]) for (const x of [-0.93, 0.03]) out.push(cyl("log", 0.07, 0.36, x, y, 0, 7));
  // the crane: mast, arm over the water, treadwheel, hanging crate
  out.push(cyl("cut", 0.4, 0.2, 1.1, -0.75, 0.18, 10), post(1.1, -0.75, 2.0, 0.1, "woodB", 8), rod([1.1, -1.25, 1.55], [1.1, 0.75, 2.05], 0.07, 0.055, "woodB", 7));
  out.push(rod([1.1, -0.75, 1.2], [1.1, -0.1, 1.83], 0.04, 0.04, "pole", 6), ...wheel(1.45, -0.75, 0.85, 0.55, "x"));
  out.push(rod([1.1, 0.7, 2.02], [1.1, 0.7, 0.85], 0.02, 0.02, "rope", 4), ...crate(1.1, 0.7, 0.45, 0.45, 0.3));
  // the boat
  const hull = (role: string, sx: number, sy: number, z: number, h: number): Primitive => ({ shape: "hull", role, pos: [-1.45, 0.85, z], planes: [[1, 0, 0, sx], [-1, 0, 0, sx], [0, 1, 0, sy], [0, -1, 0, sy], [1, 0.45, 0, sx * 1.15 + 0.12], [-1, 0.45, 0, sx * 1.15 + 0.12], [1, -0.45, 0, sx * 1.15 + 0.12], [-1, -0.45, 0, sx * 1.15 + 0.12], [0, 0, 1, h], [0, 0, -1, 0]] });
  out.push(hull("woodDark", 0.36, 0.85, 0.02, 0.2), hull("wood", 0.29, 0.75, 0.2, 0.05), box("plankPale", 0.5, 0.14, 0.04, -1.45, 0.5, 0.26));
  out.push(post(-1.45, 0.9, 1.6, 0.04, "pole"), box("sail", 0.82, 0.05, 0.8, -1.45, 0.94, 0.6), box("sailStripe", 0.83, 0.06, 0.16, -1.45, 0.94, 0.9), ...hangingLamp(-1.45, 0.9, 1.55, 0.25));
  out.push(...rope([-1.1, 0.4, 0.25], [-0.93, 0.3, 0.36], 0.08, 0.018, "rope", 3));
  // the harbour house and the goods on the quay: the output
  out.push(...stoneBlock(-1.85, -0.75, -1.85, -1.05, 0.55, 0.18), ...tileRoof(-1.3, -1.45, 0.73, 1.2, 0.92, 0.45, 4, 31));
  out.push(...stock(fill, -0.45, -1.7, 3, 3, 0.38, 0.38, 2, 0.24, (x, y, z, i) => i % 3 === 0 ? barrel(x, y, 0.3, 0.15).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + z + 0.18] as [number, number, number] })) : crate(x, y, z + 0.18, 0.31, rng() * 0.3)));
  return out;
};

/** Caravanserai 4 x 4: a walled square court with an arched gate to the south, tents, a well, camels and a cart. */
const caravanserail: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("sand", 1.94, 1, 1, 703)];
  const wall = (x0: number, x1: number, y0: number, y1: number, h: number) => out.push(...stoneBlock(x0, x1, y0, y1, h, 0, "adobe"));
  wall(-1.9, 1.9, -1.9, -1.62, 0.72);
  wall(-1.9, -1.62, -1.62, 1.9, 0.5);
  wall(1.62, 1.9, -1.62, 1.9, 0.5);
  wall(-1.62, -0.48, 1.68, 1.9, 0.36);
  wall(0.48, 1.62, 1.68, 1.9, 0.36);
  // the gate: two towers and their little domes
  for (const s of [-1, 1]) out.push(...stoneBlock(s * 0.5 - 0.18, s * 0.5 + 0.18, 1.56, 1.92, 0.9, 0, "adobe"), { shape: "lathe", sides: 10, role: "verdigris", pos: [s * 0.5, 1.74, 0.9], profile: [[0.2, 0], [0.17, 0.14], [0, 0.26]] } as Primitive);
  out.push(box("woodDark", 0.66, 0.1, 0.1, 0, 1.74, 0.68), ...hangingLamp(-1.75, -1.75, 0.72, 0.8), ...hangingLamp(1.5, -1.75, 0.72, 0.8, "flagOchre"));
  out.push(...tent(-0.95, -0.95, 0.6, 1.0), ...tent(0.4, -1.05, 0.5, 0.85, "sail", "sailBlue"), ...tent(1.15, -0.45, 0.44, 0.75, "sailOchre", "sail"));
  // the well
  out.push(cyl("stone", 0.28, 0.2, 0.1, 0.05, 0, 10), cyl("water", 0.2, 0.01, 0.1, 0.05, 0.2, 10), post(-0.18, 0.05, 0.62, 0.035), post(0.38, 0.05, 0.62, 0.035), rod([-0.2, 0.05, 0.62], [0.4, 0.05, 0.62], 0.03, 0.03, "polePale", 5));
  // two resting camels, seen from above: body, two humps, long neck, head, a pack
  const camel = (x: number, y: number, dir: number) => {
    const at = (u: number): [number, number] => [x + u * dir, y];
    out.push({ shape: "blob", role: "camel", pos: [x, y, 0.3], scale: [0.36, 0.21, 0.2], detail: 1, jitter: 0.04, seed: 4 });
    for (const u of [-0.14, 0.14]) out.push({ shape: "blob", role: "camelDark", pos: [...at(u), 0.5], scale: [0.11, 0.12, 0.11], detail: 1, jitter: 0.04, seed: 5 });
    out.push(rod([...at(0.28), 0.32], [...at(0.52), 0.7], 0.09, 0.06, "camel", 6), box("camel", 0.22, 0.13, 0.11, at(0.6)[0], y, 0.68), box("needleRed", 0.2, 0.44, 0.05, x, y, 0.47));
    for (const u of [-0.2, 0.2]) for (const v of [-0.12, 0.12]) out.push(post(x + u, y + v, 0.2, 0.035, "camelDark", 5));
  };
  camel(-0.9, 0.35, 1);
  camel(-0.75, 1.05, -1);
  out.push(box("wood", 0.8, 0.5, 0.14, 1.0, 0.55, 0.2), ...wheel(1.0, 0.26, 0.22, 0.22, "y"), ...wheel(1.0, 0.84, 0.22, 0.22, "y"), rod([0.6, 0.55, 0.25], [0.25, 0.55, 0.05], 0.03, 0.03, "pole", 5));
  out.push(...stock(fill, 0.75, 0.42, 2, 2, 0.34, 0.28, 2, 0.2, (x, y, z) => crate(x, y, z + 0.34, 0.26, rng() * 0.3)));
  out.push(...jar(1.4, 1.3, 0, 0.13), ...jar(1.15, 1.42, 0, 0.11), sack("linen", 0.85, 1.35, 0.1, 0.17, rng));
  return out;
};

/** Watchtower 2 x 2: four leaning posts, a ladder, a railed platform with a roof, a brazier and a lamp. */
const tourGuet: AgePiece = (rng) => {
  const out: Primitive[] = [...ground("earth", 0.94, 1, 1, 704)];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(rod([sx * 0.7, sy * 0.7, 0], [sx * 0.46, sy * 0.46, 1.75], 0.075, 0.06, "log", 7));
  for (const s of [-1, 1]) out.push(rod([-0.64, s * 0.64, 0.35], [0.52, s * 0.54, 1.35], 0.03, 0.03, "pole", 5), rod([s * 0.64, -0.64, 0.35], [s * 0.54, 0.52, 1.35], 0.03, 0.03, "pole", 5));
  out.push(box("plank", 1.3, 1.3, 0.08, 0, 0, 1.7));
  for (const s of [-1, 1]) out.push(box("woodDark", 1.34, 0.06, 0.06, 0, s * 0.64, 2.05), box("woodDark", 0.06, 1.34, 0.06, s * 0.64, 0, 2.05));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(post(sx * 0.62, sy * 0.62, 0.34, 0.035).valueOf() as Primitive);
  for (let i = out.length - 4; i < out.length; i++) out[i] = { ...out[i], pos: [out[i].pos![0], out[i].pos![1], 1.75] };
  // a small roof over the north half: the guard stays visible in front
  for (const x of [-0.55, 0.55]) out.push(rod([x, -0.55, 1.75], [x, -0.55, 2.5], 0.035, 0.035, "pole", 5));
  out.push(box("sailOchre", 1.35, 0.55, 0.04, 0, -0.55, 2.52, 0, -0.35), ...hangingLamp(0, -0.6, 2.55, 0.55));
  out.push(cyl("iron", 0.13, 0.14, 0.28, 0.22, 1.78, 8, 0.19), { shape: "blob", role: "flame", pos: [0.28, 0.22, 2.02], scale: [0.11, 0.11, 0.17], detail: 0, jitter: 0.3, seed: 8 });
  out.push(rod([-0.28, 0.2, 1.95], [-0.5, 0.55, 2.05], 0.05, 0.075, "brass", 8));
  out.push(...ladder([0, 0.93, 0], [0, 0.62, 1.75], 0.34, 7), rock("stone", -0.75, 0.75, 0.1, 0.18, 0.16, 0.14, rng, 0.2, 0));
  return out;
};

/** Lighthouse 3 x 3: rocks, a tapered tower with red and white bands, a gallery, a glass lantern with its lamp. */
const phare: AgePiece = (rng) => {
  const out: Primitive[] = [box("river", 2.9, 2.9, 0.03, 0, 0, 0)];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283, d = 0.95 + rng() * 0.12;
    out.push(rock(i % 3 ? "stone" : "stoneDark", Math.cos(a) * d, Math.sin(a) * d, 0.26, 0.32, 0.3, 0.22 + rng() * 0.1, rng, 0.2, 1));
  }
  out.push(cyl("cut", 1.02, 0.32, 0, 0, 0, 14, 0.96));
  const r = (z: number) => 0.68 - (z - 0.32) * 0.12;
  for (let i = 0; i < 5; i++) {
    const z0 = 0.32 + i * 0.42;
    out.push({ shape: "lathe", sides: 14, role: i % 2 ? "needleRed" : "needleWhite", pos: [0, 0, 0], profile: [[r(z0), z0], [r(z0 + 0.42), z0 + 0.42], [0, z0 + 0.42]] });
  }
  out.push(box("woodDark", 0.3, 0.08, 0.45, 0, 0.67, 0.32), cyl("woodDark", 0.62, 0.08, 0, 0, 2.42, 14));
  for (let i = 0; i < 10; i++) out.push(post(Math.cos(i * 0.628) * 0.57, Math.sin(i * 0.628) * 0.57, 0.22, 0.02, "iron", 4));
  for (let i = out.length - 10; i < out.length; i++) out[i] = { ...out[i], pos: [out[i].pos![0], out[i].pos![1], 2.5] };
  // the lantern: the flame between four thin posts, a copper cap
  out.push({ shape: "blob", role: "flame", pos: [0, 0, 2.72], scale: [0.2, 0.2, 0.24], detail: 1, jitter: 0.1, seed: 12 }, cyl("brass", 0.3, 0.08, 0, 0, 2.5, 10));
  for (const [x, y] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) out.push(rod([x, y, 2.5], [x, y, 3.0], 0.025, 0.025, "iron", 4));
  out.push({ shape: "lathe", sides: 10, role: "verdigris", pos: [0, 0, 3.0], profile: [[0.48, 0], [0.3, 0.16], [0.06, 0.3], [0, 0.32]] }, cyl("brass", 0.04, 0.18, 0, 0, 3.3, 6));
  // beams of light
  for (const s of [-1, 1]) out.push(box("lightBeam", 0.55, 0.12, 0.05, s * 0.72, 0, 2.7));
  return out;
};

export const HARBOUR: Record<string, AgePiece> = { entrepot_tri: entrepotTri, port, caravanserail, tour_guet: tourGuet, phare };
