/**
 * The "totem" kit: the town totem and its square (game/goals/totem.ts). `stage` is the age of the town: 1 the carved and
 * painted post on beaten earth, 2 tall carved timber under a shingled roof, a plank edge, 3 the totem on a brick and
 * stone base with copper and a bell, paved ground, 4 a stone and steel column carved with the clan's animals, on
 * steps and slabs. Every stage keeps the great horns and the white skull: it is the same totem, grander. `part` names
 * what is drawn: whole, floor, core, seat, fire, thing, banner_<colour>, sign_<colour> (the post with one pennant),
 * build1 to build3 (being built). `form`: square (5 x 5) or small (2 x 2). The front is -y, the side of the camera when not turned.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { rock, rod } from "../camp/camp.ts";
import { earthHull } from "../drawing/dessinOutils.ts";
import { box, cyl, gable, grown, turned, type Rng } from "../drawing/hameauOutils.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { AGE1_REST } from "../camp/age1Rest.ts";

/** A square block with its sides straight, or a ring of `sides`. */
const block = (role: string, w: number, h: number, z: number, x = 0, y = 0, d = w) => box(role, w, d, h, x, y, z);

/** The great horns and the white skull: the sign of the clan, at every stage. `z` the height of the horns. */
function hornsAndSkull(z: number, reach: number, front: number, rng: Rng, tip = "ivory"): Primitive[] {
  const out: Primitive[] = [];
  for (const s of [-1, 1]) {
    out.push(rod([s * 0.16, 0, z], [s * reach, 0.01, z + 0.06], 0.085, 0.06, "paintRed", 8));
    out.push(rod([s * reach, 0.01, z + 0.06], [s * (reach + 0.18), 0.01, z + 0.34], 0.06, 0.012, tip, 7));
  }
  for (const f of [front, -front]) {
    out.push(rock("ivory", 0, f, z - 0.02, 0.13, 0.1, 0.14, rng, 0.08));
    for (const s of [-1, 1]) {
      out.push(rod([s * 0.08, f, z + 0.03], [s * 0.3, f * 0.9, z + 0.24], 0.04, 0.008, "ivory", 6));
      out.push(rock("dark", s * 0.055, f + Math.sign(f) * 0.09, z, 0.03, 0.02, 0.035, rng, 0.02, 0));
    }
  }
  return out;
}

/** A carved face on the two sides of a post of half width `half`, its eyes at `z`. */
function face(z: number, half: number, rng: Rng, eye = "paintCream", brow = "paintBlack"): Primitive[] {
  const out: Primitive[] = [];
  for (const f of [1, -1]) {
    const y = f * half;
    for (const s of [-1, 1]) {
      out.push(rock(eye, s * 0.11, y, z, 0.075, 0.035, 0.06, rng, 0.03), rock("dark", s * 0.11, y + f * 0.03, z, 0.03, 0.02, 0.03, rng, 0.02, 0));
    }
    out.push(box(brow, 0.34, 0.06, 0.045, 0, y, z + 0.07), box(brow, 0.08, 0.1, 0.16, 0, y + f * 0.01, z - 0.14));
    out.push(box(brow, 0.28, 0.05, 0.085, 0, y, z - 0.27), ...[-0.08, 0, 0.08].map((x) => box(eye, 0.045, 0.03, 0.055, x, y + f * 0.02, z - 0.255)));
  }
  return out;
}

// ---------- the post, one per age ----------

function post1(rng: Rng): Primitive[] {
  // the post as it was, its face towards the camera, on a low mound held by great stones
  const out: Primitive[] = [earthHull("soil", 0.95, 0.95, 0.09, 0, 9)];
  for (let i = 0; i < 9; i++) out.push(rock(i % 2 ? "stone" : "stoneMid", Math.cos(i * Math.PI / 4.5) * 0.8, Math.sin(i * Math.PI / 4.5) * 0.8, 0.1, 0.16, 0.14, 0.15, rng, 0.18));
  return [...out, ...grown(turned(AGE1_REST.totem(rng, 100), Math.PI), 1.14)];
}

function post2(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  // a plinth of squared logs, crossed
  for (const [i, z] of [0, 0.13].entries()) {
    for (const s of [-1, 1]) out.push(i ? box("logB", 0.15, 1.1, 0.13, s * 0.42, 0, z) : box("log", 1.15, 0.15, 0.13, 0, s * 0.45, z));
  }
  out.push(block("woodDark", 0.72, 0.14, 0.14));
  const bands: [number, number, string][] = [[0.52, 0.52, "wood"], [0.08, 0.58, "paintCream"], [0.56, 0.5, "paintRed"], [0.08, 0.58, "paintBlack"], [0.52, 0.48, "paintOchre"], [0.08, 0.56, "paintCream"]];
  let z = 0.28;
  for (const [h, w, role] of bands) out.push(block(role, w, h, z)), z += h;
  out.push(...face(0.68, 0.26, rng), ...face(1.3, 0.25, rng), ...face(1.88, 0.24, rng, "paintBlack", "paintCream"));
  // wings of planks at the middle
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) out.push(box(["paintBlue", "paintOchre", "paintRed"][k], 0.16, 0.09, 0.4 - k * 0.09, s * (0.34 + k * 0.155), 0, 1.18 + k * 0.1));
  }
  // the head, and its little roof seated on it: a carved beam, four brackets, the horns under the eaves
  const top = z + 0.56;
  out.push(block("wood", 0.38, 0.56, z), ...hornsAndSkull(z + 0.12, 0.56, 0.21, rng));
  out.push(box("woodDark", 0.86, 0.16, 0.09, 0, 0, top), box("paintRed", 0.9, 0.1, 0.035, 0, 0, top + 0.028), box("woodDark", 0.16, 0.6, 0.09, 0, 0, top));
  for (const s of [-1, 1]) for (const t of [-1, 1]) out.push(rod([s * 0.18, t * 0.1, top - 0.14], [s * 0.4, t * 0.24, top + 0.07], 0.035, 0.035, "woodDark", 5));
  out.push(...gable("shingle", "shingleB", "woodDark", 0, 0, top + 0.08, 0.92, 0.66, 0.34, 4, 0.045, 0.3));
  return out;
}

function post3(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  // two courses of brick on a stone foot, capped with stone
  out.push(block("stoneDark", 1.56, 0.1, 0), block("brick", 1.34, 0.42, 0.1), ...[0.22, 0.34, 0.45].map((z) => block("brickPale", 1.355, 0.02, z)), block("stonePale", 1.46, 0.09, 0.52));
  out.push(block("stoneMid", 0.84, 0.3, 0.61), block("stonePale", 0.94, 0.07, 0.91));
  // the totem of cut stone, cased in copper plates and hoops, a plate of rivets on each block
  const bands: [number, number, string][] = [[0.4, 0.44, "copper"], [0.1, 0.54, "verdigris"], [0.42, 0.42, "stonePale"], [0.1, 0.52, "copperHi"], [0.3, 0.42, "copper"]];
  let z = 0.98;
  for (const [h, w, role] of bands) out.push(block(role, w, h, z)), z += h;
  for (const [at, half] of [[1.04, 0.22], [2.04, 0.21]]) {
    for (const f of [1, -1]) for (const x of [-0.15, 0.15]) for (const up of [0, 0.22]) out.push(rock("copperHi", x, f * (half + 0.005), at + up, 0.025, 0.015, 0.025, rng, 0.02, 0));
  }
  out.push(...face(1.27, 0.22, rng, "copperHi", "wIron"), ...face(1.8, 0.21, rng, "copper", "wIron"));
  // copper wings, green at the tips
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) out.push(box(k < 2 ? "copperHi" : "verdigris", 0.13, 0.08, 0.46 - k * 0.08, s * (0.29 + k * 0.128), 0, 1.52 + k * 0.1));
  }
  out.push(...hornsAndSkull(z + 0.1, 0.56, 0.21, rng, "copperHi"));
  // the great bell, hung in the open under a wide copper cap on two iron posts
  const b = z + 0.32;
  out.push(block("copper", 0.62, 0.06, z));
  for (const s of [-1, 1]) out.push(box("wIron", 0.06, 0.08, 0.76, s * 0.33, 0, z + 0.06));
  out.push(block("wIron", 0.72, 0.07, b + 0.43, 0, 0, 0.1), cyl("wIron", 0.025, 0.1, 0, 0, b + 0.33, 6));
  out.push(cyl("brass", 0.25, 0.07, 0, 0, b, 14, 0.2), cyl("brass", 0.2, 0.18, 0, 0, b + 0.07, 14, 0.13), cyl("brass", 0.13, 0.08, 0, 0, b + 0.25, 12, 0.05), cyl("dark", 0.06, 0.08, 0, 0, b - 0.06, 8));
  out.push(cyl("copper", 0.48, 0.06, 0, 0, b + 0.5, 8), cyl("verdigris", 0.46, 0.26, 0, 0, b + 0.56, 8, 0.04), cyl("copperHi", 0.04, 0.1, 0, 0, b + 0.82, 8, 0.01));
  // a clock face on the base, both ways
  for (const f of [1, -1]) {
    out.push(rod([0, f * 0.42, 0.77], [0, f * 0.45, 0.77], 0.13, 0.13, "copper", 14), rod([0, f * 0.45, 0.77], [0, f * 0.46, 0.77], 0.105, 0.105, "ivory", 14));
    out.push(box("dark", 0.018, 0.012, 0.085, 0, f * 0.465, 0.765), box("dark", 0.065, 0.012, 0.018, 0.025, f * 0.465, 0.76));
  }
  return out;
}

function post4(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  // three square steps
  out.push(block("stoneMid", 1.8, 0.11, 0), block("stonePale", 1.46, 0.11, 0.11), block("stoneTop", 1.12, 0.11, 0.22));
  // the column: a bear at the foot, a glass collar in steel, a great bird, a ram
  out.push(block("stonePale", 0.66, 0.62, 0.33));
  for (const f of [1, -1]) {
    // the bear: ears, muzzle, paws
    for (const s of [-1, 1]) out.push(rock("stoneDark", s * 0.21, f * 0.3, 0.87, 0.09, 0.07, 0.09, rng, 0.05), rock("dark", s * 0.11, f * 0.35, 0.72, 0.035, 0.02, 0.035, rng, 0.02, 0), box("stoneDark", 0.15, 0.09, 0.2, s * 0.2, f * 0.35, 0.33));
    out.push(rock("stoneMid", 0, f * 0.36, 0.6, 0.15, 0.1, 0.11, rng, 0.04), rock("dark", 0, f * 0.45, 0.64, 0.05, 0.03, 0.04, rng, 0.02, 0));
  }
  out.push(block("steel", 0.76, 0.06, 0.95), block("glass", 0.6, 0.18, 1.01), block("steel", 0.76, 0.06, 1.19));
  for (const x of [-0.15, 0.15]) out.push(...[1, -1].map((f) => box("steelHi", 0.035, 0.03, 0.18, x, f * 0.3, 1.01)));
  out.push(block("stonePale", 0.56, 0.6, 1.25));
  for (const f of [1, -1]) {
    // the bird: eyes, a long beak of brass
    for (const s of [-1, 1]) out.push(rock("brass", s * 0.13, f * 0.28, 1.68, 0.06, 0.03, 0.06, rng, 0.02), rock("dark", s * 0.13, f * 0.31, 1.68, 0.028, 0.02, 0.028, rng, 0.02, 0));
    out.push(rod([0, f * 0.27, 1.6], [0, f * 0.5, 1.42], 0.09, 0.012, "brass", 4));
  }
  // its wings of steel and glass, wide open
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const h = 0.54 - k * 0.09;
      out.push(box(k % 2 ? "glass" : "steelHi", 0.15, 0.07, h, s * (0.36 + k * 0.148), 0, 1.32 + k * 0.13), box("steel", 0.155, 0.09, 0.05, s * (0.36 + k * 0.148), 0, 1.32 + k * 0.13 + h));
    }
  }
  out.push(block("steel", 0.66, 0.07, 1.85), block("stonePale", 0.46, 0.5, 1.92));
  out.push(...face(2.2, 0.23, rng, "brass", "stoneDark"), block("steel", 0.56, 0.07, 2.42));
  // the clan's horns, gilded, and the skull
  out.push(block("glass", 0.24, 0.26, 2.49), ...hornsAndSkull(2.68, 0.55, 0.2, rng, "brass"));
  out.push(block("steelHi", 0.34, 0.06, 2.78), cyl("steel", 0.1, 0.34, 0, 0, 2.84, 4, 0.015), rock("lit", 0, 0, 3.22, 0.06, 0.06, 0.07, rng, 0.02));
  return out;
}

const POSTS = [post1, post2, post3, post4];

// ---------- the ground ----------

/** The ground of a square of `side` tiles. */
function floor(stage: number, side: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [], h = side / 2 - 0.06;
  if (stage <= 1) {
    out.push(earthHull("earthDark", h * 1.06, h * 1.06, 0.012), earthHull("earthDarkB", h * 0.62, h * 0.62, 0.016, 0, 5));
    const n = side > 2 ? 34 : 9;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, d = h * ((side > 2 ? 0.9 : 0.84) + rng() * 0.08);
      out.push(rock(i % 2 ? "stone" : "stoneDark", Math.cos(t) * d, Math.sin(t) * d, 0.04, 0.11, 0.1, 0.07, rng, 0.2));
    }
    return out;
  }
  const ground = ["", "", "woodDark", "mortar", "stoneDark"][stage];
  out.push(box(ground, h * 2, h * 2, 0.012, 0, 0, 0));
  if (stage === 2) {
    // a deck of planks, their ends out of step
    const n = Math.round((h * 2 - 0.4) / 0.27), w = (h * 2 - 0.4) / n;
    for (let i = 0; i < n; i++) {
      const y = -h + 0.2 + w * (i + 0.5), cut = (rng() - 0.5) * h, tone = () => ["deck", "deckB", "deckC"][Math.floor(rng() * 3)];
      out.push(box(tone(), cut + h - 0.215, w - 0.035, 0.02, (cut - h + 0.215) / 2, y, 0.008), box(tone(), h - 0.215 - cut, w - 0.035, 0.02, (cut + h - 0.185) / 2, y, 0.008));
    }
    // the edge of planks, open in front
    for (const s of [-1, 1]) {
      out.push(box("plank", 0.2, h * 2, 0.07, s * (h - 0.1), 0, 0.01));
      out.push(box("plankB", s > 0 ? h * 2 : h - 0.55, 0.2, 0.075, s > 0 ? 0 : -(h + 0.55) / 2, s * (h - 0.1), 0.01));
    }
    out.push(box("plankB", h - 0.55, 0.2, 0.075, (h + 0.55) / 2, -(h - 0.1), 0.01));
    for (const x of [-1, 1]) for (const y of [-1, 1]) out.push(cyl("woodDark", 0.09, 0.2, x * (h - 0.1), y * (h - 0.1), 0, 8));
    return out;
  }
  // paving, then great slabs; a border all round
  const size = stage === 3 ? 0.46 : 0.92, n = Math.max(2, Math.round((h * 2 - 0.3) / size)), w = (h * 2 - 0.3) / n;
  const tones = stage === 3 ? ["paveA", "paveB", "paveC"] : ["slabA", "slabB", "slabA"];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const shift = stage === 3 && j % 2 ? w * 0.25 : 0;
      out.push(box(tones[Math.floor(rng() * 3)], w - (stage === 3 ? 0.05 : 0.035) - shift / 2, w - 0.05, 0.02, -h + 0.15 + w * (i + 0.5) + shift / 2, -h + 0.15 + w * (j + 0.5), 0.008));
    }
  }
  const edge = stage === 3 ? "brick" : "stonePale";
  for (const s of [-1, 1]) out.push(box(edge, h * 2, 0.15, 0.045, 0, s * (h - 0.075), 0.01), box(edge, 0.15, h * 2, 0.045, s * (h - 0.075), 0, 0.01));
  return out;
}

// ---------- what stands round ----------

function seat(stage: number, rng: Rng): Primitive[] {
  if (stage === 1) {
    return ([[-0.18, -0.1], [0.19, -0.04], [-0.02, 0.22]] as const).flatMap(([x, y]) => {
      const r = 0.14 + rng() * 0.02, h = 0.2 + rng() * 0.06;
      return [cyl("log", r, h, x, y, 0, 10), cyl("woodCut", r * 0.9, 0.015, x, y, h, 10)];
    });
  }
  const [leg, top] = stage === 2 ? ["logB", "plankPale"] : stage === 3 ? ["stoneMid", "plank"] : ["steel", "stonePale"];
  return [-0.27, 0.27].map((x) => box(leg, 0.11, 0.3, 0.22, x, 0, 0)).concat(box(top, 0.82, 0.34, 0.08, 0, 0, 0.22));
}

/** A fire bowl: its flame shines at night. */
function fireBowl(stage: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  let z: number;
  if (stage === 1) {
    for (let i = 0; i < 8; i++) out.push(rock(i % 2 ? "stone" : "stoneDark", Math.cos(i * Math.PI / 4) * 0.24, Math.sin(i * Math.PI / 4) * 0.24, 0.07, 0.1, 0.09, 0.09, rng, 0.14));
    out.push(cyl("ember", 0.15, 0.05, 0, 0, 0.02, 10)), z = 0.06;
  } else if (stage === 2) {
    for (let i = 0; i < 3; i++) out.push(rod([Math.cos(i * 2.1) * 0.24, Math.sin(i * 2.1) * 0.24, 0], [Math.cos(i * 2.1) * 0.1, Math.sin(i * 2.1) * 0.1, 0.48], 0.035, 0.03, "logB", 6));
    out.push(cyl("clayPot", 0.12, 0.13, 0, 0, 0.44, 12, 0.23), cyl("ember", 0.19, 0.03, 0, 0, 0.56, 12)), z = 0.58;
  } else {
    const [foot, bowl] = stage === 3 ? ["brick", "copper"] : ["stonePale", "steelHi"];
    out.push(box(foot, 0.26, 0.26, 0.46, 0, 0, 0), box(stage === 3 ? "stonePale" : "steel", 0.34, 0.34, 0.06, 0, 0, 0.46));
    out.push(cyl(bowl, 0.12, 0.15, 0, 0, 0.52, 14, 0.27), cyl("ember", 0.23, 0.025, 0, 0, 0.66, 14)), z = 0.68;
  }
  out.push({ shape: "frustum", r0: 0.14, r1: 0.008, h: 0.34, sides: 6, role: "flame", pos: [0, 0, z] });
  out.push({ shape: "frustum", r0: 0.08, r1: 0.004, h: 0.22, sides: 5, role: "flame", pos: [0.08, 0.05, z] });
  return out;
}

/** The small thing of the square: a drum, a woodpile, a tree in its tub, a lamp. */
function thing(stage: number, rng: Rng): Primitive[] {
  if (stage === 1) return [cyl("hide", 0.22, 0.34, 0, 0, 0, 12, 0.24), cyl("ivory", 0.24, 0.04, 0, 0, 0.34, 12), cyl("paintRed", 0.255, 0.06, 0, 0, 0.2, 12), rod([0.3, 0.1, 0], [0.18, 0.05, 0.66], 0.018, 0.015, "pole", 5)];
  if (stage === 2) return [cyl("logB", 0.16, 0.36, -0.16, 0, 0, 10), cyl("wIron", 0.175, 0.04, -0.16, 0, 0.12, 10), cyl("logB", 0.13, 0.3, 0.2, 0.1, 0, 10), cyl("straw", 0.11, 0.1, 0.2, 0.1, 0.3, 10, 0.05)];
  const out: Primitive[] = [box(stage === 3 ? "brick" : "stonePale", 0.52, 0.52, 0.24, 0, 0, 0), box("soil", 0.42, 0.42, 0.02, 0, 0, 0.24)];
  out.push(cyl("bark", 0.05, 0.4, 0, 0, 0.24, 7, 0.035));
  for (const [x, y, z, r] of [[0, 0, 0.78, 0.27], [-0.14, 0.08, 0.68, 0.17], [0.15, -0.05, 0.7, 0.18]] as const) out.push(rock("leafB", x, y, z, r, r, r * 0.9, rng, 0.14));
  return out;
}

/** A banner of a family on its pole, facing both ways; `k` its size. */
function banner(colour: string, stage: number, k: number, rng: Rng): Primitive[] {
  const role = `banner_${colour}`, pole = ["", "pole", "logB", "wIron", "steelHi"][stage], H = 1.7 * k, w = 0.52 * k;
  const out: Primitive[] = [];
  if (stage >= 3) out.push(box(stage === 3 ? "stonePale" : "stoneTop", 0.24 * k, 0.24 * k, 0.12 * k, 0, 0, 0));
  else for (let i = 0; i < 4; i++) out.push(rock("stone", Math.cos(i * 1.57) * 0.09 * k, Math.sin(i * 1.57) * 0.09 * k, 0.04 * k, 0.08 * k, 0.08 * k, 0.06 * k, rng, 0.14));
  out.push(cyl(pole, 0.04 * k, H, 0, 0, 0, 7), rod([-w / 2 - 0.04, 0, H - 0.05], [w / 2 + 0.04, 0, H - 0.05], 0.028 * k, 0.028 * k, pole, 6));
  out.push(box(role, w, 0.06, 0.68 * k, 0, 0, H - 0.78 * k));
  // its tails, and the clan's mark: two horns over a disc
  for (const s of [-1, 1]) out.push(box(role, w * 0.34, 0.06, 0.18 * k, s * w * 0.3, 0, H - 0.94 * k));
  for (const f of [1, -1]) {
    out.push(rod([0, f * 0.03, H - 0.46 * k], [0, f * 0.045, H - 0.46 * k], 0.1 * k, 0.1 * k, "paintCream", 10));
    for (const s of [-1, 1]) out.push(rod([s * 0.06 * k, f * 0.045, H - 0.36 * k], [s * 0.2 * k, f * 0.045, H - 0.2 * k], 0.035 * k, 0.012, "paintCream", 5));
  }
  out.push(rock(stage === 4 ? "brass" : "ivory", 0, 0, H + 0.03, 0.06 * k, 0.06 * k, 0.07 * k, rng, 0.05));
  return out;
}

const moved = (prims: Primitive[], x: number, y: number): Primitive[] => prims.map((p) => {
  const at = p.pos ?? [0, 0, 0];
  return { ...p, pos: [at[0] + x, at[1] + y, at[2]] as Vec3 };
});

/** Where the things stand, in tiles from the middle (as game/goals/totem.ts: the entrance at -y, between the fires). */
const ROUND: [kind: "seat" | "fire" | "thing", x: number, y: number][] = [
  ["fire", -1, -2], ["fire", 1, -2], ["seat", -2, -1], ["seat", 2, -1], ["thing", -2, 1], ["thing", 2, 1], ["seat", 0, 2],
];
/** The pennants of a small totem, by the colour of the sign: on the edge, to the two sides of the post. */
const PENNANTS: Record<string, [number, number]> = { ochre: [-0.86, 0.86], violet: [0.86, -0.86], blue: [-0.86, 0.36], red: [0.36, -0.86], green: [-0.36, 0.86], brown: [0.86, -0.36] };

const PROP = { seat, fire: fireBowl, thing };

function whole(stage: number, side: number, rng: Rng): Primitive[] {
  const out = [...floor(stage, side, rng), ...POSTS[stage - 1](rng)];
  if (side > 2) for (const [kind, x, y] of ROUND) out.push(...moved(PROP[kind](stage, rng), x, y));
  return out;
}

/** Being built: 1 the ground staked out, 2 the post half up in its scaffolding, 3 the post up, the scaffolding still there. */
function building(stage: number, step: number, side: number, rng: Rng): Primitive[] {
  const out = floor(step < 3 ? 1 : stage, side, rng);
  const h = side > 2 ? 1.9 : 0.85;
  for (const x of [-h, h]) for (const y of [-h, h]) out.push(cyl("stake", 0.05, 0.42, x, y, 0, 7), rock("stakeTop", x, y, 0.45, 0.07, 0.07, 0.07, rng, 0.04));
  if (step === 1) {
    for (const s of [-1, 1]) out.push(rod([-h, s * h, 0.32], [h, s * h, 0.32], 0.016, 0.016, "stake", 5));
    out.push(cyl("dark", 0.3, 0.02, 0, 0, 0.012, 14), rod([-0.8, 0.5, 0.14], [0.75, 0.75, 0.14], 0.13, 0.12, "log", 10));
    for (let i = 0; i < 9; i++) out.push(rock("stone", -0.65 + (i % 3) * 0.2, -0.65 + Math.floor(i / 3) * 0.15, 0.08 + (i % 2) * 0.04, 0.12, 0.1, 0.1, rng, 0.18));
    return out;
  }
  const full = POSTS[stage - 1](rng);
  out.push(...(step === 2 ? full.filter((p) => (p.pos?.[2] ?? 0) < 0.95) : full));
  const top = step === 2 ? 1.6 : [1.9, 2.3, 2.5, 2.8][stage - 1];
  for (const x of [-0.82, 0.82]) for (const y of [-0.62, 0.62]) out.push(rod([x, y, 0], [x * 0.92, y * 0.92, top], 0.032, 0.026, "polePale", 6));
  for (const z of [top * 0.5, top * 0.94]) {
    for (const y of [-0.6, 0.6]) out.push(box("plank", 1.66, 0.1, 0.045, 0, y, z));
    for (const x of [-0.78, 0.78]) out.push(box("plankB", 0.1, 1.26, 0.04, x, 0, z - 0.045));
  }
  out.push(rod([0.95, 0.75, 0], [0.8, 0.62, top * 0.94], 0.018, 0.018, "pole", 5));
  return out;
}

const PALETTE: Record<string, string> = {
  earthDark: "#2e1e14", earthDarkB: "#3b281b", deck: "#c9a672", deckB: "#bb9764", deckC: "#d4b381",
  earth: "#8a6844", earthLight: "#a07c54", trodden: "#a98b60", soil: "#5b4330", stone: "#8f908b", stoneDark: "#77746b", stoneMid: "#8d877c", stonePale: "#c3beb1", stoneTop: "#aaa89f",
  wood: "#95683d", woodDark: "#5e3f26", woodCut: "#f2cf94", log: "#8a5c30", logB: "#6e4f34", bark: "#6a4a2e", plank: "#a67c48", plankB: "#76552f", plankPale: "#bd955c", pole: "#6e4f30", polePale: "#a58257",
  shingle: "#87918f", shingleB: "#68716f", brick: "#a2533c", brickPale: "#c08264", mortar: "#8f8579", paveA: "#a49d8f", paveB: "#938c7e", paveC: "#b2aa9a", slabA: "#cbc8bf", slabB: "#bdbab2",
  copper: "#b86b3c", copperHi: "#d99355", verdigris: "#5f9a82", brass: "#d0a548", steel: "#6f7c8c", steelHi: "#a9b6c6", glass: "#5e93a6", wIron: "#3d3a38",
  paintRed: "#b0442a", paintOchre: "#d29a3c", paintCream: "#f2ebd8", paintBlack: "#2a2220", paintBlue: "#4c7580", ivory: "#ece2c6", ring: "#c29a6a", rope: "#c2a075",
  hide: "#a37a52", flap: "#8a3b26", clayPot: "#a3603f", straw: "#c9a45a", leafB: "#5a8a3a", dark: "#2b2320", ember: "#ff7a1c", flame: "#ffb02e", lit: "#ffd76a", stake: "#5aa9ff", stakeTop: "#d6e9ff",
  banner_red: "#c9402f", banner_ochre: "#e2a623", banner_blue: "#2f6fb5", banner_green: "#4a9a48", banner_violet: "#8455a8", banner_brown: "#8a5630",
};

export const totemKit: BuildingArchetype = {
  id: "totem",
  label: "The town totem and its square, one look for each of the first four ages",
  defaults: { stage: 1, form: "square", part: "whole" },
  palette: PALETTE,
  materials: {
    earthDark: "soil", earthDarkB: "soil", deck: "wood", deckB: "wood", deckC: "wood", earth: "soil", earthLight: "soil", trodden: "soil", soil: "soil", stone: "rock", stoneDark: "rock", stoneMid: "masonry", stonePale: "rock", stoneTop: "rock",
    wood: "bark", woodDark: "wood", woodCut: "wood", log: "bark", logB: "bark", bark: "bark", plank: "wood", plankB: "wood", plankPale: "wood", pole: "wood", polePale: "wood",
    shingle: "slate", shingleB: "slate", brick: "brickwork", brickPale: "brickwork", paveA: "paving", paveB: "paving", paveC: "paving", slabA: "concrete", slabB: "concrete",
    copper: "metal", copperHi: "metal", verdigris: "metal", brass: "metal", steel: "metal", steelHi: "metal", glass: "glass", wIron: "metal",
    paintRed: "paint", paintOchre: "paint", paintCream: "paint", paintBlack: "paint", paintBlue: "paint", ivory: "bone", hide: "hide", rope: "twine", leafB: "leaf", straw: "straw", ember: "fire", flame: "fire", lit: "lit",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    let s = ctx.seed | 0;
    const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
    const stage = Math.max(1, Math.min(4, Math.round(Number(params.stage ?? 1)))), side = params.form === "small" ? 2 : 5;
    const part = String(params.part ?? "whole");
    if (part === "floor") return floor(stage, side, rng);
    if (part === "core") return POSTS[stage - 1](rng);
    if (part === "seat" || part === "fire" || part === "thing") return PROP[part](stage, rng);
    const [kind, colour] = part.split("_");
    if (kind === "banner") return banner(colour, stage, 1, rng);
    // a small totem with one pennant: the whole, so that the post hides what is behind it
    if (kind === "sign") return [...whole(stage, side, rng), ...moved(banner(colour, stage, 0.4, rng), ...(PENNANTS[colour] ?? PENNANTS.brown))];
    if (part.startsWith("build")) return building(stage, Number(part.slice(5)), side, rng);
    return whole(stage, side, rng);
  },
};
