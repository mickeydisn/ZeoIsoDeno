/// <reference lib="dom" />
/** The visitor's offer: what is given, what is received, the time left, yes or no. A square tapped says its name. */
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import type { TutorialView } from "../../../../../../libs/web/gameUi/tutorialView.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { lacking } from "@iso-engine/game/stock.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import type { VisitKind } from "@iso-engine/game/visits.ts";
import { picture } from "../icons.ts";
import { Block, button } from "./block.ts";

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
    let v = this.tutorial && !this.tutorial.root.hidden ? this.tutorial.offer : null;
    // answered just now: the view has not looked again yet
    if (v && v.n <= (s.visited ?? -1)) v = null;
    if (!v) return this.draw(null, () => []);
    if (v.n !== this.visit) this.named = null, this.visit = v.n;
    const short = v.give ? lacking({ s, rules, events: [] }, [v.give]) : null, min = Math.ceil(v.left / 60), [who, does] = WHO[v.kind];
    this.draw([v.n, v.give, v.get, short?.have, min, this.named], () => {
      const square = (side: "give" | "get", st: Stack) => {
        const lack = side === "give" && short, name = nameOf(rules, st.id);
        const said = lack ? `Tu en as ${short.have} / ${short.need} : ${name}` : `${side === "give" ? "Tu donnes" : "Tu reçois"} ${st.n} : ${name}`;
        return h("button", { type: "button", class: `i2-col-sq${lack ? " short" : ""}`, dataset: { do: side, item: st.id }, title: said, attrs: { "aria-label": said, "aria-pressed": String(this.named === side) }, onclick: () => {
          this.named = this.named === side ? null : side;
          if (this.last) this.update(...this.last);
        } }, picture(iconUrl(st.id)), h("b", {}, lack ? `${short.have}/${short.need}` : String(st.n)));
      };
      const named = this.named === "give" ? v.give : this.named === "get" ? v.get : null;
      return [
        h("div", { class: "i2-col-deal", title: `${who} ${does}. Il repart tout seul : tu ne perds rien.` },
          ...(v.give ? [square("give", v.give), h("em", {}, "→")] : []), square("get", v.get),
          h("small", {}, h("span", {}, who), h("span", {}, `${min} min`))),
        ...(named ? [h("p", { class: "i2-col-dim" }, nameOf(rules, named.id))] : []),
        h("div", { class: "i2-col-row i2-col-answer" },
          Object.assign(button("yes", v.give ? "Donner" : "Merci !", () => this.tutorial!.yes(), "i2-btn small primary"), { disabled: !!short }),
          button("no", "Non merci", () => this.decline(v.n))),
      ];
    });
  }
}
