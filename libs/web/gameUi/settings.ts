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

/** Les trois bois de game/logPath.ts (écrits ici aussi : ce fichier ne charge pas la 3D). */
export const WOOD_STYLES = ["paves", "refendus", "planches"] as const;
export type WoodStyle = typeof WOOD_STYLES[number];

export const SETTINGS_KEY = "zeoiso-reglages";
export const SETTINGS_VERSION = 1;

import type { DetailMode } from "@iso-engine/game/shownResources.ts";
import { FPS_LIMITS, type FpsLimit } from "@iso-engine/core/pace.ts";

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

export type KeyGroup = "Se déplacer" | "Construire" | "Fenêtres" | "Barre rapide";
export const KEY_GROUPS: readonly KeyGroup[] = ["Se déplacer", "Construire", "Fenêtres", "Barre rapide"];

export interface ActionDef {
  id: string;
  label: string;
  group: KeyGroup;
  /** La touche d'origine : le code de la touche (Z d'un clavier français est KeyW), ou "Ctrl+z" (lu par la lettre). */
  code: string;
}

const act = (group: KeyGroup, id: string, code: string, label: string): ActionDef => ({ id, code, label, group });

/** TOUTES les touches que le joueur peut changer. Le jeu, l'aide et l'écran des réglages n'en lisent pas d'autres. */
export const ACTIONS: readonly ActionDef[] = [
  act("Se déplacer", "avancer", "KeyW", "Avancer"),
  act("Se déplacer", "reculer", "KeyS", "Reculer"),
  act("Se déplacer", "gauche", "KeyA", "Aller à gauche"),
  act("Se déplacer", "droite", "KeyD", "Aller à droite"),
  act("Se déplacer", "courir", "ShiftLeft", "Courir"),
  act("Se déplacer", "sauter", "Space", "Sauter"),
  act("Se déplacer", "casque", "KeyK", "Casque : mettre, ôter"),
  act("Se déplacer", "bateau", "KeyV", "Monter en bateau, débarquer"),
  act("Construire", "construire", "KeyB", "Liste des bâtiments"),
  act("Construire", "sentier", "KeyC", "Tracer un sentier"),
  act("Construire", "tourner", "KeyR", "Tourner, autre coude"),
  act("Construire", "pipette", "KeyQ", "Pipette"),
  act("Construire", "copier", "KeyX", "Copier les réglages"),
  act("Construire", "coller", "KeyZ", "Coller les réglages"),
  act("Construire", "etendre", "KeyN", "Le même à côté, relié"),
  act("Construire", "recolter", "KeyF", "Récolter (tenir)"),
  act("Construire", "annuler", "Ctrl+z", "Annuler"),
  act("Construire", "refaire", "Ctrl+y", "Refaire"),
  act("Fenêtres", "ciel", "KeyG", "Vue du ciel"),
  act("Fenêtres", "sac", "KeyE", "Sac"),
  act("Fenêtres", "recherche", "KeyT", "Recherche"),
  act("Fenêtres", "commandes", "KeyO", "Commandes de la capsule"),
  act("Fenêtres", "production", "KeyP", "Production"),
  act("Fenêtres", "carte", "KeyM", "Carte"),
  act("Fenêtres", "livre", "KeyL", "Livre"),
  act("Fenêtres", "journal", "KeyJ", "Journal des quêtes"),
  act("Fenêtres", "aide", "KeyH", "Aide des touches"),
  ...Array.from({ length: 9 }, (_, i) => act("Barre rapide", `case${i + 1}`, `Digit${i + 1}`, `Case ${i + 1}`)),
];

/** Les touches fixes : on les montre, on ne les change pas. */
export const FIXED_KEYS = { close: "Escape" } as const;
/** Held: the detail view. Not a key the player can move (the browser keeps Alt for itself). */
export const DETAIL_KEYS: readonly string[] = ["AltLeft", "AltRight"];
/** `stays`: the page turns the detail view on and off with Alt, instead of holding it (Iso game 2). `mode`: what that page shows, for the views. */
export const detailMode: { stays: boolean; mode: DetailMode } = { stays: false, mode: "off" };
export const ARROWS: readonly string[] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

/** Pourquoi cette touche ne peut pas servir à une action ("" : elle peut). */
export function refusal(code: string): string {
  if (code === FIXED_KEYS.close) return "Échap ferme et met en pause.";
  if (ARROWS.includes(code)) return "Les flèches servent toujours à marcher.";
  if (/^(F\d{1,2}|(Control|Alt|Meta|OS)(Left|Right)|ContextMenu|PrintScreen)$/.test(code) || /^Ctrl\+[wtn]$/.test(code)) {
    return "Le navigateur garde cette touche.";
  }
  return "";
}

export type Keys = Record<string, string>;

export const defaultKeys = (): Keys => Object.fromEntries(ACTIONS.map((a) => [a.id, a.code]));

/** Ce qu'on lit d'un appui. */
export interface KeyPress {
  code: string;
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** La combinaison d'un appui avec Ctrl, par la lettre : le Z de l'AZERTY n'est pas la même touche que sur QWERTY. */
const chord = (e: KeyPress): string => (e.ctrlKey || e.metaKey) && e.key.length === 1 ? `Ctrl+${e.key.toLowerCase()}` : "";

/** L'action d'une touche pressée ou relâchée. */
export function actionOf(keys: Keys, e: KeyPress): string | undefined {
  const c = chord(e);
  return (c ? ACTIONS.find((a) => keys[a.id] === c) : undefined)?.id ?? ACTIONS.find((a) => keys[a.id] === e.code)?.id;
}

/** La touche à garder quand on choisit celle de `id` (null : on attend encore, Ctrl seul par exemple). */
export function capture(id: string, e: KeyPress): { code: string } | { refused: string } | null {
  const letters = ACTIONS.find((a) => a.id === id)!.code.startsWith("Ctrl+");
  if (letters && /^(Control|Meta)(Left|Right)$/.test(e.code)) return null;
  const code = letters ? chord(e) : e.code;
  if (!code) return { refused: "Tiens Ctrl et appuie sur une lettre." };
  const why = refusal(code);
  return why ? { refused: why } : { code };
}

/** Le code qu'attend le personnage (engine) pour une action de marche. */
export const PLAYER_CODE: Readonly<Record<string, string>> = {
  avancer: "KeyW", reculer: "KeyS", gauche: "KeyA", droite: "KeyD", courir: "ShiftLeft", sauter: "Space",
};

/** Un code de touche a cette allure : KeyW, Digit4, ShiftLeft, ArrowUp, Space, ou Ctrl+z. */
const CODE = /^([A-Za-z][A-Za-z0-9]{1,19}|Ctrl\+[a-z])$/;

export type Layout = { get(code: string): string | undefined };
/** Les lettres d'un clavier français, quand le navigateur ne dit pas celles du vrai. */
export const AZERTY: Layout = new Map([["KeyW", "Z"], ["KeyZ", "W"], ["KeyA", "Q"], ["KeyQ", "A"], ["Semicolon", "M"]]);

/** Le nom d'une touche à montrer. `layout` (facultatif) donne la lettre réelle du clavier de la personne. */
export function keyLabel(code: string, layout?: Layout): string {
  if (code.startsWith("Ctrl+")) return `Ctrl + ${code.slice(5).toUpperCase()}`;
  const digit = /^Digit(\d)$/.exec(code);
  if (digit) return digit[1]; // l'AZERTY dirait « & » pour la touche 1
  const real = layout?.get(code);
  if (real && real.length === 1) return real.toUpperCase();
  const m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  const names: Record<string, string> = {
    Space: "Espace", ShiftLeft: "Maj", ShiftRight: "Maj droite", Tab: "Tab", Enter: "Entrée", Backspace: "Retour",
    Escape: "Échap", ArrowUp: "Flèche haut", ArrowDown: "Flèche bas", ArrowLeft: "Flèche gauche", ArrowRight: "Flèche droite",
  };
  return names[code] ?? code;
}

// ---------- les touches en cours ----------

let live = defaultKeys();
let liveLayout: Layout = AZERTY;
export const liveKeys = (): Keys => live;
export const useKeys = (keys: Keys): void => void (live = keys);
export const useLayout = (layout: Layout): void => void (liveLayout = layout);
/** La touche d'une action, telle qu'on la montre. */
export const keyName = (id: string): string => keyLabel(live[id], liveLayout);

/** Les touches utilisées plus d'une fois : code -> les actions qui s'en servent. */
export function duplicates(keys: Keys, actions: readonly ActionDef[] = ACTIONS): Record<string, string[]> {
  const by: Record<string, string[]> = {};
  for (const a of actions) (by[keys[a.id]] ??= []).push(a.id);
  return Object.fromEntries(Object.entries(by).filter(([, ids]) => ids.length > 1));
}

/** Pour chaque action en défaut : le texte d'avertissement (touche prise deux fois, ou qu'on ne peut pas prendre). */
export function keyWarnings(keys: Keys, actions: readonly ActionDef[] = ACTIONS): Record<string, string> {
  const out: Record<string, string> = {};
  const labelOf = (id: string) => ACTIONS.find((a) => a.id === id)?.label ?? id;
  for (const ids of Object.values(duplicates(keys, actions))) {
    for (const id of ids) out[id] = `Cette touche sert aussi à : ${ids.filter((x) => x !== id).map(labelOf).join(", ")}.`;
  }
  for (const a of actions) {
    const why = refusal(keys[a.id]);
    if (why) out[a.id] = why;
  }
  return out;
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
  /** Les 4 volumes, 0 à 1 (sound.ts). */
  musicVolume: number;
  ambienceVolume: number;
  effectsVolume: number;
  uiVolume: number;
  /** Sound cut, the volume kept. */
  muted: boolean;
  /** Less movement; signs drawn with a shape besides their colour. */
  calm: boolean;
  shapes: boolean;
  /** Le bois des chemins (game/logPath.ts). */
  wood: WoodStyle;
  keys: Keys;
}

export const LIMITS = {
  brightness: { min: 0.7, max: 1.4, step: 0.05 },
  textScale: { min: 1, max: 1.5, step: 0.05 },
  cameraSpeed: { min: 0.5, max: 2, step: 0.1 },
  startZoom: { min: 24, max: 90, step: 2 },
  volume: { min: 0, max: 1, step: 0.05 },
} as const;

export const VOLUME_KEYS = ["musicVolume", "ambienceVolume", "effectsVolume", "uiVolume"] as const;
export type VolumeKey = typeof VOLUME_KEYS[number];

/** The four volumes, as `sound.setVolumes` takes them. */
export const volumesOf = (s: Settings) => ({ music: s.musicVolume, ambience: s.ambienceVolume, effects: s.effectsVolume, interface: s.uiVolume });

let firstFps: FpsLimit = 60;
/** A page that needs fewer pictures says it before the settings are read (Iso game 2: its walks are played by a worker). */
export const useFirstFps = (fps: FpsLimit): void => void (firstFps = fps);

export function defaultSettings(): Settings {
  return { version: SETTINGS_VERSION, quality: "moyenne", fps: firstFps, brightness: 1, textScale: 1, cameraSpeed: 1, startZoom: 64, musicVolume: 0.7, ambienceVolume: 0.7, effectsVolume: 0.7, uiVolume: 0.7, muted: false, calm: false, shapes: true, wood: "planches", keys: defaultKeys() };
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
      if (typeof k === "string" && CODE.test(k) && !refusal(k)) keys[a.id] = k;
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
    // an old save had one `volume`: it becomes the start of the four
    ...Object.fromEntries(VOLUME_KEYS.map((k) => [k, round(number(r[k] ?? r.volume, LIMITS.volume, d[k]))])) as Pick<Settings, VolumeKey>,
    muted: r.muted === true,
    calm: r.calm === true,
    shapes: r.shapes !== false,
    wood: WOOD_STYLES.includes(r.wood as WoodStyle) ? (r.wood as WoodStyle) : d.wood,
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
