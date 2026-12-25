/** The research of the growing buildings: asked for after the single buildings; old saves; the "grown" objective. */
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

Deno.test("every growing building has a research that asks for the single buildings it works as", () => {
  for (const b of rules.builds.filter((b) => b.grows)) {
    const u = rules.unlocks.find((u) => u.effects.builds?.includes(b.id))!;
    assert(u?.needsBuilds?.length, b.id);
    for (const k of b.grows!.kinds) {
      const work = k.gives?.work?.build;
      // the decor of a storage place is not asked for, nor the relay of a later age
      if (b.role === "depot" && work && builds(work).role === "decor") continue;
      // the farm does not wait for "Les jardins", an upgrade: its garden part stays locked until that research
      if (b.id === "grow_farm2" && k.id === "garden") {
        assertEquals(k.unlock, "jardins");
        continue;
      }
      if (work && builds(work).age <= b.age) assert(u.needsBuilds.includes(work), `${b.id}: ${work}`);
    }
  }
});

Deno.test("locked until all single builds are available", () => {
  const s = newGame(rules);
  s.age = 3;
  s.unlocks = ["charpente", "colombages"];
  assertEquals(missingBuilds(s, rules, unlock("maconnerie")), ["warehouse"]);
  const r = reduce(s, { type: "research", unlock: "maconnerie" }, rules);
  assert(r.events.some((e) => e.type === "refused" && e.reason === "needs_first"));
  assertEquals(missingBuilds(s, rules, unlock("maconnerie"), ["entrepot", ...s.unlocks]), []);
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
  assertEquals(ids(), ["g_lin_savoir", "g_craft_savoir"]);
  s.age = 2;
  // the house waits for the researches it needs, far ahead
  assertEquals(ids(), ["g_lin_savoir", "g_craft_savoir"]);
  s.unlocks.push(...rules.unlocks.find((u) => u.id === "charpente")!.needs!);
  assertEquals(ids(), ["g_lin_savoir", "g_craft_savoir", "g_house_savoir"]);
  s.done.push("g_craft_savoir", "g_craft");
  assertEquals(ids(), ["g_lin_savoir", "g_craft_slab", "g_house_savoir"]);
});
