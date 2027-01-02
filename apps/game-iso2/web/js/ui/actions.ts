/**
 * What the player asks of the screen: open or close a panel, a window or a dialog, often for something on the map.
 * `IsoHud` (isoHud.ts) extends this with the pieces of the screen and how they are laid out.
 */
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { villageDoor } from "@iso-engine/game/trade/path.ts";
import { emit } from "../../../../../libs/web/gameUi/events.ts";
import type { TownTab, TownWindow } from "./town/townWindow.ts";
import type { BagDialog } from "./bag/bagDialog.ts";
import type { BuildingDialog } from "./building/buildingDialog.ts";
import type { GrowDialog } from "./quarter/growDialog.ts";
import type { OutpostDialog } from "./outpost/outpostDialog.ts";
import type { MonoWindow, TrainsAt } from "./trains/trainsWindow.ts";
import { type JournalTab, journalTab, showTab } from "../../../../../libs/web/gameUi/book/journalWindow.ts";
import type { Frames } from "./shell/frames.ts";
import type { IsoWindows } from "./shell/isoWindows.ts";
import { Nav } from "./shell/nav.ts";
import type { Tabs } from "./shell/tabs.ts";
import { sendToPosts } from "../../../../../libs/web/gameUi/messages/troubles.ts";
import type { Say, ShellHost } from "./types.ts";

export abstract class HudActions {
  abstract readonly root: HTMLElement;
  abstract readonly state: GameState | null;
  abstract readonly rules: Rules;
  abstract readonly say: Say;
  abstract readonly on: HudHandlers;
  abstract readonly shell: ShellHost;
  abstract readonly tabs: Tabs;
  abstract readonly frames: Frames;
  abstract readonly windows: IsoWindows | null;
  abstract readonly town: TownWindow;
  abstract readonly bag: BagDialog;
  abstract readonly building: BuildingDialog;
  abstract readonly grow: GrowDialog;
  abstract readonly outpost: OutpostDialog;
  abstract readonly trains: MonoWindow;
  private nav_?: Nav;

  abstract message(text: string, kind?: "info" | "bad" | "good", item?: string): void;
  /** Draws the bar at the bottom (null: none). */
  protected abstract drawBar(id: string | null): void;
  /** Lights the tab, and the buttons that go with a window. */
  protected abstract lightTab(id: string | null): void;

  // ---------- the panel ----------

  get panelOpen(): boolean {
    return this.bag.isOpen || [this.building, this.grow, this.outpost].some((d) => d.id !== null);
  }

  closePanel(): void {
    for (const d of [this.bag, this.building, this.grow, this.outpost, this.trains]) d.close();
  }

  togglePanel(): void {
    if (this.bag.isOpen) this.bag.close();
    else this.bag.open();
  }

  // ---------- the town ----------

  /** The window "Ville" on a tab; without one: opens on "Aperçu", or closes. */
  toggleTown(tab: TownTab = "apercu"): void {
    if (!this.windows) return;
    if (!this.windows.isShown("city")) this.town.tab = tab;
    this.windows.toggle("city");
  }

  openTown(tab: TownTab): void {
    if (this.windows?.isShown("city")) this.town.show(tab);
    else this.toggleTown(tab);
  }

  /** What else the town opens: trains, travel and launch. */
  townOthers(): { id: string; label: string; go(): void }[] {
    return (this.windows?.available() ?? []).filter((d) => !["city", "journal", "map"].includes(d.id))
      .map((d) => ({ id: d.id, label: d.label, go: () => this.windows!.toggle(d.id) }));
  }

  /** Key P: the town on "Production", or closed. */
  toggleFlows(): void {
    if (this.town.tab === "production" && this.frames.close("city")) return;
    this.openTown("production");
  }

  closeFlows(): void {
    if (this.town.tab === "production") this.frames.close("city");
  }

  // ---------- the journal ----------

  /** Opens it on this tab; closes it when that tab is the one shown. */
  toggleJournal(tab: JournalTab = "quetes"): void {
    if (this.windows?.isShown("journal") && journalTab() === tab) return this.closeJournal();
    this.showJournal(tab);
  }
  showJournal(tab: JournalTab): void {
    showTab(tab);
    if (!this.windows?.isShown("journal")) this.windows?.toggle("journal");
  }
  closeJournal(): void {
    this.frames.close("journal");
  }

  // ---------- « Retour » (shell/frames.ts) ----------

  /** How to show again what the window `id` shows now. */
  reopener(id: string): (() => void) | null {
    const { building, grow, outpost, windows } = this;
    if (id === "building" || id === "grow") {
      const at = id === "grow" ? grow.id : building.id;
      return at === null ? null : () => this.openDepot(at);
    }
    if (id === "outpost") {
      const at = outpost.id;
      return at === null ? null : () => this.openOutpost(at);
    }
    if (id === "bag") return () => this.bag.open();
    if (id === "city") {
      const tab = this.town.tab;
      return () => this.openTown(tab);
    }
    return windows?.isShown(id) ? () => void (windows.isShown(id) || windows.toggle(id)) : null;
  }

  // ---------- what stands on the map ----------

  /** A building of the map: a site, a growing building or one of its parts, any other. */
  openDepot(id: number): void {
    const p = this.state?.placed.find((q) => q.id === id), def = p && this.rules.builds.find((b) => b.id === p.build);
    // a site not built yet, simple or composed, keeps the window of the site
    const site = !!p && !p.built && !p.part && !def?.salvage;
    // the quarter window: a growing building, or a part of one (that part picked)
    const quarter = site ? null : def?.grows ? { id, kind: undefined } : p?.part ? { id: p.part.of, kind: p.part.kind } : null;
    // the tab read in the window it takes the place of
    const tab = this.building.id !== null ? this.building.tab : this.grow.id !== null ? this.grow.tab : "";
    this.frames.swap(["building", "grow"], quarter ? "grow" : "building", () => {
      if (quarter) {
        this.building.close();
        this.grow.open(quarter.id, quarter.kind, tab);
      } else {
        this.grow.close();
        this.building.open(id, tab);
      }
    });
    const win = this.frames.get(quarter ? "grow" : "building");
    if (p && win) this.shell.keepInSight?.(p, win.box);
  }

  /** The window of an outpost whose age is reached; `look`: asked from afar, the camera goes there. */
  openOutpost(id: string, look = false): void {
    if (this.state && (this.rules.neighbours?.find((v) => v.id === id)?.age ?? 1) > this.state.age) return;
    this.frames.close("map");
    // asked from a window (`look`): it takes the place of the store's, which offers « Retour »
    if (look) this.frames.swap(["building", "grow"], "outpost", () => (this.building.close(), this.grow.close(), this.outpost.open(id)));
    else this.outpost.open(id);
    const at = look && this.state && villageDoor(this.state, this.rules, id, this.outpost.land);
    if (at) this.shell.look?.(at.x, at.y, true);
  }

  /** From the researches: the window of the quarter that holds this monument. */
  openMonument(build: string): void {
    emit("zeoiso-research-close");
    this.building.close();
    if (this.grow.openMonument(build)) return;
    const quarter = this.rules.builds.find((b) => b.grows?.kinds.some((k) => k.role === "monument" && k.gives?.work?.build === build));
    this.message(quarter ? `Bâtis d’abord « ${quarter.name} »` : "Ce monument se pose depuis Bâtir", "info");
  }

  /** The bar and the panel of the trains: on the depot, a train, a line or a station. The hand is emptied. */
  openTrains(at?: TrainsAt): void {
    this.closePanel();
    this.nav.showTrains();
    this.grow.station?.drop();
    this.trains.open(at);
    if (this.state) this.trains.render(this.state);
  }

  // ---------- the tabs (shell/nav.ts) ----------

  /** Made when first asked. */
  get nav(): Nav {
    return this.nav_ ??= new Nav({
      frames: this.frames,
      shell: () => this.shell,
      drawBar: (id) => this.drawBar(id),
      light: (id) => this.lightTab(id),
      foldTrains: () => this.trains.close(),
      // the tabs that do more than show a bar at the bottom
      open: {
        bag: () => this.bag.open(),
        town: () => this.toggleTown(),
        map: () => this.windows?.toggle("map"),
        // the researches belong to the menus (menus.ts), which say when they show
        know: () => emit("zeoiso-research"),
        mono: () => this.openTrains(),
      },
    });
  }
  /** A click on a tab, or its key: opens it, or closes it when it is the one open. */
  toggleTab(id: string): void {
    this.nav.toggleTab(id);
  }
  toggleBuilds(): void {
    this.toggleTab("build");
  }
  togglePaths(): void {
    this.toggleTab("path");
  }
  /** Escape: the dialog in front, else the bar. False when nothing was open. */
  closeTop(): boolean {
    if (this.root.hidden) return this.frames.closeAll(), false;
    return this.nav.closeTop();
  }

  // ---------- the keys ----------

  /** The key of the help: the tab "Touches" of the settings. */
  toggleHelp(): void {
    emit("zeoiso-settings", "touches");
  }
  /** The key of a head tab: as a click on it, once the game has that tab. */
  keyTab(id: string): void {
    if (this.tabs.has(id)) this.toggleTab(id);
  }

  // ---------- people ----------

  /** "Envoyer du monde" (messages/troubles.ts). */
  sendPeople(ids: number[]): void {
    if (!this.state) return;
    const sent = sendToPosts(this.state, ids, (a) => this.on.act(a));
    this.message(sent.text, sent.tone);
    if (sent.goTo !== undefined) this.on.goTo(sent.goTo);
  }
}
