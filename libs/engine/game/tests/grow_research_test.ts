/** The research of the growing buildings: what it is made of; old saves; the "grown" objective. */
import { assert, assertEquals } from "@std/assert";
import { currentObjectives, progressOf } from "../objectives.ts";
import { missingBuilds } from "../research.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Rules, UnlockDef } from "../types.ts";
import { checkRules } from "../rules.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules as Rules;
const unlock = (id: string) => rules.unlocks.find((u) => u.id === id) as UnlockDef;
const builds = (id: string) => rules.builds.find((b) => b.id === id)!;

Deno.test("every growing building has a research; one made of workshops names them, one is enough", () => {
  for (const b of rules.builds.filter((b) => b.grows)) {
    const u = rules.unlocks.find((u) => u.effects.builds?.includes(b.id))!;
    // the research buildings ask for no single building: the schools and the garden they work as come with their age,
    // under no research. The elders' circle has no research either: it is open from the start
    if (b.grows!.config.startsWith("grow_research")) {
      assertEquals(!!u, b.age > 1, b.id);
      for (const k of b.grows!.kinds) {
        const work = k.gives?.work?.build;
        if (work) assert(builds(work).age <= b.age && !rules.unlocks.some((u) => u.effects.builds?.includes(work)), `${b.id}: ${work}`);
      }
      continue;
    }
    // the huts of the first day are open from the start too; the longère is a building of before, no longer offered
    if (b.id === "grow_home1" || b.hidden) {
      assert(!u, b.id);
      continue;
    }
    // the stone town has no optional research of its own: its glass is asked before it
    assert(u?.needsBuilds?.length || u?.group?.length || (b.id === "grow_home4" && u.needs!.includes("verrerie")), b.id);
    // several single buildings: one is enough, everywhere
    if ((u.needsBuilds?.length ?? 0) > 1) assert(u.needsAny, b.id);
    // the works of the city open with none of their trades: their halls stand alone, each trade waits for its own research
    if (b.id === "grow_craft4") {
      assertEquals(u.needsBuilds, undefined);
      continue;
    }
    for (const k of b.grows!.kinds) {
      const work = k.gives?.work?.build;
      // the decor of a storage place is not asked for, nor the relay of a later age
      if (b.role === "depot" && work && builds(work).role === "decor") continue;
      // "Les jardins" is an upgrade of the tools: the farm does not wait for it, and its garden part is open with it
      if (b.id === "grow_farm2" && k.id === "garden") {
        assertEquals(k.unlock, undefined);
        continue;
      }
      // the relay is open from age 2 with no research: the storages of ages 3 and 4 do not ask for one again
      if (b.role === "depot" && b.age > 2 && work === "relay") continue;
      if (work && builds(work).age <= b.age) assert(u.needsBuilds?.includes(work), `${b.id}: ${work}`);
    }
  }
});

Deno.test("locked until what comes from outside its frame is known, and not by its own researches", () => {
  const s = newGame(rules);
  s.age = 3;
  s.unlocks = ["entrepot", "charrette"];
  const run = () => reduce(s, { type: "research", unlock: "maconnerie" }, rules);
  assert(run().events.some((e) => e.type === "refused" && e.reason === "needs_first"));
  s.unlocks = ["charpente"];
  assertEquals(missingBuilds(s, rules, unlock("maconnerie")), []);
  assertEquals(run().state.research?.unlock, "maconnerie");
});

Deno.test("a growing building already standing keeps its research; its grown units are counted", () => {
  const s: GameState = newGame(rules);
  s.placed.push({ id: 900, build: "grow_timber", x: 5, y: 5, r: 0, cells: [{ x: 5, y: 5 }], built: true, progress: 1, input: [], store: [], output: [], worker: null, supply: [], grow: { seed: 1, level: 0, names: [], grown: [], closed: [], done: [{ kind: "rooms", n: 2 }, { kind: "yard", n: 1 }] } } as unknown as GameState["placed"][number]);
  assert(reduce(s, { type: "tick", dt: 0.1 }, rules).state.unlocks.includes("charpente"));
  assertEquals(progressOf({ type: "grown", build: "grow_timber", n: 3 }, s, rules), { have: 3, need: 3 });
  assertEquals(progressOf({ type: "grown", build: "grow_timber", n: 3, kind: "yard" }, s, rules).have, 1);
});

Deno.test("one side chain per building: each starts on its own, a skipped one hides nothing", () => {
  const s = newGame(rules);
  const ids = () => currentObjectives(s, rules, "grow").map((o) => o.id);
  assertEquals(ids(), ["g_lin_savoir", "g_craft_savoir", "g_store1_savoir"]);
  s.age = 2;
  // every group is told at its age: its own researches come before or after
  const age2 = ids();
  assertEquals(age2.slice(0, 2), ["g_lin_savoir", "g_craft_savoir"]);
  for (const id of ["g_house_savoir", "g_cour_savoir", "g_farm_savoir", "g_store2_savoir"]) assert(age2.includes(id), id);
  // one that needs another group waits for it
  s.age = 3;
  assert(!ids().includes("g_stone_savoir"));
  s.unlocks.push("charpente");
  assert(ids().includes("g_stone_savoir"));
  s.unlocks.pop();
  s.age = 2;
  s.done.push("g_craft_savoir", "g_craft");
  assertEquals(ids(), age2.map((id) => id === "g_craft_savoir" ? "g_craft_slab" : id));
});
