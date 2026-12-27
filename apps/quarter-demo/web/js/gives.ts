/** What one piece gives, for its card: its recipe (what it takes and makes) and its texts. Pure; the numbers are those of the rules. */
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import { kindGains } from "../../../../libs/web/gameUi/build/gains.ts";
import { netGains } from "./sheet.ts";

/** What one piece gives, for its card. */
export interface Gives {
  recipe?: { in: Stack[]; out: Stack[] };
  texts: string[];
}

/** The gains that the recipe already says: they go when there is one. */
const IN_RECIPE = new Set(["places", "pace", "worked", "reach"]);

export function givesOf(s: GameState, rules: Rules, def: BuildDef, k: GrowKind): Gives {
  const work = rules.builds.find((b) => b.id === k.gives?.work?.build);
  const recipe = work?.workshop
    ? { in: work.workshop.in, out: work.workshop.out }
    : work?.extractor ? { in: [], out: [{ id: work.extractor.item, n: 1 }] } : undefined;
  const gains = kindGains({ s, rules }, def, k, 0);
  const said = [...gains.filter((g) => g.key !== "decor" && !(recipe && IN_RECIPE.has(g.key))).map((g) => g.text), ...(work ? netGains(work, 1).map((g) => g.text) : [])];
  // « Décor » only when the piece says nothing else
  return { recipe, texts: said.length ? said : gains.filter((g) => g.key === "decor").map((g) => g.text) };
}
