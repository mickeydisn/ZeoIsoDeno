/// <reference lib="dom" />
/**
 * The places around, one line each: name, size, what it gives in squares, its people when somebody lives there,
 * "Voir". One builder for the side of the map and for "Voisins" of the town window, so that both say the same.
 */
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { TOWN_RANKS, townRank } from "@iso-engine/game/towns/townLife.ts";
import { cannotSend, destination, villagePeople, villageRank } from "@iso-engine/game/towns/settlers.ts";
import { h } from "../../dom.ts";
import { giftsOf, step } from "../build/sendPeople.ts";
import type { WindowHost } from "../dock/windows.ts";
import { emit } from "../events.ts";
import { square, squares } from "../kit/goods.ts";
import { button, fold, grow, say } from "../kit/pieces.ts";
import { mapData } from "./mapData.ts";

export type PlaceHost = Pick<WindowHost, "state" | "rules" | "look">;

/** One line; `about`: size and people; `more`: other buttons (sending people). */
export function placeLine(host: PlaceHost, o: { id: string; name: string; about: string; gives?: { id: string; n?: number }[]; tip?: string; see?: () => void; more?: (HTMLElement | null)[] }): HTMLElement {
  const gives = (o.gives ?? []).map((g) => square({ id: g.id, n: g.n, title: `${g.n ?? ""} ${nameOf(host.rules, g.id)}`.trim() }));
  return say([h("b", {}, o.name), h("small", {}, o.about)], "", {
    title: o.tip,
    data: { place: o.id },
    actions: [
      gives.length ? squares(gives, { across: "line" }) : null,
      ...(o.more ?? []),
      o.see ? button({ text: "Voir", mini: true, data: { k: `outpost:${o.id}` }, press: o.see }) : null,
    ],
  });
}

/** "petit camp · 3/10 habitants": the people only when somebody is there. */
export const aboutPlace = (size: string, people: number, full: number): string => people > 0 ? `${size} · ${people}/${full} habitants` : size;

export interface VillageAsks {
  /** Are the closed routes unfolded, and the click that says so. */
  open: boolean;
  flip(): void;
  /** The one picked on the map is in sight, folded or not. */
  picked?: string;
  more?(id: string): (HTMLElement | null)[];
}

/** The villages: the open routes first, the closed ones folded with their count. */
export function villageLines(host: PlaceHost, on: VillageAsks): HTMLElement[] {
  const { state, rules, look } = host, trade = !!rules.settings.trade;
  const all = mapData(state, rules).marks.filter((m) => m.kind === "village")
    // without routes, a village in the fog cannot be reached: not said
    .filter((m) => trade || (!m.from && cannotSend(state, rules, m.id)?.code !== "in_fog"));
  const isOpen = (id: string) => !trade || !!state.tradeRoads?.[id];
  const line = (m: (typeof all)[number]): HTMLElement => {
    if (m.from) return placeLine(host, { id: m.id, name: m.name, about: `À partir de l’âge ${m.from}` });
    const people = villagePeople(state, m.id), d = destination(state, rules, m.id), rank = villageRank(people);
    const size = rank ? TOWN_RANKS[rank][0] : "petit camp";
    return placeLine(host, {
      id: m.id,
      name: m.name,
      about: aboutPlace(size, people, d ? step(d) : people),
      gives: giftsOf(state, rules, m.id),
      tip: trade ? (isOpen(m.id) ? "Route ouverte" : "Route fermée") : "",
      see: () => trade ? emit("zeoiso-outpost", m.id) : look(m.x, m.y),
      more: on.more?.(m.id),
    });
  };
  const first = all.filter((m) => isOpen(m.id)), rest = all.filter((m) => !isOpen(m.id)).sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
  const picked = rest.filter((m) => !on.open && m.id === on.picked), label = `Routes fermées (${rest.length})`;
  return [
    ...first.map(line), ...picked.map(line),
    ...(rest.length ? [fold(on.open, label, on.flip, grow(label))] : []),
    ...(on.open ? rest.map(line) : []),
  ];
}

/** The line of one of the player's towns. */
export function townLine(host: PlaceHost, id: number, more: (HTMLElement | null)[] = [], lacks: string[] = []): HTMLElement | null {
  const t = host.state.towns?.find((q) => q.id === id), d = t && destination(host.state, host.rules, `town:${id}`);
  if (!t || !d) return null;
  return placeLine(host, { id: d.id, name: t.name, about: aboutPlace(TOWN_RANKS[townRank(t)][0], d.people, step(d)) + (lacks.length ? ` · demande : ${lacks.join(", ")}` : ""), gives: giftsOf(host.state, host.rules, d.id), tip: lacks.length ? "Apporte-le par une liaison (carte M)" : "", see: () => host.look(t.x, t.y), more });
}
