/** What a building's window says of the machines: power, pole, light, robots, pieces still to bring. Pure. */
import { CAFE_WORK, shopClosed, shopOf, SHOW_BREAD } from "@iso-engine/game/street.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { powerFactor } from "@iso-engine/game/power.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";

export const GRID_NAME = { steam: "vapeur", electric: "électricité" } as const;

const SHOP_GAIN = {
  cafe: `Ouverte : ateliers ${CAFE_WORK * 100} % plus rapides.`,
  news: "Ouvert : la recherche avance.",
  theatre: `Ouvert : ${SHOW_BREAD} pains, parfois.`,
};

export function extrasLines(s: GameState, rules: Rules, p: Placed): string[] {
  const def = rules.builds.find((b) => b.id === p.build);
  if (!def) return [];
  const out: string[] = [];
  const shop = shopOf(rules, p);
  if (shop) out.push(shopClosed(s, p) ?? SHOP_GAIN[shop]);
  const pw = def.power;
  if (pw?.gives) out.push(`Donne ${pw.gives} de courant (${GRID_NAME[pw.grid]})${pw.fuel ? `, brûle ${pw.fuel.perMin} ${nameOf(rules, pw.fuel.item)} par minute` : ""}${pw.sun ? ", seulement le jour" : ""}.`);
  if (pw?.needs) out.push(`Demande ${pw.needs} de courant (${GRID_NAME[pw.grid]}) : reçoit ${Math.round(powerFactor(s, rules, p) * 100)} %.`);
  if (def.pole) out.push(`Poteau : porte le courant à ${def.pole.radius} cases.`);
  if (def.light) out.push(`Éclaire à ${def.light.radius} cases (on y travaille la nuit).`);
  if (def.robots) out.push(`Relais à robots : ${def.robots} porteurs qui ne sont pas des habitants.`);
  if (p.due?.length) out.push(`Chantier : il reste à apporter ${p.due.map((d) => `${d.n} ${nameOf(rules, d.id)}`).join(", ")}.`);
  return out;
}
