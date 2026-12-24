/** Voxel Environment: undo / redo of the models and sheets being edited, all in one history (no DOM). */
import { SnapshotHistory } from "../../../libs/web/history.ts";
import type { ModelEntry, SheetEntry } from "./types.ts";

type Snapshot = [string, unknown][];

export class ConfHistory {
  private history = new SnapshotHistory<Snapshot>([]);
  private names = "";

  private snapshot(models: Map<string, ModelEntry>, sheets: Map<string, SheetEntry>): Snapshot {
    return [
      ...[...models].map(([n, e]): [string, unknown] => [`model:${n}`, e.conf]),
      ...[...sheets].map(([n, e]): [string, unknown] => [`sheet:${n}`, e.conf]),
    ];
  }

  /** Call after every change. A file added or removed (load, duplicate, delete) starts again. */
  track(models: Map<string, ModelEntry>, sheets: Map<string, SheetEntry>, coalesce?: string): void {
    const state = this.snapshot(models, sheets), names = state.map(([n]) => n).join();
    if (names === this.names) return this.history.commit(state, coalesce);
    this.names = names;
    this.history.reset(state);
  }

  /** Puts the step before (or after) back into the entries. False: there is none. */
  step(models: Map<string, ModelEntry>, sheets: Map<string, SheetEntry>, way: "undo" | "redo"): boolean {
    const state = this.history[way]();
    for (const [key, conf] of state ?? []) {
      const [kind, name] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
      const entry = (kind === "model" ? models : sheets).get(name);
      if (entry) entry.conf = conf as typeof entry.conf;
    }
    return !!state;
  }

  get canUndo(): boolean {
    return this.history.canUndo;
  }

  get canRedo(): boolean {
    return this.history.canRedo;
  }

  seal(): void {
    this.history.seal();
  }
}
