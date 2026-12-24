/** What every figure shares, made once: the files, the atlas, the baked poses, the materials and the geometries. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Sex } from "./format.ts";
import { loadPeople, type People } from "./load.ts";
import { makeAtlas, makeRelief } from "./atlas.ts";
import { type ClipName, CLIPS, Poser } from "./poser.ts";
import { peopleMaterials } from "./material.ts";
import { buildPerson } from "./merge.ts";
import { facetMaterials, facetPerson } from "./facet/figure.ts";
import { wearsFacets } from "./facet/style.ts";
import { sheetMaterials, sheetPerson } from "./sheet/figure.ts";
import { Retarget } from "./sheet/retarget.ts";
import { type Look, lookKey, outfit, type Stance } from "./outfit.ts";
import type { Shape } from "./body.ts";

/** Poses baked a second. */
const RATE = 16;

export interface Baked {
  /** First row and number of rows of each clip in the pose texture. */
  clips: Record<ClipName, { first: number; count: number; seconds: number }>;
  materials: ReturnType<typeof peopleMaterials>;
  /** Height at rest in metres; distance of one cycle of walk and run, in heights. */
  height: number;
  stride: { Walk: number; Run: number };
  /** A darker shadow at the feet. */
  grounded: boolean;
}

export class Kit {
  private baked = new Map<string, Baked>();
  private geometries = new Map<string, THREE.BufferGeometry>();
  private atlas: THREE.Texture;
  private relief: THREE.Texture;

  constructor(readonly people: People) {
    this.atlas = makeAtlas(people);
    this.relief = makeRelief(people);
  }

  private bake(sex: Sex, shape: Shape, stance: Stance, facet: boolean): Baked {
    const sheet = stance.own ? this.people.sheet : undefined;
    // the player keeps a dark line round him from far: he is small on the screen
    const bold = !!stance.hero;
    const poser = new Poser(this.people, sex, shape, stance);
    const painted = sheet && new Retarget(this.people, sex, sheet, poser);
    const joints = sheet ? sheet.file.names.length + 1 : this.people.file.joints.length + 3;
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
      for (let i = 0; i < count; i++) (painted ?? poser).write(name, i / count, data, (first + i) * joints * 12);
    }
    const poses = new THREE.DataTexture(data, joints * 3, rows, THREE.RGBAFormat, THREE.FloatType);
    poses.needsUpdate = true;
    const height = 1.83;
    const legs = painted?.legs ?? 1;
    const stride = { Walk: poser.stride("walk") * legs / height, Run: poser.stride("run") * legs / height };
    const materials = sheet ? sheetMaterials(poses, sheet) as unknown as ReturnType<typeof peopleMaterials> : facet ? facetMaterials(poses) as unknown as ReturnType<typeof peopleMaterials> : peopleMaterials(this.atlas, this.relief, poses, bold);
    return { clips, materials, height, stride, grounded: facet || !!sheet };
  }

  /** The poses and materials of this person, baked at the first of its sex, shape and stance. */
  of(look: Look): Baked {
    const key = lookKey(look);
    let made = this.looks.get(key);
    if (made) return made;
    const o = outfit(this.people.parts, look), sex = o.posed.split(" ")[0] as Sex;
    const facet = wearsFacets(look), posed = `${o.posed}${facet ? " facet" : ""}`;
    made = this.baked.get(posed);
    if (!made) this.baked.set(posed, made = this.bake(sex, o.shape, o.stance, facet));
    this.looks.set(key, made);
    return made;
  }

  private looks = new Map<string, Baked>();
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
    if (!g) {
      const o = outfit(this.people.parts, look);
      g = o.sheet && this.people.sheet ? sheetPerson(this.people.sheet, o.tool, lod >= 2) : wearsFacets(look) ? facetPerson(this.people, look) : buildPerson(this.people, look, lod);
      this.geometries.set(key, g);
    }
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
