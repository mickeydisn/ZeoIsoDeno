/** The layers of the map and the list of what stands still, the worst first. Pure. */
import { centerOf } from "@iso-engine/game/roads/graph.ts";
import { zoneAt } from "@iso-engine/game/work/zones.ts";
import { flows } from "@iso-engine/game/goods/flows.ts";
import { isLit } from "@iso-engine/game/day/light.ts";
import { currentFactor, currentNets, hasCurrent, needOf, quarterLit } from "@iso-engine/game/current/current.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";

export type LayerId = "none" | "production" | "power" | "jams" | "light" | "coverage";
export const LAYERS: [LayerId, string][] = [["none", "Le pays"], ["production", "Production"], ["power", "Courant"], ["jams", "Passage"], ["light", "Lumière"], ["coverage", "Portée"]];

/** A spot of a layer: a disc (tiles) or a square, with its colour. */
export interface Spot {
  x: number;
  y: number;
  r: number;
  color: string;
  square?: boolean;
  /** A tile of a line: no sign on it. */
  line?: boolean;
}

/** Green fine, yellow slowed, red stopped (and the list says it in words). */
const GOOD = "rgba(120, 220, 110, .75)", SLOW = "rgba(240, 200, 60, .75)", BAD = "rgba(240, 90, 70, .85)";
/** The electric lines: live, dead. */
const LIVE = "rgba(109, 177, 232, .95)", DEAD = "rgba(139, 147, 165, .9)";

const defOf = (rules: Rules, p: Placed) => rules.builds.find((b) => b.id === p.build);
/** The middle the rules measure from, on the map (a tile's middle is half a tile in). */
const mid = (p: Placed) => {
  const at = centerOf(p);
  return { x: at.x + 0.5, y: at.y + 0.5 };
};

export function layerSpots(layer: LayerId, s: GameState, rules: Rules): Spot[] {
  const built = s.placed.filter((p) => p.built);
  if (layer === "production") {
    const status = new Map(flows(s, rules).buildings.map((b) => [b.id, b]));
    return built.flatMap((p) => {
      const d = defOf(rules, p), f = status.get(p.id);
      if (!f || (!d?.extractor && !d?.workshop)) return [];
      return [{ ...mid(p), r: 2.5, square: true, color: f.status === "blocked" ? BAD : f.why ? SLOW : GOOD }];
    });
  }
  if (layer === "power") {
    if (!hasCurrent(rules)) return [];
    const tile = (k: string, color: string): Spot => {
      const [x, y] = k.split(",").map(Number);
      return { x: x + 0.5, y: y + 0.5, r: 0.7, square: true, line: true, color };
    };
    const nets = currentNets(s, rules);
    // the wires, live or dead; the track only when it carries something
    const lines = nets.flatMap((n) => [...n.wires.map((k) => tile(k, n.given > 0 ? LIVE : DEAD)), ...(n.given > 0 ? n.track.map((k) => tile(k, LIVE)) : [])]);
    const makers = new Set(built.flatMap((p) => p.part && defOf(rules, p)?.power?.gives ? [p.part.of] : []));
    return [...lines, ...built.flatMap((p) => {
      const need = needOf(rules, p);
      if (!p.grow || p.part || !need && !makers.has(p.id)) return [];
      const f = need ? currentFactor(s, rules, p) : quarterLit(s, rules, p) ? 1 : 0;
      return [{ ...mid(p), r: 2, square: true, color: f >= 1 ? GOOD : f > 0 ? SLOW : BAD }];
    })];
  }
  if (layer === "jams") {
    const tiles = Object.entries(flows(s, rules).tiles);
    const max = Math.max(1, ...tiles.map(([, n]) => n));
    return tiles.map(([k, n]) => {
      const [x, y] = k.split(",").map(Number);
      return { x: x + 0.5, y: y + 0.5, r: 0.8, square: true, color: n > 0.66 * max ? BAD : n > 0.33 * max ? SLOW : GOOD };
    });
  }
  if (layer === "light") {
    return built.flatMap((p) => {
      const d = defOf(rules, p);
      if (d?.light) return [{ ...mid(p), r: d.light.radius, color: "rgba(255, 220, 120, .3)" }];
      return (d?.extractor || d?.workshop) && !isLit(s, rules, p) ? [{ ...mid(p), r: 1.5, square: true, color: BAD }] : [];
    });
  }
  if (layer === "coverage") {
    return built.flatMap((p): Spot[] => {
      const zone = zoneAt(s, rules, p), color = "rgba(140, 230, 160, .25)";
      if (!zone) return [];
      return [{ ...mid(p), r: zone.radius, color }];
    });
  }
  return [];
}

export interface Blockage {
  id: number;
  name: string;
  why: string;
  stopped: boolean;
  x: number;
  y: number;
}

export function blockages(s: GameState, rules: Rules): Blockage[] {
  return flows(s, rules).buildings.flatMap((b) => {
    if (b.status === "building" || !b.why) return [];
    const p = s.placed.find((x) => x.id === b.id)!;
    return [{ id: b.id, name: b.name, why: say(rules, b.why.code, b.why.vars), stopped: b.status === "blocked", x: p.x, y: p.y }];
  }).sort((a, b) => Number(b.stopped) - Number(a.stopped));
}
