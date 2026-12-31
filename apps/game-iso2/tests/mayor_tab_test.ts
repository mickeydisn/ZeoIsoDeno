/** The tab "Maire" over a small stand-in for the page: a card without "Agrandir", an order taken back, his three ways, his advice. */
import { assert, assertEquals } from "@std/assert";
import { mayorView } from "../../../libs/engine/game/cityMayor/say.ts";
import { type MayorAction, newMayor } from "../../../libs/engine/game/cityMayor/types.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { mayorTab } from "../web/js/ui/town/mayorTab.ts";
import { type El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

function setup(mode: "off" | "advice" | "auto") {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const at = (id: number, build: string, more = {}): Placed => ({ id, build, x: id, y: 0, r: 0, cells: [{ x: id, y: 0 }], built: true, progress: 1, ...more } as unknown as Placed);
  s.placed.push(at(100, "totem"));
  s.mayor = { ...newMayor(1), config: "builder", mode };
  const sent: MayorAction[] = [];
  const host = { rules, state: s, act: (a: MayorAction) => (sent.push(a), ""), arm() {}, tool() {}, ghost() {}, look() {} };
  const tab = mayorTab({ portrait: () => null, quarter: (def) => `${def.id}.png`, city: () => null });
  const draw = () => (tab.body(host as never, () => {}, () => {})[0] as unknown as El).all();
  const click = (e: El) => (e as unknown as { onclick(): void }).onclick();
  const key = (k: string) => draw().find((e) => e.dataset.k === `mayor:${k}`);
  return { s, at, sent, draw, click, key };
}

Deno.test("a sort that stands nowhere has a card with Créer and no Agrandir", () => {
  const { s, at, key, sent, click } = setup("advice");
  assert(key("new:grow_home1"));
  assertEquals(key("more:grow_home1"), undefined);
  s.placed.push(at(101, "grow_home1", { grow: { grown: [{}], done: [{ n: 3 }] } }), at(102, "grow_home1", { grow: { grown: [{}], done: [{ n: 1 }] } }));
  assertEquals(mayorView(s, rules)!.quarters.find((q) => q.build === "grow_home1"), { build: "grow_home1", name: rules.builds.find((b) => b.id === "grow_home1")!.name, family: "home", age: 1, n: 2, create: true, more: 102 });
  click(key("more:grow_home1")!);
  assertEquals(sent, [{ type: "mayor", order: { do: "enlarge", id: 102 } }]);
});

Deno.test("each order waiting has a cross with its name, and it takes back that one", () => {
  const { s, key, sent, click } = setup("advice");
  s.mayor!.orders = [{ do: "mend" }, { do: "quarter", build: "grow_home1" }];
  const cross = key("drop:1")!;
  assert(cross.attrs["aria-label"].startsWith("Annuler : Créer"));
  click(cross);
  assertEquals(sent, [{ type: "mayor", drop: 1 }]);
});

Deno.test("three ways: none, he advises, he does all; the pylon with a mayor only", () => {
  const off = setup("off");
  assertEquals(off.draw().filter((e) => e.tag === "button").map((e) => e.dataset.k), ["mayor:off", "mayor:advice", "mayor:auto"]);
  off.click(off.key("advice")!);
  assertEquals(off.sent, [{ type: "mayor", config: "builder", mode: "advice" }]);
  const auto = setup("auto");
  assert(auto.key("pull") && !auto.key("extend"));
});

Deno.test("an advice: what, why, and a button that sends him", () => {
  const { s, draw, sent, click } = setup("advice");
  s.mayor!.task = { do: "build", what: "hut", at: { x: 3, y: 4 }, n: 1, was: 0, reason: { topic: "beds" } };
  const all = draw(), says = all[0].parent?.textContent ?? all.map((e) => e.textContent).join(" ");
  assert(says.includes("Construire : ") && says.includes("lits"), says);
  click(all.find((e) => e.dataset.do === "do-it")!);
  assertEquals(sent, [{ type: "mayor", doing: true }]);
});

Deno.test("many quarters: a filter by sort, the latest age first, kept when the tab is drawn again", () => {
  const { s, draw, key, click } = setup("advice");
  s.age = 6, s.unlocks = rules.unlocks.map((u) => u.id);
  const cards = () => draw().filter((e) => !!e.dataset.quarter).map((e) => rules.builds.find((b) => b.id === e.dataset.quarter)!);
  const all = cards();
  assertEquals(all.map((b) => b.age), all.map((b) => b.age).sort((a, b) => b - a));
  click(key("family:home")!);
  assert(cards().length > 0 && cards().every((b) => b.id.startsWith("grow_home")));
  assertEquals(key("family:home")!.attrs["aria-pressed"], "true");
});
