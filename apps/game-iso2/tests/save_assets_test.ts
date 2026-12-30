/** The assets counted for a save (the Asset Manager's filter) are those the game draws it with, on flat ground. */
import { assert, assertEquals } from "jsr:@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { iso2AssetCounts } from "../../../libs/engine/registry/saveAssets.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { buildingThings } from "../web/js/play/things/stateThings.ts";
import { pathThings } from "../web/js/play/network/paths.ts";
import { People } from "../web/js/play/people/people.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";

const rules = isoRules(checkRules(JSON.parse(await readGameText())).rules);

for (const file of ["partie3-valee-age-2-day-16"]) {
  Deno.test(`save assets of ${file}: the buildings, ways and people the game draws`, () => {
    const text = Deno.readTextFileSync(new URL(`./fixtures/${file}.json`, import.meta.url));
    const s = JSON.parse(text).content.save, { counts } = iso2AssetCounts(s, rules);
    for (const thing of buildingThings(s, rules)) {
      if (thing.kind !== "sprite") continue;
      for (const label of [thing.label, ...(thing.over ?? []).map((p) => p.label)]) assert(counts.has(label!), `building ${label}`);
    }
    // the tiles of the bridges are not counted
    const ways = pathThings({ ...s, bridges: {} }, { level: () => 0 }).filter((t) => !s.bridges?.[`${t.x},${t.y}`]);
    const drawn = new Map<string, number>();
    for (const t of ways) drawn.set(t.label!, (drawn.get(t.label!) ?? 0) + 1);
    assert(drawn.size > 0);
    // a wide road: how much of it is whole or bordered depends on the land
    for (const [label, n] of drawn) /_(fill|border_\w+)$/.test(label) ? assert(counts.has(label), label) : assertEquals(counts.get(label), n, label);
    for (const man of new People().things(s, rules, 0, () => false)) assert(counts.has(man.label!.replace(/_[a-z]+$/, "_stand")), man.label);
  });
}
