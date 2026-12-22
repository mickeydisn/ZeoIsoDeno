/// <reference lib="dom" />
/**
 * Le panneau de production (touche P) : pour chaque objet, ce qui est fait et utilisé par minute,
 * le stock, et ce qui bloque. Mis à jour chaque seconde. Les chiffres sont ceux de `flows()`, sans calcul à nous.
 */
import { h } from "../dom.ts";
import { flows, type ItemFlow } from "@iso-engine/game/flows.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { colorOf, iconUrl } from "./icons.ts";
import { MOOD_COLOR, type Mood } from "./status.ts";

/** Les lignes du tableau : les objets qui bougent ou qu'on a, tels que `flows()` les donne. */
export function rowsOf(s: GameState, rules: Rules): ItemFlow[] {
  return flows(s, rules).items.filter((i) => i.producedPerMin > 0 || i.consumedPerMin > 0 || i.stock > 0 || i.blocker);
}

const EVERY = 1;

export class FlowsPanel {
  readonly root = h("div", { class: "jeu-flows", hidden: true });
  private t = EVERY;

  constructor(private rules: Rules, private say: (code: string, vars?: Record<string, string | number>) => string, private pinned?: (r: ItemFlow) => void) {}

  get open(): boolean {
    return !this.root.hidden;
  }

  toggle(s: GameState | null): void {
    this.root.hidden = !this.root.hidden;
    this.t = EVERY;
    if (!this.root.hidden && s) this.draw(s);
  }

  close(): void {
    this.root.hidden = true;
  }

  /** Une fois par seconde, tant qu'il est ouvert. */
  update(dt: number, s: GameState): void {
    if (this.root.hidden) return;
    this.t += dt;
    if (this.t < EVERY) return;
    this.t = 0;
    this.draw(s);
  }

  private draw(s: GameState): void {
    const rows = rowsOf(s, this.rules), say = this.say;
    const legend = (m: Mood, code: string) => h("span", { class: "key", style: { "--c": MOOD_COLOR[m] } }, h("u", {}), say(code));
    this.root.replaceChildren(
      h("h2", {}, say("ui_flows")),
      rows.length
        ? h("table", {},
          h("tr", {}, h("th", {}, ""), h("th", {}, say("ui_flows_made")), h("th", {}, say("ui_flows_used")), h("th", {}, say("ui_flows_stock"))),
          ...rows.flatMap((r) => [
            h("tr", { dataset: { item: r.item }, title: "Clic : épingler à l’écran", onclick: () => this.pinned?.(r) },
              h("td", { class: "who", style: { "--c": colorOf(r.item) } }, h("i", { style: { "background-image": `url(${iconUrl(r.item)})` } }), r.name),
              h("td", { class: "made" }, String(r.producedPerMin)), h("td", { class: "used" }, String(r.consumedPerMin)), h("td", { class: "stock" }, String(r.stock))),
            r.blocker ? h("tr", { class: "why" }, h("td", { colSpan: 4 }, say(r.blocker.code, r.blocker.vars))) : null,
          ]))
        : h("p", {}, say("ui_flows_empty")),
      h("div", { class: "legend" }, legend("work", "ui_state_work"), legend("wait", "ui_state_wait"), legend("stuck", "ui_state_stuck"), legend("site", "ui_state_site")),
    );
  }
}
