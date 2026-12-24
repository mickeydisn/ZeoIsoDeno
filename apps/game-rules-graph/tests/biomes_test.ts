import { assert, assertEquals } from "@std/assert";
import { percent, spreadView } from "../web/model/biomes.ts";
import { assetsOf } from "../web/model/assets.ts";
import { buildCard } from "../web/model/card.ts";
import { buildGraph } from "../web/model/graph.ts";
import { pack, placesOf, unpack, worldsFrom } from "../web/places.ts";
import { mergePhases } from "@iso-engine/game/phases.ts";

Deno.test("biomes of a card: shares in words, all biomes said, nothing said plainly", () => {
  assertEquals([percent(0.27), percent(0.0078125), percent(0.0001), percent(0.056)], ["27 %", "0.8 %", "<0.1 %", "5.6 %"]);
  const b = { id: "1", name: "Plaine", color: "rgb(0,0,0)", share: 0.5, cover: 0.2, near: 3 };
  assertEquals(spreadView({ kind: "plant", biomes: [b], all: true }, 8).head, "All biomes");
  const rare = spreadView({ kind: "plant", biomes: [{ ...b, cover: 0.004, near: 0 }], all: false }, 8).tags[0];
  assertEquals([rare.value, rare.cover, rare.mark], ["50 %", "0.4 %", "rare, far"]);
  assertEquals(spreadView({ kind: "plant", biomes: [b], all: false }, 8).tags[0].mark, undefined);
  assert(spreadView({ kind: "ore", biomes: [], all: false }, 1).none);
});

const root = new URL("../../../iso-config/", import.meta.url);
const folder = (path: string) =>
  Object.fromEntries([...Deno.readDirSync(new URL(path, root))].map((e) => [e.name.replace(".json", ""), Deno.readTextFileSync(new URL(`${path}/${e.name}`, root))]));

Deno.test("biomes of a card: a harvest source and the item it gives, from the real rules and maps", () => {
  const files = Object.fromEntries(Object.entries(folder("game-rules")).map(([n, t]) => [n, JSON.parse(t)]));
  const maps = Object.fromEntries(["bois-vallee", "lune-rousse", "oceane"].map((n) => [n, folder(`generator-map/${n}`)]));
  // a small count: the shares are tested with the engine
  const at = { home: { size: 96, step: 48 }, planet: { size: 96, step: 96 } };
  const worlds = worldsFrom({ planets: (mergePhases(files).value as { planets: never }).planets, maps, at });
  // what is kept in the browser reads back as it was
  assertEquals(JSON.parse(JSON.stringify(worlds, pack), unpack), worlds);
  const places = placesOf(files, worlds, { models: folder("asset-voxel-env/models"), sheets: folder("asset-voxel-env/sheets") });
  const src = { graph: buildGraph(files), files, assets: assetsOf([]), places };
  const mushroom = buildCard(src, "harvest:VoxFlower/vox_mushroom*")!.biomes!;
  assertEquals(mushroom.rows.length, 3);
  assert(mushroom.rows.every((r) => r.spread!.tags.length > 0));
  const wood = buildCard(src, "item:wood")!.biomes!;
  assert(wood.elsewhere.length >= 3 && wood.elsewhere.every((e) => !e.spread.none));
  assert(buildCard(src, "item:selenite")!.biomes!.elsewhere[0].spread.tags.length > 0);
});

Deno.test("town yields by biome: per minute, on the item and on the harvest source; the wild game has a picture", () => {
  const files = Object.fromEntries(Object.entries(folder("game-rules")).map(([n, t]) => [n, JSON.parse(t)]));
  const src = { graph: buildGraph(files), files, assets: assetsOf([{ group: "life_beast_deer", src: "life/life_beast_deer.png", images: [{ row: 0, label: "beast_deer_stand" }] }]) };
  const part = (id: string) => buildCard(src, id)!.sections.find((s) => s.title === "Town yield by biome")!;
  assertEquals(part("item:wood").rows!.map((r) => [r.name, r.amount]), [["Grande forêt", "8/min"], ["Prairie", "4/min"]]);
  assert(part("item:wood").note!.includes("×6 at level 5"));
  assertEquals(part("harvest:VoxTree/").rows!.map((r) => r.amount), ["8/min", "4/min"]);
  assertEquals(buildCard(src, "harvest:Faune/faune_gibier")!.picture, { kind: "plant", sheet: "life_beast_deer", label: "beast_deer_stand" });
});
