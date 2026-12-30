/** What a quarter gives, read from the rules: the gains of the game's windows, its trades with what they make, and its power. Pure. */
import { type Gain, wholeGains } from "../../../../libs/web/gameUi/build/gains.ts";
import { kindOf, growsOf } from "@iso-engine/game/growLookup.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";

export interface Effects {
  /** Beds, storage, places... */
  gains: Gain[];
  trades: { name: string; n: number; makes: string[] }[];
  /** What its machines give and ask, of steam and of current. */
  power: { grid: "steam" | "electric"; gives: number; needs: number }[];
}

export function effectsOf(s: GameState, rules: Rules, p: Placed): Effects {
  const g = growsOf(rules, p)!, power = new Map<"steam" | "electric", { gives: number; needs: number }>();
  const trades = s.placed.filter((q) => q.part?.of === p.id).flatMap((q) => {
    const def = rules.builds.find((b) => b.id === q.build), n = q.part!.n;
    if (!def) return [];
    if (def.power) {
      const at = power.get(def.power.grid) ?? { gives: 0, needs: 0 };
      power.set(def.power.grid, { gives: at.gives + (def.power.gives ?? 0) * n, needs: at.needs + (def.power.needs ?? 0) * n });
    }
    const makes = [...def.workshop?.out.map((o) => o.id) ?? [], ...def.extractor ? [def.extractor.item] : []];
    return makes.length ? [{ name: kindOf(g, q.part!.kind)?.name ?? def.name, n, makes }] : [];
  });
  return { gains: wholeGains({ s, rules }, p).filter((x) => x.key !== "self" && x.key !== "trades"), trades, power: [...power].map(([grid, v]) => ({ grid, ...v })) };
}
