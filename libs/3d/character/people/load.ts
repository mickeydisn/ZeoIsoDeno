/** Reads iso-config/3d-people: geometries, textures, materials and clips, built once and shared by every person. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { lift } from "./fill.ts";
import { type ClipEntry, type MeshEntry, NORMAL_ONE, type PeopleFile, POSITION_ONE, QUAT_ONE, type Range, type Sex, UV_ONE } from "./format.ts";

/** Thickness of the dark line around a person, in metres. */
const LINE = 0.007;

/** A dark hull behind the mesh: the crisp silhouette. */
function lineMaterial(): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ color: 0x0c0806, side: THREE.BackSide, skinning: true });
  m.onBeforeCompile = (shader) => {
    // MeshBasicMaterial declares `normal` too, so the vertex is pushed along it before skinning
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normal * ${LINE};`);
  };
  return m;
}

export class People {
  private geometries = new Map<string, THREE.BufferGeometry>();
  private materials = new Map<string, THREE.Material>();
  private clips = new Map<string, THREE.AnimationClip>();
  readonly line = lineMaterial();

  constructor(readonly file: PeopleFile, private bin: ArrayBuffer, private textures: Record<string, THREE.Texture>) {}

  private read<T>(type: new (b: ArrayBuffer, at: number, n: number) => T, [at, n]: Range): T {
    return new type(this.bin, at, n);
  }

  private floats(type: Int16ArrayConstructor | Int8ArrayConstructor, at: Range, one: number): Float32Array {
    return Float32Array.from(this.read<Int16Array | Int8Array>(type, at), (v) => v / one);
  }

  geometry(sex: Sex, piece: string, lod: number): THREE.BufferGeometry {
    const key = `${sex} ${piece} ${lod}`;
    let g = this.geometries.get(key);
    if (g) return g;
    const m: MeshEntry = this.file.sexes[sex]!.meshes[piece].lods[lod];
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.floats(Int16Array, m.position, POSITION_ONE), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(this.floats(Int8Array, m.normal, NORMAL_ONE), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(this.floats(Int16Array, m.uv, UV_ONE), 2));
    const light = this.read<Uint8Array>(Uint8Array, m.light);
    g.setAttribute("color", new THREE.BufferAttribute(Float32Array.from({ length: light.length * 3 }, (_, i) => Math.pow(light[Math.floor(i / 3)] / 255, 1 / 3.6)), 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(this.read<Uint8Array>(Uint8Array, m.joints), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(this.read<Uint8Array>(Uint8Array, m.weights), 4, true));
    g.setIndex(new THREE.BufferAttribute(this.read<Uint16Array>(Uint16Array, m.index), 1));
    this.geometries.set(key, g);
    return g;
  }

  /** The painted texture of that name, when there is one. */
  painted(name: string): THREE.Texture | undefined {
    return this.textures[`painted:${name}`];
  }

  /** `tint` multiplies the texture (hair colour, skin tone). */
  material(texture: string, tint = 0xffffff, normal?: string): THREE.Material {
    const key = `${texture} ${tint}`;
    let m = this.materials.get(key);
    if (!m) {
      m = lift(new THREE.MeshPhongMaterial({
        map: this.textures[texture], normalMap: normal ? this.textures[normal] : null, color: tint,
        vertexColors: true, shininess: 2, specular: 0x020202, skinning: true,
      }));
      this.materials.set(key, m);
    }
    return m;
  }

  clip(sex: Sex, name: string): THREE.AnimationClip {
    const key = `${sex} ${name}`;
    let clip = this.clips.get(key);
    if (clip) return clip;
    const entry: ClipEntry = this.file.sexes[sex]!.clips[name];
    const times = (n: number) => Float32Array.from({ length: n }, (_, i) => n === 1 ? 0 : (i / (n - 1)) * entry.duration);
    const tracks: THREE.KeyframeTrack[] = entry.tracks.map((range, joint) => {
      const values = this.floats(Int16Array, range, QUAT_ONE);
      return new THREE.QuaternionKeyframeTrack(`${this.file.joints[joint]}.quaternion`, times(values.length / 4) as any, values as any);
    });
    const pelvis = this.read<Float32Array>(Float32Array, entry.pelvis);
    tracks.push(new THREE.VectorKeyframeTrack("pelvis.position", times(pelvis.length / 3) as any, pelvis as any));
    clip = new THREE.AnimationClip(name, entry.duration, tracks);
    this.clips.set(key, clip);
    return clip;
  }
}

/** Loads the files found under `base` (the address of iso-config/3d-people). */
export async function loadPeople(base: string): Promise<People> {
  const get = async (name: string) => {
    const res = await fetch(`${base}/${name}`);
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    return res;
  };
  const file: PeopleFile = await (await get("people.json")).json();
  const bin = await (await get("people.bin")).arrayBuffer();
  const loader = new THREE.TextureLoader(), textures: Record<string, THREE.Texture> = {};
  await Promise.all(["ranger", "ranger_normal", "skin_male", "hair", "eyes"].map(async (name) => {
    const t = await loader.loadAsync(`${base}/${name}.webp`);
    t.flipY = false; // the texture coordinates are glTF's
    t.anisotropy = 4;
    textures[name] = t;
  }));
  // the painted textures, if the tool painted.py has made some
  const painted: string[] = await (await get("painted.json")).json();
  await Promise.all(painted.map(async (name) => {
    const t = await loader.loadAsync(`${base}/${name}.webp`);
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; // no seam, whatever was painted
    t.anisotropy = 4;
    textures[`painted:${name}`] = t;
  }));
  return new People(file, bin, textures);
}
