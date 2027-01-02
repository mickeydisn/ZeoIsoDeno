import { iconUrl } from "../../../../libs/web/itemIcons.ts";
/** Les icônes et les couleurs des objets, les mêmes que dans le jeu. */
export { colorOf, COLORS, iconUrl } from "../../../../libs/web/itemIcons.ts";

/** Une image d'icône (carrée) à mettre à côté d'un nom. */
export function iconImg(id: string, size = 28): HTMLImageElement {
  const img = document.createElement("img");
  img.src = iconUrl(id);
  img.width = img.height = size;
  img.alt = "";
  img.className = "item-icon";
  return img;
}
