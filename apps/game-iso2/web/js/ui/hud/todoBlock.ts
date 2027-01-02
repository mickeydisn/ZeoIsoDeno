/// <reference lib="dom" />
/**
 * "À faire", the one block of what to do: the bonuses to choose, the next step (the steps of the tutorial at first),
 * the quest it serves, what the capsule and the town ask, the outing of the moment, and the way to the journal and the books.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { ACTIONS, keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { type Quest, questsOf } from "../../../../../../libs/web/gameUi/windows/quests.ts";
import type { TutorialView } from "../../../../../../libs/web/gameUi/messages/tutorialView.ts";
import { openChoices } from "@iso-engine/game/goals/choices.ts";
import { offeredPlans } from "@iso-engine/game/goals/objectives.ts";
import { capsuleAsks } from "../../../../../../libs/web/gameUi/windows/ordersWindow.ts";
import { perMinute } from "@iso-engine/game/goods/stats.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { nameOf, orderOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { itemPicture, square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { apart, bar, button, fold as foldLine, grow, note, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Say } from "../types.ts";
import { cityAsk, cityAskRow } from "../town/cityAsk.ts";
import { showChoice } from "../story/choiceArt.ts";
import { act, Block, type Folds, inside } from "./block.ts";

/** The step-by-step quest first, else the first one of the other lines. */
export const mainQuest = (s: GameState, rules: Rules): Quest | undefined => {
  const now = questsOf(s, rules).filter((q) => q.state === "now" && !q.hidden);
  return now.find((q) => q.line === "minute") ?? now[0];
};

/** What the capsule asks: what to redraw on, and its line; null: nothing. */
function capsule(s: GameState, rules: Rules): { said: unknown; line(): HTMLElement } | null {
  const o = s.order ? orderOf(rules, s.order.id) : undefined, plans = offeredPlans(s, rules).length > 0;
  const first = o ?? capsuleAsks(s, rules)[0];
  if (!plans && !first) return null;
  // one line made as the one of the next step: its picture, its words, its button
  const head = (text: string) => row(first ? itemPicture(first.item) : icon("quest"), grow(text), act("capsule", "Voir", () => emit("zeoiso-orders")));
  if (plans || !o) {
    const text = plans ? "La capsule : choisis ton plan" : "Demandes de la capsule";
    return { said: [text, first?.item], line: () => part("capsule", head(text)) };
  }
  const held = Math.floor(s.order!.held), rate = Math.round(perMinute(s, rules, o.item, "in", "building") * 10) / 10;
  return { said: [o.id, held, rate], line: () => part("capsule", head(o.text), bar(held / o.seconds, o.text), h("small", { class: rate < o.perMin ? "warn" : "" }, `${rate} / ${o.perMin} par minute`)) };
}

const part = (name: string, ...list: Node[]): HTMLElement => h("div", { class: "ui-stack", dataset: { part: name } }, ...list);

export class TodoBlock extends Block {
  /** The outing of the moment stands here (the page owns its button). */
  readonly outing = h("div", { class: "todo-outing" });
  /** Journal and books, under the block when it is open: the hud owns them. */
  readonly foot = h("div", { class: "block-foot ui-row", hidden: true });
  private tutorial: TutorialView | null = null;
  private last: [GameState, Rules] | null = null;

  constructor(private say: Say, private folds: Folds, private give: (yes: boolean) => void = () => {}) {
    super("todo");
    this.root.append(this.outing, this.foot);
  }

  take(tutorial: TutorialView): void {
    this.tutorial = tutorial;
  }

  private again(): void {
    if (this.last) this.update(...this.last);
  }

  update(s: GameState, rules: Rules): void {
    this.last = [s, rules];
    // the free game puts the line away
    const view = this.tutorial && !this.tutorial.hidden ? this.tutorial : null;
    const world = s.planet ? view?.world ?? null : null, t = world ? null : view?.todo ?? null, g = t?.guide;
    // a step of the tutorial is open until the player closes it
    const fold = g ? "tuto" : "todo", open = this.folds.isOpen(fold, !!g);
    // closed, the quest is read only when it is the line
    const q = !g && !world && (open || !t) ? mainQuest(s, rules) : undefined;
    const line = world ? world.next ?? world.name : t ? t.act ?? t.line : q?.text ?? "Journal et livre";
    const count = t?.need ? `${Math.floor(Math.min(t.have ?? 0, t.need))}/${t.need}` : "";
    const text = g ? view!.guideText(g) : "", keys = view && t ? view.keys() : [];
    const see = !!t && (t.place !== undefined || !!t.item || !!t.research);
    const choices = openChoices(s, rules), asked = capsule(s, rules), town = world ? null : cityAsk(s);
    const said = [choices.map((c) => c.build), asked?.said, town, line, count, t?.icon, t?.where, keys, see, g && [g.id, text, g.hold, g.done, g.skippable, g.needs], q && [q.text, q.have, q.need], world?.goals];
    this.foot.hidden = !open;
    this.draw(said, () => {
      const head = foldLine(open, `À faire : ${line}${count ? `, ${count}` : ""}`, () => (this.folds.flip(fold, !!g), this.again()),
        t?.icon ? itemPicture(t.icon) : icon("quest"), grow(line), h("b", {}, count));
      // a gift is no trouble: it stands at the top
      const top = choices.map((c) => button({ text: `${c.name} : choisir ton bonus`, kind: "go", wide: true, data: { do: "choose" }, press: () => showChoice(c.build) }));
      const around = [...top, head, ...(asked ? [asked.line()] : []), ...(town ? [cityAskRow(rules, town, this.give)] : [])];
      if (!open) return around;
      const body: Node[] = [];
      if (g) {
        body.push(h("p", {}, text));
        if (g.needs.length > 1) {
          body.push(squares(g.needs.map((n) => {
            const have = Math.min(n.have, n.n);
            return square({ id: n.id, n: `${have}/${n.n}`, title: `${nameOf(rules, n.id)} : ${have} sur ${n.n}`, cls: n.have >= n.n ? "yes" : "" });
          }), { across: "line" }));
        }
        if (g.done !== undefined) body.push(bar(g.done / 100));
        if (g.hold) body.push(note(this.say("tuto_hold")));
      }
      const kbd = keys.map((k) => h("kbd", { title: ACTIONS.find((a) => keyName(a.id) === k)?.label ?? "" }, k));
      if (t?.where || see || kbd.length) body.push(part("where", apart(h("small", {}, t?.where ?? "", " ", ...kbd), see && act("see", "Voir", () => view!.see()))));
      if (q && t) body.push(part("quest", apart(h("span", {}, q.text), h("small", {}, `${Math.floor(q.have)}/${q.need}`)), bar(q.need ? q.have / q.need : 0)));
      if (world) body.push(h("ul", {}, ...world.goals.map((goal) =>
        h("li", { class: goal.done ? "ok" : "" }, `${goal.done ? "✓" : "○"} ${goal.text} (${Math.floor(goal.have)}/${goal.need})`))));
      if (g) body.push(row(g.skippable && act("skip", "Passer cette étape", () => view!.skip(), { kind: "link" }), act("leave", this.say("tuto_leave"), () => view!.leave(), { kind: "link" })));
      return [...around, inside(...body)];
    }, open);
  }
}
