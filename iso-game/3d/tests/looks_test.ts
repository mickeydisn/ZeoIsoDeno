/** Every building of the rules, ages 1 to 9, has a model of its own id: a placeable, or the camp huts. */
import { assert } from "@std/assert";
import { mergePhases } from "@iso-engine/game/phases.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { PLACEABLES } from "../placeable.ts";

/** Looks the page turns into several models (see modelOf in apps/game-3d/web/works.ts). */
const FAMILIES: Record<string, string> = { campement_a: "hutte" };

Deno.test("looks: every build of the rules (ages 1 to 9) can be drawn", async () => {
  const dir = new URL("../../../iso-config/game-rules/", import.meta.url);
  const files: Record<string, unknown> = {};
  for await (const f of Deno.readDir(dir)) files[f.name.replace(".json", "")] = JSON.parse(await Deno.readTextFile(new URL(f.name, dir)));
  const { rules } = checkRules(mergePhases(files).value);
  const known = new Set(PLACEABLES.map((p) => p.id));
  const missing = rules.builds.filter((b) => !known.has(FAMILIES[b.building] ?? b.building)).map((b) => `${b.id}: ${b.building}`);
  assert(!missing.length, missing.join(", "));
  // each building of another world has its own drawing, none borrowed from the old ages
  for (const b of rules.builds.filter((x) => x.planet)) assert(b.building === b.look && /selenite|lentilles|lune|corail|chaux|ocean/.test(b.building), `${b.id}: ${b.building}`);
  assert(rules.builds.find((b) => b.id === "street_lamp")?.look !== "feu_de_camp", "the street lamp has its own model");
});
