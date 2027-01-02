/** The family of a building, as the build menu and the layers over the land show it. Pure. */
import type { QuarterFamily } from "../quarters/types.ts";
import type { BuildDef } from "../types.ts";

/** What a composed building is for, by what it gives. */
export function familyOf(b: BuildDef, builds: readonly BuildDef[]): QuarterFamily {
  if (b.grows?.family) return b.grows.family;
  if (b.houses || b.role === "home" || b.role === "house") return "home";
  if (b.archive) return "research";
  if (b.role === "depot") return "store";
  const works = (b.grows?.kinds ?? []).map((k) => builds.find((x) => x.id === k.gives?.work?.build)).filter((x): x is BuildDef => !!x);
  // the harvest camp and the farm are one family: what the land gives
  if (works.filter((w) => w.role === "post").length * 2 > works.length) return "harvest";
  return works.some((w) => w.role === "nursery") ? "harvest" : "craft";
}
