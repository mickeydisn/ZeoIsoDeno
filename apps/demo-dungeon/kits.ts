import { quarterRecipe } from "@iso-engine/generator/building/grow/quarters/siteGraph.ts";
import { type Book, bookOf } from "./web/js/haul/book.ts";
import { HAUL_PLACES, type HaulId } from "./web/js/haul/places.ts";
import { FEAST_PLACES, type FeastId } from "./web/js/feast/places.ts";
import { type TownBook, townBook } from "./web/js/town/book.ts";
import { type TownId, TOWNS } from "./web/js/town/towns.ts";

/** The kits that draw the research quarters (iso-config/asset-voxel-building-kit/research*.json), in one answer. Only read. */
export async function researchKits(dir: string): Promise<Record<string, unknown>> {
  const names: string[] = [];
  for await (const { name } of Deno.readDir(dir)) if (/^research.*\.json$/.test(name)) names.push(name);
  return Object.fromEntries(await Promise.all(names.sort().map(async (n) => [n.slice(0, -5), JSON.parse(await Deno.readTextFile(`${dir}/${n}`))])));
}

const read = async (path: string) => JSON.parse(await Deno.readTextFile(path));
const itemIcons = (): Promise<Record<string, string>> => read(new URL("../../libs/web/itemIconsData.json", import.meta.url).pathname);
/** The kits that draw these quarters. */
async function kitsOf(quarters: readonly string[], dir: string): Promise<Record<string, unknown>> {
  const wanted = new Set<string>(), names: string[] = [];
  for (const q of quarters) for (const { kit3d } of Object.values(quarterRecipe(q).layers)) if (kit3d) wanted.add(kit3d.kit.replace(/_[a-z]$/, ""));
  // (a kit goes on in others of its name)
  for await (const { name } of Deno.readDir(dir)) if (name.endsWith(".json") && wanted.has(name.slice(0, -5).replace(/(_[a-z]|_top|_sign)+$/, ""))) names.push(name);
  return Object.fromEntries(await Promise.all(names.sort().map(async (n) => [n.slice(0, -5), await read(`${dir}/${n}`)])));
}
/** The files of the rules, age after age. */
async function rulesOf(dir: string): Promise<Record<string, never>> {
  const files: string[] = [];
  for await (const { name } of Deno.readDir(dir)) if (/^age\d+_.*\.json$/.test(name)) files.push(name);
  return Object.fromEntries(await Promise.all(files.sort().map(async (n) => [n.slice(0, -5), await read(`${dir}/${n}`)])));
}

/** What a map of « Livraison chrono » needs: the kits its two quarters are drawn with, and the recipes of the rules (iso-config/game-rules), with the pictures of what they use. Only read. */
export async function haulPack(id: HaulId, dir: string, rules: string): Promise<{ kits: Record<string, unknown>; book: Book }> {
  const { craft, store } = HAUL_PLACES[id], icons = await itemIcons();
  // of the items and the recipes only what is seen there
  const book = bookOf(Object.values(await rulesOf(rules))), own = Object.values(HAUL_PLACES[id].works).flat(), items = new Set(["coal", ...own.flatMap((w) => [...book.recipes[w].in, ...book.recipes[w].out].map((i) => i.id))]);
  return {
    kits: await kitsOf([craft, store], dir),
    book: { items: Object.fromEntries([...items].map((i) => [i, { ...book.items[i], icon: icons[i] }])), recipes: Object.fromEntries(own.map((w) => [w, book.recipes[w]])) },
  };
}
/** What a town of « Ma belle ville » needs: the kits of its quarter, and what the rules say of its blocks. Only read. */
export const townPack = async (id: TownId, dir: string, rules: string): Promise<{ kits: Record<string, unknown>; book: TownBook }> =>
  ({ kits: await kitsOf([TOWNS[id].from], dir), book: townBook(id, await rulesOf(rules), await itemIcons()) });
/** What a quarter of « La grande fête » needs: the kits that draw it. Only read. */
export const feastPack = async (id: FeastId, dir: string): Promise<{ kits: Record<string, unknown> }> => ({ kits: await kitsOf([FEAST_PLACES[id].from], dir) });
