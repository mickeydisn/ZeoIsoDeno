/**
 * The narrow view the 3D has of a walking entity: what it reads and asks, nothing
 * of the 2D world. The iso game's `CityEntity` fits it (world/entity/walker.ts).
 */
export interface Walker {
  tile: { x: number; y: number };
  offset: { x: number; y: number };
  speed: number;
  /** Ticks left to wait before the next goal. */
  tickWaitingCount: number;
  currentGoal: unknown;
  nextGoalList: { id: string; waitCount: number }[];
  doTick(): void;
  /** Walks on another terrain (a map of tiles with `getTile`). */
  setMap(map: unknown): void;
  teleport(tile: unknown): void;
  clearGoal(): void;
  kill(): void;
}
