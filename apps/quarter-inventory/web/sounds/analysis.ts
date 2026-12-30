/** Every sound and piece of iso-config/game-sounds, and when the game plays it. Pure. */
import type { Rules } from "@iso-engine/game/types.ts";
import { LOOP_NAMES, RENDER_ORDER } from "../../../../libs/web/gameUi/sound/catalog.ts";
import { type MachineKind, machineKind } from "../../../../libs/web/gameUi/sound/effects/scene.ts";
import { materialOf } from "../../../../libs/web/gameUi/sound/effects/effects.ts";
import { firstAge, thing, type Thing } from "../inventory/thing.ts";

type Row = [name: string, label: string, when: string];
/** Family by family; an empty `when`: nothing in the game asks for it. */
const FAMILIES: Record<string, Row[]> = {
  "Gestes": [["pickup", "Ramasser", "On prend un objet, on reçoit quelque chose, on finit une fabrication."], ["chop", "Couper du bois", "On frappe un arbre."], ["pick", "Piocher", "On frappe de la pierre ou du minerai."], ["dig", "Creuser", "On prend de l’argile ou du sable."], ["flint", "Tailler le silex", "On fabrique un silex."], ["treeFall", "Arbre qui tombe", "L’arbre coupé tombe."], ["rockBreak", "Rocher qui casse", "Le rocher pioché cède."], ["headFlint", "Outil de silex", "S’ajoute au coup, avec un outil de silex."], ["headMetal", "Outil de métal", "S’ajoute au coup, avec du fer, du bronze ou de l’acier."], ["headPower", "Outil à moteur", "S’ajoute au coup, avec un outil motorisé."], ["sort", "Ranger", "On trie le sac."]],
  "Pas": [["stepGrass", "Pas dans l’herbe", "On marche dans l’herbe."], ["stepEarth", "Pas sur la terre", "On marche sur la terre."], ["stepWood", "Pas sur le bois", "On marche sur un chemin ou un pont."], ["stepStone", "Pas sur la pierre", "On marche sur la pierre."], ["stepWater", "Pas dans l’eau", "On marche dans l’eau."], ["stepSnow", "Pas dans la neige", "On marche dans la neige."], ["stepSand", "Pas dans le sable", ""]],
  "Construction": [["place", "Poser", "On pose, on déplace, on change le sol ou un chemin."], ["placeWood", "Poser en bois", "On pose un bâtiment de bois."], ["placeStone", "Poser en pierre", "On pose un bâtiment de pierre."], ["placeMetal", "Poser en métal", "On pose un bâtiment de métal."], ["placeSoft", "Poser en matière souple", "On pose un bâtiment souple, on dépose dans une réserve."], ["buildWood", "Fini en bois", "Un bâtiment de bois est terminé ou grandit."], ["buildStone", "Fini en pierre", "Un bâtiment de pierre est terminé ou grandit."], ["buildMetal", "Fini en métal", "Un bâtiment de métal est terminé ou grandit."], ["buildSoft", "Fini en matière souple", "Un bâtiment souple est terminé ou grandit."], ["demolish", "Démolir", "On démonte un bâtiment, on enlève un chemin."], ["puff", "Bouffée", "Un bâtiment pousse, à chaque temps."], ["thud", "Toit posé", "Le toit d’un bâtiment qui pousse se pose."]],
  "Écran": [["click", "Clic", "On clique un bouton."], ["hover", "Survol", "La souris passe sur un bouton."], ["confirm", "Accepté", "Un ordre est pris, un objectif fini."], ["error", "Refusé", "Le jeu refuse un geste."], ["menu", "Menu", "On ouvre un écran ou on annule."], ["notify", "Nouvelle", "Un habitant arrive, une commande est prête."], ["research", "Découverte", "Une recherche aboutit ou un âge commence."], ["alert", "Alerte", "Un problème apparaît."], ["bell", "Cloche", "Une fête ou un passage d’âge."]],
  "Ateliers et machines": [["workshop", "Atelier", "Près d’un atelier au travail."], ["campfire", "Feu de camp", "Près du feu de camp."], ["forge", "Forge", "De temps en temps près d’une forge."], ["saw", "Scie", "Près d’une scierie."], ["furnace", "Four", "Près d’un four."], ["press", "Presse", "Près d’une presse."], ["drill", "Foreuse", "Près d’une mine, d’une carrière ou d’un puits."], ["generator", "Générateur", "Près d’une centrale."], ["steam", "Vapeur", "De temps en temps près d’une machine à vapeur."], ["robot", "Robot", "De temps en temps près d’un atelier de robots."], ["belt", "Tapis roulant", "Près d’un tapis."], ["whistle", "Sifflet", ""]],
  "Lancement": [["countdown", "Compte à rebours", "Les dernières secondes avant le départ."], ["rocket", "Fusée", "La fusée décolle."], ["orbit", "Orbite", "La fusée arrive en orbite."]],
  "Ambiance et météo": [["wind", "Vent", "Toujours, plus fort en hauteur et sous la neige."], ["river", "Rivière", "Près de l’eau."], ["rain", "Pluie", "Quand il pleut."], ["downpour", "Averse", "Grosse pluie."], ["storm", "Orage", "Pluie très forte."], ["thunderNear", "Tonnerre proche", "Parfois sous la pluie."], ["thunderFar", "Tonnerre lointain", "Parfois sous la pluie."], ["leaves", "Feuilles", "Près des arbres."], ["insects", "Insectes", "Le jour, au sec."], ["crickets", "Grillons", "La nuit."], ["village", "Village", "Près des habitants."]],
  "Animaux et voix": [["bird", "Oiseau", "Le jour, en forêt."], ["blackbird", "Merle", "Le jour."], ["warbler", "Fauvette", "Le jour, en forêt."], ["owl", "Chouette", "La nuit."], ["crow", "Corbeau", "Le jour, en terrain ouvert."], ["gull", "Mouette", "Le jour, près de l’eau."], ["frog", "Grenouille", "La nuit, près de l’eau."], ["animal", "Bête", "Près des bêtes d’élevage, ou quand il en naît une."], ["wolf", "Loup", "Les loups approchent ou arrivent."], ["talk", "Voix", "Près des habitants."], ["knock", "Petits travaux", "Près des habitants, le jour."]],
  "Bateaux": [["hull", "Coque", "En bateau."], ["sail", "Voile", "En bateau à voile."], ["paddle", "Rame", "En pirogue ou radeau."], ["boatEngine", "Moteur de bateau", "En bateau à moteur."]],
};
const MATERIAL = /^(?:place|build)(Wood|Stone|Metal|Soft)$/;
const MOMENT: Record<string, string> = { jour: "le jour", nuit: "la nuit", pluie: "sous la pluie" };

interface File {
  type?: string;
  nom?: string;
  note?: string;
  moment?: string;
  ages?: number[];
  couches?: { instrument?: string }[];
}

export function sounds(rules: Rules, files: Readonly<Record<string, unknown>>): Thing[] {
  const all = files as Record<string, File>, out: Thing[] = [], done = new Set<string>();
  const add = (t: Thing) => (out.push(t), done.add(t.sound!));
  for (const [group, rows] of Object.entries(FAMILIES)) {
    for (const [name, label, when] of rows) {
      if (!all[name]) continue;
      const material = name.match(MATERIAL)?.[1];
      const builds = rules.builds.filter((b) =>
        material ? materialOf(b.cost) === material && name.startsWith("build") : name === "belt" ? false : !!(b.workshop || b.id === "campfire") && machineKind(b.id) === name as MachineKind
      );
      add(thing({ id: `son:${name}`, sound: name, group, name: label, age: material ? 0 : firstAge(builds), builds: material ? [] : builds.map((b) => b.id), text: [when || "Rien ne le demande.", ...(LOOP_NAMES as readonly string[]).includes(name) ? ["Il tourne en boucle."] : []], unused: !when }));
    }
  }
  const pieces = Object.entries(all).filter(([, f]) => f.type === "morceau");
  for (const [name, f] of pieces.sort((a, b) => Math.min(...a[1].ages ?? [0]) - Math.min(...b[1].ages ?? [0]))) {
    const ages = f.ages ?? [];
    add(thing({ id: `son:${name}`, sound: name, group: "Musiques", name: f.nom ?? name, age: Math.min(...ages), text: [`Joué ${MOMENT[f.moment ?? ""] ?? ""}, âge ${ages.join(", ")}.`, f.note ?? ""].filter(Boolean) }));
  }
  for (const name of Object.keys(all).filter((n) => !done.has(n)).sort()) {
    const inside = pieces.filter(([, f]) => f.couches?.some((c) => c.instrument === name)).map(([, f]) => f.nom);
    const instrument = name.startsWith("ins-"), unused = instrument ? !inside.length : !(RENDER_ORDER as readonly string[]).includes(name);
    add(thing({ id: `son:${name}`, sound: name, group: instrument ? "Instruments" : "Autres", name: instrument ? name.slice(4).replaceAll("-", " ") : name, text: [inside.length ? `Dans : ${inside.join(", ")}.` : "Aucun morceau ne s’en sert."], unused }));
  }
  return out;
}
