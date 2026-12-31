/// <reference lib="dom" />
/**
 * The bonus of a finished monument, two tiles side by side. It opens by itself once, never stops the game, may be shut:
 * an alert leads back to it until the choice is made. A click keeps a bonus a little later, so it can be taken back.
 */
import { openChoices } from "@iso-engine/game/goals/choices.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { button, cols, note, say } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import { morph } from "../shell/steady.ts";
import type { Frames } from "../shell/frames.ts";
import { choiceArt } from "./choiceArt.ts";
import { Delayed } from "../parts/delayed.ts";

const ID = "choice";

export class ChoiceWindow {
  private state: GameState | null = null;
  /** The monuments already offered, and the one shown with what is picked. */
  private seen = new Set<string>();
  private build = "";
  private picked = "";
  private key = "";
  private order = new Delayed();

  constructor(private frames: Frames, private rules: Rules, private act: (a: Action) => void) {}

  open(build?: string): void {
    const s = this.state, list = s ? openChoices(s, this.rules) : [];
    const one = list.find((c) => c.build === build) ?? list[0];
    if (!one) return;
    this.seen.add(one.build);
    this.build = one.build;
    this.cancel();
    this.frames.open(ID, { title: "Bonus", icon: "quest", size: "s", onClose: () => this.order.cancel() }).say(one.name);
    this.draw();
  }

  render(s: GameState): void {
    this.state = s;
    if (this.frames.get(ID)) return this.draw();
    const fresh = openChoices(s, this.rules).find((c) => !this.seen.has(c.build));
    if (fresh) this.open(fresh.build);
  }

  private cancel(): void {
    this.order.cancel();
    this.picked = this.key = "";
  }

  private draw(): void {
    const frame = this.frames.get(ID), s = this.state;
    if (!frame || !s) return;
    const one = openChoices(s, this.rules).find((c) => c.build === this.build);
    if (!one) return void this.frames.close(ID);
    const key = `${this.build} ${this.picked}`;
    if (key === this.key && frame.body.childNodes.length) return;
    this.key = key;
    const picked = one.options.find((o) => o.id === this.picked);
    const take = (id: string) => () => {
      this.picked = id;
      this.order.start(id, () => this.act({ type: "chooseBonus", build: one.build, option: id }));
      this.draw();
    };
    morph(frame.body, [
      note(`${one.name} : c'est fini ! Garde un des deux bonus, pour toute la partie.`),
      cols(2, ...one.options.map((o) => tile({ name: o.name, picture: choiceArt(o.id), note: o.text, cls: "bonus", shape: "big", on: o.id === this.picked, data: { option: o.id }, press: take(o.id) }))),
      picked
        ? say(`${picked.name} : gardé dans un instant`, "", { actions: [button({ text: "Annuler", data: { do: "cancel" }, press: () => (this.cancel(), this.draw()) })] })
        : note("Tu peux fermer et choisir plus tard. Les bonus gardés se revoient dans la fenêtre Ville."),
    ]);
  }
}
