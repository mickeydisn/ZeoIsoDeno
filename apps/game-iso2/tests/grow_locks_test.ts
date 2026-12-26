/** The pieces that wait for their research: grey with a padlock in the window of every family, told on the card before placing. */
import { assert, assertEquals } from "@std/assert";
import { newGrow } from "../../../libs/engine/game/growing.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { groupPieces, piecesLine, studyText } from "../../../libs/web/gameUi/build/groupPieces.ts";
import { GrowDialog } from "../web/js/ui/dialogs/growDialog.ts";
import { BuildStrip } from "../web/js/ui/strips/buildStrip.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const FAMILIES = { storage: "grow_store2", home: "grow_home2", workshop: "grow_craft2", works: "grow_craft4", research: "grow_research4", farm: "grow_farm2", camp: "grow_harvest1" };
const defOf = (id: string) => rules.builds.find((b) => b.id === id)!;

/** The window of a building just started, none of its researches done; the ground answers what `why` says. */
function setup(build: string, blocked: string[] = []) {
  page();
  const def = defOf(build), s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const p = { id: 50, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: def.age, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]] } } as unknown as Placed;
  Object.assign(s, { age: def.age, placed: [p], unlocks: [] });
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer"), calls: unknown[] = [];
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  const d = new GrowDialog({ root, get: () => ({ root: dialog, body, foot }), close() {} } as never, rules, (c) => c, { act: (a: unknown) => calls.push(a) } as never);
  d.blocks = { why: new Map(blocked.map((k) => [k, "water"])), look() {}, stop() {} } as never;
  d.id = 50;
  d.render(s);
  const press = (test: (e: El) => boolean) => (dialog.all().find(test) as unknown as { onclick(): void }).onclick();
  press((e) => e.dataset.tab === "amelioration");
  const adds = () => dialog.all().filter((e) => e.dataset.kind && e.tag === "button");
  return { s, p, d, def, root, calls, adds, press, texts: () => dialog.textContent, piece: (kind: string) => adds().find((b) => b.dataset.kind === kind) };
}
const title = (e: El) => (e as unknown as { title: string }).title;

for (const [family, build] of Object.entries(FAMILIES)) {
  Deno.test(`${family}: the open pieces first, the others grey with a padlock and their research; one done opens its own at once`, () => {
    const t = setup(build), { open, shut } = groupPieces(t.def, []);
    assert(open.length && shut.length, build);
    const list = t.adds().map((b) => b.dataset.kind!), closed = list.map((k) => shut.some((x) => x.id === k));
    assertEquals(closed, closed.toSorted((a, b) => +a - +b), "available first");
    for (const k of shut) {
      const b = t.piece(k.id)!;
      assert(b.classList.contains("unsearched") && !b.classList.contains("blocked") && !b.disabled, k.id);
      assertEquals([b.dataset.do, b.dataset.study], [undefined, k.unlock]);
      assert(b.textContent.includes(studyText(rules, k.unlock!)) && b.all().some((e) => e.classList.contains("i2-ico")), k.id);
    }
    for (const k of open) assert(!t.piece(k.id)?.classList.contains("unsearched"), k.id);
    // a research ends while the window is open
    const by = shut[0].unlock!;
    t.s.unlocks.push(by);
    t.d.render(t.s);
    for (const k of shut) assertEquals(t.piece(k.id)!.classList.contains("unsearched"), k.unlock !== by, k.id);
    assertEquals(t.piece(shut[0].id)!.dataset.do, `add:${shut[0].id}`);
  });

  Deno.test(`${family}: red is for the ground; a piece both closed and blocked shows its padlock`, () => {
    const kinds = defOf(build).grows!.kinds, t = setup(build, kinds.map((k) => k.id)), { shut } = groupPieces(t.def, []);
    const red = t.adds().filter((b) => b.classList.contains("blocked"));
    assert(red.length > 0);
    for (const b of red) assert(b.disabled && !b.classList.contains("unsearched") && !shut.some((k) => k.id === b.dataset.kind));
    for (const k of shut) assert(t.piece(k.id)!.classList.contains("unsearched") && !t.piece(k.id)!.classList.contains("blocked"), k.id);
  });
}

Deno.test("a click on a closed piece opens the research tree on its research, and orders nothing", () => {
  const t = setup("grow_store2"), asked: unknown[] = [], hear = (e: Event) => asked.push((e as CustomEvent).detail);
  addEventListener("zeoiso-research", hear);
  t.root.fire("click", { target: t.piece("granary")!, shiftKey: false });
  removeEventListener("zeoiso-research", hear);
  assertEquals([asked, t.calls], [["grenier"], []]);
});

Deno.test("a closed piece already standing is the padlock among what can be built, and can still be taken down", () => {
  const t = setup("grow_farm2");
  t.p.grow!.done = [{ kind: "yard", n: 1 }, { kind: "field", n: 1 }];
  t.s.placed.push({ ...t.p, id: 51, build: "field", grow: undefined, part: { of: 50, kind: "field", n: 1 } } as Placed);
  t.d.render(t.s);
  const card = () => t.piece("field")!;
  assertEquals([card().dataset.study, title(card()).startsWith(studyText(rules, "semailles"))], ["semailles", true]);
  assertEquals(card().dataset.do, undefined);
  t.press((e) => e.dataset.mode === "down");
  assert(card().textContent.includes("×1"));
  t.press((e) => e.dataset.mode === "build");
  t.s.unlocks.push("semailles");
  t.d.render(t.s);
  assertEquals([card().dataset.do, card().dataset.study], ["add:field", undefined]);
});

Deno.test("the build menu tells how many pieces are open, and names them beside the card in hand, the closed ones greyed", () => {
  page();
  // no page here to draw the pictures: that is told, and is not what is tested
  const told = [console.warn, console.error];
  console.warn = console.error = () => {};
  for (const [family, build] of Object.entries(FAMILIES)) {
    const def = defOf(build), s = newGame(rules), strip = new BuildStrip();
    const by = rules.unlocks.find((u) => u.effects.builds?.includes(build))!.id;
    Object.assign(s, { age: def.age, unlocks: [by] });
    const draw = (tool: string | null) => {
      const v = { s, rules, tool, say: (c: string) => c, on: {} } as never, out: El[] = [];
      strip.lead(v, () => {});
      out.push(...strip.body(v) as unknown as El[]);
      return out;
    };
    const pieces = groupPieces(def, s.unlocks), line = piecesLine(pieces);
    assertEquals(line, `${pieces.open.length} morceau${pieces.open.length > 1 ? "x" : ""} sur ${def.grows!.kinds.length} ouvert${pieces.open.length > 1 ? "s" : ""}`, family);
    assert(draw(null).some((e) => e.textContent.includes(def.name) && e.textContent.includes(line)), family);
    assert(!draw(null).some((e) => e.classList.contains("i2-pieces")));
    const panel = draw(build).find((e) => e.classList.contains("i2-pieces"))!;
    assertEquals(panel.all().filter((e) => e.classList.contains("unsearched")).map((e) => e.textContent), pieces.shut.map((k) => k.name), family);
    assert(panel.textContent.includes(pieces.open[0].name));
    // all known: nothing more is said
    s.unlocks.push(...pieces.shut.map((k) => k.unlock!));
    assert(!draw(build).some((e) => e.classList.contains("i2-pieces") || e.textContent.includes(line)), family);
  }
  [console.warn, console.error] = told;
});
