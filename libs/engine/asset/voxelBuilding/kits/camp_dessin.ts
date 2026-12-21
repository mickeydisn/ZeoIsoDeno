/**
 * Le kit « camp_dessin » : les constructions posables de l'âge 1 redessinées d'après les peintures
 * de Gaïlen (totem, pierre plate, feu, réserve de bois, postes). Même emprise, mêmes noms de pièces
 * que le kit « camp » (camp.ts), qui reste en place pour le chantier et les petits objets de décor.
 *   totem         tronc écorcé peint, visages sculptés, crâne à cornes, plumes       2 × 2
 *   slab          la table : grosse dalle épaisse sur quatre pieds de pierre, outils   1 × 1
 * Repère : x vers l'est, y vers le sud, z vers le haut ; l'origine est le centre de l'emprise.
 * Le « devant » des objets (visages du totem, entrée) regarde vers +y, vers la caméra du jeu.
 * Matières : voir wallFx.ts (stripped, paint, skin, dryrock, wicker, soil).
 */
import { alignZ } from "../../voxelEnv/primitives.ts";
import { pick, subRng } from "../../voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bentStick } from "./hut.ts";
import { boulder, earthPatch, flake, roughSlab, tuft, type Rng } from "./dessin_outils.ts";

export const CAMP_DESSIN_DEFAULTS: ParamTree = {
  piece: "totem",
  /** Grosseur générale (1 = normal). */
  scale: 1,
  shade: { faceJitter: 0.05, heightAO: 0.14 },
};

/** Un bâton droit de a à b. */
const stick = (a: Vec3, b: Vec3, r0: number, r1: number, role: string, sides = 6): Primitive => ({
  shape: "frustum", r0, r1, h: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sides, role, pos: a, rot: alignZ([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
});

/** Une ficelle enroulée : un petit manchon autour d'un bâton, entre a et b, un peu plus gros que lui. */
const lashing = (a: Vec3, b: Vec3, r: number, role = "rope"): Primitive => stick(a, b, r, r, role, 7);

// ---------- le totem ----------

/** Rayon du tronc à la hauteur z : un pied évasé, un fût qui s'amincit, un peu de bosses. */
function trunkRadius(z: number, H: number): number {
  const t = z / H;
  const flare = 0.05 * Math.exp(-z * 9);
  return 0.29 - 0.03 * t + flare + 0.006 * Math.sin(z * 17) + 0.004 * Math.sin(z * 41 + 1);
}

/** Une bande de peinture autour du tronc, de z0 à z1, un peu penchée. */
function paintBand(role: string, z0: number, z1: number, H: number, tilt: number, ph: number): Primitive {
  const profile: [number, number][] = [];
  const steps = Math.max(2, Math.round((z1 - z0) / 0.07));
  for (let i = 0; i <= steps; i++) {
    const z = z0 + ((z1 - z0) * i) / steps;
    profile.push([trunkRadius(z, H) + 0.011, z - z0]);
  }
  return { shape: "lathe", profile, sides: 12, role, pos: [0, 0, z0], rot: [tilt, -tilt * 0.6, 0], phase: ph };
}

/** Totem : tronc écorcé et peint, visages en relief empilés, crâne à cornes, bras de cornes à plumes. 2 × 2. */
function totem(p: ParamTree, rng: Rng): Primitive[] {
  const k = pick(p.scale, rng, 1) * 1.16, H = 1.78 * k;
  const out: Primitive[] = [...earthPatch("earth", 0.97, 1, 0.97, 16)];
  const R = (z: number) => trunkRadius(z, H);

  // le tronc : un fût de bois nu, usé, fendu (matière stripped), les anneaux un peu inégaux
  const profile: [number, number][] = [];
  const rings = 30;
  for (let i = 0; i <= rings; i++) {
    const z = (H * i) / rings;
    profile.push([R(z) * (1 + (rng() - 0.5) * 0.05), z]);
  }
  out.push({ shape: "lathe", profile, sides: 12, role: "wood", pos: [0, 0, 0], phase: 0.2 });
  // the sawn top: pale wood with growth rings, a few splits and a rough, slightly tilted edge
  out.push({ ...roughSlab("woodTop", 0, 0, H - 0.01, H + 0.03, R(H) * 0.98, R(H) * 0.98, rng, 11, 0.3, 0.02), pos: [0, 0, 0] });
  const zt = H + 0.034;
  for (let i = 0; i < 5; i++) {
    const rr = R(H) * (0.9 - 0.17 * i);
    out.push({ shape: "frustum", r0: rr, r1: rr, h: 0.003, sides: 12, role: i % 2 === 0 ? "woodRing" : "woodTop", pos: [rng() * 0.012, rng() * 0.012, zt + 0.0015 * i] });
  }
  for (let i = 0; i < 4; i++) {
    const a = rng() * 6.28, l = R(H) * (0.5 + 0.4 * rng());
    out.push({ shape: "box", size: [l, 0.012, 0.004], role: "woodDark", pos: [Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, zt + 0.009], rot: [0, 0, a] });
  }
  out.push({ shape: "frustum", r0: 0.035, r1: 0.035, h: 0.004, sides: 7, role: "woodDark", pos: [0.02, -0.01, zt + 0.012] });

  // la peinture : des anneaux de couleur sur le tronc, les bords un peu de travers
  const band = (role: string, z0: number, z1: number, tilt = 0.035) => out.push(paintBand(role, z0 * k, z1 * k, H, tilt * (rng() > 0.5 ? 1 : -1), rng() * 3));
  band("paintRed", 0.27, 0.56);
  band("paintBlue", 0.56, 0.62);
  band("paintRed", 0.62, 1.1);
  band("paintBlue", 1.1, 1.17);
  band("paintRed", 1.17, 1.49);
  band("paintBlue", 1.49, 1.61);
  band("paintBlack", 1.61, 1.64, 0.02);
  // quelques filets noirs et crème
  band("paintBlack", 0.255, 0.28, 0.03);
  band("paintCream", 0.6, 0.625, 0.02);

  // devant = +y : le relief des visages est posé sur le tronc à la hauteur z (y = rayon du tronc)
  const fy = (z: number) => R(z * k) - 0.012;
  const at = (x: number, z: number, dy = 0): Vec3 => [x, fy(z) + dy, z * k];

  // --- le grand visage (z 0.66 à 1.08) ---
  const zf = 0.9;
  // le front rouge sombre et la ligne des sourcils, un trait noir en dessous
  out.push({ shape: "frustum", r0: 0.034, r1: 0.03, h: 0.46, sides: 6, role: "paintBlack", pos: at(-0.23, zf + 0.15, 0.025), rot: [0, Math.PI / 2, 0.0] });
  for (const s of [-1, 1]) {
    out.push({ shape: "frustum", r0: 0.036, r1: 0.026, h: 0.24, sides: 6, role: "paintBlack", pos: at(s * 0.01, zf + 0.153 + (s < 0 ? 0 : 0), 0.045), rot: [0, s * (Math.PI / 2 + 0.28), 0] });
    // l'œil : orbite creuse sombre, paupière claire en amande, pupille noire
    out.push({ shape: "blob", detail: 1, role: "paintBlack", jitter: 0.04, seed: 3, pos: at(s * 0.105, zf + 0.06, 0.012), scale: [0.1, 0.05, 0.07] });
    out.push({ shape: "blob", detail: 1, role: "paintCream", jitter: 0.04, seed: 5, pos: at(s * 0.105, zf + 0.06, 0.034), scale: [0.076, 0.022, 0.044], rot: [0, 0, -s * 0.25] });
    out.push({ shape: "blob", detail: 0, role: "paintBlack", jitter: 0.0, pos: at(s * 0.098, zf + 0.06, 0.05), scale: [0.026, 0.016, 0.028] });
    // la joue claire sous l'œil
    out.push({ shape: "blob", detail: 1, role: "paintCream", jitter: 0.06, seed: 9, pos: at(s * 0.14, zf - 0.075, 0.016), scale: [0.075, 0.028, 0.05], rot: [0, 0, s * 0.35] });
  }
  // le nez : un coin épais qui sort du tronc, crème, un côté plus sombre
  out.push({ shape: "frustum", r0: 0.085, r1: 0.02, h: 0.16, sides: 4, role: "paintCream", pos: at(0, zf - 0.015, -0.01), rot: [Math.PI / 2 + 0.55, 0, 0.0], phase: Math.PI / 4 });
  out.push({ shape: "blob", detail: 0, role: "paintRed", jitter: 0.1, seed: 4, pos: at(0, zf - 0.065, 0.11), scale: [0.06, 0.03, 0.022] });
  // la bouche : lèvres rouges épaisses, ouverture noire, deux rangées de dents
  out.push({ shape: "blob", detail: 1, role: "paintRed", jitter: 0.05, seed: 6, pos: at(0, zf - 0.205, 0.015), scale: [0.17, 0.05, 0.085] });
  out.push({ shape: "blob", detail: 1, role: "paintBlack", jitter: 0.03, seed: 7, pos: at(0, zf - 0.205, 0.04), scale: [0.14, 0.034, 0.056] });
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.035;
    out.push({ shape: "box", size: [0.032, 0.024, 0.036], role: "paintCream", pos: at(x, zf - 0.186, 0.052), rot: [0, 0, (rng() - 0.5) * 0.2] });
    if (i > 0 && i < 6) out.push({ shape: "box", size: [0.024, 0.014, 0.026], role: "paintCream", pos: at(x + 0.012, zf - 0.246, 0.052), rot: [0, 0, (rng() - 0.5) * 0.2] });
  }
  // le menton qui finit en pointe rouge
  out.push({ shape: "blob", detail: 0, role: "paintRed", jitter: 0.1, seed: 8, pos: at(0, zf - 0.285, 0.02), scale: [0.07, 0.026, 0.05] });

  // --- le visage du haut (z 1.18 à 1.48) : deux grands yeux ovales cernés de crème ---
  const zu = 1.32;
  for (const s of [-1, 1]) {
    out.push({ shape: "blob", detail: 1, role: "paintCream", jitter: 0.05, seed: 11, pos: at(s * 0.13, zu, 0.01), scale: [0.108, 0.03, 0.085], rot: [0, 0, s * 0.2] });
    out.push({ shape: "blob", detail: 1, role: "paintRed", jitter: 0.05, seed: 12, pos: at(s * 0.13, zu, 0.03), scale: [0.085, 0.026, 0.062], rot: [0, 0, s * 0.2] });
    out.push({ shape: "blob", detail: 0, role: "paintBlack", jitter: 0.0, pos: at(s * 0.125, zu - 0.004, 0.048), scale: [0.034, 0.016, 0.034] });
  }
  out.push({ shape: "frustum", r0: 0.042, r1: 0.014, h: 0.09, sides: 4, role: "paintCream", pos: at(0, zu + 0.04, -0.005), rot: [Math.PI / 2 + 0.2, 0, 0], phase: Math.PI / 4 });
  // un trait noir en chevron au-dessus des yeux
  for (const s of [-1, 1]) out.push({ shape: "frustum", r0: 0.02, r1: 0.016, h: 0.2, sides: 5, role: "paintBlack", pos: at(s * 0.0, zu + 0.2, 0.025), rot: [0, s * (Math.PI / 2 + 0.2), 0] });

  // --- le bas du tronc (z 0.27 à 0.56) : la pointe rouge cernée de crème et deux arcs ---
  const zb = 0.5;
  const tip = (grow: number, role: string, dy: number): Primitive => ({
    shape: "hull", role,
    planes: [[1, 0, -0.62, -0.62 * (zb * k - 0.2 - grow)], [-1, 0, -0.62, -0.62 * (zb * k - 0.2 - grow)], [0, 1, 0, fy(zb) + dy], [0, -1, 0, -(fy(zb) - 0.07)], [0, 0, 1, (zb + 0.04) * k + grow], [0, 0, -1, -(zb - 0.22) * k + grow * 0.2]],
  });
  out.push(tip(0.025, "paintCream", 0.012), tip(0.0, "paintRed", 0.028));
  for (const s of [-1, 1]) out.push({ shape: "blob", detail: 1, role: "paintCream", jitter: 0.08, seed: 13, pos: at(s * 0.17, 0.55, 0.01), scale: [0.075, 0.022, 0.032], rot: [0, 0, s * 0.45] });

  // --- les lanières autour du tronc, aux jointures des zones ---
  for (const z of [0.585, 1.135, 1.55]) out.push({ shape: "lathe", profile: [[R(z * k) + 0.016, 0], [R(z * k) + 0.02, 0.024], [R(z * k) + 0.016, 0.048]], sides: 11, role: "rope", pos: [0, 0, z * k], phase: 0.5 });

  // --- le crâne à cornes, devant, tout en haut ---
  const zs = 1.5 * k, ys = R(1.5) + 0.045;
  out.push({ shape: "blob", detail: 1, role: "skull", jitter: 0.07, seed: 21, pos: [0, ys, zs + 0.24], scale: [0.17, 0.085, 0.14], rot: [0.28, 0, 0] });
  out.push({ shape: "frustum", r0: 0.1, r1: 0.04, h: 0.24, sides: 6, role: "skull", pos: [0, ys + 0.035, zs + 0.18], rot: [Math.PI + 0.55, 0, 0], phase: 0.5 });
  out.push({ shape: "blob", detail: 0, role: "paintBlack", jitter: 0.05, seed: 22, pos: [-0.075, ys + 0.062, zs + 0.27], scale: [0.04, 0.028, 0.036] });
  out.push({ shape: "blob", detail: 0, role: "paintBlack", jitter: 0.05, seed: 23, pos: [0.075, ys + 0.062, zs + 0.27], scale: [0.04, 0.028, 0.036] });
  out.push({ shape: "blob", detail: 0, role: "paintBlack", jitter: 0.05, seed: 24, pos: [-0.018, ys + 0.1, zs + 0.06], scale: [0.016, 0.012, 0.022] });
  out.push({ shape: "blob", detail: 0, role: "paintBlack", jitter: 0.05, seed: 25, pos: [0.018, ys + 0.1, zs + 0.06], scale: [0.016, 0.012, 0.022] });

  // --- deux grandes cornes en haut, qui sortent du tronc et se recourbent ---
  for (const s of [-1, 1]) {
    out.push(...bentStick([s * 0.18, 0.0, H - 0.1], [s * 0.4, 0.0, H - 0.18], [s * 0.52, 0.02, H + 0.2], 0.062, 0.008, "horn", 7));
  }
  // --- les deux bras : des cornes enveloppées de bandes, plumes et lanières qui pendent ---
  const az = 1.36 * k;
  for (const s of [-1, 1]) {
    const base: Vec3 = [s * 0.2, 0.0, az + 0.05], mid: Vec3 = [s * 0.5, 0.0, az + 0.0], tipP: Vec3 = [s * 0.8, 0.0, az + 0.26];
    out.push(...bentStick(base, mid, tipP, 0.07, 0.01, "horn", 8));
    // les bandes de peinture sur la base du bras
    out.push(stick([s * 0.2, 0, az + 0.05], [s * 0.3, 0, az + 0.04], 0.082, 0.078, "paintRed", 8));
    out.push(stick([s * 0.3, 0, az + 0.04], [s * 0.34, 0, az + 0.035], 0.083, 0.08, "paintCream", 8));
    out.push(stick([s * 0.34, 0, az + 0.035], [s * 0.4, 0, az + 0.03], 0.08, 0.074, "paintBlue", 8));
    out.push(stick([s * 0.4, 0, az + 0.03], [s * 0.43, 0, az + 0.028], 0.078, 0.076, "rope", 8));
    // les plumes : de longues lames pointues qui pendent d'une lanière, crème avec un bord rouge, un peu de travers
    for (let i = 0; i < 3; i++) {
      const x = s * (0.46 + 0.05 * i), len = 0.48 + 0.1 * rng() - 0.04 * i, sway = (rng() - 0.5) * 0.18 + s * 0.05 * i;
      out.push({ shape: "frustum", r0: 0.056, r1: 0.004, h: len, sides: 4, role: i === 1 ? "plumeRed" : "plume", pos: [x, 0.02 + 0.012 * i, az - 0.05], rot: [Math.PI + 0.05, sway, 0], scale: [1, 0.3, 1], phase: Math.PI / 4 });
      out.push({ shape: "frustum", r0: 0.036, r1: 0.003, h: len * 0.7, sides: 4, role: i === 1 ? "plume" : "plumeRed", pos: [x + sway * 0.04, 0.03 + 0.012 * i, az - 0.06], rot: [Math.PI + 0.05, sway, 0], scale: [1, 0.32, 1], phase: Math.PI / 4 });
    }
    out.push(stick([s * 0.47, 0.0, az - 0.04], [s * 0.46, 0.01, az - 0.26], 0.007, 0.007, "rope", 4));
  }

  // --- au pied : un peu d'herbe sèche, des cailloux ---
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.5, d = 0.3 + 0.07 * rng();
    out.push(...tuft(d * Math.cos(a), d * Math.sin(a), rng, 7, 0.14));
  }
  for (let i = 0; i < 3; i++) {
    const a = rng() * 6.28, d = 0.45 + 0.2 * rng();
    out.push(boulder("stoneDark", d * Math.cos(a), d * Math.sin(a), 0.01, 0.06 + 0.03 * rng(), 0.05 + 0.03 * rng(), 0.04, rng, 8));
  }
  return out;
}

// ---------- la table (pierre plate) ----------

type Plane4 = [number, number, number, number];

/** A stone block with straight, slightly leaning sides: half sizes (hx, hy), from z0 to z1, the top a little tilted. */
function stoneBlock(role: string, x: number, y: number, z0: number, z1: number, hx: number, hy: number, rng: Rng, lean = 0.12, tilt = 0.04, rot = 0): Primitive {
  const j = () => 0.9 + 0.2 * rng(), pl: Plane4[] = [];
  const lx = (rng() - 0.5) * lean, ly = (rng() - 0.5) * lean;
  pl.push([1, 0, lx, hx * j()], [-1, 0, -lx, hx * j()], [0, 1, ly, hy * j()], [0, -1, -ly, hy * j()]);
  // chamfered corners, unequal: a hewn edge, not a sawn one
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) pl.push([a * 0.7, b * 0.7, 0, (hx + hy) * 0.5 * (0.98 + 0.18 * rng())]);
  pl.push([(rng() - 0.5) * tilt, (rng() - 0.5) * tilt, 1, z1], [(rng() - 0.5) * 0.06, (rng() - 0.5) * 0.06, -1, -z0]);
  return { shape: "hull", planes: pl, role, pos: [x, y, 0], rot: [0, 0, rot] };
}

/** Table: a thick grey-brown slab with hewn edges on four stone legs, flints, a hammer stone, a basket. 1 x 1. */
function slab(p: ParamTree, rng: Rng): Primitive[] {
  const k = pick(p.scale, rng, 1), HX = 0.46 * k, HY = 0.31 * k, rot = (rng() - 0.5) * 0.1, ZB = 0.36, ZT = 0.5;
  const out: Primitive[] = [...earthPatch("earth", 0.5, 1, 0.95, 21, 0.9)];
  // the four legs: unequal blocks, a little crooked, in the colour of the rock under the moss
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const h = ZB + 0.03;
    out.push(stoneBlock("legStone", sx * (HX - 0.09) + (rng() - 0.5) * 0.03, sy * (HY - 0.045) + (rng() - 0.5) * 0.03, 0, h, 0.078 + 0.02 * rng(), 0.07 + 0.018 * rng(), rng, 0.2, 0.05, (rng() - 0.5) * 0.5));
    // a small wedge stone at the foot
    out.push(boulder("stoneDark", sx * (HX - 0.12) + sx * 0.07, sy * (HY - 0.07) + sy * 0.05, 0, 0.035, 0.03, 0.03, rng, 8));
  }
  // the slab itself: a thick, hewn block (side face), with a paler worked top and a darker layer line
  out.push({ ...stoneBlock("slab", 0, 0, ZB, ZT, HX, HY, rng, 0.04, 0.03), rot: [0, 0, rot] });
  out.push({ ...stoneBlock("slabTop", 0.005, 0, ZT - 0.012, ZT + 0.014, HX * 0.955, HY * 0.93, rng, 0.02, 0.025), rot: [0, 0, rot] });
  // chips knocked off the edge, a lip along the front
  out.push({ ...stoneBlock("slabDark", 0.02, HY * 0.97, ZB + 0.025, ZB + 0.052, HX * 0.82, 0.022, rng, 0.02, 0.01), rot: [0, 0, rot] });
  // moss and lichen on the top and the edge
  for (let i = 0; i < 5; i++) {
    const x = (rng() - 0.5) * HX * 1.6, y = (rng() - 0.5) * HY * 1.5;
    out.push({ shape: "blob", detail: 0, role: i % 2 ? "lichen" : "moss", jitter: 0.25, seed: Math.floor(rng() * 999), pos: [x, y, ZT + 0.012], rot: [0, 0, rng() * 6], scale: [0.03 + 0.03 * rng(), 0.022 + 0.02 * rng(), 0.006] });
  }
  for (let i = 0; i < 3; i++) out.push({ shape: "blob", detail: 0, role: "moss", jitter: 0.25, seed: i * 7 + 2, pos: [(rng() - 0.5) * HX * 1.5, HY * 0.99, ZB + 0.01 + 0.03 * rng()], rot: [0, 0, rng() * 6], scale: [0.04 + 0.03 * rng(), 0.012, 0.018] });

  // on the slab: the big flint core (cool blue-grey), an ochre stone, pebbles, flakes, the hammer
  const top = ZT + 0.012;
  out.push({ ...boulder("flint", -0.04, 0.0, top, 0.16, 0.065, 0.04, rng, 9), rot: [0, 0, 0.35] });
  out.push({ ...boulder("flintPale", -0.04, 0.0, top + 0.03, 0.105, 0.04, 0.016, rng, 8), rot: [0, 0, 0.35] });
  out.push({ ...boulder("ochre", -0.31, 0.02, top, 0.095, 0.07, 0.045, rng, 8), rot: [0, 0, -0.5] });
  for (const [x, y, s] of [[0.0, 0.1, 0.034], [-0.12, 0.13, 0.028], [-0.2, -0.12, 0.026], [0.1, 0.11, 0.022], [0.17, -0.02, 0.02]]) {
    out.push(boulder(s > 0.03 ? "stoneDark" : "pebble", x, y, top, s * 1.1, s, s * 0.6, rng, 8));
  }
  for (let i = 0; i < 6; i++) out.push(flake(i % 2 ? "flintPale" : "flint", 0.12 + 0.2 * rng(), -0.12 + 0.2 * rng(), top, 0.035 + 0.03 * rng(), rng));
  // the hammer: a grey stone head lashed to a bent wooden handle
  const hb: Vec3 = [0.16, -0.12, top + 0.06], he: Vec3 = [0.4, 0.08, top + 0.04];
  out.push(stick(hb, he, 0.03, 0.024, "handle", 6));
  out.push({ shape: "hull", role: "hammerHead", pos: [0.15, -0.13, top + 0.06], rot: [0, 0, 0.8], planes: [[1, 0, 0, 0.09], [-1, 0, 0, 0.09], [0, 1, 0, 0.05], [0, -1, 0, 0.05], [0, 0, 1, 0.05], [0, 0, -1, 0.05], [1, 1, 1, 0.14], [-1, -1, 1, 0.14]] });
  out.push(lashing([0.2, -0.1, top + 0.06], [0.24, -0.06, top + 0.058], 0.036, "rope"));

  // beside the table: a small wicker basket with flints in it, chips and a few tufts on the ground
  const bx = -0.32, by = 0.33, prof: [number, number][] = [[0.07, 0], [0.095, 0.05], [0.105, 0.1], [0.098, 0.135], [0.088, 0.14]];
  out.push({ shape: "lathe", profile: prof, sides: 9, role: "wicker", pos: [bx, by, 0], phase: 0.3 });
  out.push({ shape: "frustum", r0: 0.088, r1: 0.088, h: 0.008, sides: 9, role: "wickerDark", pos: [bx, by, 0.1] });
  for (let i = 0; i < 4; i++) out.push(boulder(i % 2 ? "flint" : "flintPale", bx + (rng() - 0.5) * 0.08, by + (rng() - 0.5) * 0.08, 0.125, 0.034, 0.03, 0.026, rng, 8));
  for (let i = 0; i < 7; i++) {
    const a = rng() * 6.28, d = 0.22 + 0.2 * rng();
    out.push(boulder(i % 3 ? "slabDark" : "pebble", 0.95 * d * Math.cos(a), 0.95 * d * Math.sin(a), 0.004, 0.026 + 0.022 * rng(), 0.022 + 0.016 * rng(), 0.018, rng, 7));
  }
  for (let i = 0; i < 5; i++) out.push(flake(i % 2 ? "flintPale" : "slabDark", -0.4 + 0.8 * rng(), 0.3 + 0.1 * rng(), 0.004, 0.04 + 0.03 * rng(), rng));
  for (const [x, y] of [[0.36, 0.38], [-0.38, -0.36], [0.38, -0.38]]) out.push(...tuft(x, y, rng, 6, 0.12));
  return out;
}

const PIECES: Record<string, (p: ParamTree, rng: Rng) => Primitive[]> = { totem, slab };

/** Les noms des pièces que le kit sait dessiner. */
export const CAMP_DESSIN_PIECES = Object.keys(PIECES);

export const campDessin: BuildingArchetype = {
  id: "camp_dessin",
  label: "Camp, painted look: the age 1 buildings drawn after the paintings (totem, slab, fire, wood pile, posts)",
  defaults: CAMP_DESSIN_DEFAULTS,
  palette: {
    earth: "#6e5233",
    wood: "#6e5842", woodCut: "#8f7550", woodRing: "#a8895a", woodDark: "#5e4730", log: "#6f5538", logCut: "#d8b983",
    paintRed: "#7d3c29", paintCream: "#b3a78c", paintBlack: "#231c19", paintBlue: "#5b7172",
    bone: "#8c826a", skull: "#a89a70", horn: "#a89870", woodTop: "#b3945f", plume: "#b8ae94", plumeRed: "#84402f", rope: "#c9ad7c",
    grass: "#8e8a4c", stoneDark: "#6a6b66",
    slab: "#5f5d58", slabTop: "#7d7b72", slabDark: "#47443f", legStone: "#4f4e4b", moss: "#6f7a3c", lichen: "#b2a55e",
    flint: "#3f4c58", flintPale: "#6c7b86", ochre: "#9a6f3e", pebble: "#7a7266", handle: "#7a5233", hammerHead: "#6f716c",
    wicker: "#8a6a3c", wickerDark: "#5e4528",
  },
  materials: {
    earth: "soil", wood: "stripped", woodCut: "stripped", woodRing: "plain", woodDark: "plain", log: "stripped", logCut: "wood",
    paintRed: "paint", paintCream: "paint", paintBlack: "paint", paintBlue: "paint",
    bone: "bone", skull: "skin", horn: "bone", woodTop: "plain", plume: "skin", plumeRed: "skin", rope: "plain", grass: "leaf", stoneDark: "dryrock",
    slab: "dryrock", slabTop: "dryrock", slabDark: "dryrock", legStone: "dryrock", moss: "leaf", lichen: "leaf",
    flint: "dryrock", flintPale: "dryrock", ochre: "dryrock", pebble: "dryrock", handle: "stripped", hammerHead: "dryrock",
    wicker: "wicker", wickerDark: "wicker",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const name = String(params.piece ?? "totem");
    const make = PIECES[name] ?? PIECES.totem;
    return make(params, subRng(ctx.seed, "camp_dessin"));
  },
};

