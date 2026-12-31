/// <reference lib="dom" />
/**
 * The window "Ville", the town hall of Iso game 2: its tabs. It takes the place of the shared windows "Ville" and
 * "Production". It keeps its own elements and only writes what changed, once a game second: the focus, the scroll and
 * the line under the mouse stay. The data: model.ts.
 */
import { centerOf } from "@iso-engine/game/roads/graph.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { sendPeopleStamp } from "../../../../../../libs/web/gameUi/build/sendPeople.ts";
import type { WindowDef, WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { button, row, tabBar } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { type Repair, runFix } from "../../../../../../libs/web/gameUi/messages/repair.ts";
import { Keeper, type Town, type TownHooks } from "./common.ts";
import { productionTab } from "./productionTab.ts";
import { summaryTab } from "./summaryTab.ts";
import { extraTabs, type TownTabDef } from "./tabs.ts";
import { townsTab } from "./townsTab.ts";

export type { TownHooks } from "./common.ts";
/** "apercu", "production", "villes", or the id of a tab of tabs.ts ("rang", a tab of old, leads to "apercu"). */
export type TownTab = string;

export class TownWindow implements Town {
  tab: TownTab = "apercu";
  private now: WindowHost | null = null;
  private redo: () => void = () => {};
  private keeper = new Keeper();
  private tabs = h("div", { class: "town-tabs" });
  private foot = h("nav", { class: "town-foot", attrs: { "aria-label": "Aussi" } });
  private defs: TownTabDef[];
  private panels = new Map<TownTab, HTMLElement>();
  /** The tab is to be drawn again, whatever its stamp says. */
  private forced = true;
  private root: HTMLElement;

  constructor(readonly hooks: TownHooks, extra: TownTabDef[] = extraTabs((ids) => hooks.send(ids), hooks.say)) {
    const last = extra.filter((t) => t.id === "maire");
    this.defs = [summaryTab(this), ...extra.filter((t) => !last.includes(t)), productionTab(this), townsTab(this), ...last];
    for (const { id } of this.defs) this.panels.set(id, h("div", { class: "ui-stack", dataset: { panel: id }, attrs: { role: "tabpanel" } }));
    this.root = h("div", { class: "town" }, this.tabs, ...this.panels.values(), this.foot);
  }

  readonly def: WindowDef = {
    id: "city",
    label: "Ville",
    live: true,
    visible: () => true,
    stamp: (host) => [Math.floor(host.state.time), host.state.placed.length, host.state.unlocks.length, host.state.city?.order, host.state.city?.rank, this.tab, sendPeopleStamp(host), this.defs.map((t) => t.stamp?.(host))],
    body: (host, again) => {
      this.now = host;
      this.redo = () => {
        this.forced = true;
        again();
      };
      this.draw();
      return [this.root];
    },
  };

  host(): WindowHost {
    return this.now!;
  }
  again(): void {
    this.redo();
  }
  show(tab: TownTab): void {
    this.tab = tab;
    this.again();
  }
  /** "Production" on one good (a click in the stocks). */
  pickGood(item: string): void {
    this.defs.find((t) => t.id === "production")?.pick?.(item);
    this.show("production");
  }
  has(tab: TownTab): boolean {
    return this.shownTabs().some((t) => t.id === tab);
  }

  build(id: string): void {
    this.hooks.close();
    this.hooks.fixer.build(id);
  }

  lookAt(id: number): void {
    const p = this.host().state.placed.find((q) => q.id === id);
    if (!p) return;
    const c = centerOf(p);
    this.host().look(c.x, c.y);
  }

  repair(r: Repair): void {
    runFix(r.fix, this.hooks.fixer);
    // what is now in hand is used on the ground: the window leaves the way
    if (r.fix.do !== "set" && r.fix.do !== "deposit") this.hooks.close();
    else this.again();
  }

  private shownTabs(): TownTabDef[] {
    return this.defs.filter((t) => t.visible?.(this.now!) ?? true);
  }

  private draw(): void {
    const host = this.host(), shown = this.shownTabs();
    if (!shown.some((t) => t.id === this.tab)) this.tab = "apercu";
    this.keeper.part(this.tabs, [this.tab, shown.map((t) => t.id)], () => [tabBar(shown.map(({ id, label }) => ({ id, label })), this.tab, (id) => this.show(id))]);
    for (const [id, panel] of this.panels) panel.hidden = id !== this.tab;
    const others = this.hooks.others();
    this.foot.hidden = !others.length;
    this.keeper.part(this.foot, others.map((o) => [o.id, o.label]), () => [row(...others.map((o) => button({ text: o.label, mini: true, data: { k: `other:${o.id}`, card: o.id }, press: () => o.go() })))]);
    const def = shown.find((t) => t.id === this.tab)!, panel = this.panels.get(def.id)!;
    const key = def.stamp ? [def.stamp(host)] : undefined;
    if (this.forced) this.keeper.forget(panel);
    this.forced = false;
    this.keeper.part(panel, key, () => def.body(host, () => this.again(), (tab) => this.show(tab)));
  }
}
