/// <reference lib="dom" />
/**
 * What lies over « Les Mauvais Coups » while it is played (CITY.md, fourth pass): at the top the rank and its bar, the lives;
 * under it the bag, the law and the notebook; over the town few small still signs, the value and the danger of the one that is
 * near or followed only, and the gauge of who looks; short news; act, dash and run; the dial of a lock; the three powers to
 * pick one of, which tell a new rank; the notebook.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { points } from "../ending.ts";
import { third } from "../shared/third.ts";
import { type Heist, isHunter, JOB_IDS, type JobId, jobOf, JOBS, MOODS, N, POWERS, type PowerId, RANKS } from "./heist.ts";
import { disguised, TINTS } from "./view.ts";
import { signEl } from "../shared/signs.ts";
import { announce, itemBadge } from "../items/view.ts";

type Seen = (x: number, y: number, z: number) => [number, number];
const EDGE = { side: 30, top: 136, bottom: 210 };
/** How red the edge of the screen is, by step of the tension. */
const REDS = [0, 0.3, 0.55, 0.85], MARKS = { stare: "❓", shout: "📣", fetch: "🏃" };
/** A power as a thing of the games: the same badge and words as everywhere. */
const thing = (id: PowerId) => ({ kind: id === "decoy" || id === "smoke" ? "tool" as const : "bonus" as const, name: POWERS[id].name, says: POWERS[id].says });
/** Seconds a news lasts; ms before a card of power may be tapped. */
const NEWS = 2, SURE = 350;
/** Signs over the town at once, and of pockets among them; tiles from which a thing is near (its value is shown), and a house is taken apart. */
const ON = 8, POCKETS = 3, NEAR = 2.8, APART = 7;
/** The colour of a danger, 0 to 3; where the notebook is kept. */
const DANGER = ["#46c46a", "#ffd23c", "#ff9a2e", "#ff4a3a"], KEPT = "zeo-city-carnet";
type Spot = { x: number; y: number };
/** What the panel asks of its host. `rest`: no finger nor key is held any more; `done`: what a press did is heard and shown. */
export interface PanelActs { press(on: boolean): void; leads(down: PointerEvent, el: HTMLElement): void; rest(): void; done(): void; dash(): void }

/** Elements made once and used again, picture after picture. */
class Pool {
  private els: HTMLElement[] = [];
  private n = 0;
  constructor(readonly host: HTMLElement, private make: () => HTMLElement) {}
  start(): void {
    this.n = 0;
  }
  next(look: string): HTMLElement {
    let el = this.els[this.n];
    if (!el) this.host.append(el = this.els[this.n] = this.make());
    this.n++, el.hidden = false;
    if (el.className !== look) el.className = look;
    return el;
  }
  end(): void {
    for (let i = this.n; i < this.els.length; i++) this.els[i].hidden = true;
  }
}
const say = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};
const place = (el: HTMLElement, x: number, y: number) => el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;

export class CityPanel {
  private rankName = h("b", {});
  private money = h("b", {});
  private next = h("small", {});
  private fill = h("i", { class: "fill" });
  private bank = h("div", { class: "city-bank" }, this.fill, h("span", {}, this.rankName, this.money), this.next);
  private lives = h("div", { class: "city-lives", attrs: { role: "img" } });
  private carried = h("b", {});
  private times = h("span", { class: "times" });
  private weight = h("i", {});
  private risk = h("small", { class: "risk" });
  private bag = h("div", { class: "city-bag" }, h("span", {}, "🎒 ", this.carried, this.times), h("span", { class: "weight" }, this.weight), this.risk);
  private law = h("div", { class: "law", attrs: { role: "img" } }, ...Array.from({ length: 5 }, () => h("i", { class: "kepi" })));
  private tools = h("small", {});
  private notes = h("button", { type: "button", class: "city-notes", attrs: { "aria-label": "Le carnet" }, onclick: () => this.reads(true) }, h("span", {}, "📓"), this.tools);
  private eye = h("button", { type: "button", class: "city-eye", attrs: { "aria-label": "Zones de vue", "aria-pressed": "true" }, onclick: () => this.sees() }, "👁️");
  private under = h("div", { class: "city-under" }, this.bag, this.law, h("div", { class: "tools" }, this.eye, this.notes));
  private gauge = h("div", { class: "city-tension", attrs: { role: "meter", "aria-valuemin": "0", "aria-valuemax": "3" } }, h("i", {}), h("i", {}), h("i", {}));
  private paid = h("small", {});
  private quarter = h("div", { class: "city-quarter" }, this.lives, this.gauge, this.paid);
  private edges = h("div", { class: "city-edge", attrs: { "aria-hidden": "true" } });
  private news = h("p", { class: "city-news", attrs: { role: "status" } });
  private cover = h("p", { class: "city-cover", hidden: true });
  private pops = h("div", { class: "city-pops", attrs: { "aria-hidden": "true" } });
  private sign = h("span", { class: "tool" });
  private word = h("small", {});
  private act = h("button", { type: "button", class: "blow city-act" }, this.sign, this.word);
  private dashes = h("b", {});
  private dash = h("button", { type: "button", class: "blow city-dash", attrs: { "aria-label": "Bondir" } }, h("span", { class: "tool" }, "💨"), h("small", {}, "Bond"), this.dashes);
  private run = h("button", { type: "button", class: "blow city-run" }, h("span", { class: "tool" }, "🚶"), h("small", {}, "Au pas"));
  private marks = h("div", { class: "city-marks" });
  private chips = new Pool(this.marks, () => h("div", {}, h("span", {}), h("b", {})));
  private gauges = new Pool(this.marks, () => h("div", {}, h("span", {}), h("i", {}, h("i", {}))));
  private pins = h("div", { class: "pins watchers city-pins" });
  private arrows = new Pool(this.pins, () => h("div", {}, h("div", { class: "face" }), h("i", { class: "tip" })));
  private needle = h("i", { class: "needle" });
  private green = h("div", { class: "dial" });
  private hits = h("p", { class: "hits" });
  private quit = h("button", { type: "button", class: "quit" }, "✕ Laisser");
  private lock = h("div", { class: "city-lock", hidden: true }, h("p", {}, "Touche quand l’aiguille est dans le vert"), h("div", { class: "round" }, this.green, this.needle, h("span", {}, "🔓")), this.hits, this.quit);
  private title = h("h1", {});
  private told = h("div", { class: "told" });
  private cards = h("div", { class: "cards" });
  private choice = h("div", { class: "city-choice", hidden: true, attrs: { role: "dialog", "aria-label": "Choisis un pouvoir" } }, this.title, this.told, h("p", {}, "Choisis un pouvoir."), this.cards);
  private sheet = h("section", { class: "sheet rises", attrs: { role: "dialog", "aria-label": "Le carnet" } });
  private book = h("div", { class: "veil city-book", hidden: true, onclick: (e: Event) => e.target === this.book && this.reads(false) }, this.sheet);
  readonly el = h("div", { class: "city-hud", hidden: true }, this.edges, this.marks, this.pins, this.under, this.pops, h("div", { class: "body" }, this.news, this.cover), this.dash, this.run, this.act, this.lock, this.choice, this.book);
  /** For the line at the top. */
  readonly top = [this.bank, this.quarter];
  set hidden(on: boolean) {
    for (const el of [this.el, ...this.top]) el.hidden = on;
  }
  /** Played in 3D: the button turns the view too. */
  third = false;
  private heist: Heist | null = null;
  private button = "";
  private offered: Heist["choice"] = null;
  private offeredAt = 0;
  private until = 0;
  /** The highest rank already told. */
  private ranked = 1;
  private kept = { lives: "" };

  constructor(private acts: PanelActs) {
    this.act.addEventListener("pointerdown", (e) => this.third ? acts.leads(e, this.act) : acts.press(true));
    for (const off of ["pointerup", "pointercancel", "pointerleave"]) this.act.addEventListener(off, () => this.third || acts.press(false));
    this.run.addEventListener("pointerdown", () => this.heist?.toggleRun());
    this.dash.addEventListener("pointerdown", () => acts.dash());
    // (a tap anywhere on the dial is the press)
    this.lock.addEventListener("pointerdown", (e) => (e.preventDefault(), e.target !== this.quit && (acts.press(true), acts.press(false))));
    this.quit.addEventListener("pointerdown", () => this.heist && (this.heist.lock = null, this.lock.hidden = true));
    this.hidden = true;
  }
  open(heist: Heist): void {
    this.heist = heist, this.button = "", this.offered = null, this.kept = { lives: "" }, this.until = 0, this.ranked = heist.rank;
    this.recalls(heist), this.eyes(heist);
    this.cover.hidden = true, this.news.textContent = "", this.lock.hidden = this.choice.hidden = this.book.hidden = true, heist.reading = false, this.pops.replaceChildren();
    for (const p of [this.chips, this.gauges, this.arrows]) p.start(), p.end();
    this.show(heist);
  }

  // ---- the notebook

  /** The zones of sight, all of them, on or off. */
  sees(): void {
    const c = this.heist;
    if (!c) return;
    c.cones = !c.cones, this.keeps(c), this.eyes(c);
    this.news.textContent = c.cones ? "👁️ Zones de vue affichées" : "Zones de vue masquées", this.until = performance.now() + NEWS * 1000;
  }
  private eyes(c: Heist): void {
    this.eye.classList.toggle("off", !c.cones), this.eye.setAttribute("aria-pressed", String(c.cones));
  }
  /** The choices kept from before. */
  private recalls(c: Heist): void {
    try {
      const { hidden = [], follow = null, cones = true } = JSON.parse(localStorage.getItem(KEPT) ?? "{}");
      c.cones = cones !== false;
      c.hidden = new Set((hidden as JobId[]).filter((id) => JOBS[id])), c.follow = JOBS[follow as JobId] ? follow : null;
    } catch { /* nothing kept */ }
  }
  private keeps(c: Heist): void {
    try {
      localStorage.setItem(KEPT, JSON.stringify({ hidden: [...c.hidden], follow: c.follow, cones: c.cones }));
    } catch { /* kept for this night only */ }
  }
  get reading(): boolean {
    return !this.book.hidden;
  }
  /** Opens or closes the notebook: the town waits while it is read. */
  reads(on: boolean): void {
    const c = this.heist;
    if (!c || c.over || on && (c.choice || c.lock) || on === this.reading) return;
    c.reading = on, this.book.hidden = !on;
    if (on) this.acts.press(false), this.acts.rest(), this.writes(c), this.sheet.scrollTop = 0;
    else this.acts.done();
  }
  private writes(c: Heist): void {
    const again = () => (this.keeps(c), this.writes(c));
    const job = (id: JobId) => {
      const j = JOBS[id], shown = !c.hidden.has(id), followed = c.follow === id;
      return h("li", {},
        h("button", { type: "button", class: `switch${shown ? " on" : ""}`, attrs: { "aria-pressed": String(shown) }, onclick: () => (shown ? (c.hidden.add(id), followed && (c.follow = null)) : c.hidden.delete(id), again()) },
          h("i", {}, j.icon), h("span", {}, h("b", {}, j.name), h("small", {}, `Paie ${j.pays} · ${j.risk}`)), h("i", {})),
        h("button", { type: "button", class: `follow${followed ? " on" : ""}`, attrs: { "aria-pressed": String(followed) }, onclick: () => (c.follow = followed ? null : id, followed || c.hidden.delete(id), again()) }, followed ? "➜ Suivi" : "Suivre"));
    };
    const next = RANKS[c.rank], powers = [...new Set(c.powers)].map((id) => h("li", {}, itemBadge(thing(id)), h("span", {}, h("b", {}, POWERS[id].name, c.has(id) > 1 ? ` ${c.has(id)}` : ""), c.opened.has(id) ? h("small", {}, `Grâce à : ${c.opened.get(id)}`) : null)));
    this.sheet.replaceChildren(
      h("div", { class: "head" }, h("h1", {}, "Carnet"), h("small", {}, `Rang ${c.rank} · ${RANKS[c.rank - 1].name}`)),
      h("ul", { class: "city-jobs" }, ...JOB_IDS.filter((id) => JOBS[id].rank <= c.rank).map(job)),
      h("h2", {}, "Défis"),
      h("ul", { class: "city-dares" }, ...c.dares.map((d) => h("li", { class: d.done ? "done" : "" }, h("span", {}, d.says), h("b", {}, d.done ? "★" : d.need > 1 ? `${Math.floor(d.have * 10) / 10}/${d.need}`.replace(/\./g, ",") : "☆")))),
      ...(powers.length ? [h("h2", {}, "Tes pouvoirs"), h("ul", { class: "city-adds city-had" }, ...powers)] : []),
      ...(next ? [h("h2", {}, `Ensuite : ${next.name}`), h("ul", { class: "city-adds" }, ...next.adds.map((a) => h("li", {}, h("i", {}, signEl(a.name) ?? a.icon), h("span", {}, h("b", {}, a.name), h("small", {}, a.says)))))] : []),
      h("button", { type: "button", class: "main go", onclick: () => this.reads(false) }, "Reprendre"));
  }

  /** The power of that rank, by a key. */
  key(n: number): void {
    const c = this.heist?.choice?.[n];
    if (c) this.picks(c.id);
  }
  private picks(id: PowerId): void {
    if (performance.now() - this.offeredAt < SURE || !this.heist?.pick(id)) return;
    announce(this.el, thing(id));
    this.choice.hidden = true, this.offered = null, this.acts.done();
  }

  show(c: Heist, seen?: Seen): void {
    this.heist = c;
    const now = performance.now();
    this.says(c, now, seen);
    this.climbs(c);
    const left = Math.max(0, c.lives - c.arrests), lives = "❤".repeat(left) + "♡".repeat(c.arrests);
    if (lives !== this.kept.lives) this.kept.lives = lives, this.lives.textContent = lives, this.lives.setAttribute("aria-label", `${left} vies`);
    say(this.carried, points(c.carried)), say(this.times, c.combo > 1 ? `×${String(c.combo).replace(".", ",")}` : "");
    this.weight.style.width = `${c.load * 100}%`, this.bag.classList.toggle("heavy", c.load >= 0.7), this.bag.classList.toggle("loaded", c.carried > 0);
    say(this.risk, c.atRisk ? `Arrêté : −${points(c.atRisk)}` : ""), this.bag.classList.toggle("hunted", c.atRisk > 0 && c.wanted > 0);
    say(this.tools, `${c.smoke ? `🌫️${c.smoke}` : ""}${c.has("sling") ? ` 🪨${c.stones}` : ""}`);
    this.law.hidden = !c.wanted, this.law.classList.toggle("searched", c.searched), this.law.setAttribute("aria-label", `Recherché : ${c.wanted} sur 5`);
    [...this.law.children].forEach((k, i) => k.classList.toggle("on", i < c.wanted));
    this.covers(c);
    this.strains(c);
    this.buttons(c);
    this.dial(c);
    this.offers(c);
    this.overlay(c, seen);
  }

  /** The rank, its bar to the next, and what that one opens. */
  private climbs(c: Heist): void {
    const at = (k: number) => Math.round(N.steps[k] * c.goalMoney / 10) * 10, top = c.rank === RANKS.length;
    const from = c.rank > 1 ? at(c.rank - 2) : 0, to = top ? c.goalMoney : at(c.rank - 1);
    say(this.rankName, `${c.rank} · ${RANKS[c.rank - 1].name}`);
    say(this.money, c.vaultOpen ? "Coffre ouvert !" : `${points(c.banked)} / ${points(to)}`);
    say(this.next, c.vaultOpen ? "Rapporte le magot à une planque" : top ? "Barre pleine : le grand coffre s’ouvre" : `Ensuite ${RANKS[c.rank].adds.map((a) => `${a.icon} ${a.name}`).join(" · ")}`);
    this.fill.style.width = `${Math.max(0, Math.min(1, (c.banked - from) / (to - from))) * 100}%`, this.bank.classList.toggle("open", c.vaultOpen);
  }

  /** The news, one at a time, and the money that pops over the hero. */
  private says(c: Heist, now: number, seen?: Seen): void {
    for (const m of c.messages) {
      if (m.startsWith("+")) this.pop(c.combo > 1.5 ? "take hot" : "take", m, seen?.(c.hero.x, c.hero.y, c.hero.z + 1));
      else this.news.textContent = m, this.until = now + NEWS * 1000;
    }
    if (this.news.textContent && now > this.until) this.news.textContent = "";
  }
  private pop(look: string, big: string, at?: [number, number]): void {
    const el = h("div", { class: look }, h("b", {}, big));
    if (at) el.style.left = `${Math.max(50, Math.min(innerWidth - 50, at[0]))}px`, el.style.top = `${Math.max(150, Math.min(innerHeight - 200, at[1]))}px`;
    this.pops.append(el), el.addEventListener("animationend", (e) => e.target === el && el.remove());
    while (this.pops.children.length > 2) this.pops.firstElementChild!.remove();
  }

  /** Lost in the crowd, or noticed in it. */
  private covers(c: Heist): void {
    const { hero } = c;
    let n = 0;
    if (c.rank > 1 && !hero.covered && hero.commotion > 0) for (const a of c.actors) if (a.kind === "walker" && !a.rich && a.state !== "down" && Math.hypot(a.x - hero.x, a.y - hero.y) < N.cover.reach * c.scale) n++;
    const noticed = n >= N.cover.need;
    this.cover.hidden = !!c.over || !hero.covered && !noticed, this.cover.classList.toggle("noticed", noticed);
    say(this.cover, noticed ? "📢 On te remarque" : "👥 Couvert");
  }

  /** The tension: its three marks with the rank, what takes pay more, the red edge. */
  private strains(c: Heist): void {
    const { mood } = c;
    if (this.gauge.dataset.mood !== String(mood)) {
      this.gauge.dataset.mood = String(mood), this.gauge.setAttribute("aria-valuenow", String(mood)), this.gauge.setAttribute("aria-label", `Tension : ${MOODS[mood].name}`);
      say(this.paid, mood ? `×${String(c.pays).replace(".", ",")}` : ""), this.edges.style.opacity = String(REDS[mood]);
    }
    // (the one being filled shows how far the next step is)
    const from = mood ? N.steps4[mood - 1] : 0, part = mood < 3 ? Math.max(0, Math.min(1, (c.tension - from) / (N.steps4[mood] - from))) : 1;
    [...this.gauge.children].forEach((el, i) => (el as HTMLElement).style.setProperty("--part", `${(i < mood ? 1 : i === mood ? part : 0) * 100}%`));
  }

  private buttons(c: Heist): void {
    const { button } = c, now = `${button.does} ${button.icon} ${button.label}`;
    if (now !== this.button) this.button = now, this.sign.textContent = button.icon, this.word.textContent = button.label, this.act.setAttribute("aria-label", button.label), this.act.dataset.does = button.does;
    this.act.classList.toggle("idle", this.third ? !third.action?.can() : !button.can);
    this.act.style.setProperty("--done", `${button.progress * 360}deg`), this.act.classList.toggle("busy-ring", button.progress > 0);
    const charge = c.dashWait > 0 ? 1 - c.dashWait / N.dash.rest : 1;
    this.dash.style.setProperty("--done", `${charge * 360}deg`), this.dash.classList.toggle("spent", c.dashes < 1);
    say(this.dashes, c.has("dash") ? String(c.dashes) : "");
    const runs = c.hero.running;
    if (this.run.classList.contains("on") !== runs) {
      this.run.classList.toggle("on", runs), this.run.setAttribute("aria-pressed", String(runs));
      this.run.firstElementChild!.textContent = runs ? "🏃" : "🚶", this.run.lastElementChild!.textContent = runs ? "Tu cours" : "Au pas";
    }
  }

  private dial(c: Heist): void {
    const l = c.over ? null : c.lock;
    // (the finger that walked lets go: walking would leave the lock)
    if (l && this.lock.hidden) this.acts.rest();
    this.lock.hidden = !l;
    if (!l) return;
    this.green.style.setProperty("--at", `${l.at * 360}deg`), this.green.style.setProperty("--wide", `${l.width * 360}deg`);
    this.needle.style.transform = `rotate(${l.needle * 360}deg)`;
    const inside = (l.needle - l.at + 1) % 1 <= l.width;
    this.lock.classList.toggle("in", inside);
    say(this.hits, "●".repeat(l.hits) + "○".repeat(l.need - l.hits));
    if (c.events.includes("miss")) this.lock.classList.remove("missed"), void this.lock.offsetWidth, this.lock.classList.add("missed");
  }

  private offers(c: Heist): void {
    if (c.choice === this.offered) return;
    this.offered = c.choice, this.choice.hidden = !c.choice;
    if (!c.choice) return;
    this.offeredAt = performance.now(), this.acts.press(false), this.acts.rest();
    // (a new rank is told here, once)
    const fresh = RANKS.slice(this.ranked, c.rank).flatMap((r) => r.adds);
    say(this.title, fresh.length ? `Rang ${c.rank} : ${RANKS[c.rank - 1].name}` : "Nouveau pouvoir");
    this.told.replaceChildren(...fresh.map((a) => h("p", {}, h("i", {}, signEl(a.name) ?? a.icon), h("b", {}, a.name), h("small", {}, a.says))));
    this.ranked = c.rank;
    this.cards.replaceChildren(...c.choice.map((p) => h("button", { type: "button", onclick: () => this.picks(p.id) },
      itemBadge(thing(p.id)), h("span", {}, h("b", {}, p.name, p.have ? ` ${p.have + 1}` : ""), h("small", {}, p.says), p.by ? h("small", { class: "thanks" }, `Grâce à : ${p.by}`) : null))));
  }

  /** Over the town: the signs, the gauges of who looks, and at the edges what is off the screen. */
  private overlay(c: Heist, seen?: Seen): void {
    for (const p of [this.chips, this.gauges, this.arrows]) p.start();
    if (seen && !c.over && !c.choice && !this.reading) this.values(c, seen), this.watchers(c, seen);
    for (const p of [this.chips, this.gauges, this.arrows]) p.end();
  }
  private inside(x: number, y: number): boolean {
    return x >= 0 && x <= innerWidth && y >= 100 && y <= innerHeight - 40;
  }
  private edge(x: number, y: number): [number, number] {
    return [Math.max(EDGE.side, Math.min(innerWidth - EDGE.side, x)), Math.max(Math.min(EDGE.top, innerHeight * 0.3), Math.min(innerHeight - Math.min(EDGE.bottom, innerHeight * 0.3), y))];
  }
  private chip(look: string, x: number, y: number, icon: string, text: string, tint: string): void {
    const el = this.chips.next(look);
    say(el.children[0], icon), say(el.children[1], text), el.style.setProperty("--own", tint), place(el, x, y);
  }
  /** Small still signs, few of them; the name, the value and the danger only of the one near, and of the one followed. */
  private values(c: Heist, seen: Seen): void {
    const { hero } = c, far = (p: Spot) => Math.hypot(p.x - hero.x, p.y - hero.y) / c.scale;
    const goal = (p: Spot) => p.x === c.goal.x && p.y === c.goal.y;
    const targets = c.targets.filter((t) => t.ready && !c.hidden.has(jobOf(t)) && (t.kind !== "vault" || c.rank >= JOBS.vault.rank));
    const marks = c.actors.filter((a) => a.purse > 0 && a.state !== "down" && !c.hidden.has(a.rich ? "crowd" : "pocket"));
    const nearest = <T extends Spot>(all: T[], reach: number): T | undefined => all.filter((p) => far(p) < reach).sort((a, b) => far(a) - far(b))[0];
    // the one near (a thing before a pocket), and the one followed
    const thing = nearest(targets, NEAR), mark = thing ? undefined : nearest(marks, NEAR);
    const followed = c.follow ? targets.find(goal) ?? marks.find(goal) : undefined;
    const detail = new Set<Spot>([thing, mark, followed].filter((p) => !!p) as Spot[]);
    const signs: { d: number; draw: () => void }[] = [];
    const sign = (p: Spot, z: number, d: number, look: string, icon: string, text: string, tint: string) => {
      const [x, y] = seen(p.x, p.y, z);
      if (this.inside(x, y)) signs.push({ d, draw: () => this.chip(`city-chip ${look}`, x, y, icon, text, tint) });
    };
    // a house seen from afar is one sign, not its parts
    const apart = new Set(c.sites.filter((s) => far(s) < APART || targets.some((t) => t.site === s.id && (goal(t) || detail.has(t)))).map((s) => s.id));
    for (const s of c.sites) if (!apart.has(s.id) && targets.some((t) => t.site === s.id)) sign(s, c.people.ground(s.x, s.y) + 1.4, far(s), "small", "🏠", "", TINTS.burgle);
    for (const t of targets) {
      if (t.site >= 0 && !apart.has(t.site)) continue;
      const full = c.weight + t.weight > c.bag + 0.01, icon = t.someone ? `${t.icon}💡` : t.icon;
      if (detail.has(t)) {
        const text = full ? "Sac plein" : t.kind === "burn" ? "Attire la garde" : `${t.name.replace(/^La |^Le /, "")} ${points(t.value)}${t.danger ? ` ${"▲".repeat(t.danger)}` : ""}`;
        sign(t, t.z + 0.95, -1, "near", icon, text, t.value ? DANGER[t.danger] : TINTS[t.kind]);
      } else sign(t, t.z + 0.95, goal(t) ? 0 : far(t), `small${full ? " dim" : ""}${t.kind === "vault" && !c.vaultOpen ? " dim" : ""}`, icon, "", TINTS[t.kind]);
    }
    let pockets = 0;
    for (const a of [...marks].sort((p, q) => far(p) - far(q))) {
      const z = a.z + (a.rich ? 1.45 : 1.05);
      if (detail.has(a)) sign(a, z, -1, "near", a.rich ? "🎩" : "👛", a.rich ? `Un riche ${points(a.purse)} ▲▲▲` : points(a.purse), a.rich ? "#ffd23c" : "#8fd8ff");
      else if (a.rich) sign(a, z, far(a), "small", "🎩", "", "#ffd23c");
      else if (far(a) < 6 && pockets++ < POCKETS) sign(a, z, far(a) + 20, "small pocket", "👛", "", "#8fd8ff");
    }
    // where to put away, once there is something on one
    if (c.carried > 0 || hero.carries) for (const s of [...c.stashes].sort((a, b) => far(a) - far(b)).slice(0, 2)) sign(s, c.people.ground(s.x, s.y) + 1.9, goal(s) ? -0.5 : far(s), "small", "🚩", "", "#46c46a");
    for (const s of signs.sort((a, b) => a.d - b.d).slice(0, ON)) s.draw();
  }
  private watchers(c: Heist, seen: Seen): void {
    const { hero } = c, arrow = (x: number, y: number, sign: string, color: string, first = false) => {
      const [px, py] = this.edge(x, y), el = this.arrows.next(`pin${first ? " first" : ""}`), [face, tip] = el.children as unknown as HTMLElement[], turn = Math.atan2(y - py, x - px);
      say(face, sign), face.style.transform = sign === "➜" ? `translate(-50%, -50%) rotate(${turn}rad)` : "";
      el.style.setProperty("--own", color), place(el, px, py), tip.style.transform = `rotate(${turn - Math.PI / 2}rad) translateY(27px)`;
    };
    const out = (x: number, y: number) => x < 0 || x > innerWidth || y < 0 || y > innerHeight;
    const [gx, gy] = seen(c.goal.x, c.goal.y, c.goal.z + 0.8);
    if (out(gx, gy)) arrow(gx, gy, "➜", "#ffd23c", true);
    let arrows = 0;
    for (const a of [...c.actors].sort((p, q) => Math.hypot(p.x - hero.x, p.y - hero.y) - Math.hypot(q.x - hero.x, q.y - hero.y))) {
      if (a.state === "down" || a.kind === "walker" && a.gauge <= 0.02 && !a.doubt || disguised(a)) continue;
      // (who saw: what it is about to do, and how long is left while it only stares)
      if (a.doubt) {
        const [x, y] = seen(a.x, a.y, a.z + 1.15), icon = MARKS[a.doubt];
        if (out(x, y)) arrow(x, y, icon, "#ff4a3a");
        else {
          const el = this.gauges.next(`city-gauge ${a.doubt}`);
          say(el.children[0], icon), (el.children[1].firstElementChild as HTMLElement).style.width = `${a.doubt === "stare" ? Math.max(0, 1 - (a.since ?? 0) / N.witness.stare) * 100 : 100}%`, place(el, x, y);
        }
        continue;
      }
      const police = isHunter(a.kind) || a.kind === "guard", d = Math.hypot(a.x - hero.x, a.y - hero.y) / c.scale, chases = a.state === "chase";
      const [x, y] = seen(a.x, a.y, a.z + (a.kind === "dog" ? 0.75 : a.kind === "sentinel" ? 1.45 : 1.15)), away = out(x, y);
      if (!away && a.gauge > 0.02) {
        const el = this.gauges.next(`city-gauge${chases || a.gauge >= 1 ? " full" : ""}`);
        say(el.children[0], chases || a.gauge >= 1 ? "❗" : "👁"), (el.children[1].firstElementChild as HTMLElement).style.width = `${a.gauge * 100}%`, place(el, x, y);
      } else if (!away && c.shows && a.kind === "gendarme") this.chip("city-chip small", x, y, "👮", "", "#5a9aff");
      else if (away && (police && (chases || a.state === "look" && c.wanted && d < 10) || a.gauge > 0) && arrows++ < 3) {
        arrow(x, y, chases ? "❗" : a.gauge > 0 ? "👁" : "❓", chases || a.gauge > 0 ? "#ff4a3a" : "#ffd23c");
      }
    }
  }
}
