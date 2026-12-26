/// <reference lib="dom" />
/** The assistant's card: why, and a button that plans it. Shown from age 2; "Plus tard" hides that advice. */
import { h } from "../../dom.ts";
import { suggest, type Suggestion } from "@iso-engine/game/assistant.ts";
import type { WindowHost } from "../dock/windows.ts";
import { openBuilding } from "../repair.ts";

export const ADVICE_AGE = 2;
export const adviceId = (s: Suggestion) => `${s.why}:${s.build ?? s.prefab}`;

export class AdviceCard {
  readonly root = h("div", { class: "dk-card", hidden: true });
  private skipped = new Set<string>();
  private shown = "";
  private wait = 0;
  private first?: Suggestion;
  private named = "";

  /** `plan` lays the ghost site of a suggestion and gives the refusal text, or "". */
  constructor(private plan: (s: Suggestion) => string) {
    this.root.addEventListener("pointerdown", (e) => e.stopPropagation());
  }

  update(host: WindowHost, dt: number, say: (code: string) => string): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 2;
    const first = this.first = host.state.age >= ADVICE_AGE ? suggest(host.state, host.rules, host.view).find((s) => !this.skipped.has(adviceId(s))) : undefined;
    const key = first ? adviceId(first) : "";
    if (key === this.shown) return;
    this.shown = key;
    this.root.hidden = !first;
    if (!first) return;
    const name = first.build ? host.rules.builds.find((b) => b.id === first.build)?.name : host.rules.prefabs?.find((p) => p.id === first.prefab)?.name;
    this.named = name ?? "";
    const why = h("p", {}, say(first.why));
    this.root.replaceChildren(why,
      h("button", { type: "button", class: "ad-plan", onclick: () => {
        const no = this.accept();
        if (no) why.textContent = no;
      } }, `${first.open === undefined ? "Prévoir" : "Ouvrir"} : ${this.named}`),
      " ",
      h("button", { type: "button", onclick: () => this.later() }, "Plus tard"));
  }

  // ---------- for a screen that draws the advice itself ----------

  /** The advice of the moment, and the name of what it would build. */
  get advice(): (Suggestion & { name: string }) | null {
    return this.first ? { ...this.first, name: this.named } : null;
  }

  /** Lays it as a plan; the text of the refusal, or "". */
  accept(): string {
    if (this.first?.open !== undefined) return openBuilding(this.first.open), this.wait = 0, "";
    const no = this.first ? this.plan(this.first) : "";
    if (!no) this.wait = 0;
    return no;
  }

  /** "Not now": that advice is not said again. */
  later(): void {
    if (this.first) this.skipped.add(adviceId(this.first));
    this.first = undefined;
    this.wait = 0;
  }
}
