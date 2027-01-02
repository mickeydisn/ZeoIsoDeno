/**
 * The proposed values of the trading outposts. A trip gives back the work that was brought plus the
 * time of the merchant, counted at the real pace of the towns; so trade pays a little and never beats the workshops.
 * Imported by propose.ts, ranks.ts, trades.ts and tradeGains.ts; prints nothing.
 */
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { VOLUME } from "../lib/bonus.ts";
import { bilan } from "../lib/replay.ts";
import { DONNEES } from "../lib/towns.ts";
import { valeursDe } from "../lib/values.ts";

interface Troc { want: Stack; give: Stack; size?: number }
export interface Village { id: string; age: number; loin: [number, number]; echanges: Troc[]; route: Stack[]; raison: string }

/** The share of a day a citizen really works (round 15); the most pieces of a load. */
export const TRAVAIL = 0.22, CHARGE = 30;
/** What a trip gives over the work brought, and the most at the start (the bonus of a grown village makes it 2.2). */
export const GAIN = 1.4, PLAFOND = 1.5;
/** The most a village may bring of a good, as a share of what the towns make of it in the age; the merchants of a route. */
export const LIMITE = 0.3, LIMITE_GRAND = 0.45, OUVERT = 0.6, MARCHANDS = 1, SEJOUR = 10, GRANDIT = 4;
/** Assumed: a train goes 5 tiles a second and stands 20 s at each end. */
export const TRAIN_VITESSE = 5, TRAIN_QUAI = 40;
/** The age in which a village can be at its fullest: 8 groups of 5 people, 4 minutes apart, once it may grow. */
export const plein = (age: number): number => Math.min(6, Math.max(age, GRANDIT) + 1);
/** Seconds of a trip: there and back at the pace of the merchants, and the stay (areas of 32 tiles). */
export const trajet = (rules: Rules, [a, b]: [number, number]): number => 2 * (a + b) / 2 * 32 / rules.settings.trade!.speed + SEJOUR;
/** Trips of one exchange in an age, the merchants shared between `deals`. */
export const tours = (rules: Rules, age: number, loin: [number, number], deals: number): number =>
  MARCHANDS * bilan().ages[Math.min(6, Math.max(2, age))].minutes * OUVERT * 60 / trajet(rules, loin) / deals;
/** Age 7 was not played: what the graph asks for in it (uses.ts). */
const sept: Record<string, number> = Object.fromEntries(Object.entries(JSON.parse(Deno.readTextFileSync(`${DONNEES}usages-avant.json`)).ages[7].biens as Record<string, { total: number }>).map(([id, x]) => [id, x.total]));
/** What the towns make of a good in the age, or in the first age that really makes it. */
export function usage(age: number, id: string): number {
  if (age === 7 && sept[id] > 50) return sept[id];
  for (let a = Math.min(6, Math.max(2, age)); a <= 6; a++) if ((bilan().ages[a].biens[id]?.fait ?? 0) > 50) return bilan().ages[a].biens[id].fait;
  return 300;
}

/** Village, what it asks (pieces) and what it gives; 2: once it is of middle size. */
const TROCS: [string, [string, number, string, number?][], Record<string, number>, string][] = [
  ["ochre_folk", [["root", 14, "stone"], ["hide", 4, "wood"], ["torch", 4, "fiber", 2]], { wood: 20, stone: 10 }, "Des racines contre de la pierre ; du bois et des fibres contre des peaux et des torches qui dormaient. Plus de fioles d'ocre : la ville doit les faire elle-même pour sa science."],
  ["river_camp", [["cooked_meat", 12, "wood"], ["peg", 20, "fiber"], ["basket", 2, "stone", 2]], { wood: 20, stone: 10 }, "De la viande cuite, peu mangée, contre du bois ; les piquets et les paniers ont un preneur : fibres et pierre."],
  ["reed_fishers", [["grain", 16, "clay"], ["pot", 5, "wood"], ["rope", 6, "iron_ore", 2]], { wood: 25, stone: 15, rope: 3 }, "Du blé contre de l'argile ; du bois et du fer contre les pots et la corde en trop."],
  ["forest_folk", [["hide", 8, "wood"], ["thatch", 12, "plank"], ["leather", 2, "cutstone", 2]], { wood: 25, stone: 15, rope: 3 }, "Du bois contre des peaux ; des planches et de la pierre taillée contre du chaume et du cuir."],
  ["high_miners", [["smoked_meat", 8, "iron_ore"], ["lamp", 3, "coal"], ["bucket", 3, "iron_ingot", 2]], { plank: 20, cutstone: 20, wheel: 2 }, "De la viande fumée, qui dormait, contre du minerai de fer ; du charbon et du fer contre des lampes de mine et des seaux."],
  ["ridge_shepherds", [["torch", 8, "stone"], ["hinge", 6, "nail"], ["wheel", 2, "beam", 2]], { plank: 20, cutstone: 20, wheel: 2 }, "Des torches en trop contre de la pierre ; des clous et des poutres contre les charnières et les roues en trop."],
  ["coast_salters", [["cooked_fish", 8, "salt"], ["cloth", 3, "wood"], ["lamp", 3, "glass", 2]], { plank: 30, cutstone: 30, wheel: 3 }, "Le poisson cuit a un usage : le sel des marais, qui épargne le bois des salines."],
  ["dune_nomads", [["smoked_fish", 8, "sand"], ["egg", 6, "stone"], ["wool", 6, "paper", 2]], { plank: 30, cutstone: 30, wheel: 3 }, "Du poisson fumé contre du sable ; les œufs et la laine ont enfin un usage."],
  ["foundry_hills", [["fruit", 8, "iron_ore"], ["preserves", 4, "steel"], ["crate", 4, "iron_ingot", 2]], { cutstone: 40, brick: 40, crate: 4 }, "Des fruits contre du minerai ; de l'acier et du fer contre des conserves et des caisses en trop."],
  ["orchard_vale", [["cheese", 8, "wood"], ["bucket", 3, "stone"], ["pulley", 3, "cutstone", 2]], { cutstone: 40, brick: 40, crate: 4 }, "Du fromage contre le bois des vieux arbres ; de la pierre, brute ou taillée, contre des seaux et des poulies."],
  ["relay_station", [["smoked_meat", 8, "copper_ore"], ["battery", 4, "wire"], ["chart", 3, "iron_ingot", 2]], { brick: 80, steel: 10, sleeper: 6 }, "De la viande fumée contre du minerai de cuivre ; du fil et du fer contre des batteries et des cartes en trop."],
  ["harbour_canners", [["sleeper", 4, "coal"], ["tar", 3, "glass"], ["compass", 2, "brick", 2]], { brick: 80, steel: 10, sleeper: 6 }, "Des traverses contre du charbon ; du verre et des briques contre du goudron et des boussoles."],
  ["hidden_lab", [["canned_food", 5, "steel"], ["bulb", 5, "coal"], ["radio", 2, "iron_ore", 2]], { brick: 60, steel: 30, sleeper: 10 }, "De l'acier, du charbon et du minerai de fer contre des conserves, des ampoules et des radios en trop."],
  ["wind_cape", [["dynamo", 2, "stone"], ["machine_part", 3, "brick"], ["piston", 2, "concrete", 2]], { brick: 60, steel: 30, sleeper: 10 }, "Des dynamos contre de la pierre ; des briques et du béton contre des pièces de machine et des pistons."],
];
export function villages(rules: Rules): Village[] {
  return TROCS.map(([id, trocs, route, raison]) => {
    const def = rules.neighbours!.find((v) => v.id === id)!, loin = def.distance as [number, number], marchand = trajet(rules, loin) / 60 * TRAVAIL;
    return {
      id, age: def.age, loin, raison, route: Object.entries(route).map(([i, n]) => ({ id: i, n })),
      echanges: trocs.map(([want, n, give, size]) => {
        // a good of a later age is weighed at the age it comes with
        const ouvert = Math.max(def.age, size ? GRANDIT : 2), val = valeursDe(rules, ouvert), cout = val(want) / val(give);
        // the ceiling holds at every later age too, when better workshops change what the goods are worth
        const bas = Math.min(...Array.from({ length: 8 - ouvert }, (_, i) => valeursDe(rules, ouvert + i)).map((v) => v(want) / v(give)).filter((c) => c > 0 && Number.isFinite(c)));
        const adulte = Math.max(def.age, GRANDIT), grand = plein(def.age), debut = size ? adulte : def.age;
        // whole pieces, never above the ceiling: the village adds its own bonus later
        const rend = (k: number) => Math.floor(Math.min(GAIN * k * cout + marchand / val(give), PLAFOND * k * bas, CHARGE) + 1e-9);
        // no more than the limit when the route opens, nor than the larger one for the largest village there can be
        const part = Math.min(LIMITE * usage(debut, give) / (tours(rules, debut, loin, size ? 3 : 2) * (size ?? 1)), LIMITE_GRAND * usage(grand, give) / (tours(rules, grand, loin, 3) * 3 * VOLUME));
        const choix = Array.from({ length: 12 }, (_, i) => 12 - i).map((k) => ({ k, g: rend(k) })).filter((x) => x.g >= 1);
        const bon = choix.find((x) => x.k <= n && x.g <= part && x.g >= x.k * cout) ?? choix.filter((x) => x.g >= 0.9 * x.k * cout).sort((x, y) => x.g - y.g || x.k - y.k)[0] ?? { k: n, g: Math.ceil(n * cout) };
        return { want: { id: want, n: bon.k }, give: { id: give, n: bon.g }, ...(size ? { size } : {}) };
      }),
    };
  });
}
