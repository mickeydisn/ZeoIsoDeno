/** What the player reads of the great viaduct (game/viaduct.ts): what it gives, what is missing, and where it goes best. Pure. */
import type { GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import { channelEnds, crosses, deckAlongX, deckEnds, viaductState } from "@iso-engine/game/viaduct.ts";
import { townTransport } from "@iso-engine/game/townTransport.ts";

const percent = (n: number): string => `${Math.round(n * 100)} %`;
export const isViaduct = (rules: Rules, build: string): boolean => rules.settings.viaduct?.build === build;

/** What it is for, with the numbers of the rules. */
export function viaductGives(rules: Rules): string[] {
  const def = rules.builds.find((b) => b.id === rules.settings.viaduct?.build), { trains } = rules.settings.viaduct ?? {};
  return [
    ...(trains && townTransport(rules) ? [`Les trains qui passent dessus roulent ${percent(trains)} plus vite.`] : []),
    ...(def?.aura ? [`Autour, à ${def.aura.radius} cases, on travaille ${percent(def.aura.bonus)} plus vite.`] : []),
  ];
}

/** The lines of its window: what it gives, then the next thing to do. */
export function viaductLines(s: GameState, rules: Rules, p: Placed): string[] {
  if (!isViaduct(rules, p.build)) return [];
  if (!p.built) return viaductGives(rules);
  if (!townTransport(rules)) return [...viaductGives(rules), ...(viaductState(s, p).water ? ["L'eau passe sous l'arche du milieu, les bateaux aussi."] : ["Un canal peut passer sous l'arche du milieu."])];
  const { joined, low, water } = viaductState(s, p), ends = joined.filter(Boolean).length, out = viaductGives(rules);
  if (low.some(Boolean)) out.push("Des rails touchent un bout sans monter : efface-les, puis retrace-les vers le viaduc.");
  else if (ends === 0) out.push("À faire : relie des rails aux deux bouts. Ils montent tout seuls.");
  else if (ends === 1) out.push("À faire : relie des rails à l'autre bout.");
  else out.push(crossed(s) ? "Un train est dessus." : "Les rails sont reliés aux deux bouts : un train peut passer.");
  out.push(water ? "L'eau passe sous l'arche du milieu, les bateaux aussi." : "Un canal peut passer sous l'arche du milieu.");
  return out;
}

/** A train stands on a viaduct now. */
export const crossed = (s: GameState): boolean => !!s.rail?.trains.some((t) => crosses(s, t, true));

/** The turn that lets the most water under it, when the player has not turned it. */
export function viaductTurn(cells: Point[], view: WorldView): number {
  const wet = (r: number) => view.water?.(channelEnds({ cells, r })).length ?? 0;
  return wet(1) > wet(0) ? 1 : 0;
}

/** In hand over `cells`: the tiles where the rails will arrive, and in one line whether the place is good. */
export function viaductPlace(s: GameState, rules: Rules, view: WorldView, cells: Point[], r: number): { ends: Point[]; text: string } {
  const at = { cells, r }, alongX = deckAlongX(at), [a, b] = deckEnds(at), ends: Point[] = [];
  for (let n = 0; n < 4; n++) ends.push(alongX ? { x: a.x - n, y: a.y } : { x: a.x, y: a.y - n }, alongX ? { x: b.x + n, y: b.y } : { x: b.x, y: b.y + n });
  const wet = view.water?.(channelEnds(at)).length ?? 0;
  const plot = view.plot?.(cells, s, r).level, far = (t: Point) => view.plot?.([t], s).level ?? 0;
  const hollow = plot !== undefined && [ends[6], ends[7]].every((t) => far(t) >= plot + 2);
  const place = wet === 2 ? "Bonne place : l'eau passera dessous." : wet === 1 ? "L'eau touche un côté : creuse un canal de l'autre côté." : hollow ? "Bonne place : il passe au-dessus du creux." : "Mieux au-dessus d'une rivière ou d'un creux.";
  return townTransport(rules) ? { ends, text: `${place} Les rails arrivent sur les cases en or.` } : { ends: [], text: place };
}
