/** What the menus say of « Les Foyers ». Pure data. */
import type { SideAbout } from "../others/types.ts";

export const FOYERS: SideAbout = {
  id: "foyers", name: "Les Foyers", says: "Le manège qui fait vivre le quartier", sign: "house",
  how: [
    ["arrow", "Les commandes se suivent : chacune demande des bâtiments à passer et des sensations. Une seule voie, de la porte d’entrée à la porte de sortie", "#ffc94a"],
    ["hammer", "Sur la voie : choisis une pièce à gauche, « Construire » à droite. La croix tourne, avance, recule", "#7de8ff"],
    ["shield", "Le dernier wagon livre ce que le quartier prend (repas à la cantine, fioles à l’étude) et charge aux champs ce qu’il rend", "#ff6a5d"],
    ["star", "★ Sers la commande, ★★ et ★★★ avec plus de frissons. Servie, elle apporte de nouvelles figures", "#ffe27a"],
  ],
  ready: true,
};
