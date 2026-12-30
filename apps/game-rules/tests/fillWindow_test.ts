/** Everything the player's hands can fill opens a window on a click: without one the launch pad could never be loaded. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { launchMissing, launchNeeds } from "../../../libs/engine/game/goals/ending.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { hasExtras, padGoods } from "../../../libs/web/gameUi/build/buildingExtras.ts";
import { hasWindow } from "../../../libs/web/gameUi/windows/machine.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules!;

Deno.test("a window for each building that takes goods from the bag", () => {
  const takes = rules.builds.filter((b) => b.role === "depot" || b.role === "workshop" || b.role === "launchpad" || b.power?.fuel);
  assertEquals(takes.filter((b) => !hasWindow(b) && !hasExtras(rules, b.id)).map((b) => b.id), []);
});

Deno.test("the launch pad loaded from the bag, load after load, until it can leave", () => {
  const def = rules.builds.find((b) => b.role === "launchpad")!;
  let s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, wreck: false });
  s.placed.push({ id: 1, build: def.id, x: 1, y: 0, r: 0, cells: [{ x: 1, y: 0 }], built: true, progress: 1, store: [], input: [], worker: null, supply: null } as never);
  for (const need of launchNeeds(rules)) {
    s.inventory = { ...s.inventory, slots: [{ id: need.id, n: need.n + 2 }, { id: "wood", n: 5 }] };
    const goods = padGoods(s, rules, s.placed[0]);
    assertEquals(goods, [{ id: need.id, n: need.n }], "what it waits for, no more, and nothing else");
    for (const g of goods) s = reduce(s, { type: "deposit", id: 1, item: g.id, n: g.n }, rules).state;
  }
  assertEquals(launchMissing(s, rules), []);
  assert(reduce(s, { type: "launch" }, rules).events.some((e) => e.type === "launching"));
});
