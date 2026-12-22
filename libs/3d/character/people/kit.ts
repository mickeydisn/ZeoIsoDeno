/** What every figure shares, made once: the files, the atlas, the baked poses, the materials and the geometries. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Sex } from "./format.ts";
import { loadPeople, type People } from "./load.ts";
import { makeAtlas, makeRelief } from "./atlas.ts";
import { type ClipName, CLIPS, Poser } from "./poser.ts";
import { peopleMaterials } from "./material.ts";
import { buildPerson } from "./merge.ts";
import { type Look, lookKey, outfit } from "./outfit.ts";

/** Poses baked a second. */
const RATE = 16;

export interface Baked {
  /** First row and number of rows of each clip in the pose texture. */
  clips: Record<ClipName, { first: number; count: number; seconds: number }>;
  materials: ReturnType<typeof peopleMaterials>;
  /** Height at rest in metres; distance of one cycle of walk and run, in heights. */
  height: number;
  stride: { Walk: number; Run: number };
}

export class Kit {
  private baked = new Map<Sex, Baked>();
  private geometries = new Map<string, THREE.BufferGeometry>();
  private atlas: THREE.Texture;
  private relief: THREE.Texture;

  constructor(readonly people: People) {
    this.atlas = makeAtlas(people);
    this.relief = makeRelief(people);
    for (const sex of Object.keys(people.file.sexes) as Sex[]) this.baked.set(sex, this.bake(sex));
  }

  private bake(sex: Sex): Baked {
    const poser = new Poser(this.people, sex), joints = this.people.file.joints.length + 2;
    const names = Object.keys(CLIPS) as ClipName[], clips = {} as Baked["clips"];
    let rows = 0;
    for (const name of names) {
      const seconds = poser.duration(name), count = Math.max(8, Math.round(seconds * RATE));
      clips[name] = { first: rows, count, seconds };
      rows += count;
    }
    const data = new Float32Array(joints * 12 * rows);
    for (const name of names) {
      const { first, count } = clips[name];
      for (let i = 0; i < count; i++) poser.write(name, i / count, data, (first + i) * joints * 12);
    }
    const poses = new THREE.DataTexture(data, joints * 3, rows, THREE.RGBAFormat, THREE.FloatType);
    poses.needsUpdate = true;
    const height = 1.83;
    const stride = { Walk: poser.stride("walk") / height, Run: poser.stride("run") / height };
    return { clips, materials: peopleMaterials(this.atlas, this.relief, poses), height, stride };
  }

  of(sex: Sex): Baked {
    return this.baked.get(sex) ?? this.baked.get("male")!;
  }

  private builds = new Map<string, [number, number]>();

  /** Width and height of this person: thin, stout, old. */
  build(look: Look): [number, number] {
    const key = lookKey(look);
    let b = this.builds.get(key);
    if (!b) this.builds.set(key, b = outfit(this.people.parts, look).build);
    return b;
  }

  geometry(look: Look, lod: number): THREE.BufferGeometry {
    const key = `${lookKey(look)} ${lod}`;
    let g = this.geometries.get(key);
    if (!g) this.geometries.set(key, g = buildPerson(this.people, look, lod));
    return g;
  }
}

let loading: Promise<Kit> | undefined;
let ready: Kit | undefined;

/** Where the files are served; the player build sets `__peopleFiles`. */
const BASE = () => (globalThis as { __peopleFiles?: string }).__peopleFiles ?? "/iso-config/3d-people";

/** Loads the people once (called behind the title). */
export function loadKit(): Promise<Kit> {
  return loading ??= loadPeople(BASE()).then((people) => ready = new Kit(people)).catch((e) => {
    console.warn("People not loaded", e);
    loading = undefined;
    throw e;
  });
}

/** The kit, once loaded; until then it starts loading and nobody is drawn. */
export function kit(): Kit | undefined {
  if (!ready && typeof document !== "undefined") loadKit().catch(() => {});
  return ready;
}
