/// <reference lib="dom" />
/**
 * What the menus show over the deliveries, for a phone held in one or two hands: the clock and how far one is, what to do
 * now in one line, one picture over the place where it is done (at the edge of the screen when it is out of sight), and
 * one large button that takes, leaves or mends.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { BOOST_NAMES } from "../beasts/names.ts";
import type { Book } from "./book.ts";
import { MARKS } from "./draw.ts";
import { type Act, type Kind, type Round, type Site } from "./round.ts";

/** Where a point of the place is on the page, css px. */
export type Seen = (x: number, y: number, z: number) => [number, number];
export const DOES: Record<Act, string> = { take: "Prendre", put: "Poser", fix: "Réparer" };
const parcels = (n: number) => `${n} colis`;
/** What a delivery is, said when it begins. */
const SAYS: Record<Kind["kind"], (n: number) => string> = { carry: parcels, make: () => "Une recette !", two: () => "Deux livraisons à la fois",
  round: (n) => `Une tournée : ${parcels(n)}`, gather: () => "À rassembler", choice: () => "Vite, ou en or ?", fragile: (n) => `Fragile ! ${parcels(n)}` };
/** Px kept free about a picture: at the sides, at the top, at the bottom. */
const EDGE = { side: 46, top: 124, bottom: 160 };

export class HaulPanel {
  readonly el = h("div", { class: "freight", hidden: true });
  private pins = h("div", { class: "pins" });
  private clock = h("b", { class: "clock", attrs: { role: "timer", "aria-label": "Temps restant" } });
  private steps = h("div", { class: "steps" });
  /** How it stands, for the line at the top; what to do now, for the one at the bottom. */
  readonly facts = h("div", { class: "facts" }, h("span", { class: "fact" }, h("i", { class: "glyph timer" }), this.clock), h("span", { class: "fact" }, this.steps));
  readonly task = h("div", { class: "task" });
  private shout = h("div", { class: "shout" });
  /** Seen from behind the action is the button of the 3D games (shared/third.ts), not this one. */
  set third(on: boolean) { this.act.style.display = on ? "none" : ""; }
  private act = h("button", { type: "button", class: "act" });
  private said = new Map<HTMLElement, string>();
  private on = new Map<Site, HTMLElement>();
  private of: Round | null = null;
  private told = { prize: -9, task: -1 };

  constructor(press: (on: boolean) => void) {
    this.el.append(this.pins, this.shout, this.act);
    this.act.addEventListener("pointerdown", (e) => (e.preventDefault(), press(true)));
    for (const off of ["pointerup", "pointercancel", "pointerleave"]) this.act.addEventListener(off, () => press(false));
  }

  /** The content of an element, only when it is another; true: it is. */
  private write(el: HTMLElement, key: string, make: () => (Node | string)[]): boolean {
    if (this.said.get(el) === key) return false;
    this.said.set(el, key), el.replaceChildren(...make());
    return true;
  }
  /** Large words in the middle, for a moment. */
  private shouts(look: string, ...says: (Node | string)[]): void {
    const el = h("div", { class: look }, ...says);
    this.shout.replaceChildren(el), el.addEventListener("animationend", () => el.remove());
  }

  show(r: Round, seen: Seen): void {
    const { book } = r, goal = r.goal(), can = r.can(), marks = r.marks(), task = r.tasks[r.done];
    if (this.of !== r || r.time < 0.1) this.of = r, this.on.clear(), this.pins.replaceChildren(), this.shout.replaceChildren(), this.said.clear(), this.told = { prize: -9, task: -1 };
    const left = Math.max(0, Math.ceil(r.clock));
    this.clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, this.clock.classList.toggle("low", left <= 10);
    this.write(this.steps, `${r.done}`, () => r.tasks.map((_, i) => h("i", { class: i < r.done ? "done" : i === r.done ? "now" : "" })));

    if (r.prize.at > this.told.prize) this.told.prize = r.prize.at, this.shouts("great", h("b", {}, r.prize.says), h("span", {}, `+${r.prize.points}${r.prize.seconds ? `   +${r.prize.seconds} s` : ""}${r.won ? "" : `   ${BOOST_NAMES.speed} !`}`));
    else if (task && r.drops.length && this.told.task !== r.done && r.time - r.prize.at > 0.8) this.told.task = r.done, this.shouts("next", h("small", {}, r.done + 1 === r.count.goal ? "La dernière : points doublés !" : `Livraison ${r.done + 1} / ${r.count.goal}`), h("b", {}, SAYS[task.kind.kind](task.kind.n)));

    // one line: what, and where to
    const drops = r.drops.filter((d) => d.got < d.n), hold = r.hero!.arms;
    // what is fragile: how much of its bonus is left
    const fragile = drops.find((d) => d.care !== undefined), care = fragile ? ` · Fragile ${Math.round(fragile.care! * 100)} %` : "";
    // what the map asks for besides
    const { hazards: z } = r, more = z.posts.length ? ` ${z.relit} / ${z.posts.length}` : z.order.length && z.step >= 0 && z.step < z.order.length ? ` · Or : ${z.order.map((s) => s.name).join(" puis ")}` : z.hearths.length && z.lit < z.hearths.length ? ` · Foyer ${z.lit + 1} / ${z.hearths.length}` : "";
    const [say, key, ids] = r.broken ? [z.posts.length ? "Rallume les poteaux" : "Plus de courant ! Va réparer", "fix", []] as const
      : r.makes ? [`${r.makes.site.name} : ça travaille…`, "makes", [r.makes.item]] as const
      : goal?.act === "take" ? [`${r.choosing ? "Choisis : tout près, ou en or au loin" : drops.length && drops.every((d) => d.to === drops[0].to) ? `Prends → ${drops[0].to.name}` : "Va chercher les colis"}`, "take", drops.filter((d) => d.from === goal.site).map((d) => d.item)] as const
      : goal ? [`Apporte → ${goal.site.name}`, "put", [...new Set(hold.filter((d) => d.to === goal.site).map((d) => d.item))]] as const
      : drops.length ? ["Le drone arrive…", "take", []] as const : ["", "none", []] as const;
    const text = say && say + care + more;
    this.task.hidden = !text;
    if (this.write(this.task, text + ids, () => [...ids.map((id) => icon(book, id)), h("span", {}, text)])) this.task.className = `task ${key}`;

    // the one button
    const act = can?.act ?? goal?.act ?? "take";
    this.write(this.act, `${act} ${can?.n}`, () => [h("i", { class: `glyph ${act}` }), h("span", {}, DOES[act])]);
    this.act.className = `act ${act}${can ? " can" : ""}`;

    this.pin(r, seen, marks, goal?.site);
  }

  /** One picture for each place that matters: over it, or at the edge of the screen with a point toward it. */
  private pin(r: Round, seen: Seen, marks: ReturnType<Round["marks"]>, goal?: Site): void {
    const shown: { site: Site; act: Act | "makes"; items: { id: string; n: number; gold: boolean }[] }[] = [...marks];
    if (r.makes && !r.broken) shown.push({ site: r.makes.site, act: "makes", items: [{ id: r.makes.item, n: 1, gold: false }] });
    for (const [s, el] of this.on) if (!shown.some((m) => m.site === s)) el.remove(), this.on.delete(s);
    for (const { site, act, items } of shown) {
      let el = this.on.get(site);
      if (!el) this.on.set(site, el = h("div", {}, h("div", { class: "face" }), h("i", { class: "tip" }))), this.pins.append(el);
      const face = el.firstElementChild as HTMLElement, key = `${act} ${items.map((i) => `${i.id}${i.n}${i.gold}`)}`;
      if (this.write(face, key, () => act === "fix" ? [h("i", { class: "glyph fix" })] : items.map((i) => h("span", { class: i.gold ? "gold" : "" }, icon(r.book, i.id), ...(i.n > 1 ? [h("b", {}, `×${i.n}`)] : []))))) face.style.animation = "none", void face.offsetWidth, face.style.animation = "";
      el.className = `pin ${act}${site === goal ? " first" : ""}`;
      el.style.setProperty("--own", act === "makes" ? "#ffb04a" : MARKS[act]);
      if (act === "makes") face.style.setProperty("--done", `${r.makes!.done * 360}deg`);
      const [x, y] = seen(site.x, site.y, site.z + 2.1), px = Math.max(EDGE.side, Math.min(innerWidth - EDGE.side, x)), py = Math.max(Math.min(EDGE.top, innerHeight * 0.26), Math.min(innerHeight - Math.min(EDGE.bottom, innerHeight * 0.2), y)), off = Math.hypot(x - px, y - py) > 30;
      el.classList.toggle("off", off);
      // (in sight, its sign is there already: the picture is for what one cannot see, a workshop, a choice)
      el.hidden = !off && act !== "makes" && !r.choosing;
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      (el.lastElementChild as HTMLElement).style.transform = off ? `rotate(${Math.atan2(y - py, x - px) - Math.PI / 2}rad) translateY(38px)` : "translateY(38px)";
    }
  }
}

/** The picture of an item of the game, or a square of its colour. */
export function icon(book: Book, id: string): HTMLElement {
  const { name = id, color = "#b9a98a", icon: src } = book.items[id] ?? {};
  if (src) return h("img", { src, alt: name, draggable: false });
  const el = h("i", { class: "swatch", attrs: { "aria-label": name } });
  el.style.background = color;
  return el;
}
