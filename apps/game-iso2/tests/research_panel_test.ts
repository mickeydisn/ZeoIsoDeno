/** The research part of a school's window, drawn over the stand-in page. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGrow } from "../../../libs/engine/game/growing.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { partBuild } from "../../../libs/engine/game/tableWork.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { hasWindow, machineBody } from "../../../libs/web/gameUi/machine.ts";
import { GrowDialog } from "../web/js/ui/dialogs/growDialog.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("a school's window: the research and why it waits, the way to the next age, one button to place", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const at = (id: number, build: string, x: number): Placed => {
    const p: Placed = { id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
    s.placed.push(p);
    return p;
  };
  const school = at(1, "school", 4);
  s.research = { unlock: rules.unlocks.find((u) => u.cost[0].id === "tablet")!.id, fed: {}, acc: 0 };
  assert(hasWindow(rules.builds.find((b) => b.id === "school")));
  const fixes: unknown[] = [];
  const draw = () => {
    const root = new El("div");
    root.append(...machineBody(s, rules, (c) => c, school, (f) => fixes.push(f)) as unknown as El[]);
    return root;
  };
  const button = (e: El) => e.all().find((x) => x.dataset.monument === "totem")!;
  let body = draw();
  for (const text of ["Recherche en cours", "Nulle part : ", "Monument à bâtir : Totem du clan", "Vers l'âge suivant", "Totem du clan", "Bois 0 / 28"]) assert(body.textContent.includes(text), text);
  assert(button(body).disabled);
  assert(body.textContent.includes("Pose d'abord : "));
  at(2, "campfire", 0);
  s.inventory.size = 40;
  s.inventory.slots = [{ id: "wood", n: 8 }, { id: "stone", n: 10 }];
  body = draw();
  assert(!button(body).disabled);
  (button(body) as unknown as { onclick(): void }).onclick();
  assertEquals(fixes, [{ do: "build", build: "totem" }]);
  // age 2: closed until its research, each research a button that opens the research window on it
  s.age = 2;
  body = draw();
  assert(body.textContent.includes("Grande halle"));
  const opened: unknown[] = [];
  const listen = (e: Event) => opened.push((e as CustomEvent).detail);
  globalThis.addEventListener("zeoiso-research", listen);
  const halle = body.all().find((x) => x.dataset.research === "halle")!;
  (halle as unknown as { onclick(): void }).onclick();
  globalThis.removeEventListener("zeoiso-research", listen);
  assertEquals(opened, ["halle"]);
});

Deno.test("a growing building with a school part shows the same panel in its window", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.age = 2;
  const g = rules.builds.find((b) => b.id === "grow_craft1")!.grows!;
  const kind = g.kinds.find((k) => k.gives?.work?.build === "school")!.id;
  const at = (id: number, build: string, more: Partial<Placed>): Placed => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
  s.placed.push(at(100, "grow_craft1", { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done: [{ kind, n: 1 }] } }));
  s.placed.push(at(101, partBuild(rules, "grow_craft1", kind, "school"), { part: { of: 100, kind, n: 1 } }));
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  const built: string[] = [];
  const d = new GrowDialog({ root, get: () => ({ root: dialog, body, foot }), close: () => {} } as never, rules, (c) => c, { build: (id: string) => built.push(id) } as never);
  d.id = 100;
  d.render(s);
  (dialog.all().find((e) => e.dataset.tab === "recherche") as unknown as { onclick(): void }).onclick();
  for (const text of ["Recherche en cours", "Choisir une recherche", "Vers l'âge suivant", "Grande halle"]) assert(dialog.textContent.includes(text), text);
});
