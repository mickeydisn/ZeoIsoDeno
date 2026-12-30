/** The dungeons, one an age: drawn and shown here only, not in the rules, so not in the game yet. */
import { h } from "../../../../libs/web/dom.ts";
import { DUNGEONS, type DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { dungeonPicture } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { dungeonAssets } from "../blocks/assets.ts";
import { ageColor, badge, quiet, type Row, table } from "./ui.ts";

const SEED = 3;
/** Width the picture is drawn at, px; the cell only scales it down. */
const DRAWN = 1800;
/** Widest a dungeon is shown, CSS px: as the outposts. */
const WIDE = 340;
const made = new Map<DungeonId, { url: string; w: number; h: number; size: string; gates: number }>();

const HEAD = ["", "Nom", "Âge", "Description", "Entrées", "État"];

/** One dungeon as a row; its picture is made once, after the page is shown, and a click downloads it whole. */
function dungeonRow(id: DungeonId): Row {
  const def = DUNGEONS[id];
  const pic = h("span", { title: def.name }, quiet("Dessin en cours…")), size = h("small", {}, `${def.w} × ${def.h} cases`), gates = h("span", {}, "—");
  const show = () => {
    const m = made.get(id)!, k = Math.min(1, WIDE / m.w);
    pic.replaceChildren(h("a", { href: m.url, attrs: { download: `donjon-age${def.age}.png` }, title: "Télécharger l’image en grand" }, h("img", { src: m.url, alt: def.name, width: Math.round(m.w * k), height: Math.round(m.h * k) })));
    size.textContent = m.size;
    gates.textContent = `${m.gates} porte${m.gates > 1 ? "s" : ""}`;
  };
  if (made.has(id)) show();
  else {
    setTimeout(() => {
      if (!made.has(id)) {
        const { raster: { width, height, data }, w, h: deep, gates } = dungeonPicture(id, SEED, DRAWN);
        const canvas = h("canvas", { width, height });
        canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
        made.set(id, { url: canvas.toDataURL(), w: width, h: height, size: `${w} × ${deep} cases`, gates });
      }
      show();
    }, 30);
  }
  return { age: def.age, cells: [[pic], [h("b", {}, def.name), size], [badge(def.age)], [def.text], [gates], [h("b", {}, "Pas encore dans le jeu")]] };
}

/** The last word of the last age: the seven as one city, a picture made once by agent-tools/pictures/dungeonCity.ts. */
export function finale(): Node[] {
  return [
    h("h2", {}, "La Cité des sept âges"),
    h("p", {}, "Les sept donjons réunis en une seule ville : on entre par la rue du sud, on commence au cœur, et chaque porte ouvre sur l’âge suivant."),
    h("a", { href: "./donjons-cite.png", attrs: { download: "cite-des-sept-ages.png" }, title: "Télécharger l’image en grand" }, h("img", { src: "./donjons-cite.png", alt: "La Cité des sept âges", attrs: { loading: "lazy" }, style: { width: "100%", height: "auto" } })),
  ];
}

/* ------------------------------------------------- the pieces */

/** The dungeons of an age, then their pieces: what the page of that age shows. */
export function dungeonsAt(age: number): Node[] {
  const ids = (Object.keys(DUNGEONS) as DungeonId[]).filter((id) => DUNGEONS[id].age === age);
  return ids.length ? [h("section", { class: "quarter" }, h("h3", {}, "Donjon"), h("p", {}, "Il ne rapporte rien. Clique sur un bloc pour le voir en détail."), table(HEAD, ids.map(dungeonRow), "blocks"), ...ids.map(dungeonAssets))] : [];
}
