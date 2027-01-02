/** The effects of a potion and their settings, said in French: the shared list of actions only has names for a developer. */
const EFFECTS: Record<string, string> = {
  setBlocked: "Bloquer une case",
  setBlockedSquare: "Bloquer un carré",
  setFrise: "Frise sur une case",
  setFriseSquare: "Frise sur un carré",
  clearAll: "Tout effacer, une case",
  clearAllSquare: "Tout effacer, un carré",
  itemAddKey: "Poser un objet",
  itemForceKey: "Remplacer les objets",
  clearItem: "Enlever les objets, une case",
  clearItemSquare: "Enlever les objets, un carré",
  clearLvl: "Hauteur d'origine, une case",
  clearLvlSquare: "Hauteur d'origine, un carré",
  lvlSet: "Choisir la hauteur",
  lvlSetShape: "Choisir la hauteur, un carré",
  lvlSetLine: "Choisir la hauteur, une ligne",
  lvlByStep: "Faire des marches",
  lvlUp: "Monter le sol",
  lvlUpSquare: "Monter le sol, un carré",
  lvlFlatSquare: "Aplatir",
  lvlAvgSquare: "Adoucir le sol",
  lvlRampShape: "Faire une rampe",
  lvlSmoothBorder: "Adoucir les bords",
  lvlGradientShape: "Faire une colline",
  color: "Colorer une case",
  colorSquare: "Colorer un carré",
  colorLine: "Colorer une ligne",
  clearColor: "Enlever la couleur, une case",
  clearColorSquare: "Enlever la couleur, un carré",
  colorNoise: "Tacher une case",
  colorNoiseShape: "Tacher un carré",
  colorNoiseLine: "Tacher une ligne",
  colorSmoothShape: "Adoucir les couleurs",
  colorGradientShape: "Dégradé de couleurs",
  temporaryItemsForceKey: "Montrer un objet un moment",
};
const FIELDS: Record<string, string> = {
  isBlock: "Bloqué",
  isFrise: "Avec la frise",
  size: "Largeur (cases)",
  assetKey: "Nom de l'objet",
  h: "Plus haut ou plus bas",
  lvl: "Hauteur",
  fromLvl: "Hauteur au départ",
  toLvl: "Hauteur à la fin",
  avgRadius: "Distance adoucie",
  color: "Couleur",
  noiseAmp: "Force des taches",
  noisyAlpha: "Taches transparentes",
  smoothRadius: "Distance adoucie",
  strength: "Force",
  fromColor: "Couleur au milieu",
  toColor: "Couleur au bord",
};

export const effectName = (key: string): string => EFFECTS[key] ?? "Effet";
export const fieldName = (key: string): string => FIELDS[key] ?? "Réglage";

/** The settings of an effect in a few words: "Largeur (cases) 3, Bloqué oui"; a colour is a colour, not three numbers. */
export const settingsText = (config: Record<string, unknown>): string =>
  Object.entries(config).map(([key, v]) => `${fieldName(key)} ${v === true ? "oui" : v === false ? "non" : Array.isArray(v) ? "choisie" : v === "" ? "à choisir" : v}`).join(", ");
