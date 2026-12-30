/**
 * Puts the files of a map back into the stable writing of the map generator (`formatMapFiles`).
 *   deno run -A agent-tools/one-shot/generator-map/formatMap.ts <map folder name, e.g. bois-vallee>
 */
const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
const name = Deno.args[0];
if (!name) {
  console.log("usage: formatMap.ts <map folder name>");
  Deno.exit(1);
}
const { parseMapFiles, formatMapFiles } = await import(new URL(`file:///${root}/libs/engine/generator/map/conf.ts`).href);
const files: Record<string, string> = {}, d = `${root}/iso-config/generator-map/${name}`;
for (const k of ["world", "noise", "relief", "biomes", "items"]) files[k] = await Deno.readTextFile(`${d}/${k}.json`);
const r = parseMapFiles(files);
if (r.problems?.length) {
  console.log(r.problems);
  Deno.exit(1);
}
for (const [k, t] of Object.entries(formatMapFiles(r.conf))) await Deno.writeTextFile(`${d}/${k}.json`, t as string);
