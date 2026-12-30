/** The inhabitants, animals, carriers, boats and trains the game draws. Pure. */
import { tradeOf } from "@iso-engine/game/people/trades.ts";
import { CRAFTS } from "@iso-engine/game/water/sailing.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { type Trade, TRADES } from "@iso-engine/asset/isoLife/living/people.ts";
import { type Beast, BEASTS } from "@iso-engine/asset/isoLife/living/animals.ts";
import { firstAge, thing, type Thing } from "../inventory/thing.ts";

const PEOPLE: Record<Trade, [string, string]> = {
  miner: ["Mineur", "Tire la pierre et le minerai à son poste."], carrier: ["Porteur", "Porte les objets d’un endroit à l’autre."], builder: ["Bâtisseur", "Va sur les chantiers, apporte et construit."], farmer: ["Fermier", "Cultive et soigne les pousses."], cook: ["Cuisinier", "Prépare la nourriture."], smith: ["Artisan", "Travaille dans un atelier."], scholar: ["Savant", "Étudie à l’école."], fisher: ["Pêcheur", "Pêche."], none: ["Habitant", "Sans métier : marche, s’assoit, ramasse."],
};
const ANIMALS: Record<Beast, [name: string, meat: string[]]> = { sheep: ["Mouton", ["meat", "hide"]], cow: ["Vache", ["meat", "hide"]], hen: ["Poule", ["meat"]], deer: ["Cerf", ["meat"]], wolf: ["Loup", []], boar: ["Sanglier", ["hide"]], horse: ["Cheval", ["meat", "hide"]], rabbit: ["Lapin", ["meat", "hide"]] };
const BOATS: [look: string, name: string, age: number][] = [["peniche", "Péniche", 2], ["vapeur", "Bateau à vapeur", 5], ["cargo", "Cargo", 6]];

export function beings(rules: Rules): Thing[] {
  const life = (name: string, gesture: string) => ({ sheet: `life_${name}`, label: `${name}_${gesture}` });
  const people = TRADES.map((t) => {
    const builds = t === "none" || t === "builder" ? [] : rules.builds.filter((b) => tradeOf(b, rules.settings.foods) === t);
    return thing({ id: `etre:${t}`, name: PEOPLE[t][0], group: "Habitants", age: firstAge(builds) || 1, text: [PEOPLE[t][1]], builds: builds.map((b) => b.id), pics: ["f", "m"].map((s) => life(`man_${t}_${s}`, "walk")) });
  });
  const hero = thing({ id: "etre:astronaut", name: "Le naufragé", group: "Habitants", age: 1, text: ["Le personnage du joueur."], pics: [life("man_astronaut", "walk")] });
  const animals = BEASTS.map((b) => {
    const pens = rules.builds.filter((x) => x.herd && (x.herd.kind === "goat" ? "sheep" : x.herd.kind) === b);
    const text = b === "wolf" ? "Vient la nuit attaquer le village." : [pens.length ? "Élevé dans les enclos." : "", ANIMALS[b][1].length ? "Se chasse à l’état sauvage." : ""].join(" ").trim();
    return thing({ id: `etre:${b}`, name: ANIMALS[b][0], group: "Animaux", age: b === "wolf" ? 1 : firstAge(pens) || 1, text: [text], builds: pens.map((x) => x.id), items: ANIMALS[b][1], pics: [{ sheet: `life_beast_${b}`, label: `beast_${b}_walk` }] });
  });
  const veh = (id: string, name: string, age: number, group: string, text: string, items: string[] = []) => thing({ id: `etre:${id}`, name, group, age, text: [text], items, pics: [{ sheet: `life_veh_${id}`, label: `veh_${id}` }] });
  const boats = [
    ...CRAFTS.map((c) => veh(c.id, c.name, c.age, "Bateaux", `Bateau du joueur, cale de ${c.hold}.${c.id === "voilier" ? " Porte aussi des marchandises." : ""}`, c.cost.map((s) => s.id))),
    ...BOATS.map(([id, name, age]) => veh(id, name, age, "Bateaux", "Porte les marchandises sur l’eau.")),
  ];
  const gear = [...new Set(rules.settings.carriers?.flatMap((c) => c.cost.map((s) => s.id)) ?? [])];
  const carriers = [
    veh("charrette", "Charrette", 3, "Porteurs et véhicules", "Porte les échanges sur les routes, tirée par un cheval.", gear),
    veh("robot_porteur", "Robot porteur", 7, "Porteurs et véhicules", "Porte les objets tout seul."),
    veh("avion", "Avion cargo", 7, "Porteurs et véhicules", "Porte les échanges par les airs."),
  ];
  const mono = rules.settings.mono, rail = (id: string, name: string, kit: string, text: string, cost: { id: string }[] = []) =>
    thing({ id: `etre:${id}`, name, group: "Trains", age: 6, text: [text], items: cost.map((s) => s.id), pics: [{ sheet: `3d-monorail_${kit}`, label: `3d-monorail_${kit}_wall_0_1` }] });
  const trains = mono ? [
    rail("locomotive", "Locomotive du monorail", "locomotives", "Tire les wagons sur la voie.", mono.train),
    rail("wagon", "Wagon à conteneurs", "conteneurs", "Porte les marchandises."),
    thing({ id: "etre:vieux_train", name: "Ancien train", group: "Trains", text: ["Dessins de l’ancien train, remplacé par le monorail."], pics: [{ sheet: "Train", label: "monorail_trainFront" }], unused: true }),
  ] : [];
  return [hero, ...people, ...animals, ...boats, ...carriers, ...trains];
}
