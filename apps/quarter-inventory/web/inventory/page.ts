/** The inventories of the game, one tab each. */
import { h } from "../../../../libs/web/dom.ts";
import { itemList } from "../items/page.ts";
import type { Guide } from "../pages/guide.ts";
import type { Page } from "../pages/pages.ts";
import { inventoriesOf } from "./all.ts";
import { thingList } from "./sheet.ts";

export const inventoriesPage = (g: Guide): Page => ({
  id: "inventaires",
  name: "Inventaires",
  head: () => [h("h1", {}, "Inventaires"), h("p", { class: "lead" }, "Ce qu’il y a dans le jeu. Clique sur une fiche pour le détail.")],
  tabs: [
    { id: "objets", name: "Objets", body: () => itemList(g) },
    { id: "sons", name: "Sons et musiques", body: () => thingList(g, inventoriesOf(g).sons, ["son", "sons"]) },
    { id: "etres", name: "Êtres et véhicules", body: () => thingList(g, inventoriesOf(g).etres, ["fiche", "fiches"]) },
    { id: "nature", name: "Nature et décor", body: () => thingList(g, inventoriesOf(g).nature, ["fiche", "fiches"]) },
  ],
});
