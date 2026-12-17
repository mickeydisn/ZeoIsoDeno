import type { MapStore } from "../store.ts";
import { ACTION_REGISTRY, type MapAction } from "./actions/registry.ts";
import type { ActionContext, BaseTileActionConfig, TileAction } from "./utils/types.ts";

/** Runs tile actions (`cmd.*`) on a map. Knows no saving: listen to `map.onChange`. */
export class MapActions {
  private ctx: ActionContext;

  /** Dispatch table built from the registry, plus what `register` adds. */
  private index: Record<string, (conf: BaseTileActionConfig) => void> = {};

  constructor(map: MapStore) {
    this.ctx = { map };
    for (const action of ACTION_REGISTRY) this.register(action);
  }

  /** Add an action (the game adds the ones that only make sense in the game). */
  register<K extends string, C extends BaseTileActionConfig>(action: TileAction<K, C>): void {
    this.index[action.key] = (conf) => action.execute(conf as C, this.ctx);
  }

  doAction(conf: MapAction): void {
    this.index[conf.func]?.(conf);
  }

  doActions(confs: MapAction[]): void {
    for (const conf of confs) this.doAction(conf);
  }
}
