/** The little of glTF 2.0 the converter needs: nodes, accessors and skinned meshes of a `.gltf` or `.glb` file. */
import * as THREE from "three";

export interface Primitive {
  /** Name of the mesh node, then of its material. */
  name: string;
  material: string;
  position: number[];
  normal: number[];
  uv: number[];
  joints: number[];
  weights: number[];
  index: number[];
}

export interface Model {
  json: any;
  /** Joint names, in the order of the skin. */
  joints: string[];
  /** Parent of each joint (-1 = the root). */
  parents: number[];
  rest: { position: THREE.Vector3; quaternion: THREE.Quaternion }[];
  /** World matrix of each joint at rest. */
  world: THREE.Matrix4[];
  /** Inverse bind matrix of each joint. */
  inverse: THREE.Matrix4[];
  accessor(i: number): number[];
  primitives(): Primitive[];
}

const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
/** componentType -> bytes, reader, value of 1 when normalized. */
const TYPES: Record<number, [number, keyof DataView, number]> = {
  5121: [1, "getUint8", 255], 5123: [2, "getUint16", 65535], 5125: [4, "getUint32", 1], 5126: [4, "getFloat32", 1],
};

export function loadModel(path: string): Model {
  const raw = Deno.readFileSync(path);
  let json: any, glbBin: Uint8Array | undefined;
  if (path.endsWith(".glb")) {
    const n = new DataView(raw.buffer).getUint32(12, true);
    json = JSON.parse(new TextDecoder().decode(raw.subarray(20, 20 + n)));
    glbBin = raw.subarray(20 + n + 8);
  } else json = JSON.parse(new TextDecoder().decode(raw));
  const dir = path.slice(0, Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) + 1);
  const buffers: Uint8Array[] = json.buffers.map((b: any) => b.uri ? Deno.readFileSync(dir + decodeURIComponent(b.uri)) : glbBin!);

  const accessor = (i: number): number[] => {
    const a = json.accessors[i], view = json.bufferViews[a.bufferView];
    const [bytes, get, one] = TYPES[a.componentType];
    const size = SIZE[a.type], stride = view.byteStride ?? bytes * size, buf = buffers[view.buffer];
    const data = new DataView(buf.buffer, buf.byteOffset + (view.byteOffset ?? 0) + (a.byteOffset ?? 0));
    const out: number[] = [];
    for (let e = 0; e < a.count; e++) {
      for (let c = 0; c < size; c++) out.push((data[get] as any).call(data, e * stride + c * bytes, true) / (a.normalized ? one : 1));
    }
    return out;
  };

  const skin = json.skins[0];
  const nodes: number[] = skin.joints;
  const joints: string[] = nodes.map((i) => json.nodes[i].name);
  const parents = nodes.map((i) => nodes.findIndex((p) => json.nodes[p].children?.includes(i)));
  const rest = nodes.map((i) => ({
    position: new THREE.Vector3(...(json.nodes[i].translation ?? [0, 0, 0]) as [number, number, number]),
    quaternion: new THREE.Quaternion(...(json.nodes[i].rotation ?? [0, 0, 0, 1]) as [number, number, number, number]),
  }));
  const world: THREE.Matrix4[] = [];
  const solve = (j: number): THREE.Matrix4 => world[j] ??= new THREE.Matrix4()
    .compose(rest[j].position, rest[j].quaternion, new THREE.Vector3(1, 1, 1))
    .premultiply(parents[j] < 0 ? new THREE.Matrix4() : solve(parents[j]));
  joints.forEach((_, j) => solve(j));
  const ibm = accessor(skin.inverseBindMatrices);
  const inverse = joints.map((_, j) => new THREE.Matrix4().fromArray(ibm, j * 16));

  const primitives = () =>
    json.nodes.filter((n: any) => n.mesh !== undefined).flatMap((n: any) =>
      json.meshes[n.mesh].primitives.map((p: any): Primitive => ({
        name: n.name,
        material: json.materials[p.material].name,
        position: accessor(p.attributes.POSITION),
        normal: accessor(p.attributes.NORMAL),
        uv: accessor(p.attributes.TEXCOORD_0),
        joints: accessor(p.attributes.JOINTS_0),
        weights: accessor(p.attributes.WEIGHTS_0),
        index: accessor(p.indices),
      }))
    );

  return { json, joints, parents, rest, world, inverse, accessor, primitives };
}
