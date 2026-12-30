/**
 * The shops of the paved street (see CITY.md): a café, a news kiosk and a theatre column take people without
 * work. A shop is open while someone works there and a paved street runs beside it. Each gives one thing.
 * They also get the feast ready that the town asks before the great work of an age opens (`fete`). Pure.
 */
import { paved } from "../towns/cityNeeds.ts";
import type { Ctx } from "../ctx.ts";
import { isOff } from "../conf.ts";
import { buildOf } from "../rules/lookup.ts";
import { toReserves } from "../goods/stock.ts";
import type { BuildDef, GameState, Placed, Rules } from "../types.ts";

export type Shop = "cafe" | "news" | "theatre";
export const SHOPS: Shop[] = ["cafe", "news", "theatre"];
/** Shops of one trade that count, at most. */
export const SHOP_MOST = 3;
/** A café: every workshop faster. A kiosk: free lessons a minute. A theatre: bread, every so many seconds. */
export const CAFE_WORK = 0.04, NEWS_KNOW = 0.25, SHOW_SECONDS = 180, SHOW_BREAD = 5;
/** Seconds of one trade open for one point of the feast. */
export const FETE_SECONDS = 60;
/** The feast also gets ready by itself, at this share of one trade: nobody can be stuck (84 min with no shop). */
export const FETE_ALONE = 0.5;

export const shopOf = (rules: Rules, p: Placed): Shop | undefined => buildOf(rules, p.build)?.shop;

/** Why a shop is closed, in the player's words; null when it is open. */
export function shopClosed(s: GameState, p: Placed): string | null {
  if (!p.built) return "Elle n'est pas finie.";
  if (isOff(p)) return "Tu l'as fermée.";
  if (!paved(s, p)) return "Il faut une rue pavée.";
  if (!s.citizens.some((z) => z.job === p.id && z.phase === "work")) return "Personne n'est encore arrivé.";
  return null;
}

/** How many shops of each trade are open (no more than `SHOP_MOST`). */
export function openShops(s: GameState, rules: Rules): Record<Shop, number> {
  const out: Record<Shop, number> = { cafe: 0, news: 0, theatre: 0 };
  for (const p of s.placed) {
    const shop = shopOf(rules, p);
    if (shop && out[shop] < SHOP_MOST && !shopClosed(s, p)) out[shop]++;
  }
  return out;
}

/** The great work that waits for its feast: every stage paid, and the feast not ready. */
export function feteAsked(s: GameState, rules: Rules): { p: Placed; def: BuildDef; have: number; need: number } | null {
  for (const p of s.placed) {
    const def = p.built ? undefined : rules.builds.find((b) => b.id === p.build);
    if (def?.fete && (p.stage ?? 0) >= (def.stages?.length ?? 0)) return { p, def, have: Math.floor(s.city?.fete ?? 0), need: def.fete };
  }
  return null;
}

/** Points of the feast a minute: one for each trade open. */
const feteSpeed = (open: Record<Shop, number>) => Math.max(FETE_ALONE, SHOPS.filter((k) => open[k]).length);

/** Minutes until the feast that is asked, at the pace of the shops open now; null when none is. */
export function feteMinutes(s: GameState, rules: Rules): number | null {
  const fete = feteAsked(s, rules);
  return fete && Math.max(1, Math.ceil((fete.need - (s.city?.fete ?? 0)) * FETE_SECONDS / 60 / feteSpeed(openShops(s, rules))));
}

/** Once a game second, after the city: what the open shops give, and the feast. */
export function stepShops(c: Ctx, finish: (c: Ctx, p: Placed, def: BuildDef) => void) {
  const { s, rules } = c, city = s.city;
  if (!city) return;
  const open = openShops(s, rules);
  city.know = Math.min(10, city.know + (open.news * NEWS_KNOW) / 60);
  if (open.theatre && s.time >= (city.show ?? 0)) {
    // the first evening is soon after the opening
    if (city.show !== undefined) {
      const n = toReserves(c, "bread", open.theatre * SHOW_BREAD);
      if (n > 0) c.events.push({ type: "show", n });
    }
    city.show = s.time + SHOW_SECONDS;
  }
  const fete = feteAsked(s, rules);
  if (!fete) return;
  if (city.fete === undefined) c.events.push({ type: "feteAsked", build: fete.def.id });
  city.fete = Math.min(fete.need, (city.fete ?? 0) + feteSpeed(open) / FETE_SECONDS);
  if (city.fete >= fete.need - 1e-6) {
    city.fete = fete.need;
    finish(c, fete.p, fete.def);
  }
}
