/// <reference lib="dom" />
/**
 * What one workshop or post makes, one thin line for each product: what it takes, what it gives, and how much is in
 * the reserves against its limit. The colour of the gauge says how it goes; words only when the player has to act.
 */
import { isOff, placesOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { productLimits, type ProductLimit } from "@iso-engine/game/limits.ts";
import { buildOf, nameOf } from "@iso-engine/game/rules.ts";
import { tickedBuilds } from "@iso-engine/game/tableWork.ts";
import type { BuildDef, Placed, Stack, WorkshopDef } from "@iso-engine/game/types.ts";
import { missingInput, outputRoom } from "@iso-engine/game/workshops.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/flowsNow.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { type Repair, repairOf, runFix, shortWhy } from "../../../../../../libs/web/gameUi/repair.ts";
import { limitText } from "./growOrder.ts";
import { square, squares } from "./squares.ts";
import type { Win } from "./win.ts";
import { recipePicker } from "./workControls.ts";

/** Green: it works. Gold: enough in the reserves. Red: the player has to act. Grey: switched off. */
export type Tone = "run" | "full" | "miss" | "off";

export interface Line extends ProductLimit {
  out: Stack;
  in: Stack[];
  /** Its by-products. */
  by: Stack[];
  w?: WorkshopDef;
  tone: Tone;
  /** What the player has to do; empty: nothing to say. */
  words: string;
  fix: Repair | null;
}

export interface PartModel {
  q: Placed;
  def: BuildDef;
  lines: Line[];
  /** Said when it makes nothing that has a line (a school, a relay, a shop). */
  words: string;
  fix: Repair | null;
  /** What it holds that no line shows: still to be taken. */
  left: Stack[];
}

/** Their reason is read on the line itself: its colour, or the material that is missing. */
const OWN = new Set(["input_empty", "enough_stock", "switched_off"]);

/** One reading for each drawing: the limits and the flows are asked once, whatever the number of lines. */
export function partModel(v: Win, q: Placed): PartModel {
  const { s, rules } = v, def = buildOf(rules, q.build)!, off = isOff(q);
  const limits = new Map(productLimits(s, rules, q, undefined, true).map((l) => [l.item, l]));
  const made: [WorkshopDef | undefined, string, boolean][] = def.tableOf
    ? tickedBuilds(rules, q).map((b) => [b.workshop!, b.workshop!.out[0].id, b.id === q.build])
    : [...limits.keys()].map((id) => [def.workshop, id, true]);
  const f = off ? undefined : flowsNow(s, rules).buildings.find((b) => b.id === q.id);
  const nobody = !off && q.conf?.crew === 0 && placesOf(def, q) > 0;
  const why = nobody ? "Personne n'y travaille" : f?.why && f.status !== "ok" && !OWN.has(f.why.code) ? shortWhy(rules, def, f) : "";
  // the words of the whole building are said once, on the recipe whose turn it is
  const turn = Math.max(0, made.findIndex((m) => m[2]));
  const lines: Line[] = made.map(([w, item, now], i) => {
    const l = limits.get(item)!;
    let tone: Tone = off ? "off" : l.enough ? "full" : why ? "miss" : "run", words = tone === "miss" && i === turn ? why : "";
    // the batch that runs has taken its materials already
    if (tone === "run" && w && !(now && q.cycle !== undefined)) {
      const lack = missingInput(q, w);
      if (lack) tone = "miss", words = `Manque : ${nameOf(rules, lack).toLowerCase()}`;
      else if (!outputRoom(q, w)) tone = "miss", words = "Sortie pleine";
    }
    return { ...l, out: w?.out[0] ?? { id: item, n: 1 }, in: w?.in ?? [], by: w && w.byCap !== undefined ? w.out.slice(1) : [], w, tone, words, fix: null };
  });
  // one repair button, on the first line that is stopped
  const blocked = lines.find((l) => l.tone === "miss"), stuck = blocked || !lines.length && why;
  const fix = stuck && f?.why ? repairOf(s, rules, f, q) : null;
  if (blocked) blocked.fix = fix;
  const shown = new Set(lines.flatMap((l) => [l.out.id, ...l.by.map((o) => o.id)]));
  return { q, def, lines, words: lines.length ? "" : why, fix: lines.length ? null : fix, left: q.store.filter((x) => x.n > 0 && !shown.has(x.id)) };
}

function fixButton(v: Win, fix: Repair): HTMLElement {
  return h("button", { type: "button", class: "i2-fix", onclick: () => {
    runFix(fix.fix, v.on);
    // what is now in hand is used on the ground: the window leaves the way
    if (fix.fix.do !== "set" && fix.fix.do !== "deposit") v.close();
  } }, fix.label);
}

const said = (v: Win, words: string, fix: Repair | null): HTMLElement | null =>
  words || fix ? h("div", { class: "i2-say" }, h("span", {}, words), fix ? fixButton(v, fix) : null) : null;

const picture = (id: string) => h("i", { style: { "background-image": `url(${iconUrl(id)})` } });

function line(v: Win, q: Placed, l: Line): HTMLElement {
  const { s, rules } = v, held = (list: Stack[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  const inputs = l.in.map((i) => {
    const n = held(q.input, i.id), bag = count(s.inventory, i.id) > 0;
    const title = `${nameOf(rules, i.id)} : ${i.n} par fournée, ${n} ici${bag ? " : poser du sac" : ""}`;
    return h("button", { type: "button", class: `i2-rsq${n < i.n ? " short" : ""}`, title, disabled: !bag, attrs: { "aria-label": title }, dataset: { pour: i.id } }, picture(i.id), h("b", {}, String(i.n)));
  });
  const name = nameOf(rules, l.item);
  const made = [name, ...l.by.map((o) => `aussi ${nameOf(rules, o.id).toLowerCase()} (tas : ${held(q.by ?? [], o.id)} / ${l.w!.byCap})`),
    ...(l.w ? [`${l.out.n} en ${Math.round(l.w.seconds)} s`] : [])].join(", ");
  const limit = `${name} : ${l.have} en réserve, ${l.limit === null ? "sans limite" : `limite ${l.limit}`}`;
  const part = l.limit === null ? 1 : Math.min(1, l.have / l.limit);
  return h("div", { class: `i2-rline is-${l.tone}${l.limit === null ? " none" : ""}`, dataset: { item: l.item } },
    h("span", { class: "i2-rins" }, ...inputs),
    h("span", { class: "i2-rto" }, l.in.length ? "→" : ""),
    h("button", { type: "button", class: "i2-rsq out", title: made, attrs: { "aria-label": made }, dataset: { do: `more:${l.item}` } }, picture(l.item), l.out.n > 1 ? h("b", {}, String(l.out.n)) : null),
    h("button", { type: "button", class: "i2-gauge", title: limit, attrs: { "aria-label": `${limit} : changer la limite` }, dataset: { do: `limit:${l.item}` } },
      h("span", { class: "i2-track" }, h("i", { style: { width: `${Math.round(part * 100)}%` } })), h("em", {}, limitText(l.have, l.limit))),
    said(v, l.words, l.fix));
}

/** The recipes to choose from, the lines, and what is left to take. */
export function partBody(v: Win, m: PartModel): HTMLElement[] {
  const picker = recipePicker(v, m.q), words = said(v, m.words, m.fix);
  return [
    ...(picker ? [picker] : []),
    ...m.lines.map((l) => line(v, m.q, l)),
    ...(words ? [words] : []),
    ...(m.left.length ? [squares(m.left.map((x) => square({ id: x.id, n: x.n, title: `Prendre : ${nameOf(v.rules, x.id)} (${x.n})`, data: { empty: x.id } })), 0, "small")] : []),
  ];
}

/** The rows of a window: the same columns all the way down, as wide as its longest recipe. */
export function columns(models: PartModel[], rows: HTMLElement[]): HTMLElement {
  const n = Math.max(0, ...models.flatMap((m) => m.lines.map((l) => l.in.length)));
  return h("div", { class: "i2-rows", style: { "--n": String(n) } }, ...rows);
}
