/// <reference lib="dom" />
/**
 * The mayor in the left column, under "À faire": whether there is one (the window "Ville" comes only later in a game),
 * what he advises or does, why, and the buttons to send him or follow him.
 */
import type { MayorMode } from "@iso-engine/game/cityMayor/types.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { mayorSays } from "@iso-engine/game/cityMayor/say.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { IN_GAME } from "../../../../../../iso-game/page/mayorPlans.ts";
import { icon, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { choices, fold, grow } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { isFollowing, type MayorAsks, MODES, taskButtons, toldLines } from "../town/mayorTask.ts";
import { PHONE } from "../shell/place.ts";
import { Block, type Folds, inside } from "./block.ts";

/** The column is narrow. */
const SHORT: Partial<Record<MayorMode, string>> = { off: "Sans", auto: "Auto" };

export class MayorBlock extends Block {
  private last: [GameState, Rules] | null = null;

  constructor(private folds: Folds, private asks: MayorAsks, private portrait: () => string | null) {
    super("mayor");
  }

  /** On a phone the open mayor stands at the top of the column (screen.css): the column is shown from there. */
  private toggle(id: string, first: boolean): void {
    this.folds.flip(id, first);
    this.update(...this.last!);
    if (this.folds.isOpen(id, first) && globalThis.matchMedia?.(PHONE).matches && this.root.parentElement) this.root.parentElement.scrollTop = 0;
  }

  update(s: GameState, rules: Rules): void {
    this.last = [s, rules];
    // no mayor in the rules, or a town on another planet with none
    if (!rules.settings.mayors?.[IN_GAME]) return this.draw(null, () => []);
    const v = mayorSays(s, rules), off = v.mode === "off";
    // one thin line while there is none; then open at first, but on a phone the map comes before
    const id = off ? "mayor-off" : "mayor", first = !off && !globalThis.matchMedia?.(PHONE).matches, open = this.folds.isOpen(id, first);
    const face = this.portrait();
    this.draw([v.mode, v.over, v.line, v.next, v.doing, v.task?.at, v.told, v.orders.length, face, isFollowing()], () => {
      const head = fold(open, `${v.over} : ${v.line}`, () => this.toggle(id, first), face ? picture(face) : icon("town"),
        off ? grow("Appeler le maire") : grow(h("small", {}, v.over), h("b", {}, v.line)));
      if (!open) return [head];
      const modes = choices(MODES.map(([mode, label]) => ({ id: mode, label: SHORT[mode] ?? label, title: label })), v.mode, (mode) => this.asks.act({ type: "mayor", config: IN_GAME, mode }));
      const about = MODES.find(([mode]) => mode === v.mode)![2];
      return [head, inside(modes, h("p", {}, v.goal || v.task || v.orders.length ? v.next : about), off ? null : taskButtons(v, this.asks), off ? null : toldLines(v, 2))];
    }, open);
  }
}
