/** What the two views are given of the open kit: to read, never to change. */
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import type { BuildingLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import type { AssetImages } from "../../../../libs/web/asset/assetStack.ts";

export interface Ctx<T> {
  readonly conf: T;
  readonly current: string;
  /** 3D: the set of colours; 2D: the piece. */
  readonly part: string;
  readonly prefs: Record<string, unknown>;
  readonly lib: BuildingLibrary;
  readonly envModels: Record<string, ModelConf>;
  readonly images: AssetImages;
  setPrefs(p: Record<string, unknown>): void;
  renderStage(): void;
  pick(part: string): void;
  onImages(fn: () => void): void;
  run(job: () => Promise<unknown>): void;
}
