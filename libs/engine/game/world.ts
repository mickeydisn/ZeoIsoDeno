/**
 * The doors of the "World" systems for state.ts: one for the actions, one for the time.
 */
import type { Ctx } from "./ctx.ts";
import { launch, stepEnding } from "./goals/ending.ts";
import { fogOn, homeOf, stepFog } from "./land/fog.ts";
import { cargoFlight, stepPlanet, travel } from "./land/planets.ts";
import { trade } from "./trade/neighbours.ts";
import { choose, sendPeople, stepVillages } from "./towns/settlers.ts";
import { setRoute, stepTrade, traceRoad } from "./trade/routes.ts";
import { findPart } from "./goals/parts.ts";
import { foundTown, makeLink, stepTowns, unlink } from "./towns/towns.ts";
import type { Action, Why } from "./types.ts";

/** A refusal, null when done, or undefined when the action is not one of the world. */
export function worldAction(c: Ctx, a: Action): Why | null | undefined {
  switch (a.type) {
    case "findPart":
      return findPart(c, a.id);
    case "trade":
      return trade(c, a.id);
    case "traceRoad":
      return traceRoad(c, a.id);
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
  // with the trade rule nothing is given any more: the merchants fetch it
  if (c.rules.settings.trade) stepTrade(c, dt);
  else stepVillages(c, dt);
  stepEnding(c, dt);
  stepPlanet(c);
}
