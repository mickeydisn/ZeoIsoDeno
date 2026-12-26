/// <reference lib="dom" />
/**
 * "À faire", the one block of what to do: the next step (the steps of the tutorial at first), the quest it serves,
 * one idea of the assistant, and the way to the journal and the book.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { ACTIONS, keyName } from "../../../../../../libs/web/gameUi/settings.ts";
import type { AdviceCard } from "../../../../../../libs/web/gameUi/build/adviceCard.ts";
import { type Quest, questsOf } from "../../../../../../libs/web/gameUi/quests.ts";
import type { TutorialView } from "../../../../../../libs/web/gameUi/tutorialView.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { icon, picture } from "../icons.ts";
import { bar } from "../strips/card.ts";
import type { Say } from "../types.ts";
import { Block, button, foldLine, type Folds } from "./block.ts";

/** The step-by-step quest first, else the first one of the other lines. */
export const mainQuest = (s: GameState, rules: Rules): Quest | undefined => {
  const now = questsOf(s, rules).filter((q) => q.state === "now" && !q.hidden);
  return now.find((q) => q.line === "minute") ?? now[0];
};

export class TodoBlock extends Block {
  /** Journal and book, under the block when it is open: the hud owns them. */
  readonly foot = h("div", { class: "i2-col-foot", hidden: true });
  private tutorial: TutorialView | null = null;
  private advice: AdviceCard | null = null;
  private ideaOpen = false;
  private refusal = "";
  private last: [GameState, Rules] | null = null;

  constructor(private say: Say, private folds: Folds) {
    super("todo");
    this.root.append(this.foot);
  }

  take(tutorial: TutorialView, advice?: AdviceCard): void {
    this.tutorial = tutorial;
    this.advice = advice ?? null;
  }

  private again(): void {
    if (this.last) this.update(...this.last);
  }

  update(s: GameState, rules: Rules): void {
    this.last = [s, rules];
    // the free game puts the line away
    const view = this.tutorial && !this.tutorial.root.hidden ? this.tutorial : null;
    const world = s.planet ? view?.world ?? null : null, t = world ? null : view?.todo ?? null, g = t?.guide;
    // a step of the tutorial is open until the player closes it
    const fold = g ? "tuto" : "todo", open = this.folds.isOpen(fold, !!g);
    // closed, the quest is read only when it is the line
    const q = !g && !world && (open || !t) ? mainQuest(s, rules) : undefined;
    const idea = !g && open ? this.advice?.advice ?? null : null;
    const line = world ? world.next ?? world.name : t ? t.act ?? t.line : q?.text ?? "Journal et livre";
    const count = t?.need ? `${Math.floor(Math.min(t.have ?? 0, t.need))}/${t.need}` : "";
    const text = g ? view!.guideText(g) : "", keys = view && t ? view.keys() : [];
    const see = !!t && (t.place !== undefined || !!t.item || !!t.research);
    const said = [line, count, t?.icon, t?.where, keys, see, g && [g.id, text, g.hold, g.done, g.skippable, g.needs], q && [q.text, q.have, q.need], idea && [idea.why, idea.name, this.ideaOpen, this.refusal], world?.goals];
    this.foot.hidden = !open;
    this.draw(said, () => {
      const head = foldLine(open, `À faire : ${line}${count ? `, ${count}` : ""}`, () => (this.folds.flip(fold, !!g), this.again()),
        t?.icon ? picture(iconUrl(t.icon)) : icon("quest"),
        h("span", { class: "i2-col-text" }, h("small", {}, "À faire ", h("b", {}, count)), h("span", {}, line)));
      if (!open) return [head];
      const body: Node[] = [];
      if (g) {
        body.push(h("p", {}, text));
        if (g.needs.length > 1) body.push(h("div", { class: "i2-col-needs" }, ...g.needs.map((n) =>
          h("span", { class: `i2-col-sq ${n.have >= n.n ? "ok" : ""}`, dataset: { item: n.id }, attrs: { title: nameOf(rules, n.id), role: "img", "aria-label": `${nameOf(rules, n.id)} : ${Math.min(n.have, n.n)} sur ${n.n}` } },
            picture(iconUrl(n.id)), h("b", {}, `${Math.min(n.have, n.n)}/${n.n}`)))));
        if (g.done !== undefined) body.push(h("div", { class: "i2-col-run", dataset: { part: "done" } }, bar(g.done / 100)));
        if (g.hold) body.push(h("p", { class: "i2-col-dim" }, this.say("tuto_hold")));
      }
      const kbd = keys.map((k) => h("kbd", { title: ACTIONS.find((a) => keyName(a.id) === k)?.label ?? "" }, k));
      if (t?.where || see || kbd.length) body.push(h("div", { class: "i2-col-row", dataset: { part: "where" } },
        h("span", { class: "i2-col-dim" }, t?.where ?? "", " ", ...kbd), ...(see ? [button("see", "Voir", () => view!.see())] : [])));
      if (q && t) body.push(h("div", { class: "i2-col-sep", dataset: { part: "quest" } },
        h("div", { class: "i2-col-row" }, h("span", {}, q.text), h("small", {}, `${Math.floor(q.have)}/${q.need}`)), h("div", { class: "i2-col-run" }, bar(q.need ? q.have / q.need : 0))));
      if (world) body.push(h("ul", { class: "i2-col-goals" }, ...world.goals.map((goal) =>
        h("li", { class: goal.done ? "ok" : "" }, `${goal.done ? "✓" : "○"} ${goal.text} (${Math.floor(goal.have)}/${goal.need})`))));
      if (idea) body.push(h("div", { class: "i2-col-sep", dataset: { part: "idea" } },
        h("button", { type: "button", class: "i2-col-idea", dataset: { do: "idea" }, attrs: { "aria-expanded": String(this.ideaOpen) }, onclick: () => (this.ideaOpen = !this.ideaOpen, this.refusal = "", this.again()) },
          h("span", {}, `Idée : ${idea.name.toLowerCase()}`), h("i", { class: "i2-chev" })),
        ...(this.ideaOpen ? [h("p", { class: "i2-col-dim" }, this.refusal || this.say(idea.why)), h("div", { class: "i2-col-row i2-col-acts" },
          button("place", idea.open === undefined ? "Placer" : "Ouvrir", () => (this.refusal = this.advice!.accept(), this.again())),
          button("later", "Pas maintenant", () => (this.advice!.later(), this.ideaOpen = false, this.refusal = "", this.again()), "i2-col-link"))] : [])));
      if (g) body.push(h("div", { class: "i2-col-sep i2-col-row", dataset: { part: "tuto" } },
        g.skippable ? button("skip", "Passer cette étape", () => view!.skip(), "i2-col-link") : h("span", {}),
        button("leave", this.say("tuto_leave"), () => view!.leave(), "i2-col-link")));
      return [head, h("div", { class: "i2-col-body" }, ...body)];
    }, open);
  }
}
