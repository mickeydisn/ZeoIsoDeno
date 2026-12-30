/** What the open quarter gives, all its pieces together, for its sheet: homes, storage, trades, knowledge and bonuses. The numbers are those of the rules. Pure. */
import { growsOf } from "@iso-engine/game/growLookup.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { type Gain, kindGains } from "../../../../libs/web/gameUi/build/gains.ts";
import { GRID_NAME } from "../../../../libs/web/gameUi/build/extrasInfo.ts";

export type SheetIcon = "bed" | "worker" | "box" | "book" | "bolt" | "lamp" | "star" | "seat";
export interface SheetRow {
  name: string;
  /** What it gives, in words; empty when its workers say it all. */
  value: string;
  /** How many of this piece stand. */
  times?: number;
  /** Its places of work, all its pieces together. */
  workers?: number;
  /** The good it makes, shown as a picture; else an icon. */
  item?: string;
  icon?: SheetIcon;
}
export interface SheetPart {
  title: string;
  icon: SheetIcon;
  /** The sum of the part, for a tile with a large number; a part without one is a list. */
  total?: { n: string; unit: string };
  rows: SheetRow[];
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("fr-FR");
const many = (n: number, word: string) => `${fmt(n)} ${word}${n > 1 ? "s" : ""}`;

/** What a work building gives the grid and the streets, `n` of it: power, a pole, light. */
export function netGains(work: BuildDef, n: number): { icon: SheetIcon; text: string }[] {
  const out: { icon: SheetIcon; text: string }[] = [];
  if (work.power?.gives) out.push({ icon: "bolt", text: `+${work.power.gives * n} ${GRID_NAME[work.power.grid]}` });
  if (work.pole) out.push({ icon: "bolt", text: `courant à ${work.pole.radius} cases` });
  if (work.light) out.push({ icon: "lamp", text: `lumière à ${work.light.radius} cases` });
  return out;
}

export function sheetOf(s: GameState, rules: Rules, p: Placed): SheetPart[] {
  const def = rules.builds.find((b) => b.id === p.build)!, g = growsOf(rules, p)!;
  const count = new Map<string, number>();
  for (const u of p.grow?.done ?? []) count.set(u.kind, (count.get(u.kind) ?? 0) + u.n);
  const beds = new Map<number, number>(), room = new Map<number, number>(), study = new Map<number, number>();
  const crafts: SheetRow[] = [], bonus: SheetRow[] = [];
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
    const { name } = k, pace = has("pace"), workers = sum("places");
    if (work.school) add(study, work.age, sum("research"));
    else if (pace) crafts.push({ name, times: n, workers, item: pace.item, value: pace.text.replace(/^\S+/, fmt(sum("pace"))) });
    else if (workers) crafts.push({ name, times: n, workers, icon: "worker", value: "" });
    for (const { icon, text } of netGains(work, n)) bonus.push({ name, times: n, icon, value: text });
    for (const key of ["boost", "aura", "haul"]) if (has(key)) bonus.push({ name, times: n, icon: "star", value: `+ ${has(key)!.text}` });
  }
  if (hands) bonus.push({ icon: "worker", name: "Bras en plus", value: `${many(hands, "place")} pour les ateliers` });
  if (porters) bonus.push({ icon: "worker", name: "Porteurs", value: fmt(porters) });
  if (appeal) bonus.push({ icon: "star", name: "Attrait", value: `+${fmt(appeal)}` });
  if (seats) bonus.push({ icon: "seat", name: "Repos", value: many(seats, "place assise").replace("place assises", "places assises") });
  const byAge = (of: Map<number, number>): SheetRow[] => [...of].sort((a, b) => b[0] - a[0]).map(([age, n]) => ({ name: age ? `Âge ${age}` : "Tous les âges", value: fmt(n) }));
  const total = (of: Map<number, number>, unit: string) => {
    const n = [...of.values()].reduce((a, x) => a + x, 0);
    return { n: fmt(n), unit: n > 1 ? `${unit}s` : unit };
  };
  const all = crafts.reduce((a, r) => a + (r.workers ?? 0), 0), trades = crafts.filter((r) => r.workers).length;
  const parts: SheetPart[] = [
    { title: "Résidence", icon: "bed", total: total(beds, "habitant"), rows: byAge(beds) },
    { title: "Travail", icon: "worker", total: { n: fmt(all), unit: all > 1 ? "travailleurs" : "travailleur" }, rows: all ? [{ name: "Métiers", value: fmt(trades) }] : [] },
    { title: def.archive ? "Stockage du savoir" : "Stockage", icon: "box", total: total(room, "pièce"), rows: byAge(room) },
    { title: "Recherche", icon: "book", total: total(study, "chercheur"), rows: byAge(study) },
    { title: "Artisanat", icon: "worker", rows: crafts },
    { title: "Bonus", icon: "star", rows: bonus },
  ];
  return parts.filter((x) => x.rows.length);
}
