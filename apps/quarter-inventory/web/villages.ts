/** The exchange buildings: the villages of the map the merchants go to, by age, as the rules place them. */
import { h } from "../../../libs/web/dom.ts";
import { villageLayout } from "@iso-engine/generator/building/villageLayout.ts";
import { hasOutpost, outpostPicture, outpostSize } from "@iso-engine/generator/voxelBuilding/outpostSprite.ts";
import type { NeighbourDef, VillageBuilding } from "@iso-engine/game/worldTypes.ts";
import { outpostAssets } from "./assets.ts";
import type { Guide } from "./guide.ts";
import { sortIcon } from "./icons.ts";
import { SORTS } from "./inventory.ts";
import { layoutPic } from "./pictures.ts";
import { PLANNED_OUTPOSTS } from "./plannedOutposts.ts";
import { ageColor, price, quiet, type Row, small, table } from "./ui.ts";

const BIOMES: Record<string, string> = { marsh: "Marais", forest: "Forêt", mountain: "Montagne", coast: "Côte", desert: "Désert" };

/** The names of the village configs a page has to load. */
export const villageConfigs = (neighbours: readonly NeighbourDef[]) => neighbours.flatMap((v) => v.buildings?.map((b) => b.config) ?? []);

/** One building of a village as it grows in the game: its picture, its name and its size in tiles. */
function building(g: Guide, spec: VillageBuilding, cls = "") {
  const cfg = g.configs.get(spec.config), tiles = cfg ? villageLayout(cfg, spec) : [], name = cfg?.name ?? spec.config;
  const span = (of: number[]) => Math.max(...of) - Math.min(...of) + 1;
  return {
    name,
    size: tiles.length ? `${span(tiles.map((t) => t.x))} × ${span(tiles.map((t) => t.y))}` : "—",
    pic: layoutPic(`village:${spec.config}:${spec.seed}:${spec.size}`, name, () => tiles, cls),
  };
}

/** Widest an outpost is shown, CSS px. */
const WIDE = 340;
const outposts = new Map<string, { url: string; w: number; h: number; tiles: string }>();

/** An outpost as the game stands it, made once, after the page is shown. */
function outpost(v: NeighbourDef, trade: VillageBuilding): { pic: HTMLElement; size: HTMLElement } {
  const size = outpostSize(trade.size), id = `${v.id}:${trade.seed}:${size}`;
  const pic = h("span", { title: v.name }), tiles = h("small", {}, `Taille ${size}`);
  const show = () => {
    const made = outposts.get(id)!;
    pic.replaceChildren(h("img", { src: made.url, alt: v.name, width: made.w, height: made.h }));
    tiles.textContent = `Taille ${size} · ${made.tiles} cases`;
  };
  if (outposts.has(id)) show();
  else {
    setTimeout(() => {
      if (!outposts.has(id)) {
        const { raster: { width, height, data }, w, h: deep } = outpostPicture(v.id, trade.seed, size);
        const full = h("canvas", { width, height });
        full.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
        const k = Math.min(1, WIDE / width), out = h("canvas", { width: Math.round(width * k * 2), height: Math.round(height * k * 2) });
        out.getContext("2d")!.drawImage(full, 0, 0, out.width, out.height);
        outposts.set(id, { url: out.toDataURL(), w: Math.round(width * k), h: Math.round(height * k), tiles: `${w} × ${deep}` });
      }
      show();
    });
  }
  return { pic, size: tiles };
}

const HEAD = ["", "Nom", "Type de bloc", "Rôle", "Village", "Milieu", "Demande", "Donne", "Maisons autour"];

function villageRow(g: Guide, v: NeighbourDef): Row {
  const trade = v.buildings?.find((b) => b.role === "trade"), post = trade && hasOutpost(v.id) ? outpost(v, trade) : null;
  // the outpost takes the place of the trading house and of the homes round it
  const main = trade && !post ? building(g, trade) : null, homes = post ? [] : v.buildings?.filter((b) => b.role !== "trade") ?? [];
  return {
    age: v.age,
    block: post ? `p:o:${v.id}:all` : undefined,
    cells: [
      [post?.pic ?? main?.pic ?? quiet("—")],
      post ? [h("b", {}, "Avant-poste"), post.size] : [h("b", {}, main?.name ?? "Aucun bâtiment"), main ? small(`${main.size} cases`) : null],
      [h("span", { class: "sort", title: SORTS.lone.about }, sortIcon("lone"), SORTS.lone.name)],
      ["Bâtiment d’échange"],
      [h("b", {}, v.name), small(v.text), PLANNED_OUTPOSTS.includes(v) ? h("small", {}, h("b", {}, "Pas encore dans le jeu")) : null],
      [BIOMES[v.biome] ?? v.biome],
      [price(g, v.wants)],
      [price(g, v.gives)],
      [homes.length ? h("span", { class: "asked" }, ...homes.map((b) => building(g, b, "mini").pic)) : quiet("—")],
    ],
  };
}

/** The villages of the rules and the planned ones; a planned village leaves once the rules have it. */
export function villagesOf(g: Guide): NeighbourDef[] {
  const real = g.rules.neighbours ?? [];
  return [...real, ...PLANNED_OUTPOSTS.filter((p) => !real.some((v) => v.id === p.id))];
}

/** The exchange buildings of an age, then their pieces: what the page of that age shows. */
export function villagesAt(g: Guide, age: number): Node[] {
  const mine = villagesOf(g).filter((v) => v.age === age);
  if (!mine.length) return [];
  return [h(
    "section",
    { class: "quarter", },
    h("h3", {}, "Bâtiments d’échange"),
    h("p", {}, "Clique sur un village ou sur une pièce pour le voir en détail."),
    table(HEAD, mine.map((v) => villageRow(g, v)), "blocks"),
    ...mine.flatMap((v) => hasOutpost(v.id) ? [h("h4", {}, `${v.name} : ses pièces`), outpostAssets(v.id, v.name)] : []),
  )];
}
