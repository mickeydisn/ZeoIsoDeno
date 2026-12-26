/** The cards of the left column: the visitor apart from the quest, the fold line of the alerts, the folded cards. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { VISIT_EVERY, VISIT_FIRST, visitNow } from "../../../libs/engine/game/visits.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { oneBox } from "../../../libs/web/gameUi/oneBox.ts";
import { TutorialView } from "../../../libs/web/gameUi/tutorialView.ts";
import { AlertCards } from "../web/js/ui/hud/alertCards.ts";
import { CardStack } from "../web/js/ui/hud/cardStack.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const say = (code: string) => code;

/** A village whose tutorial is over, with a merchant at the door. */
function merchant(): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.time = VISIT_FIRST + VISIT_EVERY + 1;
  s.citizens = [{ job: null } as GameState["citizens"][number]];
  s.stats.produced = { wood: 100, stone: 100 };
  s.inventory = { size: 20, slots: [] };
  assertEquals(visitNow(s)?.kind, "trade");
  return s;
}

function view(yes: number[]): TutorialView {
  page();
  Object.assign(document, { head: new El("head") });
  const store = { getItem: (k: string) => (k === "zeoiso-tuto" ? "1" : null), setItem() {}, removeItem() {} };
  return new TutorialView(rules, say, store, { go() {}, visit: (n) => yes.push(n) });
}

const button = (root: El) => root.all().find((e) => "yes" in e.dataset)!;

Deno.test("visitor: a card apart from the quest, greyed while the goods are lacking, and yes calls visit", () => {
  const yes: number[] = [], tuto = view(yes), card = tuto.apart() as unknown as El & { hidden: boolean }, line = tuto.root as unknown as El;
  const s = merchant(), v = visitNow(s)!;
  s.inventory.slots = [{ id: v.give!.id, n: 3 }];
  tuto.update(s, null, () => null);
  assert(!card.hidden);
  assert(card.textContent.startsWith("Un marchand propose"));
  assert(card.textContent.includes(`Tu en as 3 / ${v.give!.n}`));
  assert(button(card).disabled);
  assert(line.all().every((e) => !e.classList.contains("visit")));
  // the same look draws nothing again
  const drawn = button(card);
  tuto.update(s, null, () => null);
  assert(button(card) === drawn);
  s.inventory.slots = [{ id: v.give!.id, n: v.give!.n }];
  tuto.update(s, null, () => null);
  assert(!button(card).disabled);
  assert(!card.textContent.includes("Tu en as"));
  card.fire("click", { target: button(card) });
  assertEquals(yes, [v.n]);
  s.visited = v.n;
  tuto.update(s, null, () => null);
  assert(card.hidden);
});

Deno.test("visitor: without a card apart, the line says it as before", () => {
  const tuto = view([]), line = tuto.root as unknown as El;
  tuto.update(merchant(), null, () => null);
  assertEquals(line.all().filter((e) => e.classList.contains("visit")).length, 1);
});

Deno.test("visitor apart: oneBox does not know it, so the help speaks with it", () => {
  const help = new El("div"), seen: string[] = [];
  help.className = "hp-card";
  let waiting: boolean | undefined;
  Object.defineProperty(help, "classList", { value: { contains: () => false, toggle: (_: string, on: boolean) => (waiting = on) } });
  Object.assign(globalThis, { document: { querySelector: (sel: string) => (seen.push(sel), sel === ".hp-card" ? help : null) } });
  oneBox(false);
  assertEquals(waiting, false);
  assert(seen.every((sel) => !sel.includes("jeu-visit")));
});

Deno.test("alerts: the others are one line under the first, which folds back", () => {
  page();
  const s = merchant();
  // two causes: nobody at a post switched off, and a citizen without a home
  const id = s.nextId++, build = rules.builds.find((b) => b.workshop)!.id;
  s.placed.push({ id, build, x: 9, y: 0, r: 0, cells: [{ x: 9, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, conf: { off: true } } as unknown as Placed);
  s.citizens = [{ job: null, homeless: 0, home: id } as GameState["citizens"][number]];
  const cards = new AlertCards(say, () => {}, () => {}), root = cards.root as unknown as El;
  cards.update(s, rules);
  const shown = () => root.all().filter((e) => e.classList.contains("i2-alert")).length;
  const fold = () => root.all().find((e) => e.classList.contains("i2-more")) as El & { onclick(): void };
  assertEquals(shown(), 1);
  assertEquals([fold().textContent, fold().attrs["aria-expanded"]], ["1 autre alerte", "false"]);
  // the line is outside the list that scrolls
  assert(fold().parent === root);
  fold().onclick();
  assertEquals(shown(), 2);
  assertEquals([fold().textContent, fold().attrs["aria-expanded"]], ["Replier", "true"]);
});

Deno.test("folded cards: a chip each, with its name", () => {
  page();
  const card = (id: string, name: string) => ({ id, name, icon: "help" as const, root: Object.assign(new El("div"), {}) as unknown as HTMLElement, wants: () => true });
  const stack = new CardStack([card("a", "À faire"), card("b", "Quête"), card("c", "Conseil"), card("d", "Aide")], () => 2);
  stack.update();
  assertEquals((stack.root as unknown as El).children.map((c) => (c as El).textContent), ["Conseil", "Aide"]);
});
