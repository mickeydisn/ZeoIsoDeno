import { assert, assertEquals } from "@std/assert";
import { percent, spreadView } from "../web/model/biomes.ts";
import { assetsOf } from "../web/model/assets.ts";
import { buildCard } from "../web/model/card.ts";
import { buildGraph } from "../web/model/graph.ts";
import { placesOf } from "../web/places.ts";

Deno.test("biomes of a card: shares in words, all biomes said, nothing said plainly", () => {
  assertEquals([percent(0.27), percent(0.0078125), percent(0.0001), percent(0.056)], ["27 %", "0.8 %", "<0.1 %", "5.6 %"]);
  const b = { id: "1", name: "Plaine", color: "rgb(0,0,0)", share: 0.5 };
  assertEquals(spreadView({ kind: "plant", biomes: [b], all: true }).head, "All biomes");
  assertEquals(spreadView({ kind: "plant", biomes: [b, { ...b, id: "river", share: null }], all: false }).tags.map((t) => t.value), ["50 %", "water's edge"]);
  assert(spreadView({ kind: "ore", biomes: [], all: false }).none);
});

const root = new URL("../../../iso-config/", import.meta.url);
const folder = (path: string) =>
  Object.fromEntries([...Deno.readDirSync(new URL(path, root))].map((e) => [e.name.replace(".json", ""), Deno.readTextFileSync(new URL(`${path}/${e.name}`, root))]));

Deno.test("biomes of a card: a harvest source and the item it gives, from the real rules and maps", () => {
  const files = Object.fromEntries(Object.entries(folder("game-rules")).map(([n, t]) => [n, JSON.parse(t)]));
  const maps = Object.fromEntries(["bois-vallee", "lune-rousse", "oceane"].map((n) => [n, folder(`generator-map/${n}`)]));
  const places = placesOf(files, maps, { models: folder("asset-voxel-env/models"), sheets: folder("asset-voxel-env/sheets") });
  const src = { graph: buildGraph(files), files, assets: assetsOf([]), places };
  const mushroom = buildCard(src, "harvest:VoxFlower/vox_mushroom*")!.biomes!;
  assertEquals(mushroom.rows.length, 3);
  assert(mushroom.rows.every((r) => r.spread!.tags.length > 0));
  const wood = buildCard(src, "item:wood")!.biomes!;
  assert(wood.elsewhere.length >= 3 && wood.elsewhere.every((e) => !e.spread.none));
  assert(buildCard(src, "item:selenite")!.biomes!.elsewhere[0].spread.tags.length > 0);
});
