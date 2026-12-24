/**
 * WebPersistence service for managing tile deltas in IndexedDB.
 * Provides save/load functionality for chunk deltas.
 */

import { mapDB, type MapWebDatabase } from "../db/mapWebDatabase.ts";
import { log } from "@iso-engine/core/log.ts";

export class MapWebPersistence {
  private initialized = false;
  private saveQueue: Map<string, { deltas: any[]; at: number }> = new Map();
  private saveTimeout: number | null = null;
  private flushing: Promise<void> | null = null;
  private readonly SAVE_DEBOUNCE_MS = 1000; // Debounce saves by 1 second

  /** `db`: the world's IndexedDB (default: the default world's). */
  constructor(public readonly db: MapWebDatabase = mapDB) {}

  async init(): Promise<void> {
    if (this.initialized) return;
    await this.db.init();
    this.initialized = true;
    log.debug("[WebPersistence] Initialized");
  }

  /**
   * Save deltas for a chunk. Uses debouncing to batch multiple saves.
   * at (ms): when the chunk changed.
   */
  async saveChunkDeltas(
    cx: number,
    cy: number,
    deltas: any[],
    at = Date.now(),
  ): Promise<void> {
    if (!this.initialized) await this.init();
    // An empty list clears the chunk (a reset); the caller decides.

    const key = `${cx}_${cy}`;
    this.saveQueue.set(key, { deltas, at });

    // Skip scheduling a new timeout if we're currently flushing —
    // the flush will re-arm itself at the end if new data arrived.
    if (this.flushing) return;

    // Clear existing timeout
    if (this.saveTimeout !== null) {
      clearTimeout(this.saveTimeout);
    }

    // Debounce the save
    this.saveTimeout = setTimeout(async () => {
      await this.flushSaveQueue();
    }, this.SAVE_DEBOUNCE_MS) as unknown as number;
  }

  /**
   * Force immediate save of all queued deltas.
   * Safe to call concurrently: only one flush loop runs at a time, and every
   * caller waits for its end.
   */
  flushSaveQueue(): Promise<void> {
    this.flushing ??= this.drainSaveQueue();
    return this.flushing;
  }

  private async drainSaveQueue(): Promise<void> {
    await Promise.resolve(); // `flushing` is set before the drain can end
    try {
      // Keep draining until the queue stays empty after a pass
      while (this.saveQueue.size > 0) {
        const entries = Array.from(this.saveQueue.entries());
        this.saveQueue.clear();

        for (const [key, { deltas, at }] of entries) {
          const [cx, cy] = key.split("_").map(Number);
          try {
            await this.db.saveDeltas(cx, cy, deltas, at);
            log.debug(
              `[WebPersistence] Saved ${deltas.length} deltas for chunk ${cx}_${cy}`,
            );
          } catch (error) {
            log.error(
              `[WebPersistence] Failed to save deltas for chunk ${cx}_${cy}:`,
              error,
            );
          }
        }
      }
    } finally {
      this.flushing = null;
      // Re-arm the timeout if new entries were added while we were flushing
      if (this.saveQueue.size > 0) {
        this.saveTimeout = setTimeout(async () => {
          await this.flushSaveQueue();
        }, this.SAVE_DEBOUNCE_MS) as unknown as number;
      }
    }
  }

  /**
   * Load deltas for a specific chunk.
   */
  async loadChunkDeltas(cx: number, cy: number): Promise<any[]> {
    if (!this.initialized) await this.init();

    try {
      const deltas = await this.db.loadDeltas(cx, cy);
      log.debug(
        `[WebPersistence] Loaded ${deltas.length} deltas for chunk ${cx}_${cy}`,
      );
      return deltas;
    } catch (error) {
      log.error(
        `[WebPersistence] Failed to load deltas for chunk ${cx}_${cy}:`,
        error,
      );
      return [];
    }
  }

  /**
   * Check if a chunk has saved deltas.
   */
  async hasChunkDeltas(cx: number, cy: number): Promise<boolean> {
    if (!this.initialized) await this.init();
    return this.db.hasDeltas(cx, cy);
  }

  /**
   * Get all saved chunk IDs.
   */
  async getAllSavedChunkIds(): Promise<string[]> {
    if (!this.initialized) await this.init();
    return this.db.getAllChunkIds();
  }
}
