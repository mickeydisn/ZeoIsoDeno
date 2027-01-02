/** What is found in the quarters while they burn: each has two to four kinds of its own. Pure data. */
import { BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { SIGNS } from "../shared/signs.ts";

export type GiftId = "rain" | "coat" | "tank" | "calm" | "helper" | "boots" | "bell" | "bomb" | "jet" | "foam" | "freeze" | "shield";
export interface GiftKind {
  /** By the age of the quarter, when it has a name of its own there. */
  name: string;
  names?: Record<number, string>;
  says: string;
  /** Seconds it holds; 0: all at once. */
  holds: number;
  color: string;
  /** Its picture, seven by seven. */
  sign: string[];
}
export const GIFTS: Record<GiftId, GiftKind> = {
  rain: { name: "Pluie", names: { 1: "Danse de la pluie" }, says: "il pleut sur tout le quartier", holds: 9, color: "#5aa8ff", sign: ["..###..", ".#####.", "#######", ".......", ".#.#.#.", "#.#.#..", ".#.#.#."] },
  coat: { name: "Intouchable", says: "la chaleur ne te touche plus", holds: 15, color: "#ff9a4d", sign: ["##...##", "#######", ".#####.", ".#####.", ".#####.", ".#####.", ".##.##."] },
  tank: { name: "Grande cuve", names: { 1: "Grande outre", 7: "Double réservoir" }, says: "ton réservoir double", holds: 0, color: "#38d6d0", sign: [".#####.", "#######", "#.....#", "#######", "#######", "#######", ".#####."] },
  calm: { name: "Accalmie", says: "le vent tombe", holds: 25, color: "#dfe8ef", sign: ["....##.", "......#", "######.", ".......", "#####..", ".....#.", "...##.."] },
  helper: { name: "Chaîne de seaux", names: { 6: "Arroseur automatique", 7: "Drone citerne" }, says: "de l’aide éteint le feu le plus proche", holds: 16, color: "#8dff9a", sign: ["#.....#", ".#...#.", "..###..", "..###..", "..###..", ".#...#.", "#.....#"] },
  boots: { name: "Bottes légères", says: "tu cours plus vite", holds: 15, color: "#ffe14d", sign: ["..###..", "..###..", "..###..", "..####.", "..#####", "#######", "#######"] },
  bell: { name: "Cloche du beffroi", names: { 5: "Sirène" }, says: "tout le monde sort et court à la porte", holds: 0, color: "#ffc94a", sign: ["...#...", "..###..", ".#####.", ".#####.", ".#####.", "#######", "...#..."] },
  bomb: { name: "Tonneau d’eau", names: { 5: "Château d’eau", 6: "Hydravion" }, says: "tombe sur le plus gros feu", holds: 0, color: "#3f8cff", sign: ["...#...", "..###..", "..###..", ".#####.", "#######", "#######", ".#####."] },
  jet: { name: "Seringue à feu", names: { 5: "Pompe à vapeur" }, says: "ton jet va plus loin et frappe plus fort", holds: 15, color: "#bfe6ff", sign: ["......#", "....##.", "#####..", "#######", "#####..", "....##.", "......#"] },
  foam: { name: "Mousse", says: "ce qu’elle couvre ne brûle plus, même sous tension", holds: 15, color: "#ffffff", sign: [".##.##.", "#######", "#######", ".#####.", "#######", "#######", ".##.##."] },
  // (never found: a house that is saved gives it, as in « La Grande Arène »)
  shield: { name: "Intouchable", says: "la chaleur ne te touche plus", holds: 6, color: BOOSTS.armor, sign: ["#######", "#######", "#######", "#######", ".#####.", "..###..", "...#..."] },
  freeze: { name: "Gel", says: "le feu et les comptes à rebours s’arrêtent", holds: 9, color: "#9fe8ff", sign: ["#..#..#", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "#..#..#"] },
};
// (what other games have too looks the same everywhere)
for (const g of Object.values(GIFTS)) if (SIGNS[g.name]) Object.assign(g, { color: SIGNS[g.name].color, sign: [...SIGNS[g.name].rows] });
export const giftName = (id: GiftId, age: number): string => GIFTS[id].names?.[age] ?? GIFTS[id].name;
