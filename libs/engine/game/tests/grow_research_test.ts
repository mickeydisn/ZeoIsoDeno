/** The research of the growing buildings: what it is made of; old saves; the "grown" objective. */
import { assert, assertEquals } from "@std/assert";
import { currentObjectives, progressOf } from "../goals/objectives.ts";
import { ancestorsOf, missingBuilds } from "../research/research.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Rules, UnlockDef } from "../types.ts";
import { checkRules } from "../rules.ts";
import { readOldHousesText } from "./oldHouses.ts";

const rules = checkRules(JSON.parse(await readOldHousesText())).rules as Rules;
const unlock = (id: string) => rules.unlocks.find((u) => u.id === id) as UnlockDef;
const builds = (id: string) => rules.builds.find((b) => b.id === id)!;

Deno.test("every growing building has a research; one made of workshops names them, one is enough", () => {
  for (const b of rules.builds.filter((b) => b.grows)) {
    // what is known from the start is no research to do
    const u = rules.unlocks.find((u) => !u.start && u.effects.builds?.includes(b.id))!;
    // the research buildings ask for no single building: the schools and the garden they work as come with their age,
    // under no research. The elders' circle has no research either: it is open from the start
    if (b.grows!.config.startsWith("grow_research")) {
      assertEquals(!!u, b.age > 1, b.id);
      for (const k of b.grows!.kinds) {
        const work = k.gives?.work?.build;
        // a piece of a later age waits for a research of that age
        const age = Math.max(b.age, rules.unlocks.find((u) => u.id === k.unlock)?.age ?? 0);
        // the monument of its age is paid stage by stage on its site: its own research opens it
        if (work && k.role !== "monument") assert(builds(work).age <= age && (builds(work).workshop || !rules.unlocks.some((u) => !u.start && u.id !== k.unlock && u.effects.builds?.includes(work))), `${b.id}: ${work}`);
      }
      continue;
    }
    // the huts of the first day are open from the start too; the longère is a building of before, no longer offered
    if (b.id === "grow_home1" || b.hidden) {
      assert(!u, b.id);
      continue;
    }
    // the mine camp asks the stone, and each mine its own research
    if (b.id === "grow_mine2") {
      assert(u?.needs?.length, b.id);
      continue;
    }
    // the stone town has no optional research of its own: its glass is asked before it
    assert(u?.needsBuilds?.length || u?.group?.length || (b.id === "grow_home4" && u.needs!.includes("verrerie")) || (b.id === "grow_store4" && u.needs!.includes("maconnerie")) || (b.age >= 5 && ancestorsOf(rules, u).has(b.age === 7 ? "cite_fusee" : "quartier_sciences")), b.id);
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
      // where a research gates the single building, the piece waits for the same one
      const by = work ? rules.unlocks.find((x) => !x.start && x.effects.builds?.includes(work)) : undefined;
      if (by) assertEquals(k.unlock, by.id, `${b.id}: ${work}`);
    }
  }
});

Deno.test("locked until what comes from outside its frame is known, and not by its own researches", () => {
  const s = newGame(rules);
  s.age = 3;
  s.unlocks = ["entrepot", "charrette"];
  const run = () => reduce(s, { type: "research", unlock: "maconnerie" }, rules);
  assert(run().events.some((e) => e.type === "refused" && e.reason === "needs_first"));
  s.unlocks = ["charpente", "grand_scriptorium"];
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

Deno.test("one side chain per composed building: it starts once the building stands", () => {
  const s = newGame(rules);
  const ids = () => currentObjectives(s, rules, "grow").map((o) => o.id);
  assertEquals(ids(), []);
  const put = (build: string) => s.placed.push({ id: 900 + s.placed.length, build, built: true } as GameState["placed"][number]);
  put("grow_craft1");
  const [first] = ids();
  assertEquals(ids().length, 1);
  put("grow_store1");
  const both = ids();
  assertEquals([both.length, both[0]], [2, first]);
  // one done hides nothing of the others, and a chain already begun stays
  s.done.push(first);
  assertEquals(ids(), [both[1]]);
});
