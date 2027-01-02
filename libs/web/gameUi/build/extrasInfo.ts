/** What a building's window says of the machines: current, light, robots, pieces still to bring. Pure. */
import { wordOf } from "@iso-engine/game/rules/lookup.ts";
import { givesOf, needOf } from "@iso-engine/game/current/current.ts";
import { netOf } from "@iso-engine/game/current/network.ts";
import { clockOf } from "@iso-engine/game/day/clock.ts";
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";

const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const many = (n: number, word: string) => `${num(n)} ${word}${n >= 2 ? "s" : ""}`;

/** The one line of a quarter that needs current or makes it: its state, its network, and what to do when it is not fed. */
export function quarterCurrent(s: GameState, rules: Rules, p: Placed): string | null {
  if (!p.grow || p.part || !p.built) return null;
  const need = needOf(rules, p);
  const own = s.placed.some((q) => q.part?.of === p.id && !!rules.builds.find((b) => b.id === q.build)?.power?.gives);
  const net = need || own ? netOf(s, rules, p.id) : undefined;
  if (!net) return null;
  const f = net.needed > 0 ? net.factor : net.given > 0 ? 1 : 0;
  const state = f >= 1 ? "Courant : allumé" : f > 0 ? `Courant faible : ${Math.round(f * 100)} %` : "Pas de courant";
  const count = `${many(net.given, "produit")} pour ${many(net.needed, "demandé")}`;
  if (f >= 1) return `${state} (${count}).`;
  const makers = s.placed.some((q) => q.part && net.quarters.includes(q.part.of) && !!rules.builds.find((b) => b.id === q.build)?.power?.gives);
  const todo = f > 0
    ? "Ajoute un générateur à un atelier, ou relie un autre producteur."
    : makers
    ? "Le générateur du réseau ne donne rien : ouvre son atelier."
    : p.grow.pylon
    ? "Tire une ligne électrique jusqu'à un atelier qui en produit, ou ajoute un générateur à un atelier."
    : "Fais passer une route contre le quartier pour y tirer une ligne électrique.";
  return `${state} (${count}). ${todo}`;
}

/** What a generator gives now, with its fuel left, or why it gives nothing. */
function generatorLine(s: GameState, rules: Rules, p: Placed, pw: NonNullable<BuildDef["power"]>): string {
  const fuel = pw.fuel, word = fuel ? wordOf(rules, fuel.item) : "";
  const uses = fuel ? `, brûle ${fuel.perMin} ${word} par minute` : "";
  const sun = pw.sun ? ", seulement le jour" : "";
  if (!p.built) return `En chantier : donnera ${pw.gives} de courant${uses}${sun}.`;
  const now = givesOf(s, rules, p);
  if (now <= 0) {
    const clock = pw.sun ? clockOf(s.time, rules.settings, s.clockStart) : undefined;
    const why = p.conf?.off ? "à l'arrêt" : clock && (clock.hour < clock.rise || clock.hour >= clock.set) ? "il fait nuit" : `plus de ${word}`;
    return `Ne donne pas de courant : ${why}.`;
  }
  if (!fuel) return `Donne ${now} de courant${sun}.`;
  const stock = p.input.find((x) => x.id === fuel.item)?.n ?? 0;
  const minutes = (stock * 60 / fuel.perMin + (p.burn ?? 0)) / 60;
  return `Donne ${now} de courant${uses}. Réserve : ${stock} ${word}, environ ${num(minutes)} min de marche.`;
}

export function extrasLines(s: GameState, rules: Rules, p: Placed): string[] {
  const def = rules.builds.find((b) => b.id === p.build);
  if (!def) return [];
  const out: string[] = [];
  const quarter = quarterCurrent(s, rules, p);
  if (quarter) out.push(quarter);
  if (def.power?.gives) out.push(generatorLine(s, rules, p, def.power));
  if (def.light) out.push(`Éclaire à ${def.light.radius} cases (on y travaille la nuit).`);
  if (def.robots) out.push(`Relais à robots : ${def.robots} porteurs qui ne sont pas des habitants.`);
  if (p.due?.length) out.push(`Chantier : il reste à apporter ${p.due.map((d) => `${d.n} ${wordOf(rules, d.id)}`).join(", ")}.`);
  return out;
}
