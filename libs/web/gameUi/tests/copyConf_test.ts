import { assertEquals } from "@std/assert";
import type { BuildDef } from "@iso-engine/game/types.ts";
import { pasteSet } from "../build/copyConf.ts";

const def = (more: Record<string, unknown>) => ({ role: "other", ...more }) as unknown as BuildDef;

Deno.test("paste: each building takes only what it knows", () => {
  const from = { priority: 2 as const, stopAt: 50, only: ["iron"], crew: 3 };
  assertEquals(pasteSet(from, def({ role: "workshop", workshop: {}, places: 2 })), { off: false, priority: 2, crew: 2, stopAt: 50 });
  assertEquals(pasteSet(from, def({ role: "depot" })), { stacks: null, refuse: null, keep: null, priority: 2, flow: null });
  assertEquals(pasteSet({ flow: "in" }, def({ role: "depot" })), { stacks: null, refuse: null, keep: null, priority: 1, flow: "in" });
  assertEquals(pasteSet(from, def({ arm: true })), { only: ["iron"] });
  assertEquals(pasteSet(from, def({})), null);
});
