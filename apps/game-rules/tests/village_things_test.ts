/** The well, the fence, the fishing quay and the market stall of the player, on the real rules: each has its use. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { boostOf } from "@iso-engine/game/research/effects.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const build = (id: string) => rules.builds.find((b) => b.id === id)!;
const at = (id: number, name: string, x: number) => ({ id, build: name, x, y: 0, cells: [{ x, y: 0 }], built: true });

Deno.test("village things: water, fish and trade", () => {
  assert(build("village_well")?.tags?.includes("fountain"));
  assert(build("fishing_quay").needWater);
  assert(build("fishing_quay").workshop!.out.some((o) => o.id === "fish"));
  assert(build("market_stall").workshop!.in.length && build("market_stall").workshop!.out.length);
});

Deno.test("village things: a fence helps the goat pen only", () => {
  const s = { placed: [at(1, "pen_goat", 0), at(2, "pen_fence", 2), at(3, "carpenter", 1)] } as any;
  assertEquals(boostOf(s, rules, s.placed[0]), build("pen_fence").boost!.bonus);
  assertEquals(boostOf(s, rules, s.placed[2]), 0);
});
