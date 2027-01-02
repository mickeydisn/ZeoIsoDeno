/** The research part of a school's window, drawn over the stand-in page. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { partBuild } from "../../../libs/engine/game/work/tableWork.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { hasWindow } from "../../../libs/web/gameUi/windows/machine.ts";
import { ageProgress } from "../../../libs/web/gameUi/research/ageProgress.ts";
import { showResearch } from "../../../libs/web/gameUi/research/text.ts";
import { researchPanel } from "../../../libs/web/gameUi/research/window/researchPanel.ts";
import { GrowDialog } from "../web/js/ui/quarter/growDialog.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("a school's window: the research and why it waits, the way to the next age, the way to its monument", () => {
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
  const draw = () => {
    const root = new El("div");
    // the tab says the age in one line; its whole state is the window "Ville"
    const tab = researchPanel(s, rules) as unknown as El;
    assert(/Âge \d → \d/.test(tab.textContent) && tab.all().some((e) => e.dataset.k === "sv:summary"), tab.textContent);
    root.append(tab, ageProgress(s, rules, "full", { open: showResearch, build() {} }) as unknown as El);
    return root;
  };
  const button = (e: El) => e.all().find((x) => x.dataset.monument === "totem")!;
  let body = draw();
  for (const text of ["Recherche en cours", "Nulle part : ", "Âge 1 → 2", "Totem du clan"]) assert(body.textContent.includes(text), text);
  assert(/0 \/ \d+/.test(body.textContent));
  assert(!button(body)); // no dead button: the line says why
  assert(body.textContent.includes("Bâtis d’abord « Le cercle des anciens »."));
  // the monument is a block of that quarter: once it stands, the line leads to it
  const circle = at(2, "grow_research1", 0);
  circle.grow = { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]] };
  s.inventory.size = 40;
  s.inventory.slots = [{ id: "wood", n: 8 }, { id: "stone", n: 10 }];
  body = draw();
  assertEquals(button(body)?.textContent, "Voir");
  // age 2: closed until its research, each research a button that opens the research window on it
  s.age = 2;
  body = draw();
  assert(body.textContent.includes("Grande halle"));
  const opened: unknown[] = [];
  const listen = (e: Event) => opened.push((e as CustomEvent).detail);
  globalThis.addEventListener("zeoiso-research", listen);
  const halle = body.all().find((x) => x.dataset.research === "halle" && x.tag === "button")!;
  (halle as unknown as { onclick(): void }).onclick();
  globalThis.removeEventListener("zeoiso-research", listen);
  assertEquals(opened, ["halle"]);
});

Deno.test("a growing building with a place of study shows the same panel in its window", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.age = 2;
  const g = rules.builds.find((b) => b.id === "grow_research2")!.grows!;
  const kind = g.kinds.find((k) => k.gives?.work?.build === "study2")!.id;
  const at = (id: number, build: string, more: Partial<Placed>): Placed => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
  s.placed.push(at(100, "grow_research2", { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done: [{ kind, n: 1 }] } }));
  s.placed.push(at(101, partBuild(rules, "grow_research2", kind, "study2"), { part: { of: 100, kind, n: 1 } }));
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  const built: string[] = [];
  const d = new GrowDialog({ root, get: () => ({ root: dialog, body, foot }), close: () => {} } as never, rules, (c) => c, { build: (id: string) => built.push(id) } as never);
  d.id = 100;
  d.render(s);
  (dialog.all().find((e) => e.dataset.tab === "recherche") as unknown as { onclick(): void }).onclick();
  for (const text of ["Choisir une recherche", "À chercher", "Âge 2 → 3"]) assert(dialog.textContent.includes(text), text);
});
