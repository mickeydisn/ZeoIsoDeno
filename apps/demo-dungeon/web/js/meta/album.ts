/** The photographs of the towns that were built, the best one of each. Apart from the progress: they are large. */
import type { Kept } from "../town/panel.ts";
import type { TownId } from "../town/towns.ts";
import type { Store } from "./progress.ts";

export const ALBUM = "demo-dungeon:album";
export class Album {
  private all: Partial<Record<TownId, Kept>> = {};
  constructor(private store: Store) {
    try {
      const had = JSON.parse(store.getItem(ALBUM) ?? "null");
      if (had && typeof had === "object") this.all = had;
    } catch { /* it cannot be read: an empty one */ }
  }
  private save(): void {
    try {
      this.store.setItem(ALBUM, JSON.stringify(this.all));
    } catch { /* private mode, quota */ }
  }
  of = (id: TownId): Kept | undefined => this.all[id];
  get size(): number {
    return Object.keys(this.all).length;
  }
  /** Kept if it is the best of that town; true: it is. */
  keep(id: TownId, k: Kept): boolean {
    if ((this.all[id]?.score ?? -1) >= k.score) return false;
    return this.all[id] = k, this.save(), true;
  }
  clear(): void {
    this.all = {}, this.save();
  }
}
