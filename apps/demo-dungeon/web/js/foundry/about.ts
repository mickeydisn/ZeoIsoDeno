/** What the menus say of « La Fonderie ». Pure data. */
import { FACES } from "../meta/faces.ts";
import type { SideAbout } from "../others/types.ts";

export const FOUNDRY: SideAbout = {
  id: "foundry", name: FACES.foundry.name, says: "Tes arènes deviennent des usines", sign: FACES.foundry.glyph,
  how: [
    ["arrow", "Les commandes se suivent : de la Porte d’entrée, par les ateliers, jusqu’à la Sortie. Chaque ligne est une voie à créer", "#ffc94a"],
    ["hammer", "Sur la voie : choisis une pièce à gauche, « Construire » à droite. La croix tourne, avance, recule", "#7de8ff"],
    ["hammer", "« Modèles de voie » : des morceaux tout faits. Choisis, tourne, touche la carte, puis « Poser ». « Copier sur la carte » garde les tiens, pour les trois jeux de voies", "#7dffb0"],
    ["shield", "Chaque porte veut un colis précis, et parfois un Frisson, une Force ou une Nausée. Tes decks changent les bâtiments et les produits", "#ff6a5d"],
    ["star", "★ Sers la commande. ★★ Colis excités : chutes, vrilles, loopings. Vert : la voie convient ; rouge : non", "#ffe27a"],
  ],
  ready: true,
};
