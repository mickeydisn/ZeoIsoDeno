/// <reference lib="dom" />
/** The left column of the play screen: the performance line, "À faire", the mayor, the alerts, the visitor's offer, the help. */
import { h } from "../../../../../../libs/web/dom.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { HelpCard } from "../../../../../../libs/web/gameUi/help/helpCards.ts";
import type { TutorialView } from "../../../../../../libs/web/gameUi/messages/tutorialView.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { Say } from "../types.ts";
import { AlertsBlock } from "./alertsBlock.ts";
import { Folds } from "./block.ts";
import { MayorBlock, MayorLogBlock } from "./mayorBlock.ts";
import type { MayorAsks } from "../town/mayorTask.ts";
import { HelpBlock } from "./helpBlock.ts";
import { OfferBlock } from "./offerBlock.ts";
import { PerfBlock } from "./perfBlock.ts";
import { TodoBlock } from "./todoBlock.ts";

export interface ColumnAsks {
  goTo(id: number): void;
  /** "Envoyer du monde": people to the switched off posts. */
  send(ids: number[]): void;
  /** "Tout voir": the whole list of the troubles. */
  all(): void;
  /** "Non merci" to the visitor `n`. */
  decline(n: number): void;
  /** "Donner" or "Non" to what the town asks. */
  give?(yes: boolean): void;
  /** The mayor: his orders, the camera, his ways. */
  mayor: MayorAsks;
}

/** The shared views of the page whose content this column draws. */
export interface ColumnSources {
  tutorial: TutorialView;
  help?: HelpCard;
}

export class LeftColumn {
  private folds = new Folds();
  private todo: TodoBlock;
  private mayor: MayorBlock;
  private log: MayorLogBlock;
  private offer: OfferBlock;
  private alerts: AlertsBlock;
  private help = new HelpBlock(this.folds);
  readonly perf = new PerfBlock(this.folds);
  /** "Vue du ciel", at the very top of the column: the panels away. */
  private sky = h("div", { class: "sky ui" }, button({ text: "Vue du ciel", icon: "view", key: keyName("ciel"), wide: true, press: () => emit("zeoiso-sky-view", true) }));

  constructor(say: Say, asks: ColumnAsks) {
    this.todo = new TodoBlock(say, this.folds, (yes) => asks.give?.(yes));
    this.mayor = new MayorBlock(asks.mayor);
    this.log = new MayorLogBlock(this.folds, asks.mayor);
    this.offer = new OfferBlock((n) => asks.decline(n));
    this.alerts = new AlertsBlock(say, this.folds, (id) => asks.goTo(id), (ids) => asks.send(ids), () => asks.all());
  }

  /** The blocks, from the top: each is a box of its own, that no mark over the map may cover. */
  get blocks(): HTMLElement[] {
    return [this.sky, this.perf.root, this.todo.root, this.mayor.root, this.log.root, this.alerts.root, this.offer.root, this.help.root];
  }

  /** Where the outing of the moment stands, in "À faire". */
  get outing(): HTMLElement {
    return this.todo.outing;
  }

  /** Under "À faire" when it is open. */
  get foot(): HTMLElement {
    return this.todo.foot;
  }

  take({ tutorial, help }: ColumnSources): void {
    this.todo.take(tutorial);
    this.offer.take(tutorial);
    this.help.take(help);
  }

  /** At the pace of the slow panels. */
  update(s: GameState, rules: Rules): void {
    this.todo.update(s, rules);
    this.mayor.update(s, rules);
    this.log.update(s, rules);
    this.offer.update(s, rules);
    this.alerts.update(s, rules);
    this.help.update();
  }
}
