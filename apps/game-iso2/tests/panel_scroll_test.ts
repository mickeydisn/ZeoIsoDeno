/** A panel stays still under the pointer: no drawing while pressed or scrolled, none when nothing changed. */
import { assert, assertEquals, assertStrictEquals } from "@std/assert";
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { partBuild } from "../../../libs/engine/game/work/tableWork.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { GrowDialog } from "../web/js/ui/quarter/growDialog.ts";
import { anchor, morph } from "../web/js/ui/shell/steady.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

/** The window of a camp of craftsmen with its flat stone. */
function open() {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const at = (id: number, build: string, more: Partial<Placed>): Placed => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
  const g = rules.builds.find((b) => b.id === "grow_craft1")!.grows!;
  const k = g.kinds.find((k) => k.gives?.work?.build === "slab")!;
  s.placed.push(at(100, "grow_craft1", { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done: [{ kind: k.id, n: 1 }] } }));
  s.placed.push(at(101, partBuild(rules, "grow_craft1", k.id, "slab"), { part: { of: 100, kind: k.id, n: 1 }, conf: { crew: 1 } }));
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  const frame = { root: dialog, body, foot };
  let shut = () => {};
  const frames = { root, get: () => frame, open: (_: string, o: { onClose: () => void }) => (shut = o.onClose, frame), close: () => shut() };
  const d = new GrowDialog(frames as never, rules, (c) => c, { act() {}, set() {}, deposit() {}, take() {} } as never);
  (d as unknown as { state: unknown }).state = s;
  d.open(100);
  const find = (test: (e: El) => boolean) => dialog.all().filter(test);
  const row = () => find((e) => e.classList.contains("bw-row"))[0];
  /** What changes what is shown: a piece brought to the row. */
  const change = () => {
    s.time += 1;
    s.placed[1].conf = { crew: 0 };
  };
  const said = () => row().textContent;
  return { s, d, dialog, body, find, row, said, change };
}

Deno.test("nothing is drawn while the panel is pressed or scrolled; then it catches up", async () => {
  const { s, d, dialog, said, change } = open();
  const before = said();
  dialog.fire("pointerdown", { clientX: 1, clientY: 1 });
  change();
  d.render(s);
  assertEquals(said(), before);
  // released outside the window
  globalThis.dispatchEvent(new Event("pointerup"));
  d.render(s);
  assert(said() !== before);
  const then = said();
  dialog.fire("scroll");
  s.placed[1].conf = { crew: 1 };
  d.render(s);
  assertEquals(said(), then);
  await new Promise((r) => setTimeout(r, 400));
  d.render(s);
  assertEquals(said(), before);
});

Deno.test("what did not change is left where it is, what changed is written in place", () => {
  const { s, d, row, find, change, said } = open();
  const first = row(), buttons = find((e) => e.tag === "button"), before = said();
  s.time += 1;
  d.render(s);
  assertStrictEquals(row(), first);
  assertEquals(find((e) => e.tag === "button").map((e, i) => e === buttons[i]).includes(false), false);
  change();
  d.render(s);
  assertStrictEquals(row(), first);
  assert(said() !== before);
});

Deno.test("opening the window already shown keeps what is looked at", () => {
  const { d, find } = open();
  const tab = () => find((e) => e.attrs.role === "tab" && e.attrs["aria-selected"] === "true")[0].dataset.tab;
  (find((e) => e.dataset.tab === "amelioration")[0] as unknown as { onclick(): void }).onclick();
  d.open(100);
  assertEquals(tab(), "amelioration");
});

/** A list in a box 100 high, its lines one under the other with the heights given in `data-h`. */
function list(heights: number[]) {
  page();
  const box = new El("div") as El & Record<string, unknown>, inner = new El("div") as El & Record<string, unknown>;
  box.append(inner);
  const tall = (e: El) => Number(e.dataset.h);
  const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 100, height });
  const total = () => inner.children.reduce((n, c) => n + tall(c as El), 0);
  const length = () => Math.max(total(), parseFloat((inner.style as unknown as { minHeight?: string }).minHeight ?? "0") || 0);
  let top = 0;
  // as a browser: never scrolled past the end
  Object.defineProperty(box, "scrollTop", { get: () => Math.min(top, Math.max(0, length() - 100)), set: (v: number) => (top = Math.max(0, Math.min(v, length() - 100))) });
  box.getBoundingClientRect = () => rect(0, 100);
  inner.getBoundingClientRect = () => rect(-box.scrollTop, length());
  const line = ([id, h]: [number, number]) => {
    const e = new El("div") as El & Record<string, unknown>;
    e.dataset = { part: String(id), h: String(h) };
    e.getBoundingClientRect = () => {
      const before = inner.children.slice(0, inner.children.indexOf(e)).reduce((n, c) => n + tall(c as El), 0);
      return rect(before - box.scrollTop, tall(e));
    };
    return e;
  };
  const put = (ids: number[], hs: number[]) => morph(inner as never, ids.map((id, i) => line([id, hs[i]])) as never);
  put(heights.map((_, i) => i), heights);
  const at = (id: number) => (inner.children.find((c) => (c as El).dataset.part === String(id)) as unknown as HTMLElement).getBoundingClientRect().top;
  return { box, put, at };
}

Deno.test("what is under the pointer stays at its height, whatever grows or comes above it", () => {
  const { box, put, at } = list([40, 40, 40, 40, 40, 40]);
  // the first note starts watching the box; then the pointer is over the third line
  anchor(box as never);
  box.scrollTop = 50;
  box.fire("pointermove", { clientX: 10, clientY: 40 });
  const before = at(2), keep = anchor(box as never);
  put([0, 9, 1, 2, 3, 4, 5], [60, 30, 40, 40, 40, 40, 40]);
  keep();
  assertEquals(at(2), before);
});

Deno.test("a list that gets shorter at its end slides nothing under the pointer", () => {
  const { box, put, at } = list([40, 40, 40, 40, 40]);
  box.scrollTop = 100;
  anchor(box as never);
  box.fire("pointermove", { clientX: 10, clientY: 30 });
  const before = at(3), keep = anchor(box as never);
  put([0, 1, 2, 3, 4], [40, 40, 40, 40, 10]);
  keep();
  assertEquals(at(3), before);
});
