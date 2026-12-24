/** Why a canal is refused (canal.ts), and the words the player reads. */
export type CanalRefused =
  | "canal_nothing" | "canal_dry" | "canal_apart" | "canal_built" | "canal_town" | "canal_rock" | "canal_deep" | "canal_low"
  | "canal_fall" | "canal_line" | "canal_edge" | "canal_arch";

/** The words of the player (a text of the rules with the same code wins). */
export const CANAL_TEXTS: Record<CanalRefused | "canal_age" | "canal_wide", string> = {
  canal_nothing: "Il n'y a rien à creuser ici.",
  canal_dry: "Un canal part de l'eau : commence au bord d'une rivière, d'un lac ou d'un autre canal.",
  canal_apart: "L'eau n'arrive pas jusque-là : trace le canal d'un seul trait.",
  canal_built: "Un bâtiment est sur le passage du canal.",
  canal_town: "Un canal ne passe pas dans un village.",
  canal_rock: "Un rocher barre le canal : casse-le ou fais le tour.",
  canal_deep: "Le terrain est trop haut : on creuse de {n} niveaux au plus.",
  canal_low: "Le terrain est plus bas que l'eau : elle déborderait.",
  canal_fall: "Ces deux eaux ne sont pas à la même hauteur.",
  canal_line: "Croise le chemin ou les rails bien droit, loin des virages et des pentes.",
  canal_edge: "Trop près d'un bâtiment : l'eau abîmerait ses murs.",
  canal_arch: "Sous le viaduc, l'eau passe seulement par l'arche du milieu, sur une case de large.",
  canal_age: "On creuse des canaux à partir de l'âge {age}.",
  canal_wide: "Un canal plus large qu'une case se creuse à partir de l'âge {age}.",
};
