// The other I* interfaces (IWorld, ITile, IChunk, IFactory*...) were removed:
// nothing imported them. The classes in object/ and factory/ are the truth.

/**
 * Stale: the real implementations (mapServerPersistence, mapWebPersistence)
 * also take `at` / `replace` / `updatedAt` in saveChunkDeltas.
 */
export interface IMapPersistence {
  saveChunkDeltas(cx: number, cy: number, deltas: any[]): Promise<void>;
  loadChunkDeltas(cx: number, cy: number): Promise<any[]>;
}
