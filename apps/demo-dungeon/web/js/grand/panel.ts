/// <reference lib="dom" />
/** What lies over « La Grande Arène » while it is played, 390 px wide first: nothing over the middle. And the few words before it. */
import { h } from "../../../../../libs/web/dom.ts";
import type { ActionId } from "../decks/types.ts";
import { BOOST_TIME, HERO_LIFE } from "../beasts/hero.ts";
import { BOOST_NAMES } from "../beasts/names.ts";
import { glyph, points } from "../ending.ts";
import type { Button } from "./button.ts";
import type { Contest } from "./contest.ts";
import { COLORS, GIVES, nameOf } from "./gifts.ts";
import { announce } from "../items/view.ts";
import type { Goal, GoalId } from "./goals.ts";
import { GAMES } from "../meta/places.ts";
import { glyphOf, type Look, LOOKS } from "../shared/guide.ts";
import { LOCK_SAYS } from "./vault.ts";
import { third } from "../shared/third.ts";
import { GrandPins } from "./pins.ts";

export const BUTTON_SIGNS: Record<Button["does"], string> = { take: "take", put: "put", fix: "fix", water: "drop", throw: "stone", strike: "sword" };
/** Seconds a short news lasts, and what was just won. */
const NEWS = 3, WON = 1.8;
const SAID: Partial<Record<Contest["events"][number], string>> = {
  taken: "Les gardes sont en alerte", fire: "Un feu se déclare !", ruin: "Un bâtiment a brûlé", cleansed: "Repaire nettoyé", lock: "Un verrou s’ouvre !", lever: "La commande te paie un levier !", told: "Les invités te disent le mot de passe !", open: "Le coffre est ouvert !", brought: "Le trésor est à toi !", hide: "Des invités se cachent",
};

/** The goals of one game, as one gauge; the vault is one of its own. */
export interface Gauge { look: Look; game: ActionId; got: number; need: number; share: number; done: boolean; aimed: boolean; main: boolean }
export function gaugesOf(goals: readonly Goal[], aimed?: Look): Gauge[] {
  return [...new Set(goals.map((g) => g.look))].map((look) => {
    const own = goals.filter((g) => g.look === look), sum = (of: (g: Goal) => number) => own.reduce((n, g) => n + of(g), 0);
    return { look, game: own[0].game, got: sum((g) => g.got), need: sum((g) => g.need), share: sum((g) => g.share) / own.length, done: own.every((g) => g.done), aimed: look === aimed, main: own.some((g) => g.main) };
  });
}
export const clockOf = (s: number): string => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

const button = (look: string, sign: string, says: string) => h("button", { type: "button", class: `blow ${look}`, attrs: { "aria-label": says } }, glyph(sign), h("small", {}, says));

/** Those that wear out, in the order they are shown; a weapon is on the button. */
const LASTING = ["armor", "speed", "damage"] as const;
const isHelp = (id: GoalId): id is keyof typeof GIVES => id in GIVES;

export class GrandPanel {
  private life = h("i", {});
  private meter = h("div", { class: "life", attrs: { role: "meter", "aria-label": "Vie" } }, this.life);
  private left = h("b", {});
  private boosts = LASTING.map((id) => ({ id, el: h("span", { class: "boost", hidden: true }, h("em", {}, BOOST_NAMES[id]), h("i", {})) }));
  private clock = h("b", { class: "dawn" });
  private points = h("b", {});
  private chain = h("span", { class: "times" });
  private asked = h("div", { class: "asked" });
  private way = h("p", { class: "way" });
  private news = h("p", { class: "grand-news", attrs: { role: "status" } });
  private won = h("div", { class: "gains", attrs: { role: "status" } });
  private act = button("", "sword", "Frapper");
  private roll = button("roll", "roll", "Esquiver");
  private intro = h("div", { class: "intro", hidden: true });
  readonly el = h("div", { class: "grand-hud", hidden: true }, this.won,
    h("div", { class: "body" }, this.way, this.news, h("div", { class: "boosts" }, ...this.boosts.map((b) => b.el)), h("div", { class: "hearts" }, glyph("heart"), this.meter, this.left)), this.act, this.roll, this.intro);
  /** For the line at the top: the points, the goals, the time left. */
  readonly top = [h("div", { class: "score" }, this.points, this.chain), h("div", { class: "aims" }, this.asked), this.clock];
  set hidden(on: boolean) {
    for (const el of [this.el, ...this.top]) el.hidden = on;
  }
  private shown = "";
  private does = "";
  private until = 0;
  private heard = 0;
  private night: Contest | null = null;
  private done: (() => void) | null = null;

  /** Played in 3D: the button turns the view too (ui.ts `leads`), and what is off screen shows at its edges. */
  third = false;
  private pins = new GrandPins();

  constructor(strike: (on: boolean) => void, dodge: () => void, leads: (down: PointerEvent, el: HTMLElement) => void) {
    this.act.addEventListener("pointerdown", (e) => this.third ? leads(e, this.act) : strike(true));
    for (const off of ["pointerup", "pointercancel", "pointerleave"]) this.act.addEventListener(off, () => this.third || strike(false));
    this.el.prepend(this.pins.el, this.pins.watchers.el);
    this.roll.addEventListener("pointerdown", () => dodge());
  }

  /** Before the night: what is to be done, and what helps; `then` once the player is ready. */
  open(c: Contest, then: () => void): void {
    this.shown = this.does = "", this.until = 0, this.news.textContent = "", this.won.replaceChildren(), this.done = then;
    this.pins.clear(), this.act.classList.remove("idle");
    this.show(c);
    const line = (g: Goal, says: string, more: string) => h("li", { style: { "--sign": LOOKS[g.look] } }, glyph(glyphOf(g.look, g.id === "boss" ? "boss" : undefined)), h("span", {}, says, more ? h("small", {}, more) : null), g.id === "boss" ? null : h("b", {}, String(g.need)));
    const asked = c.goals.filter((g) => g.main), helps = c.goals.filter((g) => !g.main), gives = (g: Goal) => isHelp(g.id) ? g.id === "orders" && !c.awake.dungeon ? "de la vitesse à chaque commande" : GIVES[g.id].says : "";
    this.intro.replaceChildren(h("section", {},
      h("div", {}, h("h2", {}, "Tes objectifs"), h("ul", {}, ...asked.map((g) => line(g, g.says, g.id === "vault" ? `Il faut ${c.vault!.locks.map((l) => LOCK_SAYS[l.game]).join(", ")}` : helps.length ? "" : gives(g))))),
      ...(helps.length ? [h("div", {}, h("h2", {}, "Pour devenir plus fort"), h("ul", { class: "more" }, ...helps.map((g) => line(g, g.says, `Donne ${gives(g)}`))))] : []),
      h("p", {}, c.awake.dungeon ? "Des cœurs et des armes t’attendent aussi près des bâtiments." : "Des cœurs t’attendent aussi près des bâtiments."),
      h("button", { type: "button", class: "main go", onclick: () => this.begin() }, glyph("play"), h("span", {}, "J’y vais"))));
    this.intro.hidden = false;
  }
  private begin(): void {
    const then = this.done;
    this.close(), then?.();
  }
  /** Left, or started again: nothing is waited for. */
  close(): void {
    this.intro.hidden = true, this.done = null;
  }

  /** One a game, with the sign and the colour it has in the menus. A press leads there; another one, to the nearest again. */
  private pill(g: Gauge, c: Contest): HTMLElement {
    const chosen = c.chosen === g.look, name = g.look === "vault" ? "Coffre" : GAMES[g.game].short;
    return h("button", { type: "button", class: `aim${g.aimed ? " aimed" : ""}${g.done ? " done" : ""}${chosen ? " chosen" : ""}`, onpointerdown: () => this.night && (this.night.chosen = this.night.chosen === g.look ? null : g.look), style: { "--sign": LOOKS[g.look], "--had": `${g.share * 100}%` }, attrs: { "aria-label": `${name} : ${g.got} sur ${g.need}`, "aria-pressed": String(chosen) } },
      glyph(g.done ? "check" : glyphOf(g.look)), h("b", {}, `${g.got}/${g.need}`));
  }
  private weapons(c: Contest): void {
    const { does, word } = c.button, { weapon } = c.arena.hero, armed = does === "strike" && weapon !== "sword", says = armed ? nameOf(c, weapon) : word, now = `${does} ${says}`;
    if (now === this.does) return;
    this.does = now, this.act.dataset.does = does, this.act.setAttribute("aria-label", says);
    this.act.style.boxShadow = armed ? `0 0 0 5px ${COLORS[weapon]}` : "";
    this.act.replaceChildren(does === "throw" ? h("span", { class: "tool" }, c.button.sign) : glyph(BUTTON_SIGNS[does]), h("small", {}, says));
  }

  show(c: Contest, seen?: (x: number, y: number, z: number) => [number, number]): void {
    this.night = c;
    if (this.third) this.act.classList.toggle("idle", !third.action?.can());
    if (this.third && seen) this.pins.show(c, seen);
    else this.pins.clear();
    const { hero } = c.arena;
    this.life.style.width = `${c.hero.life * 100}%`, this.meter.style.width = `${hero.whole / HERO_LIFE * 124}px`, this.meter.parentElement!.classList.toggle("low", c.hero.life < 0.3), this.left.textContent = String(Math.ceil(hero.life));
    for (const { id, el } of this.boosts) {
      el.hidden = hero.boosts[id] <= 0;
      if (!el.hidden) el.firstElementChild!.textContent = nameOf(c, id);
      (el.lastElementChild as HTMLElement).style.cssText = `width: ${Math.min(1, hero.boosts[id] / Math.max(BOOST_TIME[id], id === "damage" ? 0 : 40)) * 100}%; background: ${COLORS[id]}`;
    }
    this.clock.textContent = clockOf(c.clock), this.clock.classList.toggle("soon", c.clock < 30);
    this.points.textContent = points(c.score);
    this.chain.hidden = c.chain < 2, this.chain.textContent = `×${c.chain}`, this.chain.classList.toggle("top", c.chain > 3);
    const now = JSON.stringify([c.goals.map((g) => [g.id, g.got, g.need, g.done, g.main, Math.round(g.share * 50)]), c.aim?.look, c.chosen]);
    if (now !== this.shown) {
      this.shown = now;
      this.asked.replaceChildren(...gaugesOf(c.goals, c.aim?.look).sort((a, b) => Number(b.main) - Number(a.main)).map((g) => this.pill(g, c)));
    }
    const { aim } = c, far = aim ? Math.round(Math.hypot(aim.x - c.hero.x, aim.y - c.hero.y)) : 0, way = aim ? `${aim.says.replace(/\.$/, "")}${far > 2 ? ` · ${far} m` : ""}` : "";
    if (this.way.textContent !== way) this.way.textContent = way, this.way.style.setProperty("--sign", aim ? LOOKS[aim.look] : "");
    this.weapons(c);
    for (const { boost, says, item } of c.gains) {
      if (item) {
        announce(this.el, item);
        continue;
      }
      const el = h("b", { style: { "--sign": COLORS[boost] } }, says);
      this.won.replaceChildren(el), setTimeout(() => el.remove(), WON * 1000);
    }
    const said = c.events.includes("arrive") ? c.news : c.events.map((e) => SAID[e]).find((s) => s);
    if (said) this.news.textContent = said, this.until = c.time + NEWS;
    // (what the feast tells: a riddle to solve stays till the next house)
    else if (c.awake.feast && c.parade.news.at >= 0 && c.parade.news.at !== this.heard) this.heard = c.parade.news.at, this.news.textContent = `${c.parade.news.big} ${c.parade.news.small}`, this.until = c.time + NEWS * 1.5;
    else if (c.time > this.until && c.parade.ruling.riddle) this.news.textContent = c.parade.ruling.riddle.says;
    else if (c.time > this.until) this.news.textContent = "";
    // (one line at a time)
    this.way.hidden = !!this.news.textContent;
  }
}
