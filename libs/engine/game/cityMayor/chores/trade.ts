/** The automatic mayor and the villages: what ../trade/advice.ts says, done every half minute. */
import { Refusal } from "../../common.ts";
import type { Ctx } from "../../ctx.ts";
import { noted } from "../../history/record.ts";
import { growOrder } from "../../growing/growing.ts";
import { tradeMove } from "../../trade/advice.ts";
import { setRoute, traceRoad } from "../../trade/routes.ts";
import { TUNE } from "../tune.ts";

export function stepMayorTrade(c: Ctx, dt: number): void {
  if (!c.rules.settings.trade || Math.floor(c.s.time / TUNE.playerChores.trade) === Math.floor((c.s.time - dt) / TUNE.playerChores.trade)) return;
  const move = tradeMove(c.s, c.rules, c.view);
  if (!move) return;
  try {
    if (move.type === "traceRoad") traceRoad(c, move.id);
    else if (move.type === "tradeRoute") setRoute(c, move.id, move, false);
    else growOrder(c, move.id, move.units);
    noted(c, move.type, String(move.id));
  } catch (e) {
    // the quarter has no room for it: left for later
    if (!(e instanceof Refusal)) throw e;
  }
}
