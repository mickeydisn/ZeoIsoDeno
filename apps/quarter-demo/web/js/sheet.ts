/** What the open quarter gives, all its pieces together, for its sheet: homes, storage, trades, knowledge and bonuses. The numbers are those of the rules. Pure. */
import { growsOf } from "@iso-engine/game/growing.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { type Gain, kindGains } from "../../../../libs/web/gameUi/build/gains.ts";
import { GRID_NAME } from "../../../../libs/web/gameUi/build/extrasInfo.ts";

export interface SheetPart {
  title: string;
  /** What it says, and how much. */
  rows: { name: string; value: string }[];
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");
const many = (n: number, word: string) => `${fmt(n)} ${word}${n > 1 ? "s" : ""}`;

/** What a work building gives the grid and the streets, `n` of it: power, a pole, light. */
export function netGains(work: BuildDef, n: number): string[] {
  const out: string[] = [];
  if (work.power?.gives) out.push(`+${work.power.gives * n} ${GRID_NAME[work.power.grid]}`);
  if (work.pole) out.push(`courant à ${work.pole.radius} cases`);
  if (work.light) out.push(`lumière à ${work.light.radius} cases`);
  return out;
}

export function sheetOf(s: GameState, rules: Rules, p: Placed): SheetPart[] {
  const def = rules.builds.find((b) => b.id === p.build)!, g = growsOf(rules, p)!;
  const count = new Map<string, number>();
  for (const u of p.grow?.done ?? []) count.set(u.kind, (count.get(u.kind) ?? 0) + u.n);
  const beds = new Map<number, number>(), room = new Map<number, number>(), study = new Map<number, number>();
  const crafts: SheetPart["rows"] = [], bonus: SheetPart["rows"] = [];
  const add = (to: Map<number, number>, age: number, n: number) => to.set(age, (to.get(age) ?? 0) + n);
  let hands = 0, porters = 0, seats = 0, appeal = 0;
  if (def.houses) add(beds, def.dwellerAge ?? def.age, def.houses);
  for (const [id, n] of count) {
    const k = g.kinds.find((x) => x.id === id) as GrowKind | undefined;
    if (!k) continue;
    const gives = k.gives ?? {}, work = rules.builds.find((b) => b.id === gives.work?.build);
    const first = kindGains({ s, rules }, def, k, 0), next = n > 1 ? kindGains({ s, rules }, def, k, 1) : [];
    const sum = (key: string) => (first.find((x) => x.key === key)?.n ?? 0) + (n - 1) * (next.find((x) => x.key === key)?.n ?? 0);
    const has = (key: string): Gain | undefined => first.find((x) => x.key === key);
    if (gives.beds) add(beds, gives.dwellerAge ?? def.dwellerAge ?? def.age, gives.beds * n);
    // 0: goods of any age
    if (gives.capacity) add(room, gives.storeAge ?? 0, gives.capacity * n);
    hands += sum("hands"), porters += sum("porters"), seats += sum("seats"), appeal += sum("appeal");
    if (!work) continue;
    const name = n > 1 ? `${k.name} ×${n}` : k.name, pace = has("pace");
    if (work.school) add(study, work.age, sum("research"));
    else if (pace) crafts.push({ name, value: `${pace.text.replace(/^\S+/, fmt(sum("pace")))} · ${many(sum("places"), "place")}` });
    else if (has("places")) crafts.push({ name, value: many(sum("places"), "place") });
    for (const value of netGains(work, n)) bonus.push({ name, value });
    for (const key of ["boost", "aura", "haul"]) if (has(key)) bonus.push({ name, value: `+ ${has(key)!.text}` });
  }
  if (hands) bonus.push({ name: "Bras en plus", value: `${many(hands, "place")} pour les ateliers` });
  if (porters) bonus.push({ name: "Porteurs", value: fmt(porters) });
  if (appeal) bonus.push({ name: "Attrait", value: `+${fmt(appeal)}` });
  if (seats) bonus.push({ name: "Repos", value: many(seats, "place assise").replace("place assises", "places assises") });
  const byAge = (of: Map<number, number>, say: (n: number) => string) =>
    [...of].sort((a, b) => b[0] - a[0]).map(([age, n]) => ({ name: age ? `Âge ${age}` : "Tous les âges", value: say(n) }));
  return [
    { title: "Résidence", rows: byAge(beds, (n) => many(n, "habitant")) },
    { title: def.archive ? "Stockage du savoir" : "Stockage", rows: byAge(room, (n) => `${fmt(n)} pièces`) },
    { title: "Artisanat", rows: crafts },
    { title: "Recherche", rows: byAge(study, (n) => many(n, "place")) },
    { title: "Bonus", rows: bonus },
  ].filter((x) => x.rows.length);
}
