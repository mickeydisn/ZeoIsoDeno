/// <reference lib="dom" />
/**
 * The sculpted characters (made by sculpt.py, one `.data.ts` each): one skinned
 * mesh that bends with the rigger's joints, so every pose and animation of the
 * rigger plays on it. Colours come from a palette by role, the look of each
 * material (cloth, fur, skin, metal...) from `look/cloth.ts`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { sculptedMaterial, visorMaterial } from "../../look/cloth.ts";
import type { Vec3 } from "../types.ts";

export interface SculptData {
  meta: {
    /** Degrees the arms are lifted in the bind pose. */
    arm: number;
    /** From the soles to the top, in the rigger's units. */
    height: number;
    vertices: number;
    lo: number[];
    hi: number[];
    bones: string[];
    /** Where each joint sits in its parent, at rest. */
    base: Record<string, number[]>;
    roles: string[];
    groups: { name: string; start: number; count: number }[];
  };
  position: string;
  normal: string;
  index: string;
  skinIndex: string;
  skinWeight: string;
  shade: string;
  role: string;
  material: string;
}

const bytes = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** What does not depend on the colours, decoded once per character. */
interface Shape {
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  skinIndex: Uint8Array;
  skinWeight: Float32Array;
  shade: Uint8Array;
  role: Uint8Array;
  material: Float32Array;
}
const shapes = new Map<SculptData, Shape>();

function shapeOf(d: SculptData): Shape {
  let s = shapes.get(d);
  if (s) return s;
  const { lo, hi } = d.meta, q = new Uint16Array(bytes(d.position).buffer);
  const sw = bytes(d.skinWeight), weight = new Float32Array(sw.length);
  for (let i = 0; i < sw.length; i += 4) {
    const sum = sw[i] + sw[i + 1] + sw[i + 2] + sw[i + 3] || 1;
    for (let k = 0; k < 4; k++) weight[i + k] = sw[i + k] / sum;
  }
  s = {
    position: Float32Array.from(q, (v, i) => lo[i % 3] + (v / 65535) * (hi[i % 3] - lo[i % 3])),
    normal: Float32Array.from(new Int8Array(bytes(d.normal).buffer), (v) => v / 127),
    index: new Uint32Array(bytes(d.index).buffer),
    skinIndex: bytes(d.skinIndex),
    skinWeight: weight,
    shade: bytes(d.shade),
    role: bytes(d.role),
    material: Float32Array.from(bytes(d.material)),
  };
  shapes.set(d, s);
  return s;
}

/** The joints' rest places of a sculpted character (the species' `skeleton`). */
export const skeletonOf = (d: SculptData): Record<string, Vec3> =>
  Object.fromEntries(Object.entries(d.meta.base).map(([k, v]) => [k, v as Vec3]));

/** The parts with layers of fur round them, seen from near. */
const FURRY = ["tunic", "wraps", "hair", "beard"], LAYERS = 6;

/** The parts drawn see-through, apart from the rest. */
const CLEAR = "visor";

/**
 * The character's meshes on the rigger's joints (already at their rest places).
 * `palette`: the colour of each role; `hide`: parts left out.
 */
export function sculptMeshes(
  d: SculptData,
  joints: Record<string, THREE.Group>,
  palette: Record<string, string>,
  hide: string[] = [],
): THREE.SkinnedMesh[] {
  const s = shapeOf(d), n = d.meta.vertices;
  const roles = d.meta.roles.map((r) => new THREE.Color(palette[r] ?? "#ff00ff"));
  const color = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const c = roles[s.role[i]], k = s.shade[i] / 128;
    color[i * 3] = c.r * k, color[i * 3 + 1] = c.g * k, color[i * 3 + 2] = c.b * k;
  }
  const attributes = {
    position: new THREE.BufferAttribute(s.position, 3),
    normal: new THREE.BufferAttribute(s.normal, 3),
    color: new THREE.BufferAttribute(color, 3),
    skinIndex: new THREE.BufferAttribute(s.skinIndex, 4),
    skinWeight: new THREE.BufferAttribute(s.skinWeight, 4),
    aMat: new THREE.BufferAttribute(s.material, 1),
    aShell: new THREE.BufferAttribute(new Float32Array(n), 1),
  };

  // the bind pose: rest, the arms lifted
  const bones = d.meta.bones.map((b) => joints[b]), turn = THREE.MathUtils.degToRad(d.meta.arm);
  let root: THREE.Object3D = joints.hips;
  while (root.parent) root = root.parent;
  const keep = bones.map((b) => b.quaternion.clone());
  d.meta.bones.forEach((b, i) => bones[i].rotation.set(0, 0, b === "shL" ? -turn : b === "shR" ? turn : 0));
  root.updateMatrixWorld(true);
  // the sculpture's frame is the parent of the hips
  const frame = new THREE.Matrix4().copy(joints.hips.parent!.matrixWorld);
  const inverses = bones.map((b) => new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(frame));
  bones.forEach((b, i) => b.quaternion.copy(keep[i]));
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones as unknown as THREE.Bone[], inverses);

  const make = (groups: { start: number; count: number }[], material: THREE.Material): THREE.SkinnedMesh => {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
    const index = new Uint32Array(groups.reduce((t, x) => t + x.count, 0));
    let at = 0;
    for (const x of groups) index.set(s.index.subarray(x.start, x.start + x.count), at), at += x.count;
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const m = new THREE.SkinnedMesh(g, material);
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    return m;
  };
  const shown = d.meta.groups.filter((x) => !hide.includes(x.name));
  const out = [make(shown.filter((x) => x.name !== CLEAR), sculptedMaterial(palette.iris))];
  const furry = shown.filter((x) => FURRY.includes(x.name));
  if (furry.length) {
    const m = make(furry, sculptedMaterial(palette.iris, true));
    m.geometry = layers(m.geometry, LAYERS);
    m.userData.fur = true;
    out.push(m);
  }
  const clear = shown.filter((x) => x.name === CLEAR);
  if (clear.length) out.push(make(clear, visorMaterial()));
  return out;
}

/** The surface `count` times over, each time further from the skin (aShell). */
function layers(g: THREE.BufferGeometry, count: number): THREE.BufferGeometry {
  const index = g.index!.array, at = new Map<number, number>();
  for (const i of Array.from(index)) if (!at.has(i)) at.set(i, at.size);
  const from = [...at.keys()], out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const src = (a as THREE.BufferAttribute).array as Float32Array, k = a.itemSize;
    const dst = new (src.constructor as Float32ArrayConstructor)(from.length * k * count);
    for (let l = 0; l < count; l++) {
      from.forEach((i, j) => {
        for (let c = 0; c < k; c++) dst[(l * from.length + j) * k + c] = name === "aShell" ? (l + 1) / count : src[i * k + c];
      });
    }
    out.setAttribute(name, new THREE.BufferAttribute(dst, k));
  }
  const faces = new Uint32Array(index.length * count);
  for (let l = 0; l < count; l++) for (let j = 0; j < index.length; j++) faces[l * index.length + j] = l * from.length + at.get(index[j])!;
  out.setIndex(new THREE.BufferAttribute(faces, 1));
  return out;
}
