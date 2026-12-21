/**
 * Personnages « arrondis » de la refonte visuelle : l'Astronaute (le joueur) et
 * les habitants médiévaux (Colon, Mineur, Porteur, Bâtisseuse).
 *
 * Même squelette, mêmes articulations et mêmes animations que le rigger de papa.
 * Seules changent les PIÈCES attachées aux articulations : au lieu de boîtes,
 * des formes de révolution (capsules effilées, dômes, ovales) et un peu de
 * proportions (tête plus petite, épaules plus étroites, membres plus fins),
 * obtenues en déplaçant quelques articulations (`FOLK_SKELETON`).
 *
 * Ce fichier ne contient que de la géométrie. `species.ts` l'appelle quand une
 * espèce a `body: "folk"`, et remet tout en place quand on change d'espèce.
 */

// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

import { roundedBox } from "./partStyle.ts";
import type { Vec3 } from "./types.ts";

type Pt = [number, number];

/** Les métiers/personnages que ce fichier sait habiller. */
export type FolkJob = "astronaut" | "colon" | "miner" | "porter" | "builder";

/** Ce que `species.ts` met à disposition pour ajouter des pièces. */
export interface FolkCtx {
  joints: Record<string, THREE.Group>;
  /** Ajoute une pièce à un joint (ou à un groupe-outil) ; `role` = clé de la palette. */
  add(
    parent: THREE.Object3D,
    role: string,
    geo: THREE.BufferGeometry,
    x?: number,
    y?: number,
    z?: number,
  ): THREE.Mesh;
  /** Un groupe vide accroché à un joint, pour poser un outil incliné. */
  group(parent: THREE.Object3D, p: Vec3, r?: Vec3): THREE.Group;
}

// ─────────────────────────── squelette ───────────────────────────

/**
 * Positions de base des articulations (par rapport à leur parent) : jambes et
 * bras un peu plus longs, épaules plus étroites, cheveux collés à la nouvelle
 * tête. Les presets de papa lisent ces positions au moment de poser : toutes
 * les animations suivent.
 */
export const FOLK_SKELETON: Record<string, Vec3> = {
  hpL: [-1.25, 0, 0],
  hpR: [1.25, 0, 0],
  knL: [0, -2.9, 0],
  knR: [0, -2.9, 0],
  anL: [0, -2.7, 0],
  anR: [0, -2.7, 0],
  clavL: [-1.6, 2.3, 0],
  clavR: [1.6, 2.3, 0],
  shL: [-1.1, 0, 0],
  shR: [1.1, 0, 0],
  elL: [0, -2.9, 0],
  elR: [0, -2.9, 0],
  wrL: [0, -2.5, 0],
  wrR: [0, -2.5, 0],
  hairF: [0, 3.55, 1.35],
  hairB: [0, 3.3, -1.6],
};

/** L'astronaute porte une combinaison épaisse : un peu plus large. */
export const ASTRO_SKELETON: Record<string, Vec3> = {
  ...FOLK_SKELETON,
  hpL: [-1.3, -0.2, 0],
  hpR: [1.3, -0.2, 0],
  knL: [0, -3.7, 0],
  knR: [0, -3.7, 0],
  anL: [0, -3.5, 0],
  anR: [0, -3.5, 0],
  clavL: [-1.7, 2.4, 0],
  clavR: [1.7, 2.4, 0],
  shL: [-1.15, 0, 0],
  shR: [1.15, 0, 0],
  elL: [0, -3.1, 0],
  elR: [0, -3.1, 0],
  wrL: [0, -2.8, 0],
  wrR: [0, -2.8, 0],
};

// ─────────────────────────── géométrie ───────────────────────────

/** Une pièce avant fusion : géométrie, position, rotation (radians). */
interface Piece {
  g: THREE.BufferGeometry;
  p?: Vec3;
  r?: Vec3;
}
const P = (g: THREE.BufferGeometry, p: Vec3 = [0, 0, 0], r: Vec3 = [0, 0, 0]): Piece => ({ g, p, r });

/**
 * Fusionne plusieurs pièces en UN seul maillage (moins d'appels de dessin).
 * `parameters` donne la boîte englobante : l'éditeur du rigger la lit pour ses
 * rendus (il verra donc ces pièces comme des boîtes).
 */
export function merge(pieces: Piece[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1), t = new THREE.Vector3(), v = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  for (const { g, p = [0, 0, 0], r = [0, 0, 0] } of pieces) {
    m.compose(t.set(p[0], p[1], p[2]), q.setFromEuler(e.set(r[0], r[1], r[2])), one);
    nm.getNormalMatrix(m);
    const A = g.attributes.position, N = g.attributes.normal, base = pos.length / 3;
    for (let i = 0; i < A.count; i++) {
      v.fromBufferAttribute(A, i).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      nor.push(v.x, v.y, v.z);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    else for (let i = 0; i < A.count; i++) idx.push(base + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  out.computeBoundingBox();
  const b = out.boundingBox!;
  (out as unknown as { parameters: object }).parameters = {
    width: b.max.x - b.min.x,
    height: b.max.y - b.min.y,
    depth: b.max.z - b.min.z,
  };
  return out;
}

/** Pièce de révolution autour de Y ; profil (rayon, hauteur) du bas vers le haut. */
function lathe(profile: Pt[], zScale = 1, seg = 12): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (zScale !== 1) g.scale(1, 1, zScale);
  return g;
}

/**
 * Membre effilé aux deux bouts arrondis : le haut (rayon r0) est centré sur
 * l'articulation, le bas (rayon r1) à `len` en dessous. Deux membres qui se
 * suivent se rejoignent par deux demi-sphères de même rayon : pas de trou quand
 * le coude ou le genou plie.
 */
function limb(r0: number, r1: number, len: number, zScale = 1, seg = 10): THREE.BufferGeometry {
  const pts: Pt[] = [];
  for (let k = 0; k <= 3; k++) {
    const a = (k / 3) * (Math.PI / 2);
    pts.push([r1 * Math.sin(a), -len - r1 * Math.cos(a)]);
  }
  for (let k = 0; k <= 3; k++) {
    const a = (k / 3) * (Math.PI / 2);
    pts.push([r0 * Math.cos(a), r0 * Math.sin(a)]);
  }
  return lathe(pts, zScale, seg);
}

/** Ellipsoïde de demi-axes (rx, ry, rz). */
function ball(rx: number, ry: number, rz: number, seg = 10): THREE.BufferGeometry {
  return new THREE.SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.7))).scale(rx, ry, rz);
}

/** Dôme plein (rayon R, hauteur H), base en y = 0 : bonnets, casques. */
function dome(R: number, H: number, seg = 12): THREE.BufferGeometry {
  const pts: Pt[] = [[0.001, 0], [R, 0]];
  for (let k = 1; k <= 5; k++) {
    const a = (k / 5) * (Math.PI / 2);
    pts.push([R * Math.cos(a), H * Math.sin(a)]);
  }
  return lathe(pts, 1, seg);
}

/** Anneau horizontal (tore) de rayon R et d'épaisseur t. */
function ring(R: number, t: number, seg = 12, zScale = 1): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(R, t, 5, seg).rotateX(Math.PI / 2);
  if (zScale !== 1) g.scale(1, 1, zScale);
  return g;
}

/** Cylindre dont l'axe est Y (ou X si `alongX`). */
function tube(r0: number, r1: number, h: number, alongX = false, seg = 8): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg);
  return alongX ? g.rotateZ(-Math.PI / 2) : g;
}

/** Tête en forme d'œuf : menton plus étroit que le crâne. */
function headShape(cy: number, rx: number, ry: number): THREE.BufferGeometry {
  const pts: Pt[] = [];
  const n = 11;
  for (let k = 0; k <= n; k++) {
    const phi = -Math.PI / 2 + (k / n) * Math.PI;
    const s = Math.sin(phi);
    pts.push([Math.max(0.001, rx * Math.cos(phi) * (1 - 0.14 * Math.max(0, -s))), cy + ry * s]);
  }
  return lathe(pts, 1, 14);
}

/** Calotte (hotte, casque) de la tête, ouverte devant sur le visage. */
function shellWithWindow(rx: number, ry: number, rz: number, topEnd: number, bottom: number): THREE.BufferGeometry {
  const gap = 0.95; // demi-largeur de l'ouverture (radians autour de l'axe avant)
  const top = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, topEnd).scale(rx, ry, rz);
  const band = new THREE.SphereGeometry(1, 16, 5, Math.PI / 2 + gap, Math.PI * 2 - 2 * gap, topEnd, bottom - topEnd)
    .scale(rx, ry, rz);
  return merge([P(top), P(band)]);
}

// ─────────────────────────── corps commun ───────────────────────────

/**
 * Le corps de base : torse ovale, cou, tête, visage, membres.
 * `puff` grossit torse et membres (combinaison d'astronaute).
 * `tint` donne les rôles de palette de chaque zone.
 */
interface BodyRoles {
  torso: string;
  arm: string;
  forearm: string;
  hand: string;
  legUp: string;
  legLow: string;
  boot: string;
}

/** Longueurs des membres (bras, avant-bras, cuisse, mollet) : celles du squelette. */
interface Limbs {
  arm: number;
  forearm: number;
  thigh: number;
  calf: number;
}
const FOLK_LIMBS: Limbs = { arm: 2.9, forearm: 2.5, thigh: 2.9, calf: 2.7 };
const ASTRO_LIMBS: Limbs = { arm: 3.1, forearm: 2.8, thigh: 3.7, calf: 3.5 };

/** Un membre de combinaison : le tissu bouffe et se plisse en bourrelets, serré aux deux bouts. */
function sleeve(r0: number, r1: number, len: number, folds: number, seg = 14): THREE.BufferGeometry {
  const pts: Pt[] = [[0.001, -len - r1 * 0.7], [r1 * 0.8, -len - r1 * 0.45]];
  const n = folds * 4;
  for (let i = 0; i <= n; i++) {
    const t = 1 - i / n, base = r1 + (r0 - r1) * (1 - t);
    // plus de plis pres de l'articulation du bas
    const deep = 0.035 + 0.055 * t * t;
    pts.push([base * (1 + 0.1 * Math.sin(Math.PI * t) + deep * Math.cos((i / 4) * Math.PI * 2)), -len * t]);
  }
  for (let k = 1; k <= 3; k++) {
    const a = (k / 3) * (Math.PI / 2);
    pts.push([Math.max(0.001, r0 * Math.cos(a)), r0 * Math.sin(a)]);
  }
  return lathe(pts, 1, seg);
}

function body(c: FolkCtx, puff: number, R: BodyRoles, big: { glove: number; boot: number }, hem: number, len = FOLK_LIMBS, suit = false) {
  const j = c.joints;
  const k = puff;

  // bassin et bas de la tunique (léger évasement)
  c.add(
    j.hips,
    R.torso,
    lathe(
      [[0.001, hem], [2.15 * k, hem], [2.5 * k, hem + 0.3], [2.5 * k, -0.3], [2.15 * k, 0.5], [1.9 * k, 1.0], [0.001, 1.0]],
      0.75,
    ),
  );
  // taille
  c.add(
    j.waist,
    R.torso,
    lathe([[0.001, -0.5], [1.95 * k, -0.5], [1.88 * k, 0.2], [1.85 * k, 0.8], [1.95 * k, 1.6], [2.05 * k, 1.9], [0.001, 1.9]], 0.72),
  );
  // poitrine et épaules (le haut s'effile vers le cou)
  c.add(
    j.chest,
    R.torso,
    lathe(
      [[0.001, -0.7], [2.0 * k, -0.7], [2.15 * k, 0.2], [2.3 * k, 1.2], [2.35 * k, 2.0], [1.9 * k, 2.8], [1.1, 3.25], [0.85, 3.5], [0.001, 3.5]],
      0.66,
    ),
  );
  // cou
  c.add(j.neck, "skin", tube(0.7, 0.75, 1.3, false, 8), 0, 0.25, 0);

  // tête
  c.add(
    j.head,
    "skin",
    merge([
      P(headShape(2.25, 1.95, 2.05)),
      P(ball(0.38, 0.55, 0.3, 8), [-1.88, 2.15, -0.1]),
      P(ball(0.38, 0.55, 0.3, 8), [1.88, 2.15, -0.1]),
    ]),
  );
  // yeux, sourcils, nez, bouche : simples et doux
  c.add(
    j.head,
    "eye",
    merge([
      P(ball(0.2, 0.24, 0.12, 8), [-0.72, 2.28, 1.86], [0, -0.4, 0]),
      P(ball(0.2, 0.24, 0.12, 8), [0.72, 2.28, 1.86], [0, 0.4, 0]),
    ]),
  );
  // le blanc des yeux, autour
  c.add(j.head, "white", merge([
    P(ball(0.37, 0.25, 0.14, 10), [-0.72, 2.28, 1.79], [0, -0.4, 0]),
    P(ball(0.37, 0.25, 0.14, 10), [0.72, 2.28, 1.79], [0, 0.4, 0]),
  ]));
  c.add(j.head, "nose", merge([P(ball(0.27, 0.27, 0.34, 8), [0, 1.8, 1.93]), P(ball(0.17, 0.5, 0.2, 8), [0, 2.1, 1.86], [-0.15, 0, 0])]));
  c.add(j.head, "mouth", new THREE.TorusGeometry(0.55, 0.055, 4, 10, Math.PI * 0.7).rotateZ(Math.PI * 1.15), 0, 1.62, 1.68);

  // bras (gauche = -x, droite = +x)
  for (const s of [-1, 1] as const) {
    const L = s < 0 ? "L" : "R";
    c.add(j[`sh${L}`], R.arm, suit ? sleeve(1.0 * k, 0.78 * k, len.arm, 4) : limb(0.95 * k, 0.8 * k, len.arm, 1, 10));
    c.add(j[`el${L}`], R.forearm, suit ? sleeve(0.78 * k, 0.62 * k, len.forearm, 4) : limb(0.72 * k, 0.55 * k, len.forearm, 1, 10));
    if (!suit) c.add(j[`el${L}`], R.arm, ring(0.78 * k, 0.2, 10), 0, -0.3, 0);
    const g = big.glove;
    c.add(
      j[`wr${L}`],
      R.hand,
      merge([
        ...(suit
          // un gant : paume, quatre doigts un peu repliés
          ? [
            P(ball(0.66 * g, 0.72 * g, 0.44 * g, 10), [0, -0.62, 0]),
            ...[-0.42, -0.14, 0.14, 0.42].map((x) => P(ball(0.16 * g, 0.46 * g, 0.18 * g, 6), [x * g, -1.32 * g, 0.12], [-0.3, 0, 0])),
          ]
          : [P(ball(0.62 * g, 0.9 * g, 0.42 * g, 8), [0, -0.8, 0])]),
        P(ball(0.22 * g, 0.45 * g, 0.22 * g, 6), [-s * 0.62 * g, -0.7, 0.3], [0.3, 0, -s * 0.4]),
      ]),
    );
    // jambes
    c.add(j[`hp${L}`], R.legUp, suit ? sleeve(1.18 * k, 0.92 * k, len.thigh, 4) : limb(1.05 * k, 0.85 * k, len.thigh, 1, 10));
    c.add(j[`kn${L}`], R.legLow, suit ? sleeve(0.92 * k, 0.86 * k, len.calf - 1.2, 3) : limb(0.85 * k, 0.65 * k, len.calf, 1, 10));
    // botte : tige (arrondie, plus large que le mollet) + chaussure ovale
    const b = big.boot;
    if (suit) {
      // grosse botte : tige, trois brides, bout rond, semelle crantée
      c.add(j[`an${L}`], R.boot, merge([
        P(lathe([[0.001, -0.5], [0.92, -0.5], [0.9, 0.3], [0.98, 1.4], [1.08, 2.1], [0.95, 2.25], [0.001, 2.25]], 1.05, 14)),
        P(ball(0.98, 0.85, 1.6, 12), [0, -0.35, 0.65]),
        P(ball(0.8, 0.6, 0.7, 10), [0, -0.45, -0.6]),
      ]));
      c.add(j[`an${L}`], "sole", merge([
        P(tube(1.0, 1.05, 0.34, false, 14), [0, -1.0, 0.75]),
        P(tube(0.82, 0.86, 0.34, false, 12), [0, -1.0, -0.55]),
      ]));
      c.add(j[`an${L}`], "belt", merge([0.55, 1.15, 1.75].map((y) => P(ring(0.96 + y * 0.05, 0.12, 14, 1.05), [0, y, 0]))));
      continue;
    }
    c.add(
      j[`an${L}`],
      R.boot,
      merge([
        P(limb(0.82 * b, 0.72 * b, 1.5, 1, 10), [0, 1.5, 0]),
        P(ring(0.82 * b, 0.17, 10), [0, 1.5, 0]),
      ]),
    );
    c.add(j[`an${L}`], R.boot, ball(0.85 * b, 0.75 * b, 1.55 * b, 10), 0, -0.45 * b, 0.6 * b);
  }
}

/** Cheveux : calotte, mèche devant, masse derrière (les deux suivent les articulations de papa). */
function hair(c: FolkCtx, withBack = true) {
  const j = c.joints;
  const cap = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, 1.5).scale(2.12, 2.2, 2.15).rotateX(-0.45);
  c.add(j.head, "hair", cap, 0, 2.35, -0.05);
  c.add(j.hairF, "hair", ball(1.1, 0.35, 0.45, 8), 0, 0.3, 0.3).rotation.x = 0.35;
  if (withBack) c.add(j.hairB, "hair", ball(1.6, 1.5, 0.9, 8), 0, -1.2, -0.4);
}

/** Sourcils (la couleur des cheveux), posés après le visage. */
function brows(c: FolkCtx) {
  const b = () => new THREE.BoxGeometry(0.72, 0.13, 0.16);
  c.add(
    c.joints.head,
    "hair",
    merge([P(b(), [-0.8, 2.88, 1.66], [0, -0.44, 0.08]), P(b(), [0.8, 2.88, 1.66], [0, 0.44, -0.08])]),
  );
}

/** Ceinture, boucle et petite sacoche. */
function belt(c: FolkCtx, pouch = true, k = 1) {
  const j = c.joints;
  c.add(j.waist, "belt", lathe([[1.9 * k, -0.3], [2.0 * k, -0.3], [2.0 * k, 0.35], [1.9 * k, 0.35]], 0.72));
  c.add(j.waist, "metal", new THREE.BoxGeometry(0.7, 0.6, 0.16), 0, 0.02, 1.47 * k);
  if (pouch) c.add(j.hips, "belt", ball(0.55, 0.65, 0.45, 8), -2.4, -0.2, 0.5);
}

/** Bretelles qui passent sur les épaules (hotte, sac). */
function straps(c: FolkCtx, role: string, k = 1) {
  const j = c.joints;
  const top = () => new THREE.BoxGeometry(0.7, 0.22, 3.5);
  const front = () => new THREE.BoxGeometry(0.7, 2.7, 0.2);
  c.add(
    j.chest,
    role,
    merge([
      P(top(), [-1.5, 3.1 + (k - 1) * 2, -0.1], [0.12, 0, 0.18]),
      P(top(), [1.5, 3.1 + (k - 1) * 2, -0.1], [0.12, 0, -0.18]),
      P(front(), [-1.5, 1.6, 1.22 * k]),
      P(front(), [1.5, 1.6, 1.22 * k]),
    ]),
  );
}

// ─────────────────────────── habillages ───────────────────────────

const ROLES_FOLK: BodyRoles = {
  torso: "tunic",
  arm: "tunic",
  forearm: "skin",
  hand: "skin",
  legUp: "pants",
  legLow: "pants",
  boot: "boot",
};
const ROLES_ASTRO: BodyRoles = {
  torso: "tunic",
  arm: "tunic",
  forearm: "tunic",
  hand: "glove",
  legUp: "pants",
  legLow: "pants",
  boot: "boot",
};

/** Capuche pointue, col et écharpe du Colon. */
function colon(c: FolkCtx) {
  const j = c.joints;
  hair(c, false);
  brows(c);
  const hood = c.add(
    j.head,
    "hat",
    merge([
      P(shellWithWindow(2.4, 2.45, 2.5, 1.06, Math.PI * 0.78), [0, 2.3, -0.15], [-0.12, 0, 0]),
      P(new THREE.ConeGeometry(0.8, 2.2, 8), [0, 4.0, -2.45], [-1.35, 0, 0]),
    ]),
  );
  (hood.material as THREE.Material).side = THREE.DoubleSide;
  c.add(j.chest, "hat", ring(1.35, 0.5, 12, 0.8), 0, 3.3, 0);
  c.add(
    j.chest,
    "accent",
    merge([P(ring(1.0, 0.28, 10), [0, 3.55, 0.1]), P(new THREE.BoxGeometry(0.9, 2.6, 0.25), [0.6, 2.0, 1.3], [0, 0, 0.1])]),
  );
  belt(c);
}

/** Casque de cuir à lampe, barbe et pioche dans le dos du Mineur. */
function miner(c: FolkCtx) {
  const j = c.joints;
  hair(c, false);
  brows(c);
  c.add(
    j.head,
    "hat",
    merge([
      P(dome(2.4, 2.3), [0, 2.9, 0]),
      P(lathe([[2.2, 0], [2.85, 0], [2.9, 0.15], [2.2, 0.28]], 1, 14), [0, 2.85, 0]),
    ]),
  );
  c.add(j.head, "lamp", ball(0.6, 0.6, 0.45, 8), 0, 4.15, 2.3);
  c.add(j.head, "hair", ball(1.5, 0.85, 0.9, 8), 0, 0.5, 1.0);
  belt(c);
  // pioche en travers du dos : manche + tête courbe (deux branches qui descendent)
  const pick = c.group(j.chest, [0, 1.6, -2.1], [0, 0, 0.55]);
  c.add(pick, "prop", tube(0.25, 0.25, 8.4, false, 6));
  c.add(
    pick,
    "metal",
    merge([
      P(new THREE.BoxGeometry(0.8, 0.9, 0.8), [0, 4.2, 0]),
      P(new THREE.CylinderGeometry(0.06, 0.32, 2.2, 6).rotateZ(-Math.PI / 2), [1.5, 4.0, 0], [0, 0, -0.28]),
      P(new THREE.CylinderGeometry(0.06, 0.32, 2.2, 6).rotateZ(Math.PI / 2), [-1.5, 4.0, 0], [0, 0, 0.28]),
    ]),
  );
}

/** Bonnet, hotte en osier avec ses bûches, bretelles : le Porteur. */
function porter(c: FolkCtx) {
  const j = c.joints;
  hair(c, false);
  brows(c);
  c.add(
    j.head,
    "hat",
    merge([P(dome(2.3, 2.4), [0, 2.95, 0], [-0.1, 0, 0]), P(ball(0.7, 0.5, 0.7, 6), [0, 4.9, -1.4])]),
  );
  c.add(j.head, "cloth", ring(2.15, 0.4, 14), 0, 3.0, -0.05);
  belt(c, false);
  straps(c, "belt");
  // la hotte : paroi évasée, ouverte en haut ; sa hauteur dépasse la tête
  const wall: Pt[] = [[0.001, 0], [1.85, 0], [2.0, 0.3], [2.8, 7.0], [2.8, 7.3], [2.55, 7.3], [2.5, 7.0], [1.8, 0.5], [0.001, 0.5]];
  const basket = c.add(j.chest, "wicker", lathe(wall, 0.72, 14), 0, -1.4, -3.5);
  basket.rotation.x = -0.1;
  (basket.material as THREE.Material).side = THREE.DoubleSide;
  c.add(
    j.chest,
    "prop",
    merge([
      P(ring(2.2, 0.16, 14, 0.72), [0, 1.2, -3.5]),
      P(ring(2.55, 0.16, 14, 0.72), [0, 4.6, -3.5]),
    ]),
  );
  // la charge : trois bûches debout et un sac
  c.add(
    j.chest,
    "log",
    merge([
      P(tube(0.55, 0.55, 3.2, false, 8), [-1.0, 6.4, -3.5], [0, 0, 0.08]),
      P(tube(0.55, 0.55, 2.8, false, 8), [0.2, 6.3, -3.2], [0, 0, -0.05]),
      P(tube(0.55, 0.55, 3.0, false, 8), [1.2, 6.4, -3.7], [0, 0, -0.1]),
    ]),
  );
  c.add(j.chest, "cloth", ball(1.4, 1.0, 0.9, 8), 0.2, 6.2, -4.1);
}

/** Foulard, tresse, tablier et marteau : la Bâtisseuse. */
function builder(c: FolkCtx) {
  const j = c.joints;
  hair(c, false);
  brows(c);
  c.add(
    j.head,
    "hat",
    merge([
      P(dome(2.3, 2.1), [0, 3.0, 0], [-0.12, 0, 0]),
      P(ball(0.55, 0.4, 0.5, 6), [-0.5, 3.2, -2.3]),
      P(ball(0.55, 0.4, 0.5, 6), [0.5, 3.2, -2.3]),
    ]),
  );
  c.add(j.hairB, "hair", limb(0.55, 0.4, 3.4, 1, 8), 0, -0.4, -0.9).rotation.x = 0.12;
  c.add(j.hairB, "hair", ball(1.2, 0.9, 0.7, 8), 0, -0.4, -0.5);
  belt(c);
  // tablier : trois bandes ovales devant le ventre (poitrine, taille, bassin)
  const apron = (r: number, h: number, zs: number, y: number) =>
    new THREE.CylinderGeometry(r, r * 1.05, h, 10, 1, true, -1.0, 2.0).scale(1, 1, zs).translate(0, y, 0);
  const ap = [
    c.add(j.chest, "cloth", apron(2.4, 2.6, 0.67, 1.0)),
    c.add(j.hips, "cloth", apron(2.15, 2.4, 0.76, -0.2)),
  ];
  for (const m of ap) (m.material as THREE.Material).side = THREE.DoubleSide;
  // marteau dans la main droite : manche tenu à la poignée, tête de massette en haut
  const hammer = c.group(j.wrR, [0, -0.8, 0], [0.9, 0, 0]);
  c.add(hammer, "prop", tube(0.26, 0.26, 7, false, 6), 0, 1.6, 0);
  c.add(hammer, "metal", new THREE.BoxGeometry(2.6, 1.5, 1.5), 0, 5.2, 0);
  c.add(hammer, "belt", tube(0.34, 0.34, 1.5, false, 6), 0, -0.4, 0);
}

/** Combinaison, casque bulle, sac de survie, bottes : l'Astronaute (planche P4). */
function astronaut(c: FolkCtx) {
  const j = c.joints;
  const k = 1.06; // épaisseur de la combinaison
  hair(c, false);
  brows(c);
  const at = [0, 2.35, -0.05] as const;
  // casque : coque ronde ouverte sur le visage, un cadre autour de la vitre, deux coutures, les écouteurs
  const shell = shellWithWindow(2.85, 2.8, 2.85, 0.82, Math.PI * 0.82);
  const helmet = c.add(j.head, "hat", shell, ...at);
  (helmet.material as THREE.Material).side = THREE.DoubleSide;
  // le fond du casque est sombre : le visage ressort
  const inside = c.add(j.head, "inside", shellWithWindow(2.7, 2.65, 2.7, 0.82, Math.PI * 0.82), ...at);
  (inside.material as THREE.Material).side = THREE.BackSide;
  // le cadre suit le bord de l'ouverture
  const frame: THREE.Vector3[] = [];
  const edge = (phi: number, th: number) =>
    new THREE.Vector3(-2.86 * Math.cos(phi) * Math.sin(th), 2.81 * Math.cos(th), 2.86 * Math.sin(phi) * Math.sin(th));
  const mid = Math.PI / 2, gap = 0.95, up = 0.82, low = Math.PI * 0.8;
  for (let i = 0; i <= 8; i++) frame.push(edge(mid - gap + (2 * gap * i) / 8, up));
  for (let i = 1; i <= 7; i++) frame.push(edge(mid + gap, up + ((low - up) * i) / 7));
  for (let i = 1; i <= 8; i++) frame.push(edge(mid + gap - (2 * gap * i) / 8, low));
  for (let i = 1; i < 7; i++) frame.push(edge(mid - gap, low - ((low - up) * i) / 7));
  c.add(j.head, "metal", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frame, true), 48, 0.17, 6, true), ...at);
  c.add(j.head, "metal", merge([
    P(tube(0.95, 0.95, 0.35, true, 16), [-2.82, 2.3, -0.2]), P(tube(0.95, 0.95, 0.35, true, 16), [2.82, 2.3, -0.2]),
    P(tube(0.55, 0.55, 0.6, true, 12), [-2.86, 2.3, -0.2]), P(tube(0.55, 0.55, 0.6, true, 12), [2.86, 2.3, -0.2]),
  ]));
  // la vitre, une bulle qui dépasse du casque
  const glass = c.add(
    j.head,
    "visor",
    new THREE.SphereGeometry(1, 24, 14, Math.PI / 2 - 0.95, 1.9, up, low - up).scale(2.86, 2.81, 3.1),
    ...at,
  );
  glass.material = new THREE.MeshPhongMaterial({
    color: 0xcfe4f2, transparent: true, opacity: 0.16, shininess: 160, specular: 0xffffff, side: THREE.DoubleSide, depthWrite: false,
  });
  // collerette : un anneau gris, un anneau rouille
  c.add(j.neck, "metal", ring(1.75, 0.26, 18), 0, 0.55, 0);
  c.add(j.neck, "accent", ring(1.95, 0.3, 18), 0, 0.12, 0);
  belt(c, false, k);
  // pochettes à rabat, tournées vers l'extérieur
  const pouch = (x: number, z: number, a: number, s = 1): Piece[] => [
    P(new THREE.BoxGeometry(1.05 * s, 1.15 * s, 0.6), [x, -0.35, z], [0, a, 0]),
    P(new THREE.BoxGeometry(1.15 * s, 0.4 * s, 0.7), [x, 0.12, z], [0, a, 0]),
  ];
  c.add(j.hips, "belt", merge([...pouch(-2.35, 0.75, -1.15), ...pouch(2.35, 0.75, 1.15), ...pouch(-1.45, 1.6, -0.45, 0.85), ...pouch(1.45, 1.6, 0.45, 0.85)]));
  // boîtier de poitrine, ses boutons, deux tuyaux annelés qui vont vers le sac
  c.add(j.chest, "metal", merge([
    P(new THREE.BoxGeometry(2.1, 1.35, 0.6), [0, 1.35, 1.75]),
    P(new THREE.BoxGeometry(0.55, 0.3, 0.3), [-0.55, 2.1, 1.75]), P(new THREE.BoxGeometry(0.55, 0.3, 0.3), [0.55, 2.1, 1.75]),
  ]));
  c.add(j.chest, "accent", merge([P(tube(0.2, 0.2, 0.2, false, 8).rotateX(Math.PI / 2), [-0.55, 1.15, 2.08]), P(new THREE.BoxGeometry(0.7, 0.12, 0.1), [0.45, 1.5, 2.07])]));
  for (const s of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([[0.7, 0.75, 1.75], [1.15, 0.0, 1.75], [2.0, -0.1, 1.05], [2.35, 0.5, 0.1], [2.1, 1.0, -0.9]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    const rings = Array.from({ length: 16 }, (_, i) => {
      const p = path.getPoint(i / 15), t = path.getTangent(i / 15);
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t));
      return P(tube(0.24, 0.24, 0.2, false, 8), [p.x, p.y, p.z], [e.x, e.y, e.z]);
    });
    c.add(j.chest, "belt", merge([P(new THREE.TubeGeometry(path, 20, 0.17, 6)), ...rings]));
  }
  // plaques rouille : épaules (une coque qui descend sur le bras), coudes, genoux ; anneaux des poignets
  for (const s of [-1, 1] as const) {
    const L = s < 0 ? "L" : "R";
    const cap = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, 1.75).scale(1.2, 1.15, 1.22);
    c.add(j[`sh${L}`], "accent", cap, s * 0.1, 0.12, 0).rotation.z = s * -0.35;
    c.add(j[`el${L}`], "accent", ball(0.72, 0.82, 0.42, 12), 0, 0.05, -0.6);
    c.add(j[`kn${L}`], "accent", merge([P(ball(0.82, 1.0, 0.42, 12), [0, 0.1, 0.78]), P(new THREE.BoxGeometry(1.15, 0.1, 0.2), [0, 0.35, 1.12]), P(new THREE.BoxGeometry(1.15, 0.1, 0.2), [0, -0.12, 1.12])]));
    c.add(j[`el${L}`], "accent", ring(0.74, 0.12, 14), 0, -2.1, 0);
    c.add(j[`wr${L}`], "metal", ring(0.68, 0.2, 14), 0, 0, 0);
  }
  // sac de survie : corps arrondi, grand rabat, poche basse, brides et boutons, deux bouteilles
  const pk = j.pack;
  c.add(pk, "pack", roundBox(4.0, 5.2, 1.9, 0.75), 0, -1.0, 0.1);
  c.add(pk, "packD", merge([
    P(roundBox(4.2, 2.1, 2.15, 0.7), [0, 1.0, -0.38]),
    P(roundBox(3.1, 1.7, 0.9, 0.4), [0, -2.35, -1.3]),
    P(roundBox(3.3, 0.6, 1.0, 0.25), [0, -1.65, -1.33]),
  ]));
  c.add(pk, "belt", merge([
    P(new THREE.BoxGeometry(0.34, 2.3, 0.12), [-0.85, -0.6, -1.5]), P(new THREE.BoxGeometry(0.34, 2.3, 0.12), [0.85, -0.6, -1.5]),
    P(ring(1.7, 0.2, 14, 0.5), [0, 1.95, -0.3]),
  ]));
  c.add(pk, "metal", merge([
    ...[-2.35, 2.35].flatMap((x) => [
      P(tube(0.46, 0.46, 2.1, false, 12), [x, -1.5, -0.75]), P(ball(0.46, 0.4, 0.46, 12), [x, -0.45, -0.75]),
      P(ball(0.46, 0.3, 0.46, 12), [x, -2.55, -0.75]), P(tube(0.18, 0.18, 0.5, false, 8), [x, 0.05, -0.75]),
    ]),
    P(new THREE.BoxGeometry(0.5, 0.4, 0.2), [-0.85, -0.4, -1.55]), P(new THREE.BoxGeometry(0.5, 0.4, 0.2), [0.85, -0.4, -1.55]),
  ]));
  straps(c, "belt", k);
}

/** Une boîte aux bords ronds. */
function roundBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  return roundedBox(w, h, d, r);
}

// ─────────────────────────── point d'entrée ───────────────────────────

/** Rôles de palette utilisés par ces personnages (pour la liste des rôles de l'éditeur). */
export const FOLK_ROLES = [
  "tunic", "pants", "boot", "belt", "hat", "visor", "lamp", "wicker", "log", "sole", "inside", "white",
];

/** Construit le personnage `job` sur les joints du rig (le corps de base doit déjà être retiré). */
export function buildFolk(c: FolkCtx, job: FolkJob): void {
  if (job === "astronaut") {
    body(c, 1.06, ROLES_ASTRO, { glove: 1.05, boot: 1 }, -0.9, ASTRO_LIMBS, true);
    astronaut(c);
    return;
  }
  body(c, 1, ROLES_FOLK, { glove: 1, boot: 1 }, -1.3);
  if (job === "colon") colon(c);
  else if (job === "miner") miner(c);
  else if (job === "porter") porter(c);
  else builder(c);
}
