/** What the menus say of « Jusqu’à l’aube » (the game « horde »). Pure data. */
import type { SideAbout } from "../others/types.ts";

export const HORDE: SideAbout = {
  id: "horde", name: "Jusqu’à l’aube", says: "Ta ville contre la horde", sign: "flame", ready: true,
  how: [
    ["sword", "Marche, et tiens le bouton pour frapper", "#ffc94a"],
    ["house", "À chaque niveau, la ville fait pousser une bâtisse toute seule", "#ffb04a"],
    ["gem", "Près des bâtisses et du cœur, des bonus brillent : marche dessus (orage, onde, gel, aimant, soin, aura, furie)", "#6fe6ff"],
    ["bow", "Les tourelles se portent : « Poser » sur un chemin, « Reprendre » pour les déplacer. Détruite, une tourelle revient", "#ffe08a"],
    ["shield", "Les monstres viennent par les portes : garde le cœur", "#ff8a6a"],
    ["star", "Chaque boss tombé ouvre un nouveau paquet. Tiens jusqu’au jour", "#c79bff"],
  ],
};
