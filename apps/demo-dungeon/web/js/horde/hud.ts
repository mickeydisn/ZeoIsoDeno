/// <reference lib="dom" />
/** What lies over the night: the lines at the top, the card of the start, what one walks to, the button of the turret, the signs of the gates, the pause, the end. */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points } from "../ending.ts";
import type { Shot } from "../decks/shots.ts";
import { HORDE } from "./about.ts";
import type { Night } from "./night.ts";
import { type PowerId, POWERS } from "./plan.ts";
import type { Stage } from "./stage.ts";
import { type EffectKind, GIVES, needOf, PAIRS, PICKS, SAYS } from "./table.ts";
import { givenBy } from "./plan.ts";
import { announce, itemBadge } from "../items/view.ts";
import type { PickupKind } from "./table.ts";

export interface HudActions { ready(): void; pause(on: boolean): void; use(): void; strike(on: boolean): void; play(): void; again(): void; other(): void; menu(): void }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** A bonus or a turret as a thing of the games: the same name and badge as everywhere. */
const bonusOf = (k: PickupKind) => ({ kind: k === "arrow" || k === "fire" ? "tool" as const : "bonus" as const, name: PICKS[k].label });
/** Markers of what is out of sight there are at most. */
const AWAY = 3;

export class Hud {
  readonly stick = h("div", { class: "stick", hidden: true }, h("i", {}));
  private level = h("b", { class: "rank" }, "1");
  private xp = h("i", {});
  private heart = h("i", {});
  private heartSays = h("small", {});
  private heartBar = h("div", { class: "life" }, this.heart);
  private life = h("i", {});
  private lifeSays = h("small", {});
  private lifeBar = h("div", { class: "life" }, this.life);
  private kills = h("b", {}, "0");
  private time = h("b", {}, "0:00");
  private timeOf = h("div", { class: "fact when" }, glyph("timer"), this.time);
  private chips = new Map<PowerId, HTMLElement>(POWERS.map((id) => [id, h("span", { class: "chip", hidden: true, style: { "--hue": SAYS[id].color } }, glyph(SAYS[id].sign), h("b", {}))]));
  private bossLife = h("i", {});
  private bossName = h("span", {});
  private boss = h("div", { class: "boss", hidden: true }, this.bossName, h("div", { class: "life" }, this.bossLife));
  private row = h("div", { class: "row-of", hidden: true });
  private shout = h("div", { class: "shout-of", hidden: true });
  private hurt = h("div", { class: "hurt" });
  private veil = h("div", { class: "over", hidden: true });
  /** A red sign at the edge of the window, toward a gate that warns and is out of sight. */
  private warn = h("div", { class: "warn-gate", hidden: true }, glyph("skull"), h("i", {}));
  private frost = h("div", { class: "frost", hidden: true });
  private flashes = h("div", { class: "flash" });
  private layer = h("div", { class: "marks" });
  private badges: HTMLElement[] = [];
  private effects = new Map<EffectKind, HTMLElement>((["freeze", "aura", "fury"] as const).map((k) => [k, h("span", { class: "effect", hidden: true, style: { "--hue": PICKS[k].color } }, itemBadge(bonusOf(k)), h("b", {}, PICKS[k].label), h("small", {}), h("i", {}))]));
  private useSays = h("b", {}, "Poser");
  private useHint = h("small", {});
  private use = h("button", { type: "button", class: "use", hidden: true, onpointerdown: (e: Event) => (e.preventDefault(), this.act.use()) }, this.useSays, this.useHint);
  private back = h("button", { type: "button", class: "back", attrs: { "aria-label": "Pause" }, onclick: () => this.act.pause(true) }, glyph("pause"));
  private rest = h("button", { type: "button", class: "rest-go", hidden: true, onclick: () => this.act.ready() }, glyph("play"), h("span", {}, "Prêt"));
  private blow = h("button", { type: "button", class: "blow", attrs: { "aria-label": "Frapper" } }, glyph("sword"));
  private shots = new Map<string, string>();
  private was: Record<string, string | number> = {};
  private shoutOff = 0;
  // the start, with the very pieces of the other games (ui.ts): the name, « Construction… », then « C’est parti » and how to play
  private readonly busy = h("p", { class: "busy", hidden: true, attrs: { role: "status" } }, h("span", { class: "spin" }), h("span", {}));
  private subtitle = h("small", {}, "Arène surprise");
  private title = h("div", { class: "title", hidden: true }, h("b", {}, HORDE.name), this.subtitle);
  private quit = h("button", { type: "button", class: "sq quit", hidden: true, attrs: { "aria-label": "Quitter" }, onclick: () => this.act.menu() }, glyph("close"));
  private brief = h("div", { class: "brief", hidden: true }, h("ul", { class: "how" }, ...HORDE.how.map(([sign, says, color]) => h("li", {}, h("i", { class: "badge", style: color ? { color } : {} }, glyph(sign)), h("span", {}, says)))));
  private go = h("button", { type: "button", class: "main go", onclick: () => this.act.play() }, glyph("play"), h("span", {}, "C’est parti"));
  private starting = h("div", { class: "ready", hidden: true }, this.brief, h("div", { class: "row" }, h("button", { type: "button", class: "sq", attrs: { "aria-label": "Comment jouer" }, onclick: () => (this.brief.hidden = !this.brief.hidden) }, glyph("help")), this.go));

  constructor(private root: HTMLElement, private act: HudActions) {
    root.append(this.frost, this.hurt, this.flashes, this.layer, this.stick,
      h("div", { class: "head" },
        h("div", { class: "line" }, this.back, h("div", { class: "heart-of" }, glyph("house"), this.heartBar, this.heartSays), h("div", { class: "health" }, glyph("heart"), this.lifeBar, this.lifeSays), this.timeOf),
        h("div", { class: "line" }, h("div", { class: "grade" }, this.level, h("div", { class: "meter" }, this.xp)), h("div", { class: "fact" }, glyph("skull"), this.kills),
          h("div", { class: "chips" }, ...this.chips.values()), h("div", { class: "effects" }, ...this.effects.values()), this.boss)),
      this.row, this.shout, this.warn, this.blow, this.use, this.rest, this.title, this.quit, this.busy, this.starting, this.veil);
    this.blow.addEventListener("pointerdown", (e) => (e.preventDefault(), this.blow.setPointerCapture(e.pointerId), this.act.strike(true)));
    for (const off of ["pointerup", "pointercancel", "lostpointercapture"]) this.blow.addEventListener(off, () => this.act.strike(false));
    this.blow.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  /** The picture of a piece came. */
  picture(target: string, s: Shot): void {
    const c = document.createElement("canvas");
    c.width = s.w, c.height = s.h, c.getContext("2d")!.putImageData(new ImageData(s.data, s.w, s.h), 0, 0);
    this.shots.set(target, c.toDataURL());
    for (const el of this.veil.querySelectorAll<HTMLElement>(`[data-shot="${target}"]`)) el.replaceChildren(h("img", { src: this.shots.get(target)!, alt: "", draggable: false }));
  }
  has(target: string): boolean {
    return this.shots.has(target);
  }
  private shot(target: string, sign: string): HTMLElement {
    const src = this.shots.get(target);
    return h("div", { class: "shot", attrs: { "data-shot": target } }, src ? h("img", { src, alt: "", draggable: false }) : glyph(sign));
  }
  /** Only what changed is written. */
  private once(key: string, v: string | number, set: () => void): void {
    if (this.was[key] !== v) this.was[key] = v, set();
  }
  update(n: Night, real: number): void {
    this.rest.hidden = !n.hold;
    const { hero, heart } = n, share = Math.round(n.had / needOf(n.level) * 200) / 2, life = Math.round(hero.life / hero.whole * 200) / 2, core = Math.round(heart.life / heart.whole * 200) / 2;
    this.once("level", n.level, () => (this.level.textContent = String(n.level), pops(this.level)));
    this.once("xp", share, () => this.xp.style.width = `${share}%`);
    this.once("life", life, () => (this.life.style.width = `${life}%`, this.lifeBar.classList.toggle("low", life < 30)));
    this.once("points", Math.ceil(hero.life), () => this.lifeSays.textContent = String(Math.ceil(hero.life)));
    this.once("core", core, () => (this.heart.style.width = `${core}%`, this.heartBar.classList.toggle("low", core < 35)));
    this.once("coreSays", Math.ceil(heart.life), () => this.heartSays.textContent = points(Math.ceil(heart.life)));
    this.once("kills", n.kills, () => this.kills.textContent = points(n.kills));
    const when = n.boss.on ? "Boss" : n.passing >= 0 ? "…" : clock(n.left);
    this.once("time", when, () => (this.time.textContent = when, this.timeOf.classList.toggle("bad", n.boss.on || (n.passing < 0 && n.left < 10))));
    for (const [id, el] of this.chips) {
      let many = 0, struck = false;
      for (const b of n.blocks) if (b.power === id) many++, struck ||= b.hit < 3;
      this.once(id, many * 2 + (struck ? 1 : 0), () => { el.hidden = !many; el.lastElementChild!.textContent = String(many), el.classList.toggle("struck", struck); });
    }
    for (const [kind, el] of this.effects) {
      const e = n.effects[kind], left = Math.ceil(e.left);
      this.once(kind, left, () => (el.hidden = !left, el.querySelector("small")!.textContent = `${left} s`));
      if (left) (el.lastElementChild as HTMLElement).style.width = `${e.left / e.long * 100}%`;
    }
    this.once("frost", n.effects.freeze.left > 0 ? 1 : 0, () => this.frost.hidden = n.effects.freeze.left <= 0);
    const does = n.action, carried = n.carried, shows = !n.over && (carried ? "drop" : does);
    this.once("use", `${shows}:${does}:${carried?.kind}`, () => {
      this.use.hidden = !shows;
      if (!shows) return;
      this.use.classList.toggle("no", !does), this.use.style.setProperty("--hue", carried ? PICKS[carried.kind].color : "#ffe9a0");
      this.useSays.textContent = shows === "drop" ? "Poser" : "Reprendre", this.useHint.textContent = !does ? "Va sur un chemin" : carried ? PICKS[carried.kind].label : "la tourelle";
    });
    const at = n.boss.at;
    this.once("boss", at < 0 ? 0 : 1, () => (this.boss.hidden = at < 0, this.bossName.textContent = at < 0 ? "" : this.bossOf));
    if (at >= 0) { const left = Math.round(n.foes.life[at] / n.foes.whole[at] * 200) / 2; this.once("bossLife", left, () => this.bossLife.style.width = `${Math.max(0, left)}%`); }
    const row = n.row >= 10 ? n.row : 0;
    this.once("row", row, () => (this.row.hidden = !row, this.row.textContent = `×${row}`, this.row.style.setProperty("--big", String(Math.min(1.6, 0.9 + row / 250)))));
    const red = hero.struck < 0.35 ? 1 - hero.struck / 0.35 : (hero.life < hero.whole * 0.25 || heart.hit < 0.4) && !n.over ? 0.35 : 0;
    this.once("hurt", Math.round(red * 10), () => this.hurt.style.opacity = String(red));
    if (this.shoutOff > 0 && (this.shoutOff -= real) <= 0) this.shout.hidden = true;
  }
  bossOf = "";
  /** A bonus of the town is taken: told as a thing is in every game (one thing said at a time). */
  got(kind: PickupKind): void {
    this.shout.hidden = true, this.shoutOff = 0;
    announce(this.root, bonusOf(kind));
  }
  tell(text: string, small = "", look = "", long = 2): void {
    this.root.querySelector(":scope > .item-spot")?.replaceChildren();
    this.shout.className = `shout-of ${look}`, this.shout.replaceChildren(h("b", {}, text), ...(small ? [h("span", {}, small)] : [])), this.shout.hidden = false, this.shoutOff = long;
    pops(this.shout);
  }
  /** A badge over each thing to walk to; out of sight, at the edge of the window, an arrow toward the nearest ones. */
  marks(n: Night | null, stage: Stage | null): void {
    let used = 0;
    if (n && stage) {
      const w = innerWidth, ht = innerHeight, top = Math.min(ht * 0.2, 140), bottom = ht - 30, { hero } = n;
      let away = 0;
      // (the turrets carry a square badge, so that none is taken for a lamp of the town)
      const all = [...n.pickups.map((p) => ({ ...p, turret: false })), ...n.turrets.map((p) => ({ ...p, turret: true }))];
      for (const p of all.sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y))) {
        const at = stage.seen(p.x, p.y, n.ground.height(p.x, p.y) + 2.3), turn = at.behind ? -1 : 1;
        let x = (at.x * turn + 1) / 2 * w, y = (1 - at.y * turn) / 2 * ht;
        const out = at.behind || x < 0 || x > w || y < top - 60 || y > ht - 20;
        if (out && (p.turret || away++ >= AWAY)) continue;
        const el = this.badges[used] ??= this.layer.appendChild(h("div", { class: "mark" }, h("u", {}), h("span", {}, h("i", {}))));
        used++;
        if (out) {
          // along the way from the middle of the window, up to its edge
          const dx = x - w / 2, dy = y - ht / 2, k = Math.max(Math.abs(dx) / (w / 2 - 32), dy < 0 ? -dy / (ht / 2 - top) : dy / (bottom - ht / 2), 1);
          x = w / 2 + dx / k, y = ht / 2 + dy / k;
          // (the corner of the blow is left free)
          if (x > w - 130 && y > ht - 140) y = ht - 140;
          el.style.setProperty("--turn", `${Math.atan2(dy, dx)}rad`);
        }
        if (el.dataset.kind !== p.kind) el.dataset.kind = p.kind, el.style.setProperty("--hue", PICKS[p.kind].color), el.lastElementChild!.firstElementChild!.className = `glyph ${PICKS[p.kind].sign}`;
        el.classList.toggle("away", out), el.classList.toggle("turret", p.turret), el.hidden = false, el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      }
    }
    for (; used < this.badges.length; used++) this.badges[used].hidden = true;
  }
  /** The window flashes in the colour of a bonus. */
  flash(color: string): void {
    this.flashes.style.setProperty("--hue", color), this.flashes.classList.remove("on"), void this.flashes.offsetWidth, this.flashes.classList.add("on");
  }
  /** Nothing of the night that was is left. */
  clear(): void {
    this.was = {}, this.marks(null, null), this.frost.hidden = this.use.hidden = true;
    for (const el of this.effects.values()) el.hidden = true;
  }
  /** (x, y): where the gate is on the window, -1 to 1; null: no sign. */
  gate(at: { x: number; y: number; behind: boolean } | null): void {
    const out = !!at && (at.behind || Math.abs(at.x) > 0.92 || Math.abs(at.y) > 0.82);
    this.warn.hidden = !out;
    if (!out) return;
    const turn = at!.behind ? -1 : 1, x = at!.x * turn, y = at!.y * turn, k = Math.max(Math.abs(x) / 0.84, Math.abs(y) / 0.62, 0.001);
    this.warn.style.left = `${(x / k + 1) * 50}%`, this.warn.style.top = `${(1 - y / k) * 50}%`;
    this.warn.style.setProperty("--turn", `${Math.atan2(-y, x)}rad`);
  }

  /** The town is being made: its pictures come. */
  start(arena?: string): void {
    this.subtitle.textContent = arena ?? "Arène surprise", this.arena = !!arena;
    this.shut(), this.starts(true), this.busy.hidden = false, this.starting.hidden = true, this.brief.hidden = true;
    this.busy.lastElementChild!.textContent = "Construction…";
  }
  loading(share: number): void {
    this.busy.lastElementChild!.textContent = `Construction… ${Math.round(share * 100)} %`;
  }
  loaded(): void {
    this.busy.hidden = true, this.starting.hidden = false;
  }
  private arena = false;
  private starts(on: boolean): void {
    this.root.classList.toggle("starts", on), this.title.hidden = this.quit.hidden = !on;
  }
  failed(why: string): void {
    this.busy.hidden = this.starting.hidden = true;
    this.open("start", h("h1", {}, "Rien n’est arrivé"), h("p", {}, `Les bâtiments n’ont pas pu venir : ${why}`),
      h("div", { class: "acts" }, h("button", { type: "button", class: "main", onclick: () => this.act.other() }, glyph("redo"), "Réessayer"), h("button", { type: "button", onclick: () => this.act.menu() }, glyph("house"), "Menu")));
  }

  private open(look: string, ...what: HTMLElement[]): void {
    this.veil.className = `over ${look}`, this.veil.replaceChildren(h("div", { class: "sheet" }, ...what)), this.veil.hidden = false;
  }
  shut(): void {
    this.starts(false), this.busy.hidden = this.starting.hidden = true;
    this.veil.hidden = true, this.veil.className = "over";
  }
  paused(n: Night): void {
    this.open("rests", h("h1", {}, "Pause"), h("p", {}, `${n.plan.chapters[n.age].name}, ${n.blocks.length} bâtisses`),
      h("div", { class: "stands" }, ...n.blocks.map((b) => h("div", { class: "stand", style: { "--hue": SAYS[b.power].color } }, this.shot(b.target, SAYS[b.power].sign), h("small", {}, `${PICKS[GIVES[b.power]].label}${b.level > 1 ? ` ×${b.level}` : ""}`), this.thanks(n, b)))),
      ...PAIRS.map((p) => h("div", { class: `with${n.blocks.some((b) => b.paired && p.of.includes(b.power)) ? " on" : ""}` }, glyph("star"), h("span", {}, h("b", {}, p.name), ` : ${p.of.map((id) => PICKS[GIVES[id]].label.toLowerCase()).join(" + ")} côte à côte`))),
      h("div", { class: "acts" }, h("button", { type: "button", class: "main", onclick: () => this.act.pause(false) }, glyph("play"), "Continuer"), h("button", { type: "button", onclick: () => this.act.menu() }, glyph("house"), "Quitter")));
  }
  /** The thing of the block that gives its power. */
  private thanks(n: Night, b: Night["blocks"][number]): HTMLElement | string {
    const thing = givenBy(n.plan.decks, b.target, b.power);
    return thing ? h("small", { class: "thanks" }, itemBadge(thing), `Grâce à : ${thing.name}`) : "";
  }
  ending(n: Night, record: boolean, best: number): void {
    const won = n.over === "won", fact = (sign: string, v: string, of: string) => h("div", { class: "sum-of" }, glyph(sign), h("b", {}, v), h("small", {}, of));
    this.open(won ? "end won" : "end lost",
      h("h1", {}, won ? "La nuit est gagnée !" : "Le cœur est tombé"),
      h("p", {}, won ? `Ta ville a tenu jusqu’au jour, avec ${n.blocks.length} bâtisses.` : `C’était au chapitre ${n.age + 1}, «\u00a0${n.plan.chapters[n.age].name}\u00a0». Pose tes tourelles du côté des portes attaquées.`),
      h("div", { class: "points" }, h("b", {}, points(n.score)), h("small", { class: record ? "new" : "" }, record ? "Nouveau record !" : `Record : ${points(best)}`)),
      h("div", { class: "sums" }, fact("timer", clock(n.time), "Temps"), fact("skull", points(n.kills), "Monstres"), fact("star", String(n.level), "Niveau"), fact("fast", `×${n.best}`, "Série")),
      h("div", { class: "acts" }, h("button", { type: "button", class: "main", onclick: () => this.act.again() }, glyph("redo"), "Rejouer"), h("button", { type: "button", onclick: () => this.act.other() }, glyph("star"), this.arena ? "Autre ville" : "Autre surprise")),
      h("div", { class: "acts" }, h("button", { type: "button", onclick: () => this.act.menu() }, glyph("house"), "Menu")));
  }
}
function pops(el: HTMLElement): void {
  el.classList.remove("pops"), void el.offsetWidth, el.classList.add("pops");
}
