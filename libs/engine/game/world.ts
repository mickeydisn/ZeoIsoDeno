/**
 * The doors of the "World" systems for state.ts: one for the actions, one for the time.
 */
import type { Ctx } from "./ctx.ts";
import { launch, stepEnding } from "./goals/ending.ts";
import { fogOn, homeOf, stepFog } from "./land/fog.ts";
import { cargoFlight, stepPlanet, travel } from "./land/planets.ts";
import { trade } from "./trade/neighbours.ts";
import { choose, sendPeople, stepVillages } from "./towns/settlers.ts";
import { setDeal } from "./trade/deals.ts";
import { followDeals } from "./trade/dock.ts";
import { tradeLine } from "./trade/line.ts";
import { growOutpost, openRoute } from "./trade/outposts.ts";
import { setRoute, stepTrade } from "./trade/routes.ts";
import { findPart } from "./goals/parts.ts";
import { foundTown, makeLink, stepTowns, unlink } from "./towns/towns.ts";
import type { Action, Why } from "./types.ts";

/** A refusal, null when done, or undefined when the action is not one of the world. */
export function worldAction(c: Ctx, a: Action): Why | null | undefined {
  switch (a.type) {
    case "findPart":
      return findPart(c, a.id);
    case "trade":
      return trade(c, a.id, a.deal);
    case "openRoute":
      return openRoute(c, a.id);
    case "growOutpost":
      return growOutpost(c, a.id);
    case "setDeal": {
      const no = setDeal(c, a, !a.mayor);
      if (!no) followDeals(c, a.village);
      return no;
    }
    case "tradeLine":
      return tradeLine(c, a.id, a.from);
    case "tradeRoute":
      return setRoute(c, a.id, a, !a.mayor);
    case "sendPeople":
      return sendPeople(c, a.id);
    case "choose":
      return choose(c, a.id, a.choice);
    case "foundTown":
      return foundTown(c, a);
    case "link":
      return makeLink(c, a);
    case "unlink":
      return unlink(c, a.id);
    case "launch":
      return launch(c);
    case "travel":
      return travel(c, a.planet, a.cargo);
    case "cargoFlight":
      return cargoFlight(c, a.planet, a.cargo);
  }
}

export function stepWorld(c: Ctx, dt: number): void {
  // an older save, or a free game (no fog): without it the camp, and every place counted from it, would follow the player
  if (!c.s.home && (fogOn(c.rules) || c.s.placed.length || c.s.player)) c.s.home = homeOf(c.s);
  stepFog(c.s, c.rules);
  stepTowns(c, dt);
  // with the trade rule nothing is given: the merchants fetch it
  if (c.rules.settings.trade) stepTrade(c, dt);
  else stepVillages(c, dt);
  stepEnding(c, dt);
  stepPlanet(c);
}
