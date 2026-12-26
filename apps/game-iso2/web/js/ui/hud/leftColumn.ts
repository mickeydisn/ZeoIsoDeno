/// <reference lib="dom" />
/** The left column of the play screen: the performance line, "À faire", the visitor's offer, the alerts, the help. */
import type { AdviceCard } from "../../../../../../libs/web/gameUi/build/adviceCard.ts";
import type { HelpCard } from "../../../../../../libs/web/gameUi/help/helpCards.ts";
import type { TutorialView } from "../../../../../../libs/web/gameUi/tutorialView.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { Say } from "../types.ts";
import { AlertsBlock } from "./alertsBlock.ts";
import { Folds } from "./block.ts";
import { HelpBlock } from "./helpBlock.ts";
import { OfferBlock } from "./offerBlock.ts";
import { PerfBlock } from "./perfBlock.ts";
import { TodoBlock } from "./todoBlock.ts";

export interface ColumnAsks {
  goTo(id: number): void;
  /** "Envoyer": people to the switched off posts. */
  send(ids: number[]): void;
  /** "Non merci" to the visitor `n`. */
  decline(n: number): void;
}

/** The shared views of the page whose content this column draws. */
export interface ColumnSources {
  tutorial: TutorialView;
  advice?: AdviceCard;
  help?: HelpCard;
}

export class LeftColumn {
  private folds = new Folds();
  private todo: TodoBlock;
  private offer: OfferBlock;
  private alerts: AlertsBlock;
  private help = new HelpBlock(this.folds);
  readonly perf = new PerfBlock(this.folds);

  constructor(say: Say, asks: ColumnAsks) {
    this.todo = new TodoBlock(say, this.folds);
    this.offer = new OfferBlock((n) => asks.decline(n));
    this.alerts = new AlertsBlock(say, this.folds, (id) => asks.goTo(id), (ids) => asks.send(ids));
  }

  /** The blocks, from the top: each is a box of its own, that no mark over the map may cover. */
  get blocks(): HTMLElement[] {
    return [this.perf.root, this.todo.root, this.offer.root, this.alerts.root, this.help.root];
  }

  /** Under "À faire" when it is open. */
  get foot(): HTMLElement {
    return this.todo.foot;
  }

  take({ tutorial, advice, help }: ColumnSources): void {
    this.todo.take(tutorial, advice);
    this.offer.take(tutorial);
    this.help.take(help);
  }

  /** At the pace of the slow panels. */
  update(s: GameState, rules: Rules): void {
    this.todo.update(s, rules);
    this.offer.update(s, rules);
    this.alerts.update(s, rules);
    this.help.update();
  }
}
