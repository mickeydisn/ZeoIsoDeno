/// <reference lib="dom" />
/** The cards that make a building better (its level, what it may become, the tool of its post) and the one that takes it down. */
import { dismantleWhy, refundOf } from "@iso-engine/game/sites/takeDown.ts";
import { say } from "@iso-engine/game/rules.ts";
import { carrierOffer } from "@iso-engine/game/carriers/carrierGear.ts";
import { carryOf } from "@iso-engine/game/research/effects.ts";
import { standingLevel } from "@iso-engine/game/sites/levels.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { postOffer } from "@iso-engine/game/work/tools.ts";
import { actionsOf, levelOffer } from "@iso-engine/game/sites/upgrade.ts";
import type { Placed, Stack } from "@iso-engine/game/types.ts";
import { BRING_NOTE, riseSaid } from "../../../../../../libs/web/gameUi/build/riseText.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { levelStars, levelWhy } from "../../../../../../libs/web/gameUi/build/levelText.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { itemPicture, price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, button, note, row, stack } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile, type TileOptions } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import type { Delayed } from "../parts/delayed.ts";
import { intoLines, levelLines, wholeLoss } from "../../../../../../libs/web/gameUi/build/gains.ts";
import type { Win } from "../parts/win.ts";
import { openBuilds } from "@iso-engine/game/rules/lookup.ts";

/** What `q` can get now. Empty: it has nothing to get. */
export const improveCards = (v: Win, q: Placed): HTMLElement[] => improvements(v, q).map((x) => x.card);

/** The same, each with the age it belongs to. `name`: said before, for a part; `age`: that of `q`, said on its cards. */
export function improvements(v: Win, q: Placed, name = "", age?: number): { card: HTMLElement; age?: number }[] {
  const { s, rules } = v, def = rules.builds.find((b) => b.id === q.build)!, out: { card: HTMLElement; age?: number }[] = [], of = name ? `${name} : ` : "";
  // one improvement at a time: while one waits for its materials, it alone is shown
  if (q.rise) return [{ card: riseCard(v, q, of, age), age }];
  const add = (c: TileOptions, its = age) => out.push({ card: tile({ ...c, corner: its ? `Âge ${its}` : undefined }), age: its });
  const offer = q.built && !q.part ? levelOffer(s, rules, q) : null;
  const brought = (cost: Stack[]) => cost.some((c) => count(s.inventory, c.id) < c.n) ? BRING_NOTE : "";
  if (offer) {
    const others = s.placed.filter((x) => x.build === q.build && x.built && levelOffer(s, rules, x)?.why === null).length;
    add({
      name: `${of}Améliorer`, picture: picture(buildPicture(def, s.age)), note: [def.levels ? levelStars(standingLevel(def, q), def.levels.length + 1) : "", offer.why ? "" : brought(offer.next.cost)].filter(Boolean).join(" · "), gains: levelLines(v, q, offer.next.level),
      cost: price(rules, offer.next.cost, { s }), why: offer.why ? levelWhy(rules, offer.why) : "", disabled: !!offer.why, data: { change: "level" },
      press: () => v.on.act({ type: "levelUp", id: q.id }),
    });
    if (others > 1) add({ name: `Tous (${others})`, picture: picture(buildPicture(def, s.age)), note: "Chacun de ceux qui le peuvent", gains: levelLines(v, q, offer.next.level), data: { change: "level-all" }, press: () => v.on.act({ type: "levelUpAll", build: q.build }) });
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
      name: `${of}${a.action === "upgrade" ? "Améliorer en" : "Reconvertir en"} ${into.name}`, picture: picture(buildPicture(into, s.age)), gains: intoLines(v, q, into), cost: price(rules, a.cost ?? [], { s }), note: brought(a.cost ?? []), data: { change: a.action },
      press: () => v.on.act(a.action === "upgrade" ? { type: "upgrade", id: q.id, build: into.id } : { type: "reconvert", id: q.id, into: into.id }),
    }, age && into.age); // what it becomes may be of a later age
  }
  const tool = postOffer(s, rules, q);
  if (tool) {
    const bill = rules.recipes.find((r) => r.out.id === tool.id)?.in ?? [];
    add({
      note: brought(bill),
      name: `${of}Donner au poste : ${tool.name}`, picture: itemPicture(tool.id),
      gains: [{ text: `+ ${10 * ((tool.use?.tier ?? 0) - (rules.items.find((i) => i.id === q.gear)?.use?.tier ?? 0))} % plus vite` }],
      cost: price(rules, bill, { s }), data: { change: "equip" }, press: () => v.on.act({ type: "equip", id: q.id }),
    });
  }
  return out;
}

/** The equipment of the carriers of a storage: the load before and after, or why it is closed. */
function carriersCard(v: Win, q: Placed, of: string): TileOptions | null {
  const { s, rules } = v, offer = carrierOffer(s, rules, q);
  const relay = offer && s.placed.find((x) => x.part?.of === q.id && rules.builds.find((b) => b.id === x.build)?.role === "relay");
  if (!offer || !relay) return null;
  const { next, why } = offer, cost = next.cost;
  const after = { ...s, placed: s.placed.map((x) => x === q ? { ...x, equip: next.level } : x) };
  const brought = cost.some((c) => count(s.inventory, c.id) < c.n) ? BRING_NOTE : "";
  return {
    name: `${of}${next.name}`, picture: picture(buildPicture(rules.builds.find((b) => b.id === q.build)!, s.age)), note: [levelStars(offer.level + 1, rules.settings.carriers!.length + 1), why ? "" : brought].filter(Boolean).join(" · "),
    gains: [{ text: `Charge des porteurs : ${carryOf(s, rules, relay)} → ${carryOf(after, rules, relay)}` }],
    cost: price(rules, cost, { s }), why: why ? say(rules, why.code, why.vars) : "", disabled: !!why, data: { change: "carriers" },
    press: () => v.on.act({ type: "equip", id: q.id }),
  };
}

/** The improvement that waits: each material, what is brought of what is needed, and what can be done. */
function riseCard(v: Win, q: Placed, of: string, age?: number): HTMLElement {
  const { s, rules } = v, said = riseSaid(s, rules, q)!, def = rules.builds.find((b) => b.id === q.build)!;
  return stack(
    tile({
      name: `${of}Amélioration commandée`, corner: age ? `Âge ${age}` : undefined, picture: picture(buildPicture(def, s.age)), note: said.what,
      gains: said.materials.map((m) => ({ text: `${m.name} : ${m.have} / ${m.need}`, item: m.id })),
      why: said.why || "Les villageois apportent le reste.", data: { rising: "1" },
    }),
    row(
      said.bag ? button({ text: "Apporter du sac", kind: "go", data: { change: "rise-bring" }, press: () => v.on.act({ type: "riseBring", id: q.id }) }) : null,
      button({ text: "Annuler", data: { change: "rise-cancel" }, press: () => v.on.act({ type: "riseCancel", id: q.id }) })));
}

/** The levels of a building, when nothing more can be got. */
export function levelNotes(v: Win): HTMLElement[] {
  const { def, p } = v;
  if (!def.levels || !p.built || p.part || standingLevel(def, p) <= def.levels.length) return [];
  return [note(`${levelStars(def.levels.length + 1, def.levels.length + 1)} Au plus haut !`, "gold")];
}

/** "Démolir": one click, the order leaves a moment later. Nothing for a part, a wreck or the totem. */
export function demolishCard(v: Win, wait: Delayed, name = "Démolir"): HTMLElement[] {
  const { s, rules, p, def, on } = v;
  if (!on.remove || def.salvage || p.part || def.removable) return [];
  const no = dismantleWhy(s, rules, p), going = !!wait.waiting();
  const back = no ? [] : refundOf(s, rules, p);
  return [tile({
    name, picture: picture(buildPicture(def, s.age)), on: going || undefined,
    gains: wholeLoss(v, p),
    cost: no ? null : back.length ? price(rules, back, { text: "Rendu :" }) : h("small", {}, "Rien à rendre"),
    why: no ? say(rules, no.code, no.vars) : "", disabled: !!no || going, data: { down: "1" },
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
  const line = apart(h("b", {}, `${w.text} dans ${w.left} s`), button({ text: "Annuler", kind: "go", press: () => (wait.cancel(), redraw()) }));
  line.setAttribute("role", "status");
  return [line];
}
