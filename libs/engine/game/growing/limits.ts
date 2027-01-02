/** What a growing building can never take again: for the window, which then stops offering it. Pure. */
import { isFree } from "./free.ts";
import { growRoom } from "./room.ts";
import type { GrowsDef } from "./types.ts";

/**
 * The kinds at their last limit after the units `done` (and ordered): the size, the last tier of the kind, or of the
 * kinds that work. A research still to do is not a limit.
 */
export function growFinal(g: GrowsDef, done: { kind: string; n: number }[], units: { kind: string; n: number }[] = []): Set<string> {
  const room = growRoom(g, done, units), last = g.tiers?.at(-1);
  const working = g.kinds.reduce((n, k) => n + (k.gives?.work ? room.kinds.find((x) => x.id === k.id)!.count : 0), 0);
  return new Set(g.kinds.filter((k) => {
    const n = room.kinds.find((x) => x.id === k.id)!.count;
    if (isFree(k)) return n >= room.kinds.find((x) => x.id === k.id)!.limit;
    return room.total >= g.max || n >= (k.most ?? g.max) || n >= (last?.most[k.id] ?? g.max) || (!!k.gives?.work && working >= (last?.working ?? g.max));
  }).map((k) => k.id));
}
