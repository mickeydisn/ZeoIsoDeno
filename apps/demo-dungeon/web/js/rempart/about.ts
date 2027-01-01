/** What the menus say of « Le Rempart ». Pure data. */
import { FACES } from "../meta/faces.ts";
import type { SideAbout } from "../others/types.ts";

export const REMPART: SideAbout = {
  id: "rempart", name: FACES.rempart.name, says: "Tiens ta ville contre la horde", sign: FACES.rempart.glyph,
  how: [
    ["arrow", "Les ressources sortent sans fin de la Porte. Mène-les jusqu’à tes tourelles avec des voies, comme à la Fonderie", "#ffc94a"],
    ["bow", "Pose une tourelle au bord du chemin rouge des monstres. Son cercle montre sa portée", "#ffe08a"],
    ["split", "Une voie pour plusieurs tourelles : en la construisant, coupe-la avec une machine. Le Partage ouvre 2 sorties", "#43c7ff"],
    ["star", "Tes tourelles ont des munitions ? Prends la vague. La gagner débloque tourelles, machines et pièces de voie", "#ffe27a"],
  ],
  ready: true,
};
