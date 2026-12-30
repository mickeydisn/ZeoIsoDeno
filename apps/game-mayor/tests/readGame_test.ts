import { assert, assertEquals } from "@std/assert";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { readGame } from "../analysis/readGame.ts";
import { guide, LEVERS, RULE_WORDS, STEPS, WISH_WORDS } from "../analysis/mayorGuide.ts";

Deno.test("a game is read: people, problems first in the journal", async () => {
  const rules = await playRules(), s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -90, y: 10 }, world: "t", wreck: true });
  s.film = [{ t: 10, age: 1, builds: [["totem", 0, 0]] }];
  const z = { id: 1, name: "Ana", job: null, why: { code: "hungry" }, past: { a: [["e", 0, 5]] } };
  s.citizens = [z as unknown as typeof s.citizens[number]];
  const view = readGame(s, rules, { file: "a.json", name: "Essai", land: "" });
  assertEquals([view.people.total, view.people.hungry, view.people.jobless, view.age, view.day], [1, 1, 1, 1, 1]);
  assertEquals(view.problems[0].severity, "erreur");
  assertEquals(view.journal[0].kind, "probleme");
  assert(view.journal.some((e) => e.kind === "construction") && view.journal.some((e) => e.kind === "habitant"));
});

Deno.test("the guide of the mayor stays true to its code", async () => {
  const g = guide(), root = new URL("../../../libs/engine/game/mayor/", import.meta.url);
  assertEquals(g.wishes.map((w) => w.id).filter((id) => !WISH_WORDS[id]), []);
  assertEquals(g.rules.map((r) => r.id).filter((id) => !RULE_WORDS[id]), []);
  const levers = [...Deno.readDirSync(new URL("lever/", root))].filter((e) => e.isFile).map((e) => e.name.replace(".ts", "")).sort();
  assertEquals(levers, Object.keys(LEVERS).sort());
  const code = await Deno.readTextFile(new URL("brain.ts", root)), decide = code.slice(code.indexOf("private *decide()"));
  const at = STEPS.map((s) => decide.indexOf(s.mark));
  assert(at.every((n, i) => n >= 0 && (!i || n > at[i - 1])), `order of the steps changed: ${at.join(", ")}`);
});
