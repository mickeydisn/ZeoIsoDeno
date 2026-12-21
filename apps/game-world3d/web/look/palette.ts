/**
 * La palette du décor (lot E) : TOUTES les couleurs et réglages du sol, des
 * routes, de l'eau, de la végétation, du ciel et de la lumière sont ici.
 * Style : aquarelle, fin d'après-midi dorée. On change un nombre, on recharge
 * la page : c'est tout.
 *
 * Les couleurs sont des nombres hexadécimaux 0xRRGGBB, comme à l'écran (pas de
 * conversion de three r128). La lumière les multiplie : elles paraissent un peu
 * plus claires ou plus sombres que ce qui est écrit.
 * On garde le jaune en réserve : un autre passage (teinte finale) ajoute déjà
 * une touche dorée par-dessus.
 */

export const PALETTE = {
  /** Herbe : taches douces sauge / olive, un peu d'ocre et de terre. */
  grass: {
    sauge: 0x7f9a66,
    olive: 0x92993f,
    ocre: 0xb09a56,
    terre: 0x8a6c48,
    /** Luminosité moyenne des biomes verts : sert à garder les forêts plus sombres que les prés. */
    refLight: 0.5,
  },

  /** Routes : pavés clairs avec joints, bord de terre. */
  road: {
    stone: 0xb9ae98,
    mortar: 0x6f665a,
    earth: 0x8b7556,
  },

  /** Eau et rivières : bleu-vert profond, reflets doux, liseré clair à la rive. */
  water: {
    shallow: 0x4d8f8c,
    deep: 0x1d4a5a,
    foam: 0xdce9de,
    /** Couleur du ciel reflété près de l'horizon. */
    sky: 0xb6c9d6,
  },

  /** Végétation. Les arbres sont repeints dans le shader (flora.ts), à partir de ces valeurs. */
  tree: {
    /** Teinte des feuilles (degrés, 60 = jaune, 120 = vert franc) : plus bas = plus olive. */
    leafHue: 82,
    /** Saturation des feuilles (0 gris, 1 vif). */
    leafSat: 0.34,
    /** Clarté des feuilles = clarté d'origine × ce facteur (plus petit = plus sourd). */
    leafLight: 0.62,
    /** Tronc : brun gris. Teinte (degrés), saturation, clarté × facteur. */
    barkHue: 27,
    barkSat: 0.2,
    barkLight: 0.66,
    /** Dégradé du feuillage : facteur de clarté à la base et au sommet, et décalage de teinte vers le chaud au sommet (degrés). */
    baseDark: 0.7,
    topLight: 1.15,
    topWarm: 10,
    /** Normales adoucies : 0 = facettes, 1 = boule lisse (le nombre de triangles ne change pas). */
    soften: 0.6,
    /** Vert du vieux cône (objet sans modèle). */
    cone: 0x4f6b3a,
  },

  /** Ciel : horizon (= couleur du brouillard), milieu, zénith, lueur du soleil, nuages. */
  sky: {
    horizon: 0xe2d0aa,
    mid: 0xc4cdc6,
    zenith: 0x7f98b0,
    sunGlow: 0xffd9a0,
    cloudLit: 0xfff1d6,
    cloudShade: 0x9ea6b8,
    /** Part de ciel couverte par les nuages (0 = aucun, 1 = tout). */
    cloudCover: 0.42,
  },

  /** Brouillard : début et fin, en part de la taille du monde (0,1 = 10 %). */
  haze: {
    near: 0.1,
    far: 0.85,
  },

  /** Brume des montagnes (petits nuages doux). */
  mist: 0xe9e4d8,

  /** Lumière : soleil bas et chaud, ciel bleuté, sol du ciel chaud (plus de vert foncé). */
  light: {
    sun: 0xffd6a0,
    sunIntensity: 1.0,
    sunIntensityNoShadow: 0.7,
    skyColor: 0xc3d3e8,
    groundColor: 0x9a8a70,
    skyIntensity: 0.8,
    skyIntensityNoShadow: 0.95,
    /** Le curseur « hauteur du soleil » de la page est multiplié par ce facteur : 0,7 = soleil plus bas, ombres plus longues. */
    sunHeightFactor: 0.7,
  },

  /** Dalle de terre sous le monde : proche de l'herbe, pour ne pas sauter aux yeux. */
  base: 0x7d8657,
};

/** Reconnaître une case de route dans les couleurs écrites par city.ts : gris sombres (64,64,64), (46,46,46), (50,50,64), (50,64,50). */
export function isRoadColor(r: number, g: number, b: number): boolean {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx <= 72 && mn >= 40 && mx - mn <= 20;
}
