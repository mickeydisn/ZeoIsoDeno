/**
 * What the mayor does for each need of its people (know/daily.ts): food, carriers, comfort, shorter ways. A thing that
 * lacks is answered in means.ts. With nothing it can do it says so.
 */
import type { Act } from "../act/option.ts";
import { type Better, better } from "./bonuses.ts";
import { type Need, needKey } from "../know/daily.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { carter, serve } from "./carriers.ts";
import { Food } from "./food.ts";
import { type Answer, Means } from "./means.ts";
import { sown } from "./nurseries.ts";
import { Rearrange } from "./rearrange.ts";
import { Shortcuts } from "./shortcuts.ts";
import { Trains } from "./trains.ts";

/** The needs that are a thing that lacks. */
const THINGS = new Set<Need["kind"]>(["site", "study", "input", "plants"]);
/** Seconds between two looks at the bonuses. */
const BONUSES = 30;

export class Needs {
  /** What did not help the need in hand. */
  private used: string[] = [];
  private cuts: Shortcuts;
  private rearrange: Rearrange;
  readonly trains: Trains;
  readonly means: Means;
  readonly food: Food;

  private best: { at: number; list: Better[] } = { at: -1e9, list: [] };

  constructor(private k: Knowledge) {
    this.cuts = new Shortcuts(k);
    this.rearrange = new Rearrange(k);
    this.trains = new Trains(k);
    this.means = new Means(k, this.fresh);
    this.food = new Food(k, this.means);
  }

  /** Not one that did not help. */
  private fresh = (act: Act | null): Act | null => act?.do === "pay" && this.used.includes(act.what) ? null : act;

  /** What answers the open needs, the worst first, with what each one costs the town. `known`: things the forecast answers already. */
  *all(known: ReadonlySet<string>): Generator<{ need: Need; act: () => Act | null }> {
    const { daily } = this.k, thing = (n: Need) => THINGS.has(n.kind);
    // a thing that lacks is judged by what came of it since (means.ts), not at the reviews
    for (const need of daily.open(thing)) {
      if (thing(need) && known.has(need.item!)) continue;
      yield {
        need,
        act: () => {
          this.used = daily.note.tried[needKey(need)] ?? [];
          const act = this.to(need);
          this.used = [];
          if (typeof act === "string") return daily.unsure(need, act), null;
          return act?.do === "pay" && !thing(need) ? { ...act, run: () => (daily.given(need, act.what), act.run()) } : act;
        },
      };
    }
    // the short cuts answer no single need: they are judged on all the walks together
    for (const { act, share } of this.cuts.next()) yield { need: { kind: "detour", share }, act: () => act };
    // nor what is taken away
    for (const { need, act } of this.rearrange.next()) yield { need, act: () => act };
  }

  /** The bonuses, looked at again every half minute: they need no more (bonuses.ts). */
  bonuses(): Better[] {
    const now = this.k.p.s.time;
    if (now - this.best.at >= BONUSES) this.best = { at: now, list: better(this.k) };
    return this.best.list;
  }

  private to(n: Need): Answer {
    const { k } = this, { p } = k;
    switch (n.kind) {
      case "site":
      case "study":
      case "input":
      case "plants":
        // game that comes back too slowly is not brought faster by more hunters: whatever feeds the city best
        if (p.rules.settings.foods?.includes(n.item!)) return this.food.best().now ?? "la nourriture ne manque pas";
        return this.means.bring(n.item!);
      case "full":
        return serve(k, n.trade!, this.fresh) ?? "ses porteurs ne suffisent pas";
      case "comfort":
        return p.quarters.comfort(n.id) ?? "aucun décor ni banc ne trouve de place dans ce quartier";
      case "haul":
        return carter(k, n.id!, this.fresh);
      case "detour":
        return this.cuts.next().length ? null : "aucun raccourci assez net";
      case "place":
        return (n.item ? this.fresh(sown(k, n.item)) : null) ?? "aucun terrain ne convient, et rien ne peut l'y faire pousser";
      default:
        return null; // settings of the crews (act/crews.ts) and of the next homes (wish/beds.ts)
    }
  }
}
