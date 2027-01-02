/**
 * "Graph check" card: the instant checks of config/graphCheck.ts, refreshed
 * on every edit, and the on-demand link test of generator/linkTest.ts, which
 * names the links that cause unresolved cells.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../../state.ts";
import type { GenerateOptions } from "@iso-engine/generator/building/generate/generator.ts";
import {
  checkGraph,
  type GraphIssue,
} from "@iso-engine/generator/building/config/graphCheck.ts";
import {
  type Link,
  linkName,
  type LinkTestReport,
  type SampleStats,
  testLinks,
} from "@iso-engine/generator/building/generate/linkTest.ts";
import { byId, delegate, esc } from "../../../../../libs/web/dom.ts";

const ICON = { error: "✖", warn: "⚠", info: "ℹ" };
const DEFAULT_SEEDS = 12;

export class CheckPanel {
  private ctx!: EditorContext;
  private report: LinkTestReport | null = null;
  /** Config JSON the report was made on, to flag it as outdated. */
  private reportJson = "";
  private running: { done: number; total: number; stop: boolean } | null = null;
  private seeds = DEFAULT_SEEDS;

  constructor(
    private readonly root: HTMLElement,
    /** Start, blocked cells and start tile of the generator panel. */
    private readonly generateOptions: () => Omit<GenerateOptions, "seed">,
  ) {}

  bind(ctx: EditorContext): void {
    this.ctx = ctx;
    delegate(this.root, "click", {
      "#ck-run": () => void this.run(),
      "#ck-stop": () => this.running && (this.running.stop = true),
    });
    delegate(this.root, "change", {
      "#ck-seeds": (
        el,
      ) => (this.seeds = Math.max(
        1,
        Math.min(100, Math.round(+el.value) || DEFAULT_SEEDS),
      )),
    });
  }

  /** Runs the instant checks (call for every graph opened). */
  update(cfg: BuildingConfig): void {
    const issues = checkGraph(cfg);
    this.summary(issues);
    const list = issues.length
      ? `<ul class="ck-list">${
        issues.map((i) => this.issueRow(i)).join("")
      }</ul>`
      : `<div class="small">✔ No problem found in the link graph.</div>`;
    this.root.innerHTML = `${list}
      <p class="help">Instant checks of the link graph, run again for every graph opened.</p>
      <div class="row">
        ${
      this.running
        ? `<button id="ck-stop">Stop</button><span class="small">testing… ${this.running.done}/${this.running.total} runs</span>`
        : `<button id="ck-run" title="generate the seeds as is, then with each enabled link switched off, and compare">Test links</button>`
    }
        <label class="small" title="seeds generated per run">with <input id="ck-seeds" type="number" min="1" max="100" value="${this.seeds}"> seeds</label>
      </div>
      <p class="help">Test links generates the seeds as is, then with each enabled link switched off, to show which links matter.</p>
      ${
      this.report
        ? this.renderReport(
          this.report,
          JSON.stringify(cfg) !== this.reportJson,
        )
        : ""
    }`;
  }

  /** Summary of the closed "Check" section: counts by level. */
  private summary(issues: GraphIssue[]): void {
    const n = (level: GraphIssue["level"]) =>
      issues.filter((i) => i.level === level).length;
    const errors = n("error"), warns = n("warn");
    const el = byId("checkSum");
    el.textContent = errors || warns
      ? [errors && `${errors} ✖`, warns && `${warns} ⚠`].filter(Boolean).join(" · ")
      : "✔ no problem";
    el.classList.toggle("ck-error", errors > 0);
    el.classList.toggle("ck-warn", !errors && warns > 0);
  }

  private issueRow(issue: GraphIssue): string {
    return `<li class="ck-${issue.level}"><span class="ck-icon">${
      ICON[issue.level]
    }</span> ${esc(issue.text)}</li>`;
  }

  private renderReport(r: LinkTestReport, outdated: boolean): string {
    const stats = (s: SampleStats) =>
      `${s.failedSeeds}/${r.seeds} seeds with unresolved cells (${s.unresolved} cells), ${s.building} building tiles`;
    const head = `<div class="small"><b>Link test</b>${
      outdated
        ? ` <span class="ck-warn">(another graph since: run it again)</span>`
        : ""
    }<br>
      As is: ${stats(r.base)}.</div>`;
    if (!r.base.unresolved) {
      return `${head}<div class="small">✔ Every seed closes: no link to blame.</div>`;
    }
    const causes = r.rows.filter((x) => x.verdict === "cause");
    const needed = r.rows.filter((x) => x.verdict === "needed");
    const causeList = causes.length
      ? `<ul class="ck-list">${
        causes.map((x) =>
          `<li class="ck-error"><span class="ck-icon">✖</span> <b>${
            esc(linkName(x.link))
          }</b> causes errors. Without it: ${stats(x.without)}.</li>`
        ).join("")
      }</ul>`
      : `<div class="small">No single link explains them: they come from several links together, or from the phase settings.</div>`;
    const neededList = needed.length
      ? `<div class="small">Removing these also removes the errors, but breaks the building: ${
        needed.map((x) => `${esc(linkName(x.link))} (${esc(x.note ?? "")})`)
          .join(", ")
      }.</div>`
      : "";
    return head + causeList + neededList;
  }

  private async run(): Promise<void> {
    if (this.running) return;
    const cfg: BuildingConfig = structuredClone(this.ctx.state.cfg);
    const json = JSON.stringify(this.ctx.state.cfg);
    const gen = this.generateOptions();
    const running = (this.running = {
      done: 0,
      total: cfg.faceLinks.length + 1,
      stop: false,
    });
    this.update(this.ctx.state.cfg);
    try {
      const report = await testLinks(cfg, {
        seeds: this.seeds,
        generate: gen,
        onProgress: (done, total) => {
          running.done = done;
          running.total = total;
          const info = this.root.querySelector("#ck-stop + .small");
          if (info) info.textContent = `testing… ${done}/${total} runs`;
        },
        cancelled: () => running.stop,
      });
      if (report) {
        this.report = report;
        this.reportJson = json;
      }
    } finally {
      this.running = null;
      this.update(this.ctx.state.cfg);
    }
  }
}
