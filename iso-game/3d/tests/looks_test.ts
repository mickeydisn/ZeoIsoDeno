/** Every building of ages 5 to 9 in the rules has a look: one drawn for the later ages, or one of age 5. */
import { assert } from "@std/assert";
import { mergePhases } from "@iso-engine/game/phases.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { LATER } from "../placeables/index.ts";

/** Age 5, drawn with these exact ids. */
const AGE5 = ["poulieur", "boussolier", "caisserie", "cartographe", "fromagerie", "verger", "conserverie_gres", "entrepot_tri", "port", "caravanserail", "tour_guet", "phare"];

Deno.test("looks: every build of ages 5 to 9 is a known one", async () => {
  const dir = new URL("../../../iso-config/game-rules/", import.meta.url);
  const files: Record<string, unknown> = {};
  for await (const f of Deno.readDir(dir)) files[f.name.replace(".json", "")] = JSON.parse(await Deno.readTextFile(new URL(f.name, dir)));
  const { rules } = checkRules(mergePhases(files).value);
  const known = new Set([...LATER.map((s) => s.id), ...AGE5]);
  for (const b of rules.builds.filter((b) => b.age >= 5 && b.age < 99)) assert(known.has(b.look), `${b.id}: look ${b.look}`);
});
