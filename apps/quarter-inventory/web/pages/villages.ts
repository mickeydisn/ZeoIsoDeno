/** The exchange buildings: the villages of the map the merchants go to, by age, as the rules place them. */
import { h } from "../../../../libs/web/dom.ts";
import type { OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { hasOutpost, outpostPicture, outpostStep } from "@iso-engine/generator/voxelBuilding/places/outpostSprite.ts";
import type { NeighbourDef, OutpostSpec } from "@iso-engine/game/types/world.ts";
import { outpostAssets } from "../blocks/assets.ts";
import type { Guide } from "./guide.ts";
import { sortIcon } from "./icons.ts";
import { SORTS } from "../blocks/inventory.ts";
import { PLANNED_OUTPOSTS } from "../blocks/plannedOutposts.ts";
import { price, quiet, type Row, small, table } from "./ui.ts";

const BIOMES: Record<string, string> = { marsh: "Marais", forest: "Forêt", mountain: "Montagne", coast: "Côte", desert: "Désert" };

/** Widest an outpost is shown, CSS px. */
const WIDE = 340;
const outposts = new Map<string, { url: string; w: number; h: number; tiles: string }>();

/** An outpost as the game stands it, made once, after the page is shown. */
function outpost(v: NeighbourDef, { seed, size }: OutpostSpec): { pic: HTMLElement; tiles: HTMLElement } {
  const step = outpostStep(v.id as OutpostPeople, size), id = `${v.id}:${seed}:${step}`;
  const pic = h("span", { title: v.name }), tiles = h("small", {}, `Étape ${step}`);
  const show = () => {
    const made = outposts.get(id)!;
    pic.replaceChildren(h("img", { src: made.url, alt: v.name, width: made.w, height: made.h }));
    tiles.textContent = `Étape ${step} · ${made.tiles} cases`;
  };
  if (outposts.has(id)) show();
  else {
    setTimeout(() => {
      if (!outposts.has(id)) {
        const { raster: { width, height, data }, w, h: deep } = outpostPicture(v.id, seed, step);
        const full = h("canvas", { width, height });
        full.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
        const k = Math.min(1, WIDE / width), out = h("canvas", { width: Math.round(width * k * 2), height: Math.round(height * k * 2) });
        out.getContext("2d")!.drawImage(full, 0, 0, out.width, out.height);
        outposts.set(id, { url: out.toDataURL(), w: Math.round(width * k), h: Math.round(height * k), tiles: `${w} × ${deep}` });
      }
      show();
    });
  }
  return { pic, tiles };
}

const HEAD = ["", "Nom", "Type de bloc", "Rôle", "Village", "Milieu", "Demande", "Donne"];

function villageRow(g: Guide, v: NeighbourDef): Row {
  const post = v.outpost && hasOutpost(v.id) ? outpost(v, v.outpost) : null;
  return {
    age: v.age,
    block: post ? `p:o:${v.id}:all` : undefined,
    cells: [
      [post?.pic ?? quiet("—")],
      post ? [h("b", {}, "Avant-poste"), post.tiles] : [h("b", {}, "Aucun bâtiment")],
      [h("span", { class: "sort", title: SORTS.lone.about }, sortIcon("lone"), SORTS.lone.name)],
      ["Bâtiment d’échange"],
      [h("b", {}, v.name), small(v.text), PLANNED_OUTPOSTS.includes(v) ? h("small", {}, h("b", {}, "Pas encore dans le jeu")) : null],
      [BIOMES[v.biome] ?? v.biome],
      [price(g, v.wants)],
      [price(g, v.gives)],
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
