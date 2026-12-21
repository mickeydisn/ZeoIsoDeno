/// <reference lib="dom" />
/**
 * The game's screen, in HTML over the 3D scene: the bag bar (bottom centre), the three objectives
 * (top right), the craft queue (bottom left), one message at a time (top centre), the gains
 * ("+3 Bois") and the bag and craft panel (key E). Dark and plain; the icons are drawn by code (icons.ts).
 * It only shows what it is given and calls back what the player asks: it never changes the game itself.
 * Texts come from the rules file (`say`), never from here.
 */
import { h } from "../../../../libs/web/dom.ts";
import { visibleObjectives } from "@iso-engine/game/objectives.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { availableBuilds, researchStatus } from "@iso-engine/game/state.ts";
import { modelOf } from "./works.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { colorOf, iconUrl } from "./icons.ts";
import { Alerts } from "./alerts.ts";
import { BagWindow } from "./bagWindow.ts";
import { Journal } from "./journal.ts";
import { buildIconUrl } from "./buildIcons.ts";
import type { Hotbar } from "./hotbar.ts";
import { HotbarView } from "./hotbarView.ts";
import { FlowsPanel } from "./flowsPanel.ts";

export type Say = (code: string, vars?: Record<string, string | number>) => string;

export interface HudHandlers {
  craft(recipe: string, n: number): void;
  /** Ranger le sac (bouton « Ranger »). */
  sort(): void;
  cancel(index: number): void;
  newGame(): void;
  build(id: string): void;
  path(): void;
  research(id: string): void;
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  /** Un clic sur une alerte : la caméra va voir ce bâtiment. */
  goTo(id: number): void;
  /** Clic gauche, ou clic droit (vider), sur une case de la barre rapide. */
  slot(i: number): void;
  clearSlot(i: number): void;
}

/** What the tooltip shows. */
export interface Tip {
  name: string;
  /** "Donne 3 Bois" */
  gives: string;
  /** "Tenir le clic : couper", or "Trop loin". */
  hint: string;
  far: boolean;
  item: string | null;
}

const MESSAGE_SECONDS = 4;

export class Hud {
  readonly root = h("div", { class: "jeu-hud", hidden: true });
  private bar = h("div", { class: "jeu-bar" });
  private objectives = h("div", { class: "jeu-objectives" });
  private queue = h("div", { class: "jeu-queue", hidden: true });
  private msg = h("div", { class: "jeu-msg" });
  private gains = h("div", { class: "jeu-gains" });
  private tipEl = h("div", { class: "jeu-tip", hidden: true });
  private hold = h("div", { class: "jeu-hold", hidden: true });
  private keys = h("div", { class: "jeu-keys" });
  private builds = h("div", { class: "jeu-builds", hidden: true });
  private promptEl = h("div", { class: "jeu-prompt", hidden: true });
  private tool: string | null = null;
  private signs = new Map<string, string>();
  private msgTimer = 0;
  private lastGain: { item: string; n: number; el: HTMLElement; text: HTMLElement; at: number } | null = null;
  private state: GameState | null = null;
  private alerts: Alerts;
  private bagWin: BagWindow;
  private journal: Journal;
  private hotbar: Hotbar | null = null;
  private hotbarView: HotbarView;
  private flowsPanel: FlowsPanel;
  private lastT = performance.now();
  private alertT = 1;

  constructor(host: HTMLElement, private rules: Rules, private say: Say, private on: HudHandlers) {
    this.keys.textContent = say("ui_controls") + "\n" + say("ui_keys_more");
    this.bagWin = new BagWindow(rules, say, {
      craft: (id, n) => this.on.craft(id, n),
      research: (id) => this.on.research(id),
      take: (id, item, n) => this.on.take(id, item, n),
      deposit: (id, item, n) => this.on.deposit(id, item, n),
      sort: () => this.on.sort(),
      newGame: () => this.on.newGame(),
    });
    this.journal = new Journal(rules, say);
    this.alerts = new Alerts(say, (id) => this.on.goTo(id));
    this.flowsPanel = new FlowsPanel(rules, say);
    this.hotbarView = new HotbarView(rules, say, { use: (i) => this.on.slot(i), clear: (i) => this.on.clearSlot(i) });
    this.root.append(this.alerts.root, this.flowsPanel.root, this.hotbarView.root, this.objectives, this.msg, this.queue, this.gains, this.bar, this.keys, this.builds, this.promptEl, this.bagWin.root, this.journal.root, this.journal.cheer, this.tipEl, this.hold);
    this.builds.addEventListener("click", (e) => this.buildClick(e.target as HTMLElement));
    host.append(this.root);
    // la file de fabrication : clics délégués, pour survivre aux redessins
    this.queue.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-cancel]");
      if (b) this.on.cancel(Number(b.dataset.cancel));
    });
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) {
      this.closePanel();
      this.closeFlows();
      this.closeJournal();
    }
  }

  get panelOpen(): boolean {
    return this.bagWin.isOpen;
  }

  /** Ouvre ou ferme la grande fenêtre du sac (touche E). */
  togglePanel(): void {
    this.bagWin.toggle();
    if (this.state) this.bagWin.render(this.state);
  }

  /** Ouvre ou ferme le journal des quêtes (touche J). */
  toggleJournal(): void {
    this.journal.toggle();
  }

  closeJournal(): void {
    this.journal.close();
  }

  /** Une quête finie se fête deux secondes à l'écran. */
  celebrate(text: string): void {
    this.journal.celebrate(text);
  }

  /** Ouvre ou ferme le panneau de production (touche P). */
  toggleFlows(): void {
    this.flowsPanel.toggle(this.state);
  }

  closeFlows(): void {
    this.flowsPanel.close();
  }

  get flowsOpen(): boolean {
    return this.flowsPanel.open;
  }

  /** Opens or closes the build bar (key B). */
  toggleBuilds(): void {
    this.builds.hidden = !this.builds.hidden;
    this.signs.delete("builds");
    if (this.state) this.render(this.state);
  }

  /** The tool in the player's hand: a building's id, "path", or null. */
  setTool(tool: string | null): void {
    this.tool = tool;
    this.keys.textContent = this.say(tool === null ? "ui_controls" : tool === "path" ? "ui_path_help2" : "ui_build_help") + "\n" + this.say("ui_keys_more");
    if (this.state) {
      this.drawBuilds(this.state);
      this.hotbarView.render(this.hotbar, this.tool, this.state);
    }
  }

  /** La barre rapide du monde en cours (null : aucune). */
  setHotbar(bar: Hotbar | null): void {
    this.hotbar = bar;
    if (this.state) this.hotbarView.render(bar, this.tool, this.state);
  }

  openDepot(id: number): void {
    this.bagWin.open(id);
  }

  /** What E does here ("" : nothing). */
  prompt(text: string): void {
    this.promptEl.hidden = !text;
    if (this.promptEl.textContent !== text) this.promptEl.textContent = text;
  }

  private cost(s: GameState, list: { id: string; n: number }[]): HTMLElement[] {
    return list.map((st) => {
      const have = count(s.inventory, st.id);
      return h("span", { class: have >= st.n ? "ok" : "no", title: nameOf(this.rules, st.id) },
        h("i", { style: { "background-image": `url(${iconUrl(st.id)})` } }), `${have} / ${st.n}`);
    });
  }

  private drawBuilds(s: GameState): void {
    if (this.builds.hidden) return;
    const list = availableBuilds(s, this.rules).filter((b) => modelOf(b) && !(b.max !== undefined && s.placed.filter((p) => p.build === b.id).length >= b.max));
    if (!this.changed("builds", [s.inventory, list.map((b) => b.id), this.tool])) return;
    this.builds.replaceChildren(
      ...list.map((b) =>
        h("button", { type: "button", class: this.tool === b.id ? "card on" : "card", dataset: { build: b.id } },
          h("b", {}, h("i", { class: "pic", style: { "background-image": `url(${buildIconUrl(b)})` } }), b.name), h("span", { class: "cost" }, ...this.cost(s, b.cost)))
      ),
      h("button", { type: "button", class: this.tool === "path" ? "card on" : "card", dataset: { path: "1" } },
        h("b", {}, h("i", { class: "pic", style: { "background-image": `url(${buildIconUrl("path")})` } }), `${this.say("ui_path")} (C)`), h("span", { class: "cost" }, this.say("ui_free"))),
    );
  }

  private buildClick(t: HTMLElement): void {
    const b = t.closest<HTMLElement>("button");
    if (b?.dataset.build) this.on.build(b.dataset.build);
    else if (b?.dataset.path) this.on.path();
    b?.blur(); // the keys stay the game's
  }

  closePanel(): void {
    this.bagWin.close();
  }

  /** Redraws what changed in the state (cheap when nothing did). */
  render(s: GameState): void {
    this.state = s;
    this.drawBar(s);
    this.drawObjectives(s);
    this.drawQueue(s);
    this.drawBuilds(s);
    this.hotbarView.render(this.hotbar, this.tool, s);
    this.bagWin.render(s);
    this.journal.render(s);
    // les alertes quatre fois par seconde, le panneau de production une fois
    const now = performance.now(), dt = Math.min(1, (now - this.lastT) / 1000);
    this.lastT = now;
    this.alertT += dt;
    if (this.alertT >= 0.25) {
      this.alertT = 0;
      this.alerts.update(s, this.rules);
    }
    this.flowsPanel.update(dt, s);
  }

  private changed(key: string, sign: unknown): boolean {
    const text = JSON.stringify(sign);
    if (this.signs.get(key) === text) return false;
    this.signs.set(key, text);
    return true;
  }

  private slot(item: string | null, n: number | null, extra = ""): HTMLElement {
    const el = h("div", { class: `jeu-slot${item ? "" : " empty"} ${extra}` });
    if (item) {
      el.title = nameOf(this.rules, item);
      el.style.setProperty("--c", colorOf(item));
      el.append(h("i", { style: { "background-image": `url(${iconUrl(item)})` } }));
      if (n !== null && n > 1) el.append(h("b", {}, n));
    }
    return el;
  }

  private drawBar(s: GameState): void {
    if (!this.changed("bar", [s.inventory, s.tools])) return;
    const slots = Array.from({ length: s.inventory.size }, (_, i) => s.inventory.slots[i]);
    this.bar.replaceChildren(
      ...slots.map((st) => this.slot(st?.id ?? null, st?.n ?? null)),
      ...(s.tools.length ? [h("span", { class: "jeu-sep" })] : []),
      ...s.tools.map((t) => this.slot(t, null, "tool")),
    );
  }

  private drawObjectives(s: GameState): void {
    const list = visibleObjectives(s, this.rules);
    if (!this.changed("obj", list)) return;
    this.objectives.replaceChildren(
      h("h3", {}, this.say("ui_objectives")),
      ...list.map((o) =>
        h("div", { class: `jeu-obj ${o.line}` },
          h("span", { class: "t" }, o.text),
          o.need > 1
            ? h("span", { class: "n" }, `${Math.min(o.have, o.need)} / ${o.need}`)
            : null,
          h("span", { class: "bar" }, h("i", { style: { width: `${Math.min(100, (100 * o.have) / Math.max(1, o.need))}%` } }))
        )
      ),
    );
  }

  private drawQueue(s: GameState): void {
    const ids = s.queue.map((j) => j.recipe);
    if (this.changed("queue", ids)) {
      this.queue.hidden = !ids.length;
      this.queue.replaceChildren(
        h("h3", {}, this.say("ui_craft")),
        ...s.queue.map((j, i) => {
          const rec = this.rules.recipes.find((r) => r.id === j.recipe);
          const item = rec?.out.id ?? j.recipe;
          return h("div", { class: "jeu-job", title: `${this.say("ui_cancel")} : ${rec?.name ?? j.recipe}` },
            this.slot(item, null),
            h("span", { class: "bar" }, h("i", {})),
            h("button", { type: "button", class: "x", dataset: { cancel: String(i) }, attrs: { "aria-label": this.say("ui_cancel") } }, "✕"),
          );
        }),
      );
    }
    // the running craft's bar moves at every tick
    const first = s.queue[0];
    const rec = first && this.rules.recipes.find((r) => r.id === first.recipe);
    const bar = this.queue.querySelector<HTMLElement>(".jeu-job .bar i");
    if (bar && rec) bar.style.width = `${Math.min(100, (100 * first.t) / rec.seconds)}%`;
  }

  /** One message at a time: a new one replaces the one shown. */
  message(text: string, kind: "info" | "bad" | "good" = "info"): void {
    if (!text) return;
    this.msg.textContent = text;
    this.msg.className = `jeu-msg show ${kind}`;
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => (this.msg.className = "jeu-msg"), MESSAGE_SECONDS * 1000);
  }

  get messageText(): string {
    return this.msg.classList.contains("show") ? this.msg.textContent ?? "" : "";
  }

  /** "+3 Bois" rises over the bar; gains of the same item in a row add up. */
  gain(item: string, n: number): void {
    const now = performance.now();
    const g = this.lastGain;
    if (g && g.item === item && now - g.at < 900 && g.el.isConnected) {
      g.n += n;
      g.at = now;
      g.text.textContent = this.say("ui_gain", { n: g.n, item: nameOf(this.rules, item) });
      g.el.style.animation = "none";
      void g.el.offsetWidth; // restarts the rise
      g.el.style.animation = "";
      return;
    }
    const text = h("span", {}, this.say("ui_gain", { n, item: nameOf(this.rules, item) }));
    const el = h("div", { class: "jeu-gain", style: { "--c": colorOf(item) } }, h("i", { style: { "background-image": `url(${iconUrl(item)})` } }), text);
    this.gains.append(el);
    this.lastGain = { item, n, el, text, at: now };
    setTimeout(() => el.remove(), 1700);
  }

  /** The tooltip near the cursor (null: hidden). */
  tip(t: Tip | null, x = 0, y = 0): void {
    this.tipEl.hidden = !t;
    if (!t) return;
    const key = JSON.stringify(t);
    if (this.signs.get("tip") !== key) {
      this.signs.set("tip", key);
      this.tipEl.className = `jeu-tip${t.far ? " far" : ""}`;
      this.tipEl.replaceChildren(h("b", {}, t.name), h("span", {}, t.gives), h("em", {}, t.hint));
    }
    this.tipEl.style.transform = `translate(${Math.round(x + 18)}px, ${Math.round(y + 18)}px)`;
  }

  /** The bar that fills while a gesture is made (null: hidden). */
  holding(frac: number | null, x = 0, y = 0): void {
    this.hold.hidden = frac === null;
    if (frac === null) return;
    // une barre sous la souris (pas de rond)
    this.hold.style.transform = `translate(${Math.round(x - 22)}px, ${Math.round(y + 22)}px)`;
    this.hold.style.setProperty("--w", `${Math.round(frac * 100)}%`);
  }
}
