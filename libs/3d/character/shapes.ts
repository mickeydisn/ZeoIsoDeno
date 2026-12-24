/**
 * Outils pour dessiner un personnage « à la main » : des formes nettes (ellipsoïdes,
 * boîtes aux arêtes rondes, tubes, profils en révolution) rangées dans un seul maillage
 * habillé (SkinnedMesh) qui suit les articulations du Rigger.
 *
 * Tout est exprimé dans le repère du modèle au repos : y vers le haut, z vers l'avant,
 * les semelles à y = 0. Aucune dépendance au navigateur : ce fichier se teste avec Deno.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export type V3 = [number, number, number];
/** Os et poids d'un point : [nom de l'os, poids]. Au plus 4 entrées. */
export type Weights = [string, number][];
/** Un os fixe, ou une fonction qui donne les poids d'un point (pour les membres qui plient). */
export type Skin = string | ((x: number, y: number, z: number) => Weights);

/** 0 to 1 with soft ends; `t` is kept in that range. */
export const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/**
 * Poids le long d'une chaîne d'os. `bones[i]` porte le tronçon entre `bounds[i-1]` et
 * `bounds[i]` ; autour de chaque frontière, le passage est doux sur ± `half`.
 * `axis` : 1 = y (les membres), 2 = z (le pied). `down` : la chaîne descend (y décroissant).
 */
export function chain(axis: 1 | 2, bones: string[], bounds: number[], half: number, down = true): Skin {
  return (x, y, z) => {
    const t = axis === 1 ? y : z;
    // passed[k] : 0 avant la frontière k, 1 après
    const passed = bounds.map((b) => smooth((down ? b + half - t : t - (b - half)) / (2 * half)));
    const out: Weights = [];
    bones.forEach((bone, i) => {
      const w = (i === 0 ? 1 : passed[i - 1]) - (i === bones.length - 1 ? 0 : passed[i]);
      if (w > 0.001) out.push([bone, w]);
    });
    return out;
  };
}

/** Une couleur : texte "#rrggbb", nombre ou THREE.Color. */
export type ColorLike = string | number | THREE.Color;

/** Une couleur qui dépend de l'endroit : remplit `out` pour le point (x, y, z). */
export type Paint = (x: number, y: number, z: number, out: THREE.Color) => void;

/** Un maillage en construction : tout ce qui a le même matériau. */
export class Bucket {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  skinIndex: number[] = [];
  skinWeight: number[] = [];
  idx: number[] = [];
  constructor(readonly bones: string[]) {}

  /**
   * Ajoute une forme déjà placée dans le repère du modèle.
   * `shade(x, y, z, nx, ny, nz)` : facteur de clarté par sommet (1 = couleur telle quelle).
   */
  add(
    geo: THREE.BufferGeometry,
    color: ColorLike | Paint,
    skin: Skin,
    shade?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number,
  ): void {
    const flat = typeof color === "function" ? null : new THREE.Color(color);
    const c = new THREE.Color();
    const p = geo.getAttribute("position"), n = geo.getAttribute("normal");
    const base = this.pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = shade ? shade(x, y, z, n.getX(i), n.getY(i), n.getZ(i)) : 1;
      if (flat) c.copy(flat);
      else (color as Paint)(x, y, z, c);
      this.pos.push(x, y, z);
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k));
      const ws: Weights = typeof skin === "string" ? [[skin, 1]] : skin(x, y, z);
      const sum = ws.reduce((t, w) => t + w[1], 0) || 1;
      const four = ws.slice(0, 4);
      for (let j = 0; j < 4; j++) {
        const w = four[j];
        this.skinIndex.push(w ? this.bones.indexOf(w[0]) : 0);
        this.skinWeight.push(w ? w[1] / sum : 0);
      }
    }
    const ix = geo.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
  }

  get empty(): boolean {
    return this.idx.length === 0;
  }

  /** Le maillage habillé (sans l'os de liaison : à faire par l'appelant). */
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.skinIndex, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.skinWeight, 4));
    g.setIndex(this.idx);
    return g;
  }
}

/** Une section d'un profil : `t` = position le long de l'axe, `a`/`b` = demi-axes, `ca`/`cb` = décalage du centre. */
export interface Ring {
  t: number;
  a: number;
  b: number;
  ca?: number;
  cb?: number;
}

/**
 * Un profil en révolution elliptique, d'une section à l'autre (les sections sont triées
 * dans l'ordre voulu). axis "y" : a = demi-largeur en x, b = demi-profondeur en z.
 * axis "z" : a = x, b = y (pour les pieds). `ends` ferme les bouts par un disque.
 */
export function loft(unsorted: Ring[], sides = 16, axis: "y" | "z" = "y", ends = true): THREE.BufferGeometry {
  const rings = unsorted.slice().sort((p, q) => p.t - q.t);
  const pos: number[] = [], idx: number[] = [];
  const at = (r: Ring, j: number): V3 => {
    const f = (j / sides) * Math.PI * 2;
    const u = (r.ca ?? 0) + r.a * Math.cos(f), v = (r.cb ?? 0) + r.b * Math.sin(f);
    return axis === "y" ? [u, r.t, v] : [u, v, r.t];
  };
  for (const r of rings) for (let j = 0; j < sides; j++) pos.push(...at(r, j));
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = (i + 1) * sides + j, d = (i + 1) * sides + ((j + 1) % sides);
      idx.push(a, c, b, b, c, d);
    }
  }
  if (ends) {
    for (const [ri, up] of [[0, false], [rings.length - 1, true]] as [number, boolean][]) {
      const r = rings[ri];
      const centre = pos.length / 3;
      pos.push(...(axis === "y" ? [r.ca ?? 0, r.t, r.cb ?? 0] : [r.ca ?? 0, r.cb ?? 0, r.t]));
      for (let j = 0; j < sides; j++) {
        const a = ri * sides + j, b = ri * sides + ((j + 1) % sides);
        idx.push(...(up ? [centre, b, a] : [centre, a, b]));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(flipIfInside(pos, idx));
  g.computeVertexNormals();
  return g;
}

/** Retourne les triangles si, à l'essai, la première face regarde vers l'axe plutôt que vers l'extérieur. */
function flipIfInside(pos: number[], idx: number[]): number[] {
  // la face 0 est sur le premier anneau (j = 0) : son centre est vers +x ; la normale doit avoir x > 0
  const p = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const a = p(idx[0]), b = p(idx[1]), c = p(idx[2]);
  const n = b.clone().sub(a).cross(c.clone().sub(a));
  if (n.x > 0) return idx;
  const out = idx.slice();
  for (let i = 0; i + 2 < out.length; i += 3) [out[i + 1], out[i + 2]] = [out[i + 2], out[i + 1]];
  return out;
}

/** Une grille `nu` × `nv` de points donnés par f(u, v), u et v de 0 à 1 (fermée en u si `closed`). */
export function surface(nu: number, nv: number, f: (u: number, v: number) => V3, closed = false, flip = false): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  const cols = closed ? nu : nu + 1;
  for (let i = 0; i <= nv; i++) {
    for (let j = 0; j < cols; j++) pos.push(...f(j / nu, i / nv));
  }
  for (let i = 0; i < nv; i++) {
    for (let j = 0; j < (closed ? nu : nu); j++) {
      const j2 = closed ? (j + 1) % nu : j + 1;
      const a = i * cols + j, b = i * cols + j2, c = (i + 1) * cols + j, d = (i + 1) * cols + j2;
      if (flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const euler = (r?: V3) => new THREE.Euler(r?.[0] ?? 0, r?.[1] ?? 0, r?.[2] ?? 0);

function placed(g: THREE.BufferGeometry, c: V3, rot?: V3): THREE.BufferGeometry {
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(euler(rot)));
  g.translate(c[0], c[1], c[2]);
  return g;
}

/** Un ellipsoïde de centre `c` et de demi-axes `r`. */
export function ball(c: V3, r: V3, rot?: V3, seg = 16): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * 0.7)));
  g.scale(r[0], r[1], r[2]);
  return placed(g, c, rot);
}

/** Une boîte de demi-côtés `h`, aux arêtes arrondies (rayon `r`). */
export function rbox(c: V3, h: V3, r: number, rot?: V3, cuts = 4): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2, cuts, cuts, cuts);
  const p = g.getAttribute("position"), n = g.getAttribute("normal");
  const inner = [h[0] - r, h[1] - r, h[2] - r].map((v) => Math.max(0, v));
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i));
    const k = new THREE.Vector3(
      Math.max(-inner[0], Math.min(inner[0], v.x)),
      Math.max(-inner[1], Math.min(inner[1], v.y)),
      Math.max(-inner[2], Math.min(inner[2], v.z)),
    );
    const d = v.clone().sub(k);
    if (d.lengthSq() > 1e-12) {
      d.normalize();
      v.copy(k).addScaledVector(d, r);
      n.setXYZ(i, d.x, d.y, d.z);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return placed(g, c, rot);
}

/** Un tube de `a` à `b`, de rayon `ra` à `rb`, bouts arrondis. */
export function tube(a: V3, b: V3, ra: number, rb: number, sides = 12): THREE.BufferGeometry {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  // le long de y de 0 à len : un demi-ballon en bas, un en haut
  const rings: Ring[] = [{ t: 0, a: rb, b: rb }, { t: len, a: ra, b: ra }];
  for (const k of [0.3, 0.7, 0.93]) {
    const ang = k * Math.PI / 2;
    rings.push({ t: -rb * Math.sin(ang), a: rb * Math.cos(ang), b: rb * Math.cos(ang) });
    rings.push({ t: len + ra * Math.sin(ang), a: ra * Math.cos(ang), b: ra * Math.cos(ang) });
  }
  const g = loft(rings, sides, "y", true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
  g.translate(A.x, A.y, A.z);
  return g;
}

/** Une forme extrudée (profil dans le plan x-y, épaisseur en z), arêtes adoucies. */
export function slab(points: [number, number][], depth: number, bevel = 0.08): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Applique une rotation puis un déplacement à une géométrie (en place). */
export function move(g: THREE.BufferGeometry, t: V3, rot?: V3): THREE.BufferGeometry {
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(euler(rot)));
  g.translate(t[0], t[1], t[2]);
  return g;
}

/** Interpolation lisse d'une liste de valeurs (t croissant) : pour les profils du corps. */
export function profile(points: number[][]): (t: number) => number[] {
  return (t) => {
    if (t <= points[0][0]) return points[0].slice(1);
    for (let i = 0; i + 1 < points.length; i++) {
      const p = points[i], q = points[i + 1];
      if (t <= q[0]) {
        const k = smooth((t - p[0]) / (q[0] - p[0]));
        return p.slice(1).map((v, j) => v + (q[j + 1] - v) * k);
      }
    }
    return points[points.length - 1].slice(1);
  };
}
