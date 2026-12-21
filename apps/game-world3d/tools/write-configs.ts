/**
 * Writes the JSON files of the buildings the player can place (the data lives in `web/placeableData.ts`).
 *   deno run -A apps/game-world3d/tools/write-configs.ts
 * It writes `iso-config/batiments-posables/{buildings,looks,kits}/<name>.json`.
 * A test checks that these files stay the same as the data.
 */
const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
const { PLACEABLE_DATA } = await import(new URL(`file:///${root}/apps/game-world3d/web/placeableData.ts`).href);
for (const part of ["buildings", "looks", "kits"] as const) {
  const dir = `${root}/iso-config/batiments-posables/${part}`;
  await Deno.mkdir(dir, { recursive: true });
  for (const [name, conf] of Object.entries(PLACEABLE_DATA[part])) await Deno.writeTextFile(`${dir}/${name}.json`, JSON.stringify(conf, null, 2) + "\n");
}
