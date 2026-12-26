/** Which family of sites (research.ts) a config is of: told by its court, the first tile of its graph. Pure. */
import { CRAFTS5 } from "./crafts5Kinds.ts";
import { CRAFTS } from "./craftsKinds.ts";
import { HOMES5 } from "./homes5Kinds.ts";
import { HOMES } from "./homesKinds.ts";
import { type Family, RESEARCH } from "./researchKinds.ts";
import { cap } from "./researchTiles.ts";

const BY_COURT = new Map<string, { family: Family; age: number }>([RESEARCH, HOMES, CRAFTS, HOMES5, CRAFTS5].flatMap((family) => Object.entries(family.courts).map(([age, court]) => [`${cap(court)}Lone0`, { family, age: +age }] as [string, { family: Family; age: number }])));

/** Null: another building. */
export function familyOf(cfg: { listFaceKey: readonly { name?: string }[] }): { family: Family; age: number } | null {
  return BY_COURT.get(cfg.listFaceKey.find((t) => /Lone0$/.test(t.name ?? ""))?.name ?? "") ?? null;
}
