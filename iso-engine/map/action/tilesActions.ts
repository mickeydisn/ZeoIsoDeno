import type { FactoryMap } from "../factory/factoryMap.ts";
import { Tile } from "../object/tile.ts";
import { ACTION_REGISTRY } from "./actions/registry.ts";
import { ActionContext, BaseTileActionConfig, TileActionConf } from "./utils/types.ts";
import type { Chunk } from "../object/chunk.ts";

export type ChunkSaver = { markChunkDirty(chunk: Chunk): void };


export class TilesActions {
  // ─── State ──────────────────────────────────────────────────────────────────

  private ctx: ActionContext;

  /** Dispatch table built once from the registry */
  private index: Record<string, (conf: BaseTileActionConfig) => void> = {};

  // ─── Constructor ────────────────────────────────────────────────────────────

  private saver: ChunkSaver;

  constructor(fm: FactoryMap, saver: ChunkSaver) {
    this.saver = saver;

    this.ctx = {
      fm,
      listTilesUpdated: new Set<Tile>(),
      listTilesWithTempItems: [],
    };

    // Register every action from the catalogue
    for (const action of ACTION_REGISTRY) {
      this.index[action.key] = (conf) =>
        action.execute(conf as never, this.ctx);
    }
  }

  // ─── Public surface (unchanged API) ─────────────────────────────────────────

  get listTilesUpdated(): Set<Tile> {
    return this.ctx.listTilesUpdated;
  }

  get listTilesWithTempItems(): Tile[] {
    return this.ctx.listTilesWithTempItems;
  }

  doAction(conf: TileActionConf): void {
    if (conf.func && this.index[conf.func]) {
      this.index[conf.func](conf);
      this.handleAutoSave();
    }
  }

  doActions(confs: TileActionConf[]): void {
    for (const conf of confs) {
      this.doAction(conf);
    }
    this.handleAutoSave();
  }

  /**
   * Identifies chunks affected by recent tile updates and marks them for saving.
   */
  private handleAutoSave(): void {
    if (this.ctx.listTilesUpdated.size === 0) return;

    const affectedChunks = new Set<any>();
    this.ctx.listTilesUpdated.forEach((tile) => {
      const chunk = this.ctx.fm.getExistingChunk(tile.cx, tile.cy);
      if (chunk) {
        affectedChunks.add(chunk);
      }
    });

    affectedChunks.forEach((chunk) => {
      this.saver.markChunkDirty(chunk);
    });

    // Clear the updated list after processing
    this.ctx.listTilesUpdated.clear();
  }

  /** Clears every transient preview item placed on tiles */
  clearAllTemporaryItems(): void {
    this.ctx.listTilesWithTempItems.forEach((tile) =>
      tile.clearTemporaryItems()
    );
    this.ctx.listTilesWithTempItems = [];
  }
}
