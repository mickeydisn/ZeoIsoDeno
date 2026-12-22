/**
 * L'astronaute du joueur (dessin n° 6 de P8_choix_astronautes.png) : combinaison claire
 * réparée, cape de fourrure, sangles de cuir, bottes fourrées, tresses, casque à la
 * ceinture, hache de pierre.
 *
 * Le corps est dessiné ici, à la main, avec les formes de `shapes.ts` : de vraies
 * proportions (7,5 têtes), des formes nettes, des matières franches. Un seul maillage
 * habillé suit les 21 articulations du Rigger, donc toutes ses animations (marche,
 * course, repos, coupe...) jouent dessus. La cape est un drap à part (`cape.ts`).
 * Les coordonnées sont celles du modèle au repos : y vers le haut, z vers l'avant,
 * les semelles à y = 0 ; une personne fait 21,7 unités (1 unité = 8,3 cm).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Cape } from "./cape.ts";
import { ball, Bucket, chain, loft, move, type Paint, profile, rbox, type Ring, slab, surface, tube, type V3 } from "./shapes.ts";

/** Hauteur totale (soles à la pointe des cheveux), en unités du Rigger. */
export const ASTRONAUT_HEIGHT = 21.75;

/** Les articulations : [nom, parent, place dans le parent au repos]. */
const BASE: [string, string | null, V3][] = [
  ["hips", null, [0, 11.2, 0]],
  ["waist", "hips", [0, 1.0, 0]],
  ["chest", "waist", [0, 1.9, 0]],
  ["neck", "chest", [0, 3.3, -0.1]],
  ["head", "neck", [0, 0.95, 0.1]],
];
for (const [s, L] of [[-1, "L"], [1, "R"]] as [number, string][]) {
  BASE.push(
    [`clav${L}`, "chest", [s * 0.9, 2.2, 0]],
    [`sh${L}`, `clav${L}`, [s * 1.6, 0, -0.05]],
    [`el${L}`, `sh${L}`, [0, -3.75, 0]],
    [`wr${L}`, `el${L}`, [0, -3.3, 0]],
    [`hp${L}`, "hips", [s * 1.12, -0.6, 0]],
    [`kn${L}`, `hp${L}`, [0, -4.9, 0]],
    [`an${L}`, `kn${L}`, [0, -4.55, 0]],
    [`toe${L}`, `an${L}`, [0, -0.7, 1.3]],
  );
}

/** La place de chaque articulation dans son parent (ce que `SpeciesDef.skeleton` demande). */
export const ASTRONAUT_SKELETON: Record<string, V3> = Object.fromEntries(BASE.map(([n, , p]) => [n, p]));
const BONES = BASE.map(([n]) => n);

/** La place de chaque articulation dans le modèle, au repos. */
const REST: Record<string, V3> = {};
for (const [n, parent, p] of BASE) {
  const o = parent ? REST[parent] : [0, 0, 0];
  REST[n] = [o[0] + p[0], o[1] + p[1], o[2] + p[2]];
}

/** Les couleurs du dessin (BUT-DU-JEU.md, partie D). */
export const ASTRONAUT_PALETTE: Record<string, string> = {
  suit: "#C9C5B8",
  suitD: "#8E8B80",
  capeD: "#7A5C3E",
  capeL: "#B79A72",
  collar: "#CFC2A6",
  strap: "#6B4A2E",
  wrap: "#B8A98C",
  hair: "#4A2F22",
  skin: "#C99774",
  lips: "#A5645A",
  helm: "#D8D4C8",
  visor: "#3B4650",
  haft: "#7B5B3A",
  stone: "#8D9094",
  boot: "#4E3A2A",
  sole: "#2F241D",
  metal: "#A9A69C",
  eye: "#2A1C15",
};

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const hash = (a: number, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Le tronc : y, demi-largeur, demi-profondeur, décalage vers l'avant. */
const TORSO = profile([
  [9.9, 1.55, 1.25, 0],
  [10.6, 2.05, 1.45, 0],
  [11.4, 2.15, 1.5, 0],
  [12.1, 1.75, 1.28, 0],
  [12.7, 1.6, 1.18, 0],
  [13.5, 1.72, 1.26, 0.04],
  [14.3, 1.93, 1.38, 0.08],
  [15.3, 2.05, 1.42, 0.08],
  [16.1, 2.0, 1.3, 0.04],
  [16.8, 1.5, 1.05, 0],
  [17.3, 0.85, 0.8, 0],
  [17.7, 0.66, 0.66, 0],
]);

/** La tête : y, demi-largeur, demi-profondeur, décalage vers l'avant. */
const HEAD = profile([
  [18.72, 0.42, 0.5, 0.45],
  [19.0, 0.78, 0.85, 0.3],
  [19.5, 0.98, 1.1, 0.12],
  [20.0, 1.08, 1.22, 0.02],
  [20.6, 1.12, 1.3, -0.05],
  [21.2, 1.0, 1.18, -0.08],
  [21.55, 0.7, 0.8, -0.1],
  [21.7, 0.3, 0.35, -0.1],
]);

/** Le manteau de fourrure : un dôme sur les épaules, ouvert devant, bord en pointes. */
const MANTLE = { cy: 14.6, rx: 4.0, ry: 3.7, rz: 2.3, cz: -0.1, front: 16.7 };

/** Hauteur du bord du manteau selon l'angle (devant : haut ; derrière et côtés : bas). */
function hemY(phi: number): number {
  const f = Math.max(0, Math.sin(phi));
  return MANTLE.cy + (MANTLE.front - MANTLE.cy) * Math.pow(f, 1.4);
}

/** Un point du dôme : `phi` autour (0 = côté +x, π/2 = devant), `v` de 0 (sommet) à 1 (bord). */
function mantlePoint(phi: number, v: number, spike: number): V3 {
  const { cy, rx, ry, rz, cz } = MANTLE;
  const cosH = Math.min(1, Math.max(-1, (hemY(phi) - cy) / ry));
  const theta = v * Math.acos(cosH);
  const y = cy + ry * Math.cos(theta) - spike * smooth((v - 0.7) / 0.3);
  const k = 1 - 0.1 * spike * smooth((v - 0.7) / 0.3);
  return [rx * Math.sin(theta) * Math.cos(phi) * k, y, cz + rz * Math.sin(theta) * Math.sin(phi) * k];
}

/** Hauteur de l'arrière du dôme au bord, pour accrocher la cape. */
const mantleBackZ = (x: number) => MANTLE.cz - MANTLE.rz * Math.sqrt(Math.max(0, 1 - (x / MANTLE.rx) ** 2));

export interface AstronautBuild {
  /** Les objets ajoutés à la scène (le maillage habillé est fils de `world`). */
  meshes: THREE.Object3D[];
  /** À appeler à chaque image, après l'animation. */
  tick: (dt: number) => void;
}

export interface AstronautContext {
  joints: Record<string, THREE.Group>;
  /** Le groupe « bâton » de l'animation de coupe (visible seulement pendant une action). */
  stick: THREE.Group;
  palette: Record<string, string>;
}

/** Fabrique le corps, la cape et les objets sur les articulations du Rigger. */
export function buildAstronaut(ctx: AstronautContext): AstronautBuild {
  const { joints } = ctx;
  const P = (k: string) => ctx.palette[k] ?? ASTRONAUT_PALETTE[k];
  const matte = new Bucket(BONES), hard = new Bucket(BONES);

  /** Le tronc : le haut suit la poitrine, le bas le bassin. */
  const torsoSkin = chain(1, ["chest", "waist", "hips"], [14.1, 12.2], 0.9);
  const legSkin = (s: number) => {
    const L = s < 0 ? "L" : "R";
    return chain(1, ["hips", `hp${L}`, `kn${L}`, `an${L}`], [10.4, 5.7, 1.15], 0.7);
  };
  const armSkin = (L: string) => chain(1, [`sh${L}`, `el${L}`, `wr${L}`], [12.55, 9.25], 0.6);
  /** La saleté monte des pieds : un peu plus sombre en bas. */
  const dirt = (x: number, y: number) => 0.8 + 0.2 * smooth(y / 7);
  const worn = (x: number, y: number, z: number) => 0.94 + 0.1 * hash(x * 3.1 + z * 1.7, y * 2.3);

  const torso = (y0: number, y1: number, grow = 0, n = 14): Ring[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const y = y0 + ((y1 - y0) * i) / n;
      const [a, b, c] = TORSO(y);
      return { t: y, a: a + grow, b: b + grow, cb: c };
    });
  /** Où est la peau du tronc devant, à la hauteur y et à l'écart x. */
  const frontZ = (x: number, y: number) => {
    const [a, b, c] = TORSO(y);
    return c + b * Math.sqrt(Math.max(0, 1 - (x / a) ** 2));
  };

  // ---------- tronc et bassin ----------
  matte.add(loft(torso(9.9, 17.7), 22), P("suit"), torsoSkin, (x, y, z) => dirt(x, y + 3) * worn(x, y, z));
  // ceinture de cuir, boucle
  matte.add(loft(torso(11.85, 12.55, 0.1, 3), 22), P("strap"), torsoSkin);
  hard.add(rbox([0, 12.2, frontZ(0, 12.2) + 0.08], [0.4, 0.3, 0.1], 0.06), P("metal"), "waist");
  // fermeture à glissière et coutures de la combinaison
  matte.add(rbox([0, 14.3, frontZ(0, 14.3) + 0.02], [0.05, 2.2, 0.05], 0.03), P("suitD"), torsoSkin);
  for (const s of [-1, 1]) {
    // bretelles en V, du col jusqu'à la ceinture
    const strap = (x0: number, y0: number, x1: number, y1: number, w: number) =>
      loft(
        Array.from({ length: 9 }, (_, i) => {
          const t = i / 8, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
          return { t: y, a: w, b: 0.11, ca: x, cb: frontZ(x, y) + 0.03 };
        }),
        8,
      );
    matte.add(strap(s * 1.25, 16.4, s * 0.6, 12.4, 0.3), P("strap"), torsoSkin);
    // deux plaques rondes de raccord sur la poitrine
    hard.add(ball([s * 0.95, 13.75, frontZ(s * 0.95, 13.75) + 0.02], [0.42, 0.42, 0.12]), P("metal"), torsoSkin);
    matte.add(ball([s * 0.95, 13.75, frontZ(s * 0.95, 13.75) + 0.06], [0.22, 0.22, 0.1]), P("suitD"), torsoSkin);
    // une pièce de réparation sur la hanche
    matte.add(rbox([s * 1.55, 10.9, frontZ(s * 1.55, 10.9) - 0.08], [0.6, 0.55, 0.14], 0.07, [0, s * 0.5, 0]), "#B1AC9D", torsoSkin);
  }
  // sangle en travers de la poitrine, posée en petits tronçons qui suivent le tronc
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9, x = -1.45 + 2.9 * t, y = 14.75 - 0.45 * t;
    matte.add(rbox([x, y, frontZ(x, y) + 0.04], [0.2, 0.3, 0.1], 0.05, [0, 0, -0.16]), P("strap"), torsoSkin);
  }

  // ---------- manteau de fourrure et col ----------
  const fur: Paint = (x, y, z, out) => {
    const tip = smooth((MANTLE.cy - 0.4 - y) / 1.6);
    out.set(P("capeD")).lerp(new THREE.Color(P("capeL")), tip * 0.8 + 0.15 * smooth((z - 0.6) / 2));
    out.multiplyScalar(0.88 + 0.24 * hash(Math.round(x * 2.2), Math.round(z * 2.2)));
  };
  const N = 30;
  const spikes = (phi: number) => {
    const k = (phi * 18) / (Math.PI * 2), f = k - Math.floor(k);
    return (1 - Math.abs(f * 2 - 1)) * (0.55 + 0.9 * hash(Math.floor(k), 4)) * (Math.sin(phi) > 0.6 ? 0.1 : 1);
  };
  matte.add(
    surface(N, 9, (u, v) => mantlePoint(u * Math.PI * 2, v, spikes(u * Math.PI * 2)), true, true),
    fur,
    "chest",
  );
  // col : deux couronnes de touffes claires autour du cou
  for (const [y, r, n, s] of [[17.4, 1.25, 14, 0.52], [17.85, 0.95, 11, 0.4]] as [number, number, number, number][]) {
    for (let i = 0; i < n; i++) {
      const f = (i / n) * Math.PI * 2;
      const c = new THREE.Color(P("collar")).multiplyScalar(0.85 + 0.25 * hash(i, y));
      matte.add(ball([Math.cos(f) * r, y + 0.1 * Math.sin(i * 2.3), -0.1 + Math.sin(f) * r * 0.9], [s, s * 1.05, s], undefined, 10), c, "chest");
    }
  }

  // ---------- cou, tête ----------
  matte.add(
    loft([{ t: 17.2, a: 0.72, b: 0.74 }, { t: 18.0, a: 0.6, b: 0.62, cb: 0.05 }, { t: 18.9, a: 0.58, b: 0.6, cb: 0.1 }], 14),
    P("skin"),
    chain(1, ["head", "neck", "chest"], [18.4, 17.6], 0.4),
  );
  const headRings: Ring[] = [18.72, 19.0, 19.5, 20.0, 20.6, 21.2, 21.55, 21.7].map((y) => {
    const [a, b, c] = HEAD(y);
    return { t: y, a, b, cb: c };
  });
  matte.add(loft(headRings, 22), P("skin"), "head");
  const headFront = (x: number, y: number) => {
    const [a, b, c] = HEAD(y);
    return c + b * Math.sqrt(Math.max(0, 1 - (x / a) ** 2));
  };
  for (const s of [-1, 1]) {
    matte.add(ball([s * 0.44, 20.12, headFront(s * 0.44, 20.12) - 0.03], [0.15, 0.1, 0.08], undefined, 10), P("eye"), "head");
    matte.add(tube([s * 0.2, 20.4, headFront(s * 0.2, 20.4) + 0.02], [s * 0.7, 20.5, headFront(s * 0.7, 20.5) - 0.06], 0.065, 0.055, 8), P("hair"), "head");
    matte.add(ball([s * 1.1, 19.95, -0.05], [0.13, 0.3, 0.22], undefined, 10), P("skin"), "head");
  }
  matte.add(ball([0, 19.72, headFront(0, 19.72) + 0.02], [0.17, 0.3, 0.2], [0.25, 0, 0], 10), P("skin"), "head");
  matte.add(tube([-0.26, 19.28, headFront(0.26, 19.28) - 0.02], [0.26, 19.28, headFront(0.26, 19.28) - 0.02], 0.05, 0.05, 8), P("lips"), "head");
  // la cicatrice de la joue
  matte.add(tube([0.58, 19.8, headFront(0.58, 19.8) - 0.02], [0.4, 19.35, headFront(0.4, 19.35) - 0.02], 0.028, 0.028, 6), "#A9695A", "head");
  // cheveux : un casque de mèches qui descend plus bas derrière que devant
  const hairLow = (phi: number) => {
    const s = Math.sin(phi);
    return 20.1 + (s > 0 ? 0.7 * Math.pow(s, 1.2) : 0.9 * s);
  };
  matte.add(
    surface(24, 6, (u, v) => {
      const phi = u * Math.PI * 2;
      const y = hairLow(phi) + (21.62 - hairLow(phi)) * v;
      const [a, b, c] = HEAD(y);
      const g = 0.1 + 0.05 * hash(Math.round(u * 24), 2);
      return [(a + g) * Math.cos(phi), y, c - 0.02 * v + (b + g) * Math.sin(phi)];
    }, true, false),
    ((x: number, y: number, z: number, out: THREE.Color) => {
      out.set(P("hair")).multiplyScalar(0.8 + 0.4 * hash(Math.round(x * 4), Math.round(z * 4 + y)));
    }) as Paint,
    "head",
  );
  matte.add(ball([0, 21.5, -0.1], [0.55, 0.28, 0.6], undefined, 10), P("hair"), "head");
  // les deux tresses : des maillons qui descendent le long du dos, sur la fourrure
  for (const s of [-1, 1]) {
    const path: V3[] = [[0.7, 19.4, -1.0], [0.8, 18.5, -1.3], [0.9, 17.7, -1.45], [1.0, 16.9, -1.75], [1.05, 16.0, -2.05], [1.05, 15.1, -2.3], [1.05, 14.3, -2.4]];
    const along = chain(1, ["head", "chest"], [18.3], 0.5);
    for (let i = 0; i < path.length - 1; i++) {
      for (let k = 0; k < 3; k++) {
        const t = k / 3, p = path[i].map((v, j) => v + (path[i + 1][j] - v) * t);
        matte.add(ball([s * p[0], p[1], p[2]], [0.3, 0.3, 0.3], undefined, 8), P("hair"), along, () => 0.85 + 0.3 * ((i * 3 + k) % 2));
      }
    }
    const e = path[path.length - 1];
    matte.add(ball([s * e[0], e[1] - 0.1, e[2]], [0.34, 0.2, 0.34], undefined, 8), P("strap"), "chest");
  }

  // ---------- bras ----------
  for (const s of [-1, 1]) {
    const L = s < 0 ? "L" : "R", sk = armSkin(L), x = s * 2.5;
    matte.add(ball([x, 16.1, -0.05], [0.98, 0.98, 0.98], undefined, 14), P("suit"), `sh${L}`);
    const arm = (pts: number[][]): Ring[] => pts.map(([t, r]) => ({ t, a: r, b: r * 1.02, ca: x, cb: -0.05 }));
    matte.add(loft(arm([[16.3, 0.98], [15.2, 0.95], [13.8, 0.86], [12.55, 0.8]]), 14), P("suit"), sk, (px, py, pz) => worn(px, py, pz));
    matte.add(ball([x, 12.55, -0.05], [0.81, 0.81, 0.81], undefined, 12), P("suit"), sk);
    matte.add(loft(arm([[12.55, 0.8], [11.4, 0.74], [10.2, 0.66], [9.4, 0.6]]), 14), P("suit"), sk, (px, py, pz) => worn(px, py, pz));
    // coude réparé, lien de cuir au bras
    matte.add(rbox([x + s * 0.15, 12.55, -0.62], [0.48, 0.52, 0.2], 0.1, [0, 0, 0]), "#B1AC9D", sk);
    matte.add(loft([{ t: 14.3, a: 0.88, b: 0.9, ca: x, cb: -0.05 }, { t: 14.35, a: 0.95, b: 0.97, ca: x, cb: -0.05 }, { t: 14.8, a: 0.95, b: 0.97, ca: x, cb: -0.05 }, { t: 14.85, a: 0.88, b: 0.9, ca: x, cb: -0.05 }], 14), P("strap"), sk);
    // bandages de l'avant-bras
    for (let i = 0; i < 5; i++) {
      const y = 11.55 - i * 0.48, r = 0.74 - (11.55 - y) * 0.05 + 0.07;
      matte.add(
        loft([{ t: y - 0.22, a: r - 0.03, b: r - 0.03, ca: x, cb: -0.05 }, { t: y - 0.18, a: r, b: r, ca: x, cb: -0.05 }, { t: y + 0.18, a: r, b: r, ca: x, cb: -0.05 }, { t: y + 0.22, a: r - 0.03, b: r - 0.03, ca: x, cb: -0.05 }], 14),
        i % 2 ? "#A89A7E" : P("wrap"),
        sk,
      );
    }
    matte.add(loft([{ t: 9.5, a: 0.64, b: 0.64, ca: x, cb: -0.05 }, { t: 9.15, a: 0.66, b: 0.66, ca: x, cb: -0.05 }], 14), P("strap"), sk);
    // main : poing bandé, pouce
    matte.add(rbox([x, 8.6, 0.0], [0.5, 0.62, 0.46], 0.26), P("wrap"), `wr${L}`);
    matte.add(ball([x - s * 0.42, 8.95, 0.4], [0.19, 0.34, 0.19], [0.5, 0, s * 0.3], 8), P("wrap"), `wr${L}`);
    matte.add(rbox([x, 8.9, 0.0], [0.53, 0.1, 0.49], 0.05), P("strap"), `wr${L}`);
  }

  // ---------- jambes et bottes ----------
  const dirtier = (x: number, y: number, z: number) => dirt(x, y) * worn(x, y, z);
  for (const s of [-1, 1]) {
    const L = s < 0 ? "L" : "R", sk = legSkin(s), x = s * 1.12;
    const leg = (pts: number[][]): Ring[] => pts.map(([t, a, b, cb]) => ({ t, a, b, ca: x, cb: cb ?? 0 }));
    matte.add(loft(leg([[10.9, 1.22, 1.28], [9.6, 1.17, 1.2], [8.0, 1.02, 1.05], [6.4, 0.88, 0.9], [5.7, 0.84, 0.86]]), 16), P("suit"), sk, dirtier);
    matte.add(ball([x, 5.7, 0], [0.86, 0.86, 0.88], undefined, 12), P("suit"), sk);
    matte.add(loft(leg([[5.7, 0.84, 0.86], [4.9, 0.8, 0.9, -0.08], [4.0, 0.76, 0.82, -0.04]]), 14), P("suit"), sk, dirtier);
    // genouillère ronde, lanières de cuir
    matte.add(rbox([x, 5.78, 0.86], [0.62, 0.78, 0.3], 0.26), P("suitD"), sk);
    hard.add(ball([x, 5.8, 1.12], [0.2, 0.2, 0.06], undefined, 8), P("metal"), sk);
    for (const y of [6.7, 4.85]) {
      matte.add(loft([{ t: y - 0.17, a: 0.84, b: 0.88, ca: x }, { t: y - 0.13, a: 0.93, b: 0.97, ca: x }, { t: y + 0.13, a: 0.93, b: 0.97, ca: x }, { t: y + 0.17, a: 0.84, b: 0.88, ca: x }], 14), P("strap"), sk);
    }
    // une poche plaquée sur la cuisse
    matte.add(rbox([x + s * 0.25, 8.3, 1.02], [0.58, 0.62, 0.13], 0.07), "#B1AC9D", sk);
    // botte : tige de cuir, lanières croisées, revers de fourrure
    matte.add(loft(leg([[1.2, 0.9, 0.95, 0.05], [2.6, 0.93, 0.98, 0.02], [3.55, 0.97, 1.0]]), 16), P("boot"), sk, (px, py, pz) => dirt(px, py * 0.7) * worn(px, py, pz));
    for (const [y, c] of [[1.9, 0], [2.5, 1], [3.1, 0]] as [number, number][]) {
      matte.add(loft([{ t: y - 0.1, a: 0.9, b: 0.95, ca: x }, { t: y - 0.07, a: 0.99, b: 1.04, ca: x }, { t: y + 0.07, a: 0.99, b: 1.04, ca: x }, { t: y + 0.1, a: 0.9, b: 0.95, ca: x }], 14), c ? "#8A6240" : P("strap"), sk);
    }
    for (let i = 0; i < 12; i++) {
      const f = (i / 12) * Math.PI * 2, r = 0.98;
      const col = new THREE.Color(P("capeL")).multiplyScalar(0.75 + 0.4 * hash(i, s));
      matte.add(ball([x + Math.cos(f) * r, 3.7 + 0.12 * Math.sin(i * 1.9), 0.02 + Math.sin(f) * (r + 0.05)], [0.42, 0.5, 0.42], undefined, 8), col, sk);
    }
    // pied : bout arrondi, semelle sombre ; la jointure est à z = 1,3
    const foot = chain(2, [`an${L}`, `toe${L}`], [1.3], 0.5, false);
    matte.add(
      loft(
        [
          { t: -1.05, a: 0.62, b: 0.55, ca: x, cb: 0.85 },
          { t: -0.7, a: 0.92, b: 0.95, ca: x, cb: 1.05 },
          { t: 0.2, a: 1.0, b: 1.0, ca: x, cb: 1.05 },
          { t: 1.3, a: 0.97, b: 0.78, ca: x, cb: 0.82 },
          { t: 2.2, a: 0.92, b: 0.58, ca: x, cb: 0.62 },
          { t: 2.85, a: 0.7, b: 0.45, ca: x, cb: 0.5 },
          { t: 3.25, a: 0.3, b: 0.22, ca: x, cb: 0.42 },
        ],
        16,
        "z",
      ),
      P("boot"),
      foot,
      (px, py) => dirt(px, py * 0.5),
    );
    matte.add(rbox([x, 0.2, 1.1], [1.02, 0.2, 2.15], 0.18, undefined, 8), P("sole"), foot);
    // lanière sur le coup-de-pied
    matte.add(rbox([x, 1.62, 1.1], [0.97, 0.1, 0.18], 0.06), P("strap"), foot);
  }

  // ---------- à la ceinture : poche, casque ----------
  matte.add(rbox([1.95, 11.45, frontZ(1.95, 11.45) + 0.1], [0.72, 0.68, 0.45], 0.2, [0, 0.4, 0]), P("strap"), "hips");
  matte.add(rbox([1.95, 11.85, frontZ(1.95, 11.45) + 0.28], [0.74, 0.28, 0.42], 0.12, [0, 0.4, 0]), "#523820", "hips");
  const helm: V3 = [-2.6, 11.0, -1.8];
  hard.add(ball(helm, [1.3, 1.32, 1.38], undefined, 20), P("helm"), "hips", (x, y, z, nx, ny, nz) => 0.9 + 0.1 * ny);
  hard.add(ball([helm[0] - 0.55, helm[1] + 0.12, helm[2] + 0.95], [0.78, 0.55, 0.5], [0, -0.55, 0], 14), P("visor"), "hips");
  hard.add(loft([{ t: helm[1] - 1.3, a: 0.95, b: 0.95, ca: helm[0], cb: helm[2] }, { t: helm[1] - 0.95, a: 1.15, b: 1.15, ca: helm[0], cb: helm[2] }], 16), P("metal"), "hips");
  matte.add(tube([-1.95, 12.3, -0.9], [helm[0] + 0.2, helm[1] + 1.25, helm[2] + 0.3], 0.11, 0.11, 8), P("strap"), "hips");

  // ---------- fabrication des maillages ----------
  const world = joints.hips.parent!;
  // la pose d'accrochage : toutes les articulations au repos
  const bones = BONES.map((b) => joints[b]);
  const keep = bones.map((b) => ({ p: b.position.clone(), q: b.quaternion.clone() }));
  bones.forEach((b, i) => {
    b.position.set(...BASE[i][2]);
    b.quaternion.identity();
  });
  let root: THREE.Object3D = joints.hips;
  while (root.parent) root = root.parent;
  root.updateMatrixWorld(true);
  const frame = new THREE.Matrix4().copy(world.matrixWorld);
  const inverses = bones.map((b) => new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(frame));
  bones.forEach((b, i) => {
    b.position.copy(keep[i].p);
    b.quaternion.copy(keep[i].q);
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones as unknown as THREE.Bone[], inverses);
  const meshes: THREE.Object3D[] = [];
  const skinned = (b: Bucket, shininess: number, specular: number) => {
    const m = new THREE.SkinnedMesh(b.geometry(), new THREE.MeshPhongMaterial({ vertexColors: true, skinning: true, shininess, specular }));
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    m.userData.keep = true;
    world.add(m);
    meshes.push(m);
  };
  skinned(matte, 6, 0x060606);
  skinned(hard, 70, 0x555555);

  // ---------- la hache : en main au repos, dans le « bâton » pendant la coupe ----------
  const axe = (b: Bucket) => {
    const haftTop = 8.6;
    b.add(tube([0, 0, -1.4], [0, 0, haftTop], 0.4, 0.4, 10), P("haft"), "x");
    // le fer : un coin de pierre, plus mince vers le tranchant (bas, côté -y)
    const head = (pts: [number, number][], depth: number) => move(slab(pts, depth, 0.1), [0, 0, 0], [0, -Math.PI / 2, 0]);
    b.add(head([[7.0, 0.6], [9.2, 0.6], [9.5, -1.0], [8.0, -1.3], [6.9, -1.0]], 1.1), P("stone"), "x", (x, y) => 0.9 + 0.1 * Math.sin(y * 7));
    b.add(head([[6.9, -0.8], [9.7, -0.8], [10.6, -3.4], [9.0, -3.9], [7.4, -3.5], [6.5, -2.6]], 0.5), "#A5A8AC", "x");
    for (let i = 0; i < 4; i++) {
      b.add(loft([{ t: 7.2 + i * 0.4, a: 0.46, b: 0.46 }, { t: 7.5 + i * 0.4, a: 0.46, b: 0.46 }], 8, "z"), i % 2 ? "#8A6240" : P("strap"), "x");
    }
  };
  const mat = () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 12, specular: 0x222222 });
  const inStick = new Bucket(["x"]);
  axe(inStick);
  const action = new THREE.Mesh(inStick.geometry(), mat());
  action.position.set(0, 0.2, 0.05);
  action.userData.keep = true;
  ctx.stick.add(action);
  ctx.stick.visible = false;
  meshes.push(action);
  // au repos : tenue vers l'avant et le bas, comme dans le dessin ; elle disparaît quand le « bâton » apparaît
  const carry = new THREE.Mesh(inStick.geometry(), mat());
  carry.rotation.set(0.95, 0, Math.PI);
  carry.position.set(0, -0.65, 0.05);
  carry.userData.keep = true;
  Object.defineProperty(carry, "visible", { get: () => !ctx.stick.visible, set: () => {}, configurable: true });
  joints.wrR.add(carry);
  meshes.push(carry);

  // ---------- la cape ----------
  const top: V3[] = Array.from({ length: 15 }, (_, j) => {
    const x = 3.25 * ((2 * j) / 14 - 1);
    return [x, MANTLE.cy + 0.35, mantleBackZ(x) + 0.2] as V3;
  });
  const at = (n: string, p: V3) => ({ a: joints[n], aRest: p, aOrigin: REST[n] });
  const cap = (n: string, p: V3, m: string, q: V3, r: number) => ({ ...at(n, p), b: joints[m], bRest: q, bOrigin: REST[m], r });
  const cape = new Cape({
    frame: world,
    anchor: joints.chest,
    anchorRest: REST.chest,
    top,
    length: 7.2,
    flare: 1.28,
    back: 0.55,
    rows: 9,
    dark: P("capeD"),
    light: P("capeL"),
    colliders: [
      cap("hips", [-1.0, 11.5, -0.1], "hips", [1.0, 11.5, -0.1], 1.85),
      cap("waist", [0, 12.8, -0.05], "chest", [0, 15.2, -0.05], 1.75),
      { ...at("hips", helm), r: 1.55 },
      ...[-1, 1].flatMap((s) => {
        const L = s < 0 ? "L" : "R", x = s * 1.12;
        return [
          cap(`hp${L}`, [x, 10.4, 0], `kn${L}`, [x, 5.7, 0], 1.5),
          cap(`kn${L}`, [x, 5.7, 0], `an${L}`, [x, 1.15, 0], 1.2),
        ];
      }),
    ],
  });
  cape.mesh.castShadow = false;
  world.add(cape.mesh);
  meshes.push(cape.mesh);

  return { meshes, tick: (dt) => cape.update(dt) };
}
