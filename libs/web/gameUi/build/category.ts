/** The family of a building: for the tabs of a build menu and for the colours of the map. Pure. */
import type { BuildDef } from "@iso-engine/game/types.ts";

/** Each building has one, whatever its role: camp, home, gather, make, move, town. */
export function categoryOf(b: BuildDef, builds: readonly BuildDef[] = []): string {
  if (b.grows && !b.houses && b.role !== "depot") {
    // a growing building goes with what most of its parts work as
    const n = new Map<string, number>();
    for (const k of b.grows.kinds) {
      const work = builds.find((x) => x.id === k.gives?.work?.build);
      if (work) n.set(categoryOf(work), (n.get(categoryOf(work)) ?? 0) + 1);
    }
    const best = [...n].sort((a, c) => c[1] - a[1])[0];
    if (best) return best[0] === "town" || best[0] === "camp" ? "make" : best[0];
  }
  if (b.houses || b.role === "home" || b.role === "house") return "home";
  if (b.role === "post" || b.role === "nursery" || b.extractor) return "gather";
  if (b.workshop || b.power || b.pole) return "make";
  if (b.role === "relay" || b.arm) return "move";
  if (b.shop || b.archive || b.role === "decor" || b.role === "school") return "town";
  return "camp";
}
