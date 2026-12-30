import { assert, assertEquals, assertRejects, assertStringIncludes } from "@std/assert";
import { buildReport, SKILL } from "../analysis/report.ts";
import type { GameView } from "../analysis/types.ts";
import { commandOf } from "../server/runs.ts";

const game: GameView = {
  file: "a.json", name: "Essai", land: "V-X", age: 2, day: 3, minutes: 50, difficulty: "normal",
  people: { total: 4, working: 3, jobless: 1, hungry: 2, homeless: 0, waiting: 0 }, needs: { food: 0.5, sleep: 1, warmth: 1 },
  buildings: 5, researches: 1, goalsDone: 2, stocks: [], problems: [{ severity: "erreur", code: "hungry", text: "A faim", count: 2 }], journal: [], repairs: [],
};

Deno.test("the report sends to its skill and gives the errors and the commands", () => {
  const text = buildReport(game, null, [{ id: "1", kind: "rules", title: "Analyse", save: "", command: "deno run x.ts", started: "2026-01-01T00:00:00Z", seconds: 1, status: "erreur", tail: ["boom"] }]);
  assert(text.startsWith(`> Pour lire ce rapport : suivre ${SKILL}.`));
  for (const part of ["A faim (2)", "Test en erreur : Analyse", "deno run x.ts", "apps/game-mayor/tools/report.ts a.json"]) assertStringIncludes(text, part);
});

Deno.test("only listed tests, saves and numbers make a command", async () => {
  await assertRejects(() => commandOf("rm -rf", "", 0, "/tmp/x"));
  await assertRejects(() => commandOf("observe", "../../deno.json", 0, "/tmp/x"));
  await assertRejects(() => commandOf("play", "test-age-7-jour-25.json", 7, "/tmp/x"));
  assertEquals((await commandOf("moments", "", 0, "/tmp/x")).args.includes("--keep"), false);
});
