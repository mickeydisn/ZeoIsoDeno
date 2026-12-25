/// <reference lib="dom" />
/**
 * The dialog of one building: a post or a workshop (its state, what goes in and out, its crew, its settings), a
 * reserve or a relay (what it holds, what it accepts), a house (its levels). The lines come from gameUi, drawn under
 * the iso skin; the clicks mean the same thing as in the 3D game (buildingClicks.ts).
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { Action, BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { buildingClick } from "../../../../../../libs/web/gameUi/build/buildingClicks.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { cycleOf, hasWindow, machineBody, reserveSettings, statusLine } from "../../../../../../libs/web/gameUi/machine.ts";
import { runFix } from "../../../../../../libs/web/gameUi/repair.ts";
import { buildPicture, picturesStamp } from "../buildPictures.ts";
import { picture } from "../icons.ts";
import type { Say } from "../types.ts";
import type { Frames } from "../windows/frames.ts";

const ID = "building";
/** Empty squares shown so that a reserve looks like one. */
const MIN_SQUARES = 24;

/** What a reserve holds (or, with `settings`, what it takes): also the store of a growing house. */
export function reserveBody(s: GameState, rules: Rules, say: Say, p: Placed, def: BuildDef, settings: boolean, act: (a: Action) => void, capacity = def.capacity ?? 0): HTMLElement[] {
  const full = p.store.reduce((n, x) => n + x.n, 0), part = capacity ? Math.min(1, full / capacity) : 0;
  const head = [statusLine(s, rules, say, p), h("div", { class: "fill" }, h("i", { style: { width: `${part * 100}%` } }))];
  if (settings) return [...head, ...reserveSettings(s, rules, say, p), ...buildingExtras(s, rules, p, act)];
  const squares = Array.from({ length: Math.max(MIN_SQUARES, p.store.length) }, (_, i) => {
    const st = p.store[i];
    return st ? h("button", { type: "button", class: "i2-square", dataset: { take: st.id }, attrs: { title: rules.items.find((x) => x.id === st.id)?.name ?? st.id } }, picture(iconUrl(st.id)), h("b", {}, st.n)) : h("span", { class: "i2-square empty" });
  });
  return [...head, h("div", { class: "i2-grid" }, ...squares), h("p", { class: "help" }, "Touche un objet pour le prendre. Ouvre ton sac pour en déposer.")];
}

export class BuildingDialog {
  /** The building shown. */
  id: number | null = null;
  private settings = false;
  private key = "";
  private state: GameState | null = null;

  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers) {
    for (const type of ["click", "contextmenu"] as const) {
      frames.root.addEventListener(type, (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=building] button"), s = this.state;
        if (!b || !s || this.id === null) return;
        if (type === "contextmenu") e.preventDefault();
        if (buildingClick(s, this.rules, this.id, b.dataset, e.shiftKey, type === "contextmenu", this.on)) this.key = "";
      });
    }
  }

  open(id: number): void {
    const def = this.defOf(id);
    if (!def) return;
    this.frames.close(ID);
    this.id = id;
    this.settings = false;
    this.key = "";
    const frame = this.frames.open(ID, { title: def.name, icon: picture(buildPicture(def, this.state?.age)), width: 440, height: 470, fit: true, onClose: () => (this.id = null) });
    frame.body.classList.add("iso-skin", "i2-building");
    this.render(this.state!);
  }
  close(): void {
    this.frames.close(ID);
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID);
    if (!frame || this.id === null) return;
    const p = s.placed.find((q) => q.id === this.id);
    if (!p) return this.close(); // it was taken back
    const def = this.rules.builds.find((b) => b.id === p.build)!;
    frame.body.querySelectorAll<HTMLElement>("[data-cycle]").forEach((e) => (e.style.width = `${cycleOf(this.rules, p) * 100}%`));
    const key = JSON.stringify([Math.floor(s.time), p.store, p.input, p.worker, p.conf, p.level, p.heads, this.settings, s.inventory, picturesStamp()]);
    if (key === this.key || frame.root.querySelector("button:active")) return;
    this.key = key;
    const top = frame.body.scrollTop;
    frame.extra.replaceChildren(...(def.role === "depot" ? this.reserveHead(p, def) : []));
    frame.body.replaceChildren(...(def.role === "depot" ? reserveBody(s, this.rules, this.say, p, def, this.settings, (a) => this.on.act(a)) : this.machine(s, p, def)), ...beastRows(s, this.rules, p, (a) => this.on.act(a)));
    frame.body.scrollTop = top;
  }

  private defOf(id: number): BuildDef | undefined {
    const p = this.state?.placed.find((q) => q.id === id);
    return p && this.rules.builds.find((b) => b.id === p.build);
  }

  private machine(s: GameState, p: Placed, def: BuildDef): HTMLElement[] {
    const extras = buildingExtras(s, this.rules, p, (a) => this.on.act(a));
    if (def.houses || !hasWindow(def)) return this.house(s, p, def, extras);
    return machineBody(s, this.rules, this.say, p, (f) => {
      runFix(f, this.on);
      // what is now in hand is used on the ground: the dialog leaves the way
      if (f.do === "build" || f.do === "path") this.close();
    }, extras);
  }

  private house(s: GameState, p: Placed, def: BuildDef, extras: HTMLElement[]): HTMLElement[] {
    return [h("div", { class: "i2-house" }, picture(buildPicture(def, s.age)), h("div", {}, def.houses ? h("b", {}, this.say("ui_houses", { n: def.houses })) : null, h("small", {}, p.built ? "En bon état." : "En chantier."))), ...extras];
  }

  private reserveHead(p: Placed, def: BuildDef): HTMLElement[] {
    const full = p.store.reduce((n, x) => n + x.n, 0);
    return [h("span", { class: "i2-chip" }, `${full} / ${def.capacity ?? 0}`), h("button", { type: "button", class: `i2-btn small${this.settings ? " on" : ""}`, onclick: () => {
      this.settings = !this.settings;
      this.key = "";
      setTimeout(() => this.state && this.render(this.state));
    } }, this.say("ui_settings"))];
  }
}
