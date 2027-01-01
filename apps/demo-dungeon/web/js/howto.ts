/// <reference lib="dom" />
/** What there is to know of a game before one plays it: a sign and a line each, those of the buttons one will see. */
import { COUNTS as GUARDS, POSTS, SENSES } from "./stealth/guards.ts";
import type { OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { FIRE_QUARTERS, type QuarterId, STUFF, type Stuff } from "./fire/quarters.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { FOLK, type SealKind } from "./beasts/catalog.ts";
import { boostName } from "./beasts/names.ts";
import { giftName, GIFTS as GIFT_KINDS } from "./fire/gifts.ts";
import { BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { LOOKS } from "./shared/guide.ts";
import { HUES } from "./feast/draw.ts";
import { GIFTS } from "./feast/parade.ts";
import { FEAST_PLACES, type FeastId, GRUMPS } from "./feast/places.ts";
import { MARKS } from "./haul/draw.ts";
import { HAUL_PLACES, type HaulId } from "./haul/places.ts";
import { FINDS } from "./shared/finds.ts";
import { h } from "../../../../libs/web/dom.ts";
import { glyph } from "./ending.ts";
import type { Choice } from "./meta/app.ts";
import type { Place, PlayedId } from "./meta/places.ts";

type Line = [sign: string, says: string, color?: string];
const HOW: Record<PlayedId, Line[]> = {
  dungeon: [
    ["sword", "Frappe. Garde appuyé pour un coup chargé"],
    ["roll", "Esquive au tout dernier moment : le monstre est sonné"],
    ["seal", "Brise les sceaux, puis bats le boss. Les flèches te mènent au plus proche", LOOKS.dungeon],
  ],
  mission: [
    ["eye", "Reste hors des faisceaux. Dans la partie pâle, accroupi, on ne te voit pas", "#58e07a"],
    ["sneak", "Accroupi : lent, mais silencieux"],
    ["stone", "Le bouton lance l’outil du lieu : chaque lieu a le sien"],
    ["mission", "Suis les flèches jusqu’aux objets. À chaque objet pris, ils accélèrent", LOOKS.mission],
  ],
  fire: [
    ["drop", "Garde appuyé près d’un feu : le jet vise tout seul. Remplis ta cuve aux puits", "#8fd8ff"],
    ["people", "Quelqu’un appelle : va le chercher, ramène-le à la porte", LOOKS.fire],
    ["wave", "Barre jaune pleine : la grande vague éteint tout autour de toi", "#ffd23c"],
    ["shield", "Un bâtiment sauvé te donne un bouclier contre la chaleur", GIFT_KINDS.shield.color],
    ["house", "Perdu si la moitié des maisons brûle, ou si trop d’habitants disparaissent", "#ff5a4d"],
    ["flame", "Baril rouge près d’un feu : arrose-le ou recule, il explose", "#ff5a4d"],
  ],
  haul: [
    ["take", "Suis les flèches et prends les colis", MARKS.take],
    ["put", "Puis va les poser", MARKS.put],
    ["fast", "Une livraison finie te fait courir plus vite un moment", BOOSTS.speed],
    ["timer", "Chaque livraison te rend du temps. Sans traîner, les points montent jusqu’à ×5"],
  ],
  feast: [
    ["house", "Suis les flèches jusqu’à une porte : toute la maison se lève et te suit", HUES.door],
    ["feast", "Mène la file au feu de joie. Plus elle est longue, plus elle rapporte", HUES.square],
    ["heart", "4 invités ramenés donnent un cœur : il protège ta file une fois", "#ff6a5d"],
    ["close", "Ne coupe pas ta propre file : ceux de derrière s’arrêtent. Repasse vite les chercher", HUES.grump],
  ],
};
const DOES = { burst: "explose après un compte à rebours", embers: "sème des pages en feu", shock: "électrocute tant que le courant n’est pas coupé", again: "reprend feu : arrose deux fois" };

const SEALS: Record<SealKind, string> = {
  camp: "Sceau du camp : bats tous ceux qui le gardent", altar: "Sceau de l’autel : reste dans le cercle pendant les vagues",
  elite: "Sceau de l’élite : bats le grand monstre", run: "Sceau de lumière : touche-la, puis suis-la avant qu’elle s’éteigne",
  torches: "Sceau des braseros : allume-les tous avec des coups chargés avant qu’ils s’éteignent", load: "Sceau du colis : porte-le au cercle ; sans esquive, un coup le fait tomber",
};

/** The lines that only that place has. */
function own(p: Place, pick: Choice): Line[] {
  if (p.game === "dungeon") {
    const { says, seals, twist, blade, ward, arms } = FOLK[p.id as DungeonId], id = p.id as DungeonId;
    return [["star", `${twist.short} : ${twist.says}`, "#ff8ac6"], ["skull", says, "#ff8a5a"], ["sword", `${blade.name} : ${blade.says}`, "#ffd23c"], ["shield", `${ward.name} : ${ward.says}`, "#5ab4ff"], ["up", `Armes à trouver : ${arms.map((a) => boostName(a, id).toLowerCase()).join(", ")}`, "#ffc94a"], ...[...new Set(seals)].map((s): Line => ["seal", SEALS[s], "#b8a4ff"])];
  }
  if (p.game === "mission") {
    const { guards, loot, twist, tool, lookout, finds } = POSTS[p.id as OutpostPeople];
    return [["star", `${twist.short} : ${twist.says}`, "#ff8ac6"], ["stone", `${tool.name} : ${tool.says}`, "#5ab4ff"], ["up", `À ramasser : ${finds.map((f) => FINDS[f].name.toLowerCase()).join(", ")}`, "#7dff9a"], ["box", `À prendre : ${GUARDS[pick.size].loot} ${loot}`, "#ffd23c"], ...guards.map((g): Line => ["eye", `${g.name} : ${SENSES[g.sense].says}`, SENSES[g.sense].color]), ["eye", `${lookout.name} : ${lookout.says}`, lookout.color]];
  }
  if (p.game === "fire") {
    const { says, stuff, gifts, age } = FIRE_QUARTERS[p.id as QuarterId], bad = [...new Set(Object.values(stuff))].filter((s): s is Stuff => !!s && !!STUFF[s].does);
    return [["flame", says, "#ff7a4a"], ...bad.map((s): Line => ["flame", `${STUFF[s].name} : ${DOES[STUFF[s].does!]}`, STUFF[s].color]), ["star", `À ramasser : ${gifts.map((g) => giftName(g, age).toLowerCase()).join(", ")}`, "#ffffff"]];
  }
  if (p.game === "haul") return [["star", HAUL_PLACES[p.id as HaulId].says, "#ff8ac6"], ["box", `À ramasser : ${HAUL_PLACES[p.id as HaulId].finds.map((f) => FINDS[f].name.toLowerCase()).join(", ")}`, "#7dff9a"]];
  const grump = GRUMPS[FEAST_PLACES[p.id as FeastId]?.grump];
  if (p.game === "feast") return [["star", FEAST_PLACES[p.id as FeastId].says, "#ff8ac6"], ["eye", "Un buisson qui rit : un timide s’y cache", HUES.shy], ...FEAST_PLACES[p.id as FeastId].gifts.map((g): Line => ["box", `${GIFTS[g].name} : ${GIFTS[g].says.toLowerCase()}`, HUES.gift]), ...(p.age > 1 ? [["people", `${grump.name} : ${grump.says.toLowerCase()}`, HUES.grump] as Line] : [])];
  return [];
}
const line = ([sign, says, color]: Line): HTMLElement => h("li", {}, h("i", { class: "badge", style: color ? { color } : {} }, glyph(sign)), h("span", {}, says));
/** Of « La Grande Arène ». */
export const howToGrand = (): HTMLElement => h("ul", { class: "how" }, ...([
  ["arena", "Fais tes objectifs dans l’ordre que tu veux. Chaque jeu garde sa couleur et ses flèches. Touche un signe en haut pour y aller"],
  ["sword", "Un seul bouton : il prend, pose, arrose ou frappe. Ton arme reste jusqu’à la suivante"],
  ["heart", "Les cœurs, les armes et les boucliers se ramassent près des bâtiments", "#ff6a5d"],
  ["up", "Commandes : une arme, ou de la vitesse. Feux éteints : un bouclier. 4 invités : plus de vie", "#ffc94a"],
  ["timer", "Enchaîne vite, et change de jeu : les points montent jusqu’à ×5"],
  ["skull", "Perdu sans vie, ou si la moitié des maisons brûle", "#ff6a5d"],
] as Line[]).map(line));
/** Of « Les Mauvais Coups ». */
export const howToCity = (): HTMLElement => h("ul", { class: "how" }, ...([
  ["take", "Un seul bouton. D’abord les poches (par derrière) et les fenêtres ; chaque rang ouvre autre chose"],
  ["house", "▲ = le danger de ce qui est près. Le sac n’est à toi qu’à la planque (drapeau vert)"],
  ["eye", "Ne sois pas vu. Un habitant qui doute crie puis court chercher un gendarme : file, fonds-toi ou fais-le taire. 👁️ montre les vues"],
  ["sneak", "La tension du quartier monte : patrouilles, chasse… et le butin paie jusqu’à ×2. Cache-toi pour la calmer"],
  ["people", "Dès le rang 2, la foule te couvre. Mais courir, bondir ou frapper te fait remarquer"],
  ["sneak", "Chaque traqueur a sa parade. Un coup par derrière assomme. Méfie-toi des passants qui te suivent"],
  ["up", "Ranger fait monter en rang et donne des pouvoirs. Un coup non vu monte le combo, jusqu’à ×3", "#ffc94a"],
  ["star", "Au dernier rang, remplis la barre et rapporte le grand coffre. Carnet 📓 : suivre, masquer, défis", "#ffd23c"],
] as Line[]).map(line));
/** `all`: what is special to the place too. */
export const howTo = (p: Place, pick: Choice, all: boolean): HTMLElement =>
  h("ul", { class: "how" }, ...HOW[p.game].map(line), ...(all ? own(p, pick).map(line) : []), line(["gem", "Une relique est cachée ici : la gemme se remplit quand tu approches", "#ffd24a"]));
