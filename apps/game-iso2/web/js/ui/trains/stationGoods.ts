/// <reference lib="dom" />
/** What the quarter of a station holds and makes, as squares. */
import { offered } from "../../../../../../libs/engine/game/machines/beltEnds.ts";
import { quarterStores } from "../../../../../../libs/engine/game/mono/cargo.ts";
import { ANY, type MonoStation } from "../../../../../../libs/engine/game/mono/types.ts";
import { amountOf } from "../../../../../../libs/engine/game/goods/piles.ts";
import { buildOf, nameOf } from "@iso-engine/game/rules/lookup.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { square } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import type { Panel } from "./panel.ts";

export function stationPicture(v: Panel, st: MonoStation | undefined): HTMLElement {
  if (st?.village !== undefined) return icon("town");
  const q = st && v.s.placed.find((p) => p.id === st.of), def = q && buildOf(v.rules, q.build);
  return def ? picture(buildPicture(def, v.s.age)) : icon(st?.kind === "depot" ? "depot" : "train");
}

const quarter = (v: Panel, st: MonoStation) => quarterStores({ s: v.s, rules: v.rules } as never, st);

/** What waits on the dock of an outpost. */
const dock = (v: Panel, village: string) => v.s.neighbours?.[village]?.dock ?? [];

/** How much of `item` the quarter of the station holds now. */
export const held = (v: Panel, st: MonoStation, item: string): number =>
  st.village !== undefined ? amountOf(dock(v, st.village), item) : quarter(v, st).reduce((n, p) => n + amountOf(p.store, item) + amountOf(p.input, item), 0);

/** What the quarter of a station holds or makes now. */
export function goodsAt(v: Panel, st: MonoStation): string[] {
  if (st.village !== undefined) return dock(v, st.village).filter((x) => x.n > 0).map((x) => x.id);
  const found = new Set<string>();
  for (const p of quarter(v, st)) {
    const def = buildOf(v.rules, p.build);
    for (const x of [...offered(v.rules, p), ...p.input]) if (x.n > 0) found.add(x.id);
    for (const x of def?.workshop?.out ?? []) found.add(x.id);
    if (def?.extractor) found.add(def.extractor.item);
  }
  return [...found];
}

export const goodName = (v: Panel, id: string): string => id === ANY ? "Au choix du train" : nameOf(v.rules, id);

/** A good of a station, with what the quarter holds. `press`: it is chosen or left. */
export function goodSquare(v: Panel, st: MonoStation, id: string, what: string, on?: boolean, press?: () => void): HTMLElement {
  const n = held(v, st, id);
  return square({ id, title: `${nameOf(v.rules, id)} : ${n}`, n, on, data: press ? { mono: what, part: what } : undefined, press });
}
