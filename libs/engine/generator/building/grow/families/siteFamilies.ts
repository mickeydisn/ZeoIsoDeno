/** Which family of sites (research.ts) a config is of: told by its court, the first tile of its graph. Pure. */
import { CRAFTS5 } from "./crafts5Kinds.ts";
import { CRAFTS1 } from "./crafts1Kinds.ts";
import { CRAFTS2 } from "./crafts2Kinds.ts";
import { CRAFTS3 } from "./crafts3Kinds.ts";
import { CRAFTS } from "./craftsKinds.ts";
import { FARM2 } from "./farm2Kinds.ts";
import { HARVEST1 } from "./harvest1Kinds.ts";
import { HOMES5 } from "./homes5Kinds.ts";
import { HOMES } from "./homesKinds.ts";
import { MINE2 } from "./mine2Kinds.ts";
import { CRAFTS6, HOMES6, LORE5, STORES5 } from "./quarters6Kinds.ts";
import { CRAFTS7, HOMES7, LORE7, STORES7 } from "./quarters7Kinds.ts";
import { type Family, RESEARCH } from "./researchKinds.ts";
import { cap } from "../research/researchTiles.ts";
import { STORES } from "./storeKinds.ts";

const BY_COURT = new Map<string, { family: Family; age: number }>([RESEARCH, HOMES, CRAFTS1, ...Object.values(STORES), CRAFTS2, CRAFTS3, CRAFTS, HOMES5, CRAFTS5, CRAFTS6, HOMES6, LORE5, STORES5, CRAFTS7, HOMES7, STORES7, LORE7, HARVEST1, FARM2, MINE2].flatMap((family) => Object.entries(family.courts).map(([age, court]) => [`${cap(court)}Lone0`, { family, age: +age }] as [string, { family: Family; age: number }])));

/** Null: another building. */
export function familyOf(cfg: { listFaceKey: readonly { name?: string }[] }): { family: Family; age: number } | null {
  return BY_COURT.get(cfg.listFaceKey.find((t) => /Lone0$/.test(t.name ?? ""))?.name ?? "") ?? null;
}
