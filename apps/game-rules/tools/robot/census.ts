/**
 * What the town council reads: what 50 inhabitants say (where they live, work and are, how their days went, what they
 * waited for, what is around them), the round of the carriers, a sheet for each quarter, and what the town hall knows.
 * It only watches: a look every few seconds of the game, added to their own memory (memory.ts).
 */
import { clockOf } from "../../../../libs/engine/game/day/clock.ts";
import { stateOf, type WorkerState } from "../../../../libs/engine/game/people/crewShown.ts";
import { routeBetween, spanBetween } from "../../../../libs/engine/game/roads/links.ts";
import type { Ctx } from "../../../../libs/engine/game/ctx.ts";
import { bedsOf } from "../../../../libs/engine/game/research/effects.ts";
import { capacityOf } from "../../../../libs/engine/game/sites/levels.ts";
import { placesOf } from "../../../../libs/engine/game/conf.ts";
import { explain, paceFactor, quarterLacks, quarterOfPlaced, walkFactor, workFactor } from "../../../../libs/engine/game/quarters/bonus.ts";
import { type ActionCode, meanTrip, moodOf } from "../../../../libs/engine/game/people/memory.ts";
import type { BuildDef, Citizen, CitizenPhase, GameState, Placed, Point, Rules } from "../../../../libs/engine/game/types.ts";

/** Seconds of game between two looks. */
const LOOK = 5;
/** Inhabitants asked, at random; tiles round a place that count as near. */
const ASKED = 50, NEAR = 12;

type Doing = Exclude<WorkerState, "empty" | "stuck"> | "free";
const DOING: Record<Doing, string> = { work: "travaille", walk: "marche", wait: "attend", rest: "mange ou dort", free: "sans métier" };

const WALK: Partial<Record<CitizenPhase, string>> = {
  arriving: "arrive au village", home: "rentre chez lui", toPost: "va à son poste", toPlant: "va à la plante", fromPlant: "revient de la plante",
  toDepot: "porte à la réserve", toSource: "va chercher à la réserve", toWork: "va à l'atelier", toStore: "range à la réserve", handle: "charge ou décharge",
  drop: "pose sa charge", toSite: "va au chantier", fetch: "va chercher pour un chantier", haul: "porte au chantier", toFood: "va manger", toSeat: "va s'asseoir", toBed: "va se coucher",
};
const WHY: Record<string, string> = {
  input_empty: "il manque une matière", nothing_to_carry: "rien à porter", enough_stock: "assez de stock", plants_regrow: "les plantes repoussent", plants_gone: "plus rien à récolter",
  research_wait: "aucune recherche à servir", no_depot: "pas de réserve reliée", depot_full: "réserve pleine", reserve_not_linked: "réserve non reliée", output_full: "atelier plein",
  switched_off: "bâtiment arrêté", no_path: "pas de chemin", under_construction: "en chantier", store_full: "réserve pleine",
};
const DID: Record<ActionCode, string> = { d: "a livré", p: "a pris", w: "a travaillé à", e: "a mangé", s: "a dormi à", b: "a apporté au chantier", q: "a attendu à" };

const GROUND: Record<string, string> = { true: "planches", planks: "planches", gravel: "gravier", stone: "pierre" };

interface Week {
  since: number;
  doing: Record<Doing, number>;
  walks: Map<string, number>;
  waits: Map<string, number>;
  jobs: Map<string, number>;
  tiles: number;
  hungry: number;
  last?: Point;
  /** Stops: how many, the longest, and the one that goes on. */
  stops: number;
  longest: number;
  still: number;
  /** Seconds walked on earth, planks, stone, or beside the paths. */
  ground: Map<string, number>;
  /** Loads carried: pieces by item; seconds walked with a load and without. */
  loads: Map<string, number>;
  trips: number;
  full: number;
  empty: number;
  had: number;
}

const add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);
const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
const pct = (n: number, all: number) => `${Math.round(100 * n / Math.max(1, all))} %`;
const min = (s: number) => `${(s / 60).toFixed(0)} min`;

export class Census {
  private weeks = new Map<number, Week>();
  private next = -1;
  private names = new Map<string, string>();
  /** Time of the city with something wanted that lacked, by what lacked. */
  readonly lacks = new Map<string, number>();

  constructor(private rules: Rules) {
    for (const x of [...rules.builds, ...rules.items]) this.names.set(x.id, x.name);
  }

  day = (s: GameState) => clockOf(s.time, this.rules.settings, s.clockStart).day;
  private name = (id: string) => this.names.get(id) ?? id;

  /** After a step of the game. */
  look(s: GameState) {
    if (s.time < this.next) return;
    const dt = this.next < 0 ? 0 : LOOK + s.time - this.next;
    this.next = s.time + LOOK;
    if (!dt) return;
    const placed = new Map(s.placed.map((q) => [q.id, q]));
    for (const z of s.citizens) {
      let w = this.weeks.get(z.id);
      if (!w) this.weeks.set(z.id, w = { since: s.time, doing: { work: 0, walk: 0, wait: 0, rest: 0, free: 0 }, walks: new Map(), waits: new Map(), jobs: new Map(), tiles: 0, hungry: 0, stops: 0, longest: 0, still: 0, ground: new Map(), loads: new Map(), trips: 0, full: 0, empty: 0, had: 0 });
      const state = stateOf(z), doing: Doing = state === "rest" ? "rest" : z.job === null && (state === "wait" || state === "stuck") ? "free" : state === "stuck" ? "wait" : state;
      w.doing[doing] += dt;
      if (doing === "walk") add(w.walks, WALK[z.phase] ?? z.phase, dt);
      if (doing === "wait") {
        add(w.waits, this.why(z), dt);
        if (!w.still) w.stops++;
        w.longest = Math.max(w.longest, w.still += dt);
      } else w.still = 0;
      const has = z.carry?.n ?? 0;
      if (doing === "walk") {
        const path = s.paths[`${Math.round(z.x)},${Math.round(z.y)}`];
        add(w.ground, path ? GROUND[String(path)] ?? "terre" : this.built(s).has(`${Math.round(z.x)},${Math.round(z.y)}`) ? "allées d'un quartier" : "hors des chemins", dt);
        if (has) w.full += dt;
        else w.empty += dt;
      }
      if (has > w.had) {
        if (!w.had) w.trips++;
        add(w.loads, z.carry!.id, has - w.had);
      }
      w.had = has;
      const job = z.job === null ? undefined : placed.get(z.job);
      add(w.jobs, job ? this.name(job.build) : "sans métier", dt);
      if (z.day?.hungry) w.hungry += dt;
      if (w.last) w.tiles += Math.hypot(z.x - w.last.x, z.y - w.last.y);
      w.last = { x: z.x, y: z.y };
    }
  }

  private cells: { placed?: GameState["placed"]; set: Set<string> } = { set: new Set() };
  /** The tiles of the buildings and quarters. */
  private built(s: GameState): Set<string> {
    if (this.cells.placed !== s.placed) this.cells = { placed: s.placed, set: new Set(s.placed.flatMap((q) => q.cells.map((c) => `${c.x},${c.y}`))) };
    return this.cells.set;
  }

  lacked(what: string, seconds: number) {
    if (what && seconds > 0) add(this.lacks, what, seconds);
  }

  private why(z: Citizen): string {
    if (z.stuck) return "sa charge ne rentre nulle part";
    if (!z.why) return "attend une course";
    return `${WHY[z.why.code] ?? z.why.code}${z.why.vars?.item ? ` (${this.name(String(z.why.vars.item))})` : ""}`;
  }

  /** The numbers of the whole town over the time looked at (shares of the time of all). */
  town(s: GameState) {
    const sum = { work: 0, walk: 0, wait: 0, rest: 0, free: 0 }, walks = new Map<string, number>(), waits = new Map<string, number>(), trades = new Map<string, Record<Doing, number>>();
    let all = 0, mood = 0, moods = 0;
    for (const z of s.citizens) {
      const w = this.weeks.get(z.id);
      if (!w) continue;
      const trade = top(w.jobs, 1)[0]?.[0] ?? "sans métier", t = trades.get(trade) ?? { work: 0, walk: 0, wait: 0, rest: 0, free: 0 };
      trades.set(trade, t);
      for (const k of Object.keys(sum) as Doing[]) [sum[k], t[k], all] = [sum[k] + w.doing[k], t[k] + w.doing[k], all + w.doing[k]];
      for (const [k, n] of w.walks) add(walks, k, n);
      for (const [k, n] of w.waits) add(waits, `${trade} : ${k}`, n);
      const m = moodOf(z);
      if (m !== null) [mood, moods] = [mood + m, moods + 1];
    }
    return { share: Object.fromEntries(Object.entries(sum).map(([k, n]) => [k, Math.round(1000 * n / Math.max(1, all)) / 10])) as Record<Doing, number>, all, mood: Math.round(mood / Math.max(1, moods)), walks, waits, trades };
  }

  /** The report of every inhabitant, then the sheet of the town; the count starts again. */
  report(s: GameState): string {
    const placed = new Map(s.placed.map((q) => [q.id, q])), who = new Map(s.citizens.map((z) => [z.id, z.name])), k = clockOf(s.time, this.rules.settings, s.clockStart);
    const at = (id: number | null | undefined) => {
      const q = id == null ? undefined : placed.get(id);
      return q ? `${this.name(q.build)} n°${q.id} (${q.x}, ${q.y})` : null;
    };
    const lines = [`# Rapport des habitants, jour ${k.day}, ${Math.floor(k.hour)} h`, "", `Âge ${s.age}, ${s.citizens.length} habitants, ${s.placed.filter((q) => q.built).length} bâtiments, ${(s.time / 60).toFixed(0)} minutes de jeu. Les positions sont en cases, un habitant marche environ 2 à 3 cases par seconde.`, "", `## Les habitants (${Math.min(ASKED, s.citizens.length)} tirés au hasard sur ${s.citizens.length})`, ""];
    const c = { s, rules: this.rules, events: [] } as unknown as Ctx;
    for (const z of this.asked(s)) {
      const w = this.weeks.get(z.id), home = placed.get(z.home), job = z.job === null ? undefined : placed.get(z.job), p = z.past;
      const far = home && job ? ` (à ${Math.hypot(home.x - job.x, home.y - job.y).toFixed(0)} cases de chez lui)` : "";
      const now = stateOf(z);
      lines.push(`### ${z.name}, habitant ${z.id}`);
      lines.push(`- Habite : ${at(z.home) ?? "sans logement"}. Métier : ${at(z.job) ?? "aucun"}${far}.`);
      lines.push(`- En ce moment : en (${z.x.toFixed(0)}, ${z.y.toFixed(0)}), ${now === "walk" ? WALK[z.phase] ?? "marche" : now === "work" ? "travaille" : now === "rest" ? "mange ou dort" : z.job === null ? "sans rien à faire" : `attend, ${this.why(z)}`}${z.carry ? `, porte ${z.carry.n} ${this.name(z.carry.id)}` : ""}. Vient de : ${at(p?.b[1]) ?? "?"}.`);
      if (w) {
        const all = Object.values(w.doing).reduce((a, b) => a + b, 0), days = all / (this.rules.settings.dayMinutes * 60);
        lines.push(`- Ses ${days.toFixed(1)} derniers jours : ${(Object.keys(DOING) as Doing[]).filter((d) => w.doing[d] > 0).map((d) => `${DOING[d]} ${pct(w.doing[d], all)}`).join(", ")}. ${(w.tiles / Math.max(0.1, days)).toFixed(0)} cases par jour, trajet moyen ${meanTrip(z) ?? "?"} s.`);
        if (w.walks.size) lines.push(`- Ses marches : ${top(w.walks, 3).map(([n, v]) => `${n} ${min(v)}`).join(", ")}.`);
        if (w.waits.size) lines.push(`- Ses arrêts : ${w.stops}, le plus long ${min(w.longest)} ; ${top(w.waits, 3).map(([n, v]) => `${n} ${min(v)}`).join(", ")}.`);
        if (w.ground.size) lines.push(`- Sol de ses marches : ${top(w.ground, 4).map(([n, v]) => `${n} ${pct(v, w.doing.walk)}`).join(", ")}.`);
        if (w.jobs.size > 1) lines.push(`- Métiers tenus : ${top(w.jobs, 4).map(([n, v]) => `${n} ${min(v)}`).join(", ")}.`);
      }
      lines.push(...this.around(c, z, home, job));
      const did = p?.a.map(([c, ref]) => `${DID[c]} ${typeof ref === "string" ? this.name(ref) : at(ref) ?? "?"}`).join(", ");
      lines.push(`- Humeur ${moodOf(z) ?? "?"} sur 100${z.day?.hungry ? ", a faim" : ""}${w && w.hungry > 60 ? ` (faim ${min(w.hungry)})` : ""}. ${did ? `Derniers gestes : ${did}. ` : ""}${p?.f.length ? `A croisé : ${p.f.map(([id, b]) => `${who.get(id) ?? "un ancien"} à ${this.name(placed.get(b)?.build ?? "?")}`).join(", ")}.` : "N'a croisé personne."}`, "");
    }
    lines.push(...this.carriers(s), ...this.quarters(c), ...this.sheet(s));
    this.weeks.clear();
    this.lacks.clear();
    return lines.join("\n");
  }

  /** Those asked: at random, but the same ones when the same days are played again. */
  private asked(s: GameState): Citizen[] {
    const day = this.day(s), draw = (id: number) => (Math.imul(id * 2654435761 ^ day * 40503, 1597334677) >>> 0) / 2 ** 32;
    return [...s.citizens].sort((a, b) => draw(a.id) - draw(b.id)).slice(0, ASKED).sort((a, b) => a.id - b.id);
  }

  private def = (q: Placed): BuildDef => this.rules.builds.find((b) => b.id === q.build)!;

  /** The nearest building of a role by the paths: its name and how far. */
  private nearest(c: Ctx, from: Placed, role: string): string {
    const list = c.s.placed.filter((q) => q.built && this.def(q).role === role && q.id !== from.id).map((q) => ({ q, d: spanBetween(c, from.id, q.id) })).filter((x) => x.d !== null).sort((a, b) => a.d! - b.d!);
    return list[0] ? `${this.name(list[0].q.build)} n°${list[0].q.id} à ${list[0].d!.toFixed(0)} cases de chemin` : "aucun relié";
  }

  private quarterName = (q: Placed | undefined): string => q ? `${this.name(q.build)} n°${q.id}` : "hors quartier";

  /** What is round an inhabitant: its quarter at home and at work, the bonuses, the lacks, the decor, the way between both. */
  private around(c: Ctx, z: Citizen, home?: Placed, job?: Placed): string[] {
    const { s } = c, out: string[] = [], per = (n: number) => `${n >= 1 ? "+" : ""}${Math.round((n - 1) * 100)} %`;
    const place = (q: Placed | undefined): string => {
      const k = quarterOfPlaced(s, q);
      if (!k) return "hors quartier";
      const lack = quarterLacks(s, this.rules, k), say = [...lack.decor > 0 ? [`décor manquant ${Math.round(lack.decor * 100)} %`] : [], ...lack.rest > 0 ? [`bancs manquants ${Math.round(lack.rest * 100)} %`] : []];
      return `${this.quarterName(k)}${say.length ? ` (${say.join(", ")})` : " (rien ne manque)"}`;
    };
    out.push(`- Autour de chez lui : ${place(home)}${home ? `, ${s.placed.filter((q) => q.id !== home.id && !q.part && Math.hypot(q.x - home.x, q.y - home.y) <= 2 * NEAR).length} bâtiments à moins de ${2 * NEAR} cases` : ""}. Au travail : ${job ? `${place(job)}, réserve la plus proche ${this.nearest(c, job, "depot")}` : "rien"}.`);
    const way = home && job ? routeBetween(c, home.id, job.id) : null, span = home && job ? spanBetween(c, home.id, job.id) : null;
    out.push(`- Effet sur lui : marche ${per(walkFactor(s, this.rules, z))}, travail ${per(workFactor(s, this.rules, z))}${job && this.def(job).role !== "relay" ? `, rythme de l'atelier ${per(paceFactor(s, this.rules, job))}` : ""}.${span !== null && way ? ` Chemin maison-travail : ${span.toFixed(0)} cases pour ${Math.hypot(home!.x - job!.x, home!.y - job!.y).toFixed(0)} à vol d'oiseau.` : ""}`);
    return out;
  }

  /** The round of the carriers: relay by relay, how far, how much, how often for nothing. */
  private carriers(s: GameState): string[] {
    const out = ["## Le rapport des porteurs", ""], placed = new Map(s.placed.map((q) => [q.id, q])), relays = new Map<number, Citizen[]>();
    for (const z of s.citizens) if (z.job !== null && placed.get(z.job) && this.def(placed.get(z.job)!).role === "relay") (relays.get(z.job) ?? relays.set(z.job, []).get(z.job)!).push(z);
    if (!relays.size) return [...out, "Pas encore de porteurs : les ateliers sont servis par le maire.", ""];
    out.push("| Relais | porteurs / places | charges par porteur et par jour | pièces par charge | marche à vide | à l'arrêt | plus long arrêt | portent surtout |", "|---|---|---|---|---|---|---|---|");
    for (const [id, crew] of relays) {
      const list = crew.flatMap((z) => this.weeks.get(z.id) ?? []), sum = (f: (w: Week) => number) => list.reduce((n, w) => n + f(w), 0), items = new Map<string, number>();
      for (const w of list) for (const [k, n] of w.loads) add(items, k, n);
      const all = sum((w) => Object.values(w.doing).reduce((a, b) => a + b, 0)), trips = sum((w) => w.trips), q = placed.get(id)!;
      out.push(`| n°${id} (${q.x}, ${q.y}) | ${crew.length} / ${placesOf(this.def(q), q)} | ${(trips / Math.max(0.1, all / (this.rules.settings.dayMinutes * 60))).toFixed(1)} | ${([...items.values()].reduce((a, b) => a + b, 0) / Math.max(1, trips)).toFixed(1)} | ${pct(sum((w) => w.empty), sum((w) => w.empty + w.full))} | ${pct(sum((w) => w.doing.wait), all)} | ${min(Math.max(0, ...list.map((w) => w.longest)))} | ${top(items, 5).map(([k, n]) => `${this.name(k)} ${n}`).join(", ")} |`);
    }
    return [...out, ""];
  }

  /** A sheet for each quarter: its people, what it gives, what it lacks, how far it is from what it needs. */
  private quarters(c: Ctx): string[] {
    const { s } = c, out = ["## Les quartiers", ""], list = s.placed.filter((q) => q.grow && !q.part && q.built);
    for (const q of list) {
      const parts = s.placed.filter((x) => x.part?.of === q.id), mine = [q, ...parts], ids = new Set(mine.map((x) => x.id));
      const live = s.citizens.filter((z) => ids.has(z.home)), work = s.citizens.filter((z) => z.job !== null && ids.has(z.job));
      const beds = mine.reduce((n, x) => n + bedsOf(s, this.rules, x), 0), places = mine.reduce((n, x) => n + (x.built && this.def(x).role !== "depot" ? placesOf(this.def(x), x) : 0), 0);
      const lack = quarterLacks(s, this.rules, q), moods = live.flatMap((z) => moodOf(z) ?? []);
      const store = mine.filter((x) => this.def(x).role === "depot"), held = store.reduce((n, x) => n + x.store.reduce((k, i) => k + i.n, 0), 0), cap = store.reduce((n, x) => n + capacityOf(this.def(x), x), 0);
      const near = list.filter((x) => x !== q).map((x) => ({ x, d: spanBetween(c, q.id, x.id) })).filter((x) => x.d !== null).sort((a, b) => a.d! - b.d!).slice(0, 3);
      const from = new Map<string, number>();
      for (const z of work) add(from, this.quarterName(quarterOfPlaced(s, s.placed.find((x) => x.id === z.home))), 1);
      const bonus = explain(s, this.rules, q.id).map((r) => `${r.reason} ${r.n > 0 ? "+" : ""}${Math.round(r.n)} %`);
      out.push(`### ${this.quarterName(q)} en (${q.x}, ${q.y})`);
      out.push(`- ${beds ? `${live.length} habitants pour ${beds} lits, humeur ${moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : "?"}. ` : ""}${places ? `${work.length} travailleurs pour ${places} places${from.size ? `, venus de ${top(from, 3).map(([k, n]) => `${k} (${n})`).join(", ")}` : ""}. ` : ""}${cap ? `Réserve : ${Math.round(held)} pièces sur ${Math.round(cap)}. ` : ""}Blocs : ${[...(q.grow!.done).reduce((m, d) => (add(m, this.def(q).grows!.kinds.find((k) => k.id === d.kind)?.name ?? d.kind, d.n), m), new Map<string, number>())].map(([k, n]) => `${k} ×${n}`).join(", ") || "aucun"}.`);
      out.push(`- Bonus et effets : ${bonus.join(" ; ") || "aucun"}. Manque : ${[...lack.decor > 0 ? [`décor ${Math.round(lack.decor * 100)} %`] : [], ...lack.rest > 0 ? [`bancs ${Math.round(lack.rest * 100)} %`] : []].join(", ") || "rien"}.`);
      out.push(`- Réserve la plus proche : ${this.nearest(c, q, "depot")}. Relais le plus proche : ${this.nearest(c, q, "relay")}. Quartiers voisins : ${near.map(({ x, d }) => `${this.quarterName(x)} à ${d!.toFixed(0)}`).join(", ") || "aucun relié"}.`, "");
    }
    return out;
  }

  /** What the town hall knows itself. */
  private sheet(s: GameState): string[] {
    const t = this.town(s), all = t.all, stock = new Map<string, number>(), builds = new Map<string, string[]>();
    for (const q of s.placed) {
      for (const x of q.store) add(stock, this.name(x.id), x.n);
      if (!q.part) (builds.get(this.name(q.build)) ?? builds.set(this.name(q.build), []).get(this.name(q.build))!).push(`(${q.x}, ${q.y})`);
    }
    return [
      "## La fiche de la mairie", "",
      `- Temps de tous : ${(Object.keys(DOING) as Doing[]).map((d) => `${DOING[d]} ${t.share[d]} %`).join(", ")}. Humeur moyenne ${t.mood}.`,
      `- Marches : ${top(t.walks, 10).map(([k, n]) => `${k} ${pct(n, all)}`).join(", ")} (en part du temps de tous).`,
      `- Attentes : ${top(t.waits, 14).map(([k, n]) => `${k} ${pct(n, all)}`).join(", ")}.`,
      `- Ce que le maire attendait pour construire : ${top(this.lacks, 12).map(([k, n]) => `${k} ${min(n)}`).join(", ") || "rien"}.`,
      `- Stocks : ${top(stock, 40).map(([k, n]) => `${k} ${Math.round(n)}`).join(", ")}.`,
      `- Bâtiments et quartiers : ${[...builds].map(([k, v]) => `${k} ×${v.length} ${v.slice(0, 6).join(" ")}`).join(" ; ")}.`, "",
      "| Métier principal | habitants | travaille | marche | attend | mange ou dort | sans métier |", "|---|---|---|---|---|---|---|",
      ...[...t.trades].map(([k, d]) => ({ k, d, a: Object.values(d).reduce((x, y) => x + y, 0) })).sort((x, y) => y.a - x.a).map(({ k, d, a }) =>
        `| ${k} | ${s.citizens.filter((z) => { const w = this.weeks.get(z.id); return w && (top(w.jobs, 1)[0]?.[0] ?? "sans métier") === k; }).length} | ${pct(d.work, a)} | ${pct(d.walk, a)} | ${pct(d.wait, a)} | ${pct(d.rest, a)} | ${pct(d.free, a)} |`), "",
    ];
  }
}
