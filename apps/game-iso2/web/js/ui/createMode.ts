/// <reference lib="dom" />
/**
 * "Créer": the creative tools of the iso editor (menu/headMenu.ts) in the place of the menu of the game, and back.
 * The game stands still meanwhile: the page is told by `changed`.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { icon } from "./icons.ts";

/** What the switch needs of each menu. */
export interface CreateDeps {
  hud: { show(on: boolean): void };
  /** Made at the first use: a player who never creates does not load it. */
  tools(): { setVisible(on: boolean): void };
  /** The tool of the editor is put away when the game comes back. */
  changed?(creating: boolean): void;
}

export class CreateMode {
  readonly button = h("button", { type: "button", class: "i2-back", hidden: true, onclick: () => this.set(false) }, icon("play"), h("span", {}, "Jouer"));
  private tools: { setVisible(on: boolean): void } | null = null;
  private on = false;

  constructor(host: HTMLElement, private d: CreateDeps) {
    host.append(this.button);
  }

  get creating(): boolean {
    return this.on;
  }

  set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    if (on) this.tools ??= this.d.tools();
    this.d.hud.show(!on);
    this.tools?.setVisible(on);
    this.button.hidden = !on;
    this.d.changed?.(on);
  }
}
