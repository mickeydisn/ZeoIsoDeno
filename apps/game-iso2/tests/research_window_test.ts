/** The research window (key T) over the stand-in page: the waiting reason, the way to the next age. The tree is not drawn. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { ResearchUi } from "../../../libs/web/gameUi/researchWindow.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("the research window says why it waits, and the way to the next age in one line that opens", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const fire: Placed = { id: 1, build: "campfire", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
  s.placed.push(fire);
  s.research = { unlock: rules.unlocks.find((u) => u.cost[0].id === "tablet")!.id, fed: {}, acc: 0 };
  s.inventory.size = 40;
  s.inventory.slots = [{ id: "wood", n: 28 }, { id: "stone", n: 10 }];
  const host = new El("div"), built: string[] = [];
  const ui = new ResearchUi(host as never, { rules: () => rules, state: () => s, start: () => "", build: (id) => built.push(id) });
  Object.assign(ui, { draw: () => {} });
  const win = ui.win as unknown as El;
  Object.assign(win, { querySelectorAll: () => [] });
  ui.open();
  const by = (cls: string) => win.all().find((e) => e.className === cls)!;
  assert(by("zr-wait").textContent.includes("Nulle part : "), by("zr-wait").textContent);
  const goal = by("zr-goal") as El & { open?: boolean };
  assert(!goal.open, "folded");
  assertEquals(goal.all().find((e) => e.tag === "summary")!.textContent, "Âge 2 : Totem du clan, 2 / 4 prêts");
  for (const text of ["Vers l'âge suivant", "Monument à bâtir : Totem du clan", "Bois 28 / 28", "Poser le monument"]) assert(goal.textContent.includes(text), text);
  const button = goal.all().find((e) => e.dataset.monument === "totem")!;
  assert(!button.disabled);
  (button as unknown as { onclick(): void }).onclick();
  assertEquals([built, ui.isOpen], [["totem"], false]);
});
