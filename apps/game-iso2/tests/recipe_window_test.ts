/** The line of a recipe (its colour and words, pouring, taking) and the panel of its limit. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { partBuild, tableBuilds } from "../../../libs/engine/game/work/tableWork.ts";
import type { BuildConfSet, GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { BuildingDialog } from "../web/js/ui/building/buildingDialog.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const def = rules.builds.find((b) => b.id === "carpenter")!, w = def.workshop!, made = w.out[0].id, need = w.in[0];

/** A carpenter alone; `more` changes it, `bag` fills the inventory. */
function open(more: Partial<Placed> = {}, bag: { id: string; n: number }[] = []) {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const p: Placed = { id: 5, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
  Object.assign(s, { age: 4, placed: [p], citizens: [{ id: 1, name: "Ada", home: 5, job: p.conf?.crew === 0 ? null : 5, x: 0, y: 0, phase: "work" }], inventory: { ...s.inventory, slots: bag }, player: { ...s.player, x: 0, y: 0 } });
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "building";
  root.append(dialog);
  dialog.append(body, foot);
  const frame = { root: dialog, body, foot };
  const sent: unknown[] = [];
  const on = { act: (a: unknown) => sent.push(a), set: (id: number, set: unknown) => sent.push({ id, set }), take: (id: number, item: string, n: number) => sent.push({ take: item, id, n }), deposit: (id: number, item: string, n: number) => sent.push({ deposit: item, id, n }), build() {} };
  let shut = () => {};
  const d = new BuildingDialog({ root, get: () => frame, open: (_: string, o: { onClose: () => void }) => (shut = o.onClose, frame), close: () => shut() } as never, rules, (c) => c, on as never);
  let now: GameState = s;
  const draw = (next: GameState) => d.render(now = next), state = () => now;
  (d as unknown as { state: GameState }).state = s;
  d.open(5);
  const all = (test: (e: El) => boolean) => root.all().filter(test);
  const one = (cls: string) => all((e) => e.classList.contains(cls))[0];
  const press = (test: (e: El) => boolean) => {
    const b = all((e) => e.tag === "button" && test(e))[0];
    assert(b, "no such button");
    (b as unknown as { onclick?(): void }).onclick?.();
    root.fire("click", { target: b, shiftKey: false });
  };
  /* what a line says, not the state of the whole building */
  const said = () => all((e) => e.classList.contains("ui-say") && !e.classList.contains("bw-state"))[0];
  const gauge = () => press((e) => e.classList.contains("bw-lim"));
  const line = () => [one("bw-line").className.split(" ").find((c) => c.startsWith("is-"))!.slice(3), said()?.all().find((e) => e.tag === "b")?.textContent ?? ""];
  return { d, sent, draw, state, all, one, said, press, gauge, line, field: () => all((e) => e.tag === "input")[0], pop: () => one("bw-pop") };
}
const word = (code: string) => rules.items.find((i) => i.id === code)!.name.toLowerCase();
const fed = { input: w.in.map((i) => ({ id: i.id, n: i.n })) };
const key = (k: string) => globalThis.dispatchEvent(Object.assign(new Event("keydown"), { key: k }));

Deno.test("the line says how it goes by its colour, and in words only when there is something to do", () => {
  assertEquals(open(fed).line(), ["run", ""]);
  // without a reserve, that is what is to be done first
  assertEquals(open().line(), ["miss", "Il faut une réserve."]);
  // a batch that runs has taken its materials: it works
  assertEquals(open({ cycle: 1 }).said()?.textContent, undefined);
  assertEquals(open({ ...fed, conf: { off: true } }).line(), ["off", ""]);
  assertEquals(open({ ...fed, conf: { stopAt: 10 }, enough: true, store: [{ id: made, n: 12 }] }).line(), ["full", ""]);
  assertEquals(open({ ...fed, store: [{ id: made, n: w.outCap }] }).line(), ["miss", "Plus de place pour ranger."]);
  assertEquals(open({ ...fed, conf: { crew: 0 } }).line(), ["miss", "Personne n'y travaille"]);
});

Deno.test("a recipe that waits for a material says which, while the one whose turn it is works", () => {
  const first = partBuild(rules, "grow_craft1", "slab", "slab"), slab = tableBuilds(rules, { build: first } as Placed);
  const [a, b] = [slab[0], slab.find((x) => x.workshop!.in.some((i) => !slab[0].workshop!.in.some((j) => j.id === i.id)))!];
  const id = (x: typeof a) => x.id.split("~")[1];
  const t = open({ build: a.id, input: a.workshop!.in.map((i) => ({ ...i })), conf: { recipes: [id(a), id(b)] } });
  const lines = t.all((e) => e.classList.contains("bw-line"));
  assertEquals(lines.map((l) => l.dataset.item), [a, b].map((x) => x.workshop!.out[0].id));
  assert(lines[0].classList.contains("is-run") && lines[1].classList.contains("is-miss"));
  assert(lines[1].textContent.includes("Il manque : "), lines[1].textContent);
  assertEquals(t.all((e) => e.dataset.recipe !== undefined && e.attrs["aria-pressed"] === "true").length, 2);
});

Deno.test("without a limit the bar is marked, so that it does not look empty", () => {
  assert(open(fed).one("bw-line").classList.contains("none"));
  assert(!open({ ...fed, conf: { stopAt: 60 } }).one("bw-line").classList.contains("none"));
});

Deno.test("the panel of a limit: the steps, no limit, a typed number; one click sets and shuts it", () => {
  for (const [step, limit] of [["10", 10], ["500", 500], ["", null]] as const) {
    const t = open({ conf: { stopAt: 60 } });
    t.gauge();
    assertEquals(t.all((e) => e.dataset.step !== undefined).map((e) => e.textContent), ["10", "20", "60", "100", "200", "500", "∞"]);
    assertEquals(t.all((e) => e.attrs["aria-pressed"] === "true" && e.dataset.step !== undefined).map((e) => e.textContent), ["60"]);
    t.press((e) => e.dataset.step === step);
    assertEquals(t.sent, [{ type: "configure", id: 5, set: { stopAt: limit } }]);
    assertEquals(t.pop(), undefined);
    const after = reduce(t.state(), t.sent[0] as never, rules).state;
    assertEquals(after.placed[0].conf?.stopAt ?? null, limit);
  }
  const t = open();
  t.gauge();
  t.field().value = "35";
  t.field().fire("change");
  assertEquals((t.sent[0] as { set: BuildConfSet }).set, { stopAt: 35 });
});

Deno.test("the panel stays with what is typed while the game draws again; Escape and a second click shut it", () => {
  const t = open(fed);
  t.gauge();
  const input = t.field();
  input.value = "4";
  t.draw({ ...t.state(), time: t.state().time + 3 });
  assertEquals(t.field(), input);
  assertEquals([input.value, t.sent], ["4", []]);
  key("Escape");
  assertEquals([t.pop(), t.sent], [undefined, []]);
  t.gauge();
  t.gauge();
  assertEquals(t.pop(), undefined);
  t.gauge();
  t.d.close();
  assertEquals(t.pop(), undefined, "shut with its window");
});

Deno.test("an ingredient is poured from the bag, the product and its by-product are taken in the panel", () => {
  const t = open({ store: [{ id: made, n: 6 }] }, [{ id: need.id, n: 8 }]);
  t.press((e) => e.dataset.pour === need.id);
  assertEquals(t.sent, [{ deposit: need.id, id: 5, n: 8 }]);
  t.sent.length = 0;
  t.press((e) => e.dataset.do === `more:${made}`);
  assert(t.pop().textContent.includes(`Prendre 6 : ${word(made)}`), t.pop().textContent);
  t.press((e) => e.dataset.empty === made);
  assertEquals(t.sent, [{ take: made, id: 5, n: 6 }]);
  // without the material in the bag, its square cannot be pressed
  assert(open().all((e) => e.dataset.pour === need.id)[0].disabled);
});
