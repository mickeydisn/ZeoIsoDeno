/**
 * The thirty-six decks (ARENAS.md 1): one for each place of the five action games. Their pieces are kinds of the quarters
 * of the game, drawn by its kits. A name means the same drawing in all of them (arena_test.ts checks it). Pure data.
 */
import { FEAST_PLACES, type FeastId } from "../feast/places.ts";
import { FIRE_QUARTERS, type QuarterId } from "../fire/quarters.ts";
import { HAUL_PLACES, type HaulId } from "../haul/places.ts";
import { PLACES } from "../meta/places.ts";
import { FOLK } from "../beasts/catalog.ts";
import { POSTS } from "../stealth/guards.ts";
import { type DungeonId, DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type OutpostPeople, OUTPOSTS } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { familyAt, placeOfDeck, toldOf } from "./places.ts";
import { ANSWER, doesOf } from "./effects.ts";
import { type ActionId, ACTIONS, type Deck, type DeckId, type DeckPiece, type Role } from "./types.ts";

/** A second quarter where one is not enough: that of the stores for deliveries. */
const ALSO: Partial<Record<DeckId, string>> = {};
interface Told { from: string; also?: string; needs: string; pieces: string }
/** Pieces: `target:Name:role,role`, one by `;`. */
const haul = (id: HaulId, needs: string, pieces: string): Told => ({ from: HAUL_PLACES[id].craft, also: HAUL_PLACES[id].store, needs, pieces });
const feast = (id: FeastId, needs: string, pieces: string): Told => ({ from: FEAST_PLACES[id].from, needs, pieces });
const fire = (id: QuarterId, needs: string, pieces: string): Told => ({ from: FIRE_QUARTERS[id].from, needs, pieces });

const TOLD: Record<string, Told> = {
  // a dungeon and an outpost with their own buildings (places.ts)
  ...Object.fromEntries([...Object.keys(DUNGEONS), ...Object.keys(OUTPOSTS)].map((id) => [id, { from: placeOfDeck(id), ...toldOf(id) }])),
  fire1: fire("fire1", "elder", "elder:Hutte de l’ancien:burn,home;hides:Tente aux peaux:burn;niche:Niche des offrandes:burn;rack:Râtelier:burn;stars:Pierre aux étoiles:decor;totem:Le Totem:landmark,burn"),
  fire2: fire("fire2", "long", "long:Longue salle:burn,home;inks:Atelier des encres:burn;tablets:Tablettes:decor;hives:Ruches:decor;elder:Hutte de l’ancien:burn;tower:Tour du savoir:burn,post;niche:Niche des offrandes:burn;hall:La Grande Maison:landmark,burn"),
  fire3: fire("fire3", "script", "script:Scriptorium:burn,home;library:Bibliothèque:burn;desks:Pupitres:decor;herbs:Jardin des simples:decor;loft:Grenier aux livres:burn;alchemy:Laboratoire de l’alchimiste:burn;tablets:Tablettes:decor;belfry:Le Beffroi:landmark,burn"),
  fire4: fire("fire4", "wing", "wing:Aile de l’académie:burn,home;library:Bibliothèque:burn;glass:Serre:decor;scope:Lunette:burn,post;script:Scriptorium:burn;theatre:Théâtre:decor;dome:Grande coupole:burn;observatory:L’Observatoire:landmark,burn"),
  fire5: fire("fire5", "study5", "study5:Maison des études:burn,home;calc5:Machine à calculer:burn,work;press5:Imprimerie:burn,work;palm5:Serre aux palmiers:decor;plans5:Salle des plans:burn;light5:Phare à huile:burn;watchtower:Tour de veille:post,burn;lighthouse:Le Grand Phare:landmark,burn"),
  fire6: fire("fire6", "lab6", "lab6:Laboratoire:burn,home;volt6:Transformateur:burn;tape6:Salle des bandes:burn;palm5:Serre aux palmiers:decor;brain6:Cerveau électrique:burn;radio6:Radio:burn,post;sky6:Toit aux étoiles:burn;antenna:La Grande Antenne:landmark,burn"),
  fire7: fire("fire7", "study7", "study7:Maison d’étude:burn,home;chiplab:Labo des puces:burn;garden7:Jardin secret:decor;gym7:Gymnase:burn;memory7:Salle des mémoires:burn;radar7:Radar:burn,post;control7:Salle de contrôle:burn;launchpad:Le Pas de tir:landmark,burn"),
  haul1: haul("haul1", "slab1 reserve", "slab1:Pierre plate:work;reserve:Réserve:store,burn;hearth1:Foyer:work,burn;bench:Banc:decor;well:Puits:decor;school1:Le Cercle des apprentis:landmark,work"),
  haul2: haul("haul2", "carpenter granary", "carpenter:Charpentier:work,burn;granary:Grenier:store,burn;kiln:Four:work;stock:Cache:store;ropewalk:Corderie:work,burn;loom:Métier à tisser:work,burn;stonecutter:Tailleur de pierre:work;smelter:La Fonderie:landmark,work"),
  haul3: haul("haul3", "forge barn", "forge:Forge:work,burn;barn:Grange:store,burn;bakery:Boulangerie:work,burn;timber:Halle au bois:store,burn;framer:Charpentier:work,burn;alchemist:Scriptorium:work,burn;strong:Cave voûtée:store;waterwheel:La Roue à eau:landmark,work"),
  haul4: haul("haul4", "paper4 market", "paper4:Papeterie:work,burn;market:Halle du marché:store,burn;salt4:Saline:work;sand4:Lavoir à sable:work;book4:Reliure:work,burn;cone4:Verrerie:work;ware:Grand magasin:store;steel4:La Grande Aciérie:landmark,work"),
  haul5: haul("haul5", "gear5 iron5", "gear5:Engrenages:work,burn;iron5:Dépôt de fer:store;pipe5:Tuyauterie:work;tool5:Outillage:work,burn;jar5:Dépôt de jarres:store;foundry5:Fonderie à vapeur:work;cellar5:Cellier:store;greatforge:La Grande Forge:landmark,work"),
  haul6: haul("haul6", "wire6 rack6", "wire6:Tréfilerie:work,burn;rack6:Grand rayonnage:store,burn;bulb6:Ampoulerie:work;cold6:Chambre froide:store;can6:Boîtes:work;cannery6:Conserverie:work;powerplant:Centrale électrique:decor,work;mill6:La Grande Minoterie:landmark,work"),
  haul7: haul("haul7", "alloyfurnace hangar7", "alloyfurnace:Four à alliages:work,burn;hangar7:Hangar:store,burn;plasticworks:Plasturgie:work;hive7:Ruche:store;hullworks:Coques:work;sphere7:Sphère:store;fuelplant:Carburants:work,burn;refinery:La Grande Raffinerie:landmark,work"),
  feast1: feast("feast1", "hut", "hut:Hutte:home,burn;oval:Hutte ovale:home,burn;twin:Huttes jumelles:home,burn;patch:Potager:decor;shade:Auvent:decor;racks:Séchoirs:decor;pit:Foyer creux:decor;longhut:La Longue Hutte:landmark,home"),
  feast2: feast("feast2", "cabin2", "cabin2:Chalet:home,burn;lodge2:Grand chalet:home,burn;garden2:Jardin:decor;porch2:Porche:decor;orchard2:Verger:decor;shed2:Appentis:decor;hall2:La Maison commune:landmark,home"),
  feast3: feast("feast3", "house3", "house3:Maison à colombages:home,burn;wing3:Aile basse:home,burn;work3:Échoppe:home,burn;orchard3:Verger:decor;garden2:Jardin:decor;porch2:Porche:decor;gate3:Porte du bourg:home,post;turret3:La Tourelle:landmark,home"),
  feast4: feast("feast4", "town4", "town4:Maison de ville:home,burn;step4:Maison en terrasses:home,burn;garden4:Jardin:decor;cafe4:Café:decor;tall4:Maison haute:home,burn;terrace4:Toits plats:home,burn;gate4:Porte des sables:home,post;turret4:La Tour du guetteur:landmark,home"),
  feast5: feast("feast5", "brick5", "brick5:Maison de brique:home,burn;loft5:Loft:home,burn;cafe5:Café:decor;garden5:Jardin:decor;block5:Immeuble:home,burn;corner5:Maison d’angle:home,burn;cab5:Kiosque:decor;lift5:La Tour à ascenseur:landmark,home"),
  feast6: feast("feast6", "ring6", "ring6:Maison ronde:home,burn;wave6:Maison vague:home,burn;garden6:Jardin:decor;play6:Aire de jeux:decor;prow6:Maison proue:home,burn;twin6:Tours jumelles:home;pods6:Cocons:home;spire6:La Flèche:landmark,home"),
  feast7: feast("feast7", "pod7", "pod7:Capsule:home,burn;leaf7:Tour feuille:home,burn;court7:Cour perchée:decor,home,burn;shuttle7:Navette:home,burn;greens7:La Tour jardin:landmark,home"),
};

/** The pieces of a deck with what they do. Four are bronze (its needs first, among them what answers its danger), the landmark is gold, the rest silver. */
function piecesOf(id: DeckId, game: ActionId, told: Told): { pieces: DeckPiece[]; needs: string[] } {
  const raw = told.pieces.split(";").map((s) => {
    const [target, name, roles] = s.split(":");
    return { target, name, roles: roles.split(",") as Role[] };
  });
  const does = doesOf(id, game, raw), needs = told.needs.split(" "), answer = ANSWER[game], gold = (i: number) => raw[i].roles[0] === "landmark";
  const has = (i: number) => does[i].some((e) => e.id === answer);
  if (answer && !raw.some((p, i) => needs.includes(p.target) && has(i))) needs.push(...raw.filter((_, i) => !gold(i) && has(i)).slice(0, 1).map((p) => p.target));
  const bronze = new Set([...needs, ...raw.filter((p, i) => !gold(i) && !needs.includes(p.target)).map((p) => p.target)].slice(0, 4));
  return { needs, pieces: raw.map((p, i): DeckPiece => ({ ...p, does: does[i], tier: gold(i) ? "gold" : bronze.has(p.target) ? "bronze" : "silver" })) };
}
/** The twist of a deck is that of its place, said where its game is. */
function twistOf(game: ActionId, id: DeckId): { twist: string; says: string } {
  if (game === "fire") {
    const { twist, says } = FIRE_QUARTERS[id as QuarterId];
    return { twist, says };
  }
  const { short: twist, says } = game === "dungeon" ? FOLK[id as DungeonId].twist : game === "mission" ? POSTS[id as OutpostPeople].twist : game === "haul" ? HAUL_PLACES[id as HaulId] : FEAST_PLACES[id as FeastId];
  return { twist, says };
}
export const DECKS = {} as Record<DeckId, Deck>;
for (const p of PLACES) {
  if (!ACTIONS.includes(p.game as ActionId)) continue;
  const t = TOLD[p.id], id = p.id as DeckId;
  if (t.also) ALSO[id] = t.also;
  DECKS[id] = { id, game: p.game as ActionId, age: p.age, name: p.name, from: t.from, ...piecesOf(id, p.game as ActionId, t), ...twistOf(p.game as ActionId, id) };
}
export const DECK_IDS = Object.keys(DECKS) as DeckId[];
export const isDeck = (id: string): id is DeckId => Object.hasOwn(DECKS, id);
/** The quarters its pieces are drawn from. */
export const quartersOf = (id: DeckId): string[] => [DECKS[id].from, ...(ALSO[id] ? [ALSO[id]!] : [])];
/** The one that has this kind. */
export function quarterOf(id: DeckId, target: string): string {
  const q = quartersOf(id).find((q) => Object.hasOwn(familyAt(q).kinds, target));
  if (!q) throw new Error(`${id}: no kind ${target}`);
  return q;
}
/** These kinds of a quarter and those they cannot stand without: what towers and ends go on, what comes with them. */
export function withHosts(quarter: string, targets: readonly string[]): string[] {
  const { kinds } = familyAt(quarter), all = new Set(targets);
  for (const t of all) {
    const k = kinds[t], host = k.how === "hall" && k.roof ? k.roof : undefined;
    for (const other of [host, k.tower && !host ? Object.keys(k.tower)[0] : undefined, k.with, k.beside, k.onto?.kind]) if (other && kinds[other]) all.add(other);
  }
  return [...all];
}
