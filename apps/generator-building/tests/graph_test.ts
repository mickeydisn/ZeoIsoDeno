/** The config graph on the real configs: a building reads the asset configs whose labels it draws. */
import { assert, assertEquals } from "@std/assert";
import type { ConfigDomainId } from "@iso-engine/config/pipeline.ts";
import type { GraphEntry } from "@iso-engine/config/relations.ts";
import { configGraph } from "@iso-engine/registry/configGraph.ts";

const root = new URL("../../../iso-config/", import.meta.url);
function readDomain(domain: ConfigDomainId): GraphEntry[] {
  const dir = new URL(`${domain}/`, root);
  return [...Deno.readDirSync(dir)].filter((e) => e.isFile && e.name.endsWith(".json")).map((e) => ({
    domain,
    name: e.name.slice(0, -5),
    value: JSON.parse(Deno.readTextFileSync(new URL(e.name, dir))),
  }));
}
// The real buildings, and the old ones kept for the tests (house_a, manor_a, …).
const fixtures = new URL("../../../libs/engine/generator/building/tests/fixtures/", import.meta.url);
const buildings = [
  ...readDomain("generator-building"),
  ...[...Deno.readDirSync(fixtures)].filter((e) => e.name.endsWith(".json")).map((e) => ({
    domain: "generator-building" as ConfigDomainId,
    name: e.name.slice(0, -5),
    value: JSON.parse(Deno.readTextFileSync(new URL(e.name, fixtures))),
  })),
];
const assets = readDomain("asset-manager");

Deno.test("config graph: house_a reads Town1, Town1 is read by house_a", () => {
  const g = configGraph([...assets, ...buildings]);
  assert(g.reads.get("generator-building/house_a")!.has("asset-manager/Town1"));
  assert(g.downstream("asset-manager/Town1").includes("generator-building/house_a"));
  // A building that draws nothing reads no asset config.
  assertEquals([...g.reads.get("generator-building/_preset-ground")!], []);
});

Deno.test("config graph: a building with a label found nowhere reads every asset config", () => {
  const b: GraphEntry = { domain: "generator-building", name: "b", value: { listFaceKey: [{ name: "a", variants: [{ weight: 1, assets: [{ key: "nope" }] }] }] } };
  const g = configGraph([...assets, b]);
  // Every one but the Voxel Building's exports (src in voxel-building/), which read the buildings.
  const own = assets.filter((a) => !String((a.value as { src?: string }).src ?? "").startsWith("voxel-building/"));
  assertEquals(g.reads.get("generator-building/b")!.size, own.length);
});
