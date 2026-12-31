/** Every resource the real rules can harvest has a picture in the iso sheets. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { CROP_STAGES } from "@iso-engine/game/work/crops.ts";
import { type Trade, tradeOf } from "@iso-engine/game/people/trades.ts";
import { PATH_ORDER } from "@iso-engine/game/roads/roads.ts";
import { BELTS, RAILS, ROADS } from "@iso-engine/asset/isoLife/ways/track.ts";
import { plantPicture, SEASONS, SHAPES_OF, SPECIES, treeLabel, treePicture, YOUNG } from "@iso-engine/asset/isoLife/land/trees.ts";
import { ICONS } from "@iso-engine/asset/isoLife/icons/icons.ts";
import isoPictures from "../../../libs/web/itemIconsIsoData.json" with { type: "json" };
import { TRADES } from "@iso-engine/asset/isoLife/living/people.ts";
import { FAUNA, FIELD_STAGES, orePicture } from "@iso-engine/asset/isoLife/land/nature.ts";
import { BEASTS } from "@iso-engine/asset/isoLife/living/animals.ts";

const ISO_ITEM_PICTURES: Record<string, string> = isoPictures;

const CONF = new URL("../../../iso-config/", import.meta.url);
const json = async (path: string) => JSON.parse(await Deno.readTextFile(new URL(path, CONF)));

async function labelsOf(sheet: string): Promise<string[]> {
  return (await json(`asset-manager/${sheet}.json`)).images.map((i: { label: string }) => i.label);
}

Deno.test("each harvest of the ten ages names at least one iso picture", async () => {
  let seen = 0;
  for await (const file of Deno.readDir(new URL("game-rules/", CONF))) {
    if (!file.name.endsWith(".json")) continue;
    const rules = await json(`game-rules/${file.name}`);
    for (const h of rules.harvest ?? []) {
      seen++;
      if (h.sheet === "Faune") {
        assert(BEASTS.some((b) => `beast_${b}` === FAUNA[h.label]), `${file.name}: ${h.label} has no animal`);
        continue;
      }
      const head = (h.label ?? "").replace("*", ""), labels = await labelsOf(h.sheet);
      assert(labels.some((l) => l.startsWith(head)), `${file.name}: no ${h.sheet} picture for ${h.label}`);
      if (head.startsWith("vox_ore_")) assert([0.4, 0.1].every((s) => labels.includes(orePicture(head, s))), `${head}: a level is missing`);
    }
  }
  assert(seen > 0);
});

Deno.test("the iso sheets know the stages of a field and the trades of the game", () => {
  assertEquals([...FIELD_STAGES], [...CROP_STAGES]);
  const known: readonly Trade[] = TRADES;
  assert(known.includes(tradeOf(undefined)));
  assertEquals(new Set(known).size, known.length);
});

Deno.test("every kind of path of the game has its iso pieces", () => {
  assertEquals([...ROADS, ...RAILS, ...BELTS].sort(), [...PATH_ORDER].sort());
});

Deno.test("every tree a harvest rule names has its tall tree, in each season", async () => {
  const known = new Set((await Promise.all(SPECIES.map((s) => labelsOf(`life_tree_${s}`)))).flat());
  for (const s of SPECIES) for (const season of SEASONS) for (let shape = 0; shape < SHAPES_OF[s]; shape++) assert(known.has(treeLabel(s, shape, season)), `${s} ${season}`);
  for (const label of await labelsOf("VoxTree")) {
    const tall = treePicture(label, 5);
    assert(tall === label || known.has(tall), `${label} -> ${tall}`);
  }
});

Deno.test("a wood is varied, and the same at each opening", () => {
  const wood = () => Array.from({ length: 400 }, (_, i) => plantPicture("vox_tree_oak", i % 20, i / 20 | 0, [90, 150, 60]));
  const seen = wood();
  assertEquals(wood(), seen);
  // every shape, turned every way
  assertEquals(new Set(seen).size, SHAPES_OF.oak * 4);
  const young = seen.filter((l) => l.startsWith(`tree_oak_${YOUNG}_`)).length;
  assert(young > 20 && young < 100, `${young} young trees out of 400`);
});

Deno.test("every item of the ten ages has its iso icon, in the sheet, the small one and the page data", async () => {
  const sheet = new Set(await labelsOf("life_icons")), small = new Set(await labelsOf("life_goods"));
  let seen = 0;
  for await (const file of Deno.readDir(new URL("game-rules/", CONF))) {
    if (!file.name.endsWith(".json")) continue;
    for (const item of (await json(`game-rules/${file.name}`)).items ?? []) {
      seen++;
      assert(item.id in ICONS && item.id in ISO_ITEM_PICTURES, `${item.id} has no icon`);
      assert(sheet.has(`icon_${item.id}`) && small.has(`good_${item.id}`), `${item.id} is not baked`);
    }
  }
  assert(seen > 0);
});
