/// <reference lib="dom" />
/**
 * The mayor in the left column, under "À faire", in two boxes: the choice (none, his advice, alone) with the camera on
 * him, and his journal: the goal, what he is at (or advises), what comes, what is done, what he gave up. Each part of
 * the journal folds on its own; a name whose place is known is pressed to see it. In "Vue du ciel" the journal stays.
 */
import type { MayorMode } from "@iso-engine/game/cityMayor/types.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { type LogEntry, type MayorSays, mayorSays } from "@iso-engine/game/cityMayor/say.ts";
import { buildOf } from "@iso-engine/game/rules/lookup.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { IN_GAME } from "../../../../../../iso-game/page/mayorPlans.ts";
import { icon, type IconName, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { itemPicture } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { bareButton, button, fold, grow } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { buildIconUrl } from "../../../../../../libs/web/gameUi/pictures/buildIcons.ts";
import { followButton, isFollowing, type MayorAsks, MODES } from "../town/mayorTask.ts";
import { PHONE } from "../shell/place.ts";
import { Block, type Folds, inside } from "./block.ts";

/** The column is narrow. */
const SHORT: Partial<Record<MayorMode, string>> = { off: "Sans", auto: "Auto" };
const MARKS: Partial<Record<MayorMode, IconName>> = { off: "mayor_off", advice: "mayor_advice", auto: "mayor_auto" };

/** No mayor in the rules, or a town on another planet with none. */
const none = (rules: Rules) => !rules.settings.mayors?.[IN_GAME];

export class MayorBlock extends Block {
  constructor(private asks: MayorAsks) {
    super("mayor");
  }

  update(s: GameState, rules: Rules): void {
    if (none(rules)) return this.draw(null, () => []);
    const mode = s.mayor?.mode ?? "off";
    this.draw([mode, isFollowing()], () => [
      inside(
        h("div", { class: "mayor-modes" }, ...MODES.map(([id, label]) =>
          button({ text: SHORT[id] ?? label, icon: MARKS[id], title: label, on: id === mode, wide: true, data: { choose: id }, press: () => this.asks.act({ type: "mayor", config: IN_GAME, mode: id }) }))),
        mode === "off" ? null : followButton(),
      ),
    ], true);
  }
}

type PartId = "aim" | "now" | "next" | "done" | "dropped";

export interface Part {
  id: PartId;
  name: string;
  mark: IconName;
  list: LogEntry[];
}

/** The journal, part by part, with no delivery to do or to come; `goes`: he is on a long way (where to, when named). */
export function journalOf(v: MayorSays, goes: boolean | string = false): Part[] {
  const plain = (text: string, at?: Point): LogEntry => ({ text, why: "", ...(at ? { at } : {}) });
  const advises = v.mode === "advice" && !v.doing && !v.orders.length;
  const now = advises
    ? v.log.now ?? plain("Il réfléchit…")
    : goes ? plain(`Se déplace${typeof goes === "string" ? ` vers : ${goes}` : ""}`, v.log.now?.at) : { ...v.log.now, ...plain(v.action, v.log.now?.at) };
  const parts: Part[] = [
    { id: "aim", name: "Objectif", mark: "quest", list: v.aim ? [plain(v.aim)] : [] },
    { id: "now", name: advises ? "Conseil" : "En ce moment", mark: "go", list: v.brings && !goes ? [] : [now] },
    { id: "next", name: "À venir", mark: "right", list: v.log.next },
    { id: "done", name: "Fait", mark: "check", list: v.log.done },
    { id: "dropped", name: "Annulé", mark: "close", list: v.log.dropped },
  ];
  return parts.filter((p) => p.list.length);
}

export class MayorLogBlock extends Block {
  private last: [GameState, Rules] | null = null;

  constructor(private folds: Folds, private asks: MayorAsks) {
    super("mayor-log");
  }

  /** Open at first, but on a phone the map comes before. */
  private get first(): boolean {
    return !globalThis.matchMedia?.(PHONE).matches;
  }

  private flip(id: string, first: boolean): void {
    this.folds.flip(id, first);
    this.update(...this.last!);
  }

  /** The picture of what a task is about, or the mark of its part; pressed when its place is known. */
  private line(rules: Rules, t: LogEntry, mark: IconName): HTMLElement {
    const def = t.build ? buildOf(rules, t.build) : undefined, { at } = t;
    const said = [t.item ? itemPicture(t.item) : def ? picture(buildIconUrl(def)) : icon(mark), h("span", {}, t.text)];
    return h("li", {}, at
      ? bareButton({ class: "mayor-see", title: `Voir sur la carte${t.why ? ` : ${t.why}` : ""}`, dataset: { do: "look" }, onclick: () => this.asks.look(at.x, at.y) }, ...said)
      : h("span", { title: t.why }, ...said));
  }

  update(s: GameState, rules: Rules): void {
    this.last = [s, rules];
    if (none(rules) || (s.mayor?.mode ?? "off") === "off") return this.draw(null, () => []);
    const parts = journalOf(mayorSays(s, rules), this.asks.goes?.()), open = this.folds.isOpen("mayor-log", this.first);
    const opened = parts.map((p) => this.folds.isOpen(`log-${p.id}`, true));
    this.draw([opened, parts.map((p) => [p.name, p.list.map((t) => [t.text, t.at])])], () => {
      const head = fold(open, "Journal du maire", () => this.flip("mayor-log", this.first), grow(h("b", {}, "Journal du maire")));
      return open
        ? [head, inside(...parts.map((p, i) =>
          h("div", { class: "mayor-part", dataset: { log: p.id } },
            fold(opened[i], p.name, () => this.flip(`log-${p.id}`, true), grow(h("h3", {}, p.name))),
            opened[i] ? h("ul", { class: "mayor-log" }, ...p.list.map((t) => this.line(rules, t, p.mark))) : null)))]
        : [head];
    }, open);
  }
}
