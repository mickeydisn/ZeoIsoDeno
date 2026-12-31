import type { Ctx } from "../ctx.ts";
import { AIDE, type MayorState } from "./types.ts";

/** Who the mayor of this game is: with "own", his own body and free works; with "player", the player's character. */
export const handsOf = (m: MayorState | undefined, rules: Ctx["rules"]): "own" | "player" => rules.settings.mayors?.[m?.config ?? AIDE]?.hands ?? "own";
