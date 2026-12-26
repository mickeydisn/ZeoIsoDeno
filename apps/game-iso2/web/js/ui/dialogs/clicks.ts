/// <reference lib="dom" />
/**
 * What a click means in a tab of a building's window: the people of a row, a recipe, a limit to type, materials to
 * bring; the rest as everywhere (buildingClicks.ts). Of the part whose row it is in, else of the building.
 */
import { wantedOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { limitSet, productLimits } from "@iso-engine/game/limits.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { tableRecipes } from "@iso-engine/game/tableWork.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { buildingClick } from "../../../../../../libs/web/gameUi/build/buildingClicks.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { showResearch } from "../../../../../../libs/web/gameUi/researchPanel.ts";
import { crewClick, tickRecipe } from "./growOrder.ts";
import { editLimit } from "./limitEdit.ts";

export interface ClickHost {
  s: GameState;
  rules: Rules;
  on: HudHandlers;
  /** A limit is being typed: nothing is drawn again meanwhile. */
  editing(on: boolean): void;
  redraw(): void;
}

/** `p`: the building of the window. False: the button asks nothing of these. */
export function buttonClick(host: ClickHost, p: Placed, b: HTMLElement, e: MouseEvent): boolean {
  const { s, rules, on } = host, right = e.type === "contextmenu";
  // a piece not researched yet: its research, in the tree
  if (b.dataset.study) return right || showResearch(b.dataset.study), true;
  const id = Number(b.closest<HTMLElement>("[data-part]")?.dataset.part ?? p.id), q = s.placed.find((x) => x.id === id);
  const [what, arg] = b.dataset.do?.split(":") ?? [];
  if (!what) return buildingClick(s, rules, id, b.dataset, e.shiftKey, right, on);
  if (!["bring", "limit", "crew", "tick"].includes(what)) return false;
  if (right || !q) return true;
  if (what === "bring") on.deposit(p.id, arg, count(s.inventory, arg));
  else if (what === "crew") on.set(id, { crew: crewClick(wantedOf(rules.builds.find((x) => x.id === q.build)!, q), Number(arg)) });
  else if (what === "tick") {
    const recipes = tickRecipe(tableRecipes(rules, s, q), arg);
    if (recipes) on.set(id, { recipes });
  } else {
    const now = productLimits(s, rules, q, undefined, true).find((l) => l.item === arg)?.limit ?? null;
    host.editing(true);
    editLimit(b, `Limite de ${nameOf(rules, arg).toLowerCase()}`, now, (limit) => {
      host.editing(false);
      if (limit !== undefined && limit !== now) on.act({ type: "configure", id: q.id, set: limitSet(rules, q, arg, limit) });
    }, () => host.redraw());
  }
  return true;
}
