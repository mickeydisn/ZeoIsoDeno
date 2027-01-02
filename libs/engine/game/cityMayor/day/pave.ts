/** The automatic mayor betters the roads when he has nothing else in hand: one stretch, from the reserves only. */
import { Refusal } from "../../common.ts";
import type { Ctx } from "../../ctx.ts";
import { noted } from "../../history/record.ts";
import { buildOf } from "../../rules/lookup.ts";
import { busiestUpgrade, spareOf } from "../../streets/busiest.ts";
import { repave } from "../../streets/repave.ts";
import { hallOf } from "../hall.ts";

export function paveOne(c: Ctx): void {
  const { s, rules } = c;
  const stored = (item: string) => s.placed.reduce((n, p) => p.built && buildOf(rules, p.build)?.role === "depot" ? n + (p.store.find((x) => x.id === item)?.n ?? 0) : n, 0);
  const next = busiestUpgrade(s, rules, spareOf(s, rules, stored), hallOf(s, rules));
  if (!next) return;
  try {
    repave(c, next.tiles, next.kind, undefined, true);
    noted(c, "repave", next.kind, next.tiles.length);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
  }
}
