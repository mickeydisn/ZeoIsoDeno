/** The blocks that hold the age: a monument, or the first of a trade nobody in the city has. */
import type { GrowKind } from "../../growing/types.ts";
import type { Hands } from "../act/hands.ts";

export const firstOf = (p: Hands, kind: GrowKind): boolean => kind.role === "monument" || !!kind.gives?.work && !p.all(kind.gives.work.build).some((q) => q.built);
