import { assert, assertEquals } from "jsr:@std/assert@1";
import { chainsOf } from "@iso-engine/game/goals/objectives.ts";
import { todoOf } from "../../../libs/web/gameUi/messages/todo.ts";
import { guide } from "../../../libs/web/gameUi/messages/tutorial.ts";
import { checkRules, say } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const tell = (code: string, vars?: Record<string, string | number>) => say(rules!, code, vars);

Deno.test("to do: at every age, no step of the quests sends the player to what a later age gives", () => {
  const quests = rules!.objectives.filter((o) => o.line === "minute");
  for (let age = 1; age <= rules!.ages.length; age++) {
    for (const q of quests) {
      const s = newGame(rules!, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -20, y: 0 }, wreck: false });
      s.age = age;
      s.done.push(...quests.slice(0, quests.indexOf(q)).map((o) => o.id));
      const t = todoOf(s, rules!, tell);
      for (const mark of t.marks) {
        const id = /\[data-build=(\w+)\]/.exec(mark)?.[1];
        if (id) assert(rules!.builds.find((b) => b.id === id)!.age <= age, `age ${age}, ${q.id}: ${t.line}`);
      }
      if (t.item === "iron_ore") assert(age >= 2, `age ${age}, ${q.id}: ${t.line}`);
    }
  }
});

Deno.test("to do: roots are told where a player finds them, not only at a rare mushroom", () => {
  const only = { ...rules!, objectives: [{ id: "q", line: "minute" as const, text: "", when: { type: "produced" as const, item: "root", n: 4 } }] };
  const s = newGame(only, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -20, y: 0 }, wreck: false });
  s.age = 2;
  const t = todoOf(s, only, tell);
  assertEquals(t.item, only.harvest.find((h) => h.find?.id === "root")!.gives!.id);
  assert(t.line.includes("pour trouver"), t.line);
});

/** The "to do" line says a verb, a thing and where; the river brings the bridge forward (same setup as above). */
const start = () => newGame(rules!, { seed: 1, start: { x: 0, y: 0 }, wreck: false });

Deno.test("to do: the river brings the bridge before the school", () => {
  const s = start();
  s.done = ["m_wood", "m_stone", "m_slab", "m_rope", "m_axe", "m_pick", "m_knife", "m_fire", "m_hut", "m_pile", "m_tablet", "m_camp", "g_camp", "m_post", "m_path", "m_research"];
  s.unlocks = ["hotte"];
  s.placed = ["stonepicker", "gatherer"].map((build, i) => ({ id: i + 1, build, x: i * 4, y: 0, r: 0, cells: [{ x: i * 4, y: 0 }], built: true, progress: 1, store: [], conf: { crew: 2 } }) as never);
  assertEquals(guide(s, rules!, 99, null)?.id, "school");
  assertEquals(guide(s, rules!, 99, null, true)?.id, "bridge");
  const t = todoOf(s, rules!, tell, 99, null, false, true);
  assertEquals(t.research, "pont");
  assert(t.line.startsWith("Pour passer l'eau."), t.line);
});

Deno.test("to do: a table is told by its name, never by its id", () => {
  const s = start();
  s.placed = [{ id: 1, build: "slab", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: true, progress: 1, store: [] } as never];
  const steps = chainsOf(rules!, "minute")[0].map((o) => o.id); // in the order they are played, not of the files
  s.done = steps.slice(0, steps.indexOf("m_torch"));
  s.age = 3;
  for (const r of rules!.recipes.find((x) => x.out.id === "torch")!.in) s.inventory.slots.push({ id: r.id, n: 20 });
  s.unlocks = ["pont"];
  assertEquals(todoOf(s, rules!, tell, 99, null, false).line, "Fabrique : Torche près de : Pierre plate");
});

Deno.test("to do: the viaduct at 99 % says what the town waits for, a shop then its street, not \"hold the click\"", () => {
  const s = start(), viaduct = rules!.builds.find((b) => b.fete)!;
  s.age = 7;
  s.unlocks = rules!.unlocks.map((u) => u.id);
  s.done = rules!.objectives.filter((o) => o.line === "minute").map((o) => o.id);
  s.done.splice(s.done.indexOf("m_viaduct"));
  s.city = { ...s.city!, fete: 3 };
  s.placed = [{ id: 1, build: viaduct.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], built: false, progress: 0.99, stage: viaduct.stages!.length, store: [] } as never];
  s.stats.produced = {};
  const line = () => todoOf(s, rules!, tell, 99, null, false).line;
  assert(!line().startsWith("Bâtis : Viaduc"), line());
  const shops = rules!.builds.filter((b) => b.shop);
  s.placed.push(...shops.map((b, i) => ({ id: 10 + i, build: b.id, x: 9 * i + 9, y: 9, r: 0, cells: [{ x: 9 * i + 9, y: 9 }], built: true, progress: 1, store: [] }) as never));
  assert(line().includes("Il faut une rue pavée"), line());
});

Deno.test("tutorial: a step the land cannot give can be passed, the next ones follow", () => {
  const s = start();
  s.done = ["m_wood", "m_stone", "m_slab", "m_rope", "m_axe", "m_pick", "m_knife", "m_fire", "m_hut", "m_pile", "m_tablet", "m_camp", "g_camp"];
  const post = guide(s, rules!, 99, null)!;
  assertEquals([post.id, post.skippable], ["post", true]);
  // without a post, the paths are passed with it
  assertEquals(guide(s, rules!, 99, null, false, ["post"])?.id, "research");
});
