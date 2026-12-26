/** The two cards of the right column: the people, and the stocks by group. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { stockOf } from "../../../libs/engine/game/roads.ts";
import type { GameState, Placed, Stack } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { PeopleCard } from "../web/js/ui/hud/peopleCard.ts";
import { StockCard } from "../web/js/ui/hud/stockCard.ts";
import { peopleLine, placedGroup, shortNumber, stockGroups, totals } from "../web/js/ui/hud/stockModel.ts";
import { peopleTop } from "../web/js/ui/town/peopleModel.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

function place(s: GameState, build: string, store: Stack[], built = true): void {
  const id = s.nextId++;
  s.placed.push({ id, build, x: id * 9, y: 0, r: 0, cells: [{ x: id * 9, y: 0 }], progress: built ? 1 : 0, built, store, input: [], worker: null, supply: null } as Placed);
}

/** A bag, a plain reserve, a growing one, a site not built and a workshop. */
function village(): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.inventory = { size: 20, slots: [{ id: "wood", n: 5 }, { id: "wood", n: 7 }, { id: "axe", n: 1 }] };
  place(s, "woodpile", [{ id: "wood", n: 30 }, { id: "plank", n: 0 }]);
  place(s, "grow_store2", [{ id: "wood", n: 1200 }, { id: "bread", n: 3 }, { id: "stone", n: 9 }]);
  place(s, "granary", [{ id: "grain", n: 40 }], false);
  place(s, rules.builds.find((b) => b.workshop)!.id, [{ id: "brick", n: 4 }]);
  return s;
}

Deno.test("stocks: one pass counts as stockOf does, growing reserves too", () => {
  const s = village(), held = totals(s, rules);
  assert(rules.builds.find((b) => b.id === "grow_store2")!.grows);
  for (const i of rules.items) {
    const h = held.get(i.id);
    assertEquals((h?.bag ?? 0) + (h?.store ?? 0), stockOf(s, rules, i.id), i.id);
  }
  assertEquals(held.get("wood"), { bag: 12, store: 1230 });
});

Deno.test("stocks: by group, nothing at zero, the order of the rules", () => {
  const s = village(), groups = () => stockGroups(s, rules).map((g) => [g.id, g.items.map((i) => i.id)]);
  // plank is at zero, grain waits on a site and brick in a workshop: not owned
  assertEquals(groups(), [["food", ["bread"]], ["wood", ["wood"]], ["earth", ["stone"]], ["tools", ["axe"]]]);
  s.placed[0].store = [{ id: "fiber", n: 2 }, { id: "wood", n: 1 }, { id: "nobody_knows", n: 2 }];
  s.placed[1].store.reverse();
  assertEquals(groups(), [["food", ["bread"]], ["wood", ["wood", "fiber"]], ["earth", ["stone"]], ["tools", ["axe"]], ["other", ["nobody_knows"]]]);
});

Deno.test("stocks: every item of the ten ages is placed", () => {
  assertEquals(rules.items.filter((i) => !placedGroup(rules, i.id)).map((i) => i.id), []);
});

Deno.test("stocks: big counts are cut, never rounded up", () => {
  assertEquals([0, 999, 1000, 1250, 1999, 9999, 10999, 999999, 2500000].map((n) => shortNumber(n).replace("\u00a0", " ")),
    ["0", "999", "1 k", "1,2 k", "1,9 k", "9,9 k", "10 k", "999 k", "2,5 M"]);
});

Deno.test("stocks: a count changes in place; a new item keeps the place read", () => {
  page();
  const s = village(), card = new StockCard(), root = card.root as unknown as El;
  const cell = (id: string) => root.all().find((e) => e.dataset.item === id)!;
  card.update(s, rules);
  const wood = cell("wood"), body = root.all().find((e) => e.classList.contains("i2-stock-body"))!;
  assertEquals(wood.textContent, "1,2\u00a0k");
  assert(root.all().every((e) => e.dataset.item !== "plank"));
  body.scrollTop = 40;
  s.inventory.slots[0].n = 800;
  card.update(s, rules);
  assert(cell("wood") === wood);
  assertEquals(wood.textContent, "2\u00a0k");
  s.inventory.slots.push({ id: "fiber", n: 1 });
  card.update(s, rules);
  assert(cell("fiber"));
  assertEquals(body.scrollTop, 40);
});

Deno.test("people: as the town window counts them, in simple words", () => {
  page();
  const s = village(), one = (job: number | null) => ({ job } as GameState["citizens"][number]);
  s.citizens = [];
  assertEquals(peopleLine(s), { total: "0 habitant", idle: "", free: 0 });
  s.citizens = [one(3)];
  assertEquals(peopleLine(s), { total: "1 habitant", idle: "tous au travail", free: 0 });
  const real = village();
  real.citizens = newGame(rules, { seed: 1, start: { x: 0, y: 0 } }).citizens;
  const top = peopleTop(real, rules);
  assertEquals([peopleLine(real).total.split(" ")[0], peopleLine(real).free], [String(top.people), top.free]);
  s.citizens = [one(3), one(null), one(null)];
  let opened = 0;
  const card = new PeopleCard(() => opened++), root = card.root as unknown as El & { onclick(): void };
  card.update(s);
  assertEquals(root.textContent, "3 habitants2 sans travail");
  root.onclick();
  assertEquals(opened, 1);
});
