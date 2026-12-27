/** The free widenings of ways (`GrowKind.way`) are units like the others, but the size of a building never counts them. Pure. */
import type { GrowsDef } from "./growTypes.ts";

/** Most units of a free kind a building takes, when its rules do not say. */
export const WAY_MOST = 8;
export const isWayKind = (g: GrowsDef | undefined, id: string): boolean => !!g?.kinds.find((k) => k.id === id)?.way;
/** The units that make the size of a building. */
export const counted = (g: GrowsDef | undefined, units: readonly { kind: string; n: number }[]): number =>
  units.reduce((n, u) => n + (isWayKind(g, u.kind) ? 0 : u.n), 0);
