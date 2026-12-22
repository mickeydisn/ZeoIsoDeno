/**
 * Les paramètres du joueur : ce qu'on règle, les valeurs par défaut, la réparation d'un réglage abîmé,
 * les touches (et les doublons). Rien ici ne touche à la page ni au moteur : on peut le tester sans navigateur.
 * Les paramètres sont gardés dans le navigateur (`localStorage`), sous la clé SETTINGS_KEY.
 */

/** La partie de `localStorage` qu'on utilise (les tests donnent la leur). */
export interface SettingsStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SETTINGS_KEY = "zeoiso-reglages";
export const SETTINGS_VERSION = 1;

import { FPS_LIMITS, type FpsLimit } from "../pace.ts";

// ---------- la qualité ----------

export type Quality = "basse" | "moyenne" | "haute";
export const QUALITIES: readonly Quality[] = ["basse", "moyenne", "haute"];

/** Ce que le moteur sait régler, pour chaque qualité. */
export interface QualityPreset {
  /** Ombres du soleil : 0 = éteintes, sinon la taille de la carte d'ombre. */
  shadow: number;
  /** Creux assombris (occlusion) : force de 0 à 1 et portée en cases. */
  occlusion: number;
  occlusionReach: number;
  /** Netteté : nombre de pixels dessinés par pixel d'écran, au plus. */
  sharpness: number;
  /** Plantes : le nombre de triangles permis (plus c'est haut, plus on voit loin et fin). */
  plants: number;
}

export const PRESETS: Record<Quality, QualityPreset> = {
  basse: { shadow: 0, occlusion: 0, occlusionReach: 5, sharpness: 0.8, plants: 150_000 },
  moyenne: { shadow: 2048, occlusion: 0.6, occlusionReach: 5, sharpness: 1.5, plants: 300_000 },
  haute: { shadow: 4096, occlusion: 0.7, occlusionReach: 7, sharpness: 2, plants: 600_000 },
};

/** Une phrase simple pour dire ce que fait une qualité. */
export function describeQuality(q: Quality): string {
  const p = PRESETS[q];
  const ombres = p.shadow ? (p.shadow >= 4096 ? "ombres fines" : "ombres") : "sans ombres";
  const creux = p.occlusion ? "creux assombris" : "sans creux assombris";
  const net = p.sharpness >= 2 ? "image très nette" : p.sharpness >= 1.5 ? "image nette" : "image adoucie";
  const plantes = p.plants >= 600_000 ? "beaucoup de plantes" : p.plants >= 300_000 ? "plantes en nombre" : "moins de plantes";
  return `${ombres}, ${creux}, ${net}, ${plantes}`;
}

// ---------- les touches ----------

export interface ActionDef {
  id: string;
  label: string;
  /** La touche d'origine (le code de la touche, pas la lettre : Z d'un clavier français est KeyW). */
  code: string;
}

/** Ce que le joueur peut changer au clavier. Les touches d'origine sont celles que le jeu lit déjà. */
export const ACTIONS: readonly ActionDef[] = [
  { id: "avancer", label: "Avancer", code: "KeyW" },
  { id: "reculer", label: "Reculer", code: "KeyS" },
  { id: "gauche", label: "Aller à gauche", code: "KeyA" },
  { id: "droite", label: "Aller à droite", code: "KeyD" },
  { id: "courir", label: "Courir", code: "ShiftLeft" },
  { id: "sauter", label: "Sauter", code: "Space" },
  { id: "vue", label: "Changer de vue", code: "KeyV" },
  { id: "construire", label: "Construire", code: "KeyB" },
  { id: "sentier", label: "Tracer un sentier", code: "KeyC" },
  { id: "sac", label: "Bâtir, ou ouvrir le sac", code: "KeyE" },
  { id: "recolter", label: "Récolter (tenir)", code: "KeyF" },
  { id: "tourner", label: "Tourner le bâtiment", code: "KeyR" },
  { id: "recherche", label: "Fenêtre de recherche", code: "KeyT" },
];

/** Touches déjà prises par le jeu, qu'on ne peut pas régler ici (on prévient si on les choisit). */
export const RESERVED: Record<string, string> = {
  Escape: "Échap (pause, fermer)",
  KeyP: "la touche P",
  KeyJ: "la touche J",
  KeyQ: "la touche A (azerty)",
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, `le chiffre ${i + 1}`])),
};

export type Keys = Record<string, string>;

export const defaultKeys = (): Keys => Object.fromEntries(ACTIONS.map((a) => [a.id, a.code]));

/** Un code de touche a cette allure : KeyW, Digit4, ShiftLeft, ArrowUp, Space, F5... */
const CODE = /^[A-Za-z][A-Za-z0-9]{1,19}$/;

/** Le nom d'une touche à montrer. `layout` (facultatif) donne la lettre réelle du clavier de la personne. */
export function keyLabel(code: string, layout?: { get(code: string): string | undefined }): string {
  const real = layout?.get(code);
  if (real && real.length === 1) return real.toUpperCase();
  const m = /^Key([A-Z])$/.exec(code) ?? /^Digit(\d)$/.exec(code);
  if (m) return m[1];
  const names: Record<string, string> = {
    Space: "Espace", ShiftLeft: "Maj gauche", ShiftRight: "Maj droite", ControlLeft: "Ctrl gauche", ControlRight: "Ctrl droite",
    AltLeft: "Alt gauche", AltRight: "Alt droite", Tab: "Tab", Enter: "Entrée", Backspace: "Retour", Escape: "Échap",
    ArrowUp: "Flèche haut", ArrowDown: "Flèche bas", ArrowLeft: "Flèche gauche", ArrowRight: "Flèche droite",
  };
  return names[code] ?? code;
}

/** Les touches utilisées plus d'une fois : code -> les actions qui s'en servent. */
export function duplicates(keys: Keys): Record<string, string[]> {
  const by: Record<string, string[]> = {};
  for (const a of ACTIONS) (by[keys[a.id]] ??= []).push(a.id);
  return Object.fromEntries(Object.entries(by).filter(([, ids]) => ids.length > 1));
}

/** Pour chaque action en défaut : le texte d'avertissement (touche prise deux fois, ou déjà prise par le jeu). */
export function keyWarnings(keys: Keys): Record<string, string> {
  const out: Record<string, string> = {};
  const labelOf = (id: string) => ACTIONS.find((a) => a.id === id)?.label ?? id;
  for (const ids of Object.values(duplicates(keys))) {
    for (const id of ids) out[id] = `Cette touche sert aussi à : ${ids.filter((x) => x !== id).map(labelOf).join(", ")}.`;
  }
  for (const a of ACTIONS) {
    const taken = RESERVED[keys[a.id]];
    // une touche d'origine qui est aussi réservée (aucune pour l'instant) ne serait pas un défaut
    if (taken && !out[a.id]) out[a.id] = `Cette touche est déjà prise par le jeu : ${taken}.`;
  }
  return out;
}

/**
 * Ce qu'on fait d'une touche pressée, d'après les touches choisies :
 * - une chaîne : la touche d'origine de l'action, à envoyer au jeu à la place ;
 * - null : la touche ne sert plus à rien (son action a une autre touche) ;
 * - undefined : on ne change rien, la touche passe comme elle est.
 */
export function keyTranslator(keys: Keys): (code: string) => string | null | undefined {
  const map = new Map<string, string | null>();
  // d'abord les touches d'origine qui ont été reprises par une autre action : elles ne font plus rien
  for (const a of ACTIONS) if (keys[a.id] !== a.code) map.set(a.code, null);
  // puis les touches choisies : elles font l'action (une touche d'origine reprise par une autre action revit)
  for (const a of ACTIONS) if (keys[a.id] !== a.code) map.set(keys[a.id], a.code);
  // une action restée sur sa touche d'origine garde cette touche, même si une autre action la veut aussi
  for (const a of ACTIONS) if (keys[a.id] === a.code) map.delete(a.code);
  return (code) => map.get(code);
}

// ---------- tous les réglages ----------

/**
 * La qualité du premier lancement, d'après le nom de la carte graphique donné par le navigateur :
 * les petites puces et le dessin sans carte ont la qualité basse, le reste la moyenne.
 */
export function autoQuality(gpu: string): Quality {
  return /swiftshader|llvmpipe|basic render|intel.*\b(u?hd)\b|mali|adreno|powervr/i.test(gpu) ? "basse" : "moyenne";
}

export interface Settings {
  version: number;
  quality: Quality;
  /** Images par seconde au plus : 30, 60, ou 0 (sans limite). */
  fps: FpsLimit;
  /** 0,7 (sombre) à 1,4 (clair) ; 1 = comme le jeu est dessiné. */
  brightness: number;
  /** Taille des textes et des boutons : 1 à 1,5. */
  textScale: number;
  /** Vitesse de la caméra (suivi et zoom) : 0,5 à 2. */
  cameraSpeed: number;
  /** Zoom de départ en pixels par case : 24 (loin) à 90 (près). */
  startZoom: number;
  /** 0 à 1 (game/sound.ts). */
  volume: number;
  /** Sound cut, the volume kept. */
  muted: boolean;
  keys: Keys;
}

export const LIMITS = {
  brightness: { min: 0.7, max: 1.4, step: 0.05 },
  textScale: { min: 1, max: 1.5, step: 0.05 },
  cameraSpeed: { min: 0.5, max: 2, step: 0.1 },
  startZoom: { min: 24, max: 90, step: 2 },
  volume: { min: 0, max: 1, step: 0.05 },
} as const;

export function defaultSettings(): Settings {
  return { version: SETTINGS_VERSION, quality: "moyenne", fps: 60, brightness: 1, textScale: 1, cameraSpeed: 1, startZoom: 64, volume: 0.7, muted: false, keys: defaultKeys() };
}

/** Un nombre dans ses limites, arrondi à son pas ; sinon la valeur d'origine. */
function number(v: unknown, lim: { min: number; max: number; step: number }, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  const c = Math.min(lim.max, Math.max(lim.min, v));
  return Math.round(Math.round((c - lim.min) / lim.step) * lim.step * 1e6) / 1e6 + lim.min;
}

/** Répare ce qu'on a lu : tout champ absent ou abîmé reprend sa valeur d'origine, le reste est gardé. */
export function normalizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return d;
  const r = raw as Record<string, unknown>;
  const keys = defaultKeys();
  if (typeof r.keys === "object" && r.keys !== null) {
    for (const a of ACTIONS) {
      const k = (r.keys as Record<string, unknown>)[a.id];
      if (typeof k === "string" && CODE.test(k)) keys[a.id] = k;
    }
  }
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  return {
    version: SETTINGS_VERSION,
    quality: QUALITIES.includes(r.quality as Quality) ? (r.quality as Quality) : d.quality,
    fps: FPS_LIMITS.includes(r.fps as FpsLimit) ? (r.fps as FpsLimit) : d.fps,
    brightness: round(number(r.brightness, LIMITS.brightness, d.brightness)),
    textScale: round(number(r.textScale, LIMITS.textScale, d.textScale)),
    cameraSpeed: round(number(r.cameraSpeed, LIMITS.cameraSpeed, d.cameraSpeed)),
    startZoom: round(number(r.startZoom, LIMITS.startZoom, d.startZoom)),
    volume: round(number(r.volume, LIMITS.volume, d.volume)),
    muted: r.muted === true,
    keys,
  };
}

/** Lit les paramètres gardés. Un texte abîmé ou absent donne ceux d'origine ; `repaired` dit qu'on a dû réparer. */
export function loadSettings(store: SettingsStore): { settings: Settings; repaired: boolean } {
  let text: string | null = null;
  try {
    text = store.getItem(SETTINGS_KEY);
  } catch { /* le navigateur refuse l'accès : on prend ceux d'origine */ }
  if (text === null) return { settings: defaultSettings(), repaired: false };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { settings: defaultSettings(), repaired: true };
  }
  const settings = normalizeSettings(raw);
  return { settings, repaired: JSON.stringify(settings) !== JSON.stringify(raw) };
}

export function saveSettings(store: SettingsStore, s: Settings): void {
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch (e) {
    console.warn("Paramètres : écriture impossible", e);
  }
}
