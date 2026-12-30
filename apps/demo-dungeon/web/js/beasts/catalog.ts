/**
 * Who lives in which dungeon: three monsters and a boss of the Voxel Rigger (libs/3d/character), how each fights, and the
 * two weapons one finds there. A fight is put together from the library: a stance (minds.ts), moves (moves.ts), a
 * weapon (hero.ts). To make another, change the lines of FOLK.
 */
import type { DungeonId, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { Arm } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import type { MoveId } from "./moves.ts";

/** How strong it is, and how it comes: hunters are light, three together; a brute and a caster go in pairs. */
export type Role = "hunter" | "brute" | "caster" | "boss";
/** A camp to clear, an altar to hold, an elite to bring down, a light to run after. */
export type SealKind = "camp" | "altar" | "elite" | "run";
/** How it goes about the player between two moves: in a ring, straight at it, from afar, in the air. */
export type Stance = "pack" | "stalk" | "keep" | "hover";
export interface Kind {
  /** Its name in the rigger. */
  species: string;
  stance: Stance;
  /** Tiles a second. */
  speed: number;
  /** Its moves, each with the animation of the rigger it is made with; for a boss those of its first phase. */
  moves: readonly (readonly [MoveId, string])[];
  /** A boss: those of its second phase. */
  rage?: readonly (readonly [MoveId, string])[];
  /** A monster: it saw the player, it strikes. A boss: it saw the player, its rage, its breath lost. */
  emojis: readonly string[];
  /** Of a pack: tiles from the player to its ring. */
  ring?: number;
  /** Its life, times that of its role. */
  life?: number;
  /** Blows from before it do next to nothing: one goes round it, or strikes when it is stunned. */
  shield?: boolean;
  /** It leaves bad ground behind it; a boss, in its rage. */
  trail?: boolean;
}
export interface Folk extends Record<Role, Kind> {
  /** Of what they throw and raise from the ground: the body of it, and its light. */
  colors: readonly [string, string];
  /** The boss, as its bar names it. */
  name: string;
  /** What one meets there, for the menu. */
  says: string;
  arms: readonly [Arm, Arm];
  /** How hard they strike there, times the usual: it makes one dungeon a bit harder than the one before. */
  harm: number;
  /** What holds the boss (seals.ts); larger dungeons have more camps. */
  seals: readonly SealKind[];
}

/** `moves`: "move=Animation, move=Animation | those of the rage". */
function kind(species: string, stance: Stance, speed: number, moves: string, emojis: string, more: Partial<Kind> = {}): Kind {
  const [calm, rage] = moves.split(" | ").map((part) => part.split(", ").map((m) => m.split("=") as [MoveId, string]));
  return { species, stance, speed, moves: calm, ...(rage && { rage }), emojis: emojis.split(" "), ...more };
}

export const FOLK: Record<DungeonId, Folk> = {
  barrows: {
    hunter: kind("Bog Toad", "stalk", 4.4, "hop=Lunge", "🐸 👅"),
    brute: kind("Mound Troll", "stalk", 2.8, "boulder=Throw, slam=Smash", "👃 😡", { life: 1.2 }),
    caster: kind("Barrow Wight", "keep", 3.6, "revive=Cast, bolt=Throw", "💀 🌿"),
    boss: kind("Mammoth Shaman", "stalk", 3.2, "charge=Sweep, sweep=Attack horizontal, quake=Cast | charge=Sweep, jump=Plunge, revive=Cast, cracks=Smash", "🦣 🌋 😮‍💨"),
    colors: ["#6fa034", "#c8ff8a"], name: "Le Chamane mammouth", arms: ["hammer", "boomerang"], harm: 1.25, seals: ["camp", "elite"],
    says: "Les morts se relèvent tant que le spectre est debout. Le mammouth charge : fais-le taper dans un mur.",
  },
  camp: {
    hunter: kind("Bone Hyena", "pack", 5.4, "leap=Lunge", "🦴 😈"),
    brute: kind("Dune Scorpion", "stalk", 3.4, "burrow=Attack vertical, slam=Smash", "🦂 💢"),
    caster: kind("Carrion Vulture", "hover", 4.6, "dive=Lunge", "👁️ 🪶"),
    boss: kind("Pit Worm", "stalk", 3, "burrow=Uppercut, sweep=Attack horizontal, mortar=Launch | burrow=Uppercut, storm=Mine, wave=Smash", "🪱 🌪️ 🥵"),
    colors: ["#c79c5c", "#ffe08a"], name: "Le Ver de la fosse", arms: ["fan", "lance"], harm: 0.95, seals: ["camp", "altar", "elite"],
    says: "On t’attaque d’en bas et d’en haut. Suis la terre qui bouge, et frappe ce qui vient de tomber ou de sortir.",
  },
  necropolis: {
    hunter: kind("Urn Cobra", "pack", 4.4, "spit=Jab", "🐍 ☠️", { ring: 4.6 }),
    brute: kind("Scarab Guard", "stalk", 3, "charge=Push, slam=Uppercut", "🪲 ☀️", { shield: true }),
    caster: kind("Drowned Pharaoh", "keep", 3.2, "wave=Cast, bolt=Throw", "👑 🌊"),
    boss: kind("Judge of the Dead", "stalk", 2.8, "verdict=Attack horizontal, quake=Cast, cracks=Smash | verdict=Attack horizontal, beam=Aim, revive=Cast", "⚖️ 🖤 ⏳"),
    colors: ["#2f8f9c", "#ffd76a"], name: "Le Juge des morts", arms: ["staff", "dagger"], harm: 1.05, seals: ["run", "altar", "elite"],
    says: "Le scarabée pare tout de face : passe derrière. Le Juge condamne une moitié du sol, puis l’autre.",
  },
  cathedral: {
    hunter: kind("Bell Crab", "pack", 4.8, "dash=Punch", "🦀 🔔", { ring: 4 }),
    brute: kind("Broken Angel", "stalk", 3.2, "spin=Attack horizontal", "👼 💔"),
    caster: kind("Marsh Monk", "keep", 3.8, "heal=Cast, bolt=Throw", "🙏 🐙"),
    boss: kind("Rose Gargoyle", "stalk", 3.2, "jump=Plunge, storm=Cast, sweep=Sweep | jump=Plunge, spiral=Cast, star=Smash", "🌹 🦇 🗿"),
    colors: ["#5a6fc8", "#ff9ad0"], name: "La Gargouille à la rose", arms: ["chain", "lance"], harm: 0.8, seals: ["camp", "altar", "camp"],
    says: "Le moine soigne les autres : commence par lui. L’ange tourne, puis a la tête qui tourne.",
  },
  foundry: {
    hunter: kind("Cinder Hound", "stalk", 5.2, "fuse=Lunge", "🐕 🔥", { life: 0.8 }),
    brute: kind("Slag Golem", "stalk", 2.6, "slam=Smash, quake=Mine", "🪨 🌋", { life: 1.3, trail: true }),
    caster: kind("Kiln Imp", "keep", 4.2, "mortar=Throw", "😏 🧨"),
    boss: kind("Forge Colossus", "stalk", 2.8, "slam=Smash, star=Mine, mortar=Launch | rain=Launch, star=Mine, charge=Attack horizontal, slam=Smash", "🔨 ♨️ 💨", { trail: true }),
    colors: ["#5a3a34", "#ff8a2e"], name: "Le Colosse de la forge", arms: ["bomb", "hammer"], harm: 1.12, seals: ["elite", "run", "camp"],
    says: "Les chiens explosent : fais-les sauter au milieu des autres. Le sol brûle derrière les gros.",
  },
  junction: {
    hunter: kind("Cable Stalker", "pack", 5, "blink=Jab", "📡 ⚡", { ring: 5 }),
    brute: kind("Reactor Husk", "stalk", 2.8, "pull=Attack vertical, slam=Smash", "☢️ 💎"),
    caster: kind("Isotope Jelly", "keep", 3.4, "mines=Cast, bolt=Throw", "💡 🧪"),
    boss: kind("Core Crawler", "stalk", 3.6, "dash=Sweep, mines=Launch, bolt=Throw | beam=Aim, blink=Sweep, mines=Launch, dash=Sweep", "🕷️ ☢️ 🪫"),
    colors: ["#3f8f5a", "#9dff6a"], name: "Le Rampant du réacteur", arms: ["chain", "boomerang"], harm: 0.9, seals: ["altar", "run", "camp"],
    says: "On surgit dans ton dos, on t’attire, on mine le sol. Cours dans le sens du rayon.",
  },
  launchsite: {
    hunter: kind("Solar Moth", "pack", 5, "crossfire=Launch", "🦋 🌟", { ring: 5.2 }),
    brute: kind("Lost Cosmonaut", "stalk", 3, "jump=Bat swing, slam=Smash", "🧑‍🚀 😵"),
    caster: kind("Orbital Sentinel", "keep", 3, "snipe=Aim", "🛰️ 🎯"),
    boss: kind("Star Eater", "stalk", 3, "pull=Cast, spiral=Smash, sweep=Sweep | eclipse=Plunge, pull=Cast, rain=Smash, blink=Sweep", "🌌 ☄️ 🌑"),
    colors: ["#5b4fa8", "#8ae6ff"], name: "Le Dévoreur d’étoiles", arms: ["frost", "fan"], harm: 1.1, seals: ["run", "camp", "altar", "elite"],
    says: "Mets un mur entre toi et la sentinelle. Quand tout le sol s’allume, colle-toi au boss.",
  },
};

/** The groups of a dungeon, the boss apart. */
const PACK: Role[] = ["hunter", "hunter", "hunter"], PAIR: Role[] = ["brute", "caster"];
export const GROUPS: Record<DungeonSize, Role[][]> = {
  small: [PACK, PAIR, PAIR, PACK],
  medium: [PACK, PAIR, PAIR, PACK, PAIR, PAIR, PACK],
  large: [PACK, PAIR, PAIR, PACK, PAIR, PAIR, PACK, PAIR, PACK, PAIR],
};
