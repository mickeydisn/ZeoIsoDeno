/// <reference lib="dom" />
/**
 * The screen of a game in Iso game 2: head tabs, bottom strip, floating settings, cards of information, dialogs.
 * It has the public face of `Hud` of libs/web/gameUi: the play controller takes one or the other. It only shows what
 * it is given and calls back what the player asks. What only this screen can ask comes by `shell` (types.ts).
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { stockOf } from "@iso-engine/game/roads.ts";
import { FlowsPanel } from "../../../../../libs/web/gameUi/flowsPanel.ts";
import type { Hotbar } from "../../../../../libs/web/gameUi/hotbar.ts";
import { HotbarView } from "../../../../../libs/web/gameUi/hotbarView.ts";
import type { Hud, HudHandlers, Tip } from "../../../../../libs/web/gameUi/hud.ts";
import { PinnedGoal } from "../../../../../libs/web/gameUi/pinned.ts";
import { ACTIONS, keyName } from "../../../../../libs/web/gameUi/settings.ts";
import { mapOpen } from "../../../../../libs/web/gameUi/map/mapWindow.ts";
import { BagDialog } from "./dialogs/bagDialog.ts";
import { BuildingDialog } from "./dialogs/buildingDialog.ts";
import { GrowDialog } from "./dialogs/growDialog.ts";
import { QuestDialog } from "./dialogs/questDialog.ts";
import { picturesStamp, usePictures } from "./buildPictures.ts";
import { type Card, CardStack } from "./hud/cardStack.ts";
import { AlertCards } from "./hud/alertCards.ts";
import { CraftQueue } from "./hud/craftQueue.ts";
import { DayCard } from "./hud/dayCard.ts";
import { AimCard, Messages } from "./hud/messages.ts";
import { QuestCard } from "./hud/questCard.ts";
import { icon, type IconName, picture } from "./icons.ts";
import { HandParams } from "./shell/params.ts";
import { Strip, type StripDef } from "./shell/strip.ts";
import { openTabs, TAB_DEFS, Tabs } from "./shell/tabs.ts";
import { BuildStrip } from "./strips/buildStrip.ts";
import { bagStrip, knowStrip, groundStrip, mapStrip, type Openers, pathStrip, questStrip, townStrip, viewStrip } from "./strips/otherStrips.ts";
import type { Say, ShellHost, StripView } from "./types.ts";
import { Frames } from "./windows/frames.ts";
import { iconOf, type IsoWindows } from "./windows/isoWindows.ts";

/** What the controller calls. */
export type HudFace = Pick<Hud, keyof Hud>;

/** Where the pieces the controller adds to `root` go: in a column, so that nothing covers anything. */
const COLUMN: Record<string, "left" | "right" | "top"> = { "jeu-outing": "top", "jeu-rank": "top", "jeu-tuto": "left", "dk-card": "left", "hp-card": "left", "mp-mini": "right" };
/** The alerts and the slow panels are read again this often (seconds). */
const SLOW = 0.25;
const CHEER_MS = 2500;
/** The cards of the left column made by the shared code, the most important first. */
const STACK: { id: string; cls: string; name: string; icon: IconName }[] = [
  { id: "todo", cls: "jeu-tuto", name: "À faire", icon: "build" },
  { id: "advice", cls: "dk-card", name: "Conseil", icon: "town" },
  { id: "help", cls: "hp-card", name: "Aide", icon: "help" },
];
/** A phone lying down: room for one card. */
const LOW = "(max-height: 520px)";
/** Px kept for "Vue du ciel" at the right edge. */
const SKY_WIDE = 140;

export class IsoHud implements HudFace {
  readonly root = h("div", { class: "i2-hud", hidden: true });
  readonly day = new DayCard();
  readonly frames = new Frames(() => this.room(), () => [this.left.offsetWidth + 8, this.right.offsetWidth + 8]);
  /** Set by the page: what the strips can ask besides the handlers. */
  shell: ShellHost = {};
  private top = h("div", { class: "i2-top" });
  private left = h("div", { class: "i2-left" });
  private right = h("div", { class: "i2-right" });
  private bottom = h("div", { class: "i2-bottom" });
  private prompt_ = h("div", { class: "i2-prompt", hidden: true });
  private tabs: Tabs;
  private strip = new Strip();
  private strips: Record<string, StripDef>;
  private params = new HandParams(() => this.shell);
  private messages: Messages;
  private aim = new AimCard();
  private quest: QuestCard;
  private queue: CraftQueue;
  private alerts: AlertCards;
  private hotbarView: HotbarView;
  private hotbar: Hotbar | null = null;
  private bag: BagDialog;
  private building: BuildingDialog;
  private journal: QuestDialog;
  private grow: GrowDialog;
  private flows: FlowsPanel;
  private pinned = new PinnedGoal();
  private windows: IsoWindows | null = null;
  private tool: string | null = null;
  private state: GameState | null = null;
  private lastT = performance.now();
  private slowT = SLOW;
  private pictures = 0;
  private found = new Map<string, HTMLElement>();
  private cardStack: CardStack | null = null;

  constructor(host: HTMLElement, private rules: Rules, private say: Say, private on: HudHandlers) {
    usePictures(() => this.state?.age ?? 1);
    this.messages = new Messages(rules, say);
    this.bag = new BagDialog(this.frames, rules, say, on, () => this.building.id);
    this.building = new BuildingDialog(this.frames, rules, say, on);
    this.journal = new QuestDialog(this.frames, rules, say);
    this.grow = new GrowDialog(this.frames, rules, say, on);
    this.quest = new QuestCard(() => this.journal.toggle());
    this.queue = new CraftQueue(rules, (i) => on.cancel(i));
    this.alerts = new AlertCards(say, (id) => on.goTo(id), (ids) => this.sendPeople(ids));
    this.flows = new FlowsPanel(rules, say, (r) => this.pinned.pin(r.item, r.name, stockOf(this.state!, rules, r.item)), on);
    this.hotbarView = new HotbarView(rules, say, { use: (i) => on.slot(i), clear: (i) => on.clearSlot(i) });
    this.tabs = new Tabs(TAB_DEFS, (id) => this.showStrip(id));
    const open: Openers = {
      bag: () => this.togglePanel(),
      research: () => globalThis.dispatchEvent(new Event("zeoiso-research")),
      journal: () => this.journal.toggle(),
      windows: () => (this.windows?.available() ?? []).map((d) => ({ id: d.id, label: d.label, icon: iconOf(d.id), on: this.windows!.isShown(d.id) })),
      toggle: (id) => this.windows?.toggle(id),
      help: () => this.toggleHelp(),
      flows: () => this.toggleFlows(),
      orders: () => globalThis.dispatchEvent(new Event("zeoiso-orders")),
    };
    this.strips = { build: new BuildStrip(), path: pathStrip, ground: groundStrip, bag: bagStrip(open), know: knowStrip(open), quest: questStrip(open), town: townStrip(open), map: mapStrip(open), view: viewStrip(open) };
    this.top.append(this.tabs.root, this.messages.message);
    this.left.append(this.quest.root);
    this.right.append(this.day.root, this.alerts.root);
    this.bottom.append(this.messages.gains, this.queue.root, this.prompt_, this.params.root, h("div", { class: "i2-hotbar iso-skin" }, this.hotbarView.root), this.strip.root);
    this.root.append(this.left, this.right, this.top, this.bottom, this.frames.root, h("div", { class: "i2-flows iso-skin" }, this.pinned.root), this.aim.tip, this.aim.hold);
    host.append(this.root);
    // the dialogs follow the room the bars leave
    new ResizeObserver(() => (this.frames.fit(), this.tellLow())).observe(this.bottom);
    // the page clicks the ground: not through a card
    for (const type of ["pointerdown", "mousedown", "wheel"]) for (const el of [this.top, this.left, this.right, this.bottom]) el.addEventListener(type, (e) => e.target !== el && e.stopPropagation());
  }

  /** The page adds its cards after the hud is made: two stay open, the rest is folded in a line. */
  private stackCards(): void {
    const says = (root: HTMLElement) => !root.hidden && !root.classList.contains("quiet"), quest = { id: "quest", name: "Quête", icon: "quest" as const, root: this.quest.root };
    const cards: Card[] = STACK.flatMap(({ id, name, icon }) => {
      const root = this.found.get(id);
      return root ? [{ id, name, icon, root, wants: () => says(root) }] : [];
    });
    // the first steps say the quest already
    cards.splice(2, 0, { ...quest, wants: () => says(quest.root) && !this.found.get("todo")?.querySelector("p") });
    this.cardStack = new CardStack(cards, () => (matchMedia(LOW).matches ? 1 : 2));
    this.left.append(this.cardStack.root);
  }

  /** How high the bars at the bottom reach at the right edge: the button of the page stands over them. */
  private tellLow(): void {
    const bars = [...this.bottom.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.right > innerWidth - SKY_WIDE);
    document.documentElement.style.setProperty("--i2-bar", `${Math.round(this.bottom.getBoundingClientRect().height)}px`);
    document.documentElement.style.setProperty("--i2-low", `${Math.round(bars.length ? innerHeight - Math.min(...bars.map((r) => r.top)) : 0)}px`);
  }

  /** The boxes of the bars and the cards shown, and of the button of the page: no mark over them. */
  cards(): { x: number; y: number; w: number; h: number }[] {
    const all = [this.top, this.left, this.right, this.bottom].flatMap((bar) => [...bar.children]);
    return [...all, ...document.querySelectorAll(".sky-button, .i2-dlg")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }));
  }

  /** The windows of the later systems: their tabs and buttons come with them. */
  useWindows(windows: IsoWindows): void {
    this.windows = windows;
  }

  /** The room between the bars, in the window. */
  private room(): { x: number; y: number; w: number; h: number } {
    const gap = 8, tabs = this.tabs.root.getBoundingClientRect(), y = Math.round(tabs.bottom) + gap, bottom = Math.round(this.bottom.getBoundingClientRect().top) - gap;
    return { x: gap, y, w: innerWidth - 2 * gap, h: Math.max(120, bottom - y) };
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) this.closeTop();
  }

  private showStrip(id: string | null): void {
    this.strip.show(id ? this.strips[id] : null);
    this.root.classList.toggle("has-strip", !!id);
    if (this.state) this.strip.render(this.view(this.state));
  }

  private view(s: GameState): StripView {
    return { s, rules: this.rules, say: this.say, on: this.on, shell: this.shell, tool: this.tool };
  }

  /** "Envoyer": turns the switched off posts on, as many as there are people free; else shows one. */
  private sendPeople(ids: number[]): void {
    const s = this.state;
    if (!s) return;
    let free = s.citizens.filter((z) => z.job === null).length, sent = 0;
    for (const p of s.placed.filter((q) => ids.includes(q.id) && q.conf?.off)) {
      if (free-- <= 0) break;
      this.on.act({ type: "configure", id: p.id, set: { off: false } });
      sent++;
    }
    if (sent) return this.message(`${sent} postes rouverts`, "good");
    this.message(free > 0 ? "Trace un sentier jusqu'au poste" : "Personne de libre : ajoute une hutte", "bad");
    if (ids.length) this.on.goTo(ids[0]);
  }

  // ---------- dialogs ----------

  get panelOpen(): boolean {
    return this.bag.isOpen || this.building.id !== null || this.grow.id !== null;
  }
  togglePanel(): void {
    if (this.bag.isOpen) this.bag.close();
    else this.bag.open();
  }
  toggleBuilds(): void {
    this.tabs.select(this.tabs.active === "build" ? null : "build");
  }
  toggleJournal(): void {
    this.journal.toggle();
  }
  closeJournal(): void {
    this.frames.close("quests");
  }
  toggleFlows(): void {
    if (this.frames.close("flows")) return;
    this.flows.toggle(this.state);
    const frame = this.frames.open("flows", { title: "Production", icon: "chart", width: 460, height: 460, fit: true, onClose: () => this.flows.close() });
    frame.body.classList.add("iso-skin");
    frame.body.append(this.flows.root);
  }
  closeFlows(): void {
    this.frames.close("flows");
  }
  openDepot(id: number): void {
    const p = this.state?.placed.find((q) => q.id === id);
    if (p && this.rules.builds.find((b) => b.id === p.build)?.grows) {
      this.building.close();
      return this.grow.open(id);
    }
    // a part of a growing building: its building's window, that part picked
    if (p?.part) {
      this.building.close();
      return this.grow.open(p.part.of, p.part.kind);
    }
    this.grow.close();
    this.building.open(id);
  }
  set growSide(side: (p: { x: number; y: number }) => "left" | "right") {
    this.grow.side = side;
  }
  growFocus(): { id: number; kind: string | null } | null {
    return this.grow.focus();
  }
  closePanel(): void {
    this.bag.close();
    this.building.close();
    this.grow.close();
  }
  /** Escape: the dialog in front, else the strip. False when nothing was open. */
  closeTop(): boolean {
    if (this.root.hidden) return this.frames.closeAll(), false;
    if (this.frames.closeTop()) return true;
    if (!this.tabs.active) return false;
    this.tabs.select(null);
    return true;
  }

  toggleHelp(): void {
    if (this.frames.close("help")) return;
    const row = (key: string, what: string) => h("div", { class: "i2-stat" }, h("span", {}, what), h("kbd", {}, key));
    const frame = this.frames.open("help", { title: "Touches", icon: "help", width: 620, height: 470 });
    frame.body.classList.add("i2-keys");
    frame.body.append(
      row("Clic tenu", "Récolter, bâtir, poser"), row("Clic droit", "Retirer"), row("Molette", "Zoom"), row("Échap", "Fermer, pause"),
      row(`${keyName("case1")} à ${keyName("case9")}`, "Barre rapide"),
      ...ACTIONS.filter((a) => !/^case/.test(a.id)).map((a) => row(keyName(a.id), a.label)),
      ...(this.shell.keys ?? []).map(([key, what]) => row(key, what)));
  }

  /** A quest done is said two seconds in the middle of the screen. */
  celebrate(text: string, title = "Quête réussie", pictures: string[] = []): void {
    const cheer = h("div", { class: "i2-cheer" }, icon("quest"), h("div", {}, h("small", {}, title), h("b", {}, text)), ...pictures.map((url) => picture(url)));
    this.root.append(cheer);
    setTimeout(() => cheer.remove(), CHEER_MS);
  }

  /** A growing building could not take its order, or only a part of it (`units`: what found no room). */
  growRefused(id: number, units?: { kind: string; n: number }[]): void {
    const build = this.state?.placed.find((p) => p.id === id)?.build, kinds = this.rules.builds.find((b) => b.id === build)?.grows?.kinds;
    const text = units
      ? `Pas de place pour ${units.map((u) => `${u.n} ${kinds?.find((k) => k.id === u.kind)?.name ?? u.kind}`).join(", ")} : ressources rendues.`
      : "Pas de place pour agrandir : libère du terrain autour. Les ressources sont rendues.";
    this.grow.refused(id, text);
    this.message(text, "bad");
  }

  // ---------- the hand ----------

  setTool(tool: string | null): void {
    this.tool = tool;
    if (this.state) this.render(this.state);
  }
  aimTool(tool: string | undefined): void {
    this.hotbarView.aim(tool);
  }
  setHotbar(bar: Hotbar | null): void {
    this.hotbar = bar;
    if (this.state) this.hotbarView.render(bar, this.tool, this.state);
  }
  prompt(text: string): void {
    this.prompt_.hidden = !text;
    if (this.prompt_.textContent !== text) this.prompt_.textContent = text;
  }

  // ---------- what is said ----------

  setClock(_text: string, day: number, season: number, sun: string): void {
    this.day.setDay(day, season, sun);
  }
  message(text: string, kind: "info" | "bad" | "good" = "info", item?: string): void {
    this.messages.show(text, kind, item);
  }
  gain(item: string, n: number): void {
    this.messages.gain(item, n);
  }
  tip(t: Tip | null, x = 0, y = 0): void {
    this.aim.show(t, x, y);
  }
  holding(part: number | null, x = 0, y = 0): void {
    this.aim.holding(part, x, y);
  }

  /** Draws again what changed in the state (cheap when nothing did). */
  render(s: GameState): void {
    this.state = s;
    // the banner of a rank is put on the page by the shared code
    for (const el of [...this.root.children, ...document.querySelectorAll("body > .jeu-rank")]) {
      const column = Object.keys(COLUMN).find((c) => el.classList.contains(c));
      if (column) this[COLUMN[column]].append(el);
      const card = STACK.find((c) => el.classList.contains(c.cls));
      if (card) this.found.set(card.id, el as HTMLElement);
    }
    if (!this.cardStack && this.found.size) this.stackCards();
    this.cardStack?.update();
    const now = performance.now(), dt = Math.min(1, (now - this.lastT) / 1000);
    this.lastT = now;
    this.slowT += dt;
    this.queue.update(s);
    this.strip.render(this.view(s));
    this.params.render();
    if (this.pictures !== picturesStamp()) {
      this.pictures = picturesStamp();
      this.hotbarView.refresh();
    }
    this.hotbarView.render(this.hotbar, this.tool, s);
    this.bag.render(s);
    this.building.render(s);
    this.grow.render(s);
    this.flows.update(dt, s);
    if (this.slowT < SLOW) return;
    this.slowT = 0;
    this.tabs.update(openTabs(s, this.rules, mapOpen(s, this.rules)));
    this.alerts.update(s, this.rules);
    this.quest.update(s, this.rules);
    this.journal.render(s);
    this.pinned.update((item) => stockOf(s, this.rules, item));
  }
}
