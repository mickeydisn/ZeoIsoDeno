/**
 * Structure rules of the repo (.agent/cleaner/SKILL-clean-structure.md, section 3).
 *
 * Runs .agent/cleaner/check-deps.ts. Today's broken imports are listed in KNOWN.
 * The test fails on a NEW broken import, and on a fixed one still listed:
 * when a refactor step fixes a link, remove its line here (the list only shrinks).
 * Same pattern as iso-game/tests/layers_test.ts.
 */
import { assertEquals } from "jsr:@std/assert";
import { brokenImports } from "../../.agent/cleaner/check-deps.ts";

/** Broken imports still left, `file  =>  target`. Empty since 22/12/2026: keep it so. */
const KNOWN: string[] = [];

Deno.test("structure: no new broken import between modules", async () => {
  const bad = await brokenImports();
  const fresh = bad.filter((b) => !KNOWN.includes(b));
  const fixed = KNOWN.filter((b) => !bad.includes(b));
  assertEquals(fresh, [], "new broken imports: fix them (see SKILL-clean-structure.md)");
  assertEquals(fixed, [], "fixed: remove these from KNOWN");
});

Deno.test("structure: no test file is empty (one was wiped by mistake once)", async () => {
  const { stdout } = await new Deno.Command("git", { args: ["ls-files", "*_test.ts"] }).output();
  const empty: string[] = [];
  for (const f of new TextDecoder().decode(stdout).split("\n").filter(Boolean)) {
    const text = await Deno.readTextFile(f).catch(() => "Deno.test("); // deleted, not committed yet
    if (!text.includes("Deno.test(")) empty.push(f);
  }
  assertEquals(empty, []);
});
