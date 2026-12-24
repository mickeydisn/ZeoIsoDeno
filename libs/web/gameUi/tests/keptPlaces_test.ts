import { assert, assertEquals } from "jsr:@std/assert@1";
import { machineBody } from "../machine.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

// the few things of a page that `h` uses
const element = () => {
  const el = { className: "", dataset: {}, style: { setProperty() {} }, kids: [] as unknown[], setAttribute() {}, addEventListener() {}, append: (...k: unknown[]) => el.kids.push(...k) };
  return el;
};
type El = ReturnType<typeof element>;

const rules = { items: [{ id: "stone", name: "Pierre" }], unlocks: [], ages: [], recipes: [], settings: { tableReach: 4 },
  builds: [{ id: "cut", name: "Tailleur", age: 1, role: "workshop", places: 2, cost: [], workshop: { in: [{ id: "stone", n: 1 }], out: [], inCap: 12, outCap: 8, seconds: 8 } }] } as unknown as Rules;

/** The sheet of a workshop with these people in it: what stands above and around the buttons. */
function sheet(people: number) {
  const placed = { id: 1, build: "cut", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }], input: [], store: [], conf: { crew: 2 } };
  const citizens = Array.from({ length: people }, (_, i) => ({ id: i + 2, job: 1, home: 0, phase: "work", name: "A", why: null }));
  const s = { placed: [placed], citizens, unlocks: [], age: 1, time: 0, paths: {}, inventory: { size: 1, slots: [] }, stats: { produced: {}, recent: [] } } as unknown as GameState;
  const out = machineBody(s, rules, (c) => c, placed as never, () => {}) as unknown as El[];
  const more = out.at(-1)!;
  const stats = (more.kids as El[]).find((e) => e.className === "stats")!;
  return { top: out.map((e) => e.className), more: (more.kids as El[]).map((e) => e.className), lines: stats.kids.length };
}

Deno.test("sheet: the rows stay, empty or not, so no button moves", async () => {
  Object.assign(globalThis, { document: { createElement: element } });
  try {
    const lone = sheet(0), one = sheet(1), full = sheet(2);
    assertEquals(one, full);
    assertEquals(lone, full);
    assert(full.top.includes("keep-fix") && full.top.includes("bx-line short keep-said"));
    const css = await Deno.readTextFile(new URL("../game.css", import.meta.url));
    for (const name of ["keep-fix", "keep-said", "keep-why"]) assert(new RegExp(`\\.${name} \\{[^}]*height: \\d+px`).test(css), name);
  } finally {
    Reflect.deleteProperty(globalThis, "document");
  }
});
