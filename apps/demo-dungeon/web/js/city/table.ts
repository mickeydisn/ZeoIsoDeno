/** All the numbers, names and shapes of « Les Mauvais Coups » (CITY.md, the raid). Pure. */
import type { Level } from "../beasts/hero.ts";
import type { Spot } from "../beasts/arena.ts";

/** Tiles, tiles a second, seconds, money. Speeds, reaches, radii and sight are times `scale` in 3D. */
export const N = {
  walk: 3.4, run: 5.8,
  /** The share of the speed a full bag takes; the vault in the arms: its walk, its run. */
  slow: 0.34, vaultWalk: 2.9, vaultRun: 4.9,
  dash: { speed: 13, time: 0.26, rest: 5 },
  /** Gendarmes: on their round, going to look, chasing by wanted level (always slower than a run). */
  round: 1.2, check: 2.1, chase: [0, 3.3, 3.5, 3.8, 4.1, 4.4], walker: 1, thug: 3,
  /** Loose targets (no house, no job of a crowd) there at once, by kind, at ranks 1 to 5: the rest waits its turn. */
  stock: { window: [4, 3, 1, 0, 0], burn: [0, 0, 1, 1, 1], safe: [0, 0, 2, 1, 1], crate: [0, 0, 2, 1, 1], loot: [0, 0, 0, 2, 2] } as Record<string, number[]>,
  /** Gendarmes more than the level's, by wanted level; seconds between two that come; tiles they come from. */
  extras: [0, 1, 2, 3, 4, 5], comes: 3, from: 12,
  /** Which hunter comes as the wanted level grows, in turn. */
  pack: ["gendarme", "runner", "dog", "plain", "gendarme"] as Kind[],
  /** The runner: seconds it runs, seconds it then breathes, its speed. The dog: tiles it smells from, its speed. */
  burst: 3.5, breath: 3, sprint: 5.5, smell: 3.5, hound: 4.2,
  /** Sight: how far, how wide (radians). */
  sight: { gendarme: [6, 1.8], guard: [5, 1.6], thug: [3.5, 1.7], walker: [3.5, 1.4], runner: [5.5, 1.7], dog: [3.5, 2.2], sentinel: [8.5, 0.75], plain: [5, 1.6], neighbour: [4, 1.1], watchman: [4.5, 1.5], bodyguard: [3.8, 1.4] } as Record<Kind, [number, number]>,
  /** Sight is this much longer with a full bag; one is felt this close, whatever the look. */
  loaded: 0.2, felt: 1.1,
  /** Seconds a watcher takes to know a gendarme again when wanted; a crime counts once in this long. */
  knows: 0.35, once: 5,
  /** Running is heard from. */
  noise: 4,
  /** Seconds out of sight for a wanted level less: walking about, hidden; before they only search. */
  calm: 7.5, hidden: 2.2, covered: 3, search: 2,
  /** The crowd covers: so many passers-by within so many tiles; seconds a commotion (running, striking) keeps it off. */
  cover: { reach: 2.3, need: 3 }, commotion: 1.5,
  /** Tiles a gendarme holds from; seconds safe after an arrest; a gang's hold takes this share of the bag. */
  grab: 0.75, safe: 4, robbed: 0.5,
  /** Reach of the button: a person, a place. */
  reach: 1.3, at: 1.4,
  /** Seconds a knocked-out one stays down. */
  down: { gendarme: 14, guard: 45, thug: 40, walker: 30, runner: 14, dog: 20, sentinel: 30, plain: 14, neighbour: 40, watchman: 30, bodyguard: 25 } as Record<Kind, number>,
  /** Seconds of the short gestures; after a take it still shows. */
  work: { pocket: 0.5, burgle: 1.4, crate: 0.9, loot: 1.2, light: 0.8 }, after: 0.7,
  /** Passersby; seconds before a purse, a target is there again. */
  walkers: 22, crowd: 9, pursed: 3, purse: 30, again: 45,
  /** A burglary place emptied: its prize. The hard jobs of the crowds. */
  emptied: 400, till: 600, showcase: 700, rich: 550,
  /** Someone in a home: how likely, seconds between two changes. */
  home: 0.3, moves: 11,
  /** The fire: seconds it draws the gendarmes, tiles it draws from. */
  fire: 14, drawn: 26,
  /** The bag, and what a take weighs. */
  bag: 10,
  /** Combo: what an unseen take adds, its most; what a full bag adds when put away. */
  combo: 0.25, most: 3, full: 0.5,
  dare: 250, stones: 3, sling: 6, smoke: 2,
  /** The great vault: its money, the wanted level it brings. */
  prize: 2500, alarm: 3,
  /** The money put away that brings a power, as shares of the goal. */
  steps: [0.05, 0.14, 0.3, 0.5, 0.74],
  /** The tension of the quarter, 0 to 100: what each thing adds to it. */
  stir: { take: 3, seen: 22, stare: 3, shout: 12, fetched: 8, knock: 5, miss: 4, fire: 6 },
  /** Seconds of quiet before it falls; what it loses a second: walking about, far or in a crowd, hidden; tiles that are far. */
  quiet: 4, fall: { walk: 1.2, far: 2.5, hidden: 5 }, away: 12,
  /** Its steps: from what tension, how much a step holds on; by step: the pay, the sight, the patrols more, seconds between two that converge. */
  steps4: [25, 50, 75], hold: 6, pays: [1, 1.25, 1.5, 2], wary: [1, 1.1, 1.15, 1.2], hunt: [0, 0, 1, 3], converge: 9, stashed: 2,
  /** A passer-by who saw: seconds it stares, then shouts, then runs (its pace) for a gendarme, at the most; tiles its shout turns heads from; who runs at once. */
  witness: { stare: 1.3, shout: 1.1, most: 9, pace: 2.6, ring: 5, many: 2 },
  /** The score. */
  perDare: 0.1, points: { easy: 0.7, normal: 1, hard: 1.4 } as Record<Level, number>,
};

/** The four steps of the tension, and what is told as each comes. */
export const MOODS: { name: string; comes: string }[] = [
  { name: "Calme", comes: "Le quartier se calme." },
  { name: "Méfiance", comes: "Le quartier se méfie : on voit plus loin. Butin ×1,25" },
  { name: "Alerte", comes: "Alerte ! Les patrouilles convergent. Butin ×1,5" },
  { name: "Chasse à l'homme", comes: "Chasse à l'homme ! Volets clos, planques surveillées. Butin ×2" },
];

/** Seconds one who ran after a double sees nothing else. */
export const FOOLED = 2.5;
/** What a level changes: the goal, the gendarmes on their rounds, their sight and speed, seconds to be seen and to be caught, lives, guards at the vault, the needle and its green. */
export const LEVELS: Record<Level, { goal: number; gendarmes: number; /** The steps of money that bring one more gendarme. */ more: number[]; sight: number; speed: number; notice: number; grab: number; arrests: number; guards: number; needle: number; green: number }> = {
  easy: { goal: 7000, gendarmes: 1, more: [2], sight: 0.85, speed: 0.9, notice: 1.4, grab: 1.15, arrests: 4, guards: 2, needle: 0.6, green: 0.26 },
  normal: { goal: 8000, gendarmes: 2, more: [1, 2, 3], sight: 1, speed: 1, notice: 0.95, grab: 0.75, arrests: 3, guards: 3, needle: 0.75, green: 0.2 },
  hard: { goal: 8500, gendarmes: 2, more: [1, 2, 3], sight: 1.05, speed: 1.02, notice: 0.9, grab: 0.65, arrests: 3, guards: 4, needle: 0.9, green: 0.16 },
};

export type Kind = "gendarme" | "guard" | "thug" | "walker" | "runner" | "dog" | "sentinel" | "plain" | "neighbour" | "watchman" | "bodyguard";
/** All who report to the law (all but passers-by and gangs); those of them that come running when it is told. */
export const isLaw = (k: Kind): boolean => k !== "walker" && k !== "thug";
export const isHunter = (k: Kind): boolean => k === "gendarme" || k === "runner" || k === "dog" || k === "plain";
/** Who hunts and who watches: its sign, its name, how it looks, how one gets the better of it. */
export const HUNTERS: Record<Exclude<Kind, "walker">, { icon: string; name: string; look: string; counter: string }> = {
  gendarme: { icon: "👮", name: "Gendarme", look: "képi rouge, cône bleu", counter: "Il marche et voit loin : sors de son cône." },
  runner: { icon: "🏃", name: "Sprinteur", look: "maigre, képi orange, penché en avant", counter: "Très rapide, vite essoufflé : tiens quelques secondes." },
  dog: { icon: "🐕", name: "Chien", look: "bas, brun, sans cône mais un cercle d'odeur", counter: "Il flaire les cachettes : fonds-toi dans la foule ou allume un feu." },
  sentinel: { icon: "🗼", name: "Sentinelle", look: "immobile, haute coiffe, long cône étroit", counter: "Elle ne bouge pas : passe quand elle tourne le dos." },
  plain: { icon: "🕵️", name: "En civil", look: "comme un passant tant qu'il n'est pas reconnu", counter: "Méfie-toi d'un passant qui te suit ; repéré, il reste marqué." },
  neighbour: { icon: "🪟", name: "Voisin à la fenêtre", look: "en chemise, à son poste", counter: "Il regarde puis se détourne : attends qu'il se détourne." },
  watchman: { icon: "🔦", name: "Veilleur", look: "lanterne, ronde courte autour de la maison", counter: "Attends qu'il soit de l'autre côté, ou assomme-le par derrière." },
  bodyguard: { icon: "🕴️", name: "Garde du corps", look: "noir, large", counter: "Il veille sur son bien, la foule ne le trompe pas : attends qu'il regarde ailleurs." },
  guard: { icon: "💂", name: "Garde du coffre", look: "képi noir, cône violet", counter: "Assomme-le par derrière ou passe dans son dos." },
  thug: { icon: "😠", name: "Voyou", look: "cercle rouge", counter: "Assomme-le par derrière, ou attire-le loin." },
};
/** `round`: its own way or post; `look`: it goes and sees; `chase`; `down`: knocked out. */
export type State = "round" | "look" | "chase" | "down";
export interface Actor extends Spot {
  kind: Kind;
  z: number;
  look: number;
  state: State;
  /** Seconds in this state. */
  clock: number;
  /** Its round, corner by corner; the one it goes to; seconds it stands there. */
  way: Spot[];
  at: number;
  pause: number;
  /** Where it goes when not on its round. */
  spot: Spot;
  /** It sees the hero now; the gauge over its head, 0 to 1. */
  sees: boolean;
  gauge: number;
  /** Seconds it still runs after the double a dash left, and sees nothing. */
  fooled?: number;
  /** Of a passer-by: what its pockets hold (0: nothing to take), seconds before there is again. */
  purse: number;
  wait: number;
  /** Came for a wanted level: gone when it falls. */
  extra: boolean;
  emoji: string;
  said: number;
  /** Tiles a second just now, for its step. */
  goes: number;
  /** Stands at its post: it looks `base`, and for the last `away` seconds of each `every` it looks `base + swing`. */
  post?: { base: number; swing: number; every: number; away: number; phase: number };
  /** A dog tied to a house: it does not chase far from there. */
  tied?: boolean;
  /** Watches goods of its own: the crowd does not fool it. */
  job?: boolean;
  /** A bodyguard: the one it walks with, and where about them (tiles ahead, to the side). */
  with?: { who: Actor; ahead: number; side: number };
  /** A rich passer-by (its purse is PURSE-like but big). */
  rich?: boolean;
  /** Plain clothes: seen through; to be shown as a hunter from then on. */
  known?: boolean;
  /** Runner: seconds run, below 0 while it breathes. */
  breath?: number;
  /** A passer-by who saw: it stares, then shouts, then runs for a gendarme; seconds since that step, and where it saw. */
  doubt?: "stare" | "shout" | "fetch";
  since?: number;
  saw?: Spot;
  /** Posted by a stash while the quarter hunts. */
  posted?: boolean;
}

export type TargetKind = "burgle" | "safe" | "crate" | "loot" | "burn" | "vault";
/** `icon`, `name`; `value`: its money (before the combo); `weight` in the bag. */
export const TARGETS: Record<TargetKind, { icon: string; name: string; value: number; weight: number }> = {
  burgle: { icon: "🏠", name: "Maison", value: 110, weight: 1 },
  safe: { icon: "🔒", name: "Coffre", value: 260, weight: 1.5 },
  crate: { icon: "📦", name: "Caisse", value: 220, weight: 4 },
  loot: { icon: "💰", name: "Butin de bande", value: 400, weight: 3 },
  burn: { icon: "🔥", name: "Feu", value: 0, weight: 0 },
  vault: { icon: "👑", name: "Grand coffre", value: N.prize, weight: 0 },
};
export const PURSE = { value: 50, weight: 0.5 };
export interface Target extends Spot {
  id: number;
  kind: TargetKind;
  /** The rank from which it is in the town. */
  rank: number;
  z: number;
  /** Its money, 0 of a fire. */
  value: number;
  /** There to be taken; else seconds before another comes. */
  ready: boolean;
  wait: number;
  /** Of a home: someone is in (seen at the window). */
  someone: boolean;
  /** What it is called and drawn with (a part of a house, a job of a crowd, else TARGETS[kind]); what it weighs. */
  icon: string;
  name: string;
  weight: number;
  part?: Part | Job;
  /** The burglary place it belongs to (Heist.sites), or -1. */
  site: number;
  /** A window shuttered while the quarter hunts. */
  shut?: boolean;
  /** Who watches it now: 0 (nobody) to 3, and in words; whether a crowd stands there. */
  danger: number;
  who: string;
  crowd: boolean;
}

export type Part = "window" | "till" | "cellar" | "shed" | "safe";
export type Job = "market" | "showcase";
/** The things to take about one house, the poorest and least watched first; `lock`: taps of its lock game, else a short gesture. */
export const PARTS: Record<Part | Job, { icon: string; name: string; value: number; weight: number; lock?: number }> = {
  window: { icon: "🪟", name: "La fenêtre", value: 80, weight: 0.5 },
  till: { icon: "🪙", name: "Le tiroir", value: 130, weight: 0.5 },
  cellar: { icon: "🍷", name: "La cave", value: 190, weight: 1 },
  shed: { icon: "🛠️", name: "La remise", value: 260, weight: 2 },
  safe: { icon: "🔐", name: "Le coffre de la maison", value: 380, weight: 1, lock: 3 },
  market: { icon: "🧺", name: "La caisse du marché", value: N.till, weight: 1.5 },
  showcase: { icon: "💎", name: "La vitrine", value: N.showcase, weight: 1.5, lock: 3 },
};
/** A burglary place; a gathering place and its job. */
export interface Site { id: number; x: number; y: number; name: string; parts: Target[]; emptied: boolean }
export interface Crowded { x: number; y: number; radius: number; name: string; job: string; how: string }
/** The kinds of jobs, as the notebook lists them: the rank that opens each, what it pays and what it risks. */
export type JobId = "pocket" | "window" | "house" | "safe" | "crate" | "fire" | "loot" | "crowd" | "vault";
export const JOBS: Record<JobId, { icon: string; name: string; rank: number; pays: string; risk: string }> = {
  pocket: { icon: "👛", name: "Les poches", rank: 1, pays: `${PURSE.value}`, risk: "Faible : par derrière" },
  window: { icon: "🪟", name: "Les fenêtres", rank: 1, pays: `${PARTS.window.value}`, risk: "Faible : un voisin" },
  house: { icon: "🏠", name: "Les maisons", rank: 2, pays: `${PARTS.till.value} à ${PARTS.safe.value}, prime ${N.emptied}`, risk: "Moyen : chien, veilleur" },
  safe: { icon: "🔒", name: "Les coffres", rank: 3, pays: `${TARGETS.safe.value}`, risk: "Moyen : serrure" },
  crate: { icon: "📦", name: "Les caisses", rank: 3, pays: `${TARGETS.crate.value}`, risk: "Lourd : ralentit" },
  fire: { icon: "🔥", name: "Les feux", rank: 3, pays: "Rien", risk: "Attire les gendarmes au loin" },
  loot: { icon: "💰", name: "Butins de bande", rank: 4, pays: `${TARGETS.loot.value}`, risk: "Fort : deux voyous" },
  crowd: { icon: "💎", name: "Gros coups", rank: 4, pays: `${N.rich} à ${N.showcase}`, risk: "Fort : gardes du corps, frappe quand ils se détournent" },
  vault: { icon: "👑", name: "Le grand coffre", rank: 5, pays: `${N.prize}`, risk: "Très fort : gardes, s'ouvre barre pleine" },
};
export const JOB_IDS = Object.keys(JOBS) as JobId[];
export function jobOf(t: Target): JobId {
  if (t.kind === "vault" || t.kind === "safe" || t.kind === "crate" || t.kind === "loot") return t.kind;
  if (t.kind === "burn") return "fire";
  if (t.part === "market" || t.part === "showcase") return "crowd";
  return t.site >= 0 && t.part !== "window" ? "house" : "window";
}
/** The five ranks, one more at each of the first four steps of money: its name, and the little it brings, told once. */
export const RANKS: { name: string; adds: { icon: string; name: string; says: string }[] }[] = [
  { name: "Chapardeur", adds: [{ icon: "👛", name: "Poches", says: "Par derrière." }, { icon: "🪟", name: "Fenêtres", says: "Quand personne ne regarde." }] },
  { name: "Monte-en-l'air", adds: [{ icon: "🏠", name: "Maisons", says: "Tiroir, cave, remise. Le chien : un feu ou la foule." }, { icon: "👥", name: "La foule te couvre", says: "Au pas, au milieu des gens." }] },
  { name: "Perceur", adds: [{ icon: "🔒", name: "Coffres et caisses", says: "Serrure à crocheter, butin lourd." }, { icon: "🏃", name: "Sprinteur", says: "Très vite, vite essoufflé." }] },
  { name: "Gros bonnet", adds: [{ icon: "💎", name: "Bandes et gros coups", says: "Gardes : frappe quand ils se détournent." }, { icon: "🗼", name: "Sentinelles", says: "Passe quand elle tourne le dos." }] },
  { name: "Le Grand Coup", adds: [{ icon: "👑", name: "Le grand coffre", says: "Remplis la barre, il s'ouvre." }, { icon: "🕵️", name: "En civil", says: "Un passant qui te suit." }] },
];
export type PowerId = "bag" | "silent" | "quick" | "green" | "dash" | "smoke" | "sling" | "coat" | "eye" | "porter" | "ghost" | "feet" | "fence" | "life" | "decoy";
/** `most`: how many times one may have it. */
export const POWERS: Record<PowerId, { icon: string; name: string; says: string; most: number }> = {
  bag: { icon: "🎒", name: "Grand sac", says: "Il tient bien plus.", most: 2 },
  silent: { icon: "🤫", name: "Pas feutrés", says: "Tes pas ne font plus de bruit.", most: 1 },
  quick: { icon: "⚡", name: "Doigts vifs", says: "Gestes et serrures plus rapides.", most: 2 },
  green: { icon: "🎯", name: "Main sûre", says: "Le vert des serrures s'élargit.", most: 2 },
  dash: { icon: "💨", name: "Double bond", says: "Deux bonds d'affilée.", most: 1 },
  smoke: { icon: "🌫️", name: "Pot fumigène", says: "Si on t’attrape, la fumée les aveugle et tu files (2).", most: 3 },
  sling: { icon: "🪨", name: "Fronde", says: "Assomme de loin (3 pierres).", most: 1 },
  coat: { icon: "🧥", name: "Manteau gris", says: "On met bien plus de temps à te voir.", most: 1 },
  eye: { icon: "👁️", name: "Œil de chat", says: "Les gendarmes se voient à travers les murs.", most: 1 },
  porter: { icon: "🏋️", name: "Dos solide", says: "Le sac pèse moitié moins.", most: 1 },
  ghost: { icon: "👻", name: "Passe-partout", says: "Les passants ne voient rien.", most: 1 },
  feet: { icon: "👟", name: "Bottes légères", says: "Tu vas plus vite.", most: 2 },
  fence: { icon: "🤝", name: "Bon receleur", says: "+20 % à la planque.", most: 2 },
  decoy: { icon: "🎭", name: "Leurre", says: "Ton bond laisse un double : tes poursuivants y courent.", most: 1 },
  life: { icon: "❤️", name: "Seconde chance", says: "Une arrestation de plus.", most: 2 },
};
export const POWER_IDS = Object.keys(POWERS) as PowerId[];
/** `by`: the building of the arena that opens it; none for those of the base. */
export interface PowerCard { id: PowerId; icon: string; name: string; says: string; have: number; by?: string }

export type DareId = "safes" | "lair" | "haul" | "combo" | "pockets" | "crates" | "homes" | "fires" | "escape";
/** `need`: how much of it; `of`: the target the town must have for it to be drawn. */
export const DARES: Record<DareId, { says: string; need: number; of?: TargetKind }> = {
  safes: { says: "2 coffres sans être vu", need: 2, of: "safe" },
  lair: { says: "Un butin de bande sans être vu", need: 1, of: "loot" },
  haul: { says: "900 rangés d'un coup", need: 900 },
  combo: { says: "Monte à ×2,5", need: 2.5 },
  pockets: { says: "4 poches sans être vu", need: 4 },
  crates: { says: "2 caisses à la planque", need: 2, of: "crate" },
  homes: { says: "Vide une maison de fond en comble", need: 1, of: "burgle" },
  fires: { says: "Allume 2 feux", need: 2, of: "burn" },
  escape: { says: "Sème-les à 3 képis", need: 1 },
};
export interface Dare { id: DareId; says: string; need: number; have: number; done: boolean }

export type Does = "none" | "pocket" | "burgle" | "lock" | "tap" | "crate" | "loot" | "light" | "knock" | "sling" | "store" | "hide" | "out";
export const BUTTONS: Record<Does, [string, string]> = {
  none: ["✋", "Agir"], pocket: ["👛", "Les poches"], burgle: ["🚪", "Cambrioler"], lock: ["🔒", "Crocheter"], tap: ["🎯", "Maintenant !"], crate: ["📦", "Prendre"], loot: ["💰", "Rafler"],
  light: ["🔥", "Allumer"], knock: ["💫", "Assommer"], sling: ["🪨", "Fronde"], store: ["💰", "Ranger"], hide: ["🌿", "Se cacher"], out: ["🚶", "Sortir"],
};
export interface Button { does: Does; icon: string; label: string; can: boolean; /** Of a gesture that lasts: 0 to 1. */ progress: number }

export type HeistEvent = "take" | "store" | "lock" | "tap" | "miss" | "knock" | "throw" | "fire" | "seen" | "wanted" | "calm" | "arrest" | "robbed" | "smoke" | "dash" | "hide" | "step" | "power" | "dare" | "open" | "coup" | "victory" | "defeat" | "spot" | "shout" | "tense" | "eased";
/** `what`: of the sign over the place (shared/guide.ts `What`). */
export interface Goal extends Spot { z: number; what?: "boss" | "person" | "take" | "put" | "home" | "out" | "fix"; says: string }
export interface Sum { score: number; won: boolean; stars: number; money: number; arrests: number; takes: number; dares: number; best: number }
