/// <reference lib="dom" />
/** The cards that make a building better (its level, what it may become, the tool of its post) and the one that takes it down. */
import { dismantleWhy, refundOf } from "@iso-engine/game/takeDown.ts";
import { openBuilds, say } from "@iso-engine/game/rules.ts";
import { carrierOffer } from "@iso-engine/game/carrierGear.ts";
import { carryOf } from "@iso-engine/game/effects.ts";
import { standingLevel } from "@iso-engine/game/levels.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { postOffer } from "@iso-engine/game/tools.ts";
import { actionsOf, levelOffer } from "@iso-engine/game/upgrade.ts";
import type { Placed, Stack } from "@iso-engine/game/types.ts";
import { BRING_NOTE, riseSaid } from "../../../../../../libs/web/gameUi/build/riseText.ts";
import { h, writeLocal } from "../../../../../../libs/web/dom.ts";
import { arrowsOn } from "../../../../../../libs/web/gameUi/build/levelCard.ts";
import { levelStars, levelWhy } from "../../../../../../libs/web/gameUi/build/levelText.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { picture } from "../icons.ts";
import { type Card, card, prices } from "./cards.ts";
import type { Delayed } from "./delayed.ts";
import { intoLines, levelLines, wholeLoss } from "../../../../../../libs/web/gameUi/build/gains.ts";
import type { Win } from "./win.ts";

/** What `q` can get now. Empty: it has nothing to get. */
export const improveCards = (v: Win, q: Placed): HTMLElement[] => improvements(v, q).map((x) => x.card);

/** The same, each with the age it belongs to. `name`: said before, for a part; `age`: that of `q`, said on its cards. */
export function improvements(v: Win, q: Placed, name = "", age?: number): { card: HTMLElement; age?: number }[] {
  const { s, rules } = v, def = rules.builds.find((b) => b.id === q.build)!, out: { card: HTMLElement; age?: number }[] = [], of = name ? `${name} : ` : "";
  // one improvement at a time: while one waits for its materials, it alone is shown
  if (q.rise) return [{ card: riseCard(v, q, of, age), age }];
  const add = (c: Card, its = age) => out.push({ card: card({ ...c, age: its }), age: its });
  const offer = q.built && !q.part ? levelOffer(s, rules, q) : null;
  const brought = (cost: Stack[]) => cost.some((c) => count(s.inventory, c.id) < c.n) ? BRING_NOTE : "";
  if (offer) {
    const others = s.placed.filter((x) => x.build === q.build && x.built && levelOffer(s, rules, x)?.why === null).length;
    add({
      name: `${of}Améliorer`, picture: picture(buildPicture(def, s.age)), note: def.levels ? levelStars(standingLevel(def, q), def.levels.length + 1) : "", lines: levelLines(v, q, offer.next.level),
      cost: prices(rules, offer.next.cost, s, offer.next.cost.length ? "Coût :" : ""), reason: offer.why ? levelWhy(rules, offer.why) : brought(offer.next.cost), disabled: !!offer.why, data: { change: "level" },
      press: () => v.on.act({ type: "levelUp", id: q.id }),
    });
    if (others > 1) add({ name: `Tous (${others})`, picture: picture(buildPicture(def, s.age)), note: "Chacun de ceux qui le peuvent :", lines: levelLines(v, q, offer.next.level), data: { change: "level-all" }, press: () => v.on.act({ type: "levelUpAll", build: q.build }) });
  }
  const gear = carriersCard(v, q, of);
  if (gear) add(gear);
  const changes = q.built ? actionsOf(s, rules, q.id).filter((a) => a.action === "upgrade" || a.action === "reconvert") : [];
  // a composed building it may become is offered once it is open
  const open = new Set(changes.length ? openBuilds(s, rules).map((b) => b.id) : []);
  for (const a of changes) {
    const into = rules.builds.find((b) => b.id === a.build);
    if (!into || into.grows && !open.has(into.id)) continue;
    add({
      name: `${of}${a.action === "upgrade" ? "Améliorer en" : "Reconvertir en"} ${into.name}`, picture: picture(buildPicture(into, s.age)), lines: intoLines(v, q, into), cost: prices(rules, a.cost ?? [], s, a.cost?.length ? "Coût :" : ""), reason: brought(a.cost ?? []), data: { change: a.action },
      press: () => v.on.act(a.action === "upgrade" ? { type: "upgrade", id: q.id, build: into.id } : { type: "reconvert", id: q.id, into: into.id }),
    }, age && into.age); // what it becomes may be of a later age
  }
  const tool = postOffer(s, rules, q);
  if (tool) {
    const bill = rules.recipes.find((r) => r.out.id === tool.id)?.in ?? [];
    add({
      reason: brought(bill),
      name: `${of}Donner au poste : ${tool.name}`, picture: h("i", { class: "i2-pic-it", style: { "background-image": `url(${iconUrl(tool.id)})` } }),
      lines: [{ text: `+ ${10 * ((tool.use?.tier ?? 0) - (rules.items.find((i) => i.id === q.gear)?.use?.tier ?? 0))} % plus vite` }],
      cost: prices(rules, bill, s), data: { change: "equip" }, press: () => v.on.act({ type: "equip", id: q.id }),
    });
  }
  return out;
}

/** The equipment of the carriers of a storage: the load before and after, or why it is closed. */
function carriersCard(v: Win, q: Placed, of: string): Card | null {
  const { s, rules } = v, offer = carrierOffer(s, rules, q);
  const relay = offer && s.placed.find((x) => x.part?.of === q.id && rules.builds.find((b) => b.id === x.build)?.role === "relay");
  if (!offer || !relay) return null;
  const { next, why } = offer, cost = next.cost;
  const after = { ...s, placed: s.placed.map((x) => x === q ? { ...x, equip: next.level } : x) };
  const brought = cost.some((c) => count(s.inventory, c.id) < c.n) ? BRING_NOTE : "";
  return {
    name: `${of}${next.name}`, picture: picture(buildPicture(rules.builds.find((b) => b.id === q.build)!, s.age)), note: levelStars(offer.level + 1, rules.settings.carriers!.length + 1),
    lines: [{ text: `Charge des porteurs : ${carryOf(s, rules, relay)} → ${carryOf(after, rules, relay)}` }],
    cost: prices(rules, cost, s, cost.length ? "Coût :" : ""), reason: why ? say(rules, why.code, why.vars) : brought, disabled: !!why, data: { change: "carriers" },
    press: () => v.on.act({ type: "equip", id: q.id }),
  };
}

/** The improvement that waits: each material, what is brought of what is needed, and what can be done. */
function riseCard(v: Win, q: Placed, of: string, age?: number): HTMLElement {
  const { s, rules } = v, said = riseSaid(s, rules, q)!, def = rules.builds.find((b) => b.id === q.build)!;
  const button = (what: string, text: string, act: () => void) => h("button", { type: "button", class: "i2-go", dataset: { change: what }, onclick: act }, text);
  return h("div", { class: "i2-rise" },
    card({
      name: `${of}Amélioration commandée`, age, picture: picture(buildPicture(def, s.age)), note: said.what,
      lines: said.materials.map((m) => ({ text: `${m.name} : ${m.have} / ${m.need}`, item: m.id })),
      reason: said.why || "Les villageois apportent le reste.", data: { rising: "1" },
    }),
    ...(said.bag ? [button("rise-bring", "Apporter du sac", () => v.on.act({ type: "riseBring", id: q.id }))] : []),
    button("rise-cancel", "Annuler", () => v.on.act({ type: "riseCancel", id: q.id })));
}

/** The levels of a building, when nothing more can be got; and the arrows over those that can rise. */
export function levelNotes(v: Win): HTMLElement[] {
  const { def, p } = v;
  if (!def.levels || !p.built || p.part) return [];
  const top = standingLevel(def, p) > def.levels.length;
  const said = () => `Flèches de montée sur la carte : ${arrowsOn() ? "oui" : "non"}`;
  const toggle = h("button", { type: "button", class: "i2-quiet", onclick: (e?: Event) => {
    writeLocal("zeoiso-fleches", { off: arrowsOn() });
    // the button on the screen may be an older one that stayed (shell/steady.ts)
    ((e?.currentTarget ?? toggle) as HTMLElement).textContent = said();
  } }, said());
  return [...(top ? [h("p", { class: "i2-note" }, `${levelStars(def.levels.length + 1, def.levels.length + 1)} Au plus haut !`)] : []), toggle];
}

/** "Démolir": one click, the order leaves a moment later. Nothing for a part, a wreck or the totem. */
export function demolishCard(v: Win, wait: Delayed, name = "Démolir"): HTMLElement[] {
  const { s, rules, p, def, on } = v;
  if (!on.remove || def.salvage || p.part || def.removable) return [];
  const no = dismantleWhy(s, rules, p), going = !!wait.waiting();
  const back = no ? [] : refundOf(s, rules, p);
  return [card({
    name, picture: picture(buildPicture(def, s.age)), cls: `down${going ? " going" : ""}`,
    lines: wholeLoss(v, p),
    cost: no ? null : prices(rules, back, undefined, back.length ? "Rendu :" : "Rien à rendre") ?? h("span", { class: "i2-prices" }, "Rien à rendre"),
    reason: no ? say(rules, no.code, no.vars) : "", disabled: !!no || going, data: { down: "1" },
    press: () => {
      wait.start(`Démolition de ${def.name}`, () => on.remove!(p.id));
      v.redraw();
    },
  })];
}

/** The line of the foot while a demolition can still be taken back. */
export function waitLine(wait: Delayed, redraw: () => void): HTMLElement[] {
  const w = wait.waiting();
  if (!w) return [];
  return [h("div", { class: "i2-line i2-wait", attrs: { role: "status" } }, h("b", {}, `${w.text} dans ${w.left} s`), h("button", { type: "button", class: "i2-go", onclick: () => (wait.cancel(), redraw()) }, "Annuler"))];
}
