/**
 * The answers to the mayor's questions (libs/engine/game/cityMayor/): the land is copied piece by piece at each picture,
 * and the city is planned off the page. Nothing is done while he asks nothing.
 */
import { type PlanAsk, readCity } from "@iso-engine/game/cityMayor/plan/ground.ts";
import type { Section, Skipped } from "@iso-engine/game/cityMayor/types.ts";
import type { GameState, Rules, WorldView } from "@iso-engine/game/types.ts";

/** What the thread is sent, and what it answers (null: it failed). */
export type PlanCity = (ask: PlanAsk, skipped: Skipped[], done: (sections: Section[] | null) => void) => void;

/** Milliseconds of a picture given to the copy of the land, and before another try when the plan failed. */
const SHARE = 3, RETRY = 30_000;

export function planOffPage(make: () => Worker): PlanCity {
  let worker: Worker | null = null, n = 0;
  const waiting = new Map<number, (sections: Section[] | null) => void>();
  return (ask, skipped, done) => {
    if (!worker) {
      worker = make();
      worker.onmessage = ({ data }: MessageEvent<{ n: number; sections: Section[] | null }>) => (waiting.get(data.n)?.(data.sections), waiting.delete(data.n));
    }
    waiting.set(++n, done);
    worker.postMessage({ n, ask, skipped }, [ask.land.levels.buffer, ask.land.kinds.buffer] as Transferable[]);
  };
}

export class MayorPlans {
  /** The question that is being answered, by its game and number; `rows` until the land is copied. */
  private making: { of: string; rows: Generator<void, PlanAsk | null> | null } | null = null;
  private notBefore = 0;

  constructor(private plan: PlanCity) {}

  clear(): void {
    this.making = null, this.notBefore = 0;
  }

  step(s: GameState, rules: Rules, view: WorldView | undefined, answer: (n: number, sections: Section[]) => void, now: () => number = () => performance.now()): void {
    const m = s.mayor;
    if (!m?.asked) return;
    const of = `${s.seed} ${m.asks}`;
    if (this.making?.of !== of) {
      if (now() >= this.notBefore) this.making = { of, rows: readCity(s, rules, view) };
      return;
    }
    const { making } = this, { asks, skipped } = m;
    for (const end = now() + SHARE; making.rows && now() < end;) {
      const { done, value } = making.rows.next();
      if (!done) continue;
      making.rows = null;
      if (!value) return void (this.making = null);
      this.plan(value, skipped, (sections) => {
        if (this.making !== making) return;
        if (sections) return answer(asks, sections);
        this.making = null, this.notBefore = now() + RETRY;
      });
    }
  }
}
