/** What the parts of the report "Historique" share: the view read, the words, the time axis, the choices made. */
import { clockOf } from "../../../libs/engine/game/day/clock.ts";
import { endOf, eventsOf } from "../../../libs/engine/game/history/read.ts";
import type { History } from "../../../libs/engine/game/history/types.ts";
import type { Group, Mark } from "../../../libs/web/chart/chart.ts";
import type { HistoryView } from "../server/historyView.ts";

export interface Ctx {
  view: HistoryView;
  h: History;
  domain: [number, number];
  /** "jour 5, 120 min" */
  at(t: number): string;
  name(id: string): string;
  marks: Mark[];
  group: Group;
  /** Draws the parts that show the choice. */
  redraw(): void;
}

/** Kept from a draw to the next. */
export const choice = { item: "", sort: "made", search: "", kind: "", who: -1, deed: -1, shown: 100 };

export function context(view: HistoryView, h: History, redraw: () => void): Ctx {
  return {
    view, h, redraw,
    domain: [h.from, endOf(h)],
    at: (t) => `jour ${clockOf(t, view.settings, view.clockStart).day + 1}, ${Math.round(t / 60)} min`,
    name: (id) => view.names[id] ?? id,
    marks: eventsOf(h).filter((e) => e[1] === "age").map((e) => ({ x: e[0], label: `Âge ${e[2]}` })),
    group: new Set(),
  };
}
