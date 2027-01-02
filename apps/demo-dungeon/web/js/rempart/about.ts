/** What the menus say of « Le Rempart ». Pure data. */
import { FACES } from "../meta/faces.ts";
import type { SideAbout } from "../others/types.ts";

export const REMPART: SideAbout = {
  id: "rempart", name: FACES.rempart.name, says: "Creuse le minerai, tiens tes mines contre la horde", sign: FACES.rempart.glyph,
  how: [
    ["hammer", "Pose une mine sur un gisement, et mène son minerai à la Sortie. Plus tard il en faut 2, puis 3 à la fois : une Réunion fait une voie de deux", "#ffc94a"],
    ["shield", "Les monstres visent tes mines. Le chemin rouge montre par où ils passeront ; il change à chaque mine et à chaque mur", "#ff6b5a"],
    ["arrow", "Les ressources sortent sans fin de la Porte. Mène-les jusqu’à tes tourelles avec des voies, comme à la Fonderie", "#ffc94a"],
    ["arrow", "Les viaducs déjà posés sont gratuits : amène ta voie devant une flèche verte et elle les prend d’un coup. Tes voies peuvent aussi passer dessous", "#8fe36a"],
    ["hammer", "« Modèles de voie » : des morceaux tout faits. Choisis, tourne, touche la carte, puis « Poser ». « Copier sur la carte » garde les tiens, pour les trois jeux de voies", "#7dffb0"],
    ["bow", "Pose une tourelle au bord du chemin rouge des monstres. Son cercle montre sa portée", "#ffe08a"],
    ["split", "Une voie pour plusieurs tourelles : pose un Partage ou un Tri où tu veux, sur la carte, sur une voie ou à son bout. Une voie peut rester ouverte, tu la relies plus tard", "#43c7ff"],
    ["shield", "Un mur barre la route : ils font le tour, ou le cassent si le détour est trop long. Règle sa longueur : chaque bloc demande un sac de pierres par minute", "#e9dfc6"],
    ["star", "Tes tourelles ont des munitions ? Prends la vague. La gagner débloque tourelles, machines et pièces de voie", "#ffe27a"],
  ],
  ready: true,
};
