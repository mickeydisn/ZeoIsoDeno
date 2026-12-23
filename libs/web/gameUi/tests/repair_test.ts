import { assert, assertEquals } from "jsr:@std/assert@1";
import { shortWhy } from "../repair.ts";
import type { BuildingFlow } from "@iso-engine/game/flows.ts";
import type { Rules } from "@iso-engine/game/types.ts";

const rules = { items: [{ id: "stone", name: "Pierre" }] } as unknown as Rules;
const flow = (code: string | null) => ({ why: code ? { code } : null }) as BuildingFlow;

Deno.test("repair: every reason is told in five words at most", () => {
  for (const code of [null, "crew_short", "no_citizen", "no_relay", "input_empty", "switched_off", "something_new"]) {
    const text = shortWhy(rules, { workshop: { in: [{ id: "stone", n: 1 }] } } as never, flow(code));
    assert(text.split(" ").filter((w) => w !== ":").length <= 5, text);
  }
});

Deno.test("repair: an empty entrance names what is missing", () => {
  assertEquals(shortWhy(rules, { workshop: { in: [{ id: "stone", n: 1 }] } } as never, flow("input_empty")), "Il manque : Pierre.");
});
