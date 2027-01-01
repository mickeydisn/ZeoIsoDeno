/**
 * Who keeps which trading place: three animals of the Voxel Rigger for each people, how each notices the player and how
 * it goes about, and what is to be taken there. To make another mission, change the lines of POSTS. Numbers of the
 * missions are here too. Pure.
 */
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import type { Level } from "../beasts/hero.ts";
import type { FindId } from "../shared/finds.ts";
import type { Tool, ToolId } from "./tools.ts";
import type { Twist, TwistId } from "./twists.ts";

/** How one notices the player. */
export type SenseId = "eyes" | "wide" | "beam" | "round" | "ears" | "tremor" | "nose";
export interface Sense {
  /** The part of a turn it covers (radians), how far (tiles). */
  open: number;
  reach: number;
  /** It sees: walls stop it. Else it feels, through all. */
  sees: boolean;
  /** The share of its reach where it sees even one who is crouched; beyond, only one who stands, or who is in the light. */
  near: number;
  /** The colour of what it covers while all is calm. */
  color: string;
  says: string;
}
const TURN = 2 * Math.PI;
export const SENSES: Record<SenseId, Sense> = {
  eyes: { open: 1.15, reach: 5.6, sees: true, near: 0.5, color: "#58e07a", says: "voit droit devant" },
  wide: { open: 2.4, reach: 4, sees: true, near: 0.5, color: "#58e07a", says: "voit large, mais pas loin" },
  beam: { open: 0.42, reach: 9, sees: true, near: 0.4, color: "#4fe0c8", says: "voit très loin, en ligne étroite" },
  round: { open: TURN, reach: 2.7, sees: true, near: 1, color: "#b8e858", says: "voit de tous les côtés, même si tu es accroupi" },
  ears: { open: TURN, reach: 4.6, sees: false, near: 0, color: "#5ab4ff", says: "ne voit rien, entend les pas : accroupis-toi" },
  tremor: { open: TURN, reach: 3.2, sees: false, near: 0, color: "#c08aff", says: "sent le sol bouger : arrête-toi" },
  nose: { open: 1.9, reach: 2.8, sees: true, near: 0.6, color: "#ffb35a", says: "voit mal, mais suit ta trace" },
};

/** How it goes about: a round, on the spot, in the air, asleep half of the time. */
export type Gait = "round" | "stand" | "fly" | "doze";
export interface Guard {
  /** Its name in the rigger, and ours. */
  species: string;
  name: string;
  sense: SenseId;
  gait: Gait;
  /** Tiles a second, on its round. */
  speed: number;
}
export interface Post {
  guards: readonly [Guard, Guard, Guard];
  /** What is taken there, and its colour. */
  loot: string;
  tint: string;
  /** The rule of its own the place has (twists.ts). */
  twist: Twist;
  /** What the button throws there (tools.ts), and the look-out of the place. */
  tool: Tool;
  lookout: Lookout;
  /** What lies there to help, besides what is taken (shared/finds.ts). */
  finds: readonly FindId[];
}
/** How a look-out turns its head: a slow sweep, from a side to the other at once, all about, not at all, a sweep that goes on and off. */
export type Turning = "sweep" | "jump" | "spin" | "still" | "blink";
/** What it does once sure: it shoots a dart, rings for the nearest guards, throws a net that slows, lights the player up. */
export type Deed = "dart" | "bell" | "net" | "light";
export interface Lookout extends Sense {
  name: string;
  turning: Turning;
  deed: Deed;
}
const lookout = (name: string, turning: Turning, deed: Deed, open: number, reach: number, says: string): Lookout => ({ name, turning, deed, open, reach, says, sees: true, near: 0.5, color: "#ff8ad0" });
/** The plain look-out: a post that turns its head and shoots. */
export const TURRET: Lookout = lookout("Tour à fléchettes", "sweep", "dart", 0.62, 7, "balaie de son faisceau et tire");
/** Seconds between two darts, nets, lights or bells; seconds a net slows, a light stays; how many a bell calls. */
export const DEEDS = { rest: { dart: 1.1, net: 5, light: 2, bell: 5 }, slowed: 3, slow: 0.55, marked: 4, called: 2 };
/** Look-outs: the sweep that stands longer on each side (seconds), the blinking one (seconds on, then off). */
export const TURNS = { jump: 2.8, spin: 0.65, on: 3.5, off: 2 };
/** Tiles one is heard from: walking upright, by any of them; a pebble that lands, and seconds until the next one. */
export const STEPS = 2.4, PEBBLE = { heard: 6.5, throws: 5.5, flies: 0.55, rest: 2.5 };
/** What the button throws, one tool for each place (tools.ts says what each does). */
const tool = (id: ToolId, name: string, says: string, rest: number, sign: string, radius: number, lasts: number): Tool => ({ id, name, says, rest, sign, radius, lasts });
export const TOOLS: Record<ToolId, Tool> = {
  pebble: tool("pebble", "Caillou", "Tu lances un caillou : ceux qui l’entendent vont voir.", PEBBLE.rest, "🪨", PEBBLE.heard, 0.7),
  net: tool("net", "Filet", "Tu lances un filet : le garde le plus proche de là reste pris.", 7, "🕸️", 2.2, 6),
  smoke: tool("smoke", "Pot fumigène", "Tu lances de la fumée : aucun œil ne voit à travers.", 8, "💨", 2.4, 6),
  jammer: tool("jammer", "Brouilleur", "Tu lances un brouilleur : tourelles et faisceaux s’éteignent près de là.", 9, "📴", 5.5, 6),
  decoy: tool("decoy", "Leurre", "Tu lances un double de toi qui file : les gardes courent après.", 9, "🎭", 7, 5),
  grapnel: tool("grapnel", "Grappin", "Tu lances un grappin : il te tire jusque-là, par-dessus les murs, sans bruit.", 9, "🪝", 0.8, 0.35),
  pepper: tool("pepper", "Piment", "Tu lances du piment : les gardes fuient le nuage, même ceux qui te courent après.", 10, "🌶️", 3, 5),
  wall: tool("wall", "Mur gonflable", "Tu lances un mur qui se gonfle : il ferme le passage aux gardes, et à toi aussi.", 10, "🧱", 1.4, 8),
};
const guard = (species: string, name: string, sense: SenseId, gait: Gait, speed = 1.4): Guard => ({ species, name, sense, gait, speed });
const twist = (id: TwistId, short: string, says: string): Twist => ({ id, short, says });
export const POSTS: Record<OutpostPeople, Post> = {
  reed_fishers: { guards: [guard("Otter", "Loutre", "eyes", "round", 1.5), guard("Turtle", "Tortue", "tremor", "round", 0.8), guard("Bog Toad", "Crapaud", "ears", "stand")], loot: "paniers", tint: "#e8b04a", twist: twist("reeds", "Les hauts roseaux", "Accroupi dans les roseaux, tu es invisible."), tool: TOOLS.pebble, lookout: lookout("Veilleur à la cloche", "sweep", "bell", 0.9, 6, "balaie lentement ; sûr de lui, il sonne et les gardes accourent"), finds: ["boots", "chance"] },
  forest_folk: { guards: [guard("Fox", "Renard", "eyes", "round", 1.7), guard("Bear", "Ours", "nose", "round", 1.1), guard("Deer", "Cerf", "wide", "stand")], loot: "pots de résine", tint: "#ff9a3c", twist: twist("wind", "Le vent tourne", "Quand les feuilles volent, tu es senti par ceux qui sont sous le vent."), tool: TOOLS.decoy, lookout: lookout("Guetteur au filet", "jump", "net", 0.8, 6.5, "saute d’un côté à l’autre ; son filet te ralentit"), finds: ["felt", "coat"] },
  high_miners: { guards: [guard("Raccoon", "Raton laveur", "eyes", "round", 1.6), guard("Badger", "Blaireau", "tremor", "round", 1), guard("Lynx", "Lynx", "beam", "stand")], loot: "minerais", tint: "#7fd4ff", twist: twist("blasts", "Les coups de mine", "Pendant un coup de mine, tu peux foncer : personne n’entend ni ne sent le sol."), tool: TOOLS.grapnel, lookout: TURRET, finds: ["coat", "boots"] },
  coast_salters: { guards: [guard("Cat", "Chat", "wide", "round", 1.5), guard("Bell Crab", "Crabe", "tremor", "round", 1.1), guard("Carrion Vulture", "Vautour", "eyes", "fly", 1.8)], loot: "sacs de sel", tint: "#f4f4ff", twist: twist("salt", "Le sel craque", "Sur les plaques de sel, on t’entend même accroupi."), tool: TOOLS.net, lookout: lookout("Guérite à la lanterne", "still", "light", 1.7, 5, "regarde large sans bouger ; sa lanterne te met en lumière"), finds: ["felt", "boots"] },
  dune_nomads: { guards: [guard("Bone Hyena", "Hyène", "nose", "round", 1.5), guard("Rabbit", "Lièvre", "ears", "round", 1.5), guard("Urn Cobra", "Cobra", "beam", "stand")], loot: "sacs d’épices", tint: "#ff6a4a", twist: twist("storm", "La tempête de sable", "Quand le sable se lève, tu peux passer : ils voient bien moins loin."), tool: TOOLS.pepper, lookout: lookout("Tour tournante", "spin", "dart", 0.55, 7, "fait le tour sans s’arrêter et tire"), finds: ["coat", "chance"] },
  foundry_hills: { guards: [guard("Wolf", "Loup", "eyes", "round", 1.7), guard("Cinder Hound", "Chien de braise", "nose", "round", 1.5), guard("Red panda", "Panda roux", "wide", "doze")], loot: "lingots", tint: "#ffd24a", twist: twist("sparks", "Les gerbes d’étincelles", "Sors du cercle d’étincelles, ou tu seras vu de loin même accroupi."), tool: TOOLS.smoke, lookout: lookout("Projecteur de forge", "jump", "light", 0.7, 7.5, "saute d’un côté à l’autre ; pris dans son feu, on te voit de partout"), finds: ["felt", "chance"] },
  relay_station: { guards: [guard("Cable Stalker", "Rôdeur des câbles", "beam", "stand"), guard("Shiba", "Shiba", "ears", "round", 1.4), guard("Solar Moth", "Papillon solaire", "round", "fly", 1.7)], loot: "bobines", tint: "#ffa04a", twist: twist("radar", "L’onde du radar", "Quand l’onde t’atteint, ne bouge plus."), tool: TOOLS.jammer, lookout: lookout("Scanneur", "spin", "net", 0.75, 7.5, "balaie tout autour ; son champ te ralentit"), finds: ["boots", "coat"] },
  hidden_lab: { guards: [guard("Mouse", "Souris", "eyes", "round", 1.8), guard("Isotope Jelly", "Méduse", "round", "round", 1.1), guard("Koala", "Koala", "wide", "doze")], loot: "échantillons", tint: "#8aff9a", twist: twist("alarm", "Les bocaux sonnent", "Chaque objet pris sonne un peu après et attire les gardes : file aussitôt."), tool: TOOLS.wall, lookout: lookout("Laser clignotant", "blink", "dart", 0.25, 9, "s’éteint et se rallume ; très long, très fin, et il tire"), finds: ["boots", "felt", "chance"] },
};

/** How many of each there are: animals, look-outs, things to take, lamps by night. */
export const COUNTS: Record<DungeonSize, { guards: number; turrets: number; loot: number; lamps: number }> = {
  small: { guards: 3, turrets: 1, loot: 4, lamps: 7 },
  medium: { guards: 5, turrets: 2, loot: 6, lamps: 10 },
  large: { guards: 7, turrets: 2, loot: 8, lamps: 14 },
};
/** From a place to the next, in the order they open: animals more, and how much sooner all are sure. */
export const RAMP = { guards: [0, 0, 0, 1, 1, 1, 0, 1], sharp: (rank: number): number => 0.95 + 0.04 * rank };
/** All that is taken makes them warier: how much faster they go about, and how much sooner they are sure, once nothing is left. */
export const WARY = { pace: 0.35, sharp: 0.15 };
/** One life more where there is so much to take. */
export const MORE: Record<DungeonSize, number> = { small: 0, medium: 0, large: 1 };
/** What a level changes: how soon they are sure, how fast they run, the lives one has. */
export const HARD: Record<Level, { sharp: number; run: number; lives: number }> = {
  easy: { sharp: 0.55, run: 0.82, lives: 5 },
  normal: { sharp: 1, run: 1, lives: 3 },
  hard: { sharp: 1.45, run: 1.12, lives: 2 },
};
/** The player, tiles a second: upright, and crouched. */
export const PACE = 4.2, SNEAK = 1.9;
/** An animal that runs after the player, tiles a second: a little slower than one who runs. */
export const RUN = 3.5;
/** All they walk and run at, times this. */
export const SLOW = 0.9;
/** By day all see farther. */
export const DAY = 1.15;
/** Seconds the scent of the player stays, and tiles from which it is found. */
export const SCENT = { stays: 7, near: 1.2 };
