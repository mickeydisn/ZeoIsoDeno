/// <reference lib="dom" />
/** The small pieces every panel of the game is made of; their looks are in kit.css. A panel asks for them, it draws none itself. */
import { h, type Props } from "../../dom.ts";
import { icon, type IconName } from "./icons.ts";

export type Bit = Node | string | null | undefined | false;
type Data = Record<string, string>;

export const cls = (...list: (string | false | null | undefined)[]): string => list.filter(Boolean).join(" ");
export const kept = <T>(list: (T | null | undefined | false)[]): T[] => list.filter((x): x is T => !!x);
export const cap = (t: string): string => t && t[0].toUpperCase() + t.slice(1);
export const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? "s" : ""}`;

export const row = (...list: Bit[]): HTMLElement => h("div", { class: "ui-row" }, ...list);
/** What is said on the left, what goes with it on the right. */
export const apart = (...list: Bit[]): HTMLElement => h("div", { class: "ui-row apart" }, ...list);
export const stack = (...list: Bit[]): HTMLElement => h("div", { class: "ui-stack" }, ...list);
export const grow = (...list: Bit[]): HTMLElement => h("span", { class: "ui-grow" }, ...list);
export const well = (...list: Bit[]): HTMLElement => h("div", { class: "ui-well" }, ...list);
export const cols = (n: number, ...list: Bit[]): HTMLElement => h("div", { class: "ui-cols", style: { "--n": String(n) } }, ...list);
export const title = (text: string, ...more: Bit[]): HTMLElement => more.some(Boolean) ? apart(h("h3", {}, text), ...more) : h("h3", {}, text);
export const note = (text: string, tone = "dim"): HTMLElement => h("p", { class: tone }, text);

/** A button whose look is the panel's own: only its type is set. */
export const bareButton = (props: Props, ...children: Bit[]): HTMLButtonElement => h("button", { type: "button", ...props }, ...children);
/** A block to press: a picture or a name and what goes with it. */
export const pickButton = (props: Props, ...children: Bit[]): HTMLButtonElement => bareButton({ ...props, class: cls("ui-pick", props.class) }, ...children);
/** An input without the look of a field: a file, a range. */
export const bareInput = (props: Props): HTMLInputElement => h("input", props);
/** A field to type in: text, number, search. */
export const textField = (props: Props): HTMLInputElement => bareInput({ ...props, class: cls("ui-field", props.class) });
export const selectField = (props: Props, ...options: HTMLOptionElement[]): HTMLSelectElement => h("select", { ...props, class: cls("ui-field", props.class) }, ...options);

export interface ButtonOptions {
  text?: string;
  icon?: IconName;
  /** Green: the thing to do; red: what takes away; close: the cross, grey until pointed; link: only words. */
  kind?: "go" | "no" | "close" | "link";
  mini?: boolean;
  wide?: boolean;
  on?: boolean;
  /** Why it cannot be used now: it is grey and says it. */
  off?: string | false | null;
  title?: string;
  /** The key that does the same, said with the title. */
  key?: string;
  data?: Data;
  attrs?: Data;
  press?(e: MouseEvent): void;
}

export function button(o: ButtonOptions): HTMLButtonElement {
  const said = o.title ?? o.text ?? "", title = `${o.off ? [said, o.off].filter(Boolean).join(" : ") : said}${o.key ? ` (${o.key})` : ""}`;
  return h("button", {
    type: "button",
    class: cls("ui-btn", o.kind, o.mini && "mini", o.wide && "wide", !o.text && "square", o.on && "on"),
    disabled: !!o.off,
    title,
    dataset: o.data ?? {},
    attrs: { ...(o.text ? {} : { "aria-label": said }), ...(o.on === undefined ? {} : { "aria-pressed": String(o.on) }), ...o.attrs },
    ...(o.press ? { onclick: o.press } : {}),
  }, o.icon ? icon(o.icon) : null, o.text ?? null);
}

export const closeButton = (press: () => void): HTMLButtonElement => button({ icon: "close", kind: "close", title: "Fermer", key: "Échap", attrs: { "data-close": "" }, press });

export interface Choice<T extends string = string> {
  id: T;
  label: string;
  title?: string;
  /** Why it cannot be chosen now. */
  off?: string | false | null;
}

/** A few choices, one lit (none when `now` is null). `mark`: the data attribute that names each of them. */
export function choices<T extends string>(list: readonly Choice<T>[], now: T | null, pick: (id: T) => void, mark = "choose"): HTMLElement {
  return h("div", { class: "ui-seg" }, ...list.map((c) =>
    h("button", { type: "button", class: c.id === now ? "on" : "", disabled: !!c.off, title: c.off || c.title || c.label, dataset: { [mark]: c.id }, attrs: { "aria-pressed": String(c.id === now) }, onclick: () => pick(c.id) }, c.label)));
}

/** The tabs under the title of a window; the arrows of the keyboard go from one to the next. */
export function tabBar<T extends string>(list: readonly Choice<T>[], now: T, pick: (id: T) => void): HTMLElement {
  const bar: HTMLElement = h("div", { class: "ui-tabs", attrs: { role: "tablist" } }, ...list.map((t, i) =>
    h("button", {
      type: "button",
      class: t.id === now ? "on" : "",
      dataset: { tab: t.id },
      attrs: { role: "tab", "aria-selected": String(t.id === now) },
      onclick: () => pick(t.id),
      onkeydown: (e: KeyboardEvent) => {
        const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0, host = bar.parentElement;
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        pick(list[(i + by + list.length) % list.length].id);
        host?.querySelector<HTMLElement>("[role=tab][aria-selected=true]")?.focus();
      },
    }, t.label)));
  return bar;
}

export const toggle = (on: boolean, label: string, press: () => void, data: Data = {}): HTMLButtonElement =>
  h("button", { type: "button", class: cls("ui-toggle", on && "on"), title: label, dataset: data, attrs: { role: "switch", "aria-checked": String(on), "aria-label": label }, onclick: press });

/** A line that opens what is under it. */
export const fold = (open: boolean, label: string, flip: () => void, ...content: Bit[]): HTMLButtonElement =>
  h("button", { type: "button", class: "ui-fold", dataset: { do: "fold" }, attrs: { "aria-expanded": String(open), "aria-label": label }, onclick: flip }, ...content);

/** `part`: 0 to 1. `color`: the name of a colour of the theme. */
export const bar = (part: number, name = "", color = "ok"): HTMLElement =>
  h("span", { class: "ui-bar", style: { "--c": `var(--${color})` }, attrs: name ? { role: "progressbar", "aria-label": name } : {} }, h("i", { style: { width: `${Math.round(Math.max(0, Math.min(1, part)) * 100)}%` } }));

/** A line that says something, with its picture and what can be done about it. */
export const say = (text: string | Bit[], under = "", o: { picture?: Bit; actions?: Bit[]; data?: Data; title?: string } = {}): HTMLElement =>
  h("div", { class: "ui-say", dataset: o.data ?? {}, title: o.title ?? "" }, o.picture, h("div", { class: "text" }, ...(typeof text === "string" ? [h("b", {}, text)] : text), under ? h("small", {}, under) : null), ...(o.actions ?? []));

/** `cells`: the columns, as in `grid-template-columns`. */
export const table = (cells: string, head: Bit[] | null, ...rows: HTMLElement[]): HTMLElement =>
  h("div", { class: "ui-table", style: { "--cols": cells } }, head ? h("div", { class: "head" }, ...head.map((x) => typeof x === "string" ? h("span", {}, x) : x || h("span", {}))) : null, ...rows);

/** A name and its figure, on one line. */
export const facts = (list: [string, string | HTMLElement][]): HTMLElement =>
  table("minmax(0, 1fr) auto", null, ...list.map(([name, value]) => h("div", {}, h("span", { class: "dim" }, name), typeof value === "string" ? h("b", { class: "end" }, value) : value)));

export const figure = (name: string, value: string, under = "", tone = ""): HTMLElement =>
  h("div", { class: "ui-figure" }, h("small", {}, name), h("b", { class: tone }, value), under ? h("small", {}, under) : null);

/** What the colours mean. */
export const key = (list: [color: string, text: string][]): HTMLElement =>
  h("div", { class: "ui-key" }, ...list.map(([color, text]) => h("span", {}, h("i", { class: "ui-dot", style: { "--c": color } }), text)));

const MAN = '<svg class="ui-px" width="7" height="12" viewBox="0 0 7 12" aria-hidden="true"><path d="M2 0h3v1h1v3h-1v1h-3v-1h-1v-3h1zM1 6h5v1h1v5h-7v-5h1z"/></svg>';
/** More places than this are said with a number, a − and a +. */
const MOST_PEOPLE = 12;

/** A crew: one small person for each place, green at work, gold asked for. A click asks for that many. */
export function crew(o: { now: number; want: number; max: number; ask(n: number): void; data?: (n: number) => Data }): HTMLElement {
  const said = `${o.now} au travail, ${o.want} demandés, ${o.max} places`, data = o.data ?? (() => ({}));
  if (o.max > MOST_PEOPLE) {
    return h("span", { class: "ui-row", title: said }, h("b", { class: o.now < o.want ? "warn" : "" }, `${o.now} / ${o.want}`),
      button({ text: "−", mini: true, title: "Un de moins", off: o.want <= 0 && "personne n'est demandé", data: data(o.want - 1), press: () => o.ask(o.want - 1) }),
      button({ text: "+", mini: true, title: "Un de plus", off: o.want >= o.max && "toutes les places sont prises", data: data(o.want + 1), press: () => o.ask(o.want + 1) }));
  }
  return h("span", { class: "ui-crew", title: said, attrs: { role: "group", "aria-label": said } }, ...Array.from({ length: o.max }, (_, i) =>
    h("button", { type: "button", class: i < o.now ? "" : i < o.want ? "wait" : "none", dataset: data(i + 1), attrs: { "aria-label": `Demander ${i + 1}` }, onclick: () => o.ask(i + 1 === o.want ? i : i + 1), innerHTML: MAN })));
}
