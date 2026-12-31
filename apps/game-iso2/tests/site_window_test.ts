/** The window and the tooltip of a building site, over a stand-in page. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Citizen, GameState, Placed, Stack } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { Tips } from "../../../libs/web/gameUi/play/screen/tips.ts";
import { Gather } from "../../../libs/web/gameUi/play/tools/gather.ts";
import { BuildingDialog } from "../web/js/ui/building/buildingDialog.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const def = (id: string) => rules.builds.find((b) => b.id === id)!;

const placed = (id: number, build: string, more: Partial<Placed> = {}): Placed => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: def(build).age, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });

function open(build: string, bag: Stack[] = [], more: Partial<Placed> = {}) {
  page();
  const s: GameState = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const p = placed(5, build, { built: false, progress: 0, due: def(build).cost.map((c) => ({ ...c })), ...more });
  Object.assign(s, { age: 4, placed: [p], citizens: [], player: { x: 0, y: 0 }, inventory: { ...s.inventory, slots: bag } });
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "building";
  root.append(dialog);
  dialog.append(body, foot);
  const frame = { root: dialog, body, foot };
  const frames = { root, get: () => frame, open: () => frame, close: () => {} };
  const sent: unknown[] = [], built: number[] = [];
  const d = new BuildingDialog(frames as never, rules, (c) => c, { act: (a: unknown) => sent.push(a), set() {}, remove() {}, build() {}, deposit() {}, take() {} } as never);
  d.onBuilt = (id) => built.push(id);
  (d as unknown as { state: GameState }).state = s;
  d.open(5);
  const give = () => dialog.all().find((e) => e.dataset.change === "site-bring") as unknown as (El & { disabled: boolean; onclick(): void }) | undefined;
  return { s, p, d, body, sent, built, give, text: () => body.textContent, tabs: () => dialog.all().filter((e) => e.attrs.role === "tab").length };
}

Deno.test("a site's window: materials, the button of the bag, why nobody comes, the way out", () => {
  const empty = open("woodpile");
  const [a] = def("woodpile").cost;
  assertEquals([empty.tabs(), empty.give()!.disabled], [0, true]);
  for (const words of ["Chantier", `0 / ${a.n}`, "Rien dans les réserves", "Ton sac n'a rien", "Annuler le chantier"]) assert(empty.text().includes(words), `${words} :: ${empty.text()}`);

  const full = open("woodpile", [{ id: a.id, n: 2 }]);
  assertEquals(full.give()!.disabled, false);
  assert(full.text().includes("Tu donnes : 2"), full.text());
  full.give()!.onclick();
  assertEquals(full.sent, [{ type: "siteBring", id: 5 }]);

  full.s.citizens = [{ id: 1, name: "Ada", home: 9, job: null, x: 0, y: 0, phase: "haul", trip: { work: 5, source: 1, item: a.id }, carry: { id: a.id, n: 2 }, route: [], leg: 0, timer: 0, depot: null, why: null } as Citizen];
  full.s.time += 1;
  full.d.render(full.s);
  assert(full.text().includes("Ada") && full.text().includes("apporte 2"), full.text());
});

Deno.test("a site that is built turns into its normal window; a composed one is handed over", () => {
  const simple = open("woodpile");
  Object.assign(simple.p, { built: true, progress: 1, due: undefined });
  simple.d.render(simple.s);
  assert(simple.tabs() > 0 && !simple.text().includes("Annuler le chantier"), simple.text());
  assertEquals(simple.built, []);

  const composed = open("grow_craft1");
  assert(composed.text().includes("Annuler le chantier"));
  Object.assign(composed.p, { built: true, progress: 1, due: undefined });
  composed.d.render(composed.s);
  assertEquals(composed.built, [5]);
});

Deno.test("the tooltip of a site: at most its name, its state, its people and the gesture", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const p = placed(1, "woodpile", { built: false, progress: 0, due: def("woodpile").cost });
  s.placed = [p];
  s.citizens = [];
  const shown: (import("../../../libs/web/gameUi/play/screen/hudFace.ts").Tip | null)[] = [];
  const hud = { opensSites: true, tip: (t: never) => shown.push(t) };
  const play = { pointer: { x: 0, y: 0 }, view: { near: () => [] }, scene: { draw: { zone() {}, lightLinks: true } } };
  const tips = new Tips(play as never);
  for (let i = 0; i < 3; i++) tips.building(p, rules, { state: s } as never, hud as never, 0.3);
  const t = shown.at(-1)!;
  assertEquals([t.name, t.more?.length, t.hint, t.blocked], [def("woodpile").name, 1, "Clic : ouvrir · tiens le clic : bâtir", true]);
  assert(t.gives.startsWith("Il manque : "), t.gives);
  assertEquals(t.goods!.list.length, def("woodpile").cost.length);
});

Deno.test("on a site a short click opens its window and sends no work; held, it works as before", () => {
  const sent: unknown[] = [], p = placed(3, "woodpile", { built: false, progress: 0 });
  const session = { state: { player: { x: 1, y: 0 }, placed: [p] }, dispatch: (a: unknown) => sent.push(a) };
  const g = new Gather({ rules, session } as never);
  const press = (seconds: number) => {
    g.working = 3, g.pressSite(3);
    for (let t = 0; t < seconds - 1e-9; t += 0.05) g.build(0.05, session as never);
    const clicked = g.clicked();
    g.release();
    return clicked;
  };
  assertEquals([press(0.15), sent], [3, []]);
  assertEquals(press(1), null);
  const worked = sent.reduce((n: number, a) => n + (a as { dt: number }).dt, 0);
  assert(Math.abs(worked - 1) < 0.11, `${worked}`);
});

Deno.test("the switch of priority: in the window and said by the tooltip", () => {
  const t = open("woodpile");
  const button = () => t.body.all().find((e) => e.dataset.change === "site-first") as unknown as El & { onclick(): void };
  assertEquals([button().attrs["aria-pressed"], button().textContent.includes("Les habitants libres viennent ici d'abord.")], ["false", true]);
  button().onclick();
  assertEquals(t.sent, [{ type: "siteFirst", id: 5, on: true }]);
  t.p.first = true;
  t.s.time += 1;
  t.d.render(t.s);
  assertEquals(button().attrs["aria-pressed"], "true");
  const shown: ({ mark?: string } | null)[] = [];
  const tips = new Tips({ pointer: { x: 0, y: 0 }, view: { near: () => [] }, scene: { draw: { zone() {}, lightLinks: true } } } as never);
  for (let i = 0; i < 3; i++) tips.building(t.p, rules, { state: t.s } as never, { tip: (x: never) => shown.push(x) } as never, 0.3);
  assertEquals(shown.at(-1)!.mark, "★ Prioritaire");
});
