/**
 * The proposed price of each research: the science of its age, that of every age before, and for some a thing it studies.
 * Works in pieces as played (day/pace.ts lightens a price of 4 or more), then writes the price of the rule file.
 * Imported by propose.ts, pass3.ts, control.ts and agent-tools/archive/equilibre/report/rules.ts; prints nothing.
 */
import { ageOf } from "../../../../libs/engine/game/research/research.ts";
import { PACE } from "../../../../libs/engine/game/day/pace.ts";
import type { Rules, Stack, UnlockDef } from "../../../../libs/engine/game/types.ts";

/** The science of each age, as the rules have it today. */
export const FIOLES: Record<number, string[]> = { 1: ["tablet"], 2: ["bark", "soot"], 3: ["scroll"], 4: ["book"], 5: ["chart", "blueprint"], 6: ["dispatch", "tape"], 7: ["chip"] };
const ageDe = (id: string) => Number(Object.entries(FIOLES).find(([, l]) => l.includes(id))?.[0] ?? 0);

/** What a research studies, besides its science: pieces as played. */
export const ETUDES: Record<string, Record<string, number>> = {
  // age 2
  charpente: { peg: 3 }, brouette: { basket: 1 }, outils_fer: { hinge: 2 }, toits_goudron: { tar: 2 }, 
  // age 3
  grand_sac: { leather: 2 }, entrepot: { basket: 2 }, route_pavee: { wheel: 1 }, charrette: { wheel: 2 }, roue_eau: { bucket: 2 }, outils_cuivre: { bronze_ingot: 2 },
  batisseurs: { hinge: 3 }, beffroi: { copper_ingot: 2 }, piece_desks: { lamp: 1 }, piece_library: { leather: 2 }, piece_barn: { hinge: 2 }, piece_strong: { hinge: 2 },
  // age 4
  moulin_vent: { wheel: 2 }, acier: { hinge: 3 }, essieux_acier: { wheel: 3 }, besace: { leather: 2 }, piece_theatre: { lamp: 2 },
  piece_market: { basket: 2 }, piece_salt: { pot: 3 }, piece_ware: { hinge: 3 }, piece_canteen4: { pot: 2 }, piece_cafe4: { pot: 1 }, seconde_ville: { wheel: 3 }, outils_acier: { bronze_ingot: 2 }, monorail: { wheel: 2 }, piece_crane4: { bucket: 2 },
  cite_pierre: { torch: 3 }, piece_dome: { wheel: 1 }, piece_garden4: { bucket: 1 }, piece_terrace4: { lamp: 2 }, piece_tall4: { hinge: 2 },
  // age 5 (from here on, twice and one more: these goods lie in stock today)
  entrepot_tri: { crate: 2, pulley: 1 }, vergers: { basket: 2 }, conserves: { pot: 3 }, fromagerie: { bucket: 2 }, caravane: { crate: 2, wheel: 2 }, guet: { compass: 1 }, boussole: { compass: 4 }, fromages: { cheese: 4 }, phare: { compass: 3 },
  chaudronnerie: { pipe: 2 }, vapeur: { boiler_part: 1, piston: 1 }, courroies: { leather: 2, piston: 1 }, engrenages: { gear: 4 }, machines_outils: { boiler_part: 1, piston: 2 }, scierie_vapeur: { piston: 2 }, fonderie: { boiler_part: 1, piston: 2 }, grande_forge: { gear: 3 },
  piece_load5: { pulley: 2, crate: 2 }, piece_crane5: { wheel: 2 }, piece_iron5: { gear: 2 }, piece_plans5: { gear: 2 }, piece_light5: { compass: 1 }, piece_calc5: { gear: 2 }, piece_lift5: { wheel: 1 }, piece_jar5: { pot: 2 }, piece_basin5: { bucket: 2 },
  kiosque: { lamp: 1 }, terrasse: { pot: 2 }, piece_gate5: { lamp: 1 }, piece_winter5: { pot: 2 }, piece_garden5: { bucket: 1 }, piece_palm5: { bucket: 1 }, piece_read5: { lamp: 1 }, quartier_brique: { compass: 1 },
  // age 6
  piece_gate6: { pulley: 2 }, piece_lift6: { piston: 2 }, piece_play6: { pot: 2 }, piece_garden6: { pot: 2 }, piece_winter6: { bucket: 2 }, piece_bistro6: { cheese: 3 }, piece_silos6: { boiler_part: 2 }, piece_bubble6: { cheese: 3 },
  piece_hive6: { preserves: 3 }, piece_prow6: { crate: 3 }, piece_pods6: { preserves: 2 }, piece_spire6: { dynamo: 1 }, piece_gadget6: { crate: 2 }, piece_lab6: { compass: 2 },
  traverses: { tar: 2 }, ferblanterie: { machine_part: 1 }, moulin_vapeur: { boiler_part: 2 }, conserverie: { preserves: 3 }, telegraphe: { compass: 3 }, gros_porteurs: { crate: 3, sleeper: 2 }, fil: { pulley: 2 }, aimants: { machine_part: 1 },
  dynamos: { machine_part: 2, magnet: 2 }, electricite: { dynamo: 1, boiler_part: 1 }, poteaux: { wire: 3 }, eclairage: { lamp: 2 }, radio: { crystal: 2, bulb: 2 }, studio: { radio: 2 }, batteries: { tar: 2, dynamo: 1 }, chambre_froide: { preserves: 2, pipe: 2 }, antenne: { radio: 1 },
  piece_wire6: { compass: 1 }, cite_electrique: { machine_part: 2, piston: 2 }, jardins_suspendus: { pulley: 2 }, piece_volt6: { dynamo: 1 }, piece_robot6: { machine_part: 2, piston: 1 }, piece_vault6: { crate: 2 }, piece_silo6: { pulley: 2 }, piece_rack6: { crate: 2 },
  piece_twin6: { pulley: 2 }, piece_cinema6: { bulb: 2 }, piece_sky6: { bulb: 2 }, piece_brain6: { radio: 1 }, outils_electriques: { bulb: 2, piston: 2 }, piece_cool6: { cheese: 2 }, piece_canteen6: { cheese: 2 },
  // age 7
  petrole: { machine_part: 2, pipe: 3 }, raffinerie: { boiler_part: 2 }, circuits: { battery: 2 }, calcul: { radio: 2 }, alliages: { magnet: 2 }, solaire: { battery: 2 }, robots: { machine_part: 3, battery: 2 }, moteurs: { piston: 4 },
  rations: { canned_food: 3, preserves: 2 }, pas_de_tir: { dynamo: 2 }, usines_ciel: { dynamo: 1 }, port_ciel: { crate: 3 }, immeubles: { pulley: 3 }, machines_seules: { machine_part: 2 }, cite_fusee: { compass: 2 }, coque: { machine_part: 2 },
};

/** The researches of metal, machines and fire take the soot and the blueprint; the others the sap and the chart. */
const MACHINES = /four|forge|fourneau|mines|outils|cuivre|acier|fonderie|vapeur|chaudron|tuyau|engren|courroie|machine|grande_forge|scierie|fil$|aimant|dynamo|electri|poteaux|radio|studio|batter|antenne|petrole|raffin|circuit|calcul|alliage|robot|moteur|coque|carburant|usines|monorail|roue|poutres|clous|sciure|iron|gear|volt|wire|crane|lift|silo|traverses|ferblan|essieux|verrerie|caisses|poulies/;

/** The price to write so that `n` pieces are asked in the game: a research with no age of its own is never lightened. */
export const brut = (n: number, u: UnlockDef): number => n < PACE.least || (u.age ?? 1) < PACE.from ? n : Math.floor(n / PACE.share + 1e-9);

/** What the science of its own age keeps at least, what the ages before take together, and the most for one of them. */
const TETE = 0.6, AVANT = 0.3, CHACUN = 3;
/** The antenna waited for the first tapes, the last thing age 6 learns to make: its research asks for dispatches. */
const REMPLACE: Record<string, Record<string, string>> = { antenne: { tape: "dispatch" } };
/** More or fewer vials at an age, to even out the length of the ages: age 2 was the longest, age 4 the shortest. */
const POIDS: Record<number, number> = { 2: 0.65, 4: 2.4, 6: 0.85 };

export interface Etude { u: UnlockDef; age: number; avant: Stack[]; apres: Stack[] }

/** `rules`: as played. `possible`: what can be made before a research (agent-tools/mayor/balance/lib/reach.ts); a science not yet reached is left out. */
export function science(rules: Rules, possible: (u: UnlockDef) => Set<string>): Etude[] {
  const out: Etude[] = [];
  for (const u of rules.unlocks) {
    const age = ageOf(rules, u);
    if (u.auto || !u.cost.length || age < 2 || age > 7) continue;
    const savoirs = u.cost.map((c) => ({ id: REMPLACE[u.id]?.[c.id] ?? c.id, n: c.n })).filter((c) => ageDe(c.id)), autres = u.cost.filter((c) => !ageDe(c.id)), la = Math.max(...savoirs.map((c) => ageDe(c.id)));
    const total = Math.max(1, Math.round((POIDS[la] ?? 1) * savoirs.reduce((n, c) => n + c.n, 0))), faire = possible(u), machine = MACHINES.test(u.id);
    const prend = (a: number) => a === 6 ? "tape" : FIOLES[a][FIOLES[a].length > 1 && machine ? 1 : 0];
    // the ages it does not ask for yet, the latest first
    const manque = Array.from({ length: la - 1 }, (_, i) => la - 1 - i).filter((a) => !savoirs.some((c) => ageDe(c.id) === a)).map(prend).filter((id) => faire.has(id));
    const donne = manque.length ? Math.max(manque.length, Math.min(manque.length * CHACUN, Math.round(total * AVANT * manque.length / (la - 1)))) : 0;
    const vieux = manque.map((id, i) => ({ id, n: Math.floor(donne / manque.length) + (i < donne % manque.length ? 1 : 0) }));
    const reste = Math.max(Math.ceil(total * TETE), total - donne);
    const list: Stack[] = savoirs.map((c) => ({ id: c.id, n: Math.max(1, Math.round(reste * c.n / savoirs.reduce((n, x) => n + x.n, 0))) })).sort((a, b) => ageDe(b.id) - ageDe(a.id));
    list.push(...vieux, ...autres);
    for (const [id, n] of Object.entries(ETUDES[u.id] ?? {})) if (faire.has(id) && !list.some((c) => c.id === id)) list.push({ id, n: age >= 5 ? 2 * n + 1 : n });
    out.push({ u, age, avant: u.cost, apres: list.filter((c) => c.n > 0) });
  }
  return out;
}

/** What was meant for a research and cannot be made before it. */
export const refusees = (rules: Rules, possible: (u: UnlockDef) => Set<string>): string[] =>
  Object.entries(ETUDES).flatMap(([id, l]) => {
    const u = rules.unlocks.find((x) => x.id === id);
    return !u ? [`${id}: unknown`] : Object.entries(l).filter(([i, n]) => n && !possible(u).has(i)).map(([i]) => `${id}: ${i}`);
  });
