/// <reference lib="dom" />
/**
 * One line for each trouble, the same in the left column and in the town window: the cause, what it counts, its one
 * button and the cross that puts it aside. A tap on the cause says its buildings and how to repair.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { alertDetail } from "../../../../../../libs/web/gameUi/messages/alerts.ts";
import { countWords, nextPlace, putAside, SEND_LABEL, takeBack, type Trouble } from "../../../../../../libs/web/gameUi/messages/troubles.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { itemPicture } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bareButton, button, cap, cls, note } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Say } from "../types.ts";
import { act } from "./block.ts";

const TONE = { red: "bad", orange: "warn", grey: "dim" } as const;

export interface LineAsks {
  s: GameState;
  rules: Rules;
  say: Say;
  /** The cause whose buildings are shown. */
  shown: string;
  show(code: string): void;
  goTo(id: number): void;
  send(ids: number[]): void;
  /** After a trouble is put aside or taken back. */
  again(): void;
  /** A second button, where there is room for it. */
  more?(t: Trouble): HTMLElement | null;
}

export function troubleLines(list: Trouble[], on: LineAsks): HTMLElement[] {
  return list.flatMap((t) => {
    const open = on.shown === t.code, detail = open ? alertDetail(on.s, on.rules, on.say, t) : null;
    const [cause, repair] = t.text.split(" → "), short = t.short ?? cause;
    // the buttons go under the words when both do not fit; the cross stays at the top right
    const line = h("div", { class: "ui-row al-line", dataset: { kind: t.code, level: t.level } },
      t.nobody ? icon("people") : t.item ? itemPicture(t.item) : icon("warn"),
      h("div", { class: "ui-row wrap ui-grow" }, bareButton({ class: cls("ui-grow", "al-text", !t.aside && TONE[t.level]), dataset: { do: "detail" }, title: t.text, attrs: { "aria-expanded": String(open), "aria-label": `${short}, ${countWords(t)}` }, onclick: () => on.show(open ? "" : t.code) },
        short, h("small", { class: "al-count" }, countWords(t))),
      t.nobody ? act("send", SEND_LABEL, () => on.send(t.ids)) : t.ids.length ? act("see", "Voir", () => on.goTo(nextPlace(t))) : null,
      on.more?.(t)),
      t.aside ? act("back", "Reprendre", () => (takeBack(on.s, t), on.again()))
        : t.level === "grey" ? null : button({ icon: "close", mini: true, title: "Mettre de côté", data: { do: "aside" }, press: () => (putAside(on.s, t), on.again()) }));
    if (!detail) return [line];
    // how to repair; else the whole sentence, when the line says only its start
    const advice = repair ? cap(repair) : t.nobody || cause.replace(/\.$/, "") === t.short || detail.some((d) => d.why) ? "" : cause;
    return [line, h("div", { class: "ui-well", dataset: { kind: t.code } },
      ...detail.map((d) => h("p", {}, `${d.name}${d.n > 1 ? ` ×${d.n}` : ""}${d.why ? ` : ${d.why}` : ""}`)), advice ? note(advice, "") : null)];
  });
}
