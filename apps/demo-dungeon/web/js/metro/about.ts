/** What the menus say of « Dernier métro », and what is found on the way. Pure data. */
import type { SideAbout } from "../others/types.ts";

export const METRO: SideAbout = {
  id: "metro", name: "Dernier métro", says: "Cours, la ville joue la musique", sign: "fast",
  how: [
    ["arrow", "Glisse à gauche ou à droite pour changer de rame, en haut ou tape l’écran pour sauter, en bas pour passer dessous", "#7de8ff"],
    ["sound", "Les flèches au sol tombent sur le temps : agis dessus en rythme pour un « Parfait »", "#ffd23c"],
    ["star", "Les pièces sont la mélodie. Prends-les, c’est toi qui la joues", "#ffe27a"],
    ["shield", "Un choc de côté te fait trébucher. Un second juste après, c’est fini", "#ff6a5d"],
  ],
  ready: true,
};
/** What is picked up on the way: its sign, its name, what it does. */
export const FINDS = { magnet: ["gem", "Aimant", "Ce qui se ramasse vient à toi."], shield: ["heart", "Cœur", "Un choc de plus ne termine pas la course."], lights: ["star", "Points doubles", "Les points comptent double."] } as const;
