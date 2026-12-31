/** The window of an outpost and the tab of the trading post, over the stand-in page. */
import { assert, assertEquals } from "@std/assert";
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { OutpostDialog } from "../web/js/ui/outpost/outpostDialog.ts";
import type { GrowView } from "../web/js/ui/quarter/growView.ts";
import { tradeTab } from "../web/js/ui/quarter/tradeTab.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
console.warn = () => {};

const village = rules.neighbours![0];

function game(open: boolean): GameState {
  page();
  const depot = rules.builds.find((b) => b.role === "depot")!;
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const store = village.road.map((c) => ({ id: c.id, n: c.n }));
  const p: Placed = { id: 5, build: depot.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: depot.age, progress: 1, built: true, store, input: [], worker: null, supply: null, grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]] } };
  Object.assign(s, { age: 3, placed: [p], ...(open ? { tradeRoads: { [village.id]: { work: 0, nodes: [] } } } : {}) });
  return s;
}

function dialog(s: GameState, used = rules) {
  const root = new El("div"), body = new El("div");
  const frame = { root: new El("section"), body, say() {} };
  const frames = { root, get: () => frame, open: () => frame, close: () => false };
  const sent: unknown[] = [];
  const w = new OutpostDialog(frames as never, used, (c) => c, { act: (a: unknown) => sent.push(a) } as never);
  w.render(s);
  w.open(village.id);
  return { body, sent };
}

const press = (body: El, key: "do" | "deal", end: string): void => {
  const b = body.all().find((e) => e.dataset[key]?.endsWith(end)) as El & { onclick(): void };
  assert(b, `no button ${end}`);
  assert(!b.disabled, `${end} is off`);
  b.onclick();
};

Deno.test("a closed route shows its price and opens it", () => {
  const { body, sent } = dialog(game(false));
  assert(body.textContent.includes("Ouvrir la route de commerce"));
  assert(body.all().some((e) => e.className.startsWith("ui-price")));
  press(body, "do", "open");
  assertEquals(sent, [{ type: "openRoute", id: village.id }]);
});

Deno.test("an open route shows its exchanges and sets them", () => {
  const { body, sent } = dialog(game(true));
  assertEquals(body.all().filter((e) => e.dataset.part?.startsWith("deal:")).length, village.exchanges.length);
  press(body, "deal", ":on");
  const x = village.exchanges[0];
  assertEquals(sent, [{ type: "setDeal", village: village.id, deal: `${x.want.id}>${x.give.id}`, on: true }]);
});

Deno.test("people are sent from the window of the outpost", () => {
  const s = game(false);
  // the village found, and hands with food to leave
  s.player = { x: 0, y: 0 };
  s.citizens = Array.from({ length: 12 }, (_, i) => ({ ...s.citizens[0], id: i, job: null, at: undefined, phase: "idle" })) as never;
  s.placed[0].store.push(...rules.settings.foods!.map((id) => ({ id, n: 20 })));
  const { body, sent } = dialog(s, { ...rules, settings: { ...rules.settings, fog: undefined } } as typeof rules);
  const b = body.all().find((e) => e.dataset.k === `send:${village.id}`) as El & { onclick(): void };
  b.onclick();
  assertEquals(sent, [{ type: "sendPeople", id: village.id }]);
});

Deno.test("the tab of the post without a route points to the outpost", () => {
  const s = game(false);
  // every place found
  s.player = { x: 0, y: 0 };
  const open = { ...rules, settings: { ...rules.settings, fog: undefined } };
  const v = { s, rules: open, on: { act() {} }, redraw() {} } as unknown as GrowView;
  const out = tradeTab(v, s.placed[0], () => {}) as unknown as El[];
  const all = out.flatMap((e) => e.all());
  assert(out[0].textContent.includes("Aucune route ouverte"));
  assert(all.some((e) => e.dataset.outpost === village.id));
});
