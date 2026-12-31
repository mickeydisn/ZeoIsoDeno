/** The free widenings of ways (`GrowKind.way`) and the lamps (`free`) are units like the others, but the size of a building never counts them. Pure. */
import type { GrowKind, GrowsDef } from "./types.ts";

/** Most units of a free kind a building takes, when its rules do not say. */
export const WAY_MOST = 8;
export const isFree = (k: GrowKind | undefined): boolean => !!(k?.way || k?.free);
export const isFreeKind = (g: GrowsDef | undefined, id: string): boolean => isFree(g?.kinds.find((k) => k.id === id));
/** The units that make the size of a building. */
export const counted = (g: GrowsDef | undefined, units: readonly { kind: string; n: number }[]): number =>
  units.reduce((n, u) => n + (isFreeKind(g, u.kind) ? 0 : u.n), 0);
