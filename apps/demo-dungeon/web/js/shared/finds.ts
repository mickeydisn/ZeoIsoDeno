/**
 * What one picks up on the ground in a mission or on a delivery: the same names and the same words as in the other games, so
 * that a thing learnt in one is known in the next. Which ones lie where is said by each place. Pure data.
 */
export type FindId = "boots" | "felt" | "coat" | "chance" | "hourglass" | "heart" | "back" | "jammer";
export interface Find {
  name: string;
  says: string;
  /** Seconds it holds; 0: all at once, or until it is used. */
  lasts: number;
  color: string;
}
export const FINDS: Record<FindId, Find> = {
  boots: { name: "Bottes légères", says: "Tu cours plus vite", lasts: 15, color: "#ffe14d" },
  felt: { name: "Pas feutrés", says: "Tes pas ne font plus de bruit", lasts: 20, color: "#5ab4ff" },
  coat: { name: "Manteau gris", says: "On met bien plus de temps à te voir", lasts: 20, color: "#c9ced6" },
  chance: { name: "Seconde chance", says: "Une vie de plus", lasts: 0, color: "#ff6a8a" },
  hourglass: { name: "Sablier", says: "+12 secondes", lasts: 0, color: "#ffb04a" },
  heart: { name: "Cœur", says: "Le prochain coup ne te fait rien lâcher", lasts: 0, color: "#ff4d63" },
  back: { name: "Dos solide", says: "Les colis ne te ralentissent plus", lasts: 20, color: "#b98d4e" },
  jammer: { name: "Brouilleur", says: "Les jets et les projecteurs s’éteignent", lasts: 12, color: "#b06cff" },
};
/** Faster by so much with the boots; seconds the hourglass gives. */
export const BOOTS = 1.3, SAND = 12;
export const holding = (): Record<FindId, number> => ({ boots: 0, felt: 0, coat: 0, chance: 0, hourglass: 0, heart: 0, back: 0, jammer: 0 });
