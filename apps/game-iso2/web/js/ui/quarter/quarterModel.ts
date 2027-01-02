/** A quarter in figures and words: its three measures, its families of trades, why a block is closed. Pure (`GrowView`). */
import { BONUS_WORDS } from "@iso-engine/game/quarters/texts.ts";
import { counted } from "../../../../../../libs/engine/game/growing/free.ts";
import { partReach } from "@iso-engine/game/growing/parts.ts";
import { roomContext } from "@iso-engine/game/quarters/room.ts";
import { sizeOf } from "@iso-engine/game/sites/levels.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import type { BonusOn } from "@iso-engine/game/quarters/types.ts";
import { studyText } from "../../../../../../libs/web/gameUi/build/groupPieces.ts";
import { kindColor } from "../../../../../../libs/web/gameUi/pictures/growZones.ts";
import type { GrowView } from "./growView.ts";
import { addUnit } from "./growOrder.ts";
import { growRoom } from "@iso-engine/game/growing/room.ts";

export type Filter = "" | "u" | "c" | "b" | "d";
export const FILTERS: [Filter, string][] = [["", "Tout"], ["u", "Métiers"], ["c", "Cours"], ["b", "Bonus"], ["d", "Décor et repos"]];
/** The filter a block goes under. */
export const filterOf = (k: GrowKind): Filter => k.way || k.role === "court" ? "c" : k.role === "bonus" || k.role === "key" ? "b" : k.role ? "d" : "u";

export const settings = (v: GrowView) => v.rules.settings.quarters!;
const kindOf = (v: GrowView, id: string) => v.g.kinds.find((k) => k.id === id);
/** Blocks of each kind: those built, and with the order. */
function counts(v: GrowView): { done: Map<string, number>; all: Map<string, number> } {
  const done = new Map<string, number>(), all = new Map<string, number>();
  for (const u of v.p.grow!.done) done.set(u.kind, (done.get(u.kind) ?? 0) + u.n);
  for (const [k, n] of done) all.set(k, n);
  for (const u of v.units) all.set(u.kind, (all.get(u.kind) ?? 0) + u.n);
  return { done, all };
}

export const size = (v: GrowView) => ({ n: counted(v.g, v.p.grow!.done) + counted(v.g, v.units), max: v.room.max });

export interface Meter {
  label: string;
  value: string;
  /** One mark each: "on" built, "new" ordered, "" free. */
  pips: ("on" | "new" | "")[];
  note: string;
}

const pips = (max: number, on: number, more = 0): Meter["pips"] => Array.from({ length: Math.min(30, Math.max(1, max)) }, (_, i) => i < on ? "on" : i < on + more ? "new" : "");

export function meters(v: GrowView): Meter[] {
  const q = v.room.quarter!, set = settings(v), { done } = counts(v), family = v.g.family;
  const useful = [...done].reduce((n, [id, m]) => n + (kindOf(v, id) && !kindOf(v, id)!.role && !kindOf(v, id)!.way ? m : 0), 0);
  const court = v.g.kinds.find((k) => k.role === "court" && k.places);
  const places: Meter = { label: "Bâtiments", value: `${q.places.used} / ${q.places.max}`, pips: pips(q.places.max, useful, q.places.used - useful), note: court ? `${court.name} : ${court.places} bâtiments de plus` : "" };

  const comfort = v.s.age >= set.from.comfort, cap = family === "harvest" || family === "mine" || family === "farm" ? set.caps.land : set.caps.bonus;
  const sums = new Map<BonusOn, number>(), from: string[] = [];
  for (const [id, n] of done) {
    const k = kindOf(v, id);
    if (!n || !k?.bonus) continue;
    from.push(k.name);
    for (const b of k.bonus) sums.set(b.on, (sums.get(b.on) ?? 0) + b.n);
  }
  const best = [...sums].sort((a, b) => b[1] - a[1])[0], worth = best ? Math.min(cap, best[1]) : 0;
  const bonus: Meter = {
    label: "Bonus", value: comfort && best ? `+ ${worth} % ${BONUS_WORDS[best[0]].word}` : "0 %", pips: pips(3, comfort ? Math.ceil(worth / cap * 3) : 0),
    note: !comfort ? `Les bonus comptent à partir de l’âge ${set.from.comfort}` : from.length ? `${from.join(", ")} · ${cap} % au plus` : `Aucun bâtiment bonus · ${cap} % au plus`,
  };

  const need = Math.floor(useful / set.decorPer), have = [...done].reduce((n, [id, m]) => n + (kindOf(v, id)?.role === "decor" ? m : 0), 0);
  let note = `À l’âge ${set.from.comfort}, son manque ralentit`;
  if (comfort) {
    const ids = new Set([v.p.id, ...v.parts.map((p) => p.id)]);
    const people = v.s.citizens.filter((z) => ids.has(z.home!) || ids.has(z.job!)).length, wanted = Math.floor(people / set.restPer);
    const seats = [...done].reduce((n, [id, m]) => {
      const k = kindOf(v, id);
      if (k?.role !== "rest") return n;
      return n + m * (k.seats?.n ?? v.rules.builds.find((b) => b.id === k.gives?.work?.build)?.seats?.n ?? 0);
    }, 0);
    note = `Repos : ${seats} / ${wanted} places`;
  }
  const decor: Meter = { label: "Décor", value: need ? `${have} / ${need}` : String(have), pips: pips(Math.max(need, 1), Math.min(have, Math.max(need, 1))), note };
  return [places, bonus, decor];
}

export interface Branches {
  tags: string[];
  /** A branch may still be taken. */
  free: boolean;
  note: string;
  /** The limit in words, said on hover. */
  limit: string;
}

/** « 1 famille de métiers sur 2 »; past the limit, the limit is said beside. */
export function familiesSaid(n: number, max: number): string {
  const said = `${n} famille${n > 1 ? "s" : ""} de métiers`;
  return n > max ? `${said}, ${max} au plus` : `${said} sur ${max}`;
}

export function branches(v: GrowView): Branches | null {
  const q = v.room.quarter!, names = v.g.family ? settings(v).branches[v.g.family] ?? {} : {};
  const { all } = counts(v);
  const trades = [...all].flatMap(([id, n]) => {
    const k = kindOf(v, id);
    return n && k && !k.role && !k.way && k.gives?.work ? [k.name] : [];
  });
  const b = q.branches;
  if (!b && !q.trades) return null;
  const note = [
    b?.max !== undefined ? familiesSaid(b.taken.length, b.max) : "",
    q.trades ? `${q.trades.used} métier${q.trades.used > 1 ? "s" : ""} sur ${q.trades.max}` : "",
    trades.join(", "),
  ].filter(Boolean).join(" · ");
  return { tags: (b?.taken ?? []).map((id) => names[id] ?? id), free: !!b?.open.length && (b.max === undefined || b.taken.length < b.max), note, limit: b?.max !== undefined ? `${b.max} famille${b.max > 1 ? "s" : ""} de métiers au plus par quartier` : "" };
}

export interface Zone {
  kind: string;
  name: string;
  /** The colour of its tiles on the ground. */
  color: string;
  text: string;
}

const UNITS: Record<string, [one: string, more: string]> = { wood: ["arbre", "arbres"], stone: ["pierre", "pierres"], meat: ["bête", "bêtes"], fish: ["poisson", "poissons"] };

/** The ground each trade works, as the map colours it: how far it reaches, what is left there, how fast it plants. */
export function zones(v: GrowView): Zone[] {
  if (!["harvest", "mine", "farm"].includes(v.g.family ?? "")) return [];
  return v.parts.flatMap((part): Zone[] => {
    const k = kindOf(v, part.part!.kind), def = v.rules.builds.find((b) => b.id === part.build), ex = def?.extractor, plants = def?.planter;
    const zone = k && (ex || plants) ? partReach(v.s, v.rules, part, v.units) : null;
    if (!k || !zone) return [];
    const [one, more] = k.near === "ore" ? ["gisement", "gisements"] : UNITS[ex?.item ?? ""] ?? ["plante", "plantes"], n = part.supply;
    const text = [
      `${Math.round(zone.radius)} cases de portée${zone.next > zone.radius ? `, ${Math.round(zone.next)} après la commande` : ""}`,
      ex && n !== null ? `${n} ${n > 1 ? more : one} à prendre` : "",
      plants ? `plante ${plants.perMin * part.part!.n} fois par minute` : "",
    ].filter(Boolean).join(" · ");
    return [{ kind: k.id, name: k.name, color: kindColor(v.g, k.id), text }];
  });
}

export interface Why {
  text: string;
  /** A research to show on a click. */
  study?: string;
  /** The quarter must grow: a click shows how. */
  level?: boolean;
}

const branchNames = (v: GrowView, ids: string[] | undefined) => (ids ?? []).map((id) => branchName(v, id));
const branchName = (v: GrowView, id: string) => (v.room.quarter && v.g.family ? settings(v).branches[v.g.family]?.[id] : undefined) ?? id;

/** The one reason a block is closed; null: it may be ordered. */
export function closedReason(v: GrowView, k: GrowKind): Why | null {
  const at = v.room.kinds.find((x) => x.id === k.id)!, q = v.room.quarter!, b = q.branches;
  if (!at.why) return at.can ? null : { text: "Plus de place" };
  const better = v.p.built && v.room.max < v.g.max;
  switch (at.why) {
    case "locked":
      return { text: studyText(v.rules, k.unlock!), study: k.unlock };
    case "full":
      return better ? { text: "Quartier plein : améliore-le", level: true } : { text: "Le quartier est plein" };
    case "places":
      return { text: "Plus de place : ajoute une cour" };
    case "most":
      return { text: at.count === 0 ? "Déjà bâti ailleurs" : at.limit === 1 ? "Un seul par quartier" : `${at.limit} au plus par quartier` };
    case "branch": {
      const taken = branchNames(v, b?.taken).join(", ");
      return { text: b?.max !== undefined && b.taken.length >= b.max ? `Déjà ${b.max} famille${b.max > 1 ? "s" : ""} de métiers : ${taken}` : `Ne va pas avec ${taken}` };
    }
    case "branch_key":
      return { text: `Demande d’abord : ${v.g.kinds.filter((x) => x.opens === "branch").map((x) => x.name).join(" ou ")}` };
    case "trades":
      return { text: `Déjà ${q.trades?.max} métiers différents` };
    case "asks":
      return { text: `Demande d’abord : ${(at.asks ?? []).join(" ou ")}` };
    case "near":
      return { text: k.near === "ore" ? "Pas de gisement à portée" : "Pas d’eau à portée" };
    case "people":
      return { text: `Demande ${at.people!.need} habitants : il y en a ${at.people!.have}` };
    default:
      return { text: "Plus tard" };
  }
}

/** How many of `lot` blocks of `k` one gesture can order now (1 at least, for a block that may come). */
export function lotFits(v: GrowView, k: GrowKind, lot: number): number {
  let units = v.units, n = 0;
  const context = roomContext(v.s, v.rules, v.p, v.land);
  while (n < lot) {
    units = addUnit(units, k.id);
    if (n && growRoom(v.g, v.p.grow!.done, units, v.s.unlocks, sizeOf(v.def, v.p), context).refused) break;
    n++;
  }
  return n;
}
