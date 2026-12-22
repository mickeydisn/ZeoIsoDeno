/** Building Graph: undo / redo of the config of the open file (no DOM). */
import { SnapshotHistory } from "../../../libs/web/history.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";

export class GraphHistory {
  private history: SnapshotHistory<BuildingConfig> | null = null;
  private file = "";

  /** Call after every change. Another file open starts again. */
  track(file: string, cfg: BuildingConfig, coalesce?: string): void {
    if (this.history && file === this.file) return this.history.commit(cfg, coalesce);
    this.file = file;
    this.history = new SnapshotHistory(cfg);
  }

  /** The config to put back, or null. */
  step(way: "undo" | "redo"): BuildingConfig | null {
    return this.history?.[way]() ?? null;
  }

  get canUndo(): boolean {
    return !!this.history?.canUndo;
  }

  get canRedo(): boolean {
    return !!this.history?.canRedo;
  }

  seal(): void {
    this.history?.seal();
  }
}
