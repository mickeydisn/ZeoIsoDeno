/// <reference lib="dom" />
/** The visitor's offer: what is given, what is received, the time left, yes or no. A square tapped says its name. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { TutorialView } from "../../../../../../libs/web/gameUi/messages/tutorialView.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { lacking } from "@iso-engine/game/goods/stock.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import type { VisitKind } from "@iso-engine/game/towns/visits.ts";
import { grow, note, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { act, Block, inside } from "./block.ts";

const WHO: Record<VisitKind, [string, string]> = { wish: ["Un habitant", "voudrait"], trade: ["Un marchand", "propose"], gift: ["Un voyageur", "offre"] };

export class OfferBlock extends Block {
  private tutorial: TutorialView | null = null;
  /** The square whose name is shown. */
  private named: "give" | "get" | null = null;
  private visit = -1;
  private last: [GameState, Rules] | null = null;

  constructor(private decline: (n: number) => void) {
    super("offer");
  }

  take(tutorial: TutorialView): void {
    this.tutorial = tutorial;
  }

  update(s: GameState, rules: Rules): void {
    this.last = [s, rules];
    let v = this.tutorial && !this.tutorial.hidden ? this.tutorial.offer : null;
    // answered just now: the view has not looked again yet
    if (v && v.n <= (s.visited ?? -1)) v = null;
    if (!v) return this.draw(null, () => []);
    if (v.n !== this.visit) this.named = null, this.visit = v.n;
    const short = v.give ? lacking({ s, rules, events: [] }, [v.give]) : null, min = Math.ceil(v.left / 60), [who, does] = WHO[v.kind];
    this.draw([v.n, v.give, v.get, short?.have, min, this.named], () => {
      const side_ = (side: "give" | "get", st: Stack) => {
        const lack = side === "give" && short, name = nameOf(rules, st.id);
        const said = lack ? `Tu en as ${short.have} / ${short.need} : ${name}` : `${side === "give" ? "Tu donnes" : "Tu reçois"} ${st.n} : ${name}`;
        return square({ id: st.id, title: said, n: lack ? `${short.have}/${short.need}` : st.n, cls: lack ? "short" : "", on: this.named === side, data: { do: side, item: st.id }, press: () => {
          this.named = this.named === side ? null : side;
          if (this.last) this.update(...this.last);
        } });
      };
      const named = this.named === "give" ? v.give : this.named === "get" ? v.get : null;
      return [inside(
        row(squares([...(v.give ? [side_("give", v.give), h("span", { class: "ui-arrow" }, "→")] : []), side_("get", v.get)], { across: "line" }),
          grow(`${who} ${does}`, h("br"), h("small", { title: "Il repart tout seul : tu ne perds rien." }, `Il repart dans ${min} min`))),
        named ? note(nameOf(rules, named.id)) : null,
        row(act("yes", v.give ? "Donner" : "Merci !", () => this.tutorial!.yes(), { kind: "go", mini: false, wide: true, off: short && "il t’en manque" }),
          act("no", "Non merci", () => this.decline(v.n), { mini: false, wide: true })))];
    });
  }
}
