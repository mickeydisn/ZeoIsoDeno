/// <reference lib="dom" />
/** What is won and what is lost, in short lines, for the cards of « Amélioration ». The numbers come from the rules. */
import { placesOf } from "@iso-engine/game/conf.ts";
import { dwellerOf } from "@iso-engine/game/people/dwellers.ts";
import { capacityOf, extractorOf, levelSpeed, sizeOf } from "@iso-engine/game/sites/levels.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { STORE_STACK } from "@iso-engine/game/goods/stacks.ts";
import { isCourtTarget } from "@iso-engine/game/growing/types.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { bedsOf } from "@iso-engine/game/research/effects.ts";
import { bedsText } from "../messages/dwellerText.ts";
import { promised } from "../windows/machine.ts";

export interface Line {
  /** Said as it is, its sign included. */
  text: string;
  down?: boolean;
  /** An item shown as a picture after the text. */
  item?: string;
}

/** A thing a building or a unit gives: how much (absent: it has it or not), in words, and the item made. */
export interface Gain {
  key: string;
  n?: number;
  text: string;
  item?: string;
}

type Ctx = { s: GameState; rules: Rules };

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");
const s_ = (n: number) => (n > 1 ? "s" : "");
const of = (name: string) => `${/^[aeiouyéèêàâîôûh]/i.test(name) ? "d’" : "de "}${name}`;
const piles = (pieces: number) => pieces / STORE_STACK;

/** What a building does by being there, whoever works in it. */
function presence(v: Ctx, def: BuildDef): Gain[] {
  const out: Gain[] = [];
  const b = def.boost, h = def.haul;
  if (b) out.push({ key: "boost", n: b.bonus, text: `${fmt(b.bonus * 100)} % aux ateliers à ${b.radius} cases` });
  if (def.aura) out.push({ key: "aura", n: def.aura.bonus, text: `${fmt(def.aura.bonus * 100)} % aux postes à ${def.aura.radius} cases` });
  if (h) out.push({ key: "haul", text: `porteurs à ${h.radius} cases : +${fmt(h.load * 100)} % de charge, +${fmt(h.speed * 100)} % de vitesse` });
  if (def.herd) out.push({ key: "herd", n: def.herd.max, text: `${def.herd.max} ${def.herd.name.toLowerCase()} au plus, à acheter` });
  if (def.shop) out.push({ key: "shop", text: def.shop === "cafe" ? "ateliers plus rapides quand il est ouvert" : def.shop === "news" ? "la recherche avance" : "du pain après les spectacles" });
  if (def.appeal) out.push({ key: "appeal", n: def.appeal, text: `${def.appeal} d’attrait : arrivées plus tôt` });
  return out;
}

/** What one unit of the kind `k` gives to the growing building `def` that already has `has` of them. */
export function kindGains(v: Ctx, def: BuildDef, k: GrowKind, has: number): Gain[] {
  const g = k.gives ?? {}, w = g.work, work = v.rules.builds.find((b) => b.id === w?.build), out: Gain[] = [];
  if (isCourtTarget(k.target)) {
    const more = Math.max(0, ...def.grows!.kinds.map((x) => x.perYard ?? 0));
    if (more) out.push({ key: "yard", n: more, text: `${more} morceaux de rangement permis` });
  }
  if (g.beds) out.push({ key: "beds", n: g.beds, text: bedsText(dwellerOf(def, k.id)?.kind ?? g.dweller, g.beds) });
  if (g.capacity) out.push({ key: "capacity", n: g.capacity, text: `${fmt(piles(g.capacity))} pile${s_(piles(g.capacity))}${def.archive ? " de savoir" : ""}${g.storeAge ? `, âge ${g.storeAge}` : ""} (${g.capacity} pièces)` });
  if (g.hands) out.push({ key: "hands", n: g.hands, text: `${g.hands} place${s_(g.hands)} pour tout atelier` });
  if (w?.porters) {
    const who = v.rules.builds.find((b) => b.id === w.build)?.carry ? "transporteur" : "porteur";
    out.push({ key: "porters", n: w.porters, text: `${w.porters} ${who}${s_(w.porters)}` });
  }
  if (work) {
    // a trading post has its merchants by route: its card says the most it can have
    const places = w!.porters ? 0 : work.role === "trade" ? work.places ?? 0 : placesOf(work, { part: { of: 0, kind: k.id, n: 1 } } as Placed);
    if (work.school) out.push({ key: "research", n: places, text: `${places} places de recherche, âge ${work.age}` });
    else if (places) out.push({ key: "places", n: places, text: `${places} place${s_(places)} ${of((work.tableOf || work.role === "table" ? k.name : work.name).toLowerCase())}` });
    // each person after the first counts for 80 % at a workshop (conf.crewFactor)
    const pace = work.school ? undefined : promised(v.s, v.rules, work)[0];
    if (pace) {
      const n = pace.n * (has && work.workshop ? 0.8 : 1);
      out.push({ key: "pace", n, item: pace.id, text: `${fmt(n)} ${nameOf(v.rules, pace.id).toLowerCase()}/min` });
    }
    if (w!.worked && !has) out.push({ key: "worked", text: `travail à ${fmt(w!.worked * 100)} % de ta vitesse` });
    const reach = work.extractor?.radius ?? work.planter?.radius ?? work.haul?.radius;
    if (!has && reach && !work.haul) out.push({ key: "reach", n: reach, text: `portée de ${reach} cases` });
    if (has && w!.radius) out.push({ key: "reach", n: w!.radius, text: `${w!.radius} cases de portée` });
    if (work.planter) out.push({ key: "plants", item: work.planter.item, text: `plante ${fmt(work.planter.perMin)}/min` });
    if (!has) out.push(...presence(v, work).filter((x) => x.key !== "appeal"));
    out.push(...presence(v, work).filter((x) => x.key === "appeal"));
  }
  const seats = (k.seats ?? work?.seats)?.n;
  if (seats) out.push({ key: "seats", n: seats, text: `${seats} place${s_(seats)} assise${s_(seats)}` });
  return out.length ? out : [{ key: "decor", text: "Décor" }];
}

const signed = (list: Gain[], down = false): Line[] => list.map((g) => ({ text: `${down ? "−" : "+"} ${g.text}`, item: g.item, ...(down ? { down } : {}) }));
export const gainLines = (list: Gain[]): Line[] => signed(list);
export const lossLines = (list: Gain[]): Line[] => signed(list, true);

/** What a building that does not grow gives as it stands (`p`: its level, what it holds). */
function buildingGains(v: Ctx, def: BuildDef, p: Placed): Gain[] {
  const q: Placed = { ...p, build: def.id, built: true }, out: Gain[] = [];
  const beds = def.houses ? bedsOf(v.s, v.rules, q, true) : 0, cap = capacityOf(def, q), places = placesOf(def, q);
  if (beds) out.push({ key: "beds", n: beds, text: bedsText(dwellerOf(def)?.kind, beds) });
  if (cap) out.push({ key: "capacity", n: cap, text: `${cap} pièces rangées` });
  if (def.role === "relay") { if (places) out.push({ key: "porters", n: places, text: `${places} ${def.carry ? "transporteur" : "porteur"}${s_(places)}` }); }
  else if (def.school) out.push({ key: "research", n: places, text: `${places} places de recherche` });
  else if (places) out.push({ key: "places", n: places, text: `${places} place${s_(places)} de travail` });
  const pace = def.school ? undefined : promised(v.s, v.rules, def)[0];
  if (pace) {
    const n = pace.n * levelSpeed(def, q);
    out.push({ key: `pace:${pace.id}`, n, item: pace.id, text: `${fmt(n)} ${nameOf(v.rules, pace.id).toLowerCase()}/min` });
  }
  const reach = extractorOf(def, q)?.radius;
  if (reach) out.push({ key: "reach", n: reach, text: `portée de ${reach} cases` });
  if (def.grows) out.push({ key: "size", n: sizeOf(def, q), text: `jusqu’à ${sizeOf(def, q)} morceaux à bâtir` });
  return [...out, ...presence(v, def)];
}

/** What a whole building gives, as the gains the loss of it takes away. */
export function wholeGains(v: Ctx, p: Placed): Gain[] {
  const def = v.rules.builds.find((b) => b.id === p.build)!;
  if (!def.grows) {
    const list = buildingGains(v, def, p);
    return list.length ? list : [{ key: "self", text: def.name }];
  }
  const parts = v.s.placed.filter((q) => q.part?.of === p.id);
  const kind = (q: Placed) => def.grows!.kinds.find((k) => k.id === q.part!.kind);
  const work = (q: Placed) => v.rules.builds.find((b) => b.id === q.build)!;
  const beds = def.houses ? bedsOf(v.s, v.rules, p, true) : 0, cap = capacityOf(def, p);
  const porters = parts.reduce((n, q) => n + (work(q).carry ? 0 : q.part!.porters ?? 0), 0);
  const places = (school: boolean) => parts.filter((q) => !!work(q).school === school && q.part!.porters === undefined).reduce((n, q) => n + placesOf(work(q), q), 0);
  const appeal = parts.reduce((n, q) => n + (work(q).appeal ?? 0) * q.part!.n, 0);
  const trades = parts.filter((q) => placesOf(work(q), q) > 0 && q.part!.porters === undefined).map((q) => kind(q)?.name ?? work(q).name);
  const out: Gain[] = [];
  if (beds) out.push({ key: "beds", text: `${beds} lit${s_(beds)}` });
  if (cap) out.push({ key: "capacity", text: `${fmt(piles(cap))} piles (${cap} pièces)` });
  if (trades.length) out.push({ key: "trades", text: trades.length > 2 ? `${trades.length} métiers` : trades.join(", ") });
  if (places(false)) out.push({ key: "places", text: `${places(false)} place${s_(places(false))} de travail` });
  if (places(true)) out.push({ key: "research", text: `${places(true)} places de recherche` });
  if (porters) out.push({ key: "porters", text: `${porters} porteurs` });
  if (appeal) out.push({ key: "appeal", text: `${appeal} d’attrait` });
  return out.length ? out : [{ key: "self", text: def.name }];
}

/** All that leaves with the whole building, its parts with it. */
export function wholeLoss(v: Ctx, p: Placed): Line[] {
  return lossLines(wholeGains(v, p));
}

/** From what it gives to what it would give: « 80 → 160 pièces rangées »; what goes is lost, what comes is won. */
function change(before: Gain[], after: Gain[]): Line[] {
  const up: Line[] = [], down: Line[] = [];
  for (const a of after) {
    const b = before.find((x) => x.key === a.key);
    if (!b) up.push(...gainLines([a]));
    else if (a.n !== undefined && b.n !== undefined && a.n !== b.n) (a.n > b.n ? up : down).push({ text: `${fmt(b.n)} → ${a.text}`, item: a.item, ...(a.n < b.n ? { down: true } : {}) });
  }
  down.push(...lossLines(before.filter((b) => !after.some((a) => a.key === b.key))));
  // one loss at least stays in sight
  return [...up.slice(0, down.length ? 3 : up.length), ...down, ...up.slice(down.length ? 3 : up.length)];
}

export const levelLines = (v: Ctx, p: Placed, level: number): Line[] => {
  const def = v.rules.builds.find((b) => b.id === p.build)!, rise = def.levels![level - 2];
  const after = { ...p, level: level as Placed["level"] };
  if (rise.gain === "size") {
    const size = { text: `${sizeOf(def, p)} → ${def.grows!.sizes![level - 1]} morceaux à bâtir` };
    if (!def.houses) return [size];
    const now = bedsOf(v.s, v.rules, p, true), then = bedsOf(v.s, v.rules, after, true);
    return then > now ? [size, { text: `${now} → ${then} lits` }] : [size];
  }
  return change(buildingGains(v, def, p), buildingGains(v, def, after));
};

export const intoLines = (v: Ctx, p: Placed, into: BuildDef): Line[] => {
  const def = v.rules.builds.find((b) => b.id === p.build)!;
  const fresh = { ...p, level: undefined, gear: undefined, conf: undefined, grow: undefined, part: undefined };
  const out = change(buildingGains(v, def, p), buildingGains(v, into, fresh));
  return out.length ? out : [{ text: `+ ${into.name}` }];
};
