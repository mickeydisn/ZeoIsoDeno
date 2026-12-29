/// <reference lib="dom" />
/** What lies over a town while one builds it: what it is worth and lacks at the top, three cards under the thumbs; and its own card, with every bonus. */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points } from "../ending.ts";
import { onWords, percent, type Piece } from "./book.ts";
import type { Shot } from "./shots.ts";
import { type Card, LACKS, type Sum, type Town } from "./town.ts";
import { type TownId, TOWNS, type Trade, TRADES } from "./towns.ts";

/** A line of the card of a town: a sign, a large word, small ones; `look`: good, bad or nothing. */
export type Row = [sign: string, big: string, text: string, look?: "good" | "bad"];
export const SIGNS: Record<Trade, string> = { home: "house", store: "box", craft: "hammer", research: "book" };
const many = (n: number, one: string, more = `${one}s`) => n > 1 ? more : one;

/** All there is to say of a town, in the words of the rules. */
export function rowsOf(t: Town, id: TownId): Row[] {
  const s = t.now, { trade } = TOWNS[id], n = s.places.used, rows: Row[] = [[SIGNS[trade], String(n), n > 1 ? TRADES[trade].what : TRADES[trade].what.replace(/s\b/g, "")]];
  if (s.beds) rows.push(["people", String(s.beds), many(s.beds, "habitant logé", "habitants logés")]);
  if (s.capacity) rows.push(["box", points(s.capacity), "places de stock"]);
  if (s.hands) rows.push(["people", String(s.hands), trade === "research" ? many(s.hands, "savant") : many(s.hands, "artisan")]);
  for (const b of s.bonuses) rows.push(["up", percent(b.on, b.n), onWords(b.on) + (b.full ? " (au maximum)" : ""), "good"]);
  if (s.pairs.length) rows.push(["star", String(s.pairs.length), s.pairs.length > 1 ? "bons voisinages" : `bon voisinage : ${t.book.branches[s.pairs[0][0]]}, ${t.book.branches[s.pairs[0][1]]}`, "good"]);
  if (t.wishes) rows.push(["heart", String(t.wishes), `${many(t.wishes, "vœu comblé", "vœux comblés")} : +${points(t.extra)}`, "good"]);
  for (const [o, sign, per, one, more, off] of [[s.decor, "tree", t.book.rules.decorPer, "décor", "décors", LACKS.decor], [s.rest, "seat", t.book.rules.restPer, "repos", "repos", LACKS.rest]] as const) {
    if (!o || (!o.had && !o.needs)) continue;
    const miss = o.needs - o.had;
    rows.push(miss > 0 ? [sign, `${miss} ${miss > 1 ? more : one} de moins`, `−${miss * off} % : il en faut un pour ${per} blocs`, "bad"] : [sign, String(o.had), o.had > 1 ? more : one]);
  }
  return rows;
}
export const rowsEl = (rows: readonly Row[]): HTMLElement =>
  h("ul", { class: "facts-list" }, ...rows.map(([sign, big, text, look]) => h("li", { class: look ?? "" }, glyph(sign), h("b", {}, big), h("span", {}, text))));

export interface TownMoves { pick(i: number): void; again(): void; card(): void }

export class TownPanel {
  readonly el = h("div", { class: "town-ui" });
  private goal = h("div", { class: "aim" }, h("i", {}));
  private facts = h("button", { type: "button", class: "facts", attrs: { "aria-label": "La carte de la ville" } });
  private wish = h("div", { class: "wish" });
  private again = h("button", { type: "button", class: "again", attrs: { "aria-label": "D’autres cartes" } });
  /** The same card, by a button one sees. */
  private reads = h("button", { type: "button", class: "sq quick", attrs: { "aria-label": "La carte de la ville" } }, glyph("book"));
  private hand = h("div", { class: "hand" });
  private shots = new Map<string, HTMLCanvasElement>();

  constructor(private move: TownMoves) {
    this.facts.onclick = this.reads.onclick = () => move.card(), this.again.onclick = () => move.again();
    this.el.append(this.reads, h("div", { class: "under-score" }, this.goal, this.facts), h("div", { class: "deck" }, h("div", { class: "row" }, this.wish, this.again), this.hand));
  }
  /** Another town: its own pictures. */
  clear(): void {
    this.shots.clear(), this.hand.replaceChildren();
  }
  /** The picture of a block has come. */
  shot(id: string, { w, h: tall, data }: Shot): void {
    const c = this.shots.get(id) ?? h("canvas");
    c.width = w, c.height = tall, c.getContext("2d")!.putImageData(new ImageData(data, w, tall), 0, 0);
    this.shots.set(id, c);
    this.hand.querySelector(`[data-id="${id}"] .shot`)?.replaceChildren(c);
  }
  /** Css px the hand takes at the bottom. */
  get deep(): number {
    return this.hand.parentElement!.offsetHeight + 16;
  }

  show(t: Town): void {
    const { now: s, wish } = t, left = t.turns - t.turn, chip = (sign: string, text: string, look = "") => h("span", { class: `fact ${look}` }, glyph(sign), text);
    (this.goal.firstElementChild as HTMLElement).style.width = `${Math.min(1, s.score / t.wants) * 100}%`, this.goal.classList.toggle("done", s.score >= t.wants);
    const miss = (o: Sum["decor"]) => o ? Math.max(0, o.needs - o.had) : 0;
    this.facts.replaceChildren(
      chip("cards", String(left), left < 4 ? "warm" : ""),
      ...(s.places.max < Infinity ? [chip("spot", `${s.places.used}/${s.places.max}`, s.places.used >= s.places.max ? "bad" : "")] : []),
      ...(s.bonus || !s.lack ? [chip("up", `+${s.bonus} %`, s.bonus ? "good" : "")] : []),
      ...(miss(s.decor) ? [chip("tree", `−${miss(s.decor) * LACKS.decor} %`, "bad")] : []), ...(miss(s.rest) ? [chip("seat", `−${miss(s.rest) * LACKS.rest} %`, "bad")] : []));
    this.wish.hidden = !wish;
    if (wish) this.wish.replaceChildren(glyph("heart"), h("span", {}, wish.says, wish.n > 1 ? h("small", {}, ` ${wish.had}/${wish.n}`) : null), h("b", {}, `+${wish.worth}`));
    this.again.replaceChildren(glyph("redo"), h("b", {}, String(t.again))), this.again.disabled = !t.again;
    this.hand.replaceChildren(...t.hand.map((c, i) => this.card(t, c, i)));
  }
  private card(t: Town, c: Card, i: number): HTMLElement {
    const p: Piece = t.piece(c.id), gain = t.gain(c), wished = t.wish?.is(p), shot = this.shots.get(c.id);
    const b = h("button", { type: "button", class: `piece ${p.role ?? "makes"}${c.two ? " two" : ""}${wished ? " wished" : ""}`, dataset: { id: c.id }, onclick: () => this.move.pick(i), attrs: { "aria-label": `${p.name}${c.two ? ", deux fois" : ""}. ${p.lines.map((l) => `${l.big} ${l.text}`).join(", ")}. ${gain} points` } },
      h("b", { class: "worth" }, `${gain < 0 ? "−" : "+"}${Math.abs(gain)}`), h("span", { class: "shot" }, shot ?? null), c.two ? h("em", {}, "×2") : null, wished ? h("i", { class: "mark" }, glyph("heart")) : null,
      h("strong", {}, p.name),
      ...p.lines.slice(0, 2).map((l) => {
        const item = l.item ? t.book.items[l.item] : undefined;
        return h("small", {}, item?.icon ? h("img", { src: item.icon, alt: "", draggable: false }) : null, l.big ? h("b", {}, l.big) : null, ` ${l.text}`);
      }));
    b.style.animationDelay = `${i * 0.06}s`;
    return b;
  }
}

/** A town as it was kept: its photograph, in a white frame, and what it was. */
export interface Kept { photo: string; score: number; rows: Row[] }
export const postcard = (name: string, { photo }: Pick<Kept, "photo">, says: string): HTMLElement =>
  h("figure", { class: "postcard" }, h("img", { src: photo, alt: `Photo de ${name}`, draggable: false }), h("figcaption", {}, h("b", {}, name), h("small", {}, says)));
