/**
 * What a state shows was paid for, reason by reason (running totals: an age is the difference of two states).
 * Imported by goodsUsed.ts and lib/recipes.ts; prints nothing.
 */
import { lessGift } from "../../../../libs/engine/game/growing/gift.ts";
import { growCost, merged } from "../../../../libs/engine/game/growing/lookup.ts";
import { eachMoving, eachStored } from "../../../../libs/engine/game/goods/holdings.ts";
import type { GameState, Rules, Stack } from "../../../../libs/engine/game/types.ts";

export type Tas = Record<string, number>;
export const plus = (t: Tas, id: string, n: number) => void (t[id] = (t[id] ?? 0) + n);
export const ajoute = (t: Tas, list: readonly Stack[] | undefined, fois = 1) => list?.forEach((x) => plus(t, x.id, x.n * fois));

export interface Etat {
  stock: Tas;
  /** quartier, monument, niveau, outil, route (by tile, see `routes`), mono, attente (sites not yet paid in full). */
  paye: Record<"quartier" | "monument" | "niveau" | "outil" | "mono" | "attente", Tas>;
}

export function etatDe(s: GameState, rules: Rules): Etat {
  const stock: Tas = {}, paye: Etat["paye"] = { quartier: {}, monument: {}, niveau: {}, outil: {}, mono: {}, attente: {} };
  eachStored(s, (id, n) => plus(stock, id, n)), eachMoving(s, (id, n) => plus(stock, id, n));
  const builds = new Map(rules.builds.map((b) => [b.id, b]));
  for (const p of s.placed) {
    const def = builds.get(p.build);
    // what was brought to a rise is counted as used already
    ajoute(stock, p.rise?.got, -1);
    ajoute(paye[p.rise?.kind === "equip" ? "outil" : "niveau"], p.rise?.got);
    ajoute(paye.attente, p.due, -1);
    if (!def) continue;
    // a post's shelf is not counted as made until a carrier takes it
    if (def.extractor) ajoute(stock, p.store, -1);
    if (p.gift?.site) ajoute(paye.attente, def.cost, -1);
    if (def.grows && p.grow) {
      // the block of a monument: the saves show its price was never taken, the stages pay it
      const monument = (kind: string) => !!builds.get(def.grows!.kinds.find((k) => k.id === kind)?.gives?.work?.build ?? "")?.stages?.length;
      ajoute(paye.quartier, lessGift(def.grows, p.gift, growCost(def.grows, merged(p.grow.done.flatMap((d) => monument(d.kind) ? [] : Array(d.n).fill(d.kind))), [], p.grow.price)));
      p.grow.order?.paid?.forEach((l) => ajoute(paye.quartier, l));
    }
    // the first stage is the price of the site itself (counted with the sites)
    if (def.stages?.length && p.stage) def.stages.slice(1, p.stage).forEach((x) => ajoute(paye.monument, x.cost, p.costFactor ?? 1));
    const units = p.grow?.done.reduce((n, d) => n + d.n, 0) ?? 0, size = def.grows ? Math.max(1, Math.ceil(units / 6)) : 1;
    def.levels?.slice(0, (p.level ?? 1) - 1).forEach((l) => ajoute(paye.niveau, l.cost, size));
    if (p.gear) ajoute(paye.outil, rules.recipes.find((r) => r.out.id === p.gear)?.in);
    rules.settings.carriers?.slice(0, p.equip ?? 0).forEach((g) => ajoute(paye.outil, g.cost));
  }
  const m = rules.settings.mono, mono = s.mono;
  if (m && mono) {
    for (const st of mono.stations) ajoute(paye.mono, m[st.kind]);
    for (const t of mono.trains) ajoute(paye.mono, m.train), ajoute(paye.mono, m.wagon, t.wagons);
    ajoute(paye.mono, m.signal, Object.keys(mono.signals).length);
    // the ground under a tile is not known: every tile outside a station is taken as raised
    ajoute(paye.mono, m.raised, Object.values(mono.track).filter((t) => t.station === undefined).length);
  }
  return { stock, paye };
}

/** The paving laid between two states, less half of what it replaced. */
export function routes(avant: GameState["paths"], apres: GameState["paths"], rules: Rules): Tas {
  const out: Tas = {};
  const prix = (k: unknown, fois: number) => {
    const def = rules.settings.pathKinds[(k === true ? "earth" : k) as keyof typeof rules.settings.pathKinds];
    if (def?.item) plus(out, def.item, (def.n ?? 0) * fois), ajoute(out, def.also, fois);
  };
  for (const [k, kind] of Object.entries(apres)) if (avant[k] !== kind) prix(kind, 1), prix(avant[k], -0.5);
  return out;
}
