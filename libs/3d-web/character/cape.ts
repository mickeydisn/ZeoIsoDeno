/**
 * La cape du joueur : un drap de points reliés par des ressorts (Verlet), accroché en haut
 * au dos du personnage. Elle pend sous son poids, traîne derrière quand on avance, se tord
 * quand on tourne, et ne traverse ni les jambes ni le bassin (quelques capsules de collision).
 * Les calculs se font dans le monde ; le maillage est écrit dans le repère du modèle.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { ColorLike, V3 } from "./shapes.ts";

export interface CapeOptions {
  /** Le repère du modèle (les sommets y sont écrits). */
  frame: THREE.Object3D;
  /** L'articulation qui porte le haut de la cape, et le repos de son origine. */
  anchor: THREE.Object3D;
  anchorRest: V3;
  /** Rangée du haut, au repos (repère du modèle), de gauche à droite : y, z, x. */
  top: V3[];
  /** Longueur de la cape, élargissement vers le bas (1 = pas du tout), recul de l'ourlet. */
  length: number;
  flare: number;
  back: number;
  rows: number;
  /** Les couleurs : haut du drap, bout des pointes. */
  dark: ColorLike;
  light: ColorLike;
  /** Des corps durs à contourner : [os, point dans l'os (repos modèle), rayon] pour une boule ; deux points pour une capsule. */
  colliders: { a: THREE.Object3D; aRest: V3; aOrigin: V3; b?: THREE.Object3D; bRest?: V3; bOrigin?: V3; r: number }[];
}

/** Gravité en unités du modèle par seconde² (1,8 m = 21,7 unités), à multiplier par l'échelle du monde. */
const GRAVITY = 105;
const STEP = 1 / 120;
/** Freinage de l'air : dans le sens du personnage, de côté (par seconde) ; amortissement par pas. */
const DRAG = 0.55, DRAG_SIDE = 0.35, DAMP = 0.985;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export class Cape {
  readonly mesh: THREE.Mesh;
  private readonly cols: number;
  private readonly rows: number;
  /** Positions dans le monde, et à l'instant précédent. */
  private cur: THREE.Vector3[] = [];
  private old: THREE.Vector3[] = [];
  /** Repos dans le repère du modèle, et sa version « accrochée » (repère de l'ancre) pour la rangée du haut. */
  private rest: THREE.Vector3[] = [];
  private pinned: THREE.Vector3[] = [];
  private links: { a: number; b: number; len: number }[] = [];
  private scale = 0;
  private ready = false;
  private acc = 0;
  private readonly tmp = new THREE.Vector3();
  private readonly inv = new THREE.Matrix4();
  private readonly pos: Float32Array;

  constructor(private readonly o: CapeOptions) {
    this.cols = o.top.length;
    this.rows = o.rows;
    const { cols, rows } = this;
    // la forme au repos : la rangée du haut, puis plus bas, plus large et un peu plus en arrière
    for (let i = 0; i < rows; i++) {
      const v = i / (rows - 1);
      for (let j = 0; j < cols; j++) {
        const [x, y, z] = o.top[j];
        // les pointes de fourrure : une colonne sur deux descend plus bas
        const jag = i === rows - 1 ? (j % 2 ? -0.1 : 1) * (0.5 + 0.7 * hash(j + 3)) : 0;
        this.rest.push(new THREE.Vector3(x * (1 + (o.flare - 1) * v), y - v * o.length - jag * 0.9, z - o.back * v));
      }
    }
    for (let j = 0; j < cols; j++) {
      const [x, y, z] = o.top[j];
      this.pinned.push(new THREE.Vector3(x - o.anchorRest[0], y - o.anchorRest[1], z - o.anchorRest[2]));
    }
    const link = (a: number, b: number) => this.links.push({ a, b, len: this.rest[a].distanceTo(this.rest[b]) });
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const k = i * cols + j;
        if (j + 1 < cols) link(k, k + 1);
        if (i + 1 < rows) link(k, k + cols);
        if (i + 1 < rows && j + 1 < cols) link(k, k + cols + 1), link(k + 1, k + cols);
        if (i + 2 < rows) link(k, k + 2 * cols);
        if (j + 2 < cols) link(k, k + 2);
      }
    }
    // le maillage : des triangles, deux faces, les couleurs par sommet (clairs vers les pointes)
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(cols * rows * 3);
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(cols * rows * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const dark = new THREE.Color(o.dark), light = new THREE.Color(o.light), c = new THREE.Color();
    const col: number[] = [], idx: number[] = [];
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const v = i / (rows - 1);
        const tip = Math.min(1, Math.max(0, (v - 0.45) / 0.55));
        // des mèches : chaque colonne a sa teinte, et les pointes sont plus claires
        const clump = 0.9 + 0.2 * hash(j * 1.7 + i * 0.31);
        c.copy(dark).lerp(light, tip * tip * (i === rows - 1 && j % 2 === 0 ? 1 : 0.65)).multiplyScalar(clump);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i + 1 < rows; i++) {
      for (let j = 0; j + 1 < cols; j++) {
        const a = i * cols + j, b = a + 1, d = a + cols, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 6, specular: 0x050505 }));
    this.mesh.frustumCulled = false;
    this.mesh.userData.keep = true;
    this.mesh.userData.fur = false;
    this.write();
  }

  /** Une position du repère du modèle (au repos) dans le monde, pour l'état de départ. */
  private restWorld(k: number, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.rest[k]).applyMatrix4(this.o.frame.matrixWorld);
  }

  private reset(): void {
    this.o.frame.updateMatrixWorld(true);
    const { cols, rows } = this;
    this.cur = [];
    this.old = [];
    for (let k = 0; k < cols * rows; k++) {
      this.cur.push(this.restWorld(k, new THREE.Vector3()));
      this.old.push(this.cur[k].clone());
    }
    this.scale = this.o.frame.matrixWorld.getMaxScaleOnAxis();
    this.ready = true;
    this.acc = 0;
  }

  /** Un point lié à une articulation, dans le monde. */
  private attached(obj: THREE.Object3D, rest: V3, origin: V3, out: THREE.Vector3): THREE.Vector3 {
    return out.set(rest[0] - origin[0], rest[1] - origin[1], rest[2] - origin[2]).applyMatrix4(obj.matrixWorld);
  }

  /** Avance de `dt` secondes : à appeler après l'animation du personnage. */
  update(dt: number): void {
    const { o, cols, rows } = this;
    o.frame.updateMatrixWorld(true);
    const s = o.frame.matrixWorld.getMaxScaleOnAxis();
    if (!this.ready || Math.abs(s - this.scale) > this.scale * 0.01) this.reset();
    this.acc += Math.min(dt, 0.05);
    // devant le personnage, dans le monde (pour que la traînée suive son orientation)
    const fwd = new THREE.Vector3(0, 0, 1).transformDirection(o.frame.matrixWorld);
    const g = GRAVITY * s;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    // les corps durs, dans le monde, une fois par image
    const hard = o.colliders.map((c) => ({
      a: this.attached(c.a, c.aRest, c.aOrigin, new THREE.Vector3()),
      b: c.b ? this.attached(c.b, c.bRest!, c.bOrigin!, new THREE.Vector3()) : null,
      r: c.r * s,
    }));
    let guard = 0;
    while (this.acc >= STEP && guard++ < 6) {
      this.acc -= STEP;
      // la rangée du haut suit le dos
      for (let j = 0; j < cols; j++) {
        this.old[j].copy(this.cur[j]);
        this.cur[j].copy(this.pinned[j]).applyMatrix4(o.anchor.matrixWorld);
      }
      for (let k = cols; k < cols * rows; k++) {
        const p = this.cur[k], q = this.old[k];
        // vitesse du point ; la cape freine surtout dans le sens avant / arrière (elle traîne derrière)
        d.copy(p).sub(q).divideScalar(STEP);
        const along = d.dot(fwd);
        d.addScaledVector(fwd, -along);
        a.copy(fwd).multiplyScalar(-DRAG * along).addScaledVector(d, -DRAG_SIDE);
        a.y -= g;
        this.tmp.copy(p);
        p.addScaledVector(p.clone().sub(q), DAMP).addScaledVector(a, STEP * STEP);
        q.copy(this.tmp);
      }
      for (let it = 0; it < 4; it++) {
        for (const l of this.links) {
          const pa = this.cur[l.a], pb = this.cur[l.b];
          d.copy(pb).sub(pa);
          const len = d.length() || 1e-6;
          const diff = (len - l.len * s) / len;
          const wa = l.a < cols ? 0 : 1, wb = l.b < cols ? 0 : 1;
          const w = wa + wb;
          if (!w) continue;
          pa.addScaledVector(d, (diff * wa) / w);
          pb.addScaledVector(d, (-diff * wb) / w);
        }
        for (let k = cols; k < cols * rows; k++) this.collide(this.cur[k], hard, a, b);
      }
    }
    this.write();
  }

  /** Repousse un point hors des corps durs. */
  private collide(p: THREE.Vector3, hard: { a: THREE.Vector3; b: THREE.Vector3 | null; r: number }[], a: THREE.Vector3, b: THREE.Vector3): void {
    for (const h of hard) {
      if (h.b) {
        a.copy(h.b).sub(h.a);
        const t = Math.min(1, Math.max(0, b.copy(p).sub(h.a).dot(a) / (a.lengthSq() || 1)));
        b.copy(h.a).addScaledVector(a, t);
      } else b.copy(h.a);
      a.copy(p).sub(b);
      const dist = a.length();
      if (dist < h.r && dist > 1e-6) p.addScaledVector(a, (h.r - dist) / dist);
    }
  }

  /** Écrit les sommets (repère du modèle) et recalcule les normales. */
  private write(): void {
    const geo = this.mesh.geometry;
    if (this.ready) {
      this.inv.copy(this.o.frame.matrixWorld).invert();
      this.cur.forEach((p, k) => {
        this.tmp.copy(p).applyMatrix4(this.inv);
        this.pos.set([this.tmp.x, this.tmp.y, this.tmp.z], k * 3);
      });
    } else this.rest.forEach((p, k) => this.pos.set([p.x, p.y, p.z], k * 3));
    geo.getAttribute("position").needsUpdate = true;
    geo.computeVertexNormals();
  }
}
