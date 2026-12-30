/**
 * Writes the JSON files of the buildings the player can place (the data lives in `placeableData.ts`).
 *   deno run -A agent-tools/archive/a-trier/writeConfigs.ts
 * It writes `agent-tools/to-sort/batiments-posables/{buildings,looks,kits}/<name>.json`.
 */
const root = decodeURIComponent(new URL("../../..//", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
const { PLACEABLE_DATA } = await import(new URL(`file:///${root}/libs/engine/generator/voxelBuilding/placeable/placeableData.ts`).href);
for (const part of ["buildings", "looks", "kits"] as const) {
  const dir = `${root}/agent-tools/to-sort/batiments-posables/${part}`;
  await Deno.mkdir(dir, { recursive: true });
  for (const [name, conf] of Object.entries(PLACEABLE_DATA[part])) await Deno.writeTextFile(`${dir}/${name}.json`, JSON.stringify(conf, null, 2) + "\n");
}
