/** The history of a save as the page draws it: the history itself, the clock, and the French names. */
import { itemsOf, deedsOf, eventsOf } from "../../../libs/engine/game/history/read.ts";
import type { History } from "../../../libs/engine/game/history/types.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";
import { namesOf } from "../analysis/readGame.ts";
import { readSaveFile } from "./saves.ts";

export interface HistoryView {
  name: string;
  history: History | null;
  clockStart?: number;
  settings: Rules["settings"];
  names: Record<string, string>;
}

export async function historyView(file: string): Promise<HistoryView> {
  const { name, state } = await readSaveFile(file), rules = await playRules(), h = state.history?.t.length ? state.history : null;
  const french = namesOf(rules), names: Record<string, string> = {};
  if (h) {
    const subjects = [...deedsOf(h).map((d) => d[3]), ...eventsOf(h).map((e) => e[2])].flatMap((what) => what.split(" ")[0].split(">"));
    for (const id of new Set([...itemsOf(h), ...subjects])) names[id] = french(id);
  }
  return { name, history: h, clockStart: state.clockStart, settings: rules.settings, names };
}
