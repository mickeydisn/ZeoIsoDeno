import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame } from "@iso-engine/game/state.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { guide, STEPS, WALK } from "../../../libs/web/gameUi/tutorial.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const start = (over: Partial<GameState> = {}): GameState => ({ ...newGame(rules), ...over });
const until = (id: string) => STEPS.slice(0, STEPS.findIndex((s) => s.id === id)).flatMap((s) => (s.quest ? [s.quest] : []));
const bag = (items: Record<string, number>) => ({ size: 20, slots: Object.entries(items).map(([id, n]) => ({ id, n })) });

Deno.test("tutorial: every step is a quest of the rules, and every text exists", () => {
  for (const st of STEPS) {
    if (st.quest) assert(rules.objectives.some((o) => o.id === st.quest), st.quest);
    for (const code of [`tuto_${st.id}`, `tuto_${st.id}_do`, ...(st.build ? [`tuto_${st.id}_where`] : [])]) assert(rules.texts[code], code);
  }
  for (const code of ["tuto_gather", "tuto_make", "tuto_site", "tuto_wait", "tuto_arriving", "tuto_path_where", "tuto_end", "tuto_end_do", "tuto_leave", "tuto_ok", "tuto_click"]) assert(rules.texts[code], code);
});

Deno.test("tutorial: walk, then wood, one step at a time", () => {
  assertEquals(guide(start(), rules, 0, null)?.id, "walk");
  const g = guide(start(), rules, WALK, null)!;
  assertEquals([g.id, g.item, g.at, g.of], ["wood", "wood", STEPS.findIndex((s) => s.id === "wood") + 1, STEPS.length]);
});

Deno.test("tutorial: a building goes from gathering to the menu, the place, the site", () => {
  const s = start({ done: until("slab") });
  assertEquals([guide(s, rules, 9, null)!.text, guide(s, rules, 9, null)!.item], ["tuto_gather", "stone"]);
  const rich = { ...s, inventory: bag({ stone: 9 }) };
  assertEquals(guide(rich, rules, 9, null)!.marks, ["[data-build=slab]"]);
  assertEquals(guide(rich, rules, 9, "slab")!.text, "tuto_slab_where");
  const placed = [{ id: 7, build: "slab", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 0, built: false, store: [], input: [], worker: null, supply: null }];
  assertEquals([guide({ ...s, placed }, rules, 9, null)!.text, guide({ ...s, placed }, rules, 9, null)!.place], ["tuto_site", 7]);
});

Deno.test("tutorial: the ropes of a post are asked by their fibres, then made", () => {
  const s = start({ done: until("post"), inventory: bag({ wood: 20 }) });
  assertEquals(guide(s, rules, 9, null)!.item, "fiber");
  assertEquals(guide({ ...s, inventory: bag({ wood: 20, fiber: 3 }) }, rules, 9, null)!.text, "tuto_make");
});

Deno.test("tutorial: a building that stands is not asked again while its quest waits", () => {
  const placed = [{ id: 7, build: "woodpile", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null }];
  assertEquals(guide(start({ done: until("pile"), placed }), rules, 9, null)!.id, "post");
});

Deno.test("tutorial: then people are sent to the post, a second site is made, and it is over", () => {
  const post = (build: string, conf?: { crew: number }) => ({ id: build.length, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: 9, conf });
  const done = STEPS.flatMap((x) => (x.quest ? [x.quest] : []));
  const g = guide(start({ done, placed: [post("gatherer")] }), rules, 0, null)!;
  assertEquals([g.id, g.place], ["crew", 8]);
  assertEquals(guide(start({ done, placed: [post("gatherer", { crew: 2 })] }), rules, 0, null)!.id, "stonepost");
  assertEquals(guide(start({ done, placed: [post("gatherer", { crew: 2 }), post("stonepicker")] }), rules, 0, null), null);
});
