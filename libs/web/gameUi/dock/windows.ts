/// <reference lib="dom" />
/**
 * The windows of the later systems: a row of buttons (only for what the game has opened) and one panel.
 * Each system is one module giving a `WindowDef`; this file only shows and closes them.
 */
import type { SceneLand } from "../play/scene.ts";
import { h } from "../../dom.ts";
import { actionOf, keyName, liveKeys } from "../settings.ts";
import type { Action, GameState, PathKind, Rules, WorldView } from "@iso-engine/game/types.ts";

/** What a window may ask of the page. */
export interface WindowHost {
  rules: Rules;
  state: GameState;
  view?: WorldView;
  /** The land as it is drawn, from a page whose map is turned like its view. */
  land?: SceneLand;
  /** Does the action; gives the text of a refusal, or "". */
  act(a: Action): string;
  /** The next click on the ground calls `place` with the tile (right click gives up). */
  arm(label: string, place: (x: number, y: number) => void): void;
  /** Takes the path tool in hand, on this kind of path. */
  tool(kind: PathKind): void;
  /** Lays the ghost site of one building. */
  ghost(build: string, x: number, y: number): void;
  /** Camera on a tile. */
  look(x: number, y: number): void;
}

export interface WindowDef {
  id: string;
  label: string;
  /** A sign shown on its button. */
  icon?: string;
  /** The action of the settings whose key opens it. */
  action?: string;
  /** False while the game has not opened this system: no button. */
  visible(host: WindowHost): boolean;
  /** Its body keeps its own elements and may be drawn again while a field of it has the focus. */
  live?: boolean;
  /** Drawn again when this changes. */
  stamp(host: WindowHost): unknown;
  body(host: WindowHost, again: () => void): (HTMLElement | null)[];
}

export class Windows {
  private current: WindowDef | null = null;
  private shown = "";
  private dockShown = "";
  private dirty = false;
  private host: WindowHost | null = null;
  private message = h("p", { class: "dk-msg", attrs: { role: "status" } });
  private content = h("div", { class: "dk-body" });
  private title = h("h2", {});
  private dock = h("nav", { class: "dk-dock" });
  private panel = h("section", { class: "dk-panel", hidden: true, attrs: { role: "dialog" } },
    h("div", { class: "dk-head" }, this.title, h("button", { type: "button", class: "dk-close", attrs: { "aria-label": "Fermer" }, onclick: () => this.close() }, "✕")),
    this.message, this.content);
  readonly root = h("div", { class: "dk-root" }, this.dock, this.panel);

  constructor(private defs: WindowDef[]) {
    this.root.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.root.addEventListener("wheel", (e) => e.stopPropagation());
  }

  get isOpen(): boolean {
    return !!this.current;
  }

  /** Shows the words of a refusal (or of a success) at the top of the panel. */
  say(text: string): void {
    this.message.textContent = text;
  }

  toggle(id: string): void {
    if (this.current?.id === id) return void this.close();
    const def = this.defs.find((d) => d.id === id);
    if (!def || !this.host || !def.visible(this.host)) return;
    this.current = def;
    this.title.textContent = def.label;
    this.panel.dataset.window = def.id;
    this.panel.hidden = false;
    this.message.textContent = "";
    this.dirty = true;
    this.draw();
  }

  /** True when a window was open. */
  close(): boolean {
    if (!this.current) return false;
    this.current = null;
    this.panel.hidden = true;
    this.content.replaceChildren();
    return true;
  }

  /** The key of a window, when it has one. */
  key(e: KeyboardEvent): boolean {
    // the map opens with the letter M too: on a French keyboard the default place of the key is elsewhere
    const action = actionOf(liveKeys(), e) ?? (e.key.toLowerCase() === "m" && liveKeys().carte === "KeyM" ? "carte" : undefined);
    const def = action ? this.defs.find((d) => d.action === action) : undefined;
    if (!def || !this.host || !def.visible(this.host)) return false;
    this.toggle(def.id);
    return true;
  }

  update(host: WindowHost): void {
    this.host = host;
    const open = this.defs.filter((d) => d.visible(host));
    const ids = open.map((d) => d.id + (d.action ? keyName(d.action) : "")).join();
    if (ids !== this.dockShown) {
      this.dockShown = ids;
      this.dock.replaceChildren(...open.map((d) => h("button", { type: "button", class: "dk-btn", dataset: { window: d.id }, attrs: { title: d.label, "aria-label": d.label }, onclick: () => this.toggle(d.id) },
        h("span", { class: "dk-icon" }, d.icon ?? "▣"), h("small", {}, d.label), d.action ? h("kbd", {}, d.action === "carte" && liveKeys().carte === "KeyM" ? "M" : keyName(d.action)) : null)));
    }
    this.draw();
  }

  private draw(): void {
    const def = this.current, host = this.host;
    if (!def || !host) return;
    const stamp = JSON.stringify([def.id, def.stamp(host)]);
    // not while the player types or holds a button in the panel
    if (!this.dirty && (stamp === this.shown || this.panel.querySelector("input:focus, button:active"))) return;
    this.shown = stamp;
    this.dirty = false;
    const again = () => {
      this.dirty = true;
      this.draw();
    };
    const top = this.content.scrollTop;
    this.content.replaceChildren(...def.body(host, again).filter((e): e is HTMLElement => !!e));
    this.content.scrollTop = top;
  }
}
