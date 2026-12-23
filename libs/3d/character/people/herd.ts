/** Any number of figures: one instanced draw a look and a detail (two with the dark line, except the far ones). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Contact } from "./contact.ts";
import { PEOPLE_VIEW } from "./material.ts";
import { kit } from "./kit.ts";
import { wearsFacets } from "./facet/style.ts";
import { type Look, lookKey } from "./outfit.ts";
import type { ClipName } from "./poser.ts";

const SCREEN = new THREE.Vector2();

interface Group {
  meshes: THREE.InstancedMesh[];
  inst: THREE.InstancedBufferAttribute;
  tint: THREE.InstancedBufferAttribute;
  room: number;
  count: number;
}

export interface Figure {
  look: Look;
  /** 0 close, 1 near, 2 far. */
  lod: number;
  clip: ClipName;
  /** Where in the clip, in cycles (1 = the whole clip). */
  cycle: number;
  /** 0 nothing, 1 a log, 2 a sack of `color`. */
  load?: number;
  color?: number;
}

export class Herd {
  readonly group = new THREE.Group();
  private groups = new Map<string, Group>();
  private color = new THREE.Color();
  private shaped = new THREE.Matrix4();
  private size = new THREE.Vector3();
  private contact = new Contact(this.group);

  private make(look: Look, lod: number, room: number): Group {
    const k = kit()!, { materials } = k.of(look), shared = k.geometry(look, lod);
    // the same vertices, its own per figure arrays
    const g = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(shared.attributes)) g.setAttribute(name, attribute);
    g.setIndex(shared.index);
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3);
    g.setAttribute("aInst", inst);
    g.setAttribute("aTint", tint);
    const body = new THREE.InstancedMesh(g, materials.body, room);
    body.customDepthMaterial = materials.depth;
    body.castShadow = lod < 2;
    // shadows falling on so small a body only make blotches (the survivor, looked at closely, keeps them)
    body.receiveShadow = lod === 0 && look.trade === "survivor";
    body.onBeforeRender = (renderer: THREE.WebGLRenderer) => void (PEOPLE_VIEW.uHalfH.value = renderer.getSize(SCREEN).y / 2);
    const meshes: THREE.InstancedMesh[] = [body];
    if (lod < 2 && materials.line) {
      const line = new THREE.InstancedMesh(g, materials.line, room);
      line.instanceMatrix = body.instanceMatrix;
      line.customDepthMaterial = materials.depth; // should a caller give it a shadow
      meshes.push(line);
    }
    // the see-through glass of the survivor's helmet: its own triangles, the same figures
    if (shared.userData.glass) {
      const bubble = new THREE.BufferGeometry(), own = shared.userData.glass as THREE.BufferGeometry;
      for (const [name, attribute] of Object.entries(own.attributes)) bubble.setAttribute(name, attribute);
      bubble.setIndex(own.index);
      bubble.setAttribute("aInst", inst);
      const glass = new THREE.InstancedMesh(bubble, materials.glass, room);
      glass.instanceMatrix = body.instanceMatrix;
      meshes.push(glass);
    }
    for (const m of meshes) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    return { meshes, inst, tint, room, count: 0 };
  }

  /** Adds one figure for this frame, standing at `matrix` (metres to world). Nothing until the people are loaded. */
  put(f: Figure, matrix: THREE.Matrix4): void {
    const k = kit();
    if (!k) return;
    const key = `${lookKey(f.look)} ${f.lod}`;
    let g = this.groups.get(key);
    if (!g) this.groups.set(key, g = this.make(f.look, f.lod, 16));
    if (g.count >= g.room) {
      const more = this.make(f.look, f.lod, g.room * 2);
      (more.inst.array as Float32Array).set(g.inst.array);
      (more.tint.array as Float32Array).set(g.tint.array);
      (more.meshes[0].instanceMatrix.array as Float32Array).set(g.meshes[0].instanceMatrix.array);
      more.count = g.count;
      this.drop(g);
      this.groups.set(key, g = more);
    }
    const i = g.count++, clip = k.of(f.look).clips[f.clip];
    const at = (((f.cycle % 1) + 1) % 1) * clip.count, a = Math.floor(at);
    g.inst.setXYZW(i, clip.first + a, clip.first + (a + 1) % clip.count, at - a, f.load ?? 0);
    if (f.load === 2) this.color.setHex(f.color ?? 0xb09a70).toArray(g.tint.array as number[], i * 3);
    const [wide, high] = k.build(f.look);
    g.meshes[0].setMatrixAt(i, this.shaped.copy(matrix).scale(this.size.set(wide, high, wide)));
    this.contact.put(matrix);
    // a darker shadow at the feet of the player and of the faceted people: they stand on the ground
    if (wearsFacets(f.look)) this.contact.put(this.shaped.copy(matrix).scale(this.size.set(0.7, 1, 0.7)));
    if (f.look.trade === "survivor") this.contact.put(this.shaped.copy(matrix).scale(this.size.set(1.25, 1, 1.25)));
  }

  /** After the `put`s of a frame: draws them, ready for the next. */
  done(): void {
    this.contact.done();
    for (const g of this.groups.values()) {
      for (const m of g.meshes) {
        m.count = g.count;
        m.visible = g.count > 0;
      }
      if (g.count) g.meshes[0].instanceMatrix.needsUpdate = g.inst.needsUpdate = g.tint.needsUpdate = true;
      g.count = 0;
    }
  }

  private drop(g: Group): void {
    for (const m of g.meshes) this.group.remove(m);
    // the vertices stay in the kit: only this geometry's own buffers go
    for (const geometry of new Set(g.meshes.map((m) => m.geometry))) geometry.dispose();
  }

  clear(): void {
    this.contact.clear();
    for (const g of this.groups.values()) this.drop(g);
    this.groups.clear();
  }
}
