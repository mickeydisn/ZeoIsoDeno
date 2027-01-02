import { quarterRecipe } from "@iso-engine/generator/building/grow/quarters/siteGraph.ts";
import { type Book, bookOf } from "./web/js/haul/book.ts";
import { HAUL_PLACES, type HaulId, isHaul } from "./web/js/haul/places.ts";
import { FEAST_PLACES, type FeastId } from "./web/js/feast/places.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { DECKS, quarterOf, quartersOf, withHosts } from "./web/js/decks/decks.ts";
import { isPlace } from "./web/js/decks/places.ts";
import type { DeckId } from "./web/js/decks/types.ts";
import { INSTRUMENTS, type Sounds } from "./web/js/metro/tones.ts";

/** The kits that draw the research quarters (iso-config/asset-voxel-building-kit/research*.json), in one answer. Only read. */
export async function researchKits(dir: string): Promise<Record<string, unknown>> {
  const names: string[] = [];
  for await (const { name } of Deno.readDir(dir)) if (/^research.*\.json$/.test(name)) names.push(name);
  return Object.fromEntries(await Promise.all(names.sort().map(async (n) => [n.slice(0, -5), JSON.parse(await Deno.readTextFile(`${dir}/${n}`))])));
}

const read = async (path: string) => JSON.parse(await Deno.readTextFile(path));
/** The six instruments of « Dernier métro », in one answer. Only read. */
export async function metroSounds(dir: string): Promise<Sounds> {
  return Object.fromEntries(await Promise.all(INSTRUMENTS.map(async (n) => [n, await read(`${dir}/${n}.json`)]))) as Sounds;
}
const itemIcons = (): Promise<Record<string, string>> => read(new URL("../../libs/web/itemIconsData.json", import.meta.url).pathname);
/** The kits that draw these quarters. */
async function kitsOf(quarters: readonly string[], dir: string, keeps: (quarter: string, layer: string) => boolean = () => true): Promise<Record<string, unknown>> {
  const wanted = new Set<string>(), names: string[] = [];
  for (const q of quarters) for (const [layer, { kit3d }] of Object.entries(quarterRecipe(q).layers)) if (kit3d && keeps(q, layer)) wanted.add(kit3d.kit.replace(/_[a-z]$/, ""));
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
/** What « La Fonderie » needs besides the kits of its arena: all the recipes of the rules, with the pictures of what they use. Only read. */
export async function foundryPack(rules: string): Promise<{ book: Book }> {
  const book = bookOf(Object.values(await rulesOf(rules))), icons = await itemIcons();
  // (the roots: a good of « La Grande Carte » that no recipe uses)
  const used = new Set(["root", ...Object.values(book.recipes).flatMap((r) => [...r.in, ...r.out].map((i) => i.id))]);
  return { book: { recipes: book.recipes, items: Object.fromEntries([...used].map((i) => [i, { name: book.items[i]?.name ?? i, color: book.items[i]?.color ?? "#b9a98a", icon: icons[i] }])) } };
}
/** What a quarter of « La grande fête » needs: the kits that draw it. Only read. */
export const feastPack = async (id: FeastId, dir: string): Promise<{ kits: Record<string, unknown> }> => ({ kits: await kitsOf([FEAST_PLACES[id].from], dir) });
/** What one deck brings to an arena: the kits of its pieces, of what they stand on, of the ground and of the court; of the deliveries, the recipes too. Only read. */
export async function deckPack(id: DeckId, dir: string, rules?: string): Promise<{ kits: Record<string, unknown>; book?: Book }> {
  const own = new Set(DECKS[id].pieces.flatMap((p) => withHosts(quarterOf(id, p.target), [p.target]).map((k) => `${quarterOf(id, p.target)} ${k}`)));
  return {
    kits: await kitsOf(quartersOf(id).filter((q) => !isPlace(q)), dir, (q, layer) => {
      const { kinds, courts } = QUARTERS[q].family;
      return !Object.hasOwn(kinds, layer) || layer === courts[QUARTERS[q].age] || own.has(`${q} ${layer}`);
    }),
    // « La Grande Arène » makes its orders with the recipes of the rules
    ...(rules && isHaul(id) ? { book: bookOf(Object.values(await rulesOf(rules))) } : {}),
  };
}
