/** Any number of animals of one kind: one instanced draw, one for the dark line round them, their poses in a texture. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type AnimalFile, NORMAL_ONE, POSITION_ONE, UV_ONE } from "./format.ts";
import { type Clip, CLIPS, FRAMES, poseTable, rows } from "./motion.ts";
import { Contact } from "../people/contact.ts";

/** Width of the dark line of the drawings, in metres. */
const LINE = 0.009;

const SKIN = `
attribute vec4 aJoint, aWeight;
attribute vec3 aPose;
uniform highp sampler2D uPose;
mat4 bone(float j, int row) {
  int x = int(j) * 3;
  return mat4(texelFetch(uPose, ivec2(x, row), 0), texelFetch(uPose, ivec2(x + 1, row), 0), texelFetch(uPose, ivec2(x + 2, row), 0), vec4(0.0, 0.0, 0.0, 1.0));
}
/** The bones of this point between two rows, as rows (multiply with the vector first). */
mat4 pose() {
  int a = int(aPose.x), b = int(aPose.y);
  mat4 m = mat4(0.0);
  for (int k = 0; k < 4; k++) {
    if (aWeight[k] > 0.0) m += (bone(aJoint[k], a) * (1.0 - aPose.z) + bone(aJoint[k], b) * aPose.z) * aWeight[k];
  }
  return m;
}
`;

function skinned<M extends THREE.Material>(material: M, poses: THREE.Texture, from: string): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPose = { value: poses };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SKIN}`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = (vec4(normal, 0.0) * pose()).xyz;")
      .replace("#include <begin_vertex>", `vec3 transformed = (vec4(${from}, 1.0) * pose()).xyz;`);
  };
  material.customProgramCacheKey = () => `animal ${material.type} ${from}`;
  return material;
}

/** What one kind of animal is drawn with. */
export interface Kind {
  name: string;
  file: AnimalFile;
  geometry: THREE.BufferGeometry;
  body: THREE.Material;
  line: THREE.Material;
  depth: THREE.Material;
}

export function makeKind(name: string, file: AnimalFile, bin: ArrayBuffer, paint: THREE.Texture): Kind {
  const { mesh } = file;
  const floats = (a: ArrayLike<number>, one: number) => Float32Array.from(a, (v) => v / one);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(floats(new Int16Array(bin, ...mesh.position), POSITION_ONE), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(floats(new Int8Array(bin, ...mesh.normal), NORMAL_ONE), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(floats(new Uint16Array(bin, ...mesh.uv), UV_ONE), 2));
  geometry.setAttribute("aJoint", new THREE.BufferAttribute(new Uint8Array(bin, ...mesh.joint), 4));
  geometry.setAttribute("aWeight", new THREE.BufferAttribute(new Uint8Array(bin, ...mesh.weight), 4, true));
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, ...mesh.index), 1));
  const poses = new THREE.DataTexture(poseTable(file) as any, file.bones.length * 3, FRAMES * CLIPS.length, THREE.RGBAFormat, THREE.FloatType);
  poses.needsUpdate = true;
  const body = skinned(new THREE.MeshPhongMaterial({ map: paint, color: new THREE.Color(...file.herd.tone), shininess: 0, specular: 0x000000, side: THREE.DoubleSide }), poses, "position");
  const line = skinned(new THREE.MeshBasicMaterial({ color: 0x4a3626, side: THREE.BackSide }), poses, `position + normal * ${LINE}`);
  const depth = skinned(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), poses, "position");
  return { name, file, geometry, body, line, depth };
}

/** Reads <name>.json, .bin and .webp under `base` (the address where iso-config/3d-animals is served). */
export async function loadKind(base: string, name: string): Promise<Kind> {
  const get = async (file: string) => {
    const res = await fetch(`${base}/${file}`);
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return res;
  };
  const file: AnimalFile = await (await get(`${name}.json`)).json();
  const bin = await (await get(`${name}.bin`)).arrayBuffer();
  const paint = await new THREE.TextureLoader().loadAsync(`${base}/${name}.webp`);
  paint.flipY = false;
  paint.anisotropy = 4;
  return makeKind(name, file, bin, paint);
}

/** Every animal built (animals.json under `base`), by name. */
export async function loadKinds(base: string): Promise<Record<string, Kind>> {
  const res = await fetch(`${base}/animals.json`);
  if (!res.ok) throw new Error(`animals.json: ${res.status}`);
  const names: string[] = await res.json();
  return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await loadKind(base, name)] as const)));
}

export class Beasts {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private poses: THREE.InstancedBufferAttribute;
  private contact = new Contact(this.group);
  private matrix = new THREE.Matrix4();
  private turned = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private at = new THREE.Vector3();
  private big = new THREE.Vector3();
  private count = 0;
  private lean = new THREE.Quaternion();
  private axis = new THREE.Vector3(0, 0, 1);
  private middle = new THREE.Matrix4();

  constructor(readonly kind: Kind, private room = 96) {
    // its own per animal array on the shared points
    const g = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(kind.geometry.attributes)) g.setAttribute(name, attribute);
    g.setIndex(kind.geometry.index);
    this.poses = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aPose", this.poses);
    const body = new THREE.InstancedMesh(g, kind.body, room), line = new THREE.InstancedMesh(g, kind.line, room);
    body.customDepthMaterial = line.customDepthMaterial = kind.depth; // should a caller give the line a shadow
    body.castShadow = true;
    line.instanceMatrix = body.instanceMatrix;
    this.meshes = [body, line];
    for (const m of this.meshes) {
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
    }
  }

  /**
   * Adds one animal for this frame: its place, its turn, its size in tiles a metre, its clip; `mix` < 1 while it
   * passes from the clip it leaves.
   */
  put(x: number, y: number, z: number, heading: number, size: number, clip: Clip, cycle: number, from: Clip = clip, fromCycle = 0, mix = 1, roll = 0): void {
    if (this.count >= this.room) return;
    let [a, b, share] = rows(clip, cycle);
    if (mix < 1) [a, b, share] = [rows(from, fromCycle)[0], a, mix];
    this.poses.setXYZ(this.count, a, b, share);
    this.matrix.compose(this.at.set(x, y, z), this.turned.setFromAxisAngle(this.up, heading), this.big.setScalar(size));
    if (roll) {
      // rolled onto its side, about the middle of its body
      const half = this.kind.file.height / 2;
      this.matrix.multiply(this.middle.makeTranslation(half * Math.sin(roll), 0, 0)).multiply(this.middle.makeRotationFromQuaternion(this.lean.setFromAxisAngle(this.axis, roll)));
    }
    this.meshes[0].setMatrixAt(this.count++, this.matrix);
    if (!roll) this.contact.put(this.matrix);
  }

  /** After the `put`s of a frame: draws them, ready for the next. */
  done(): void {
    this.contact.done();
    for (const m of this.meshes) {
      m.count = this.count;
      m.visible = this.count > 0;
    }
    if (this.count) this.meshes[0].instanceMatrix.needsUpdate = this.poses.needsUpdate = true;
    this.count = 0;
  }
}
