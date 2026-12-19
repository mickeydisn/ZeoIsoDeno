/// <reference lib="dom" />
/**
 * Under the stage: the issues of the open building (unknown keys, keyR out of
 * 0..3, weights all 0, duplicate or missing names), checked live as you edit.
 * Click one: selects its tile, variant and asset.
 */
import { byId, h } from "../../../../libs/web/dom.ts";
import type { AppContext } from "./context.ts";

export class IssuesView {
  private readonly list = byId("issueList");

  constructor(private readonly ctx: AppContext) {
    this.list.addEventListener("click", (e) => {
      const li = (e.target as Element).closest<HTMLElement>("[data-issue]");
      if (!li) return;
      const issue = ctx.issues[Number(li.dataset.issue)];
      if (!issue?.tile) return;
      ctx.select(issue.tile, { variant: issue.variant ?? 0, asset: issue.asset ?? null, focus: issue.asset !== undefined ? "asset" : "tile" });
    });
  }

  render(): void {
    const { issues } = this.ctx;
    const count = byId("issueCount");
    count.textContent = String(issues.length);
    count.classList.toggle("bad", issues.some((i) => i.level === "error"));
    this.list.replaceChildren(
      ...issues.map((i, k) =>
        h("li", { class: `issue ${i.level}`, dataset: { issue: String(k) }, title: i.tile ? "Select it" : "" }, h("span", { class: "lvl" }, i.level), i.message)
      ),
      ...(issues.length ? [] : [h("li", { class: "hint" }, this.ctx.config ? "No issue." : "")]),
    );
  }
}
