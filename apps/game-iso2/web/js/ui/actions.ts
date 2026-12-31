/**
 * What the player asks of the screen: open or close a panel, a window or a dialog, often for something on the map.
 * `IsoHud` (isoHud.ts) extends this with the pieces of the screen and how they are laid out.
 */
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { villageDoor } from "@iso-engine/game/trade/path.ts";
import { offeredPlans, openOrders } from "@iso-engine/game/goals/objectives.ts";
import { emit } from "../../../../../libs/web/gameUi/events.ts";
import type { TownTab, TownWindow } from "./town/townWindow.ts";
import type { BagDialog } from "./bag/bagDialog.ts";
import type { BuildingDialog } from "./building/buildingDialog.ts";
import type { GrowDialog } from "./quarter/growDialog.ts";
import type { OutpostDialog } from "./outpost/outpostDialog.ts";
import type { MonoWindow, TrainsAt } from "./trains/trainsWindow.ts";
import type { QuestDialog } from "./story/questDialog.ts";
import type { Frames } from "./shell/frames.ts";
import type { IsoWindows } from "./shell/isoWindows.ts";
import { Nav } from "./shell/nav.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { ACTIONS, keyName } from "../../../../../libs/web/gameUi/games/settings.ts";
import { facts } from "../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Say, ShellHost } from "./types.ts";

export abstract class HudActions {
  abstract readonly root: HTMLElement;
  abstract readonly state: GameState | null;
  abstract readonly rules: Rules;
  abstract readonly say: Say;
  abstract readonly on: HudHandlers;
  abstract readonly shell: ShellHost;
  abstract readonly frames: Frames;
  abstract readonly windows: IsoWindows | null;
  abstract readonly town: TownWindow;
  abstract readonly bag: BagDialog;
  abstract readonly building: BuildingDialog;
  abstract readonly grow: GrowDialog;
  abstract readonly outpost: OutpostDialog;
  abstract readonly trains: MonoWindow;
  abstract readonly journal: QuestDialog;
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

  /** What else the town opens: trains, travel, launch, and the orders of the capsule. */
  townOthers(): { id: string; label: string; go(): void }[] {
    const { state, rules } = this;
    const windows = (this.windows?.available() ?? []).filter((d) => !["city", "book", "map"].includes(d.id))
      .map((d) => ({ id: d.id, label: d.label, go: () => this.windows!.toggle(d.id) }));
    const orders = state && (state.order || openOrders(state, rules).length || offeredPlans(state, rules).length);
    return [...windows, ...(orders ? [{ id: "orders", label: "Commandes", go: () => emit("zeoiso-orders") }] : [])];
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

  toggleJournal(): void {
    this.journal.toggle();
  }
  closeJournal(): void {
    this.frames.close("quests");
  }

  // ---------- what stands on the map ----------

  /** A building of the map: the town hall, a site, a growing building or one of its parts, any other. */
  openDepot(id: number): void {
    const p = this.state?.placed.find((q) => q.id === id), def = p && this.rules.builds.find((b) => b.id === p.build);
    if (p?.built && def?.townHall) {
      this.closePanel();
      return this.openTown("apercu");
    }
    // a site not built yet, simple or composed, keeps the window of the site
    const site = !!p && !p.built && !p.part && !def?.salvage;
    // the quarter window: a growing building, or a part of one (that part picked)
    const quarter = site ? null : def?.grows ? { id, kind: undefined } : p?.part ? { id: p.part.of, kind: p.part.kind } : null;
    if (quarter) {
      this.building.close();
      this.grow.open(quarter.id, quarter.kind);
    } else {
      this.grow.close();
      this.building.open(id);
    }
    const win = this.frames.get(quarter ? "grow" : "building");
    if (p && win) this.shell.keepInSight?.(p, win.box);
  }

  /** The window of an outpost whose age is reached; `look`: asked from afar, the camera goes there. */
  openOutpost(id: string, look = false): void {
    if (this.state && (this.rules.neighbours?.find((v) => v.id === id)?.age ?? 1) > this.state.age) return;
    this.frames.close("map");
    this.outpost.open(id);
    const at = look && this.state && villageDoor(this.state, this.rules, id, this.outpost.land);
    if (at) this.shell.look?.(at.x, at.y);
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

  toggleHelp(): void {
    if (this.frames.close("help")) return;
    const keys: [string, string][] = [
      ["Récolter, bâtir, poser", "Clic tenu"], ["Retirer", "Clic droit"], ["Zoom", "Molette"], ["Fermer, pause", "Échap"],
      ...ACTIONS.map((a): [string, string] => [a.label, keyName(a.id)]),
      ...(this.shell.keys ?? []).map(([key, what]): [string, string] => [what, key]),
    ];
    this.frames.open("help", { title: "Touches", icon: "help", size: "s" }).body.append(facts(keys.map(([what, key]) => [what, h("kbd", {}, key)])));
  }

  // ---------- people ----------

  /** "Envoyer": turns the switched off posts on, as many as there are people free; else shows one. */
  sendPeople(ids: number[]): void {
    const state = this.state;
    if (!state) return;
    let free = state.citizens.filter((z) => z.job === null).length, sent = 0;
    for (const p of state.placed.filter((q) => ids.includes(q.id) && q.conf?.off)) {
      if (free-- <= 0) break;
      this.on.act({ type: "configure", id: p.id, set: { off: false } });
      sent++;
    }
    if (sent) return this.message(`${sent} postes rouverts`, "good");
    this.message(free > 0 ? "Trace un sentier jusqu'au poste" : "Personne de libre : ajoute une hutte", "bad");
    if (ids.length) this.on.goTo(ids[0]);
  }
}
