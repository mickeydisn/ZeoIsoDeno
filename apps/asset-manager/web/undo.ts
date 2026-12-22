/** Asset Manager: undo / redo of the sheet configs, one history per config (no DOM). */
import { SnapshotHistory } from "../../../libs/web/history.ts";
import type { ConfEntry } from "./types.ts";

/** Label renames not saved yet: the buildings follow them when the config is saved. */
export type Renames = Map<ConfEntry, Map<string, string>>;

type Snapshot = [ConfEntry["config"], [string, string][]];

export class EntryHistories {
  private histories = new Map<ConfEntry, SnapshotHistory<Snapshot>>();

  constructor(private readonly renames: Renames) {}

  private snapshot(entry: ConfEntry): Snapshot {
    return [entry.config, [...(this.renames.get(entry) ?? [])]];
  }

  /** The history of `entry`: call it before an edit, so its first state is kept. */
  of(entry: ConfEntry): SnapshotHistory<Snapshot> {
    let history = this.histories.get(entry);
    if (!history) this.histories.set(entry, history = new SnapshotHistory(this.snapshot(entry)));
    return history;
  }

  commit(entry: ConfEntry, coalesce?: string): void {
    this.of(entry).commit(this.snapshot(entry), coalesce);
  }

  /** Puts the step before (or after) back into `entry`. False: there is none. */
  step(entry: ConfEntry, way: "undo" | "redo"): boolean {
    const state = this.of(entry)[way]();
    if (!state) return false;
    entry.config = state[0];
    this.renames.set(entry, new Map(state[1]));
    return true;
  }

  clear(): void {
    this.histories.clear();
  }
}
