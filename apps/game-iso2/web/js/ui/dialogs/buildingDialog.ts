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
import { cycleOf, hasWindow, machineBody, statusLine } from "../../../../../../libs/web/gameUi/machine.ts";
import { runFix } from "../../../../../../libs/web/gameUi/repair.ts";
import { buildPicture, picturesStamp } from "../buildPictures.ts";
import { picture } from "../icons.ts";
import type { Say } from "../types.ts";
import { storageBody } from "./storageBody.ts";
import type { Frames } from "../windows/frames.ts";

const ID = "building";

export class BuildingDialog {
  /** The building shown. */
  id: number | null = null;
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
    const key = JSON.stringify([Math.floor(s.time), p.store, p.input, p.worker, p.conf, p.level, p.heads, s.inventory, picturesStamp()]);
    if (key === this.key || frame.root.querySelector("button:active")) return;
    this.key = key;
    const top = frame.body.scrollTop;
    frame.body.replaceChildren(...(def.role === "depot" ? this.storage(s, p, def) : this.machine(s, p, def)), ...beastRows(s, this.rules, p, (a) => this.on.act(a)));
    frame.body.scrollTop = top;
  }

  private defOf(id: number): BuildDef | undefined {
    const p = this.state?.placed.find((q) => q.id === id);
    return p && this.rules.builds.find((b) => b.id === p.build);
  }

  private storage(s: GameState, p: Placed, def: BuildDef): HTMLElement[] {
    const act = (a: Action) => this.on.act(a);
    return [statusLine(s, this.rules, this.say, p), storageBody(s, this.rules, p, def, act), ...buildingExtras(s, this.rules, p, act)];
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
}
