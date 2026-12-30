/** The age 1 kit's workshops and monuments: flat stone, totem, school circle, flax shed, clay pit, relay. */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { log, rock, rod } from "./camp.ts";
import { box, cyl } from "../drawing/hameauOutils.ts";
import { at, binding, type Piece, quad, skin } from "./age1.ts";
import { basket, sheaf, stake } from "./age1More.ts";

/** A slab of stone on three stone legs, the flints being worked and the hammer. 1 x 1. */
const slab: Piece = (rng) => {
  const out: Primitive[] = [];
  for (const [x, y] of [[-0.31, -0.14], [0.31, -0.14], [-0.25, 0.2], [0.25, 0.2]]) out.push(rock("stoneDark", x, y, 0.16, 0.085, 0.085, 0.19, rng, 0.14));
  out.push(box("stoneDark", 0.76, 0.38, 0.09, 0, -0.02, 0.33), rock("stoneDark", -0.29, -0.03, 0.37, 0.11, 0.2, 0.055, rng, 0.12), rock("stoneDark", 0.29, 0.01, 0.37, 0.11, 0.19, 0.055, rng, 0.12));
  out.push(rock("flint", -0.2, 0.02, 0.39, 0.1, 0.055, 0.035, rng, 0.25, 0), rock("flint", 0.02, -0.03, 0.39, 0.13, 0.07, 0.04, rng, 0.25, 0), rock("flint", 0.05, 0.13, 0.385, 0.05, 0.04, 0.025, rng, 0.3, 0));
  out.push(rod([0.14, 0.1, 0.4], [0.36, -0.07, 0.41], 0.02, 0.022, "polePale", 6), box("stoneDark", 0.13, 0.09, 0.09, 0.15, 0.09, 0.37));
  for (let i = 0; i < 9; i++) out.push(rock("flint", (rng() - 0.5) * 0.8, 0.26 + rng() * 0.16, 0.012, 0.04, 0.03, 0.02, rng, 0.3, 0));
  return out;
};

/** The clan's totem: a great carved and painted post, horns, a skull, feathers, on a ring of stones. */
const totem: Piece = (rng) => {
  const out: Primitive[] = [];
  const bands: [number, number, string][] = [[0.32, 0.25, "wood"], [0.07, 0.27, "paintCream"], [0.42, 0.25, "paintRed"], [0.07, 0.27, "paintBlack"], [0.42, 0.25, "wood"], [0.07, 0.27, "paintCream"], [0.42, 0.25, "paintRed"], [0.2, 0.23, "wood"]];
  let z = 0;
  for (const [h, r, role] of bands) out.push(cyl(role, r, h, 0, 0, z, 14, r * 0.97)), z += h;
  out.push(cyl("ring", 0.2, 0.02, 0, 0, z, 14));
  for (const face of [0.62, 1.2]) {
    for (const s of [-1, 1]) out.push(rock("paintCream", s * 0.1, 0.23, face + 0.16, 0.075, 0.04, 0.055, rng, 0.04), rock("dark", s * 0.1, 0.265, face + 0.16, 0.032, 0.02, 0.032, rng, 0.04, 0));
    out.push(box("paintBlack", 0.3, 0.06, 0.035, 0, 0.245, face + 0.23), rock("wood", 0, 0.27, face + 0.06, 0.055, 0.07, 0.09, rng, 0.05), box("paintBlack", 0.24, 0.05, 0.07, 0, 0.245, face - 0.09), ...[-0.07, 0, 0.07].map((x) => box("paintCream", 0.035, 0.03, 0.05, x, 0.27, face - 0.08)));
  }
  for (const s of [-1, 1]) {
    out.push(rod([s * 0.2, 0, 1.68], [s * 0.6, 0.02, 1.72], 0.075, 0.055, "paintRed", 8), rod([s * 0.6, 0.02, 1.72], [s * 0.76, 0.02, 1.92], 0.05, 0.012, "ivory", 7), binding([s * 0.2, 0, 1.68], [s * 0.6, 0.02, 1.72], 0.6, 0.085));
    for (let k = 0; k < 3; k++) out.push(skin(k % 2 ? "paintCream" : "flap", [s * (0.38 + k * 0.09), 0.03, 1.66], [s * (0.34 + k * 0.1), 0.06, 1.34 - k * 0.03], [s * (0.45 + k * 0.09), 0.05, 1.4], 0.015));
  }
  out.push(rock("ivory", 0, 0.24, 1.86, 0.11, 0.09, 0.12, rng, 0.1), rod([-0.08, 0.24, 1.9], [-0.27, 0.2, 2.1], 0.035, 0.008, "ivory", 6), rod([0.08, 0.24, 1.9], [0.27, 0.2, 2.1], 0.035, 0.008, "ivory", 6));
  for (let i = 0; i < 11; i++) out.push(rock(i % 2 ? "stone" : "stoneDark", at(i * 33, 0.55, 0)[0], at(i * 33, 0.55, 0)[1], 0.05, 0.13, 0.12, 0.09, rng, 0.14));
  return out;
};

/** Ama's circle: log benches round a small fire, a carved standing stone under a hide awning with four painted gourds. 3 x 3. */
const school: Piece = (rng, fill) => {
  const out: Primitive[] = [];
  for (const t of [25, 90, 155, 215, 325]) out.push(...log(at(t - 17, 0.95, 0.11), at(t + 17, 0.95, 0.11), 0.11, "bark", "cut"));
  for (let i = 0; i < 9; i++) out.push(rock("stone", at(i * 40, 0.27, 0)[0], at(i * 40, 0.27, 0)[1], 0.04, 0.075, 0.07, 0.055, rng, 0.12));
  out.push(cyl("ash", 0.22, 0.02, 0, 0, 0, 12), ...[0, 1, 2].flatMap((i) => log(at(i * 120, 0.2, 0.03), at(i * 120 + 180, 0.02, 0.2), 0.035, "pole", "charEnd")));
  out.push({ shape: "frustum", r0: 0.02, r1: 0.004, h: 0.3, sides: 6, role: "fire", pos: [0, 0, 0.03] });
  out.push(rock("stone", 0, -1.0, 0.5, 0.3, 0.14, 0.55, rng, 0.1), box("paintRed", 0.22, 0.03, 0.05, 0, -0.85, 0.72), box("paintCream", 0.05, 0.03, 0.26, 0, -0.85, 0.36), box("paintCream", 0.2, 0.03, 0.04, 0, -0.85, 0.52));
  for (const x of [-0.75, 0.75]) out.push(...stake(x, -1.3, 1.45), ...stake(x, -0.75, 1.15));
  // the awning: four hides sewn side by side, sagging
  for (let i = 0; i < 4; i++) {
    const P = (k: number, v: number): Vec3 => [-0.82 + k * 0.41, -1.34 + v * 0.56, 1.45 - v * 0.32 - (k % 4 ? 0.06 : 0)];
    out.push(...quad(["hideC", "hide", "hideB", "hide"][i], P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1)));
  }
  for (const [i, role] of ["paintRed", "paintBlue", "paintOchre", "paintGreen"].entries()) out.push(rod([-0.49 + i * 0.36, -0.75, 1.13], [-0.49 + i * 0.36, -0.7, 0.98], 0.012, 0.012, "rope", 4), cyl(role, 0.075, 0.13, -0.49 + i * 0.36, -0.7, 0.85, 8, 0.045));
  // the shelf of vials, and the crate that fills
  out.push(box("plank", 0.5, 0.2, 0.05, -1.1, -0.45, 0.42), box("pole", 0.05, 0.18, 0.42, -1.32, -0.45, 0), box("pole", 0.05, 0.18, 0.42, -0.88, -0.45, 0));
  for (const [i, role] of ["paintRed", "paintBlue", "paintOchre", "paintGreen"].entries()) out.push(cyl(role, 0.04, 0.13, -1.25 + i * 0.1, -0.45, 0.47, 8), cyl("cut", 0.022, 0.035, -1.25 + i * 0.1, -0.45, 0.6, 6));
  out.push(box("plank", 0.42, 0.32, 0.16, 1.1, -0.45, 0));
  for (let i = 0; i < Math.round(fill * 8); i++) out.push(cyl(["paintRed", "paintBlue", "paintOchre", "paintGreen"][i % 4], 0.04, 0.13, 0.97 + (i % 4) * 0.09, -0.52 + Math.floor(i / 4) * 0.13, 0.16, 8));
  return out;
};

/** The flax picker: a slatted shed where sheaves in blue flower dry, bundles tied beside (fill). */
const flax: Piece = (rng, fill) => {
  const out: Primitive[] = [];
  for (const x of [-0.72, 0.72]) out.push(...stake(x, -0.65, 1.42), ...stake(x, -0.05, 1.2), rod([x, -0.65, 1.0], [x * 0.7, -0.65, 1.36], 0.022, 0.022, "pole", 5));
  out.push(rod([-0.85, -0.05, 1.14], [0.85, -0.05, 1.14], 0.035, 0.035, "pole", 7), rod([-0.85, -0.65, 1.38], [0.85, -0.65, 1.38], 0.035, 0.035, "pole", 7));
  for (let i = 0; i < 11; i++) {
    const x = -0.82 + i * 0.163;
    out.push(rod([x, -0.82, 1.52 + rng() * 0.02], [x, -0.46 + rng() * 0.1, 1.38], 0.06, 0.06, i % 3 ? "plankB" : "pole", 4));
  }
  for (const x of [-0.48, -0.16, 0.16, 0.48]) out.push(...sheaf([x, -0.02, 1.02], [0, 0.13, -0.68], 0.15, rng, true));
  const n = Math.round(fill * 4);
  for (let i = 0; i < n; i++) out.push(...sheaf([-0.55 + (i % 2) * 0.62, 0.45 + Math.floor(i / 2) * 0.34, 0.09], [0.42, 0.06, 0], 0.11, rng, true));
  return out;
};

/** The clay pit: a high rim of red earth round a dug floor, a spade planted, cut blocks stacked (fill). 3 x 3. */
const clayPit: Piece = (rng, fill) => {
  const out: Primitive[] = [cyl("clayFloor", 0.98, 0.025, -0.12, -0.16, 0, 22), cyl("clayDeep", 0.55, 0.03, -0.3, -0.35, 0, 16)];
  for (let i = 0; i < 26; i++) {
    const t = i * (360 / 26), back = Math.sin(t * Math.PI / 180) < 0.3;
    if (t > 55 && t < 125) continue;
    const [x, y] = at(t, 0.93, 0), s = back ? 0.22 + rng() * 0.06 : 0.15 + rng() * 0.05;
    out.push(rock(i % 3 ? "clay" : "clayB", x - 0.12, y - 0.16, s * 0.72, s, s, s * (back ? 1.15 : 0.8), rng, 0.24));
  }
  out.push(rod([-0.35, -0.35, 0.3], [-0.05, -0.3, 1.25], 0.035, 0.032, "polePale", 7), rod([-0.17, -0.31, 1.26], [0.07, -0.29, 1.22], 0.028, 0.028, "polePale", 6), box("iron", 0.24, 0.07, 0.34, -0.37, -0.36, 0.02));
  const n = Math.round(fill * 9);
  for (let i = 0; i < n; i++) {
    const row = i < 5 ? 0 : i < 8 ? 1 : 2, k = i - [0, 5, 8][row];
    out.push(box(i % 2 ? "clay" : "clayB", 0.25, 0.3, 0.17, 0.0 + k * 0.28 + row * 0.14, 1.05, row * 0.175));
  }
  for (let i = 0; i < 10; i++) out.push(rock("clay", -0.9 + rng() * 0.8, 0.75 + rng() * 0.4, 0.04, 0.09, 0.08, 0.06, rng, 0.3, 0));
  return out;
};

/** The porters' relay: a loaded hand cart at the size of the one who pulls it, the goods that wait, the rack of carrying poles and baskets. */
const relay: Piece = (rng, fill) => {
  const Y = 0.2, R = 0.21, bed = 0.27;
  const out: Primitive[] = [box("plank", 0.7, 0.44, 0.045, -0.12, Y, bed)];
  for (const y of [Y - 0.22, Y + 0.22]) out.push(box("plankB", 0.72, 0.035, 0.13, -0.12, y, bed + 0.045), ...[-0.44, -0.12, 0.2].map((x) => box("pole", 0.04, 0.05, 0.2, x, y, bed)));
  out.push(box("plankB", 0.035, 0.44, 0.13, -0.46, Y, bed + 0.045));
  for (const y of [Y - 0.3, Y + 0.3]) {
    const c: Vec3 = [-0.14, y, R + 0.02];
    const rim = (i: number): Vec3 => [c[0] + Math.cos(i * Math.PI / 7) * R, y, c[2] + Math.sin(i * Math.PI / 7) * R];
    for (let i = 0; i < 14; i++) out.push(rod(rim(i), rim(i + 1), 0.026, 0.026, "pole", 6), ...(i % 2 ? [] : [rod(c, rim(i), 0.013, 0.013, "polePale", 5)]));
    out.push(rod([c[0], y - 0.035, c[2]], [c[0], y + 0.035, c[2]], 0.048, 0.048, "iron", 9));
  }
  // the shafts rest on the ground, their bar waits for the hands
  for (const y of [Y - 0.15, Y + 0.15]) out.push(rod([0.18, y, bed + 0.02], [0.74, y, 0.1], 0.024, 0.02, "polePale", 6));
  out.push(rod([0.72, Y - 0.19, 0.115], [0.72, Y + 0.19, 0.115], 0.018, 0.018, "pole", 5));
  const sack = (x: number, y: number, z: number, role: string) => {
    const dx = (rng() - 0.5) * 0.03, dy = (rng() - 0.5) * 0.03;
    out.push({ shape: "blob", detail: 1, role, pos: [x + dx, y + dy, z + 0.075], scale: [0.14, 0.1, 0.085], jitter: 0.08, seed: Math.floor(rng() * 999) }, rod([x + dx + 0.1, y + dy, z + 0.1], [x + dx + 0.17, y + dy, z + 0.14], 0.035, 0.02, role, 6), rod([x + dx + 0.1, y + dy, z + 0.1], [x + dx + 0.115, y + dy, z + 0.108], 0.038, 0.038, "rope", 6));
  };
  const loads: [number, number, number, string][] = [[-0.32, Y - 0.1, bed + 0.04, "sack"], [-0.32, Y + 0.1, bed + 0.04, "sackB"], [-0.02, Y - 0.1, bed + 0.04, "sackB"], [-0.02, Y + 0.1, bed + 0.04, "sack"], [-0.24, Y, bed + 0.17, "sack"], [0, Y, bed + 0.17, "sackB"]];
  for (const l of loads.slice(0, 2 + Math.round(fill * 4))) sack(...l);
  // the rack: two forked posts, a bar, the carrying poles leaning on it and a basket hung by its rope
  for (const x of [-0.6, 0.45]) out.push(rod([x, -0.52, 0], [x, -0.52, 0.72], 0.035, 0.028, "pole", 7), rod([x, -0.52, 0.66], [x, -0.44, 0.78], 0.02, 0.014, "pole", 5));
  out.push(rod([-0.7, -0.5, 0.7], [0.55, -0.5, 0.7], 0.024, 0.022, "polePale", 7));
  for (const [x, lean] of [[-0.42, 0.05], [-0.3, -0.03]]) out.push(rod([x, -0.3, 0], [x + lean, -0.52, 0.86], 0.017, 0.015, "polePale", 6));
  for (const s of [-1, 1]) out.push(rod([0.12 + s * 0.09, -0.5, 0.68], [0.12 + s * 0.1, -0.5, 0.44], 0.008, 0.008, "rope", 4));
  out.push(cyl("wicker", 0.1, 0.2, 0.12, -0.5, 0.26, 9, 0.125), cyl("sackB", 0.1, 0.012, 0.12, -0.5, 0.452, 9));
  // the goods that wait on the ground
  sack(-0.7, -0.12, 0, "sack");
  sack(-0.72, 0.12, 0, "sackB");
  out.push(...basket(0.42, -0.2, 0.12, 0.16, "sack"), ...basket(0.7, -0.32, 0.1, 0.13, "sackB"));
  return out;
};

export const AGE1_REST: Record<string, Piece> = { slab, totem, school, flax, clayPit, relay };
