/** Why a link between towns carries nothing right now, in the player's words. Pure. */
import { nameOf } from "@iso-engine/game/rules.ts";
import { levelOf } from "@iso-engine/game/towns.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

type Link = NonNullable<GameState["links"]>[number];

const count = (list: { id: string; n: number }[], id: string) => list.filter((x) => x.id === id).reduce((n, x) => n + x.n, 0);

export function linkBlocked(s: GameState, rules: Rules, l: Link): string | null {
  const town = (id: number) => s.towns?.find((t) => t.id === id);
  // 0 is the camp: what lies in its reserves
  const from = l.a === 0 ? s.placed.filter((p) => p.built).flatMap((p) => p.store) : town(l.a)?.stock ?? [];
  if (!count(from, l.item)) return `Bloquée : pas de ${nameOf(rules, l.item)} au départ.`;
  const to = town(l.b);
  if (!to) return null;
  const level = levelOf(rules, to.level), next = levelOf(rules, to.level + 1);
  const wanted = count(next?.wants ?? [], l.item) - count(to.grows, l.item);
  return wanted <= 0 && count(to.stock, l.item) >= (level?.cap ?? 0) ? `Bloquée : ${to.name} est plein.` : null;
}
