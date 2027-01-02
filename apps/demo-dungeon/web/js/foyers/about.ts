/** What the menus say of « Les Foyers ». Pure data. */
import type { SideAbout } from "../others/types.ts";

export const FOYERS: SideAbout = {
  id: "foyers", name: "Les Foyers", says: "Un seul train pour livrer toute la ville", sign: "house",
  how: [
    ["arrow", "Une seule voie, de l’Entrée à la Sortie. Tu la traces à la main, comme tu veux : elle peut rester ouverte, et tu peux poser des morceaux ailleurs pour les raccorder", "#ffc94a"],
    ["hammer", "« Modèles de voie » : des morceaux tout faits. Choisis, tourne, touche la carte, puis « Poser ». « Copier sur la carte » garde les tiens, pour les trois jeux de voies", "#7dffb0"],
    ["split", "L’ordre compte : charge ⬆ avant de déposer ⬇, et pas plus de 3 choses à bord. Chaque commande ajoute des livraisons au même tour", "#43c7ff"],
    ["shield", "Le chaud 🔥 doit arriver vite, le fragile 🥚 ne supporte aucune figure, l’équipe 🎢 en veut 2", "#ff6a5d"],
    ["star", "Les attractions 🎢 sont déjà posées et ne bougent pas. Elles montent, tournent et reviennent : entre par la flèche verte : le train les traverse, pour plus de frissons. Les commandes en demandent de plus en plus", "#ff9ad0"],
    ["house", "Passe près des toits pour allumer leurs lampes. Un Quai sert de plus loin, mais freine le train ; tu en as peu", "#ffe08a"],
    ["flag", "Chaque bâtiment a une exigence, selon son deck : passer lentement, vite, haut, sans figure, avec un looping… Choisis sa livraison : sa zone est bleue, puis verte si c’est réussi, rouge sinon", "#8fe0ff"],
    ["star", "★ Tout livrer, ★★ assez de toits et d’exigences, ★★★ assez de frissons. Une commande servie apporte des figures et un quai", "#ffe27a"],
  ],
  ready: true,
};
