/**
 * Third pass, the outposts. Round 16: a merchant walks 4 minutes, which costs more than the ore, wood or stone he brings, so
 * no village of the ages 4 to 7 was ever opened. They now take what sleeps (many pieces a trip) and give worked goods that lack.
 * Village: its exchanges (`want`, pieces, `give`, pieces, size), the price of its route, the reason. Read by passe3.ts.
 */
type Troc = [string, number, string, number, number?];
export interface Avant { trocs?: Troc[]; route: Record<string, number>; raison: string }

export const AVANT_POSTES: Record<string, Avant> = {
  forest_folk: { trocs: [["hide", 8, "wood", 24], ["charcoal", 10, "plank", 16], ["leather", 1, "cutstone", 6, 2]], route: { wood: 25, stone: 15, rope: 3 }, raison: "Le chaume contre des planches ne servait jamais. Le charbon de bois, lui, dort par centaines." },
  high_miners: { route: { plank: 15, cutstone: 15 }, raison: "Deux roues coûtaient autant que tout le reste de la route." },
  ridge_shepherds: { route: { plank: 15, cutstone: 15 }, raison: "Deux roues coûtaient autant que tout le reste de la route." },
  coast_salters: { trocs: [["smoked_fish", 20, "salt", 29], ["leather", 7, "glass", 29], ["tar", 12, "steel", 32, 2]], route: { plank: 15, cutstone: 15 }, raison: "Du verre et de l'acier, qui manquent à l'âge 4, contre du cuir et du goudron qui dorment. Du poisson contre du sel." },
  dune_nomads: { trocs: [["smoked_meat", 19, "sand", 36], ["charcoal", 24, "paper", 33], ["hinge", 28, "beam", 11, 2]], route: { plank: 15, cutstone: 15 }, raison: "Du papier et des poutres, les deux grands manques de l'âge 4, contre du charbon de bois et des charnières." },
  foundry_hills: { trocs: [["fruit", 20, "iron_ingot", 26], ["charcoal", 28, "steel", 35], ["wheel", 5, "gear", 40, 2]], route: { cutstone: 20, brick: 20 }, raison: "De l'acier et des engrenages contre du charbon de bois et des roues ; du fer contre des fruits." },
  orchard_vale: { trocs: [["cheese", 25, "paper", 30], ["scroll", 20, "beam", 13], ["leather", 9, "cloth", 32, 2]], route: { cutstone: 20, brick: 20 }, raison: "Du papier contre du fromage, des poutres contre des parchemins, du tissu contre du cuir." },
  relay_station: { trocs: [["preserves", 14, "steel", 38], ["chart", 10, "copper_ingot", 45], ["pulley", 11, "crystal", 17, 2]], route: { brick: 30, steel: 5 }, raison: "De l'acier contre des conserves, du cuivre contre des cartes, des cristaux contre des poulies." },
  harbour_canners: { trocs: [["leather", 10, "cloth", 33], ["crate", 22, "gear", 50], ["boiler_part", 8, "machine_part", 16, 2]], route: { brick: 30, steel: 5 }, raison: "Du tissu, des engrenages et des pièces de machine contre du cuir, des caisses et des chaudières." },
  hidden_lab: { trocs: [["canned_food", 26, "steel", 45], ["tape", 6, "circuit", 19], ["dispatch", 8, "concrete", 30, 2]], route: { brick: 30, steel: 10 }, raison: "Les bandes et les dépêches ont enfin un preneur : circuits et béton." },
  wind_cape: { trocs: [["dynamo", 4, "alloy", 40], ["battery", 8, "wire", 70], ["boiler_part", 9, "steel", 48, 2]], route: { brick: 30, steel: 10 }, raison: "Les dynamos et les batteries en trop contre de l'alliage et du fil." },
};
/** The bonus of a rank: 4 ranks, so the largest village gives 1.38 times its goods (1.5 before), now that a trip starts higher. */
export const RANG = 0.07;
