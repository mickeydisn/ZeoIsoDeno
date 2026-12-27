/** What this game changes in the rules of the land, where it is drawn another size. Pure. */
import { withHandHelp } from "../../../../../libs/engine/game/handHelp.ts";
import { withLandings } from "../../../../../libs/engine/game/landings.ts";
import { livelyRules } from "../../../../../libs/engine/game/lively.ts";
import { shorterGame } from "../../../../../libs/engine/game/pace.ts";
import type { ObjectiveDef, Rules } from "../../../../../libs/engine/game/types.ts";

/** Its trains are big beside a person (libs/engine/asset/isoLife/scale.ts): each car takes 3 tiles of track. */
export const CAR_TILES = 3;

/** A high bridge: the wood of any bridge, and the stone of its piers for each tile. */
export const HIGH_BRIDGE = { needs: "pont_pierre", cost: [{ id: "stone", n: 2 }] };

/** A canal: the stone of its banks, more for each level dug below the first; 2 or 3 tiles wide from the age of the big boats. */
export const CANAL = { age: 3, wideAge: 5, cost: [{ id: "stone", n: 2 }], deep: [{ id: "stone", n: 1 }] };

/** The great viaduct: its deck is a rail bridge, 6 levels over its plot, and the trains that take it go faster. */
export const VIADUCT = { build: "viaduct", deck: 6, trains: 0.25 };

/** People wanted on a world after its beacon: three huts (three people in each once "houses" is learned), one more than the first camp needs. */
const SETTLED = 8;
/** After the beacon of a world: people who live there, then the beacon of the other one. */
const after = (id: string, there: string, other: string): [string, Omit<ObjectiveDef, "next">][] => [
  [`p_${id}`, { id: `c_${id}`, line: "phase", planet: id, text: `Fais vivre ${SETTLED} habitants ${there} : il faut une hutte de plus.`, when: { type: "population", n: SETTLED } }],
  [`c_${id}`, { id: `o_${id}`, line: "phase", planet: id, text: `Un monde attend encore : dresse aussi la balise ${other}.`, when: { type: "flags", n: 2 } }],
];

/** The quests of the water and of the viaduct, each after one of the game (absent from other rules: nothing is added). */
const QUESTS: [string, Omit<ObjectiveDef, "next">][] = [
  ["m_bakery", { id: "m_canal", line: "minute", text: "Fais venir l'eau chez toi : creuse un canal de 3 cases depuis la rivière.", when: { type: "canal", n: 3 } }],
  ["m_lighthouse", { id: "m_high_bridge", line: "minute", text: "Les bateaux doivent passer : trace un pont haut au-dessus de l'eau.", when: { type: "highBridge", n: 1 } }],
  // the age is open as soon as the viaduct is built; a player who never lays rails goes on with the next age
  ["m_viaduct", { id: "m_viaduct_train", line: "minute", text: "Fais passer un train sur le viaduc.", when: { type: "viaductTrain", age: 7, past: "m_fil_res" } }],
  ...after("lune", "sur la Lune rousse", "d'Océane"),
  ...after("oceane", "sur Océane", "de la Lune rousse"),
];

/** The quests that only the town transport needs: absent when `settings.townTransport` is off. */
const TRANSPORT_QUESTS = ["m_high_bridge", "m_viaduct_train"];

/** `quest` put in the chain just after `after`. */
function insert(objectives: ObjectiveDef[], [after, quest]: (typeof QUESTS)[number]): ObjectiveDef[] {
  return objectives.flatMap((o) => o.id !== after ? [o] : [{ ...o, next: quest.id }, { ...quest, ...(o.next ? { next: o.next } : {}) }]);
}

const land = (rules: Rules): Rules => {
  const transport = rules.settings.townTransport === true;
  const base = shorterGame(withHandHelp(livelyRules(rules)));
  const quests = transport ? QUESTS : QUESTS.filter(([, q]) => !TRANSPORT_QUESTS.includes(q.id));
  return { ...base, objectives: quests.reduce(insert, rules.objectives), unlocks: transport ? base.unlocks : base.unlocks.filter((u) => !u.effects.towns), planets: withLandings(rules).planets, settings: { ...withHandHelp(livelyRules(rules)).settings, carTiles: CAR_TILES, highBridge: HIGH_BRIDGE, canal: CANAL, viaduct: VIADUCT } };
};

/** The words that differ on this screen: the path is chosen in its bar. */
export const isoRules = (rules: Rules): Rules => {
  const made = land(rules);
  return { ...made, texts: { ...made.texts, ui_path_switch: "Choisis le chemin dans la barre du bas" } };
};
