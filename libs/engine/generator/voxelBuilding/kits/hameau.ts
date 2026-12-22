/**
 * Le kit « hameau » : les bâtiments de l'âge 2 (hameau de bois), chacun dessiné d'un seul tenant
 * autour du centre de son emprise. Le paramètre `piece` choisit l'objet :
 *   cordier 3×3, charpentier 3×3, tailleur 3×3, graveur 3×3     les ateliers (un grand objet dehors)
 *   relais 2×2, grenier 3×3                                       porteurs, réserve sur pilotis
 *   mine_fer 3×3, mine_charbon 3×3, bas_fourneau 2×2              le minerai et le fourneau d'argile
 *   cabane_a 2×3, cabane_b 3×3                                    les maisons de rondins
 * et les pièces du lot suivant (hameauLot2.ts : four, tissage, goudron, glaisière, lin, résine).
 * `fill` (0 à 100) fait grandir le tas de sortie des ateliers (ou le tas de minerai des mines).
 * Tout reste DANS l'emprise. Repère : x vers l'est, y vers le sud, z vers le haut, origine au centre.
 * Vus de dessus, à 40-64 px la case, les gros objets se lisent sans texte ; pas de couleur vive,
 * sauf la braise et la flamme (matière `fire`, que la page remplace par de vraies flammes).
 */
import { BOATS_MOVING } from "./boatsMoving.ts";
import { WORKS_MOVING } from "./worksMoving.ts";
import { hashName, pick, subRng } from "../../../asset/voxelEnv/params.ts";
import { alignZ } from "../../../asset/voxelEnv/primitives.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bundle, ground, log, rock, rod, rope } from "./camp.ts";
import {
  barrel, barrow, board, box, clamp01, cyl, gable, grown, heap, ladder, mirrored, moved, pad, post, sack, shed, smoke, trestle, trunk, turned, type Rng,
} from "./hameauOutils.ts";
import { LOT2 } from "./hameauLot2.ts";
import { LOT3 } from "./hameauLot3.ts";
import { MILL_HUB } from "./cityFire.ts";
import {
  boulder, crag, gableBoards, lash, logWalls, logWallsFull, oreBlock, plankDoor, RUSTIQUE_MATERIALS, RUSTIQUE_PALETTE, shadeHollows, shingleRoof, southDoor, southWindow, stoneChimney, strawRoof, thatchRoof,
} from "./rustique.ts";

export const HAMEAU_DEFAULTS: ParamTree = {
  piece: "cordier",
  /** Remplissage en % : le tas de sortie des ateliers. */
  fill: 60,
  shade: { faceJitter: 0.05, heightAO: 0.16 },
};

/** Une pièce : paramètres, hasard du dessin, hasard du tas de sortie, remplissage 0..1. */
export type Piece = (p: ParamTree, rng: Rng, hr: Rng, fill: number, v: number) => Primitive[];

// ---------- les ateliers ----------

/**
 * Cordier: a huge bobbin of twisted rope between two big round wooden discs, its axle (along y) carried by two A-frames of
 * thick logs with slanted legs tied at the top, a crank at the south end, all on two skids. The finished rope is one big
 * coil on the ground (it grows with `fill`). A basket and bundles of raw fibre round it. 3 x 3.
 * Moving part 1 (see MOVING): the bobbin with its discs, its axle and the crank turn about the axle; the artisan stands at the crank.
 */
const cordier: Piece = (_p, rng, hr, fill, v) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 101)], fl = v === 2 ? -1 : 1; // variant 3 swaps the yard (coil, basket, bundles) left to right
  const machine: Primitive[] = [];
  {
    const out = machine;
    const fx = 0.86, az = 1.22, ay0 = -0.48, ay1 = 0.48, yN = -0.86, yS = 0.84; // skids x, axle height, drum ends, the two frames
    // the base: two long skids along y, two cross logs on top with their ends sticking out, all lashed
    for (const s of [-1, 1]) out.push(...trunk([s * fx, -1.25, 0.14], [s * fx, 1.15, 0.14], 0.14, "log", "logCut", 8, 2));
    for (const y of [yN - 0.1, yS - 0.08]) {
      out.push(...trunk([-1.1, y, 0.4], [1.1, y, 0.4], 0.12, "logB", "logCut", 8, 2));
      for (const s of [-1, 1]) out.push(...lash(s * fx, y, 0.4, 0.12, "x", 0.07, "cord"), ...lash(s * fx, y, 0.27, 0.14, "y", 0.06, "cord"));
    }
    // each A-frame: two thick slanted legs meeting above the axle, a cross bar, ties at the top and where the bar meets the legs
    for (const y of [yN, yS]) {
      const yb = y + (y < 0 ? -0.1 : -0.08), top = az + 0.3;
      for (const s of [-1, 1]) {
        out.push(rod([s * 0.8, yb, 0.5], [s * 0.07, y, top], 0.11, 0.085, "log", 8), ...lash(s * 0.8, yb, 0.58, 0.11, "x", 0.06, "cord"));
        out.push(...lash(s * 0.5, y, 0.5 + (top - 0.5) * 0.43 + 0.0, 0.095, "y", 0.055, "cord"));
      }
      out.push(rod([-0.5, y, 0.5 + (top - 0.5) * 0.43], [0.5, y, 0.5 + (top - 0.5) * 0.43], 0.05, 0.05, "pole", 6), ...lash(0, y, az + 0.04, 0.12, "y", 0.09, "cord"), ...lash(0, y, az + 0.2, 0.09, "x", 0.06, "cord"));
    }
    // the axle, the wound drum (rope turns as rounded rings), the two big round discs with their planks and hubs, the crank
    // all of this is part 1: it turns as one piece about the axle (see MOVING)
    const m0 = out.length;
    out.push(rod([0, yN - 0.1, az], [0, 1.3, az], 0.06, 0.06, "pole", 7));
    const turns = 10, pt = (ay1 - ay0) / turns, prof: [number, number][] = [[0.4, 0]];
    for (let i = 0; i < turns; i++) prof.push([0.5, i * pt + pt * 0.3], [0.52, i * pt + pt * 0.55], [0.46, (i + 1) * pt - 0.004]);
    prof.push([0.4, ay1 - ay0]);
    out.push({ shape: "lathe", sides: 14, role: "cord", profile: prof, pos: [0, ay0, az], rot: alignZ([0, 1, 0]) });
    for (const [y0, face] of [[ay0 - 0.11, -1], [ay1 + 0.01, 1]] as [number, number][]) {
      out.push(rod([0, y0, az], [0, y0 + 0.1, az], 0.76, 0.76, "plank^0", 24), rod([0, y0 + (face > 0 ? 0.1 : 0) - 0.01 * face, az], [0, y0 + (face > 0 ? 0.1 : 0) + 0.012 * face, az], 0.79, 0.79, "logB^0", 24));
      out.push(rod([0, y0 - 0.03, az], [0, y0 + 0.13, az], 0.15, 0.15, "woodDark^0", 10));
      // the face of the disc: three boards laid across, pale peg heads at their ends
      const yf = y0 + (face > 0 ? 0.1 : 0) + 0.01 * face;
      for (const a of [0, 1.05, 2.1]) {
        out.push({ shape: "box", size: [1.4, 0.02, 0.11], role: "plankB^0", pos: [0, yf, az - 0.05], rot: [0, a, 0] });
        for (const e of [-1, 1]) out.push(cyl("logCut^0", 0.025, 0.02, Math.cos(a) * e * 0.62, yf, az - Math.sin(a) * e * 0.62, 6));
      }
    }
    // the crank: an arm at right angles to the axle and a handle to grip, lashed at the elbow
    out.push(rod([0, 1.3, az], [0.36, 1.3, az], 0.05, 0.045, "pole", 6), rod([0.36, 1.27, az], [0.36, 1.47, az], 0.052, 0.052, "polePale", 6), ...lash(0, 1.3, az, 0.065, "y", 0.06, "cord"), ...lash(0.36, 1.3, az, 0.055, "y", 0.05, "cord"));
    for (let i = m0; i < out.length; i++) out[i] = { ...out[i], part: 1 };
  }
  // the machine is drawn with its axle along y, then turned so the axle runs east-west (long side to the camera, crank on the east) and pushed north
  out.push(...moved(turned(machine, -Math.PI / 2), 0, CORDIER_Y));
  // the yard, in the final frame: the big coil in front, one thick crown of rope (taller with the fill), a loose end running up to the drum
  const az = 1.22, ch = 0.13 + 0.17 * fill, cp: [number, number][] = [[0.14, 0], [0.42, 0], [0.46, ch * 0.4], [0.43, ch * 0.9]];
  for (let k = 0, nk = 3 + Math.round(3 * fill); k < nk; k++) cp.push([0.4 - k * 0.05, ch + (k % 2 ? -0.035 : 0.04)]);
  cp.push([0.14, ch * 0.85]);
  out.push({ shape: "lathe", sides: 16, role: "cord", profile: cp, pos: [-0.55 * fl, 1.0, 0] });
  out.push(...rope([-0.4 * fl, 0.62, ch + 0.01], [-0.3 * fl, CORDIER_Y + 0.4, az - 0.36], 0.05, 0.035, "cord", 5));
  // the basket by the crank side, two tying stakes with a rope between them
  out.push(cyl("wicker", 0.22, 0.34, 0.9 * fl, 1.0, 0, 10, 0.28), cyl("wickerDark", 0.25, 0.04, 0.9 * fl, 1.0, 0.3, 10, 0.25), cyl("cord", 0.2, 0.02, 0.9 * fl, 1.0, 0.31, 10, 0.2));
  for (const y of [0.55, 1.15]) out.push(post(1.3 * fl, y, 0.4, 0.07, "log", 7), ...lash(1.3 * fl, y, 0.34, 0.07, "z", 0.055, "cord"));
  out.push(...rope([1.3 * fl, 0.55, 0.34], [1.3 * fl, 1.15, 0.34], 0.06, 0.03, "cord", 4));
  // raw fibre bundles at the west corner
  for (let i = 0; i < 3; i++) out.push(...bundle(-1.25 * fl, 0.6 + 0.25 * i, 0, 0.1, 0.4, [(rng() - 0.5) * 0.2, 0.15], i % 2 ? "fibre" : "fibreB", "cord", rng));
  void hr;
  return out;
};

/** Where the cordier's machine stands north of the middle (the footprint is 3 x 3), and the height of its axle. */
export const CORDIER_Y = -0.35;
const CORDIER_AZ = 1.22;

/**
 * Moving parts of a piece, in the frame of the drawing (variant 0): the faces tagged `part` (Placement.part) turn about the axis
 * through `pivot`, `speed` radians per second, while the building works. `stand` is where the artisan stands (feet on the ground)
 * and `face` the direction he looks at. `movingOf` gives them for a variant (variant 1 is mirrored east-west).
 */
/** `swing` (radians): the part rocks to and fro by this angle instead of going round (a nodding pump). */
export interface Mover { part: number; pivot: Vec3; axis: Vec3; speed: number; swing?: number }
export interface Moving { parts: Mover[]; stand?: Vec3; face?: Vec3 }
export const MOVING: Record<string, Moving> = {
  ...WORKS_MOVING,
  ...BOATS_MOVING,
  cordier: { parts: [{ part: 1, pivot: [0, CORDIER_Y, CORDIER_AZ], axis: [1, 0, 0], speed: 2.4 }], stand: [1.62, CORDIER_Y, 0], face: [-1, 0, 0] },
  // the sails of the windmill (kit "ages"), turning about the axle that points south
  moulin_vent: { parts: [{ part: 1, pivot: MILL_HUB, axis: [0, 1, 0], speed: 0.9 }] },
};
export function movingOf(piece: string, v: number): Moving | undefined {
  const m = MOVING[piece];
  if (!m) return undefined;
  const fx = v === 1 ? -1 : 1;
  const mir = (a: Vec3): Vec3 => [a[0] * fx, a[1], a[2]];
  return { parts: m.parts.map((q) => ({ ...q, pivot: mir(q.pivot), axis: [Math.abs(q.axis[0]), q.axis[1], q.axis[2]] })), stand: m.stand && mir(m.stand), face: m.face && mir(m.face) };
}

/** Carpenter: one huge log on two sturdy sawhorses with a big saw stuck in the cut, a neat stack of planks, a pile of round logs, an axe in a stump. 3 x 3. */
const charpentier: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 102)];
  const yl = -0.28, hz = 0.6, rl = 0.27, zt = hz + rl - 0.06;
  // two sawhorses: splayed legs, a thick top beam, a cross brace
  for (const x of [-0.9, 0.9]) {
    for (const s of [-1, 1]) out.push(rod([x, yl + s * 0.5, 0], [x, yl + s * 0.1, hz], 0.065, 0.055, "pole", 6));
    out.push(box("woodB", 0.16, 1.0, 0.11, x, yl, hz - 0.02), rod([x - 0.0, yl - 0.4, 0.2], [x, yl + 0.4, 0.2], 0.035, 0.035, "polePale", 5));
  }
  // the huge log, bark on, the pale cut ends, a peeled patch and two wedge pegs
  out.push(...trunk([-1.42, yl, zt], [1.38, yl, zt], rl, "log", "logCut", 10, 2));
  out.push(box("woodCut", 1.0, 0.3, 0.03, -0.45, yl, zt + rl - 0.03, 0.0), rock("woodCut", 0.7, yl - 0.02, zt + rl - 0.04, 0.26, 0.14, 0.03, rng, 0.2, 0));
  out.push(rod([-1.05, yl + 0.05, zt + 0.22], [-1.0, yl + 0.0, zt + 0.52], 0.04, 0.03, "woodCut", 5), rod([0.85, yl - 0.08, zt + 0.24], [0.9, yl - 0.1, zt + 0.5], 0.04, 0.03, "woodCut", 5));
  // the cleft: a dark crack along the top, three wooden wedges driven in, a wooden mallet and a stone-bladed adze lying on the log
  out.push(box("dark", 1.3, 0.035, 0.02, 0.15, yl, zt + rl - 0.02));
  for (const x of [-0.25, 0.25, 0.75]) out.push({ shape: "frustum", r0: 0.07, r1: 0.025, h: 0.2, sides: 5, role: "woodCut", pos: [x, yl, zt + rl - 0.06], rot: [0, 0.0, 0] });
  out.push(rod([0.3, yl + 0.12, zt + rl + 0.0], [0.62, yl + 0.18, zt + rl + 0.03], 0.025, 0.022, "polePale", 5), cyl("woodB", 0.07, 0.16, 0.66, yl + 0.18, zt + rl - 0.04, 7, 0.07));
  out.push(rod([-0.7, yl + 0.1, zt + rl + 0.0], [-0.35, yl + 0.16, zt + rl + 0.03], 0.022, 0.02, "polePale", 5), box("stoneTop", 0.16, 0.05, 0.04, -0.32, yl + 0.16, zt + rl + 0.0, 0.35));
  for (let i = 0; i < 7; i++) out.push(rock("sawdust", -0.2 + (rng() - 0.5) * 0.9, yl + (rng() - 0.5) * 0.6, 0.01, 0.09, 0.06, 0.012, rng, 0.2, 0));
  // the stack of planks, crossed layers on stickers: the output heap
  out.push(box("woodDark", 1.2, 0.08, 0.06, 0.55, 0.78, 0), box("woodDark", 1.2, 0.08, 0.06, 0.55, 1.2, 0), box("woodDark", 1.2, 0.08, 0.06, 0.55, 1.0, 0));
  const layers = Math.max(2, Math.ceil(fill * 8));
  for (let k = 0; k < layers; k++) for (let j = 0; j < 3; j++) {
    const off = (hr() - 0.5) * 0.04, role = (j + k) % 2 ? "plankPale" : "plank";
    out.push(board(role, 0.55 + off, 0.74 + j * 0.24 + (k % 2) * 0.05, 0.06 + k * 0.05, 1.1 + hr() * 0.2, 0.2 + hr() * 0.08, (hr() - 0.5) * 0.06, 0.04 + hr() * 0.035));
  }
  // a pile of round logs at the south-west and an axe in a stump at the north-east
  [[-0.95, 0.95, 0.1, 3], [-0.95, 0.95, 0.27, 2]].forEach(([x, y, z, n], k) => {
    for (let i = 0; i < n; i++) out.push(...trunk([x - 0.45, y + (i - (n - 1) / 2) * 0.2 + k * 0.1, z], [x + 0.45, y + (i - (n - 1) / 2) * 0.2 + k * 0.1 + (rng() - 0.5) * 0.03, z], 0.1, i % 2 ? "log" : "logB", "logCut", 8, 2));
  });
  out.push(cyl("log", 0.21, 0.3, 1.0, -1.0, 0, 11, 0.19), cyl("woodCut", 0.18, 0.012, 1.0, -1.0, 0.3, 11), rod([1.0, -1.0, 0.3], [1.22, -1.05, 0.68], 0.024, 0.02, "polePale", 5), box("stoneTop", 0.05, 0.13, 0.1, 1.22, -1.05, 0.62));
  return out;
};

/** Tailleur de pierre : gros bloc dégrossi au ciseau et au maillet, blocs taillés empilés, traîneau et rouleaux, éclats. 3 × 3. */
const tailleur: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 103)];
  // le bloc en cours de taille : face lisse à l'est, brute à l'ouest
  out.push(box("cutB", 1.0, 0.75, 0.46, -0.3, -0.35, 0, 0.1), box("cutTop", 0.52, 0.68, 0.025, -0.07, -0.35, 0.46, 0.1));
  for (let i = 0; i < 5; i++) {
    const t = (i / 4) * 2 - 1;
    out.push(rock(i % 2 ? "stone" : "stoneTop", -0.52 + 0.04 * t, -0.35 + 0.28 * t, 0.4, 0.22, 0.2, 0.17, rng, 0.2, 0));
  }
  for (let i = 0; i < 4; i++) out.push(box("dark", 0.025, 0.08, 0.02, -0.05, -0.65 + i * 0.2, 0.485, 0.1)); // les entailles
  out.push(rod([0.18, -0.2, 0.5], [0.05, -0.28, 0.62], 0.02, 0.016, "steel", 5), rod([0.28, -0.5, 0.47], [0.1, -0.42, 0.58], 0.025, 0.022, "polePale", 5), box("woodB", 0.1, 0.08, 0.08, 0.3, -0.52, 0.46, 0.4));
  // les blocs taillés, rangés : le tas de sortie
  const slots: [number, number, number][] = [[0.62, 0.2, 0], [1.12, 0.2, 0], [0.62, 0.68, 0], [1.12, 0.68, 0], [0.87, 0.2, 0.24], [0.62, 0.68, 0.24], [1.12, 0.68, 0.24], [0.87, 0.45, 0.48]];
  slots.forEach(([x, y, z], i) => {
    const rz = (hr() - 0.5) * 0.08;
    if (i >= Math.ceil(fill * slots.length)) return;
    out.push(box(i % 2 ? "cut" : "cutB", 0.47, 0.4, 0.23, x, y, z, rz), box("cutTop", 0.41, 0.34, 0.012, x, y, z + 0.23, rz));
  });
  // les pierres brutes à tailler, au nord-est
  out.push(...heap(["stone", "stoneDark", "stoneTop"], 0.95, -0.85, 0.32, 0.3, 8, 0.15, 0.3, rng));
  // le traîneau chargé d'un bloc, et ses rouleaux de bois
  for (const y of [0.7, 1.15]) out.push(rod([-1.4, y, 0.08], [-0.15, y, 0.08], 0.05, 0.045, "pole", 6));
  for (const x of [-1.2, -0.8, -0.4]) out.push(rod([x, 0.62, 0.15], [x, 1.23, 0.15], 0.03, 0.03, "polePale", 5));
  out.push(box("stone", 0.62, 0.42, 0.34, -0.85, 0.93, 0.17, 0.05), box("stoneTop", 0.5, 0.32, 0.02, -0.85, 0.93, 0.51, 0.05));
  for (const x of [0.0, 0.3]) out.push(...trunk([x, 0.6, 0.07], [x, 1.28, 0.07], 0.07, "log", "logCut", 7, 1));
  // éclats clairs partout
  for (let i = 0; i < 12; i++) {
    const t = rng() * 6.28, d = 0.35 + rng() * 0.8;
    out.push(rock("cutTop", -0.2 + d * Math.cos(t) * 0.9, -0.2 + d * Math.sin(t) * 0.7, 0.012, 0.045, 0.03, 0.02, rng, 0.2, 0));
  }
  return out;
};

/** Une écorce peinte (à plat) : fond d'écorce, deux bandes et un losange, centre (x, y), sa base en z. */
function paintedBark(x: number, y: number, z: number, w: number, h: number, rz: number, k: number): Primitive[] {
  const [c1, c2] = [["paintRed", "paintCream"], ["paintBlue", "paintOchre"], ["paintOchre", "paintBlack"], ["paintCream", "paintRed"]][k % 4];
  const out: Primitive[] = [box("barkPale", w, h, 0.03, x, y, z, rz)];
  const c = Math.cos(rz), s = Math.sin(rz), at = (dx: number, dy: number): [number, number] => [x + dx * c - dy * s, y + dx * s + dy * c];
  for (const dy of [-0.3, 0.3]) { const [px, py] = at(0, dy * h); out.push(box(c1, w * 0.9, h * 0.1, 0.012, px, py, z + 0.03, rz)); }
  const [qx, qy] = at(0, 0);
  out.push(box(c2, h * 0.3, h * 0.3, 0.012, qx, qy, z + 0.03, rz + Math.PI / 4), box(c1, h * 0.12, h * 0.12, 0.014, qx, qy, z + 0.03, rz + Math.PI / 4));
  return out;
}

/** Graveur : écorces peintes qui sèchent à plat sur une claie, d'autres appuyées, table aux pots de peinture, auvent. 3 × 3. */
const graveur: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 104)];
  // l'auvent de chaume au nord-ouest, ouvert sur les côtés
  const roof = gable("thatch", "thatchB", "thatchB", -0.72, -0.98, 0.62, 1.4, 0.85, 0.32, 4);
  for (const [x, y] of [[-1.38, -1.35], [-0.02, -1.35], [-1.38, -0.62], [-0.02, -0.62]]) out.push(post(x, y, 0.66, 0.05, "log"));
  out.push(...roof);
  // la claie de séchage à l'est : quatre écorces peintes à plat
  for (const [x, y] of [[0.5, -1.35], [1.3, -1.35], [0.5, -0.5], [1.3, -0.5]]) out.push(post(x, y, 0.42, 0.04, "pole"));
  for (const y of [-1.3, -0.95, -0.55]) out.push(rod([0.4, y, 0.43], [1.4, y, 0.43], 0.025, 0.025, "polePale", 5));
  [[0.72, -1.12], [1.14, -1.12], [0.72, -0.72], [1.14, -0.72]].forEach(([x, y], i) => out.push(...paintedBark(x, y, 0.46, 0.4, 0.34, (rng() - 0.5) * 0.12, i + Math.floor(rng() * 4))));
  // la table de travail et ses pots de peinture
  out.push(box("plank", 1.25, 0.46, 0.05, -0.65, -0.12, 0.36));
  for (const [x, y] of [[-1.2, -0.3], [-0.1, -0.3], [-1.2, 0.05], [-0.1, 0.05]]) out.push(post(x, y, 0.36, 0.035, "pole", 5));
  ["paintRed", "paintOchre", "paintBlue", "paintBlack"].forEach((role, i) => out.push(cyl("clay", 0.065, 0.1, -1.1 + i * 0.2, -0.05, 0.41, 8, 0.055), cyl(role, 0.05, 0.012, -1.1 + i * 0.2, -0.05, 0.51, 8)));
  out.push(...paintedBark(-0.55, -0.2, 0.41, 0.5, 0.26, 0.1, 2), rod([-0.9, 0.04, 0.42], [-0.6, 0.08, 0.5], 0.012, 0.012, "pole", 4));
  // trois écorces appuyées sur une barre, côté sud
  for (const x of [-1.4, -0.1]) out.push(post(x, 0.85, 0.52, 0.04, "log"));
  out.push(rod([-1.45, 0.85, 0.52], [0.0, 0.85, 0.52], 0.03, 0.03, "pole", 6));
  const al = Math.atan2(0.5, 0.36);
  [-1.1, -0.75, -0.4].forEach((x, i) => {
    const ny = [Math.cos(-al), Math.sin(-al)]; // l'axe long de la feuille, qui descend vers le sud
    const px = x, py = 0.85 + 0.31 * Math.cos(al) + 0.0, pz = 0.5 - 0.31 * Math.sin(al);
    out.push({ shape: "box", size: [0.3, 0.62, 0.025], role: i === 1 ? "barkPale" : "barkDark", pos: [px, py, pz], rot: [-al, 0, 0] });
    const sy = py - ny[0] * 0.1, sz = pz + 0.02 - ny[1] * 0.1;
    out.push({ shape: "box", size: [0.3, 0.1, 0.012], role: ["paintRed", "paintBlue", "paintOchre"][i], pos: [px, sy, sz + 0.012], rot: [-al, 0, 0] });
  });
  // le tas d'écorces peintes finies : le tas de sortie
  const n = Math.ceil(fill * 9);
  for (let k = 0; k < n; k++) out.push(...paintedBark(0.95 + (hr() - 0.5) * 0.04, 0.85, 0.02 + k * 0.034, 0.52, 0.4, (hr() - 0.5) * 0.1, k));
  out.push(box("woodDark", 0.5, 0.06, 0.04, 0.95, 0.85, -0.01));
  return out;
};

/** Relais de porteurs : trois hottes d'osier chargées (fibres, pierres, sacs) sur leur bâti, bretelles de corde, une grande brouette pleine de pierres,
 *  ballots et caisses, un petit auvent de chaume seulement au-dessus du banc, le mât à fanion. 2 × 2. */
const relais: Piece = (_p, rng) => {
  const out: Primitive[] = [...ground("earth", 0.97, 1, 1, 105)];
  // le petit auvent : un seul pan de chaume au nord-ouest, sur quatre poteaux, avec le banc de repos dessous
  out.push(...shed(-0.8, -0.02, -0.76, -0.4, 0.42, 0.62, "thatch", "thatchB", 3));
  out.push(box("plank", 0.7, 0.18, 0.04, -0.45, -0.62, 0.22), post(-0.7, -0.62, 0.22, 0.03, "pole", 5), post(-0.2, -0.62, 0.22, 0.03, "pole", 5));
  // une hotte d'osier : panier évasé cerclé, charge qui dépasse, deux montants de bâti et des bretelles de corde
  const hotte = (x: number, y: number, h: number, load: string[], tilt = 0): Primitive[] => {
    const o: Primitive[] = [
      cyl("wicker", 0.12, h, x, y, 0.0, 10, 0.2), cyl("wickerDark", 0.21, 0.035, x, y, h - 0.03, 10),
      ...[0, 1, 2].map((i) => cyl("wickerDark", 0.14 + 0.03 * i + 0.012, 0.02, x, y, 0.08 + i * (h * 0.28), 10)),
      rod([x - 0.17, y + 0.06, 0.0], [x - 0.15, y + 0.04, h + 0.08], 0.022, 0.02, "pole", 5), rod([x + 0.17, y + 0.06, 0.0], [x + 0.15, y + 0.04, h + 0.08], 0.022, 0.02, "pole", 5),
      rod([x - 0.2, y + 0.1, h * 0.8], [x - 0.34, y + 0.34, h * 0.35], 0.014, 0.014, "rope", 4), rod([x + 0.2, y + 0.1, h * 0.8], [x + 0.34, y + 0.34, h * 0.35], 0.014, 0.014, "rope", 4),
    ];
    load.forEach((r, i) => o.push(rock(r, x + (i - 1) * 0.09 + tilt, y + (i % 2) * 0.04 - 0.02, h + 0.04 + 0.03 * (i % 2), 0.12, 0.11, 0.1, rng, 0.2, 0)));
    return o;
  };
  out.push(...hotte(-0.62, 0.2, 0.56, ["fibre", "fibreB", "fibre"]), ...hotte(-0.2, 0.5, 0.5, ["stone", "stoneTop", "stoneDark"], 0.0), ...hotte(-0.62, 0.58, 0.46, ["hide", "hideB"]));
  // un bâton de portage posé en travers, avec ses deux paniers pendus
  out.push(rod([0.0, 0.2, 0.3], [0.9, 0.02, 0.3], 0.025, 0.025, "polePale", 5), cyl("wicker", 0.1, 0.2, 0.12, 0.2, 0.0, 9, 0.14), cyl("wicker", 0.1, 0.2, 0.8, 0.04, 0.0, 9, 0.14), rock("fibre", 0.12, 0.2, 0.2, 0.12, 0.12, 0.07, rng, 0.2, 0), rock("fibreB", 0.8, 0.04, 0.2, 0.12, 0.12, 0.07, rng, 0.2, 0));
  // la grande brouette chargée de pierres, bien au milieu
  out.push(...moved(turned(grown(barrow(rng, ["stone", "stoneTop", "stoneDark"], 7), 1.3), -0.5), 0.4, -0.38));
  // ballots à dos, sac de cuir et deux caisses cerclées, au sud
  out.push(sack("hide", 0.22, 0.78, 0, 0.24, rng), sack("hideB", 0.5, 0.86, 0, 0.2, rng), sack("hide", 0.75, 0.72, 0, 0.18, rng), box("plank", 0.3, 0.24, 0.2, 0.78, 0.35, 0, 0.15), box("plankB", 0.26, 0.2, 0.16, 0.8, 0.36, 0.2, -0.2), box("rope", 0.32, 0.03, 0.02, 0.78, 0.35, 0.1, 0.15));
  // le mât à fanion au nord-est
  out.push(post(0.78, -0.75, 1.25, 0.035, "log"), box("hideB", 0.26, 0.02, 0.2, 0.86, -0.75, 1.0), box("paintRed", 0.18, 0.025, 0.06, 0.84, -0.75, 1.07));
  return out;
};

/** Grenier : réserve en planches sur pilotis aux pierres anti-rongeurs, toit de chaume, échelle, sacs. 3 × 3. */
const grenier: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 106)];
  for (const x of [-0.8, 0, 0.8]) for (const y of [-0.8, 0, 0.8]) out.push(post(x, y, 0.46, 0.075, "log", 7), cyl("stoneTop", 0.15, 0.05, x, y, 0.36, 8));
  out.push(box("woodB", 1.9, 1.9, 0.09, 0, 0, 0.46), box("wall", 1.74, 1.74, 0.62, 0, 0, 0.55));
  for (const [x, y] of [[-0.87, -0.87], [0.87, -0.87], [-0.87, 0.87], [0.87, 0.87]]) out.push(post(x, y, 1.18, 0.06, "log", 6));
  out.push(...gable("thatch", "thatchB", "thatchB", 0, 0, 1.12, 2.55, 2.3, 0.55, 6, 0.08));
  // le perron, la porte et l'échelle (face sud)
  out.push(box("plank", 0.8, 0.4, 0.06, 0.42, 1.12, 0.46), post(0.1, 1.32, 0.46, 0.04, "pole"), post(0.74, 1.32, 0.46, 0.04, "pole"));
  out.push(box("dark", 0.44, 0.03, 0.5, 0.42, 0.89, 0.6), box("woodDark", 0.5, 0.03, 0.05, 0.42, 0.9, 1.1));
  out.push(...ladder([0.42, 1.44, 0], [0.42, 1.2, 0.52], 0.34, 5));
  // les sacs de grain au pied : le tas de sortie
  const slots: [number, number, number][] = [[-0.95, 1.2, 0], [-0.62, 1.28, 0], [-0.3, 1.2, 0], [-0.8, 1.2, 0.2], [-0.45, 1.25, 0.2], [-0.62, 1.22, 0.4]];
  slots.forEach(([x, y, z], i) => {
    const r = hr();
    if (i < Math.ceil(fill * slots.length)) out.push(sack(i % 2 ? "fibre" : "fibreB", x, y, z, 0.2 + r * 0.03, rng), box("rope", 0.12, 0.03, 0.02, x, y - 0.02, z + 0.19));
  });
  out.push(...barrel(1.12, 1.2), ...barrel(1.25, 0.85, 0.3, 0.12));
  return out;
};

// ---------- les mines et le fourneau ----------

/**
 * Mine: a gallery mouth in a mass of boulders (south face), framed by two thick posts, a log lintel with two round logs
 * on top and diagonal braces, all lashed; rails and sleepers running into the dark; the ore heap (iron blue-grey, coal
 * black, copper orange) at the front east, a pick and a basket. 3 x 3. The ore shows around: no big earth disc.
 */
function mine(rng: Rng, hr: Rng, fill: number, ore: "iron" | "coal" | "copper"): Primitive[] {
  const out: Primitive[] = [], mx = -0.12;
  const hole = ore === "iron" ? "oreIron" : ore === "copper" ? "oreCu" : "coal", hi = ore === "iron" ? "oreIronHi" : ore === "copper" ? "oreCuHi" : "coalHi", lo = ore === "iron" ? "oreIronDark" : ore === "copper" ? "oreCuDark" : "coalDark";
  out.push(...ground("spoil", 1.2, 1, 1, 110, 0.9));
  // the rock mass: boulders in rings round the mouth (open between x = -0.5 and 0.5 on the south face y = -0.15)
  const rocks = ["rockM", "rockMC", "rockMB", "rockM", "rockMC", "rockMD"];
  const place: [number, number, number, number, number, number][] = [
    // x, y, z, rx, ry, h
    [-1.05, -0.3, 0, 0.42, 0.5, 0.72], [-0.95, -0.95, 0, 0.5, 0.45, 0.9], [-0.45, -1.1, 0, 0.5, 0.4, 0.95], [0.1, -1.15, 0, 0.55, 0.4, 1.0], [0.65, -1.05, 0, 0.5, 0.45, 0.95], [1.05, -0.8, 0, 0.45, 0.55, 0.85], [1.0, -0.2, 0, 0.42, 0.45, 0.7],
    [-0.85, -0.45, 0.55, 0.4, 0.4, 0.55], [-0.4, -0.55, 0.85, 0.5, 0.4, 0.45], [0.25, -0.6, 0.9, 0.5, 0.42, 0.45], [0.8, -0.45, 0.55, 0.38, 0.4, 0.55], [-0.15, -0.9, 0.75, 0.55, 0.45, 0.5],
    [-0.75, 0.0, 0, 0.22, 0.2, 0.3], [0.78, 0.02, 0, 0.2, 0.2, 0.26], [-1.2, 0.2, 0, 0.18, 0.16, 0.2],
  ];
  place.forEach(([x, y, z, rx, ry, h], i) => out.push(crag(rocks[i % rocks.length], x * 0.85, y * 0.87, z, rx * 0.9, ry * 0.9, h, 30 + i * 7, 12)));
  // the dark of the gallery, and the floor running in
  out.push(box("dark", 0.9, 0.9, 0.78, mx, -0.62, 0.02), box("pitDark", 0.7, 0.4, 0.6, mx, -0.9, 0.04));
  // the timber frame: two thick posts, a log lintel with two round logs on it, two diagonal braces, ties at every joint
  const px = 0.5;
  for (const s of [-1, 1]) {
    out.push(rod([mx + s * px, -0.12, 0], [mx + s * px, -0.12, 0.88], 0.11, 0.1, "log", 8), ...lash(mx + s * px, -0.12, 0.74, 0.1), ...lash(mx + s * px, -0.12, 0.12, 0.11));
    out.push(rod([mx + s * (px - 0.03), -0.14, 0.7], [mx + s * 0.18, -0.16, 0.9], 0.05, 0.05, "pole", 6), ...lash(mx + s * 0.2, -0.15, 0.88, 0.05, "x"));
  }
  out.push(...trunk([mx - 0.72, -0.12, 0.98], [mx + 0.72, -0.12, 0.98], 0.11, "logB", "logCut", 8, 2));
  for (const s of [-1, 1]) out.push(...lash(mx + s * px, -0.12, 0.98, 0.11, "x", 0.07), ...trunk([mx + s * 0.3, -0.12, 1.14], [mx + s * 0.3, -0.4, 1.14], 0.07, "log", "logCut", 7, 2));
  // rails, sleepers and a few ore lumps on the track
  for (const s of [-1, 1]) out.push(rod([mx + s * 0.17, 0.5, 0.03], [mx + s * 0.17, -0.5, 0.03], 0.02, 0.02, "steel", 4));
  for (let i = 0; i < 6; i++) out.push(box("woodDark", 0.56, 0.07, 0.04, mx, 0.4 - i * 0.2, 0.0));
  // the ore heap in front, east: it grows with the fill
  out.push(...heap([hole, hole, hi, lo, hi], 0.68, 0.78, 0.48, 0.45, 12 + 10, 0.2, 0.55, rng, 10 + Math.round(fill * 12), 0.2, 1));
  out.push(...heap([hole, hi, lo], 0.2, 1.2, 0.35, 0.14, 6, 0.1, 0.12, rng));
  // the tools: a pick with a stone head against the rocks, a basket of ore
  out.push(rod([-1.0, 0.55, 0], [-0.8, 0.3, 0.75], 0.025, 0.02, "polePale", 5), box("steel", 0.22, 0.04, 0.05, -0.8, 0.3, 0.74, 0.4), ...lash(-0.84, 0.35, 0.68, 0.025));
  out.push(cyl("wicker", 0.2, 0.28, -0.75, 1.0, 0, 9, 0.25), cyl("wickerDark", 0.23, 0.035, -0.75, 1.0, 0.26, 9, 0.22), cyl(hole, 0.17, 0.05, -0.75, 1.0, 0.24, 8, 0.12), rock(hi, -0.78, 1.0, 0.27, 0.1, 0.1, 0.06, rng, 0.2, 0));
  out.push(...[[-0.1, 1.1], [0.15, 1.3], [-0.4, 1.3]].map(([x, y]) => rock(lo, x, y, 0.0, 0.08, 0.07, 0.05, rng, 0.2, 0)));
  if (ore === "coal") out.push(box("steel", 0.22, 0.12, 0.08, 1.15, 1.2, 0), box("steel", 0.22, 0.12, 0.08, 1.15, 1.2, 0.09));
  else if (ore === "copper") out.push(...heap(["malachite", "oreCuHi"], 0.25, 1.15, 0.3, 0.14, 6, 0.1, 0.12, rng), box("ingotCu", 0.24, 0.12, 0.08, 1.15, 1.2, 0), box("ingotCuB", 0.24, 0.12, 0.08, 1.15, 1.2, 0.09));
  void hr;
  return out;
}

/**
 * Iron mine: a tall gallery mouth on the south face framed by two very thick posts, a log lintel with two round logs across
 * it and slanted braces, all lashed; boards lining the first metres inside, rails and sleepers running into the dark; the
 * whole set in a mass of big rounded beige and brown boulders (no moss) that also rises over the lintel; in front, east, a
 * heap of grey-blue ore in big sharp-faceted blocks of unequal sizes (more of them with `fill`), a pick and a basket. 3 x 3.
 */
function mineFer(rng: Rng, hr: Rng, fill: number, v: number): Primitive[] {
  const out: Primitive[] = [], mx = -0.15, yF = -0.1, ph = 1.38, fl = v === 2 ? -1 : 1; // variant 3: the ore heap on the west, the tools on the east
  out.push(...ground("spoil", 1.2, 1, 1, 110, 0.9));
  // rounded boulders in three rings: the foot of the flanks and the back, a middle ring, and a crown above the lintel
  const rocks = ["boulderB", "boulderC", "boulder", "boulderD", "boulder", "boulderC", "boulderB"];
  const place: [number, number, number, number, number, number][] = [
    // x, y, z, rx, ry, h
    [-1.12, -0.05, 0, 0.36, 0.42, 0.7], [-1.1, -0.65, 0, 0.46, 0.44, 0.95], [-0.75, -1.1, 0, 0.5, 0.4, 1.0], [-0.15, -1.18, 0, 0.55, 0.4, 1.1], [0.5, -1.12, 0, 0.5, 0.42, 1.0], [1.0, -0.95, 0, 0.45, 0.48, 0.95], [1.1, -0.4, 0, 0.4, 0.42, 0.8], [1.02, 0.1, 0, 0.3, 0.3, 0.45],
    [-0.95, -0.42, 0.55, 0.4, 0.4, 0.65], [-0.7, -0.92, 0.8, 0.45, 0.4, 0.65], [-0.1, -1.0, 0.85, 0.5, 0.42, 0.65], [0.5, -0.92, 0.8, 0.45, 0.4, 0.65], [0.88, -0.45, 0.6, 0.38, 0.4, 0.6],
    [-0.5, -0.5, 1.4, 0.5, 0.36, 0.55], [0.1, -0.55, 1.5, 0.5, 0.38, 0.5], [0.58, -0.5, 1.28, 0.34, 0.34, 0.5], [-0.15, -0.95, 1.4, 0.55, 0.4, 0.55],
    [-1.18, 0.3, 0, 0.18, 0.16, 0.22], [0.95, 0.4, 0, 0.16, 0.15, 0.2],
  ];
  place.forEach(([x, y, z, rx, ry, h], i) => out.push(boulder(rocks[i % rocks.length], x * 0.86, y * 0.87, z, rx * 0.9, ry * 0.9, h, 40 + i * 7, i < 8 ? 2 : 1)));
  // the dark of the gallery, the boards lining its sides, the floor running in
  out.push(box("dark", 0.86, 1.1, ph - 0.04, mx, -0.65, 0.02), box("pitDark", 0.7, 0.5, 0.9, mx, -0.9, 0.04));
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) out.push(box(k % 2 ? "plankB^0" : "plank^-1", 0.07, 0.75, 0.2, mx + s * 0.46, yF - 0.4, 0.03 + k * 0.215, 0.0));
  for (let i = 0; i < 6; i++) out.push(box("woodDark^-1", 0.62, 0.08, 0.04, mx, 0.45 - i * 0.2, 0.0));
  for (const s of [-1, 1]) out.push(rod([mx + s * 0.18, 0.65, 0.04], [mx + s * 0.18, -0.8, 0.04], 0.022, 0.022, "steel", 4));
  // the frame: two very thick posts, a log lintel with two round logs across it, two slanted braces, ties at every joint
  for (const s of [-1, 1]) {
    out.push(rod([mx + s * 0.56, yF, 0], [mx + s * 0.56, yF, ph], 0.15, 0.14, "log^0", 8), ...lash(mx + s * 0.56, yF, ph - 0.14, 0.14, "z", 0.07, "cord"), ...lash(mx + s * 0.56, yF, 0.14, 0.15, "z", 0.07, "cord"));
    out.push(rod([mx + s * 0.54, yF + 0.02, ph - 0.62], [mx + s * 0.14, yF + 0.0, ph - 0.1], 0.095, 0.09, "logC^0", 8), ...lash(mx + s * 0.16, yF + 0.0, ph - 0.13, 0.095, "x", 0.06, "cord"), ...lash(mx + s * 0.5, yF + 0.02, ph - 0.57, 0.095, "x", 0.06, "cord"));
    out.push(...trunk([mx + s * 0.4, yF + 0.02, ph + 0.27], [mx + s * 0.4, yF - 0.48, ph + 0.27], 0.085, "log^0", "logCut^0", 8, 2));
  }
  out.push(...trunk([mx - 0.88, yF, ph + 0.08], [mx + 0.88, yF, ph + 0.08], 0.15, "logB^0", "logCut^0", 9, 2));
  for (const s of [-1, 1]) out.push(...lash(mx + s * 0.56, yF, ph + 0.08, 0.15, "x", 0.08, "cord"));
  // the ore heap in front, east: big blocks with sharp facets, of unequal sizes; the small ones come with the fill
  const blocks: [number, number, number, number, number, number][] = [
    [0.78, 0.72, 0, 0.42, 0.38, 0.58], [0.3, 0.88, 0, 0.3, 0.28, 0.42], [1.15, 0.5, 0, 0.28, 0.26, 0.44], [0.8, 0.74, 0.42, 0.26, 0.24, 0.32],
    [0.62, 1.16, 0, 0.26, 0.24, 0.34], [0.12, 1.16, 0, 0.18, 0.16, 0.22], [1.2, 1.0, 0, 0.16, 0.15, 0.2], [0.42, 0.5, 0, 0.14, 0.13, 0.18], [-0.12, 0.9, 0, 0.09, 0.08, 0.1], [0.95, 1.3, 0, 0.1, 0.09, 0.11],
  ];
  const shown = 4 + Math.round(fill * 6);
  blocks.forEach(([x, y, z, rx, ry, h], i) => { if (i < shown) out.push(oreBlock(["oreFe", "oreFeHi", "oreFeDark", "oreFe", "oreFeHi"][i % 5], x * 0.95 * fl, y * 0.95, z, rx, ry, h, 70 + i * 11)); });
  // the tools: a pick with a stone head against the rocks, a basket of ore
  out.push(rod([-1.05 * fl, 0.55, 0], [-0.85 * fl, 0.28, 0.75], 0.03, 0.025, "polePale", 5), box("steel", 0.24, 0.05, 0.06, -0.85 * fl, 0.28, 0.74, 0.4 * fl), ...lash(-0.9 * fl, 0.34, 0.66, 0.03, "z", 0.04, "cord"));
  out.push(cyl("wicker", 0.2, 0.28, -0.7 * fl, 1.0, 0, 9, 0.25), cyl("wickerDark", 0.23, 0.035, -0.7 * fl, 1.0, 0.26, 9, 0.22), cyl("oreFeDark", 0.17, 0.05, -0.7 * fl, 1.0, 0.24, 8, 0.12), oreBlock("oreFeHi", -0.72 * fl, 1.0, 0.27, 0.1, 0.09, 0.08, 99));
  out.push(...[[-0.2, 1.15], [0.05, 1.3], [-0.42, 1.32]].map(([x, y], i) => oreBlock("oreFeDark", x * fl, y, 0, 0.07, 0.06, 0.05, 120 + i)));
  void hr; void rng;
  return out;
}

/** Bas fourneau : tour d'argile à bandes, bouche noire à braises, soufflet de peau, tas de minerai et de charbon, lingots, fumée. 2 × 2. */
function basFourneauMetal(rng: Rng, hr: Rng, fill: number, copper: boolean): Primitive[] {
  const out: Primitive[] = [...ground("earthDark", 0.95, 1, 1, copper ? 111 : 107)];
  const clayR = copper ? "clayCu" : "clay", clayD = copper ? "clayCuDark" : "clayDark";
  const cx = 0, cy = -0.12;
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2, k = 0.1 + 0.03 * rng();
    out.push(rock(i % 2 ? "stone" : "stoneDark", cx + 0.55 * Math.cos(t), cy + 0.55 * Math.sin(t), k * 0.55, k * 1.15, k, k * 0.85, rng, 0.14));
  }
  out.push({ shape: "lathe", sides: 12, role: clayR, pos: [cx, cy, 0.04], profile: [[0.52, 0], [0.44, 0.35], [0.35, 0.78], [0.28, 1.1], [0.34, 1.16], [0.34, 1.22], [0.22, 1.22]] });
  for (const [z, r] of [[0.28, 0.47], [0.58, 0.4], [0.88, 0.32]]) out.push(cyl(clayD, r, 0.06, cx, cy, z, 12));
  // la bouche : l'arc noir et la braise devant
  out.push(box("dark", 0.28, 0.14, 0.32, cx, cy - 0.44, 0.08), box("ember", 0.2, 0.03, 0.12, cx, cy - 0.52, 0.1), box("clayPale", 0.4, 0.06, 0.06, cx, cy - 0.45, 0.4));
  out.push(cyl("ash", 0.18, 0.02, cx, cy - 0.68, 0.0, 10), cyl("ember", 0.1, 0.03, cx, cy - 0.68, 0.02, 8));
  out.push(cyl("fire", 0.07, 0.2, cx, cy - 0.68, 0.04, 6, 0.005), cyl("flame", 0.04, 0.14, cx + 0.03, cy - 0.68, 0.04, 5, 0.003));
  // la braise et la flamme du gueulard
  out.push(cyl("ember", 0.18, 0.025, cx, cy, 1.225, 10), cyl("fire", 0.13, 0.4, cx, cy, 1.23, 7, 0.008), cyl("flame", 0.08, 0.28, cx + 0.04, cy + 0.02, 1.23, 6, 0.005));
  out.push(...smoke(cx + 0.05, cy, 1.55, 4, rng, 0.13));
  // le soufflet de peau à l'ouest, relié par une tuyère d'argile
  out.push(box("plankB", 0.46, 0.24, 0.04, -0.64, 0.3, 0.12, 0.3), box("plankB", 0.46, 0.24, 0.04, -0.64, 0.3, 0.29, 0.3), rock("hide", -0.64, 0.3, 0.18, 0.28, 0.19, 0.09, rng, 0.1, 1));
  out.push(rod([-0.8, 0.4, 0.33], [-0.55, 0.55, 0.4], 0.02, 0.02, "pole", 5), rod([-0.46, 0.2, 0.2], [-0.3, -0.02, 0.2], 0.04, 0.05, "clay", 6));
  // tas de minerai (gris-bleu) et de charbon (noir), au sud
  out.push(...heap(copper ? ["oreCu", "oreCuHi", "malachite"] : ["oreIron", "oreIronHi", "oreIronDark"], 0.45, 0.58, 0.28, 0.18, 8, 0.11, 0.2, rng));
  out.push(...heap(["coal", "coalHi", "coalDark"], -0.3, 0.75, 0.28, 0.18, 8, 0.1, 0.2, rng));
  // les lingots de fer (le tas de sortie) et deux éclats de scorie
  const n = Math.ceil(fill * 5);
  for (let i = 0; i < 5; i++) {
    const rz = (hr() - 0.5) * 0.3;
    if (i < n) out.push(box(copper ? (i % 2 ? "ingotCu" : "ingotCuB") : i % 2 ? "ingot" : "ingotB", 0.3, 0.1, 0.07, 0.62 + (i > 2 ? 0.0 : 0), -0.62 + 0.1 * (i % 3) - 0.0, 0 + 0.07 * Math.floor(i / 3), rz));
  }
  out.push(rock(copper ? "slagGreen" : "slag", 0.35, -0.75, 0.03, 0.1, 0.08, 0.05, rng, 0.2, 0), rock(copper ? "slagGreen" : "slag", 0.82, -0.2, 0.03, 0.12, 0.09, 0.05, rng, 0.2, 0));
  return out;
}
const basFourneau: Piece = (_p, rng, hr, fill) => basFourneauMetal(rng, hr, fill, false);

// ---------- les maisons de rondins ----------

/**
 * A log cabin, built with its ridge along x (gable ends at x = +-hx) then turned if needed.
 * Round logs crossed at the corners, a thick ragged thatch (or grey shingle) roof with tied perches, vertical
 * boards under the gables, a plank door, a window, a stone chimney on the slope.
 * `door`: "gable" puts the door on the +x gable end, "side" on the +y long wall.
 */
function cabin(rng: Rng, v: number, hx: number, hy: number, courses: number, roof: "shingle" | "thatch", door: "gable" | "side", extra: number): Primitive[] {
  const out: Primitive[] = [], r = 0.115;
  const w = logWalls(hx, hy, courses, 11 + extra, r);
  out.push(...w.prims);
  // short eaves: the logs and their crossed ends stay visible from above; only the thatch fringe hangs past the walls
  const top = w.top, H = 0.62 + 0.05 * rng(), z0 = top - 0.04, wid = 2 * hy + 2 * r + 0.06, len = 2 * hx + 2 * r + 0.1, hwRoof = wid / 2 - 0.05;
  out.push(...(roof === "thatch" ? thatchRoof(0, 0, z0, len, wid, H, 3 + v + extra) : shingleRoof(0, 0, z0, len, wid, H, 3 + v + extra)));
  // the gable ends: vertical boards in the triangle under the roof
  const hb = hy + r, Hb = H * (hb / hwRoof);
  for (const s of [-1, 1]) out.push(...gableBoards(s * (hx + r + 0.03), s, top - 0.04, hb, Hb));
  // the plank door (tall, with its frame), a window with its shutter, and a doorstep
  const dh = Math.min(0.9, top - 0.1);
  if (door === "gable") out.push(...plankDoor(hx + r + 0.02, 0, 0.04, [1, 0], 0.5, dh), box("plank", 0.34, 0.8, 0.06, hx + r + 0.17, 0, 0));
  else out.push(...plankDoor(0.2, hy + r + 0.02, 0.04, [0, 1], 0.5, dh), box("plank", 0.8, 0.34, 0.06, 0.2, hy + r + 0.17, 0));
  const wx = door === "gable" ? 0.45 : -0.55, wy = door === "gable" ? hy + r + 0.02 : -hy - r - 0.02;
  out.push(box("dark", 0.34, 0.04, 0.3, wx, wy, 0.42), box("beam", 0.44, 0.07, 0.06, wx, wy + 0.01, 0.72), box("beam", 0.44, 0.07, 0.06, wx, wy + 0.01, 0.37), box("beam", 0.06, 0.07, 0.35, wx - 0.2, wy + 0.01, 0.38), box("beam", 0.06, 0.07, 0.35, wx + 0.2, wy + 0.01, 0.38));
  // the stone chimney on the back slope, a tapering stack of grey stones with a dark mouth
  const cx = -hx * 0.35, cd = hwRoof * 0.42, cz = z0 + H * (1 - cd / hwRoof);
  out.push(box("stone", 0.44, 0.44, 0.78, cx, -cd, cz - 0.1), box("stoneTop", 0.4, 0.04, 0.05, cx, -cd + 0.22, cz + 0.2), box("stoneDark", 0.4, 0.04, 0.05, cx, -cd + 0.22, cz + 0.45), box("stoneDark", 0.52, 0.52, 0.07, cx, -cd, cz + 0.62), box("dark", 0.28, 0.28, 0.02, cx, -cd, cz + 0.69), box("stoneTop", 0.6, 0.12, 0.05, cx, -cd + 0.32, cz - 0.08));
  out.push(...smoke(cx + 0.02, -cd, cz + 0.8, 2, rng, 0.08));
  return out;
}

/**
 * The small cabin, 2 wide (x) x 3 long (y). The ridge runs east-west so the camera, which looks at the south side from above,
 * sees one straw slope with a very short eave, then the whole long log wall with the door and a small window, the crossed log
 * ends at both corners. The house sits in the north of the footprint; a woodpile, a chopping stump and a doorstep fill the south.
 */
const cabaneA: Piece = (_p, rng, _hr, _f, v) => {
  const r = 0.105, hx = 0.8, hy = 0.64, cy0 = -0.3, courses = 8;
  const out: Primitive[] = [...ground("earth", 1.42, 0.7, 1.02, 108)];
  const w = logWallsFull(hx, hy, courses, 21 + v, r), T = w.top;
  const house: Primitive[] = [...w.prims];
  // straw roof: its outer surface meets the south wall plane at the eave, so the south overhang stays very short
  const hwR = hy + r + 0.02, H = hwR * 0.8, len = 2 * hx + 0.2;
  house.push(...strawRoof(0, 0, T - 0.02, len, 2 * hwR, H, 5 + v));
  // the boards under the gables
  const hb = hy + r, Hb = H * (hb / hwR);
  for (const s of [-1, 1]) house.push(...gableBoards(s * (hx + 0.16), s, T - 0.05, hb, Hb));
  // door and window on the long south wall (the logs' outer face is at y = hy + r)
  house.push(...southDoor(-0.36, hy + r, 0.5, 1.02), ...southWindow(0.5, hy + r, 0.9));
  // the chimney of grey stones on the north slope, its foot buried in the straw
  const cd = hwR * 0.42, cz = T - 0.02 + H * (1 - cd / hwR);
  house.push(...stoneChimney(-0.35, -cd, cz - 0.3, H * 0.34 + 0.75, 0.36, 5 + v));
  house.push(...smoke(-0.35, -cd, cz + H * 0.34 + 0.6, 2, rng, 0.06));
  out.push(...moved(house, 0, cy0));
  // the front yard: a doorstep of two split logs, a woodpile with the log ends toward the camera, a stump with an axe
  const fy = cy0 + hy + r, fl = v === 2 ? -1 : 1;
  out.push(...trunk([-0.62, fy + 0.2, 0.06], [-0.1, fy + 0.2, 0.06], 0.07, "log^0", "logCut^0", 7, 2), ...trunk([-0.6, fy + 0.34, 0.04], [-0.08, fy + 0.34, 0.04], 0.05, "logB^0", "logCut^0", 7, 2));
  [[0.48, 0], [0.66, 0], [0.84, 0], [0.57, 1], [0.75, 1], [0.66, 2]].forEach(([x, k], i) => out.push(...trunk([fl * x, fy + 0.2, 0.09 + k * 0.15], [fl * x, fy + 0.62, 0.09 + k * 0.15], 0.085, i % 2 ? "log^0" : "logB^0", "logCut^0", 7, 2)));
  out.push(box("woodDark^0", 0.6, 0.05, 0.04, fl * 0.66, fy + 0.65, 0.0));
  out.push(cyl("log^0", 0.15, 0.24, -fl * 0.62, 1.2, 0, 9, 0.14), cyl("logCut^0", 0.13, 0.012, -fl * 0.62, 1.2, 0.24, 9), rod([-fl * 0.62, 1.2, 0.24], [-fl * 0.5, 1.15, 0.52], 0.022, 0.02, "polePale", 5), box("stoneTop", 0.05, 0.12, 0.1, -fl * 0.5, 1.15, 0.46));
  return out;
};

/** The big cabin: 3 x 3, shingle roof, the door on the south long wall. */
const cabaneB: Piece = (_p, rng, _hr, _f, v) => {
  const out: Primitive[] = [...ground("earth", 1.46, 1, 1, 109), ...cabin(rng, v, 1.2, 0.95, 5, "shingle", "side", 1)];
  out.push(...barrel(-1.25, 1.2, 0.34, 0.14));
  [[1.1, 1.27, 0.08], [1.35, 1.27, 0.08], [1.23, 1.27, 0.24]].forEach(([x, y, z]) => out.push(...trunk([x, y - 0.1, z], [x, y + 0.1, z], 0.08, "log", "logCut", 7, 2)));
  return out;
};

/** Pieces with a front (door, gallery mouth, crank and coil) that must stay on the south, facing the camera, in every variant: their third variant swaps the yard instead. */
const KEEP_FRONT = new Set(["cabane_a", "cordier", "mine_fer"]);

const PIECES: Record<string, Piece> = {
  cordier, charpentier, tailleur, graveur, relais, grenier,
  mine_fer: (_p, rng, hr, fill, v) => mineFer(rng, hr, fill, v),
  mine_charbon: (_p, rng, hr, fill) => mine(rng, hr, fill, "coal"),
  mine_cuivre: (_p, rng, hr, fill) => mine(rng, hr, fill, "copper"),
  bas_fourneau_cuivre: (_p, rng, hr, fill) => basFourneauMetal(rng, hr, fill, true),
  bas_fourneau: basFourneau, cabane_a: cabaneA, cabane_b: cabaneB,
  ...LOT2,
  ...LOT3,
};

/** Le numéro de variante (0 à 2) que cache la graine de la tuile « Piece » du look (voir tileSeed de generate.ts, look.seed = 1). */
export function variantOfSeed(seed: number): number {
  const base = (Math.imul(1, 7919) + (hashName("Piece") % 100000)) | 0, v = Math.round((seed - base) / 104729);
  return v >= 0 && v <= 2 ? v : (seed >>> 0) % 3;
}

/** Les noms des pièces que le kit sait dessiner. */
export const HAMEAU_PIECES = Object.keys(PIECES);

export const hameau: BuildingArchetype = {
  id: "hameau",
  label: "Hamlet: the age 2 buildings (workshops, mines, furnace, granary, relay, log cabins)",
  defaults: HAMEAU_DEFAULTS,
  palette: {
    earth: "#7a6040", earthDark: "#5b4631", spoil: "#5a4a3a", dark: "#17110d", pitDark: "#0d0a08",
    woodB: "#664c31", log: "#5a4630", logB: "#50402c", logC: "#675139", logCut: "#cdb07c", woodDark: "#46362a", woodCut: "#dcc08c",
    wood: "#6e5236", plank: "#7a5f3f", plankB: "#6a5136", plankPale: "#957a52", wall: "#9c7648",
    roofWood: "#8c6a42", roofWoodB: "#7a5a37", thatch: "#a8935c", thatchB: "#8f7b48",
    pole: "#54402b", polePale: "#77624a", rope: "#a18b5f", ropeDark: "#5e4d36", wheel: "#7a5636",
    stone: "#8f908b", stoneTop: "#b4b4ac", stoneDark: "#6b6c68", cut: "#a8a395", cutB: "#989383", cutTop: "#b9b4a6", steel: "#8b9299",
    hide: "#a37a52", hideB: "#8a6240", fibre: "#c9ae62", fibreB: "#b39a4e", wicker: "#c4a05a", wickerDark: "#8d6e34",
    sawdust: "#d9be8a", barkPale: "#b88d5c", barkDark: "#8a6a45",
    paintRed: "#8e4a30", paintOchre: "#b08a46", paintBlue: "#4c6b73", paintCream: "#e2d9c0", paintBlack: "#2a2220",
    clay: "#a37459", clayDark: "#85604a", clayPale: "#bf9d80", ash: "#3a3532", ember: "#ff7a1c", fire: "#ff8a2a", flame: "#ffd76a",
    smoke: "#8d8a86", smokeB: "#a3a09b", ...RUSTIQUE_PALETTE,
    oreIron: "#5d6a78", oreIronHi: "#8795a4", oreIronDark: "#434e5a", coal: "#222226", coalHi: "#3b3b42", coalDark: "#141416",
    ingot: "#7b6c5d", ingotB: "#6b5f54", slag: "#3d3733",
    brick: "#9a5f45", brickB: "#8a5640", brickPale: "#ad7a5c", tar: "#1c1815", water: "#5d6e72", linen: "#d3c79f", linenB: "#bfb184",
    flax: "#b3ac74", flaxB: "#a0985f", flaxFlower: "#7d8aa0", resin: "#c28a3a", resinDark: "#8d6226", pine: "#6f5136", clayWet: "#9d6c4a", clayWetB: "#8d5f40",
    wool: "#cbbf9f", woolDark: "#7a6a52", needle: "#4e5b3b", tarHi: "#3a332d",
    flaxBlue: "#5b82d8", flaxBlueB: "#7ba2ee", flaxLeaf: "#6f9048", flaxLeafB: "#5c7c3c", rope2: "#b89868",
    oreCu: "#b86a3a", oreCuHi: "#dd8f55", oreCuDark: "#7d4a2a", malachite: "#4f9d80", ingotCu: "#d5793a", ingotCuB: "#bd6a30", slagGreen: "#4a6e60", clayCu: "#b0694a", clayCuDark: "#8e523a",
    vialO: "#bf5a30", vialV: "#5aa05a", vialN: "#34343a", vialC: "#dc9650", vialCork: "#b08a55", engrave: "#2a2623",
    soot: "#2a292b", sootHi: "#46444a", gourd: "#c0a463", gourdB: "#a38848", gourdG: "#86924f", mortarStone: "#77746d",
  },
  materials: {
    earth: "soil", earthDark: "soil", spoil: "soil", dark: "plain", pitDark: "plain",
    log: "bark", logB: "bark", logC: "bark", logCut: "wood", woodDark: "wood", woodCut: "wood",
    wood: "wood", woodB: "wood", plank: "wood", plankB: "wood", plankPale: "wood", wall: "wood", roofWood: "wood", roofWoodB: "wood",
    ...RUSTIQUE_MATERIALS, pole: "bark", polePale: "bark", rope: "plain", ropeDark: "plain", wheel: "wood",
    stone: "rock", stoneTop: "rock", stoneDark: "rock", cut: "masonry", cutB: "masonry", cutTop: "masonry", steel: "plain",
    hide: "hide", hideB: "hide", fibre: "thatch", fibreB: "thatch", wicker: "thatch", wickerDark: "thatch",
    sawdust: "plain", barkPale: "bark", barkDark: "bark", clay: "plaster", clayDark: "plaster", clayPale: "plaster",
    ash: "rock", ember: "plain", fire: "fire", flame: "fire", smoke: "plain", smokeB: "plain",
    oreIron: "plain", oreIronHi: "plain", oreIronDark: "plain", coal: "plain", coalHi: "plain", coalDark: "plain", ingot: "plain", ingotB: "plain", slag: "rock",
    brick: "masonry", brickB: "masonry", brickPale: "masonry", tar: "plain", water: "plain", linen: "plain", linenB: "plain",
    flax: "thatch", flaxB: "thatch", resin: "plain", resinDark: "plain", pine: "bark", clayWet: "plain", clayWetB: "plain", wool: "hide", woolDark: "hide", needle: "leaf", tarHi: "plain",
    flaxBlue: "plain", flaxBlueB: "plain", flaxLeaf: "leaf", flaxLeafB: "leaf", rope2: "plain",
    oreCu: "plain", oreCuHi: "plain", oreCuDark: "plain", malachite: "plain", ingotCu: "plain", ingotCuB: "plain", slagGreen: "rock", clayCu: "plaster", clayCuDark: "plaster",
    vialO: "plain", vialV: "plain", vialN: "plain", vialC: "plain", vialCork: "wood", engrave: "plain", soot: "plain", sootHi: "plain", gourd: "thatch", gourdB: "thatch", gourdG: "thatch", mortarStone: "rock",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const name = String(params.piece ?? "cordier");
    const make = PIECES[name] ?? PIECES.cordier;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "remplissage"), 60) / 100);
    const v = variantOfSeed(ctx.seed);
    // the common shading: hollows darker, crests lighter (rustique.ts)
    const prims = shadeHollows(make(params, subRng(ctx.seed, "hameau"), subRng(1, "hameau-tas"), fill, v));
    // trois variantes : le dessin tel quel, son miroir est-ouest, puis son miroir nord-sud (la porte passe au sud)
    if (v === 1) return mirrored(prims, "x");
    // a piece with a front keeps it on the south in every variant (see KEEP_FRONT)
    if (v === 2) return KEEP_FRONT.has(name) ? prims : mirrored(prims, "y");
    return prims;
  },
};

/** Gate 1 of the 3D method: grey volumes only (no colour, no texture). Set to true to photograph the shapes alone. */
const GREY_VOLUMES = false;
if (GREY_VOLUMES) {
  const pal = hameau.palette as Record<string, string>, mat = hameau.materials as Record<string, string>;
  for (const k of Object.keys(pal)) {
    if (/^(earth|earthDark|spoil)$/.test(k) || !/^#[0-9a-f]{6}$/i.test(pal[k])) continue;
    const n = parseInt(pal[k].slice(1), 16), l = Math.round(0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)), g = Math.min(255, Math.round(70 + l * 0.55)).toString(16).padStart(2, "0");
    pal[k] = "#" + g + g + g;
    mat[k] = "plain";
  }
}
