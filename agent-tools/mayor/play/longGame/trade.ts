/**
 * The journal of the outposts and of the research, `echanges.jsonl` beside `suivi.jsonl`, one line each five minutes of the
 * game (longGame.ts): what each trip and each train brought since the last line (`venu`: village, exchange, trips, pieces paid
 * and brought), the state of each outpost whose route is open, the lines that found no way (`sansVoie`), and the
 * seconds a research stood still (`attente`: "research thing reason", researchWait.ts). Reads the game, decides nothing.
 * Imported by play/longGame.ts.
 */
import { TRADE } from "../../../../libs/engine/game/mayor/lever/trains/common.ts";
import { researchWait } from "../../../../libs/engine/game/research/researchWait.ts";
import { dealKey, dealsOf, outpostSize, servedByTrain } from "../../../../libs/engine/game/trade/deals.ts";
import { tradeWay } from "../../../../libs/engine/game/trade/path.ts";
import { villagePeople, villageRank } from "../../../../libs/engine/game/towns/settlers.ts";
import type { GameState, Rules, WorldView } from "../../../../libs/engine/game/types.ts";

const EVERY = 300, STUDY = 5;
type Brought = { voyages: number; paye: number; recu: number };

export class TradeLog {
  private next = 0;
  private seen = -1;
  private looked = -1;
  private asks = 0;
  private brought: Record<string, Brought> = {};
  private docks = new Map<string, number>();
  private waits: Record<string, number> = {};

  constructor(private rules: Rules, private write: (file: string, o: unknown) => void) {}

  /** At each step of the game. */
  watch(s: GameState): void {
    const { rules } = this;
    if (this.looked >= 0 && s.time - this.looked < 1) return;
    this.looked = s.time;
    for (const p of s.placed) {
      for (const r of p.trade ?? []) {
        for (const t of r.trips ?? []) {
          if (t.out <= this.seen || !t.deal) continue;
          const x = rules.neighbours?.find((v) => v.id === r.village)?.exchanges.find((e) => dealKey(e) === t.deal), got = t.load.reduce((n, g) => n + g.n, 0);
          this.add(`${r.village} ${t.deal}`, 1, x ? x.want.n * outpostSize(s, r.village) : 0, got);
        }
      }
    }
    this.seen = s.time;
    // what a train takes at the dock comes back to the city: the pieces of the exchanges that lie there or ride
    for (const l of s.mono?.lines ?? []) {
      const def = l.trade && rules.neighbours?.find((v) => v.id === l.trade);
      if (!def) continue;
      for (const give of new Set(def.exchanges.map((x) => x.give.id))) {
        const n = (s.neighbours?.[def.id]?.dock ?? []).reduce((a, x) => a + (x.id === give ? x.n : 0), 0), key = `${def.id} ${give}`, was = this.docks.get(key) ?? 0;
        if (n < was) this.add(`${def.id} train>${give}`, 1, 0, was - n);
        this.docks.set(key, n);
      }
    }
    if (s.time < this.asks) return;
    this.asks = s.time + STUDY;
    const w = s.research && researchWait(s, rules);
    if (w && w.code !== "runs") {
      const key = `${w.unlock} ${w.item} ${w.code}`;
      this.waits[key] = (this.waits[key] ?? 0) + STUDY;
    }
  }

  private add(key: string, voyages: number, paye: number, recu: number): void {
    const b = this.brought[key] ??= { voyages: 0, paye: 0, recu: 0 };
    b.voyages += voyages, b.paye += paye, b.recu += recu;
  }

  /** With the journal of each minute. `failed`: what the mayor remembers of its failures. */
  look(s: GameState, view: WorldView, failed: Iterable<string>): void {
    if (s.time < this.next) return;
    this.next = s.time + EVERY;
    const { rules } = this, ouverts = Object.keys(s.tradeRoads ?? {}).map((id) => ({
      id, taille: outpostSize(s, id), rang: villageRank(villagePeople(s, id)), relie: !!tradeWay(s, rules, null, id, view), train: servedByTrain(s, rules, id),
      ligne: !!s.mono?.lines.some((l) => l.trade === id), marchands: s.placed.reduce((n, p) => n + (p.trade?.find((r) => r.village === id)?.workers ?? 0), 0),
      marche: dealsOf(s, rules, id).filter((d) => d.on).map((d) => `${d.key}${d.why ? ` ${d.why.code}` : ""}`),
    }));
    this.write("echanges.jsonl", { t: Math.round(s.time / 6) / 10, age: s.age, comptoirs: s.placed.filter((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "trade").length, ouverts, venu: this.brought, sansVoie: [...failed].filter((k) => k.startsWith(TRADE) || k.startsWith("road ")), attente: this.waits });
    this.brought = {}, this.waits = {};
  }
}
