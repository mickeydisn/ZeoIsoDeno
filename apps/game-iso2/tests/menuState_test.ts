/** The logic of the head menu and of its controller, without a browser. */
import { assertEquals } from "@std/assert";
import * as S from "../web/js/page/menu/head/state.ts";
import type { HeadMenu, MenuTab } from "../web/js/page/menu/head/types.ts";
import { BrushMemory } from "../web/js/page/control/brushMemory.ts";
import { toolController } from "../web/js/page/control/toolController.ts";

const size = { id: "brushSize", type: "range" as const, min: 1, max: 10, default: 1 };
const tabs: MenuTab[] = [
  { id: "a", icon: "a", sub: [{ id: "x", icon: "x", toolId: "raise_terrain", usesBrushSize: true }, { id: "y", icon: "y", toolId: "flatten", usesBrushSize: true }, { id: "z", icon: "z" }], params: [size] },
  { id: "b", icon: "b" },
];

Deno.test("menu state: defaults, updateDisplay resets, unknown ids are reported", () => {
  const s = S.initialState(tabs, 0);
  assertEquals([s.activeTab, s.activeSub.a, s.params["a/tab/brushSize"]], ["a", "x", 1]);
  assertEquals(S.applyUpdates(s, tabs, [{ id: "a", sub: [{ id: "x", display: "hidden" }, { id: "nope" }] }, { id: "q" }]).length, 2);
  assertEquals(S.usableSubs(s, tabs[0]), ["y", "z"]);
  assertEquals(S.fixActiveSub(s, tabs[0]), true);
  assertEquals(s.activeSub.a, "y");
  S.applyUpdates(s, tabs, []);
  assertEquals(S.usableSubs(s, tabs[0]), ["x", "y", "z"]);
});

Deno.test("menu state: arrows stop at the ends, or loop", () => {
  const list = ["a", "b", "c"];
  assertEquals(S.step(list, "c", 1, false), null);
  assertEquals(S.step(list, "c", 1, true), "a");
  assertEquals(S.step(list, "gone", 1, false), "a");
  assertEquals(S.arrowsOff(list, "a", false), { left: true, right: false });
  assertEquals(S.arrowsOff(["a"], "a", true), { left: true, right: true });
});

/** A controller with a fake worker and a fake menu. */
function setup() {
  const sent: Record<string, unknown>[] = [];
  const store = new Map<string, string>();
  const memory = new BrushMemory({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) });
  const set: unknown[] = [];
  const menu = { setParam: (...args: unknown[]) => set.push(args) } as unknown as HeadMenu;
  const c = toolController((m) => sent.push(m as Record<string, unknown>), memory);
  const sub = (id: string) => tabs[0].sub!.find((s) => s.id === id)!;
  return { sent, set, menu, c, sub, store };
}

Deno.test("controller: each tool keeps its own brush size", () => {
  const { sent, c, menu, sub } = setup();
  const sizes = () => sent.filter((m) => m.action === "setBrushSize").map((m) => m.size);
  c.onSelect({ tab: tabs[0], sub: sub("x"), menu });
  c.onParam({ tab: tabs[0], sub: sub("x"), scope: "tab", id: "brushSize", value: 7 });
  c.onSelect({ tab: tabs[0], sub: sub("y"), menu });
  c.onSelect({ tab: tabs[0], sub: sub("x"), menu });
  assertEquals(sizes(), [1, 7, 1, 7]);
  assertEquals(sent[0], { toolId: "raise_terrain", action: "setActiveTool" });
});

Deno.test("controller: a tool without brush puts the size to 1 and does not remember it", () => {
  const { sent, c, menu, sub, store } = setup();
  c.onSelect({ tab: tabs[0], sub: sub("z"), menu });
  c.onParam({ tab: tabs[0], sub: sub("z"), scope: "tab", id: "brushSize", value: 9 });
  assertEquals(sent[0], { toolId: "", action: "setActiveTool" });
  assertEquals(sent[1], { size: 1, action: "setBrushSize" });
  assertEquals(store.size, 0);
});

Deno.test("controller: colour and strength go to the worker", () => {
  const { sent, c, sub } = setup();
  c.onParam({ tab: tabs[0], sub: sub("x"), scope: "x", id: "colorPicker", value: "#10ff00" });
  c.onParam({ tab: tabs[0], sub: sub("x"), scope: "x", id: "brushStrength", value: 0.8 });
  assertEquals(sent, [{ r: 16, g: 255, b: 0, action: "setColor" }, { strength: 0.8, action: "setBrushStrength" }]);
});

Deno.test("brush memory: a broken value starts empty", () => {
  const memory = new BrushMemory({ getItem: () => "{nope", setItem: () => {} });
  assertEquals(memory.get("x", "size"), undefined);
});
