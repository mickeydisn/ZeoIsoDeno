/// <reference lib="dom" />
/**
 * Le journal des quêtes (touche J) et la fête d'une quête finie (2 secondes, sans bloquer le jeu).
 * Les quêtes finies sont en vert, la quête en cours porte sa phrase d'aide sur la touche à utiliser,
 * les quêtes à venir sont grisées.
 */
import { h } from "../dom.ts";
import { OBJECTIVE_LINES, type GameState, type Rules } from "@iso-engine/game/types.ts";
import { questsOf } from "./quests.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

export const CHEER_SECONDS = 2;

export class Journal {
  readonly root = h("div", { class: "jeu-journal", hidden: true });
  readonly cheer = h("div", { class: "jeu-cheer", hidden: true });
  private key = "";
  private state: GameState | null = null;
  private cheerTimer = 0;

  constructor(private rules: Rules, private say: Say) {
    this.root.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("[data-close]")) this.close();
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
    this.key = "";
    if (this.state) this.render(this.state);
  }

  close(): void {
    this.root.hidden = true;
  }

  render(s: GameState): void {
    this.state = s;
    if (!this.isOpen) return;
    const quests = questsOf(s, this.rules);
    const key = JSON.stringify(quests);
    if (key === this.key) return;
    this.key = key;
    const say = this.say;
    const sections = OBJECTIVE_LINES.map((line) => {
      const all = quests.filter((q) => q.line === line), at = all.findIndex((q) => q.state === "now");
      // the last one done, the one in hand, the next one: the rest is still to discover
      // the side line has a chain per building: all the ones in hand
      const mine = line === "grow" ? all.filter((q) => q.state === "now") : at < 0 ? all.slice(-1) : all.slice(Math.max(0, at - 1), at + 2);
      if (!mine.length) return null;
      return h("section", { class: "line" },
        h("h3", {}, say(`ui_line_${line}`)),
        ...mine.map((q) => h("div", { class: `quest ${q.state}`, dataset: { quest: q.id } },
          h("u", {}, q.state === "done" ? "✓" : q.state === "now" ? "▶" : ""),
          h("div", { class: "what" },
            h("span", { class: "t" }, q.hidden ? say("ui_quest_hidden") : q.text),
            q.state === "now" ? h("small", {}, say(q.help)) : null),
          q.state === "now" && q.need > 1 ? h("span", { class: "n" }, `${q.have} / ${q.need}`) : null,
          q.state === "now" ? h("span", { class: "bar" }, h("i", { style: { width: `${Math.round((100 * q.have) / Math.max(1, q.need))}%` } })) : null)));
    });
    const done = quests.filter((q) => q.state === "done").length;
    this.root.replaceChildren(
      h("div", { class: "head" }, h("h2", {}, say("ui_journal")), h("span", { class: "small" }, say("ui_quests_done", { n: done, total: quests.length })),
        h("button", { type: "button", class: "x", dataset: { close: "1" }, attrs: { "aria-label": say("ui_close") } }, "✕")),
      ...sections.filter((x): x is HTMLElement => !!x),
    );
  }

  /** Une quête est finie : une bannière de deux secondes, qui ne prend pas la souris. */
  celebrate(text: string, title?: string, pictures: string[] = []): void {
    this.cheer.hidden = false;
    this.cheer.replaceChildren(h("u", {}, "✓"), h("div", {}, h("small", {}, title ?? this.say("ui_quest_done")), h("b", {}, text),
      pictures.length ? h("p", {}, ...pictures.map((src) => h("img", { src, width: 44, height: 44, alt: "" }))) : null));
    // on relance l'animation si une autre quête suit de près
    this.cheer.style.animation = "none";
    void this.cheer.offsetWidth;
    this.cheer.style.animation = "";
    clearTimeout(this.cheerTimer);
    this.cheerTimer = window.setTimeout(() => (this.cheer.hidden = true), CHEER_SECONDS * (pictures.length || title ? 2500 : 1000));
  }
}
