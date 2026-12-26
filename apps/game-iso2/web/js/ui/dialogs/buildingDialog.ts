/// <reference lib="dom" />
/**
 * The window of one building that is not composed, in tabs (classicTabs.ts): what it does, how it is set, how to
 * improve it. The clicks mean the same thing as in the 3D game (buildingClicks.ts).
 */
import type { BuildDef, GameState, Rules } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { cycleOf } from "../../../../../../libs/web/gameUi/machine.ts";
import { homeView } from "../../../../../../libs/web/gameUi/build/homeRows.ts";
import { buildPicture, picturesStamp } from "../buildPictures.ts";
import { picture } from "../icons.ts";
import { busy, morph } from "../shell/steady.ts";
import type { Say } from "../types.ts";
import type { Frames } from "../windows/frames.ts";
import { classicTabs } from "./classicTabs.ts";
import { buttonClick } from "./clicks.ts";
import { Delayed } from "./delayed.ts";
import { waitLine } from "./improve.ts";
import { Tabs } from "./tabs.ts";
import { newUi, type Ui, type Win } from "./win.ts";

const ID = "building";

export class BuildingDialog {
  /** The building shown. */
  id: number | null = null;
  private key = "";
  private state: GameState | null = null;
  /** The building, about to be taken down. */
  wait = new Delayed();
  private tabs = new Tabs();
  private ui: Ui = newUi();
  /** A limit is being typed: nothing is drawn again meanwhile. */
  private editing = false;

  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers) {
    for (const type of ["click", "contextmenu"] as const) {
      frames.root.addEventListener(type, (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=building] button"), s = this.state;
        const p = s?.placed.find((q) => q.id === this.id);
        if (!b || !s || !p) return;
        if (type === "contextmenu") e.preventDefault();
        const host = { s, rules: this.rules, on: this.on, editing: (on: boolean) => (this.editing = on, this.key = ""), redraw: () => this.redraw() };
        if (buttonClick(host, p, b, e as MouseEvent)) this.key = "";
      });
    }
  }

  open(id: number): void {
    const def = this.defOf(id);
    if (!def) return;
    // already shown: the tab and the place read stay
    if (this.id === id && this.frames.get(ID)) {
      this.frames.open(ID, { title: def.name, icon: "build", width: 480, height: 540 });
      return this.redraw();
    }
    this.frames.close(ID);
    this.id = id;
    this.key = "";
    this.ui = newUi();
    this.tabs.reset();
    this.editing = false;
    const frame = this.frames.open(ID, { title: def.name, icon: picture(buildPicture(def, this.state?.age)), width: 480, height: 540, onClose: () => this.closed() });
    frame.body.classList.add("i2-win");
    this.render(this.state!);
  }
  close(): void {
    this.frames.close(ID);
  }

  /** What waits to be taken down leaves at once. */
  private closed(): void {
    this.id = null;
    this.wait.flush();
  }

  private redraw(): void {
    this.key = "";
    if (this.state) this.render(this.state);
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID);
    if (!frame || this.id === null) return;
    const p = s.placed.find((q) => q.id === this.id);
    if (!p) {
      this.wait.cancel(); // it was taken back
      return this.close();
    }
    if (this.editing) return;
    const def = this.rules.builds.find((b) => b.id === p.build)!;
    frame.body.querySelectorAll?.<HTMLElement>("[data-cycle]").forEach((e) => (e.style.width = `${cycleOf(this.rules, p) * 100}%`));
    const key = JSON.stringify([Math.floor(s.time), p.rise, p.store, p.input, p.worker, p.conf, p.level, p.heads, p.built, p.gear, homeView(s, this.rules, p), s.citizens.map((z) => [z.job, z.home, z.homeless]), s.inventory, s.unlocks, s.research, s.studies, this.ui, this.wait.waiting()?.left, picturesStamp()]);
    // not under the player's hand; a `key` emptied (a click of his) is drawn at once
    const held = busy(frame.root);
    if (key === this.key || frame.root.querySelector("button:active") || this.key && held) return;
    this.key = key;
    const v: Win = { s, rules: this.rules, say: this.say, on: this.on, p, def, ui: this.ui, redraw: () => this.redraw(), close: () => this.close() };
    this.tabs.draw(frame.body, classicTabs(v, this.wait), this.ui, () => this.redraw(), [], () => morph(frame.foot, waitLine(this.wait, () => this.redraw())));
  }

  private defOf(id: number): BuildDef | undefined {
    const p = this.state?.placed.find((q) => q.id === id);
    return p && this.rules.builds.find((b) => b.id === p.build);
  }
}
