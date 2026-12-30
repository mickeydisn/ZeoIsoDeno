/**
 * What the tab "Habitants" of the town window says, in data only: growth, needs, places to sit, work places and
 * people. peopleTab.ts draws it. Pure: nothing is changed.
 */
import { growthOf } from "@iso-engine/game/arrivals.ts";
import { lacks as kindLacks, peopleByKind } from "@iso-engine/game/cityNeeds.ts";
import { askedOf, isOff, placesOf } from "@iso-engine/game/conf.ts";
import { DAY, nowOf, onBreak, paceOf } from "@iso-engine/game/dayRules.ts";
import { difficultyOf } from "@iso-engine/game/difficulty.ts";
import { dwellerOf, homeGift, homeSpeed, HOME_SPEED } from "@iso-engine/game/dwellers.ts";
import { betterCrew } from "@iso-engine/game/jobs.ts";
import { centerOf } from "@iso-engine/game/graph.ts";
import { dayShare, meanTrip, moodOf, type Past, townMemory } from "@iso-engine/game/memory.ts";
import { mealSize, needsFactor } from "@iso-engine/game/needs.ts";
import { spotsOf } from "@iso-engine/game/seats.ts";
import { GRADE_NAMES, GRADE_SPEED, gradeOf } from "@iso-engine/game/skills.ts";
import { shownNames } from "@iso-engine/game/townNames.ts";
import { type BuildDef, type Citizen, DWELLERS, type GameState, type Placed, type Rules } from "@iso-engine/game/types.ts";
import { fedEffect } from "@iso-engine/game/effects.ts";
import { DWELLER_NAMES, giftText, peopleText } from "../../../../../../libs/web/gameUi/dwellerText.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/flowsNow.ts";
import { growthLine, homelessLine } from "../../../../../../libs/web/gameUi/growthText.ts";
import type { Say } from "./model.ts";
import { tradeAge } from "@iso-engine/game/rulesLookup.ts";

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
const comma = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const pc = (n: number) => `${Math.round(n * 100)} %`;

export interface Gauge {
  id: "food" | "sleep" | "warmth" | "seats";
  label: string;
  /** 0..1, null: nothing to measure now. */
  share: number | null;
  text: string;
  /** What the lack costs, and what to do; empty: all is well. */
  cost: string;
  todo: string;
}

/** The homes, the needs and the growth: the top of the tab. */
export function peopleTop(s: GameState, rules: Rules) {
  const g = growthOf(s, rules), line = growthLine(s, rules, g);
  return {
    people: g.people,
    beds: g.beds,
    freeBeds: g.freeBeds,
    free: s.citizens.filter((z) => z.job === null).length,
    growth: line.text,
    grows: line.ok,
    homeless: homelessLine(s),
    gauges: gaugesOf(s, rules),
    kinds: kindsOf(s, rules),
  };
}

function gaugesOf(s: GameState, rules: Rules): Gauge[] {
  const set = rules.settings, d = set.lively?.day, n = s.citizens.length;
  if (!n) return [];
  const out: Gauge[] = [], foods = set.foods ?? [], names = new Map(rules.items.map((i) => [i.id, i.name]));
  const active = s.age >= (set.needsFrom ?? Infinity), counts = active || (!!d && s.age >= d.hungryFrom);
  // the most a full lack of one need takes from the work of all
  const worst = (needs: { food: number; sleep: number; warmth: number }) => 1 - needsFactor({ ...s, needs: { ...needs, at: 0 } }, rules);
  const cost = (k: "food" | "sleep" | "warmth", now: number) => {
    const all = { food: 1, sleep: 1, warmth: 1 };
    const most = worst({ ...all, [k]: 0 }), is = worst({ ...all, [k]: now });
    return most < 0.005 ? "" : is >= 0.005 ? `Tout le monde travaille ${pc(is)} moins vite.` : `Un manque ralentit le travail (jusqu'à ${pc(most)}).`;
  };
  const leave = difficultyOf(s, rules).leave && active ? " Des habitants peuvent partir." : "";

  if (foods.length) {
    const held = foods.map((id) => ({ id, n: s.placed.reduce((k, p) => k + (p.built ? p.store.find((x) => x.id === id)?.n ?? 0 : 0), 0) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    const stock = held.reduce((k, x) => k + x.n, 0), fed = fedEffect(s, rules);
    const perDay = fed ? mealSize(s, rules) * set.dayMinutes * 60 / set.mealSeconds : d ? n : 0, days = perDay ? stock / perDay : Infinity;
    const hungry = s.citizens.filter((z) => z.day?.hungry).length, now = d ? nowOf(s, rules) : null;
    const ate = now ? s.citizens.filter((z) => z.day?.ate === now.day).length : n;
    const need = s.needs && counts ? s.needs.food : d ? 1 - hungry / n : 1;
    const eaten = !now ? "" : now.hour < d!.noon ? ` · repas à ${d!.noon} h` : ` · ${ate} / ${n} ont mangé aujourd'hui`;
    out.push({
      id: "food",
      label: "Repas",
      share: need,
      text: (stock ? `${plural(stock, "repas", "repas")} en réserve${perDay ? `, ${comma(days)} ${days >= 2 ? "jours" : "jour"}` : ""} (${held.slice(0, 3).map((x) => names.get(x.id)?.toLowerCase()).join(", ")})` : "Rien à manger en réserve") + eaten,
      cost: need < 1 || counts ? cost("food", need) + (need < 1 ? leave : "") : "",
      todo: hungry ? `${plural(hungry, "habitant a", "habitants ont")} faim : cueille ou cuisine, et range-le dans une réserve reliée.` : perDay && days < 1 ? "Moins d'un jour de repas : ajoute un cueilleur ou une cuisine." : "",
    });
  }
  if (d || active) {
    const tired = d ? s.citizens.filter((z) => z.day?.rest !== undefined && z.day.rest < 0.7).length : 0, far = s.citizens.filter((z) => farHome(s, rules, z)).length;
    const asleep = s.citizens.filter((z) => z.phase === "sleep").length, bad = Math.max(tired, far), share = Math.min(1 - bad / n, active ? s.needs?.sleep ?? 1 : 1);
    out.push({
      id: "sleep",
      label: "Sommeil",
      share,
      text: asleep ? `${asleep} / ${n} dorment` : bad ? `${plural(n - bad, "bien reposé", "bien reposés")} sur ${n}` : "Tous bien reposés",
      cost: [d ? `Une bonne nuit rend ${pc(d.rested)} plus rapide.` : "", active ? cost("sleep", s.needs?.sleep ?? 1) : ""].filter(Boolean).join(" "),
      todo: far ? `${plural(far, "habitant loge", "habitants logent")} trop loin du travail : bâtis une maison plus près.` : tired ? `${plural(tired, "habitant a", "habitants ont")} mal dormi : il faut un lit près du travail.` : "",
    });
  }
  if (active) {
    const warm = s.needs?.warmth ?? 1;
    out.push({ id: "warmth", label: "Chaleur", share: warm, text: warm < 1 ? "Des maisons sont froides" : "Tout le monde est au chaud", cost: cost("warmth", warm) + (warm < 1 ? leave : ""), todo: warm < 1 ? "Mets un feu près des huttes, ou bâtis de vraies maisons." : "" });
  }
  if (d) {
    const all = spotsOf(s, rules).reduce((k, q) => k + q.n, 0), used = s.citizens.filter((z) => z.phase === "seat" && z.day?.seat).length;
    const stood = new Map<string, number>();
    for (const z of s.citizens) {
      const p = z.day?.stood === undefined ? undefined : s.placed.find((q) => q.id === z.day!.stood), name = rules.builds.find((b) => b.id === p?.build)?.name;
      if (name) stood.set(name, (stood.get(name) ?? 0) + 1);
    }
    const [most] = [...stood].sort((a, b) => b[1] - a[1]);
    const eaters = s.citizens.filter((z) => z.day?.last?.length).length, cosy = s.citizens.filter((z) => z.day?.cosy).length;
    out.push({ id: "seats", label: "Places pour s'asseoir", share: eaters ? cosy / eaters : all ? 1 : 0, text: `${used} / ${all} prises`, cost: `Manger assis rend ${pc(DAY.cosy)} plus rapide.`, todo: most ? `Rien pour s'asseoir près de ${most[0]} : pose un banc.` : all ? "" : "Pose un banc près d'une réserve." });
  }
  return out;
}

/** Each kind of inhabitant: how many, what it lacks, and what it gives when content (by the age of the homes they have). */
function kindsOf(s: GameState, rules: Rules) {
  const people = peopleByKind(s);
  return DWELLERS.filter((k) => people[k]).map((k) => {
    const ages = [...new Set(s.citizens.flatMap((z) => z.lives?.kind === k ? [z.lives.age] : []))].sort((a, b) => a - b);
    const gift = ages.map((a) => giftText(rules, a)).join(" et ").replaceAll(/ et \+\d+ % aux métiers/g, " et");
    return { id: k, text: peopleText(k, people[k]), lacks: kindLacks(s, rules, k), bonus: gift + (k === "townsman" ? ", et du savoir" : "") };
  });
}

function farHome(s: GameState, rules: Rules, z: Citizen): boolean {
  if (z.job === null) return false;
  const home = s.placed.find((p) => p.id === z.home), job = s.placed.find((p) => p.id === z.job);
  if (!home || !job) return false;
  const a = centerOf(home), b = centerOf(job);
  return Math.hypot(a.x - b.x, a.y - b.y) > (rules.settings.sleepReach ?? 40);
}

// ---------- work ----------

export interface Workplace {
  id: number;
  name: string;
  now: number;
  /** Of these, those who eat, rest or sleep. */
  away: number;
  wanted: number;
  places: number;
  off: boolean;
  /** Why it stands still; empty: it works. */
  why: string;
  /** The age of its trade (null: the age of a home changes nothing there), and those of its crew whose home is of that age. */
  age: number | null;
  fit: number;
  /** Others would do better here, and an exchange leaves no place empty. */
  better: number;
}
export interface WorkGroup {
  id: number;
  def: BuildDef;
  rows: Workplace[];
  now: number;
  places: number;
  /** People asked for that are not there. */
  short: number;
}

/** Every building with work, its trades under it; those short of people first. */
export function workOf(s: GameState, rules: Rules, say: Say): { groups: WorkGroup[]; now: number; places: number; open: number } {
  const builds = new Map(rules.builds.map((b) => [b.id, b])), placed = new Map(s.placed.map((p) => [p.id, p]));
  const flows = new Map(flowsNow(s, rules).buildings.map((f) => [f.id, f])), crews = new Map<number, Citizen[]>(), groups = new Map<number, WorkGroup>();
  for (const z of s.citizens) if (z.job !== null && !z.stuck) crews.get(z.job)?.push(z) ?? crews.set(z.job, [z]);
  for (const p of s.placed) {
    const def = builds.get(p.build), places = p.built && def ? placesOf(def, p) : 0;
    if (!places) continue;
    const root = placed.get(p.part?.of ?? p.id) ?? p, top = builds.get(root.build)!, crew = crews.get(p.id) ?? [];
    const off = isOff(p), wanted = off ? 0 : askedOf(rules, def!, p, crew.length), f = flows.get(p.id)?.why;
    const why = off ? "À l'arrêt" : p.conf?.crew === 0 && !crew.length ? "Personne demandé" : f ? say(f.code, f.vars) : "";
    const g = groups.get(root.id) ?? { id: root.id, def: top, rows: [], now: 0, places: 0, short: 0 };
    groups.set(root.id, g);
    g.rows.push({ id: p.id, name: p.part ? top.grows?.kinds.find((k) => k.id === p.part!.kind)?.name ?? def!.name : def!.name, now: crew.length, away: crew.filter(onBreak).length, wanted, places, off, why, age: tradeAge(rules, def!.id), fit: crew.filter((z) => homeGift(rules, z, tradeAge(rules, def!.id)) === HOME_SPEED[0]).length, better: betterCrew(s, rules, p).length });
    g.now += crew.length;
    g.places += places;
    g.short += Math.max(0, wanted - crew.length);
  }
  const list = [...groups.values()].sort((a, b) => b.short - a.short || a.def.name.localeCompare(b.def.name) || a.id - b.id);
  const now = list.reduce((n, g) => n + g.now, 0), places = list.reduce((n, g) => n + g.places, 0);
  return { groups: list, now, places, open: Math.max(0, places - now) };
}

// ---------- people and what they remember (memory.ts) ----------

const SPLIT_WORDS = ["marche", "travail", "attente", "repos"] as const;
const span = (seconds: number) => seconds < 90 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
const shares = (all: number[]) => all.map((n, i) => ({ word: SPLIT_WORDS[i], share: n }));

/** The mood of the town, its mean trip and the share of the day walked; null or empty: nothing known yet. */
export function townFigures(s: GameState): { mood: number | null; trip: string; walk: string } {
  const t = townMemory(s);
  return { mood: t.mood, trip: t.trip === null ? "" : span(t.trip), walk: t.share ? `marche ${pc(t.share[0])}` : "" };
}

export interface MemoryView {
  mood: number;
  /** "Dernier 12 s · d'habitude 20 s · 80 cases aujourd'hui". */
  trip: string;
  /** Its day; empty: nothing counted yet. */
  day: { word: string; share: number }[];
  deeds: string[];
  met: string[];
  way: string;
}

/** What `z` remembers, in words; null: no memory (it just arrived, or it is computed at a distance). */
export function memoryOf(s: GameState, rules: Rules, z: Citizen): MemoryView | null {
  const p: Past | undefined = z.past;
  if (!p) return null;
  const builds = new Map(rules.builds.map((b) => [b.id, b]));
  const build = (id: string | number) => builds.get(s.placed.find((q) => q.id === id)?.build ?? "")?.name ?? "";
  const item = (id: string | number) => rules.items.find((i) => i.id === id)?.name.toLowerCase() ?? "";
  const deed = ([code, ref, t]: Past["a"][number]) => {
    const word = {
      d: `Livré ${item(ref)}`, p: `Pris ${item(ref)}`, b: `Apporté ${item(ref)} au chantier`, e: `Mangé ${item(ref)}`,
      w: `Travaillé ${build(ref) && `· ${build(ref)}`}`, q: `Attendu ${build(ref) && `· ${build(ref)}`}`, s: "Dormi",
    }[code].trim();
    return `${word} · il y a ${span(Math.max(0, Math.round(s.time - t)))}`;
  };
  const names = shownNames(s.citizens);
  const [here, before] = p.b.map(build);
  const trip = meanTrip(z);
  return {
    mood: moodOf(z)!,
    trip: trip === null ? "Pas encore de trajet" : `Dernier ${span(p.l)} · d'habitude ${span(trip)} · ${p.d} cases`,
    day: shares(dayShare(z, s.time) ?? []),
    deeds: p.a.map(deed),
    // (those who left are not shown)
    met: p.f.flatMap(([id, at]) => names.has(id) ? [`${names.get(id)}${build(at) && ` · ${build(at)}`}`] : []),
    way: here ? before ? `${before} → ${here}` : here : "",
  };
}

export type PeopleFilter = "all" | "free" | "far" | "unhappy";
export interface Person {
  id: number;
  name: string;
  /** "Cueilleur ★★ compagnon", "Sans travail". */
  trade: string;
  home: string;
  doing: string;
  /** Why this one is stopped; empty: nothing stops them. */
  stop: string;
  lacks: string[];
  /** "artisan"; the home with the piece they live in is in `home`. */
  kind: string;
  /** How much faster than a beginner, "+27 %", and why; empty: nothing yet. */
  bonus: string;
  bonusWhy: string;
  /** The building with a free place that suits the age of their home better; empty: none. */
  better: string;
  free: boolean;
  far: boolean;
}

/** What one does now. */
export function doingText(s: GameState, rules: Rules, z: Citizen, say: Say): string {
  const at = z.day?.seat && s.placed.find((p) => p.id === z.day!.seat!.id), seat = rules.builds.find((b) => b.id === at?.build)?.name;
  const near = seat ? ` (${seat})` : "";
  switch (z.phase) {
    case "toFood":
    case "take":
      return "Va chercher à manger";
    case "toSeat":
      return z.day?.food ? `Emporte son repas${near}` : `Va se poser${near}`;
    case "seat":
      return z.day?.food ? seat ? `Mange${near}` : "Mange debout" : `${{ eat: "Se repose", sit: "Est assis", drink: "Boit", chat: "Discute", rest: "Se repose", warm: "Se chauffe" }[z.day?.seat?.use ?? "rest"]}${near}`;
    case "toBed":
      return "Va dormir";
    case "sleep":
      return z.day?.at === z.home ? "Dort" : "Dort à son poste";
    case "arriving":
      return "Arrive au village";
    case "build":
      return "Bâtit";
    case "toSite":
      return "Va au chantier";
  }
  if (z.why) return say(z.why.code, z.why.vars);
  if (z.carry?.n) return `Porte ${z.carry.n} ${rules.items.find((i) => i.id === z.carry!.id)?.name.toLowerCase() ?? ""}`;
  return z.job === null ? "Cherche du travail" : z.phase === "toPost" ? "Va au travail" : "Travaille";
}

/** The places nobody has, where somebody is asked for. */
function openPlaces(s: GameState, rules: Rules): { name: string; age: number }[] {
  const crews = new Map<number, number>();
  for (const z of s.citizens) if (z.job !== null && !z.stuck) crews.set(z.job, (crews.get(z.job) ?? 0) + 1);
  return s.placed.flatMap((p) => {
    const def = rules.builds.find((b) => b.id === p.build), now = crews.get(p.id) ?? 0;
    const age = tradeAge(rules, p.build);
    if (!p.built || !def || age === null || isOff(p) || p.empty) return [];
    return now < placesOf(def, p) && now < askedOf(rules, def, p, now) ? [{ name: def.name, age }] : [];
  });
}

export function peopleOf(s: GameState, rules: Rules, say: Say): Person[] {
  const builds = new Map(rules.builds.map((b) => [b.id, b])), placed = new Map(s.placed.map((p) => [p.id, p]));
  const name = (p: Placed | undefined) => (p && builds.get(p.build)?.name) ?? "";
  const names = shownNames(s.citizens), open = openPlaces(s, rules);
  const piece = (z: Citizen) => {
    const def = z.lives?.piece && z.lives.home === z.home ? builds.get(placed.get(z.home)?.build ?? "") : undefined;
    const k = def?.grows?.kinds.find((q) => q.id === z.lives!.piece);
    return k && dwellerOf(def!, k.id) ? `, ${k.name.toLowerCase()}` : "";
  };
  return s.citizens.map((z) => {
    const job = z.job === null ? undefined : placed.get(z.job), far = farHome(s, rules, z);
    const grade = job ? gradeOf(z, job.build) : 0, age = job ? tradeAge(rules, job.build) : null;
    const parts = job ? [[GRADE_NAMES[grade], GRADE_SPEED[grade] - 1], ["logement du même âge", homeSpeed(s, rules, z, age)], ["repos et repas", paceOf(rules, z) - 1]] as [string, number][] : [];
    if (parts[1]?.[1] && parts[1][1] < HOME_SPEED[0]) parts[1][0] = "logement d'un âge voisin";
    const total = parts.reduce((k, [, n]) => k * (1 + n), 1) - 1, now = job ? homeGift(rules, z, age) : 0;
    // the best place still free for the age of their home
    const best = open.reduce<{ name: string; gift: number } | null>((b, o) => {
      const gift = homeGift(rules, z, o.age);
      return gift > now && gift > (b?.gift ?? 0) ? { name: o.name, gift } : b;
    }, null);
    return {
      id: z.id,
      name: names.get(z.id)!,
      trade: job ? `${name(job)} · ${GRADE_NAMES[grade]}` : "Sans travail",
      home: z.homeless !== undefined ? "Sans maison" : name(placed.get(z.home)) + piece(z) || "Sans maison",
      kind: DWELLER_NAMES[z.lives?.kind ?? "villager"][0],
      bonus: total > 0.004 ? `+${pc(total)}` : "",
      bonusWhy: parts.filter(([, n]) => n > 0.004).map(([word, n]) => `${word} +${pc(n)}`).join(", "),
      better: best?.name ?? "",
      doing: doingText(s, rules, z, say),
      stop: z.why ? say(z.why.code, z.why.vars) : "",
      lacks: [z.homeless !== undefined ? "un lit" : "", z.day?.hungry ? "à manger" : "", far ? "une maison près du travail" : "", !far && z.homeless === undefined && (z.day?.rest ?? 1) < 0.7 ? "du sommeil" : ""].filter(Boolean),
      free: z.job === null,
      far,
    };
  }).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
}

export interface PeopleGroup {
  key: string;
  /** The line over the people: why they are stopped, what they lack, or that all is well. */
  title: string;
  bad: boolean;
  people: Person[];
}

/** Those stopped for the same reason together and first, then those who lack something, then those who are fine, by kind. */
export function groupPeople(list: Person[]): PeopleGroup[] {
  const groups = new Map<string, PeopleGroup & { rank: number }>();
  for (const p of list) {
    const lacks = p.lacks.length ? `Il leur manque ${p.lacks.join(", ")}` : "";
    const rank = p.stop ? 0 : lacks ? 1 : 2, title = p.stop || lacks || `${p.kind[0].toUpperCase()}${p.kind.slice(1)}${p.kind.endsWith("s") ? "" : "s"} : tout va bien`, key = `${rank}:${title}`;
    const g = groups.get(key) ?? { key, title, rank, bad: rank < 2, people: [] };
    g.people.push(p);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => a.rank - b.rank || b.people.length - a.people.length || a.title.localeCompare(b.title, "fr"));
}

export const filterPeople = (list: Person[], f: PeopleFilter): Person[] =>
  f === "all" ? list : list.filter((p) => f === "free" ? p.free : f === "far" ? p.far : p.lacks.length > 0);
