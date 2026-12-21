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
import { buildIconUrl } from "./buildIcons.ts";
import type { Hotbar } from "./hotbar.ts";
import { HotbarView } from "./hotbarView.ts";
import { FlowsPanel } from "./flowsPanel.ts";

export type Say = (code: string, vars?: Record<string, string | number>) => string;

export interface HudHandlers {
  craft(recipe: string): void;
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
  private panel = h("div", { class: "jeu-panel", hidden: true });
  private tipEl = h("div", { class: "jeu-tip", hidden: true });
  private hold = h("div", { class: "jeu-hold", hidden: true });
  private keys = h("div", { class: "jeu-keys" });
  private builds = h("div", { class: "jeu-builds", hidden: true });
  private depot = h("div", { class: "jeu-panel depot", hidden: true });
  private promptEl = h("div", { class: "jeu-prompt", hidden: true });
  private depotId: number | null = null;
  private tool: string | null = null;
  private signs = new Map<string, string>();
  private msgTimer = 0;
  private lastGain: { item: string; n: number; el: HTMLElement; text: HTMLElement; at: number } | null = null;
  private confirming = false;
  private state: GameState | null = null;
  private alerts: Alerts;
  private hotbar: Hotbar | null = null;
  private hotbarView: HotbarView;
  private flowsPanel: FlowsPanel;
  private lastT = performance.now();
  private alertT = 1;

  constructor(host: HTMLElement, private rules: Rules, private say: Say, private on: HudHandlers) {
    this.keys.textContent = say("ui_controls") + "\n" + say("ui_keys_more");
    this.alerts = new Alerts(say, (id) => this.on.goTo(id));
    this.flowsPanel = new FlowsPanel(rules, say);
    this.hotbarView = new HotbarView(rules, say, { use: (i) => this.on.slot(i), clear: (i) => this.on.clearSlot(i) });
    this.root.append(this.alerts.root, this.flowsPanel.root, this.hotbarView.root, this.objectives, this.msg, this.queue, this.gains, this.bar, this.keys, this.builds, this.promptEl, this.panel, this.depot, this.tipEl, this.hold);
    this.builds.addEventListener("click", (e) => this.buildClick(e.target as HTMLElement));
    this.depot.addEventListener("click", (e) => this.depotClick(e.target as HTMLElement));
    host.append(this.root);
    // the panel and the queue: delegated clicks, so they survive the redraws
    this.panel.addEventListener("click", (e) => this.panelClick(e.target as HTMLElement));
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
    }
  }

  get panelOpen(): boolean {
    return !this.panel.hidden;
  }

  togglePanel(): void {
    if (this.panelOpen) this.closePanel();
    else {
      this.panel.hidden = false;
      this.signs.delete("panel");
      if (this.state) this.render(this.state);
    }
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
    this.keys.textContent = this.say(tool === null ? "ui_controls" : tool === "path" ? "ui_path_help" : "ui_build_help") + "\n" + this.say("ui_keys_more");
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
    this.closePanel();
    this.depotId = id;
    this.depot.hidden = false;
    this.signs.delete("depot");
    if (this.state) this.drawDepot(this.state);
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

  private drawDepot(s: GameState): void {
    if (this.depotId === null) return;
    const p = s.placed.find((x) => x.id === this.depotId), def = p && this.rules.builds.find((b) => b.id === p.build);
    if (!p || !def) return this.closePanel();
    if (!this.changed("depot", [p.store, s.inventory, p.id])) return;
    const row = (id: string, n: number, act: "take" | "deposit") =>
      h("div", { class: "jeu-recipe" }, this.slot(id, n), h("div", { class: "name" }, nameOf(this.rules, id)),
        h("button", { type: "button", dataset: { [act]: id, n: String(n) } }, this.say(act === "take" ? "ui_take" : "ui_deposit")));
    const bag = this.rules.items.filter((i) => !i.tool).map((i) => ({ id: i.id, n: count(s.inventory, i.id) })).filter((x) => x.n > 0);
    this.depot.replaceChildren(
      h("div", { class: "head" }, h("h2", {}, `${def.name} : ${p.store.reduce((n, x) => n + x.n, 0)} / ${def.capacity ?? 0}`),
        h("button", { type: "button", class: "x", dataset: { close: "1" }, attrs: { "aria-label": this.say("ui_close") } }, "✕")),
      ...(p.store.length ? p.store.map((x) => row(x.id, x.n, "take")) : [h("em", {}, this.say("ui_empty"))]),
      h("h2", {}, this.say("ui_bag")),
      ...(bag.length ? bag.map((x) => row(x.id, x.n, "deposit")) : [h("em", {}, this.say("ui_empty"))]),
    );
  }

  private depotClick(t: HTMLElement): void {
    const b = t.closest<HTMLElement>("button");
    if (!b || this.depotId === null) return;
    if (b.dataset.close) this.closePanel();
    else if (b.dataset.take) this.on.take(this.depotId, b.dataset.take, Number(b.dataset.n));
    else if (b.dataset.deposit) this.on.deposit(this.depotId, b.dataset.deposit, Number(b.dataset.n));
  }

  closePanel(): void {
    this.depot.hidden = true;
    this.depotId = null;
    this.panel.hidden = true;
    this.confirming = false;
  }

  /** Redraws what changed in the state (cheap when nothing did). */
  render(s: GameState): void {
    this.state = s;
    this.drawBar(s);
    this.drawObjectives(s);
    this.drawQueue(s);
    this.drawBuilds(s);
    this.hotbarView.render(this.hotbar, this.tool, s);
    this.drawDepot(s);
    if (this.panelOpen) this.drawPanel(s);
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

  private drawPanel(s: GameState): void {
    if (!this.changed("panel", [s.inventory, s.tools, s.queue.map((j) => j.recipe), this.confirming, s.research, s.unlocks])) return;
    const totals = this.rules.items.filter((i) => !i.tool).map((i) => ({ id: i.id, n: count(s.inventory, i.id) })).filter((t) => t.n > 0);
    const recipes = this.rules.recipes.map((r) => {
      const owned = this.rules.items.find((i) => i.id === r.out.id)?.tool && s.tools.includes(r.out.id);
      const table = r.at !== "hand" ? this.rules.builds.find((b) => b.id === r.at)?.name ?? r.at : null;
      return h("div", { class: `jeu-recipe${owned ? " done" : ""}` },
        this.slot(r.out.id, r.out.n),
        h("div", { class: "info" },
          h("div", { class: "name" }, r.name),
          h("div", { class: "cost" }, ...r.in.map((st) => {
            const have = count(s.inventory, st.id);
            return h("span", { class: have >= st.n ? "ok" : "no", title: nameOf(this.rules, st.id) },
              h("i", { style: { "background-image": `url(${iconUrl(st.id)})` } }), `${have} / ${st.n}`);
          })),
          table ? h("div", { class: "at" }, this.say("ui_at", { build: table })) : null,
        ),
        h("button", { type: "button", dataset: { craft: r.id }, disabled: !!owned }, this.say("ui_make")),
      );
    });
    this.panel.replaceChildren(
      h("div", { class: "head" }, h("h2", {}, this.say("ui_bag")), h("button", { type: "button", class: "x", dataset: { close: "1" }, attrs: { "aria-label": this.say("ui_close") } }, "✕")),
      h("div", { class: "jeu-totals" }, ...(totals.length ? totals.map((t) => h("span", { style: { "--c": colorOf(t.id) } },
        h("i", { style: { "background-image": `url(${iconUrl(t.id)})` } }), `${nameOf(this.rules, t.id)} ${t.n}`)) : [h("em", {}, this.say("ui_empty_bag"))])),
      h("h2", {}, this.say("ui_craft")),
      ...recipes,
      h("h2", { class: "next" }, this.say("ui_research")),
      ...this.rules.unlocks.map((u) => {
        const known = s.unlocks.includes(u.id), run = s.research?.unlock === u.id ? researchStatus(s, this.rules) : null;
        return h("div", { class: `jeu-recipe research${known ? " done" : ""}` },
          h("div", { class: "info" }, h("div", { class: "name" }, u.name), h("div", { class: "at" }, u.text),
            h("div", { class: "cost" }, ...(run ? [run.waiting ? this.say(run.waiting.code, run.waiting.vars) : `${run.fed} / ${run.need}`] : known ? [] : this.cost(s, u.cost)))),
          h("button", { type: "button", dataset: { research: u.id }, disabled: known || !!s.research }, this.say(known ? "ui_known" : "ui_start")));
      }),
      this.confirming
        ? h("div", { class: "confirm" }, h("p", {}, this.say("ui_confirm")),
          h("button", { type: "button", class: "danger", dataset: { yes: "1" } }, this.say("ui_yes")),
          h("button", { type: "button", dataset: { no: "1" } }, this.say("ui_no")))
        : h("div", { class: "foot" }, h("button", { type: "button", dataset: { ask: "1" } }, this.say("ui_new_game"))),
    );
  }

  private panelClick(t: HTMLElement): void {
    const b = t.closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.craft) this.on.craft(b.dataset.craft);
    else if (b.dataset.research) this.on.research(b.dataset.research);
    else if (b.dataset.close) this.closePanel();
    else if (b.dataset.ask || b.dataset.no) this.setConfirm(!!b.dataset.ask);
    else if (b.dataset.yes) {
      this.setConfirm(false);
      this.on.newGame();
    }
  }

  private setConfirm(on: boolean): void {
    this.confirming = on;
    if (this.state) this.drawPanel(this.state);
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
