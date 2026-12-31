/**
 * The proposed values of the trading outposts. A trip gives back the work that was brought plus the
 * time of the merchant, counted at the real pace of the towns; so trade pays a little and never beats the workshops.
 *   import { villages } from "./proposer/villages.ts"
 */
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { VOLUME } from "../lib/bonus.ts";
import { bilan } from "../lib/rejeu.ts";
import { valeursDe } from "../lib/valeurs.ts";

interface Troc { want: Stack; give: Stack; size?: number }
export interface Village { id: string; age: number; loin: [number, number]; echanges: Troc[]; route: Stack[]; raison: string }

/** The share of a day a citizen really works (round 15), what a trip earns over the goods brought. */
export const TRAVAIL = 0.22, GAIN = 1, PLAFOND = 1.4, CHARGE = 20;
/** The most a village may bring of a good, as a share of what the towns make of it in the age; the merchants of a route. */
export const LIMITE = 0.3, LIMITE_GRAND = 0.5, OUVERT = 0.6, MARCHANDS = 2, SEJOUR = 20;
/** Assumed: a train goes 5 tiles a second and stands 20 s at each end. */
export const TRAIN_VITESSE = 5, TRAIN_QUAI = 40;
/** The age in which a village can be at its fullest: 8 groups of 5 people, 4 minutes apart, once it may grow. */
export const plein = (age: number): number => Math.min(6, Math.max(age, 3) + 1);
/** Seconds of a trip: there and back at the pace of the merchants, and the stay (areas of 32 tiles). */
export const trajet = (rules: Rules, [a, b]: [number, number]): number => 2 * (a + b) / 2 * 32 / rules.settings.trade!.speed + SEJOUR;
/** Trips of one exchange in an age, the merchants shared between `deals`. */
export const tours = (rules: Rules, age: number, loin: [number, number], deals: number): number =>
  MARCHANDS * bilan().ages[Math.min(6, Math.max(2, age))].minutes * OUVERT * 60 / trajet(rules, loin) / deals;
/** What the towns make of a good in the age, or in the first age that really makes it. */
export function usage(age: number, id: string): number {
  for (let a = Math.min(6, Math.max(2, age)); a <= 6; a++) if ((bilan().ages[a].biens[id]?.fait ?? 0) > 50) return bilan().ages[a].biens[id].fait;
  return 300;
}

/** Village, what it asks (pieces) and what it gives; 2: once it is of middle size. */
const TROCS: [string, [string, number, string, number?][], Record<string, number>, string][] = [
  ["ochre_folk", [["root", 8, "stone"], ["hide", 4, "wood"], ["torch", 4, "copper_ore", 2]], { wood: 20, stone: 10 }, "Pierre, bois et cuivre contre des racines, des peaux et des torches qui dormaient. Plus de fioles d'ocre : la ville doit les faire elle-même pour sa science."],
  ["river_camp", [["meat", 8, "cutstone"], ["peg", 10, "fiber"], ["basket", 2, "wood", 2]], { wood: 20, stone: 10 }, "Pierre taillée contre la viande ; les piquets et les paniers, jamais faits, ont un preneur : fibres et bois."],
  ["reed_fishers", [["grain", 8, "clay"], ["pot", 4, "wood"], ["rope", 4, "iron_ore", 2]], { wood: 40, stone: 20, rope: 6 }, "Argile, bois et fer contre le blé, les pots et la corde en trop."],
  ["forest_folk", [["smoked_fish", 8, "wood"], ["thatch", 6, "plank"], ["leather", 2, "beam", 2]], { wood: 40, stone: 20, rope: 6 }, "Le bois et ce qu'on en tire : planches et poutres contre du chaume et du cuir, jamais faits aujourd'hui."],
  ["high_miners", [["bread", 8, "stone"], ["lamp", 3, "coal"], ["bucket", 3, "iron_ingot", 2]], { plank: 20, cutstone: 20, wheel: 2 }, "Pierre, charbon et fer contre du pain, des lampes de mine et des seaux."],
  ["ridge_shepherds", [["hinge", 6, "nail"], ["pot", 4, "cloth"], ["wheel", 2, "beam", 2]], { plank: 20, cutstone: 20, wheel: 2 }, "Clous et poutres, les goulots de l'âge 4, contre les charnières et les roues en trop."],
  ["coast_salters", [["smoked_fish", 8, "salt"], ["cloth", 3, "wood"], ["lamp", 3, "glass", 2]], { plank: 30, cutstone: 30, wheel: 3 }, "Le sel des marais épargne le bois des salines (186 bois à l'âge 4, 900 à l'âge 6)."],
  ["dune_nomads", [["bread", 8, "sand"], ["pot", 4, "stone"], ["wool", 6, "paper", 2]], { plank: 30, cutstone: 30, wheel: 3 }, "Le sable épargne la pierre ; la laine a enfin un usage."],
  ["foundry_hills", [["preserves", 4, "steel"], ["tar", 3, "brick"], ["crate", 4, "iron_ingot", 2]], { cutstone: 40, brick: 40, crate: 4 }, "Acier, briques et fer contre conserves, goudron et caisses en trop."],
  ["orchard_vale", [["bucket", 3, "wood"], ["cheese", 8, "plank"], ["pulley", 3, "beam", 2]], { cutstone: 40, brick: 40, crate: 4 }, "Les fruits sont déjà en trop : le Val donne le bois de ses vieux arbres, des planches et des poutres."],
  ["relay_station", [["canned_food", 4, "wire"], ["battery", 2, "copper_ingot"], ["chart", 3, "gear", 2]], { brick: 80, steel: 10, sleeper: 6 }, "Fil et cuivre contre conserves et batteries ; les cristaux sont déjà en trop."],
  ["harbour_canners", [["sleeper", 3, "steel"], ["tar", 3, "glass"], ["compass", 2, "brick", 2]], { brick: 80, steel: 10, sleeper: 6 }, "Acier, verre et briques contre traverses, goudron et boussoles."],
  ["hidden_lab", [["canned_food", 5, "alloy"], ["bulb", 5, "circuit"], ["radio", 2, "chip", 2]], { brick: 60, steel: 30, sleeper: 10 }, "Les rations et les bandes servent à la fusée et à la science : on paie avec conserves, ampoules et radios."],
  ["wind_cape", [["dynamo", 1, "steel"], ["machine_part", 3, "plastic"], ["piston", 2, "concrete", 2]], { brick: 60, steel: 30, sleeper: 10 }, "Plastique, acier et béton contre dynamos, pièces de machine et pistons."],
];
export function villages(rules: Rules): Village[] {
  return TROCS.map(([id, trocs, route, raison]) => {
    const def = rules.neighbours!.find((v) => v.id === id)!, loin = def.distance as [number, number], marchand = trajet(rules, loin) / 60 * TRAVAIL;
    return {
      id, age: def.age, loin, raison, route: Object.entries(route).map(([i, n]) => ({ id: i, n })),
      echanges: trocs.map(([want, n, give, size]) => {
        // a good of a later age is weighed at the age it comes with
        const ouvert = Math.max(def.age, size ? rules.settings.trade!.growFrom : 2), val = valeursDe(rules, ouvert), cout = val(want) / val(give);
        // the ceiling holds at every later age too, when better workshops change what the goods are worth
        const bas = Math.min(...Array.from({ length: 8 - ouvert }, (_, i) => valeursDe(rules, ouvert + i)).map((v) => v(want) / v(give)).filter((c) => c > 0 && Number.isFinite(c)));
        const adulte = Math.max(def.age, 3), grand = plein(def.age), debut = size ? adulte : def.age;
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
