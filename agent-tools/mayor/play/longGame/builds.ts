/**
 * The record of each construction, `constructions.jsonl` beside `suivi.jsonl` (longGame.ts): blocks ordered in a quarter,
 * new sites (a new quarter ends when its start has grown), levels and other changes. One line when it ends or is dropped
 * (`annule`), and every five minutes of game a line for each still open (`ouvert`): the last line of an `id` holds.
 * Times in seconds of game: `commande`, `matieres` (all goods there), `fin`. `dist` in tiles when ordered: `ville` (nearest
 * reserve of the city), `tout` (any reserve), `camp`. `attente`: seconds by cause, looked at every ten seconds;
 * `manque`: seconds each good was nowhere enough. `porteurs`: who was seen bringing. Reads the game, decides nothing.
 * Read by agent-tools/mayor/read/buildTimes.ts. Imported by play/longGame.ts.
 */
import type { Hands } from "../../../../libs/engine/game/mayor/act/hands.ts";
import { digsOre } from "../../../../libs/engine/game/mayor/place/landConfig.ts";
import { growCost, growsOf, kindOf, merged, unitsOf } from "../../../../libs/engine/game/growing/lookup.ts";
import { growMissing } from "../../../../libs/engine/game/growing/pay.ts";
import { builtOf } from "../../../../libs/engine/game/kinds.ts";
import { levelOf } from "../../../../libs/engine/game/sites/levels.ts";
import { siteStatus } from "../../../../libs/engine/game/sites/siteStatus.ts";
import { newGraphIndex, route } from "../../../../libs/engine/game/roads/graph.ts";
import { centerOf } from "../../../../libs/engine/game/roads/network.ts";
import { orderWhy, type RouteFn } from "../../../../libs/engine/game/work/workshops.ts";
import type { Action, GameState, Placed, Rules, Stack } from "../../../../libs/engine/game/types.ts";

const EVERY = 10, FLUSH = 300;

interface Entry {
  id: string;
  quartier: number;
  build: string;
  sorte: string;
  genre: "unite" | "site" | "niveau" | "transfo";
  kind: string;
  age: number;
  mine: boolean;
  commande: number;
  matieres: number | null;
  fin: number | null;
  dist: { ville: number | null; tout: number | null; camp: number };
  relie: boolean;
  porteurs: string[];
  attente: Record<string, number>;
  manque: Record<string, number>;
  annule?: true;
  /** A work in stages: it pays as it goes, no one moment when all its goods are there. */
  etapes?: true;
  /** Was there already when the record began: its order time is not known. */
  deja?: true;
  /** For a level: the one asked for. */
  niveau?: number;
}

export class BuildLog {
  /** Open entries: the units of each quarter in their order of asking, the site and the change of each building. */
  private units = new Map<number, Entry[]>();
  private sites = new Map<number, Entry>();
  private rises = new Map<number, Entry>();
  private done = new Map<number, Record<string, number>>();
  private byMayor = new Set<number>();
  private looked = -1;
  private sampled = -1;
  private flushed = -1;
  private first = true;
  private seq = 0;

  constructor(private rules: Rules, private write: (file: string, o: unknown) => void) {}

  /** To give as the `log` of the playthrough: it hears the actions of the mayor that bring goods. */
  readonly actions = {
    push: (a: Action) => {
      if (a.type === "deposit" || a.type === "siteBring" || a.type === "riseBring") this.byMayor.add(a.id);
    },
  } as unknown as Action[];

  /** After each second of game. */
  watch(s: GameState, P: Hands): void {
    if (this.looked >= 0 && s.time - this.looked < 1) return;
    this.looked = s.time;
    const index = newGraphIndex(), routeOf: RouteFn = (st, a, b) => route(st, a, b, this.rules, undefined, index);
    const seen = new Set<number>();
    for (const p of s.placed) {
      if (p.part) continue;
      seen.add(p.id);
      this.site(s, P, p, routeOf);
      this.rise(s, P, p, routeOf);
      this.order(s, P, p, routeOf);
    }
    // pulled down
    for (const [id, e] of [...this.sites]) if (!seen.has(id)) this.end(s, e, true), this.sites.delete(id);
    for (const [id, e] of [...this.rises]) if (!seen.has(id)) this.end(s, e, true), this.rises.delete(id);
    for (const [id, list] of [...this.units]) if (!seen.has(id)) list.forEach((e) => this.end(s, e, true)), this.units.delete(id);
    this.first = false;
    if (this.sampled < 0) this.sampled = s.time;
    if (s.time - this.sampled >= EVERY) this.sample(s, P, s.time - this.sampled, routeOf), this.sampled = s.time;
    if (this.flushed < 0) this.flushed = s.time;
    if (s.time - this.flushed >= FLUSH) this.flush(s);
  }

  /** A line for each construction still open. */
  flush(s: GameState): void {
    this.flushed = s.time;
    for (const e of [...[...this.units.values()].flat(), ...this.sites.values(), ...this.rises.values()]) this.write("constructions.jsonl", { ...e, vu: Math.round(s.time), ouvert: true });
  }

  private open(s: GameState, P: Hands, p: Placed, routeOf: RouteFn, o: Pick<Entry, "genre" | "sorte" | "kind" | "mine" | "niveau">): Entry {
    const at = centerOf(p), depots = builtOf(s, this.rules, "depot").filter((d) => d.built && d.id !== p.id);
    const far = (list: readonly Placed[]) => list.length ? Math.round(Math.min(...list.map((d) => Math.hypot(centerOf(d).x - at.x, centerOf(d).y - at.y)))) : null;
    const camp = P.land.camp;
    return {
      id: `${p.id}:${o.kind}:${Math.round(s.time)}:${this.seq++}`, quartier: p.id, build: p.build, age: s.age, ...o,
      commande: Math.round(s.time), matieres: null, fin: null,
      dist: { ville: far(depots.filter((d) => !P.land.isOutpost(d))), tout: far(depots), camp: Math.round(Math.hypot(at.x - camp.x, at.y - camp.y)) },
      relie: depots.some((d) => routeOf(s, p.id, d.id)), porteurs: [], attente: {}, manque: {}, ...(this.first ? { deja: true as const } : {}),
    };
  }

  private end(s: GameState, e: Entry, annule = false): void {
    if (annule) e.annule = true;
    else {
      e.fin = Math.round(s.time);
      if (!e.etapes) e.matieres ??= e.fin;
    }
    this.write("constructions.jsonl", e);
  }

  /** What sort of thing a block of this building is. */
  private sorte(p: Placed): string {
    const def = this.rules.builds.find((b) => b.id === p.build)!;
    return digsOre(def) ? "mine" : def.grows?.family ?? def.role ?? "autre";
  }

  private site(s: GameState, P: Hands, p: Placed, routeOf: RouteFn): void {
    const pending = !p.built || (!!p.grow && !p.grow.grown.length);
    let e = this.sites.get(p.id);
    if (!e) {
      if (!pending) return;
      const def = P.def(p.build);
      e = this.open(s, P, p, routeOf, { genre: "site", sorte: def.grows ? "quartier" : def.role ?? "autre", kind: p.build, mine: digsOre(def) });
      if (def.stages) e.etapes = true;
      this.sites.set(p.id, e);
    }
    if (e.matieres === null && !e.etapes && (p.built || !p.due?.length)) e.matieres = Math.round(s.time);
    if (!pending) this.end(s, e), this.sites.delete(p.id);
  }

  private rise(s: GameState, P: Hands, p: Placed, routeOf: RouteFn): void {
    const r = p.rise;
    let e = this.rises.get(p.id);
    // the level is reached, or the change is gone from the building
    if (e && (!r || (e.genre === "niveau" && r.level !== e.niveau))) {
      const made = e.genre === "niveau" ? levelOf(p) >= e.niveau! : e.matieres !== null || p.build !== e.build;
      this.end(s, e, !made), this.rises.delete(p.id), e = undefined;
    }
    if (!r) return;
    if (!e) {
      const level = r.kind === "level";
      e = this.open(s, P, p, routeOf, { genre: level ? "niveau" : "transfo", sorte: level ? "niveau" : "transformation", kind: level ? p.build : `${r.kind} ${r.into ?? r.tool ?? p.build}`, mine: digsOre(P.def(p.build)), niveau: r.level });
      this.rises.set(p.id, e);
    }
    if (e.matieres === null && !r.due.length) e.matieres = Math.round(s.time);
  }

  private order(s: GameState, P: Hands, p: Placed, routeOf: RouteFn): void {
    const grow = p.grow;
    if (!grow) return;
    const count = (list: string[]) => list.reduce((n, k) => (n[k] = (n[k] ?? 0) + 1, n), {} as Record<string, number>);
    const made = count(unitsOf(grow.done)), was = this.done.get(p.id) ?? made, asked = unitsOf(grow.order?.units ?? []);
    this.done.set(p.id, made);
    let list = this.units.get(p.id) ?? [];
    for (const kind in made) {
      for (let k = made[kind] - (was[kind] ?? 0); k > 0; k--) {
        const i = list.findIndex((e) => e.kind === kind);
        if (i < 0) break; // free (lamps), or ordered and grown within one second
        this.end(s, list[i]), list.splice(i, 1);
      }
    }
    const want = count(asked), have = count(list.map((e) => e.kind));
    for (const kind in { ...want, ...have }) {
      for (let k = (have[kind] ?? 0) - (want[kind] ?? 0); k > 0; k--) {
        const i = list.findLastIndex((e) => e.kind === kind);
        this.end(s, list[i], true), list.splice(i, 1);
      }
      for (let k = (want[kind] ?? 0) - (have[kind] ?? 0); k > 0; k--) {
        const def = P.def(p.build), near = growsOf(this.rules, p) && kindOf(growsOf(this.rules, p)!, kind)?.near;
        list.push(this.open(s, P, p, routeOf, { genre: "unite", sorte: this.sorte(p), kind, mine: digsOre(def) || near === "ore" }));
      }
    }
    // in the order they will grow
    const left = [...list];
    list = asked.map((kind) => left.splice(left.findIndex((e) => e.kind === kind), 1)[0]);
    const paid = grow.order?.paid?.length ?? 0;
    list.forEach((e, i) => i < paid && (e.matieres ??= Math.round(s.time)));
    if (list.length) this.units.set(p.id, list);
    else this.units.delete(p.id);
  }

  private sample(s: GameState, P: Hands, dt: number, routeOf: RouteFn): void {
    const { rules } = this, at = new Map(s.placed.map((p) => [p.id, p]));
    const add = (o: Record<string, number>, key: string) => o[key] = Math.round((o[key] ?? 0) + dt);
    const bringers = new Map<number, Set<string>>();
    for (const z of s.citizens) {
      if (z.trip?.work === undefined || z.trip.work === null) continue;
      const set = bringers.get(z.trip.work) ?? new Set();
      bringers.set(z.trip.work, set.add(z.job === null ? "habitants" : "porteurs"));
    }
    const note = (e: Entry) => {
      for (const who of [...bringers.get(e.quartier) ?? [], ...(this.byMayor.has(e.quartier) ? ["maire"] : [])]) {
        if (e.matieres === null && !e.porteurs.includes(who)) e.porteurs.push(who);
      }
    };
    /** Goods are due: `absent` when the city has not enough of one, else why none comes. */
    const goods = (e: Entry, due: Stack[], otherwise: () => string) => {
      const none = due.filter((d) => P.have(d.id) < d.n);
      none.forEach((d) => add(e.manque, d.id));
      add(e.attente, none.length ? "absent" : otherwise());
    };
    for (const [id, list] of this.units) {
      const p = at.get(id)!, o = p.grow?.order, g = growsOf(rules, p);
      if (!o || !g) continue;
      const paid = o.paid?.length ?? 0, all = unitsOf(o.units);
      list.forEach((e, i) => {
        note(e);
        if (i > 0 && i !== paid) return add(e.attente, "derriere");
        if (i < paid) return add(e.attente, o.asked ? "pas de place" : "pousse");
        // the first unit not paid yet: its own price, less what was brought
        const cost = growCost(g, [{ kind: all[i], n: 1 }], merged([...unitsOf(p.grow!.done), ...all.slice(0, i)]), p.grow!.price);
        const missing = growMissing(rules, p, p.input);
        const due = cost.map((c) => ({ id: c.id, n: Math.min(c.n, missing.find((m) => m.id === c.id)?.n ?? 0) })).filter((c) => c.n > 0);
        goods(e, due, () => orderWhy(s, rules, p, routeOf)?.code ?? "porte");
      });
    }
    for (const [id, e] of this.sites) {
      const p = at.get(id)!;
      note(e);
      if (p.built) add(e.attente, p.grow?.order?.asked ? "pas de place" : "pousse");
      else {
        const st = siteStatus(s, rules, p), state = st?.state ?? "?";
        const carried = state === "supplying" || state === "coming" ? "porte" : state === "building" ? "batit" : `chantier_${state}`;
        if (p.due?.length) goods(e, p.due, () => carried);
        else if (state === "missing") goods(e, st!.short, () => carried);
        else add(e.attente, carried);
      }
    }
    for (const [id, e] of this.rises) {
      const r = at.get(id)!.rise;
      if (!r) continue;
      note(e);
      if (r.due.length) goods(e, r.due, () => "porte");
      else add(e.attente, r.why?.code ?? "pousse");
    }
    this.byMayor.clear();
  }
}
