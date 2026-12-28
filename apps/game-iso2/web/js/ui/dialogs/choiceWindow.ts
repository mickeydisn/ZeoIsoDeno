/// <reference lib="dom" />
/**
 * The bonus of a finished monument, two cards side by side. It opens by itself once, never stops the game, may be shut:
 * an alert leads back to it until the choice is made.
 */
import { openChoices } from "@iso-engine/game/choices.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { Frames } from "../windows/frames.ts";
import { choiceArt } from "./choiceArt.ts";

const ID = "choice";

export class ChoiceWindow {
  private state: GameState | null = null;
  /** The monuments already offered, and the one shown with what is picked. */
  private seen = new Set<string>();
  private build = "";
  private picked = "";
  private key = "";

  constructor(private frames: Frames, private rules: Rules, private act: (a: Action) => void) {}

  open(build?: string): void {
    const s = this.state, list = s ? openChoices(s, this.rules) : [];
    const one = list.find((c) => c.build === build) ?? list[0];
    if (!one) return;
    this.seen.add(one.build);
    this.build = one.build;
    this.picked = this.key = "";
    this.frames.open(ID, { title: `${one.name} : c’est fini !`, icon: "quest", width: 600, height: 460, fit: true });
    this.draw();
  }

  render(s: GameState): void {
    this.state = s;
    if (this.frames.get(ID)) return this.draw();
    const fresh = openChoices(s, this.rules).find((c) => !this.seen.has(c.build));
    if (fresh) this.open(fresh.build);
  }

  private draw(): void {
    const frame = this.frames.get(ID), s = this.state;
    if (!frame || !s) return;
    const one = openChoices(s, this.rules).find((c) => c.build === this.build);
    if (!one) return void this.frames.close(ID);
    const key = `${this.build} ${this.picked}`;
    if (key === this.key && frame.body.childNodes.length) return;
    this.key = key;
    frame.body.classList.add("i2-win");
    frame.body.replaceChildren(h("div", { class: "i2-q-choice" },
      h("p", {}, "Choisis un bonus. Tu le gardes toute la partie."),
      h("div", { class: "pick" }, ...one.options.map((o) => h("button", {
        type: "button", class: o.id === this.picked ? "on" : "", dataset: { option: o.id }, attrs: { "aria-pressed": String(o.id === this.picked) },
        onclick: () => (this.picked = o.id, this.draw()),
      }, choiceArt(o.id), h("b", {}, o.name), h("span", {}, o.text)))),
      h("button", { type: "button", class: "i2-q-go", disabled: !this.picked, dataset: { keep: "1" }, onclick: () => this.act({ type: "chooseBonus", build: one.build, option: this.picked }) }, "Garder ce bonus"),
      h("small", {}, "Tu peux fermer et choisir plus tard. Les bonus gardés se revoient dans la fenêtre Ville.")));
  }
}
