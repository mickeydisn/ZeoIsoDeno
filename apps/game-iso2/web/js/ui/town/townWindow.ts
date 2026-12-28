/// <reference lib="dom" />
/**
 * The window "Ville", the town hall of Iso game 2: what the town is, what it makes and uses, its next rank and the
 * other towns, in four tabs. It takes the place of the shared windows "Ville" and "Production".
 *
 * It keeps its own elements and only writes what changed, once a game second: the focus, the scroll and the line
 * under the mouse stay. The data: model.ts.
 */
import type { Action as GameAction, GameState, Rules } from "@iso-engine/game/types.ts";
import { openChoices } from "@iso-engine/game/choices.ts";
import { choiceArt, showChoice } from "../dialogs/choiceArt.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { removalWarning } from "@iso-engine/game/move.ts";
import { centerOf } from "@iso-engine/game/graph.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { picturesOf } from "../../../../../../libs/web/gameUi/build/askPictures.ts";
import { feteRows, sendPeopleRows, sendPeopleStamp } from "../../../../../../libs/web/gameUi/build/sendPeople.ts";
import { buildIconUrl } from "../../../../../../libs/web/gameUi/buildIcons.ts";
import type { WindowDef, WindowHost } from "../../../../../../libs/web/gameUi/dock/windows.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import { type Fixer, type Repair, runFix } from "../../../../../../libs/web/gameUi/repair.ts";
import { ageView } from "../../../../../../libs/web/gameUi/research/ageModel.ts";
import { ageProgress } from "../../../../../../libs/web/gameUi/research/ageProgress.ts";
import { showResearch } from "../../../../../../libs/web/gameUi/research/text.ts";
import { growthLine, homelessLine } from "../../../../../../libs/web/gameUi/growthText.ts";
import { growthOf } from "@iso-engine/game/arrivals.ts";
import { EXTRA_TABS, type TownTabDef } from "./tabs.ts";
import { type Action, doingNow, filterGoods, type Good, type GoodFilter, goodsOf, type Place, rankView, type Say, stoppedRelays, townSummary, townsView } from "./model.ts";

/** "apercu", "production", "rang", "villes", or the id of a tab of tabs.ts. */
export type TownTab = string;
const FAMILIES: [string, string][] = [["all", "Tout"], ["look", "À voir"], ["post", "Récolté"], ["workshop", "Fabriqué"]];

/** What the screen gives to the window besides what every window has. */
export interface TownHooks {
  say: Say;
  fixer: Fixer;
  /** The game's actions. */
  act?(action: GameAction): void;
  /** Pins a good on the screen. */
  pin(item: string, name: string): void;
  open(what: "bag" | "quest"): void;
  /** Takes the town totem in hand, to set it elsewhere. */
  move(id: number): void;
  /** Takes the town totem down (confirmed). */
  remove(id: number): void;
  /** The other windows of the town, and the orders of the capsule. */
  others(): { id: string; label: string; go(): void }[];
  close(): void;
}

const signed = (n: number) => n > 0 ? `+${num(n)}` : n < 0 ? `\u2212${num(-n)}` : "0";
const num = (n: number) => String(n).replace(".", ",");
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Writes a text only when it changed. */
const write = (e: HTMLElement, text: string) => {
  if (e.textContent !== text) e.textContent = text;
};

const picture = (url: string, title = "") => h("img", { class: "i2-town-pic", attrs: { src: url, alt: title, title } });
const meter = (have: number, need: number) => h("span", { class: `i2-bar${have >= need ? " full" : ""}` }, h("i", { style: { width: `${Math.round(Math.min(1, need ? have / need : 1) * 100)}%` } }));
const button = (k: string, label: string, on: () => void, off = false, cls = "") =>
  h("button", { type: "button", class: cls, dataset: { k }, disabled: off, onclick: on }, label);

interface Row {
  root: HTMLElement;
  pick: HTMLElement;
  why: HTMLElement;
  made: HTMLElement;
  used: HTMLElement;
  balance: HTMLElement;
  stock: HTMLElement;
  gauge: HTMLElement;
  bar: HTMLElement;
  other: HTMLElement;
  fix: HTMLButtonElement;
  repair: Repair | null;
}

/** The bonuses of the finished monuments, and those still to choose. */
function keptBonuses(s: GameState, rules: Rules): HTMLElement[] {
  const kept = Object.entries(s.choices ?? {}).flatMap(([build, id]) => rules.builds.find((b) => b.id === build)?.choice?.find((o) => o.id === id) ?? []);
  const open = openChoices(s, rules);
  if (!kept.length && !open.length) return [];
  return [
    h("h3", {}, "Bonus gardés"),
    ...kept.map((o) => h("div", { class: "i2-q-kept" }, choiceArt(o.id), h("span", {}, h("b", {}, o.name), h("small", {}, o.text)))),
    ...open.map((c) => button(`choice:${c.build}`, `${c.name} : choisir le bonus`, () => showChoice(c.build))),
  ];
}

export class TownWindow {
  tab: TownTab = "apercu";
  filter: GoodFilter = { family: "all", age: 0, search: "" };
  selected = "";
  private host: WindowHost | null = null;
  private again: () => void = () => {};
  private keys = new WeakMap<HTMLElement, string>();
  private rows = new Map<string, Row>();
  private cycle = new Map<string, number>();
  /** "Supprimer" was clicked once. */
  private removing = false;

  private head = h("div", { class: "i2-town-head" });
  private tabs = h("div", { class: "i2-town-tabs", attrs: { role: "tablist" } });
  private foot = h("nav", { class: "i2-town-foot", attrs: { "aria-label": "Aussi" } });
  private apercu = h("div", { class: "i2-town-two" });
  private people = h("div", { class: "i2-town-col" });
  private age = h("div", { class: "i2-town-col" });
  private tools = h("div", { class: "i2-town-tools" });
  private chips = h("div", { class: "i2-town-chips" });
  private search = h("input", { type: "search", class: "i2-town-search", attrs: { placeholder: "Chercher un bien", "aria-label": "Chercher un bien" }, oninput: () => this.typed() }) as HTMLInputElement;
  private relays = h("div", { class: "i2-town-relays" });
  private list = h("div", { class: "i2-town-list" });
  private empty = h("p", { class: "i2-town-empty", hidden: true });
  private side = h("aside", { class: "i2-town-side" });
  private rang = h("div", { class: "i2-town-two" });
  private villes = h("div", { class: "i2-town-two" });
  private defs: TownTabDef[];
  private panels = new Map<TownTab, HTMLElement>();
  /** The tab is to be drawn again, whatever its stamp says. */
  private forced = true;
  private root: HTMLElement;

  constructor(private hooks: TownHooks, extra: TownTabDef[] = EXTRA_TABS) {
    this.apercu.append(this.people, this.age);
    this.tools.append(this.search, this.chips);
    const columns = h("div", { class: "i2-town-columns" }, h("span", {}, "Bien · par minute"), h("span", {}, "Fait"), h("span", {}, "Pris"), h("span", {}, "Solde"), h("span", {}, "Stock / max"));
    const table = h("div", { class: "i2-town-table" }, columns, this.list);
    this.list.append(this.empty);
    const production = h("div", { class: "i2-town-production" }, h("div", { class: "i2-town-main" }, this.tools, this.relays, table), this.side);
    const own = (id: string, label: string, el: HTMLElement, fill: () => void, visible?: TownTabDef["visible"]): TownTabDef => ({ id, label, visible, body: () => (fill(), [el]) });
    this.defs = [
      own("apercu", "Aperçu", this.apercu, () => this.drawApercu()),
      ...extra,
      own("production", "Production", production, () => this.drawProduction()),
      own("rang", "Rang", this.rang, () => this.drawRank()),
      own("villes", "Villes", this.villes, () => this.drawTowns(), (host) => townsView(host.state, host.rules).shown),
    ];
    for (const { id } of this.defs) this.panels.set(id, h("div", { class: "i2-town-panel", dataset: { panel: id }, attrs: { role: "tabpanel" } }));
    this.tabs.addEventListener("keydown", (e) => this.arrows(e as KeyboardEvent));
    this.root = h("div", { class: "i2-town" }, this.head, this.tabs, ...this.panels.values(), this.foot);
  }

  readonly def: WindowDef = {
    id: "city",
    label: "Ville",
    live: true,
    visible: () => true,
    stamp: (host) => [Math.floor(host.state.time), host.state.placed.length, host.state.unlocks.length, host.state.city?.order, host.state.city?.rank, this.tab, sendPeopleStamp(host), this.defs.map((t) => t.stamp?.(host))],
    body: (host, again) => {
      this.host = host;
      this.again = () => {
        this.forced = true;
        again();
      };
      this.draw();
      return [this.root];
    },
  };

  show(tab: TownTab): void {
    this.tab = tab;
    this.again();
  }

  private arrows(e: KeyboardEvent): void {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const shown = this.shownTabs(), i = shown.findIndex((t) => t.id === this.tab);
    this.show(shown[(i + step + shown.length) % shown.length].id);
    this.tabs.querySelector<HTMLElement>(`[data-k="tab:${this.tab}"]`)?.focus();
  }

  private shownTabs(): TownTabDef[] {
    return this.defs.filter((t) => t.visible?.(this.host!) ?? true);
  }

  /** Draws `build()` in `el` again only when `key` changed (no key: compares the elements). */
  private part(el: HTMLElement, key: unknown, build: () => (HTMLElement | null)[]): void {
    if (key !== undefined) {
      const next = JSON.stringify(key);
      if (this.keys.get(el) === next) return;
      this.keys.set(el, next);
    }
    const made = build().filter((x): x is HTMLElement => !!x);
    if (made.length === el.children.length && made.every((x, i) => el.children[i] === x)) return;
    // the button that had the focus keeps it
    const active = globalThis.document.activeElement as HTMLElement | null, k = active && el.contains(active) ? active.dataset.k : undefined;
    const top = el.scrollTop;
    el.replaceChildren(...made);
    el.scrollTop = top;
    if (k) el.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus({ preventScroll: true });
  }

  private draw(): void {
    const { state: s, rules } = this.host!, sum = townSummary(s, rules), shown = this.shownTabs();
    if (!shown.some((t) => t.id === this.tab)) this.tab = "apercu";
    this.part(this.head, [sum.rankName, sum.rank, sum.age, sum.ageName, sum.total], () => [
      h("b", { class: "i2-town-rank" }, sum.rankName),
      h("span", { class: "i2-town-dots", attrs: { "aria-label": `Rang ${sum.rank} sur 5` } }, "●".repeat(sum.rank) + "○".repeat(Math.max(0, 5 - sum.rank))),
      h("span", { class: "i2-chip" }, `Âge ${sum.age} · ${sum.ageName}`),
      h("span", { class: "i2-chip" }, plural(sum.total, "habitant", "habitants")),
    ]);
    this.part(this.tabs, [this.tab, shown.map((t) => t.id)], () => shown.map(({ id, label }) =>
      h("button", { type: "button", class: id === this.tab ? "on" : "", dataset: { k: `tab:${id}`, tab: id }, attrs: { role: "tab", "aria-selected": String(id === this.tab), tabindex: id === this.tab ? "0" : "-1" }, onclick: () => this.show(id) }, label)));
    for (const [id, panel] of this.panels) panel.hidden = id !== this.tab;
    const others = this.hooks.others();
    this.foot.hidden = !others.length;
    this.part(this.foot, others.map((o) => [o.id, o.label]), () => [h("small", {}, "Aussi"), ...others.map((o) => h("button", { type: "button", dataset: { k: `other:${o.id}`, card: o.id }, onclick: () => o.go() }, o.label))]);
    const def = shown.find((t) => t.id === this.tab)!, panel = this.panels.get(def.id)!, host = this.host!;
    const key = def.stamp ? [def.stamp(host)] : undefined;
    if (this.forced) this.keys.delete(panel);
    this.forced = false;
    this.part(panel, key, () => def.body(host, this.again, (tab) => this.show(tab)));
  }

  // ---------- Aperçu ----------

  private drawApercu(): void {
    const { state: s, rules } = this.host!, sum = townSummary(s, rules), doing = doingNow(s, rules, this.hooks.say);
    const more = this.shownTabs().some((t) => t.id === "habitants"), grow = growthOf(s, rules), growth = growthLine(s, rules, grow), homeless = homelessLine(s);
    // where to go for what stops the newcomers
    const at = grow.blocks.flatMap((b) => "id" in b ? [b.id] : [])[0];
    const totem = s.placed.find((p) => p.built && rules.builds.find((b) => b.id === p.build)?.movable);
    const small = totem && totem.cells.length < 25, totemDef = totem && rules.builds.find((b) => b.id === totem.build);
    this.part(this.people, [sum, doing, more, growth, at, homeless, totem?.id, small, s.choices, openChoices(s, rules).length, this.removing && totem && removalWarning(s, rules, totem)], () => {
      return [
        h("h3", {}, "Habitants"),
        h("div", { class: "i2-town-line" },
          h("span", {}, `${plural(sum.total, "habitant", "habitants")} · ${plural(sum.freeBeds, "lit libre", "lits libres")} · ${sum.free} sans travail`),
          h("span", { class: growth.ok ? "i2-town-small" : "lack" }, growth.text),
          at === undefined ? null : button("grow", "Y aller", () => this.lookAt(at)),
          homeless ? h("span", { class: "lack" }, homeless) : null,
          ...sum.kinds.map((k) => h("span", { class: k.lacks.length ? "lack" : "i2-town-small", dataset: { kind: k.id } }, `${k.n} ${k.label} : ${k.lacks.length ? `il manque ${k.lacks.join(", ")}` : "contents"}`)),
          more ? button("people", "Voir les habitants", () => this.show("habitants")) : null),
        sum.know ? h("p", { class: "i2-town-small" }, `Savoir : ${num(sum.know)} leçon par minute.`) : null,
        h("h3", {}, "À faire maintenant"),
        ...(doing.length ? doing.map((d, i) => h("div", { class: `i2-town-do${d.bad ? " bad" : ""}` }, h("span", {}, d.text), d.action ? button(`do:${i}`, d.action.label, () => this.run(d.action!)) : null))
          : [h("p", { class: "i2-town-small" }, "Rien ne presse.")]),
        ...keptBonuses(s, rules),
        totem ? h("div", { class: "i2-town-line" },
          button("move", "Déplacer le totem", () => (this.hooks.close(), this.hooks.move(totem.id))),
          totemDef?.removable ? button("remove", this.removing ? "Confirmer la suppression" : "Supprimer le totem", () => this.removeTotem(totem.id)) : null,
          this.removing ? button("keep", "Garder", () => this.removeTotem(null)) : null,
          small && !this.removing ? h("span", { class: "i2-town-small" }, "Déplace-le pour avoir la grande place.") : null) : null,
        totem && this.removing ? h("p", { class: "i2-town-small lack" }, removalWarning(s, rules, totem)) : null,
      ];
    });
    const send = this.hooks.act;
    this.part(this.age, ageView(s, rules), () => [ageProgress(s, rules, "full", { open: showResearch, build: (id) => this.build(id), ...(send ? { send } : {}) })]);
  }

  /** The first click asks, the second takes it down; null: it is kept. */
  private removeTotem(id: number | null): void {
    const sure = this.removing && id !== null;
    this.removing = !this.removing && id !== null;
    if (sure) {
      this.hooks.close();
      this.hooks.remove(id!);
    } else this.again();
  }

  private build(id: string): void {
    this.hooks.close();
    this.hooks.fixer.build(id);
  }

  private lookAt(id: number): void {
    const p = this.host!.state.placed.find((q) => q.id === id);
    if (!p) return;
    const c = centerOf(p);
    this.host!.look(c.x, c.y);
  }

  private run(a: Action): void {
    if ("fix" in a) this.repair(a);
    else if ("look" in a) this.lookAt(a.look);
    else if ("research" in a) showResearch(a.research);
    else if ("build" in a) this.build(a.build);
    else this.hooks.open(a.open);
  }

  private repair(r: Repair): void {
    runFix(r.fix, this.hooks.fixer);
    // what is now in hand is used on the ground: the window leaves the way
    if (r.fix.do !== "set" && r.fix.do !== "deposit") this.hooks.close();
    else this.again();
  }

  // ---------- Production ----------

  private typed(): void {
    this.filter.search = this.search.value;
    if (this.host) this.drawProduction(true);
  }

  private pickFilter(set: Partial<GoodFilter>): void {
    Object.assign(this.filter, set);
    this.drawProduction(true);
  }

  private drawProduction(sort = false): void {
    const { state: s, rules } = this.host!, all = goodsOf(s, rules, this.hooks.say), goods = filterGoods(all, this.filter);
    const ages = [...new Set(all.map((g) => g.age))].sort((a, b) => a - b);
    if (this.filter.age && !ages.includes(this.filter.age)) this.filter.age = 0;
    const bad = all.filter((g) => g.state === "stopped" || g.state === "falling").length;
    this.part(this.chips, [this.filter.family, this.filter.age, ages, bad], () => [
      ...FAMILIES.map(([id, label]) => button(`family:${id}`, id === "look" && bad ? `${label} (${bad})` : label, () => this.pickFilter({ family: id }), false, this.filter.family === id ? "on" : "")),
      ...(ages.length > 1 ? ages.map((a) => button(`age:${a}`, `Âge ${a}`, () => this.pickFilter({ age: this.filter.age === a ? 0 : a }), false, this.filter.age === a ? "on" : "")) : []),
    ]);
    const relays = stoppedRelays(s, rules, this.hooks.say);
    this.part(this.relays, relays, () => relays.map((r) => h("div", { class: "i2-town-do bad" },
      h("span", {}, `${r.name} : ${r.why}`), r.repair ? button(`relay:${r.id}`, r.repair.label, () => this.repair(r.repair!)) : button(`relay:${r.id}`, "Voir", () => this.lookAt(r.id)))));
    for (const g of goods) this.writeRow(g);
    const wanted = goods.map((g) => this.rows.get(g.item)!.root);
    const there = [...this.list.children].filter((e) => e !== this.empty) as HTMLElement[];
    const same = there.length === wanted.length && there.every((e) => wanted.includes(e));
    // a line never moves under the mouse, nor the one that has the keyboard: it is sorted again when they leave
    const active = globalThis.document.activeElement;
    const busy = !!this.list.matches?.(":hover") || (!!active && this.list.contains(active));
    if (sort || !same || (!busy && there.some((e, i) => e !== wanted[i]))) {
      const kept = !sort && busy ? [...there.filter((e) => wanted.includes(e)), ...wanted.filter((e) => !there.includes(e))] : wanted;
      const top = this.list.scrollTop;
      this.list.replaceChildren(...kept, this.empty);
      this.list.scrollTop = sort ? 0 : top;
    }
    this.empty.hidden = !!goods.length;
    write(this.empty, all.length ? "Aucun bien ne correspond." : "Rien ne tourne encore. Pose un poste près du camp.");
    this.drawGood(all.find((g) => g.item === this.selected));
  }

  private writeRow(g: Good): void {
    let row = this.rows.get(g.item);
    if (!row) {
      const why = h("small", {}), made = h("span", { class: "made" }), used = h("span", { class: "used" }), balance = h("b", { class: "balance" }), stock = h("span", { class: "stock" });
      const bar = h("i", {}), other = h("small", {}), gauge = h("span", { class: "gauge" }, h("span", { class: "i2-bar" }, bar), other);
      const pick = h("button", { type: "button", class: "sel", dataset: { k: `good:${g.item}`, item: g.item }, onclick: () => this.select(g.item) },
        picture(iconUrl(g.item)), h("span", { class: "who" }, h("b", {}, g.name), why), made, used, balance, stock);
      const fix = h("button", { type: "button", class: "fix", dataset: { fix: g.item } }) as HTMLButtonElement;
      row = { root: h("div", { dataset: { good: g.item } }, pick, gauge, fix), pick, why, made, used, balance, stock, gauge, bar, other, fix, repair: null };
      fix.onclick = () => row!.repair && this.repair(row!.repair);
      this.rows.set(g.item, row);
    }
    const cls = `i2-town-good ${g.state}${g.item === this.selected ? " on" : ""}`;
    if (row.root.className !== cls) row.root.className = cls;
    write(row.why, g.why);
    write(row.made, g.made ? num(g.made) : "–");
    write(row.used, g.used ? num(g.used) : "–");
    write(row.balance, g.made || g.used ? signed(g.balance) : "–");
    const sign = `balance ${g.balance > 0 ? "up" : g.balance < 0 ? "down" : ""}`;
    if (row.balance.className !== sign) row.balance.className = sign;
    write(row.stock, g.cap ? `${g.held} / ${g.cap}` : String(g.stock));
    const share = g.cap ? Math.round(Math.min(1, g.held / g.cap) * 100) : 0, width = `${share}%`;
    if (row.bar.style.width !== width) row.bar.style.width = width;
    // full is a stop, not a success: another colour
    const look = `gauge${share >= 100 ? " brim" : ""}`;
    if (row.gauge.className !== look) row.gauge.className = look;
    write(row.other, g.cap && g.stock > g.held ? `+${g.stock - g.held} hors réserve` : "");
    row.gauge.hidden = !g.cap || !!g.repair;
    row.repair = g.repair;
    row.fix.hidden = !g.repair;
    write(row.fix, g.repair?.label ?? "");
  }

  private select(item: string): void {
    this.selected = this.selected === item ? "" : item;
    this.drawProduction();
  }

  /** Who makes the good picked, who uses it. */
  private drawGood(g: Good | undefined): void {
    this.part(this.side, g ? [g.item, g.makers.map((p) => [p.def.id, p.ids, p.stopped, p.word]), g.users.map((p) => [p.def.id, p.ids, p.stopped, p.word])] : "", () => {
      if (!g) return [h("p", { class: "i2-town-small" }, "Choisis un bien pour voir qui le fait et qui le prend.")];
      const list = (title: string, places: Place[], none: string, key: string) => [
        h("h3", {}, title),
        ...(places.length ? places.map((p) => h("div", { class: `i2-town-place${p.stopped ? " bad" : ""}` },
          picture(buildIconUrl(p.def), p.def.name),
          h("span", {}, h("b", {}, p.ids.length > 1 ? `${p.def.name} ×${p.ids.length}` : p.def.name), h("small", {}, p.stopped > 1 ? `${p.stopped} arrêtés. ${p.word}` : p.word)),
          button(`${key}:${p.def.id}`, "Y aller", () => {
            const i = this.cycle.get(`${key}:${p.def.id}`) ?? 0;
            this.cycle.set(`${key}:${p.def.id}`, i + 1);
            this.lookAt(p.ids[i % p.ids.length]);
          }))) : [h("p", { class: "i2-town-small" }, none)]),
      ];
      return [
        h("div", { class: "i2-town-title" }, picture(iconUrl(g.item)), h("b", {}, g.name)),
        button("pin", "Épingler à l'écran", () => this.hooks.pin(g.item, g.name)),
        ...list("Fait par", g.makers, "Personne ici.", "made"),
        ...list("Pris par", g.users, "Aucun atelier.", "used"),
      ];
    });
  }

  // ---------- Rang ----------

  private drawRank(): void {
    const { state: s, rules } = this.host!, r = rankView(s, rules), fete = feteRows(this.host!);
    this.part(this.rang, [r, fete.map((e) => e.textContent)], () => {
      const asks = h("div", { class: "i2-town-col" }, h("h3", {}, r.next ? `Pour devenir ${r.next.name}` : "Ta ville est une capitale !"),
        r.next?.waitAge ? h("p", { class: "i2-town-wait" }, r.next.waitAge) : null,
        ...r.asks.map((a) => h("div", { class: `i2-town-ask${a.have >= a.need ? " done" : ""}` },
          h("span", { class: "pics" }, ...picturesOf(rules, a.ask).map((url) => picture(url))),
          h("span", { class: "what" }, h("b", {}, a.ask.text), meter(a.have, a.need)),
          h("b", { class: "count" }, a.have >= a.need ? "\u2713" : `${a.have} / ${a.need}`))),
        r.hint ? h("p", { class: "i2-town-small" }, r.hint) : null,
        r.hut ? button("hut", "Poser une hutte", () => this.build(r.hut!)) : null);
      const gains = h("div", { class: "i2-town-col" },
        ...(r.next ? [h("h3", {}, "Tu gagnes"), h("p", {}, `${r.next.gives}.`), ...r.next.gains.map((g) => h("p", { class: "i2-town-small" }, `+ ${g}`))] : []),
        ...(r.gives ? [h("h3", {}, "Ton rang donne"), h("p", {}, `${r.gives}.`)] : []),
        ...(r.order ? this.order(r.order) : []),
        ...(fete.length ? [h("h3", {}, "La fête"), ...fete] : []),
        h("h3", {}, "Les rangs"),
        ...r.ladder.map((l) => h("div", { class: `i2-town-step${l.done ? " done" : ""}` }, h("span", {}, `${l.done ? "●" : "○"} ${l.name}`), h("small", {}, `âge ${l.age}`))));
      return [asks, gains];
    });
  }

  private order(o: NonNullable<ReturnType<typeof rankView>["order"]>): HTMLElement[] {
    const { rules, state: s } = this.host!;
    const give = (yes: boolean) => () => {
      this.host!.act({ type: "city", give: yes });
      this.again();
    };
    return [
      h("h3", {}, "La ville demande"),
      h("div", { class: "i2-town-order" },
        picture(iconUrl(o.want.id), nameOf(rules, o.want.id)), h("b", {}, `${count(s.inventory, o.want.id)} / ${o.want.n} ${nameOf(rules, o.want.id)}`),
        h("span", {}, "donne"), picture(iconUrl(o.give.id), nameOf(rules, o.give.id)), h("b", {}, `${o.give.n} ${nameOf(rules, o.give.id)}`)),
      h("div", { class: "i2-town-buttons" }, button("give", "Donner", give(true), o.have < o.want.n), button("refuse", "Non", give(false))),
    ];
  }

  // ---------- Villes ----------

  private drawTowns(): void {
    const host = this.host!, v = townsView(host.state, host.rules), send = sendPeopleRows(host, this.again);
    // the feast is told under "Rang"; the first line of the rest is a title, said by the column
    const list = send.shown.slice(feteRows(host).length), [price, ...rest] = send.rest;
    const rows = price ? [price, ...list.slice(1), ...rest] : list;
    this.part(this.villes, [v, rows.map((e) => e.textContent), sendPeopleStamp(host)], () => {
      const place = (k: string, name: string, about: string, lack: string[], x: number, y: number) => h("div", { class: "i2-town-place" },
        h("span", {}, h("b", {}, name), h("small", {}, about), lack.length ? h("small", { class: "lack" }, `Demande : ${lack.join(", ")}. Envoie-le avec une liaison (carte M).`) : null),
        button(k, "Y aller", () => host.look(x, y)));
      return [
        h("div", { class: "i2-town-col" }, h("h3", {}, "Les villes"),
          place("camp", "Le camp", `${v.camp.name} · ${plural(v.camp.people, "habitant", "habitants")}`, [], v.camp.x, v.camp.y),
          ...v.towns.map((t) => place(`town:${t.id}`, t.name, `${t.rank} · ${plural(t.people, "habitant", "habitants")} · ${t.speciality}`, t.lacks, t.x, t.y))),
        h("div", { class: "i2-town-col i2-town-send" }, h("h3", {}, "Envoyer du monde"), h("p", {}, `${host.state.citizens.filter((z) => z.job === null).length} sans travail`), ...(rows.length ? rows : [h("p", { class: "i2-town-small" }, "Trouve un village voisin (carte M).")])),
      ];
    });
  }
}
