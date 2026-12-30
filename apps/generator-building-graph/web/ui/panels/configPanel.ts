/** "Phases" section: the steps a building grows by, run in order. Read only. */
import type { BuildingConfig, Phase } from "@iso-engine/generator/building/types.ts";
import { esc } from "../../../../../libs/web/dom.ts";

function line(p: Phase): string {
  if (p.kind === "close") return `<b>Close</b> the open edges, at most ${p.maxSteps} steps`;
  return `<b>Grow</b> ${p.count} steps${p.target ? ` toward ${esc(p.target)}` : ""}`;
}

export function renderConfigPanel(cfg: BuildingConfig): string {
  if (!cfg.phases.length) return `<div class="small">No phase: only the start tile is placed.</div>`;
  return `<p class="hint">After the start tile, from top to bottom.</p>
  ${cfg.phases.map((p, i) => `<div class="phase ${p.kind}">${i + 1}. ${line(p)}</div>`).join("")}`;
}
