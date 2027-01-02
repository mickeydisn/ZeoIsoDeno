/// <reference lib="dom" />
/** A building in 3D in a page, with an orbit camera. Loaded on demand by the building tools (`import()`). */
import { buildingFaces } from "@iso-engine/generator/voxelBuilding/model/building.ts";
import { facesMesh } from "@iso-engine/generator/voxelBuilding/generate.ts";
import type { ColoredFace, KitConf, LookConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { EnvOrbitView } from "./voxelEnvThree.ts";

export class BuildingView3d {
  readonly el: HTMLElement;
  private readonly orbit: EnvOrbitView;
  private framed = "";

  constructor() {
    this.el = document.createElement("div");
    this.el.className = "st-view";
    this.orbit = new EnvOrbitView(this.el.appendChild(document.createElement("canvas")));
  }

  /** Draws faces as they are. */
  showFaces(faces: ColoredFace[], key: string): void {
    this.orbit.setMesh(facesMesh(faces), this.framed !== key);
    this.framed = key;
  }

  /** Grows and draws, in the first of the colours a kit lists (the 2D game's); returns what went wrong ("" if nothing). `key`: the camera moves only when it changes. */
  show(
    look: LookConf | null,
    building: BuildingConfig | null,
    kits: Record<string, KitConf>,
    o: { seed: number; grow?: number; envModels: Record<string, ModelConf>; key: string },
  ): string {
    const r = look && building ? buildingFaces(look, building, kits, { ...o, scheme: 0 }) : null;
    this.orbit.setMesh(facesMesh(r?.ok ? r.faces : []), !!r?.ok && this.framed !== o.key);
    if (r?.ok) this.framed = o.key;
    return !r ? "no 3D kit yet" : r.ok ? "" : r.error;
  }
}
