/** What a building's window says of the machines: power, pole, light, robots, pieces still to bring. Pure. */
import { wordOf } from "@iso-engine/game/rules/lookup.ts";
import { powerFactor } from "@iso-engine/game/machines/power.ts";
import { viaductLines } from "./viaductText.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";

export const GRID_NAME = { steam: "vapeur", electric: "électricité" } as const;

export function extrasLines(s: GameState, rules: Rules, p: Placed): string[] {
  const def = rules.builds.find((b) => b.id === p.build);
  if (!def) return [];
  const out: string[] = [];
  const pw = def.power;
  if (pw?.gives) out.push(`Donne ${pw.gives} de courant (${GRID_NAME[pw.grid]})${pw.fuel ? `, brûle ${pw.fuel.perMin} ${wordOf(rules, pw.fuel.item)} par minute` : ""}${pw.sun ? ", seulement le jour" : ""}.`);
  if (pw?.needs) out.push(`Demande ${pw.needs} de courant (${GRID_NAME[pw.grid]}) : reçoit ${Math.round(powerFactor(s, rules, p) * 100)} %.`);
  if (def.pole) out.push(`Poteau : porte le courant à ${def.pole.radius} cases.`);
  if (def.light) out.push(`Éclaire à ${def.light.radius} cases (on y travaille la nuit).`);
  if (def.robots) out.push(`Relais à robots : ${def.robots} porteurs qui ne sont pas des habitants.`);
  if (p.due?.length) out.push(`Chantier : il reste à apporter ${p.due.map((d) => `${d.n} ${wordOf(rules, d.id)}`).join(", ")}.`);
  out.push(...viaductLines(s, rules, p));
  return out;
}
