/**
 * What the page « Documentation » tells (album.ts sorts it into cards): all that is special to the games (weapons, monsters,
 * guards, tools, gifts, rules), each said once with every place it is in. A thing with another name in a place (a weapon in another form, a gift of another age) stays one line. Read from the
 * data of the games, so that it follows them; only the words they do not have are here. Pure.
 */
import type { Arm } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { FOLK, type Kind, type SealKind } from "../beasts/catalog.ts";
import type { MoveId } from "../beasts/moves.ts";
import { BOOST_NAMES, boostName } from "../beasts/names.ts";
import { HUNTERS, JOBS, POWERS } from "../city/table.ts";
import { FEAST_PLACES, type FeastId, GRUMPS } from "../feast/places.ts";
import { GIFTS as TREATS } from "../feast/parade.ts";
import { BAND, CARPET, CART, PAIR, RIDDLE, type RuleId, type SearchId, SPREAD } from "../feast/rules.ts";
import { giftName, GIFTS } from "../fire/gifts.ts";
import { saysOf, SPECIALS } from "../foundry/picks.ts";
import { MAKE_NAMES } from "../foundry/types.ts";
import { HAUL_PLACES, type HaulId } from "../haul/places.ts";
import { PAIRS, SAYS as NIGHT } from "../horde/table.ts";
import { FINDS } from "../metro/about.ts";
import { type Burns, FIRE_QUARTERS, type QuarterId, STUFF, type Stuff } from "../fire/quarters.ts";
import { type Place, type PlayedId, placesOf } from "../meta/places.ts";
import { type FindId, FINDS as LYING } from "../shared/finds.ts";
import { type Gait, POSTS, SENSES } from "../stealth/guards.ts";
import { FACES } from "../meta/faces.ts";

/** The games with a path of places; those without one. To add one: its id here, its lines in `OWN` or `APART`. */
export const PLACED = ["dungeon", "feast", "fire", "mission", "haul"] as const satisfies readonly PlayedId[];
export const AGELESS = { city: FACES.city, horde: FACES.horde, metro: FACES.metro, foundry: FACES.foundry } as const;
export type AgelessId = keyof typeof AGELESS;
/** In the order of the games. */
export const BOOK: readonly BookId[] = [...PLACED, ...Object.keys(AGELESS) as AgelessId[]];
export type BookId = typeof PLACED[number] | AgelessId;
/** What a line is: its name as a filter, its glyph. */
export const KINDS = {
  rule: { name: "Mécaniques", sign: "star" }, loot: { name: "Butins", sign: "gem" }, weapon: { name: "Armes", sign: "sword" }, ward: { name: "Protections", sign: "shield" },
  bonus: { name: "Bonus", sign: "box" }, tool: { name: "Outils", sign: "stone" }, foe: { name: "Ennemis", sign: "axe" }, boss: { name: "Boss", sign: "skull" },
  seal: { name: "Sceaux", sign: "seal" }, danger: { name: "Dangers", sign: "flame" },
} as const;
export type KindId = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as KindId[];
/** `as`: its name there, when it is not that of the line. */
export interface Entry { kind: KindId; name: string; says: string; as?: string }
/** A place, or a whole game that has none (no age). */
export interface Where { id: string; name: string; age?: number }
/** Where a thing is, what it does there and what it is called there. */
export interface Use { place: Where; game: BookId; says: string; as?: string }
export interface Line { kind: KindId; name: string; uses: Use[] }
/** What is asked for; missing: all. `shared`: only what is in several games. */
export interface Filter { game?: BookId; kind?: KindId; age?: number; shared?: boolean }

/** One effect, one text: said the same in every game that has it (the seconds stay those of the place). */
const ONE: Record<string, string> = {
  "Bottes légères": "Tu cours plus vite", "Manteau gris": "On met bien plus de temps à te voir", "Pas feutrés": "Tes pas ne font plus de bruit",
  "Seconde chance": "Une vie de plus", "Sablier": "+12 secondes", "Aimant": "Ce qui se ramasse vient à toi",
};
/** One name, but not quite the same from one game to another: the difference, said plainly. */
export const NOTES: Record<string, string> = {
  "Cœur": "Il encaisse les coups à ta place. Au Donjon : trois coups. Partout ailleurs : un seul.",
  "Gel": "Ce qui menace s’arrête : les grognons à la Fête, le feu à l’Incendie, la horde dans Jusqu’à l’aube.",
  "Intouchable": "Rien ne t’atteint : à la Fête c’est ta file qui ne se coupe pas, à l’Incendie c’est la chaleur.",
  "Leurre": "Un faux toi attire ceux qui te suivent. Fête : un tambour. Mission : tu le lances. Mauvais coups : ton bond le laisse.",
  "Brouilleur": "En Mission tu le lances. En Livraison tu le ramasses et il agit tout seul.",
  "Pot fumigène": "En Mission tu le lances. Dans les Mauvais Coups il part seul quand on t’attrape.",
  "Dos solide": "En Livraison les colis ne te ralentissent plus. Dans les Mauvais Coups le sac pèse moitié moins.",
  "Points doubles": "À la Fête : la prochaine arrivée seulement. Au Métro : un moment.",
  "Le vent tourne": "Même nom, deux règles : à l’Incendie le vent pousse le feu, en Mission il porte ton odeur.",
  "Les jets de vapeur": "Au Donjon ils te sauvent ou te brûlent. En Livraison ils font tomber les colis.",
};
const entry = (kind: KindId, name: string, says: string, as?: string): Entry => ({ kind, name, says: ONE[name] ? `${ONE[name]}${/ \([\d,]+ s\)/.exec(says)?.[0] ?? ""}.` : says, ...(as && as !== name && { as }) });
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const num = (n: number) => String(n).replace(".", ",");

// ---- the dungeons
/** What each arm does in its plain form; a dungeon may have its own (`forms` in catalog.ts). */
const ARM_SAYS: Record<Arm, string> = {
  lance: "Traverse tous les monstres en ligne, loin devant toi.", staff: "Tire de loin, droit devant.",
  hammer: "Lent et très fort : frappe tout autour, sonne et brise les boucliers.", boomerang: "Traverse les monstres à l’aller et au retour.",
  fan: "Lance cinq couteaux en éventail.", dagger: "Très rapide, de tout près : chaque coup te rend de la vie.",
  chain: "L’éclair saute d’un monstre à l’autre.", bomb: "Explose sur un groupe et brise les boucliers.", frost: "Tir rapide qui ralentit les monstres.",
};
const MOVE_SAYS: Record<MoveId, string> = {
  leap: "te saute dessus", hop: "avance par bonds", dash: "traverse en ligne droite", blink: "surgit dans ton dos", fuse: "s’allume et explose près de toi",
  spit: "crache et salit le sol", crossfire: "tire en même temps que sa bande", dive: "plonge du ciel", slam: "frappe le sol autour de lui", charge: "charge tout droit",
  boulder: "lance un rocher", burrow: "passe sous terre et ressort sous tes pieds", spin: "tourne sur lui-même, puis a la tête qui tourne", pull: "t’attire, puis éclate",
  jump: "saute très haut et retombe sur toi", bolt: "tire là où tu vas", quake: "fait trembler le sol sous tes pieds", mortar: "lance des bombes en cloche",
  wave: "envoie une vague avec un seul passage", mines: "mine le sol autour de toi", snipe: "vise longtemps, puis tire très loin", heal: "soigne les autres",
  revive: "relève les morts", sweep: "balaie large devant lui", cracks: "ouvre trois fissures", storm: "tire des anneaux de projectiles", spiral: "tire en spirale",
  star: "frappe en croix, puis en diagonale", rain: "fait pleuvoir des projectiles", beam: "fait tourner un rayon", eclipse: "frappe tout le sol, sauf près de lui",
  verdict: "frappe une moitié du sol, puis l’autre",
};
/** The monsters by their name in the rigger; those that also guard a mission have the same name there (guards.ts), to be one line. */
export const BEAST_NAMES: Record<string, string> = {
  "Bog Toad": "Crapaud", "Mound Troll": "Troll du tertre", "Barrow Wight": "Spectre des tombes",
  "Bone Hyena": "Hyène", "Dune Scorpion": "Scorpion des dunes", "Carrion Vulture": "Vautour",
  "Urn Cobra": "Cobra", "Scarab Guard": "Scarabée gardien", "Drowned Pharaoh": "Pharaon noyé",
  "Bell Crab": "Crabe", "Broken Angel": "Ange brisé", "Marsh Monk": "Moine des marais",
  "Cinder Hound": "Chien de braise", "Slag Golem": "Golem de scories", "Kiln Imp": "Diablotin du four",
  "Cable Stalker": "Rôdeur des câbles", "Reactor Husk": "Carcasse du réacteur", "Isotope Jelly": "Méduse",
  "Solar Moth": "Papillon solaire", "Lost Cosmonaut": "Cosmonaute perdu", "Orbital Sentinel": "Sentinelle orbitale",
};
const SEALS: Record<SealKind, [string, string]> = {
  camp: ["Sceau du camp", "Bats tous ceux qui le gardent."], altar: ["Sceau de l’autel", "Reste dans le cercle pendant les vagues."],
  elite: ["Sceau de l’élite", "Bats le grand monstre."], run: ["Sceau de lumière", "Touche-la, puis suis-la avant qu’elle s’éteigne."],
  torches: ["Sceau des braseros", "Allume-les tous avec des coups chargés avant qu’ils s’éteignent."], load: ["Sceau du colis", "Porte-le au cercle : plus d’esquive, et un coup le fait tomber."],
};
const moves = (list: Kind["moves"]) => list.map(([id]) => MOVE_SAYS[id]).join(" · ");
const beast = (k: Kind): Entry => entry("foe", BEAST_NAMES[k.species] ?? k.species, `${upper(moves(k.moves))}.${k.shield ? " Pare les coups de face." : ""}${k.trail ? " Laisse un sol brûlant derrière lui." : ""}`);
function dungeon(id: DungeonId): Entry[] {
  const f = FOLK[id];
  return [
    entry("rule", f.twist.short, f.twist.says),
    entry("weapon", f.blade.name, `Ton arme de départ. ${f.blade.says}`),
    ...f.arms.map((a) => entry("weapon", BOOST_NAMES[a], f.forms?.[a]?.says ?? ARM_SAYS[a], boostName(a, id))),
    entry(f.ward.name === "Cœur" ? "bonus" : "ward", f.ward.name, f.ward.says),
    ...[f.hunter, f.brute, f.caster].map(beast),
    entry("boss", f.name, `${upper(moves(f.boss.moves))}.${f.boss.rage ? ` En rage : ${moves(f.boss.rage)}.` : ""}${f.boss.trail ? " Il laisse alors un sol brûlant derrière lui." : ""}`),
    ...[...new Set(f.seals)].map((s) => entry("seal", ...SEALS[s])),
  ];
}

// ---- the feasts
const RULES: Record<RuleId, [string, string]> = {
  hides: ["Cache-cache", "Un timide file à ton approche, vers une autre cachette."],
  ball: ["Le bal à deux couleurs", `Une maison rouge et une bleue qui se suivent dans ta file font un couple : +${PAIR} points.`],
  cart: ["Le chariot de douceurs", `Reste à côté du chariot : un cadeau toutes les ${num(CART.every)} secondes.`],
  band: ["La fanfare", `Rejoins-la : pendant ${BAND.lasts} secondes, rien ne coupe ta file et tu réveilles de plus loin.`],
  spread: ["La musique se propage", `Une lanterne allume la maison suivante. Arrive à temps : le bonus grandit à chaque maison, jusqu’à ×${SPREAD.most}.`],
  carpet: ["Les tapis lumineux", `Tu cours ${num(CARPET.fast)} fois plus vite dessus, avec ta file.`],
};
const SEARCHES: Record<SearchId, [string, string]> = {
  riddle: ["La devinette", `Un invité cherche son copain. Réveille la bonne maison juste après : +${RIDDLE} points.`],
  tracks: ["Les pas au sol", "Ils mènent à la cachette d’un timide."],
  bushes: ["Les faux buissons", "Un buisson qui ronfle cache un grognon : n’y va pas."],
  hotcold: ["Chaud ou froid", "Plus les ondes vont vite, plus un timide caché est près."],
};
function feast(id: FeastId): Entry[] {
  const f = FEAST_PLACES[id], g = GRUMPS[f.grump], own = [...(f.rule ? [RULES[f.rule]] : []), ...(f.search ? [SEARCHES[f.search]] : [])];
  return [
    ...own.map((o) => entry("rule", ...o)),
    entry("foe", g.name, `${g.says}. Absent en facile.`),
    ...f.gifts.map((t) => entry(t === "cracker" || t === "decoy" ? "tool" : "bonus", TREATS[t].name, `${TREATS[t].says}${TREATS[t].lasts ? ` (${TREATS[t].lasts} s)` : ""}.`)),
  ];
}

// ---- the fires
const DOES: Record<NonNullable<Burns["does"]>, string> = {
  burst: "Ça explose après un compte à rebours.", embers: "Ça sème des pages en feu.", shock: "Ça électrocute tant que le courant n’est pas coupé.", again: "Ça reprend feu : arrose deux fois.",
};
/** What each thing that bursts leaves behind (blaze.ts). */
const BURSTS: Partial<Record<Stuff, string>> = {
  dome: "Elle explose et sème des braises au loin.", steam: "Elle explose et te souffle au loin.", oil: "Ça explose et laisse une flaque qui reprend feu.", fuel: "Ils explosent : tout le quartier saute avec.",
};
function fire(id: QuarterId): Entry[] {
  const q = FIRE_QUARTERS[id], bad = [...new Set(Object.values(q.stuff))].filter((s): s is Stuff => !!s && !!STUFF[s].does);
  return [
    entry("rule", q.twist, q.says),
    ...bad.map((s) => entry("danger", STUFF[s].name, BURSTS[s] ?? DOES[STUFF[s].does!])),
    entry("danger", "Baril", "Contre un mur : il saute si le feu l’approche, arrose-le."),
    ...q.gifts.map((g) => entry("bonus", GIFTS[g].name, `${upper(GIFTS[g].says)}${GIFTS[g].holds ? ` (${GIFTS[g].holds} s)` : ""}.`, giftName(g, q.age))),
  ];
}

const found = (id: FindId): Entry => entry(id === "jammer" ? "tool" : "bonus", LYING[id].name, `${LYING[id].says}${LYING[id].lasts ? ` (${LYING[id].lasts} s)` : ""}.`);

// ---- the missions
const GAITS: Record<Gait, string> = { round: "Fait sa ronde", stand: "Reste sur place", fly: "Vole", doze: "Dort la moitié du temps" };
function mission(id: OutpostPeople): Entry[] {
  const p = POSTS[id];
  return [
    entry("loot", upper(p.loot), "À voler sans te faire repérer."),
    entry("rule", p.twist.short, p.twist.says),
    entry("tool", p.tool.name, `${p.tool.says} Revient en ${num(p.tool.rest)} s.`),
    ...p.guards.map((g) => entry("foe", g.name, `${GAITS[g.gait]}, ${SENSES[g.sense].says}.`)),
    entry("foe", p.lookout.name, `${upper(p.lookout.says)}.`),
    ...p.finds.map(found),
  ];
}

// ---- the deliveries: what each map puts in the way, and the kinds of parcels it asks for
const ORDERS: Record<string, [string, string]> = {
  m: ["La fabrication", "Porte les matières à l’atelier, puis le produit à sa porte."],
  t: ["Deux à la fois", "Deux commandes courent ensemble : choisis ton chemin."], r: ["La tournée", "Plusieurs portes à servir d’un coup."],
  g: ["La récolte", "Ramasse à plusieurs endroits avant de livrer."], x: ["Le choix", "Deux commandes proposées : prends la meilleure."],
  f: ["Colis fragile", "Un choc ou une lenteur lui coûte sa prime."],
};
function haul(id: HaulId): Entry[] {
  const h = HAUL_PLACES[id], kinds = Object.keys(ORDERS).filter((k) => h.order.split(" ").some((o) => o[0] === k));
  return [entry("rule", h.rule.short, h.rule.says), ...kinds.map((k) => entry("rule", ...ORDERS[k])), ...h.finds.map(found)];
}

const OWN: Record<typeof PLACED[number], (id: string) => Entry[]> = {
  dungeon: (id) => dungeon(id as DungeonId), feast: (id) => feast(id as FeastId), fire: (id) => fire(id as QuarterId), mission: (id) => mission(id as OutpostPeople), haul: (id) => haul(id as HaulId),
};

// ---- the games without places
const APART: Record<AgelessId, () => Entry[]> = {
  city: () => [
    ...Object.values(HUNTERS).map((k) => entry("foe", k.name, k.counter)),
    ...Object.values(POWERS).map((p) => entry(p.name === POWERS.decoy.name || p.name === POWERS.smoke.name ? "tool" : "bonus", p.name, p.says)),
    ...Object.values(JOBS).map((j) => entry("loot", j.name, `Rapporte : ${j.pays}. Risque : ${j.risk}.`.replaceAll("..", "."))),
  ],
  horde: () => [
    ...Object.entries(NIGHT).map(([id, b]) => entry(id === "tower" || id === "forge" ? "tool" : "bonus", b.does, `${b.says}.`)),
    ...PAIRS.map((p) => entry("rule", p.name, `Deux pouvoirs voisins : ${p.says}.`)),
  ],
  metro: () => Object.values(FINDS).map(([, name, says]) => entry("bonus", name, says)),
  foundry: () => SPECIALS.map((s) => entry("tool", MAKE_NAMES[s], `${upper(saysOf(s).replace(/^[^:]*: /, ""))}.`)),
};
/** All a place of the five games has, its own rule first. */
export const entriesOf = (game: typeof PLACED[number], id: string): Entry[] => OWN[game](id);
/** All a game without places has. */
export const entriesApart = (game: AgelessId): Entry[] => APART[game]();
/** What makes two entries the same thing, wherever they are. */
export const keyOf = ({ kind, name }: { kind: KindId; name: string }): string => `${kind} ${bare(name).toLowerCase()}`;
/** In the order of the alphabet, whatever the article before it. */
const order = new Intl.Collator("fr"), bare = (name: string) => name.replace(/^(les? |la |l’)/i, "");
/** What a game has, place by place; one without places is its own. */
const told = (game: BookId): [Where, Entry[]][] => game in AGELESS ? [[{ id: game, name: AGELESS[game as AgelessId].name }, APART[game as AgelessId]()]] : placesOf(game as typeof PLACED[number]).map((p: Place) => [p, OWN[game as typeof PLACED[number]](p.id)]);
function gather(): Line[] {
  const all = new Map<string, Line>();
  for (const game of BOOK) for (const [place, entries] of told(game)) for (const { kind, name, says, as } of entries) {
    const key = keyOf({ kind, name }), line = all.get(key) ?? { kind, name, uses: [] };
    if (!line.uses.some((u) => u.place.id === place.id)) line.uses.push({ place, game, says, ...(as && { as }) });
    all.set(key, line);
  }
  return [...all.values()].sort((a, b) => order.compare(bare(a.name), bare(b.name)));
}
/** Every thing once; the same name of the same kind in several places or games is one line. */
export const LINES: readonly Line[] = gather();
export const AGES: readonly number[] = [...new Set(LINES.flatMap((l) => l.uses.flatMap((u) => u.place.age ?? [])))].sort((a, b) => a - b);
/** Where a line answers what is asked for; none: it is not shown. */
export const usesIn = (l: Line, { game, kind, age, shared }: Filter): Use[] => (kind && l.kind !== kind) || (shared && new Set(l.uses.map((u) => u.game)).size < 2) ? [] : l.uses.filter((u) => (!game || u.game === game) && (!age || u.place.age === age));
