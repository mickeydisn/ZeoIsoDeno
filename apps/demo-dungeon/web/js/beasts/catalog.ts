/**
 * Who lives in which dungeon: three monsters and a boss of the Voxel Rigger (libs/3d/character), how each fights, and the
 * two weapons one finds there. A fight is put together from the library: a stance (minds.ts), moves (moves.ts), a
 * weapon (hero.ts). To make another, change the lines of FOLK.
 */
import type { DungeonId, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { Arm } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import type { Blow, WARDS } from "./hero.ts";
import type { MoveId } from "./moves.ts";
import type { Twist, TwistId } from "./twists.ts";

/** How strong it is, and how it comes: hunters are light, three together; a brute and a caster go in pairs. */
export type Role = "hunter" | "brute" | "caster" | "boss";
/** A camp to clear, an altar to hold, an elite to bring down, a light to run after, braziers to light with charged blows, a load to carry. */
export type SealKind = "camp" | "altar" | "elite" | "run" | "torches" | "load";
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
/** What the "armor" boost does there (WARDS in hero.ts). */
export type WardId = keyof typeof WARDS;
/** A blow with its name, and what to tell of it. */
export type Named = { name: string; says: string };
export interface Folk extends Record<Role, Kind> {
  /** Of what they throw and raise from the ground: the body of it, and its light. */
  colors: readonly [string, string];
  /** The boss, as its bar names it. */
  name: string;
  /** What one meets there, for the menu. */
  says: string;
  arms: readonly [Arm, Arm];
  /** What the hero always holds there, in place of the sword. */
  blade: Blow & Named;
  ward: Named & { id: WardId };
  /** An arm an earlier dungeon had already, in the form it has here: what changes. */
  forms?: Partial<Record<Arm, Partial<Blow> & Named>>;
  /** How hard they strike there, times the usual: it makes one dungeon a bit harder than the one before. */
  harm: number;
  /** What holds the boss (seals.ts); larger dungeons have more camps. */
  seals: readonly SealKind[];
  /** The rule of its own the place has (twists.ts). */
  twist: Twist;
}

const twist = (id: TwistId, short: string, says: string): Twist => ({ id, short, says });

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
    blade: { name: "Gourdin", says: "Tu frappes lentement mais fort, et les monstres sont sonnés.", long: 0.55, lands: 0.22, reach: 1.7, harm: 14.5, shape: { open: 2.2 }, pose: "Attack vertical", stick: 1, stuns: 0.2 },
    ward: { id: "bone", name: "Bouclier d’os", says: "Tu prends deux fois moins de coups." },
    says: "Les morts se relèvent tant que le spectre est debout. Le mammouth charge : fais-le taper dans un mur.",
    twist: twist("risen", "Les morts reviennent", "Les monstres tombés se relèvent une fois : achève-les d’un coup chargé."),
  },
  camp: {
    hunter: kind("Bone Hyena", "pack", 5.4, "leap=Lunge", "🦴 😈"),
    brute: kind("Dune Scorpion", "stalk", 3.4, "burrow=Attack vertical, slam=Smash", "🦂 💢"),
    caster: kind("Carrion Vulture", "hover", 4.6, "dive=Lunge", "👁️ 🪶"),
    boss: kind("Pit Worm", "stalk", 3, "burrow=Uppercut, sweep=Attack horizontal, mortar=Launch | burrow=Uppercut, storm=Mine, wave=Smash", "🪱 🌪️ 🥵"),
    colors: ["#c79c5c", "#ffe08a"], name: "Le Ver de la fosse", arms: ["fan", "lance"], harm: 0.95, seals: ["camp", "altar", "elite"],
    blade: { name: "Sabre courbe", says: "Tu frappes vite et très large.", long: 0.3, lands: 0.1, reach: 1.7, harm: 8, shape: { open: 3.4 }, pose: "Attack horizontal", stick: 1 },
    ward: { id: "leather", name: "Cuir léger", says: "Tu esquives deux fois plus souvent et tu as un peu moins mal." },
    says: "On t’attaque d’en bas et d’en haut. Suis la terre qui bouge, et frappe ce qui vient de tomber ou de sortir.",
    twist: twist("horn", "Le cor d’appel", "Frappe celui qui sonne du cor avant qu’il appelle le camp voisin."),
  },
  necropolis: {
    hunter: kind("Urn Cobra", "pack", 4.4, "spit=Jab", "🐍 ☠️", { ring: 4.6 }),
    brute: kind("Scarab Guard", "stalk", 3, "charge=Push, slam=Uppercut", "🪲 ☀️", { shield: true }),
    caster: kind("Drowned Pharaoh", "keep", 3.2, "wave=Cast, bolt=Throw", "👑 🌊"),
    boss: kind("Judge of the Dead", "stalk", 2.8, "verdict=Attack horizontal, quake=Cast, cracks=Smash | verdict=Attack horizontal, beam=Aim, revive=Cast", "⚖️ 🖤 ⏳"),
    colors: ["#2f8f9c", "#ffd76a"], name: "Le Juge des morts", arms: ["staff", "dagger"], harm: 1.05, seals: ["run", "altar", "elite"],
    blade: { name: "Khépesh", says: "Enchaîne : ton troisième coup est plus fort.", long: 0.38, lands: 0.13, reach: 1.7, harm: 8.6, shape: { open: 2.4 }, pose: "Attack horizontal", stick: 1, combo: 1.5 },
    ward: { id: "mask", name: "Masque d’or", says: "Les coups de face ne te font presque rien." },
    says: "Le scarabée pare tout de face : passe derrière. Le Juge condamne une moitié du sol, puis l’autre.",
    twist: twist("masks", "Les masques d’or", "Un monstre masqué ne craint rien de face : passe derrière lui ou charge ton coup."),
  },
  cathedral: {
    hunter: kind("Bell Crab", "pack", 4.8, "dash=Punch", "🦀 🔔", { ring: 4 }),
    brute: kind("Broken Angel", "stalk", 3.2, "spin=Attack horizontal", "👼 💔"),
    caster: kind("Marsh Monk", "keep", 3.8, "heal=Cast, bolt=Throw", "🙏 🐙"),
    boss: kind("Rose Gargoyle", "stalk", 3.2, "jump=Plunge, storm=Cast, sweep=Sweep | jump=Plunge, spiral=Cast, star=Smash", "🌹 🦇 🗿"),
    colors: ["#5a6fc8", "#ff9ad0"], name: "La Gargouille à la rose", arms: ["chain", "lance"], harm: 0.8, seals: ["camp", "altar", "torches"],
    blade: { name: "Hallebarde", says: "Tu frappes loin, droit devant toi.", long: 0.46, lands: 0.17, reach: 2.8, harm: 12.2, shape: { wide: 0.9 }, pose: "Jab", stick: 2 },
    ward: { id: "blessing", name: "Bénédiction", says: "Une partie de la vie perdue te revient peu à peu." },
    forms: { lance: { name: "Lance de procession", says: "Elle repousse les monstres.", pushes: 1.2 } },
    says: "Le moine soigne les autres : commence par lui. L’ange tourne, puis a la tête qui tourne.",
    twist: twist("bells", "Les cloches sonnent", "Quand la cloche sonne, tu as des monstres plus rapides pendant un moment : garde tes distances."),
  },
  foundry: {
    hunter: kind("Cinder Hound", "stalk", 5.2, "fuse=Lunge", "🐕 🔥", { life: 0.8 }),
    brute: kind("Slag Golem", "stalk", 2.6, "slam=Smash, quake=Mine", "🪨 🌋", { life: 1.3, trail: true }),
    caster: kind("Kiln Imp", "keep", 4.2, "mortar=Throw", "😏 🧨"),
    boss: kind("Forge Colossus", "stalk", 2.8, "slam=Smash, star=Mine, mortar=Launch | rain=Launch, star=Mine, charge=Attack horizontal, slam=Smash", "🔨 ♨️ 💨", { trail: true }),
    colors: ["#5a3a34", "#ff8a2e"], name: "Le Colosse de la forge", arms: ["bomb", "hammer"], harm: 1.12, seals: ["elite", "run", "torches"],
    blade: { name: "Tisonnier rouge", says: "Ce que tu frappes brûle encore un peu.", long: 0.4, lands: 0.14, reach: 1.7, harm: 9, shape: { open: 2.4 }, pose: "Attack horizontal", stick: 1, burns: 1.6 },
    ward: { id: "spikes", name: "Plaque à pointes", says: "Qui te frappe de près se blesse." },
    forms: { hammer: { name: "Masse ardente", says: "Elle laisse des braises qui brûlent les monstres.", harm: 18, embers: 2 } },
    says: "Les chiens explosent : fais-les sauter au milieu des autres. Le sol brûle derrière les gros.",
    twist: twist("embers", "Les braises restent", "Là où tu abats un monstre, des braises restent au sol : n’y marche pas."),
  },
  junction: {
    hunter: kind("Cable Stalker", "pack", 5, "blink=Jab", "📡 ⚡", { ring: 5 }),
    brute: kind("Reactor Husk", "stalk", 2.8, "pull=Attack vertical, slam=Smash", "☢️ 💎"),
    caster: kind("Isotope Jelly", "keep", 3.4, "mines=Cast, bolt=Throw", "💡 🧪"),
    boss: kind("Core Crawler", "stalk", 3.6, "dash=Sweep, mines=Launch, bolt=Throw | beam=Aim, blink=Sweep, mines=Launch, dash=Sweep", "🕷️ ☢️ 🪫"),
    colors: ["#3f8f5a", "#9dff6a"], name: "Le Rampant du réacteur", arms: ["chain", "boomerang"], harm: 0.9, seals: ["load", "run", "camp"],
    blade: { name: "Matraque électrique", says: "Le courant saute sur un voisin.", long: 0.38, lands: 0.13, reach: 1.7, harm: 9.2, shape: { open: 2.4 }, pose: "Attack horizontal", stick: 1, jumps: 0.4 },
    ward: { id: "field", name: "Cœur", says: "Les trois prochains coups ne te touchent pas." },
    forms: {
      chain: { name: "Chaîne d’arcs", says: "Elle touche plus de monstres, moins fort.", harm: 7.6, shape: { links: 5 } },
      boomerang: { name: "Boomerang à décharge", says: "Il sonne les monstres.", harm: 8, stuns: 0.6 },
    },
    says: "On surgit dans ton dos, on t’attire, on mine le sol. Cours dans le sens du rayon.",
    twist: twist("current", "Le courant passe", "Quand le sol se marque, sors des bandes : le courant sonne aussi les monstres."),
  },
  launchsite: {
    hunter: kind("Solar Moth", "pack", 5, "crossfire=Launch", "🦋 🌟", { ring: 5.2 }),
    brute: kind("Lost Cosmonaut", "stalk", 3, "jump=Bat swing, slam=Smash", "🧑‍🚀 😵"),
    caster: kind("Orbital Sentinel", "keep", 3, "snipe=Aim", "🛰️ 🎯"),
    boss: kind("Star Eater", "stalk", 3, "pull=Cast, spiral=Smash, sweep=Sweep | eclipse=Plunge, pull=Cast, rain=Smash, blink=Sweep", "🌌 ☄️ 🌑"),
    colors: ["#5b4fa8", "#8ae6ff"], name: "Le Dévoreur d’étoiles", arms: ["frost", "fan"], harm: 1.1, seals: ["load", "torches", "altar", "elite"],
    blade: { name: "Lame de lumière", says: "Tu frappes de loin et tu renvoies les tirs.", long: 0.44, lands: 0.14, reach: 2.3, harm: 11.5, shape: { open: 2.4 }, pose: "Attack horizontal", stick: 1, parries: true },
    ward: { id: "mirror", name: "Miroir", says: "Les tirs repartent sur celui qui les a lancés." },
    forms: { fan: { name: "Éventail solaire", says: "Plus de lames, plus larges, plus légères.", harm: 3.6, shape: { throws: 7, speed: 14, fan: 1.5 } } },
    says: "Mets un mur entre toi et la sentinelle. Quand tout le sol s’allume, colle-toi au boss.",
    twist: twist("jets", "Les jets de vapeur", "Écarte-toi des marques, ou laisse la vapeur te pousser hors de danger."),
  },
};

/**
 * The groups of each dungeon, the boss apart: a small one has the first 4, a medium one the first 7, a large one all 10.
 * The camps of the seals are groups 1, 3, 5 and 8, the elite is the brute of group 2 (seals.ts). `h` hunter, `b` brute,
 * `c` caster. Each size has about the same life in all of them.
 */
const groups = (all: string): Record<DungeonSize, Role[][]> => {
  const list = all.split(" ").map((g) => [...g].map((k): Role => k === "h" ? "hunter" : k === "b" ? "brute" : "caster"));
  return { small: list.slice(0, 4), medium: list.slice(0, 7), large: list };
};
export const GROUPS: Record<DungeonId, Record<DungeonSize, Role[][]>> = {
  // few heavy ones, a wight behind to raise them
  barrows: groups("hh bbc hh bc hh bbc hh bc hh bc"),
  // big packs, the vultures apart
  camp: groups("hhhh bh hhhh cc hhhh bh hhhh bh cc hhhh"),
  // those that throw, behind a scarab
  necropolis: groups("hhh bcc hhc b hhh bcc hhc b bcc hhh"),
  // a monk in every group, to heal
  cathedral: groups("hhc bc hhc bc hhc bc hhc bc hhc bc"),
  // hounds in numbers about the golems
  foundry: groups("hhhh bhh hhhh cc hhhh bhh hhc bhh hhhh cc"),
  // small ambushes, one of each
  junction: groups("hhh hbc hc hc hbc hc hbc hc hbc hc"),
  // snipers behind a heavy one
  launchsite: groups("hhh bc cc bhh hhh bcc cc bc hhh bcc"),
};
