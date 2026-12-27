/// <reference lib="dom" />
/** The screens of the demonstrator: the home panel (the quarter, its age, its ground) and, over the map, the menus of the one quarter (a drawer of its pieces, the title, the bottom bar, the full screen) and the card of a piece to take down. They show and ask; main and demo.ts decide. */
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, Placed } from "@iso-engine/game/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { kindPicture } from "../../../../libs/web/gameUi/growPictures.ts";
import { AGES, type CutPlan, type Demo, FAMILIES, type Family, type Say } from "./demo.ts";
import { type Ground, GROUNDS } from "./ground.ts";
import type { DemoScene, Free } from "./scene.ts";

/** What the home panel chose. */
export interface Choice {
  ground: Ground;
  family: Family;
  age: number;
}

export interface UiActions {
  /** A new quarter replaces the one open. */
  create(pick: Choice): void;
  /** The flag of the open quarter is taken in hand (true) or put back (false). */
  flag(on: boolean): void;
  /** The drawer or the full screen changed, or the home panel: the map is framed again. */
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
type Glyph = "undo" | "flag" | "dice" | "bin" | "back" | "full" | "less" | "chevron";

/** Ms a message stays; ms after a finger leaves, for its click to come; pieces of one touch of « +5 ». */
const MESSAGE = 4200, CLICK = 80, SOME = 5;

const button = (act: string, cls: string, press: Press, text: string, glyph?: Glyph, disabled = false) =>
  h("button", { type: "button", class: cls, disabled, dataset: { act }, onclick: press }, glyph ? h("i", { class: `glyph ${glyph}` }) : null, h("span", {}, text));
/** A square button with only its glyph, centred. */
const square = (act: string, label: string, press: Press, glyph: Glyph, cls = "sq") =>
  h("button", { type: "button", class: cls, dataset: { act }, attrs: { "aria-label": label }, onclick: press }, h("i", { class: `glyph ${glyph}` }));

export class Ui {
  private homeEl = h("section", { class: "home" });
  private world = h("div", { class: "world" });
  private pill = h("div", { class: "pill" });
  private pillName = h("span", { class: "name" });
  private pillSub = h("span", { class: "sub" });
  private pillCount = h("b", {});
  private side = h("aside", { class: "side" });
  private head = h("div", { class: "head" });
  private undoBtn = button("undo", "plain", () => this.undo(), "Annuler", "undo");
  private flagBtn = square("flag", "Drapeau", () => this.flagToggle(), "flag");
  /** The stepper of the ages of the quarter: one row, an arrow each side of the age shown. */
  private steps = h("div", { class: "steps", attrs: { role: "group", "aria-label": "Âge" } });
  private list = h("div", { class: "list" });
  private tab = button("drawer", "tab", () => this.toggleDrawer(), "Bâtir", "chevron");
  private dock = h("div", { class: "dock" });
  private bar = h("div", { class: "bar" });
  private row = h("div", { class: "extra" });
  private strip = h("div", { class: "strip" });
  private plus = button("random", "plain", () => this.random(false), `+${SOME}`);
  private fill = button("fill", "plain", () => this.random(true), "Complet");
  private stopBtn = button("stop", "stop", () => this.stop(), "Stop");
  private fullBtn = square("hide", "Plein écran", () => this.setQuiet(true), "full", "sq big");
  private homeBtn = button("home", "plain", () => this.home(true), "Retour", "back");
  private mini = h("div", { class: "mini" });
  private showBtn = button("show", "plain", () => this.setQuiet(false), "Menus", "less");
  private stopMini = button("stop", "stop", () => this.stop(), "Stop");
  private cutEl = h("div", { class: "cut", attrs: { role: "alertdialog", "aria-label": "Démolir" } });
  private toast = h("p", { class: "toast", attrs: { role: "status" } });

  demo: Demo | null = null;
  pick: Choice;
  /** The age shown in the menus of the quarter. */
  private view: number | null = null;
  private homeOn = true;
  /** The drawer is out (true) or shut (false). */
  private open = true;
  /** Full screen: the map alone, with the small button. */
  private quiet = false;
  private flagging = false;
  /** The quarter whose cards are built, and its cards by kind. */
  private cardsOf = -1;
  private cards = new Map<string, HTMLElement>();
  private seen: IntersectionObserver | null = null;
  /** Cards whose picture is being made: whoever waited for it takes it. */
  private blank = new Map<HTMLElement, () => string | null>();
  private cut: Cut | null = null;
  private wait: ReturnType<typeof setTimeout> | undefined;
  /** A finger is on the menus: they are drawn again once its click is heard. */
  private held = false;
  private late = false;

  constructor(private host: HTMLElement, private scene: Pick<DemoScene, "light" | "spotOf">, private act: UiActions, pick: Choice) {
    this.pick = pick;
    this.pill.append(this.pillName, this.pillSub);
    this.head.append(this.undoBtn, this.flagBtn);
    this.side.append(this.head, this.steps, this.list);
    this.strip.append(
      h("div", { class: "pick" }, h("span", { class: "cap" }, h("i", { class: "glyph dice" }), "Au hasard"), h("div", { class: "row" }, this.plus, this.fill, this.stopBtn)),
      this.fullBtn, this.homeBtn);
    this.dock.append(this.bar, this.row, this.strip);
    this.mini.append(this.showBtn, this.stopMini);
    this.world.append(this.pill, this.side, this.tab, this.dock, this.mini, this.cutEl);
    this.world.hidden = true;
    host.append(this.homeEl, this.world, this.toast);
    host.classList.add("home-on");
    host.addEventListener("pointerdown", () => (this.held = true), true);
    host.addEventListener("click", () => this.release(), true);
    for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => this.held && setTimeout(() => this.release(), CLICK));
    addEventListener("keydown", (e) => e.key === "Escape" && this.closeCut());
  }

  private release(): void {
    this.held = false;
    if (this.late) this.draw();
  }

  /** The quarter of the demo is the one shown; a new demo starts with its own menus, drawer out. */
  use(demo: Demo): void {
    this.closeCut();
    this.demo = demo;
    this.view = null;
    this.cardsOf = -1;
    this.flagging = false;
    this.quiet = false;
    this.open = true;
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
    this.closeCut();
    this.quiet = false;
    if (on) {
      if (this.flagging) this.act.flag(false);
      this.flagging = false;
      const town = this.demo?.town;
      if (town) this.demo!.stop(town.id);
    }
    this.sync();
    this.host.classList.toggle("home-on", on);
    this.draw();
    this.act.reframe();
  }

  /** What the menus cover of the map, px each side: read from the final layout, never from a box that slides. */
  free(): Free {
    if (this.homeOn) return { top: 8, bottom: 8, left: 8, right: 8 };
    if (this.quiet) return { top: 8, bottom: innerHeight - this.mini.offsetTop + 8, left: 8, right: 8 };
    return {
      top: this.pill.offsetTop + this.pill.offsetHeight,
      bottom: this.dock.offsetHeight,
      left: this.open ? this.side.offsetWidth : 8,
      right: 8,
    };
  }

  say(s: Say): void {
    this.toast.textContent = s.text;
    this.toast.className = `toast on${s.bad ? " bad" : ""}`;
    clearTimeout(this.wait);
    this.wait = setTimeout(() => (this.toast.className = "toast"), MESSAGE);
  }

  /** Put back (or taken, once the flag is in hand) by main. */
  flagged(on: boolean): void {
    this.flagging = on;
    this.draw();
  }

  /** A tap on the map: the piece under it (its card opens) or nothing (the card closes). */
  tap(hit: { id: number; unit: Unit } | null): void {
    if (this.quiet || this.homeOn || !this.demo) return;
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
    if (this.homeOn) return void this.homeEl.replaceChildren(this.homeView(demo));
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
      h("h1", {}, "Les quartiers"),
      h("h2", {}, "Quel quartier ?"), faces,
      h("h2", {}, "Quel âge ?"), ages,
      h("h2", {}, "Quel terrain ?"), grounds,
      h("div", { class: "go" }, button("create", "main big", () => this.act.create({ ...this.pick }), "Créer le quartier")));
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
      if (def) return kindPicture(def.grows!.config, demo.firstOf(def, age).target, () => this.arrived());
    }
    return null;
  }

  // ---------- one quarter ----------

  private drawWorld(demo: Demo): void {
    const p = demo.town;
    this.world.hidden = !p;
    if (!p) return;
    const built = demo.agesIn(p.build), def = demo.def(p.build), { done, coming, max } = demo.size(p);
    const full = done + coming >= max, lucky = demo.lucky(p.id);
    if (this.view === null || !built.includes(this.view)) this.view = built.includes(this.pick.age) ? this.pick.age : built[0];
    const { view } = this;
    if (this.cardsOf !== p.id) this.build(demo, p, def);
    // the title: the name, then the count, with the age only when there is one
    this.pillName.textContent = def.name;
    this.pillSub.replaceChildren(...(built.length === 1 ? [`Âge ${built[0]} · `] : []), this.pillCount);
    this.pillCount.textContent = `${done} / ${max}`;
    this.tab.setAttribute("aria-expanded", String(this.open));
    (this.undoBtn as HTMLButtonElement).disabled = !demo.canUndo(p.id);
    // the ages of the quarter (newest first), as a stepper, when there are several: older on the left, newer on the right
    const at = built.indexOf(view);
    this.steps.hidden = built.length < 2;
    const older = square("older", "Âge plus ancien", () => this.pickAge(built[at + 1]), "chevron");
    const newer = square("newer", "Âge plus récent", () => this.pickAge(built[at - 1]), "chevron", "sq flip");
    older.disabled = at >= built.length - 1;
    newer.disabled = at <= 0;
    this.steps.replaceChildren(older, h("span", { class: "lbl" }, `Âge ${view}`), newer);
    // the flag: a line, and its buttons
    this.flagBtn.classList.toggle("on", this.flagging);
    this.bar.hidden = !this.flagging;
    this.bar.replaceChildren(
      h("p", {}, "Touche la carte : le quartier poussera de ce côté."),
      h("div", { class: "row" },
        button("cancel", "plain", () => this.setFlag(false), "Annuler"),
        p.grow!.flag ? button("unflag", "plain", () => (demo.flag(p.id, null), this.setFlag(false)), "Enlever") : null));
    // the bottom bar: the random pieces, or the stop while they come (also in full screen)
    this.plus.toggleAttribute("disabled", full);
    this.fill.toggleAttribute("disabled", full);
    this.plus.hidden = this.fill.hidden = lucky > 0;
    this.stopBtn.hidden = this.stopMini.hidden = lucky <= 0;
    // the pieces: shown by age, dimmed when there is no room
    for (const k of demo.kinds(p)) {
      const card = this.cards.get(k.id);
      if (!card) continue;
      const n = demo.count(p, k.id), none = demo.noRoom(p.id, k.id);
      card.querySelector(".count")!.textContent = n ? `×${n}` : "";
      card.classList.toggle("none", none);
      (card as HTMLButtonElement).disabled = full;
      card.hidden = view !== null && demo.ageOf(p.build, k.id) !== view;
    }
    this.row.hidden = ![...this.row.children].some((c) => !(c as HTMLElement).hidden);
  }

  /** The cards of the pieces: main ones in the drawer's list, extra ones in the trades row. */
  private build(demo: Demo, p: Placed, def: BuildDef): void {
    this.cardsOf = p.id;
    this.seen?.disconnect();
    this.blank.clear();
    this.cards.clear();
    this.list.replaceChildren();
    this.row.replaceChildren();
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
      const card = h("button", { type: "button", class: "piece", dataset: { kind: k.id }, onclick: () => this.add(k.id) },
        this.art(null), h("em", { class: "count" }), h("em", { class: "note" }, "Pas de place"), h("b", {}, k.name)) as HTMLElement;
      this.cards.set(k.id, card);
      (demo.groupOf(p, k) === "main" ? this.list : this.row).append(card);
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

  private undo(): void {
    const p = this.demo?.town;
    if (!p) return;
    this.closeCut();
    this.demo!.undo(p.id);
    this.draw();
  }

  /** « +5 » or « Complet »: the pieces come by themselves; full screen when there is room left. */
  private random(all: boolean): void {
    const { demo } = this;
    const p = demo?.town;
    if (!demo || !p) return;
    this.closeCut();
    const { done, coming, max } = demo.size(p);
    const room = done + coming < max;
    demo.random(p.id, all ? max - done - coming : SOME, this.view ?? undefined);
    if (room) return this.setQuiet(true);
    this.draw();
  }

  private stop(): void {
    const p = this.demo?.town;
    if (!p) return;
    this.demo!.stop(p.id);
    this.draw();
  }

  private pickAge(age: number): void {
    this.view = age;
    this.closeCut();
    this.draw();
  }

  private flagToggle(): void {
    this.closeCut();
    this.setFlag(!this.flagging);
  }

  private setFlag(on: boolean): void {
    this.flagging = on;
    this.act.flag(on);
    this.draw();
  }

  /** The drawer slides shut or out; the map is framed again. */
  private toggleDrawer(): void {
    this.open = !this.open;
    this.sync();
    this.draw();
    this.act.reframe();
  }

  /** Full screen (on) or the menus back: the map is framed again. */
  private setQuiet(on: boolean): void {
    this.quiet = on;
    this.closeCut();
    if (on && this.flagging) this.setFlag(false);
    this.sync();
    this.draw();
    this.act.reframe();
  }

  /** The classes the layout reads: the drawer shut or out, the full screen. */
  private sync(): void {
    this.host.classList.toggle("shut", !this.open);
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
