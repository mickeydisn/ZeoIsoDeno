/// <reference lib="dom" />
/**
 * What one workshop or post makes, one thin line for each product: what it takes, what it gives, and how much is in
 * the reserves against its limit. The colour of the gauge says how it goes; words only when the player has to act.
 */
import { isOff, placesOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { productLimits, type ProductLimit } from "@iso-engine/game/goods/limits.ts";
import { buildOf, nameOf } from "@iso-engine/game/rules/lookup.ts";
import { tickedBuilds } from "@iso-engine/game/work/tableWork.ts";
import type { BuildDef, Placed, Stack, WorkshopDef } from "@iso-engine/game/types.ts";
import { missingInput, outputRoom } from "@iso-engine/game/work/workshops.ts";
import { outCapOf } from "@iso-engine/game/goods/workshopStock.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { levelOf } from "../../../../../../libs/web/gameUi/messages/alerts.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/messages/flowsNow.ts";
import { type Repair, repairOf, runFix, shortWhy } from "../../../../../../libs/web/gameUi/messages/repair.ts";
import { limitText } from "./growOrder.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { bar, bareButton, button, say } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { Win } from "../parts/win.ts";
import { recipePicker } from "./workControls.ts";

const COLOR: Record<Tone, string> = { run: "ok", full: "dim", miss: "warn", off: "off" };

/** Green: it works. Grey: enough in the reserves, or switched off. Amber: the player has to act. */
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
  /** Its reason only waits (grey, as in the troubles): it is not stopped. */
  waits: boolean;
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
      if (lack) tone = "miss", words = `Il manque : ${nameOf(rules, lack).toLowerCase()}`;
      else if (!outputRoom(q, w, outCapOf(s, rules, q, w))) tone = "miss", words = "Plus de place pour ranger";
    }
    return { ...l, out: w?.out[0] ?? { id: item, n: 1 }, in: w?.in ?? [], by: w && w.byCap !== undefined ? w.out.slice(1) : [], w, tone, words, fix: null };
  });
  // one repair button, on the first line that is stopped
  const blocked = lines.find((l) => l.tone === "miss"), stuck = blocked || !lines.length && why;
  const fix = stuck && f?.why ? repairOf(s, rules, f, q) : null;
  if (blocked) blocked.fix = fix;
  // a by-product is taken with the left-overs
  const shown = new Set(lines.map((l) => l.out.id));
  return { q, def, lines, words: lines.length ? "" : why, fix: lines.length ? null : fix, waits: !nobody && !!why && levelOf(f!.why!.code) === "grey", left: q.store.filter((x) => x.n > 0 && !shown.has(x.id)) };
}

export function fixButton(v: Win, fix: Repair): HTMLElement {
  return button({ text: fix.label, mini: true, kind: "go", press: () => {
    runFix(fix.fix, v.on);
    // what is now in hand is used on the ground: the window leaves the way
    if (fix.fix.do !== "set" && fix.fix.do !== "deposit") v.close();
  } });
}

const said = (v: Win, words: string, fix: Repair | null): HTMLElement | null =>
  words || fix ? say(words, "", { actions: [fix ? fixButton(v, fix) : null] }) : null;

function line(v: Win, q: Placed, l: Line): HTMLElement {
  const { s, rules } = v, held = (list: Stack[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  const inputs = l.in.map((i) => {
    const n = held(q.input, i.id), bag = count(s.inventory, i.id) > 0;
    const title = `${nameOf(rules, i.id)} : ${i.n} par fournée, ${n} ici${bag ? " : poser du sac" : ""}`;
    return square({ id: i.id, title, n: i.n, cls: n < i.n ? "short" : "", disabled: !bag, move: "bag", holds: q.id, data: { pour: i.id } });
  });
  const name = nameOf(rules, l.item);
  const made = [name, ...l.by.map((o) => `aussi ${nameOf(rules, o.id).toLowerCase()} (tas : ${held(q.by ?? [], o.id)} / ${l.w!.byCap})`),
    ...(l.w ? [`${l.out.n} en ${Math.round(l.w.seconds)} s`] : [])].join(", ");
  const limit = `${name} : ${l.have} en réserve, ${l.limit === null ? "sans limite" : `limite ${l.limit}`}`;
  const part = l.limit === null ? 0 : Math.min(1, l.have / l.limit);
  const ready = held(q.store, l.item);
  return h("div", { class: `bw-line is-${l.tone}${l.limit === null ? " none" : ""}`, dataset: { item: l.item } },
    h("span", { class: "bw-ins" }, ...inputs),
    h("span", { class: "ui-arrow" }, l.in.length ? "→" : ""),
    square({ id: l.item, title: `${made} : ${ready ? `prendre (${ready})` : "rien à prendre"}`, n: l.out.n > 1 ? l.out.n : undefined, disabled: !ready, move: q.id, data: { take: l.item } }),
    bareButton({ class: "bw-lim", title: limit, attrs: { "aria-label": `${limit} : changer la limite` }, dataset: { do: `limit:${l.item}` } },
      h("b", { class: l.tone === "full" ? "ui-num dim" : "ui-num" }, limitText(l.have, l.limit)), bar(part, "", COLOR[l.tone])),
    said(v, l.words, l.fix));
}

/** The recipes to choose from, the lines, and what is left to take. */
export function partBody(v: Win, m: PartModel): HTMLElement[] {
  const picker = recipePicker(v, m.q), words = said(v, m.words, m.fix);
  return [
    ...(picker ? [picker] : []),
    ...m.lines.map((l) => line(v, m.q, l)),
    ...(words ? [words] : []),
    ...(m.left.length ? [squares(m.left.map((x) => square({ id: x.id, n: x.n, title: `Prendre : ${nameOf(v.rules, x.id)} (${x.n})`, move: m.q.id, data: { take: x.id } })), { across: "line" })] : []),
  ];
}

/** The rows of a window: the same columns all the way down, as wide as its longest recipe. */
export function columns(models: PartModel[], rows: HTMLElement[]): HTMLElement {
  const n = Math.max(0, ...models.flatMap((m) => m.lines.map((l) => l.in.length)));
  return h("div", { class: "ui-stack", style: { "--n": String(n) } }, ...rows);
}
