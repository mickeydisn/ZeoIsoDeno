/** Why a link between towns carries nothing right now, in the player's words. Pure. */
import { ofThing } from "@iso-engine/game/french.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { levelOf } from "@iso-engine/game/towns/towns.ts";
import { SPECIALITY } from "@iso-engine/game/towns/townLife.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

type Link = NonNullable<GameState["links"]>[number];

const count = (list: { id: string; n: number }[], id: string) => list.filter((x) => x.id === id).reduce((n, x) => n + x.n, 0);

export function linkBlocked(s: GameState, rules: Rules, l: Link): string | null {
  const town = (id: number) => s.towns?.find((t) => t.id === id);
  // 0 is the camp: what lies in its reserves
  const from = l.a === 0 ? s.placed.filter((p) => p.built).flatMap((p) => p.store) : town(l.a)?.stock ?? [];
  if (!count(from, l.item)) return `Bloquée : pas ${ofThing(nameOf(rules, l.item))} au départ.`;
  const to = town(l.b);
  if (!to) return null;
  const level = levelOf(rules, to.level), next = levelOf(rules, to.level + 1);
  const wanted = count(next?.wants ?? [], l.item) - count(to.grows, l.item);
  return wanted <= 0 && count(to.stock, l.item) >= (level?.cap ?? 0) ? `Bloquée : ${to.name} n’a plus de place.` : null;
}

/**
 * What to propose on a new link: what the other end still wants for its next level and this end has; never what
 * the other end makes itself. Towards the camp: the speciality of the sender.
 */
export function linkOffer(s: GameState, rules: Rules, a: number, b: number): string | undefined {
  const town = (id: number) => s.towns?.find((t) => t.id === id);
  const from = town(a), to = town(b);
  const has = a === 0 ? s.placed.filter((p) => p.built).flatMap((p) => p.store) : from?.stock ?? [];
  if (!to) return SPECIALITY[from?.biome ?? ""]?.item ?? has[0]?.id;
  const own = rules.biomes?.find((x) => x.id === to.biome)?.gives ?? [];
  const wants = (levelOf(rules, to.level + 1)?.wants ?? []).filter((w) => count(to.grows, w.id) < w.n && !count(own, w.id));
  return (wants.find((w) => count(has, w.id) > 0) ?? wants[0])?.id ?? has.find((x) => !count(own, x.id))?.id;
}
