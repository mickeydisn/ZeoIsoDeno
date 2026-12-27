/// <reference lib="dom" />
/** The screens of the demonstrator: the home panel (the quarter, its age, its ground) and, over the map, the menus of the one quarter (a drawer of its pieces with the way back to the menu, the title, the full screen) and the card of a piece to take down. They show and ask; main and demo.ts decide. */
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { kindPicture } from "../../../../libs/web/gameUi/growPictures.ts";
import { iconUrl } from "../../../../libs/web/itemIcons.ts";
import { type Definition, DEFINITIONS, drawnRatio, isSeen } from "@iso-game/page/definition.ts";
import { type Addition, AGES, type CutPlan, type Demo, FAMILIES, type Family, type Removal, type Say } from "./demo.ts";
import { type Ground, GROUNDS } from "./ground.ts";
import { givesOf } from "./gives.ts";
import type { DemoScene, Free } from "./scene.ts";
import { type SheetIcon, sheetOf, type SheetPart, type SheetRow } from "./sheet.ts";

/** What the home panel chose. */
export interface Choice {
  ground: Ground;
  family: Family;
  age: number;
}

export interface UiActions {
  /** A new quarter replaces the one open. */
  create(pick: Choice): void;
  /** The map is drawn as fine as this from now on, and it is kept. */
  define(definition: Definition): void;
  /** The player went back to the menu. */
  left?(): void;
  /** The full screen or the home panel changed: the map is framed again. */
  reframe(): void;
}

type Unit = number | "heart";
interface Cut {
  id: number;
  unit: Unit;
  /** null while demo.cutPlan answers. */
  plan: CutPlan | null;
}
type Press = (e: Event) => void;
type Glyph = "close" | "dice" | "bin" | "back" | "full" | "less" | "lock" | "help" | "gear" | "hammer" | SheetIcon;
/** What a card of the list shows besides its piece: free to go (red), locked, asking, not built. */
const WRECK = ["red", "held", "asking", "off"] as const;

/** Ms a message stays; ms after a finger leaves, for its click to come. */
const MESSAGE = 4200, CLICK = 80;
/** The three levels of a quarter, as « Compléter » offers them. */
const LEVELS = ["Petit", "Moyen", "Grand"];

const button = (act: string, cls: string, press: Press, text: string, glyph?: Glyph, disabled = false) =>
  h("button", { type: "button", class: cls, disabled, dataset: { act }, onclick: press }, glyph ? h("i", { class: `glyph ${glyph}` }) : null, h("span", {}, text));
/** A square button with only its glyph, centred. */
const square = (act: string, label: string, press: Press, glyph: Glyph, cls = "sq") =>
  h("button", { type: "button", class: cls, dataset: { act }, attrs: { "aria-label": label }, onclick: press }, h("i", { class: `glyph ${glyph}` }));

export class Ui {
  private homeEl = h("section", { class: "home" });
  private world = h("div", { class: "world" });
  /** The sheet of the quarter: a dialog over the whole window, closed by its ×, its « Fermer », its background or Escape. */
  private sheet = h("div", { class: "sheet", attrs: { role: "dialog", "aria-modal": "true", "aria-label": "Ce que donne le quartier" }, onclick: (e: Event) => this.backdrop(e) });
  private sheetName = h("h1", {});
  private sheetCount = h("p", {});
  private sheetBar = h("i", {});
  private sheetBody = h("div", { class: "body" });
  private closeBtn = square("close", "Fermer", () => this.showSheet(false), "close", "sq shutter");
  /** The title: a touch opens the sheet of the quarter. */
  private pill = h("button", { type: "button", class: "pill", dataset: { act: "sheet" }, attrs: { "aria-expanded": "false" }, onclick: () => this.showSheet(!!this.sheet.hidden) });
  private pillName = h("span", { class: "name" });
  private pillSub = h("span", { class: "sub" });
  private pillCount = h("b", {});
  /** The same sheet, from the full screen. */
  private helpBtn = square("help", "Ce que donne le quartier", () => this.showSheet(!!this.sheet.hidden), "help", "sq big help");
  private side = h("aside", { class: "side" });
  private head = h("div", { class: "head" });
  private homeBtn = button("home", "plain", () => this.leave(), "Menu", "back");
  /** The switch between building and demolition, named after the mode it is in, and its hint. */
  private wreckName = h("span", {});
  private wreckIcon = h("i", {});
  private wreckBtn = h("button", { type: "button", class: "wreck", dataset: { act: "wreck" }, onclick: () => this.toggleWreck() }, this.wreckIcon, this.wreckName, h("i", { class: "switch" }));
  private hint = h("p", { class: "hint" }, "Touche un bâtiment rouge pour en démolir un.");
  private list = h("div", { class: "list" });
  private dock = h("div", { class: "dock" });
  /** The titles of the two parts of the list. */
  private titles = { building: h("h3", {}, "Bâtiments"), decor: h("h3", {}, "Déco") };
  private fills = LEVELS.map((name, i) => h("button", { type: "button", dataset: { act: "fill", level: String(i + 1) }, onclick: () => this.random(i) }, h("span", {}, name), h("small", {})));
  private stopBtn = button("stop", "stop", () => this.stop(), "Stop");
  /** Under the title, centred: « Compléter » to one of the three levels, and its « Stop ». */
  private under = h("div", { class: "under", attrs: { role: "group", "aria-label": "Compléter" } }, ...this.fills, this.stopBtn);
  private fullBtn = square("hide", "Plein écran", () => this.setQuiet(true), "full", "sq big");
  private mini = h("div", { class: "mini" });
  private showBtn = button("show", "plain", () => this.setQuiet(false), "Menus", "less");
  private againBtn = button("again", "plain again", () => this.again(), "Refaire autrement", "dice");
  private stopMini = button("stop", "stop", () => this.stop(), "Stop");
  private cutEl = h("div", { class: "cut", attrs: { role: "alertdialog", "aria-label": "Démolir" } });
  /** The zooms of a phone, far to near. */
  private zooms = h("div", { class: "zooms", attrs: { role: "group", "aria-label": "Zoom" } });
  private toast = h("p", { class: "toast", attrs: { role: "status" } });

  demo: Demo | null = null;
  pick: Choice;
  private homeOn = true;
  /** The home panel shows its configuration. */
  private configuring = false;
  /** Demolition mode: the cards of the built pieces take one down. */
  private wrecking = false;
  /** Full screen: the map alone, with the small button. */
  private quiet = false;
  /** The quarter whose cards are built, and its cards by kind. */
  private cardsOf = -1;
  private cards = new Map<string, HTMLElement>();
  /** The pieces whose pictures the home panel shows, by config. */
  readonly faces = new Map<string, Set<string>>();
  private seen: IntersectionObserver | null = null;
  /** Cards whose picture is being made: whoever waited for it takes it. */
  private blank = new Map<HTMLElement, () => string | null>();
  private cut: Cut | null = null;
  private wait: ReturnType<typeof setTimeout> | undefined;
  /** A finger is on the menus: they are drawn again once its click is heard. */
  private held = false;
  private late = false;

  constructor(private host: HTMLElement, private scene: Pick<DemoScene, "light" | "spotOf" | "steps" | "zoomStep" | "zoomTo">, private act: UiActions, pick: Choice, private definition: Definition) {
    this.pick = pick;
    this.pill.append(h("span", { class: "words" }, this.pillName, this.pillSub), h("i", { class: "glyph help" }));
    this.head.append(this.homeBtn, this.wreckBtn, this.hint);
    this.side.append(this.head, this.list);
    this.sheet.append(
      h("header", {}, h("div", { class: "words" }, this.sheetName, this.sheetCount), this.closeBtn, h("div", { class: "bar" }, this.sheetBar)),
      this.sheetBody, button("done", "shut", () => this.showSheet(false), "Fermer"));
    this.sheet.hidden = true;
    this.dock.append(this.fullBtn);
    this.mini.append(this.showBtn, this.stopMini);
    this.world.append(this.pill, this.under, this.side, this.dock, this.againBtn, this.helpBtn, this.mini, this.zooms, this.cutEl, this.sheet);
    for (const i of scene.steps?.keys() ?? []) this.zooms.append(h("button", { type: "button", class: "sq", attrs: { "aria-label": `Zoom ${i + 1}` }, onclick: () => scene.zoomTo(i) }, String(i + 1)));
    this.world.hidden = true;
    host.append(this.homeEl, this.world, this.toast);
    host.classList.add("home-on");
    host.addEventListener("pointerdown", () => (this.held = true), true);
    host.addEventListener("click", () => this.release(), true);
    for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => this.held && setTimeout(() => this.release(), CLICK));
    addEventListener("keydown", (e) => e.key === "Escape" && (this.closeCut(), this.showSheet(false)));
  }

  private release(): void {
    this.held = false;
    if (this.late) this.draw();
  }

  /** The quarter of the demo is the one shown; a new demo starts with its own menus. */
  use(demo: Demo): void {
    this.closeCut();
    this.demo = demo;
    this.cardsOf = -1;
    this.quiet = false;
    this.wrecking = false;
    this.sync();
    this.seen?.disconnect();
    this.blank.clear();
    this.pick = { ...this.pick, age: this.fit(this.pick.family, this.pick.age) };
    demo.say = (s) => this.say(s);
    this.draw();
    this.act.reframe();
  }

  /** Shows the home panel, or the menus of the quarter. Leaving home stops the pieces that come by themselves and leaves full screen. */
  home(on: boolean): void {
    this.homeOn = on;
    this.configuring = false;
    this.closeCut();
    this.shutSheet();
    this.quiet = false;
    this.wrecking = false;
    if (on) {
      const town = this.demo?.town;
      if (town) this.demo!.stop(town.id);
    }
    this.sync();
    this.host.classList.toggle("home-on", on);
    this.draw();
    this.act.reframe();
  }

  /** Back to the menu by its button: the cards of the quarter and their pictures go. */
  private leave(): void {
    this.home(true);
    this.seen?.disconnect();
    this.blank.clear();
    this.cards.clear();
    this.list.replaceChildren();
    this.cardsOf = -1;
    this.act.left?.();
  }

  /** What the menus cover of the map, px each side: read from the final layout, never from a box that slides. */
  free(): Free {
    if (this.homeOn) return { top: 8, bottom: 8, left: 8, right: 8 };
    return this.quiet
      ? { top: this.againBtn.offsetTop + this.againBtn.offsetHeight + 8, bottom: innerHeight - this.mini.offsetTop + 8, left: 8, right: 8 }
      : { top: this.under.offsetTop + this.under.offsetHeight, bottom: this.dock.offsetHeight, left: this.side.offsetWidth, right: 8 };
  }

  say(s: Say): void {
    this.toast.textContent = s.text;
    this.toast.className = `toast on${s.bad ? " bad" : ""}`;
    clearTimeout(this.wait);
    this.wait = setTimeout(() => (this.toast.className = "toast"), MESSAGE);
  }

  /** A tap on the map: the piece under it (its card opens) or nothing (the card closes). */
  tap(hit: { id: number; unit: Unit } | null): void {
    if (this.homeOn || !this.demo) return;
    if (this.quiet) return;
    if (!hit) return this.closeCut();
    const same = this.cut && this.cut.id === hit.id && this.cut.unit === hit.unit;
    if (same) return;
    this.closeCut();
    const cut: Cut = { id: hit.id, unit: hit.unit, plan: null };
    this.cut = cut;
    if (hit.unit === "heart") return this.drawCut();
    this.scene.light(hit.id, [hit.unit]);
    this.demo.cutPlan(hit.id, hit.unit, (plan) => {
      if (this.cut !== cut) return;
      cut.plan = plan;
      if (plan.ok) this.scene.light(hit.id, plan.units);
      this.drawCut();
    });
    this.drawCut();
  }

  /** Each frame: the button of the zoom one is at. */
  markZoom(): void {
    const { zoomStep: step } = this.scene;
    [...this.zooms.children].forEach((b, i) => b.classList.contains("on") !== (i === step) && (b.classList.toggle("on", i === step), b.setAttribute("aria-pressed", String(i === step))));
  }

  /** Each frame: the card sits beside its piece, never over it: above, else below, else at a side; inside the free area. */
  placeCut(): void {
    const { cut } = this;
    if (!cut || this.homeOn || this.quiet) return;
    const s = this.scene.spotOf(cut.id, cut.unit);
    this.cutEl.hidden = !s;
    if (!s) return;
    const f = this.free(), w = this.cutEl.offsetWidth, hh = this.cutEl.offsetHeight, gap = 8;
    const minX = f.left + gap, maxX = innerWidth - f.right - gap - w, minY = f.top + gap, maxY = innerHeight - f.bottom - gap - hh;
    const cx = clamp(s.x - w / 2, minX, maxX), cy = clamp(s.y - hh / 2, minY, maxY);
    const spots: [number, number][] = [
      [cx, s.top - gap - hh],
      [cx, s.bottom + gap],
      [s.right + gap, cy],
      [s.left - gap - w, cy],
    ];
    const fits = ([x, y]: [number, number]) => x >= minX && x <= maxX && y >= minY && y <= maxY;
    const [x, y] = spots.find(fits) ?? [cx, clamp(s.top - gap - hh, minY, maxY)];
    this.cutEl.style.left = `${x}px`;
    this.cutEl.style.top = `${y}px`;
  }

  draw(): void {
    const { demo } = this;
    if (!demo) return;
    if (this.held) return void (this.late = true);
    this.late = false;
    this.homeEl.hidden = !this.homeOn;
    this.world.hidden = this.homeOn;
    this.faces.clear();
    if (this.homeOn) return void this.homeEl.replaceChildren(this.configuring ? this.configView() : this.homeView(demo));
    this.drawWorld(demo);
  }

  // ---------- the home panel ----------

  private homeView(demo: Demo): HTMLElement {
    const { family, age, ground } = this.pick;
    const faces = h("div", { class: "faces" }, ...FAMILIES.map((f) => h("button", {
      type: "button", class: f.id === family ? "face on" : "face", dataset: { family: f.id }, attrs: { "aria-pressed": String(f.id === family) }, onclick: () => this.set({ family: f.id }),
    }, this.art(this.face(demo, f.id)), h("b", {}, f.name))));
    const ages = h("div", { class: "ages big", attrs: { role: "group", "aria-label": "Âge" } }, ...AGES.map((a) => {
      const b = button("age", a === age ? "on" : "", () => this.set({ age: a }), String(a), undefined, !demo.quarterOf(family, a));
      b.dataset.age = String(a);
      b.setAttribute("aria-label", `Âge ${a}`);
      b.setAttribute("aria-pressed", String(a === age));
      return b;
    }));
    const grounds = h("div", { class: "grounds", attrs: { role: "group", "aria-label": "Terrain" } }, ...GROUNDS.map((g) => h("button", {
      type: "button", class: g.id === ground ? "on" : "", dataset: { ground: g.id }, attrs: { "aria-pressed": String(g.id === ground) }, onclick: () => this.set({ ground: g.id }),
    }, g.name)));
    return h("div", { class: "col" },
      h("div", { class: "brand" }, h("h1", {}, "ZeoIso"), h("p", {}, "Les quartiers")),
      h("h2", {}, "Quel terrain ?"), grounds,
      h("h2", {}, "Quel quartier ?"), faces,
      h("h2", {}, "Quel âge ?"), ages,
      h("div", { class: "go" }, button("create", "main big", () => this.act.create({ ...this.pick }), "Créer le quartier"),
        button("config", "plain", () => this.configure(true), "Configuration", "gear")));
  }

  private configure(on: boolean): void {
    this.configuring = on;
    this.draw();
  }

  /** The configuration: how fine the map is drawn. It is kept, and the page loads again with it. */
  private configView(): HTMLElement {
    const px = (d: Definition) => [innerWidth, innerHeight].map((n) => Math.round(n * drawnRatio(d, devicePixelRatio))).join(" × ");
    const levels = h("div", { class: "levels", attrs: { role: "group", "aria-label": "Définition des images" } }, ...DEFINITIONS.map((d) => {
      const seen = isSeen(d, devicePixelRatio), on = d.id === this.definition.id;
      return h("button", { type: "button", class: on ? "on" : "", disabled: !seen, dataset: { definition: d.id }, attrs: { "aria-pressed": String(on) }, onclick: () => this.define(d) },
        h("b", {}, d.name), h("span", {}, seen ? d.says : "Ton écran ne montrerait pas la différence."), seen ? h("small", {}, `${px(d)} points`) : null);
    }));
    return h("div", { class: "col" }, h("h1", {}, "Configuration"), h("h2", {}, "Définition des images"), levels,
      h("div", { class: "go" }, button("back", "main big", () => this.configure(false), "Retour au menu", "back")));
  }

  private define(d: Definition): void {
    if (d.id === this.definition.id) return;
    this.definition = d;
    this.act.define(d);
    this.draw();
  }

  private set(patch: Partial<Choice>): void {
    const pick = { ...this.pick, ...patch };
    pick.age = this.fit(pick.family, pick.age);
    this.pick = pick;
    this.draw();
  }

  /** The age itself when the family has it there, else the nearest one it has. */
  private fit(family: Family, age: number): number {
    const ok = (a: number) => !!this.demo?.quarterOf(family, a);
    if (!this.demo || ok(age)) return age;
    return AGES.filter(ok).sort((a, b) => Math.abs(a - age) - Math.abs(b - age) || a - b)[0] ?? age;
  }

  /** What tells a family from another at the age chosen: the piece its quarter begins with. An age it does not have shows the one before. */
  private face(demo: Demo, family: Family): string | null {
    for (let { age } = this.pick; age > 0; age--) {
      const def = demo.quarterOf(family, age);
      if (!def) continue;
      const { config } = def.grows!, { target } = demo.firstOf(def, age);
      this.faces.set(config, (this.faces.get(config) ?? new Set()).add(target));
      return kindPicture(config, target, () => this.arrived());
    }
    return null;
  }

  // ---------- one quarter ----------

  private drawWorld(demo: Demo): void {
    const p = demo.town;
    this.world.hidden = !p;
    if (!p) return;
    const built = demo.agesIn(p.build), def = demo.def(p.build), { done, coming, max } = demo.size(p);
    const lucky = demo.lucky(p.id);
    const view = this.age(built);
    if (this.cardsOf !== p.id) this.build(demo, p, def);
    // the title: the name, then the age and the count
    this.pillName.textContent = def.name;
    this.pillSub.replaceChildren(`Âge ${view} · `, this.pillCount);
    this.pillCount.textContent = `${done} / ${max}`;
    this.wreckName.textContent = this.wrecking ? "Démolition" : "Construction";
    this.wreckIcon.className = `glyph ${this.wrecking ? "bin" : "hammer"}`;
    this.wreckBtn.classList.toggle("on", this.wrecking);
    this.wreckBtn.setAttribute("aria-pressed", String(this.wrecking));
    this.hint.hidden = !this.wrecking;
    // the random pieces, or the stop while they come (also in full screen)
    demo.levels(p).forEach((n, i) => {
      const b = this.fills[i];
      b.querySelector("small")!.textContent = String(n);
      b.toggleAttribute("disabled", done + coming >= n);
      b.hidden = lucky > 0;
    });
    this.stopBtn.hidden = this.stopMini.hidden = lucky <= 0;
    // the same quarter once more: when nothing comes any more (its place stays, for the town not to move)
    this.againBtn.toggleAttribute("disabled", lucky > 0 || demo.busy(p.id));
    // the pieces: in building mode, what can be added now (a held one is locked); in demolition mode, the built ones (of any age) and their state
    const wreck = this.wrecking ? new Map<string, Removal>(demo.removals(p.id).map((r) => [r.kind, r])) : null;
    // in full screen the list is not seen: nothing is asked for, the cards stay as they are
    const adds = !wreck && !this.quiet ? new Map<string, Addition>(demo.additions(p.id, view).map((a) => [a.kind, a])) : null;
    for (const k of demo.kinds(p)) {
      const card = this.cards.get(k.id);
      if (!card) continue;
      const n = demo.count(p, k.id), r = wreck?.get(k.id), age = demo.ageOf(p.build, k.id) === view;
      // to take down: a built piece is red (it can come down), locked, or asking; an unbuilt one is grey. To build: locked, or as it is
      const a = adds?.get(k.id), held = (wreck ? r : a)?.state === "held";
      const state = held ? "held" : !wreck ? "" : !r ? "off" : r.state === "ok" ? "red" : r.state;
      card.querySelector(".count")!.textContent = n ? `×${n}` : "";
      for (const c of WRECK) card.classList.toggle(c, c === state);
      if (wreck || adds) {
        card.hidden = wreck ? !r && !age : !a;
        (card as HTMLButtonElement).disabled = wreck ? state !== "red" : held;
        card.querySelector(".why")!.textContent = held ? (r ?? a)?.why ?? "" : "";
      }
      card.setAttribute("aria-disabled", String((card as HTMLButtonElement).disabled));
    }
    for (const part of ["decor", "building"] as const) {
      this.titles[part].hidden = !demo.kinds(p).some((k) => demo.groupOf(k) === part && !this.cards.get(k.id)?.hidden);
    }
    if (!this.sheet.hidden) this.drawSheet();
  }

  /** The age chosen for the quarter: its pieces are of this age only. */
  private age(built: number[]): number {
    return built.includes(this.pick.age) ? this.pick.age : built[0];
  }

  /** The sheet of the quarter: what all its pieces give together. While it is open, nothing behind it can be reached. */
  private showSheet(on: boolean): void {
    this.closeCut();
    this.sheet.hidden = !on;
    this.pill.setAttribute("aria-expanded", String(on));
    this.helpBtn.setAttribute("aria-expanded", String(on));
    for (const el of [this.pill, this.under, this.side, this.dock, this.againBtn, this.helpBtn, this.mini, this.zooms]) el.toggleAttribute("inert", on);
    if (!on) return;
    this.drawSheet();
    this.sheetBody.scrollTop = 0;
    this.closeBtn.focus();
  }

  /** A tap on the empty background of the sheet closes it. */
  private backdrop(e: Event): void {
    if (e.target === this.sheet || e.target === this.sheetBody) this.showSheet(false);
  }

  private drawSheet(): void {
    const { demo } = this, p = demo?.town;
    if (!demo || !p) return;
    const { done, max } = demo.size(p), parts = sheetOf(demo.state, demo.rules, p), left = max - done, at = this.sheetBody.scrollTop;
    const glyph = (name: Glyph) => h("i", { class: `glyph ${name}` });
    // a sum: its icon, its number, and its ages when it has several
    const tile = (x: SheetPart) => h("div", { class: `tile ${x.icon}` }, glyph(x.icon),
      h("b", {}, x.total!.n), h("span", {}, x.total!.unit), h("small", {}, x.rows.length > 1 ? x.rows.map((r) => `${r.name} : ${r.value}`).join(" · ") : x.icon === "worker" ? `${x.rows[0].value} ${x.rows[0].value === "1" ? "métier" : "métiers"}` : x.rows[0].name));
    const line = (r: SheetRow) => h("li", {},
      r.item ? h("img", { attrs: { src: iconUrl(r.item), alt: "" } }) : h("span", { class: "round" }, glyph(r.icon ?? "star")),
      h("div", { class: "what" }, h("b", {}, r.name, (r.times ?? 1) > 1 ? h("em", { class: "times" }, `× ${r.times}`) : null), r.value ? h("span", {}, r.value) : null),
      r.workers ? h("span", { class: "hands", attrs: { role: "img", "aria-label": `${r.workers} travailleur${r.workers > 1 ? "s" : ""}` } }, glyph("worker"), h("b", {}, String(r.workers))) : null);
    const sums = parts.filter((x) => x.total), lists = parts.filter((x) => !x.total);
    this.sheetName.textContent = demo.def(p.build).name;
    this.sheetCount.textContent = left ? `${done} morceaux sur ${max}` : `Complet : ${max} morceaux`;
    this.sheetBar.style.width = `${Math.round(100 * done / max)}%`;
    this.sheetBody.replaceChildren(...[
      sums.length ? h("div", { class: "tiles" }, ...sums.map(tile)) : null,
      ...lists.map((x) => h("section", {}, h("h2", {}, glyph(x.icon), x.title), h("ul", {}, ...x.rows.map(line)))),
      parts.length ? null : h("section", {}, h("p", {}, "Ce quartier ne donne encore rien : ajoute des morceaux.")),
    ].filter((x) => x !== null));
    this.sheetBody.scrollTop = at;
  }

  /** The cards of the pieces: the decorations first, then the buildings, in one list. */
  private build(demo: Demo, p: Placed, def: BuildDef): void {
    this.cardsOf = p.id;
    this.seen?.disconnect();
    this.blank.clear();
    this.cards.clear();
    this.list.replaceChildren(this.titles.decor, this.titles.building);
    // a picture is made when its card comes into sight
    const seen: IntersectionObserver = this.seen = new IntersectionObserver((all) => {
      for (const e of all) {
        if (!e.isIntersecting) continue;
        seen.unobserve(e.target);
        const card = e.target as HTMLElement, k = demo.kinds(p).find((x) => x.id === card.dataset.kind)!;
        this.blank.set(card, () => kindPicture(def.grows!.config, k.target, () => this.arrived()));
      }
      this.arrived();
    }, { rootMargin: "120px" });
    for (const k of demo.kinds(p)) {
      const g = givesOf(demo.state, demo.rules, def, k);
      const card = h("button", { type: "button", class: "piece", dataset: { kind: k.id }, onclick: () => (this.wrecking ? this.wreck(k.id) : this.add(k.id)) },
        this.art(null), h("em", { class: "count" }), h("i", { class: "glyph lock" }),
        h("span", { class: "info" }, h("b", {}, k.name, k.way ? " · gratuit" : k.group ? ` « × ${k.group} »` : ""), g.recipe ? this.recipe(demo.rules, g.recipe) : null,
          ...g.texts.map((t) => h("p", { class: "says" }, t)), h("p", { class: "why" }))) as HTMLElement;
      this.cards.set(k.id, card);
      if (demo.groupOf(k) === "decor") this.titles.building.before(card);
      else this.list.append(card);
      seen.observe(card);
    }
  }

  private add(kind: string): void {
    const p = this.demo?.town;
    if (!p) return;
    this.closeCut();
    this.demo!.add(p.id, kind);
    this.draw();
  }

  /** Demolition mode on or off: the cards of the list change, the map keeps its own menus. */
  private toggleWreck(): void {
    this.wrecking = !this.wrecking;
    this.closeCut();
    this.draw();
  }

  /** A red card: one building of its kind comes down. */
  private wreck(kind: string): void {
    const p = this.demo?.town;
    if (!p || !this.demo) return;
    this.closeCut();
    this.demo.demolishKind(p.id, kind);
    this.draw();
  }

  /** The recipe of a piece as a line of pictures: what goes in, an arrow, what comes out. */
  private recipe(rules: Rules, r: { in: Stack[]; out: Stack[] }): HTMLElement {
    const item = (s: Stack) => h("span", { class: "item" }, h("img", { attrs: { src: iconUrl(s.id), alt: "" } }), s.n > 1 ? h("span", { class: "n" }, String(s.n)) : null);
    const side = (list: Stack[]) => list.flatMap((s, i) => (i ? [h("span", { class: "plus" }, "+"), item(s)] : [item(s)]));
    const words = (list: Stack[]) => list.map((s) => `${s.n} ${nameOf(rules, s.id)}`).join(" + ");
    return h("div", { class: "recipe", attrs: { role: "img", "aria-label": `${words(r.in)} → ${words(r.out)}`.trim() } },
      ...side(r.in), h("span", { class: "arrow" }, "→"), ...side(r.out));
  }

  /** « Petit », « Moyen », « Grand »: the pieces come by themselves up to that level; full screen when there is room left. */
  private random(level: number): void {
    const { demo } = this;
    const p = demo?.town;
    if (!demo || !p) return;
    this.closeCut();
    this.wrecking = false;
    const { done, coming } = demo.size(p), total = demo.levels(p)[level];
    demo.fillTo(p.id, total, this.age(demo.agesIn(p.build)));
    if (done + coming < total) return this.setQuiet(true);
    this.draw();
  }

  private stop(): void {
    const p = this.demo?.town;
    if (!p) return;
    this.demo!.stop(p.id);
    // stopping gives the menus back
    if (this.quiet) return this.setQuiet(false);
    this.draw();
  }

  /** The same pieces, placed another way; the full screen stays. */
  private again(): void {
    const p = this.demo?.town;
    if (p) this.demo!.again(p.id);
  }

  /** Full screen (on) or the menus back: the map is framed again. */
  private setQuiet(on: boolean): void {
    this.quiet = on;
    this.closeCut();
    this.shutSheet();
    this.sync();
    this.draw();
    this.act.reframe();
  }

  private shutSheet(): void {
    this.showSheet(false);
  }

  /** The class the layout reads: the full screen. */
  private sync(): void {
    this.host.classList.toggle("quiet", this.quiet);
  }

  // ---------- the card of a piece to take down ----------

  private closeCut(): void {
    if (this.cut) this.scene.light(this.cut.id, null);
    this.cut = null;
    this.cutEl.hidden = true;
  }

  private drawCut(): void {
    const { cut, demo } = this;
    this.cutEl.hidden = !cut || !demo;
    if (!cut || !demo) return;
    if (cut.unit === "heart") return void this.cutEl.replaceChildren(h("p", {}, "Le cœur du quartier : il reste toujours en place."));
    const { plan } = cut, kids: HTMLElement[] = [h("h2", {}, plan?.name ?? "…")];
    if (plan && !plan.ok) kids.push(h("p", { class: "bad" }, plan.why ?? "Ce morceau ne peut pas partir."));
    else {
      const more = plan?.also ? `, et ${plan.also} ${plan.also > 1 ? "autres" : "autre"}` : "";
      kids.push(button("demolish", "danger", () => plan && this.demolish(cut, plan), `Démolir${more}`, "bin", !plan));
      if (plan?.again) kids.push(h("p", { class: "note" }, "Les voisins seront refaits autour."));
    }
    this.cutEl.replaceChildren(...kids);
  }

  private demolish(cut: Cut, plan: CutPlan): void {
    this.demo?.demolish(cut.id, plan.units);
    this.closeCut();
    this.draw();
  }

  // ---------- helpers ----------

  private art(url: string | null): HTMLElement {
    return h("i", { class: url ? "art" : "art wait", style: url ? { "background-image": `url(${url})` } : {} });
  }

  /** A picture is made: whoever waited for it takes it, and the home panel is drawn again. */
  private arrived(): void {
    for (const [card, picture] of this.blank) {
      const url = picture();
      if (url) this.blank.delete(card), card.querySelector(".art")!.replaceWith(this.art(url));
    }
    if (this.homeOn) this.draw();
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
