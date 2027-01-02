/// <reference lib="dom" />
/**
 * The window of one building that is not composed, in tabs (classicTabs.ts): what it does, how it is set, how to
 * improve it. The clicks mean the same thing as in the 3D game (buildingClicks.ts).
 */
import { siteKey, siteStatus } from "@iso-engine/game/sites/siteStatus.ts";
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { homeView } from "../../../../../../libs/web/gameUi/build/homeRows.ts";
import { buildPicture, picturesStamp } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { busy, morph } from "../shell/steady.ts";
import type { Say } from "../types.ts";
import type { Frames } from "../shell/frames.ts";
import { comeBack, leave } from "../shell/memory.ts";
import { classicTabs } from "./classicTabs.ts";
import { buttonClick } from "../parts/clicks.ts";
import { Delayed } from "../parts/delayed.ts";
import { waitLine } from "./improve.ts";
import { LimitPopover } from "./limitEdit.ts";
import { Tabs } from "../parts/tabs.ts";
import { siteBody } from "./siteView.ts";
import { newUi, type Ui, type Win } from "../parts/win.ts";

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
  private pop: LimitPopover;
  /** The window shows a building site (siteView.ts). */
  private site = false;
  /** A site shown here stands now, and has another window (composed, town hall): the page opens it. */
  onBuilt: (id: number) => void = () => {};
  /** From the totem to the window "Ville"; set by the screen. */
  openTown: () => void = () => {};

  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers) {
    this.pop = new LimitPopover(frames.root);
    for (const type of ["click", "contextmenu"] as const) {
      frames.root.addEventListener(type, (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=building] button"), s = this.state;
        const p = s?.placed.find((q) => q.id === this.id);
        if (!b || !s || !p) return;
        if (type === "contextmenu") e.preventDefault();
        const host = { s, rules: this.rules, on: this.on, limit: (anchor: HTMLElement, id: number, item: string) => {
          const within = this.frames.get(ID)!.body;
          this.pop.show({ anchor, within, id, item, s, rules: this.rules, on: this.on, redraw: () => this.redraw() });
        } };
        if (buttonClick(host, p, b, e as MouseEvent)) this.key = "";
      });
    }
  }

  /** The tab shown. */
  get tab(): string {
    return this.ui.tab;
  }
  shutPop(): void {
    this.pop.close();
  }

  /** `tab`: the one of the window it takes the place of. */
  open(id: number, tab = ""): void {
    const def = this.defOf(id);
    if (!def) return;
    // already shown: the tab and the place read stay
    if (this.id === id && this.frames.get(ID)) {
      this.frames.open(ID, { title: def.name, icon: "build", size: "s" });
      return this.redraw();
    }
    this.frames.close(ID);
    this.id = id;
    this.key = "";
    this.site = false;
    this.ui = newUi();
    this.tabs.reset(comeBack(def.id, id, tab));
    const frame = this.frames.open(ID, {
      title: def.name, icon: picture(buildPicture(def, this.state?.age)), size: "s", onClose: () => this.closed(),
      onLeave: () => leave(def.id, id, this.tabs.current, frame.body.scrollTop),
    });
    this.render(this.state!);
  }
  close(): void {
    this.frames.close(ID);
  }

  /** What waits to be taken down leaves at once. */
  private closed(): void {
    this.id = null;
    this.pop.close();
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
    const def = this.rules.builds.find((b) => b.id === p.build)!;
    if (!p.built && !def.salvage && !p.part) return this.renderSite(s, p, def);
    if (this.site) {
      // the site became a building: its own window from its first tab
      this.site = false;
      this.wait.cancel();
      this.key = "";
      this.ui = newUi();
      this.tabs.reset();
      frame.body.replaceChildren();
      morph(frame.foot, []);
      if (def.grows) return this.onBuilt(p.id);
    }
    const key = JSON.stringify([Math.floor(s.time), p.rise, p.store, p.input, p.worker, p.conf, p.level, p.heads, p.built, p.gear, homeView(s, this.rules, p), s.citizens.map((z) => [z.job, z.home, z.homeless]), s.inventory, s.unlocks, s.research, s.studies, this.ui, this.wait.waiting()?.left, picturesStamp()]);
    // not under the player's hand; a `key` emptied (a click of his) is drawn at once
    const held = busy(frame.root);
    if (key === this.key || frame.root.querySelector("button:active") || this.key && held) return;
    this.key = key;
    const v: Win = { s, rules: this.rules, say: this.say, on: this.on, p, def, ui: this.ui, redraw: () => this.redraw(), close: () => this.close() };
    this.tabs.draw(frame.body, classicTabs(v, this.wait, () => this.openTown()), this.ui, () => this.redraw(), [], () => morph(frame.foot, waitLine(this.wait, () => this.redraw())));
    this.pop.update(s);
  }

  /** The one screen of a building site. */
  private renderSite(s: GameState, p: Placed, def: BuildDef): void {
    const frame = this.frames.get(ID)!;
    this.site = true;
    const key = JSON.stringify([siteKey(s, p), this.wait.waiting()?.left, s.player && Math.round(Math.hypot(s.player.x - p.x, s.player.y - p.y)), picturesStamp()]);
    // not under the player's hand; a `key` emptied (a click of his) is drawn at once
    const held = busy(frame.root);
    if (key === this.key || frame.root.querySelector("button:active") || this.key && held) return;
    this.key = key;
    const v: Win = { s, rules: this.rules, say: this.say, on: this.on, p, def, ui: this.ui, redraw: () => this.redraw(), close: () => this.close() };
    morph(frame.body, siteBody(v, siteStatus(s, this.rules, p)!, this.wait));
    morph(frame.foot, waitLine(this.wait, () => this.redraw()));
  }

  private defOf(id: number): BuildDef | undefined {
    const p = this.state?.placed.find((q) => q.id === id);
    return p && this.rules.builds.find((b) => b.id === p.build);
  }
}
