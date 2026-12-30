/**
 * The Graph section, first of the right menu: the graph shown and the buildings that use it. Read only.
 * The one of the page's #<name> is opened at start, else default.
 */
import { type GraphInfo, listGraphs, readGraph } from "../../api.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { byId, esc, setStatusLine } from "../../../../../libs/web/dom.ts";
import { configClient } from "../../../../../libs/web/configClient.ts";

const TEMPLATE_NAME = "default";

/** Graphs of research-grow buildings (quarters, outposts, dungeons) are laid out by quarters.ts: not listed here. */
async function isGrowRule(name: string): Promise<boolean> {
  if (name.startsWith("_")) return false;
  try {
    return familyOf(await readGraph(name)) !== null;
  } catch {
    return false;
  }
}

export class FilesPanel {
  private graphs: GraphInfo[] = [];
  private current = "";
  private readonly statusEl = byId("status");

  constructor(private readonly root: HTMLElement, private readonly show: (cfg: BuildingConfig) => void) {}

  async start(): Promise<void> {
    this.root.addEventListener("change", (e) => this.run(this.load((e.target as HTMLSelectElement).value)));
    // A graph or a building changed elsewhere: read again.
    configClient.onSettled({ domain: ["generator-building-graph", "building-config"] }, () => this.run(this.refresh()), { others: true });
    await this.run(this.refresh());
  }

  private run(job: Promise<void>): Promise<void> {
    return job.catch((e) => setStatusLine(this.statusEl, (e as Error).message, "error"));
  }

  private async refresh(): Promise<void> {
    const all = await listGraphs();
    const hidden = await Promise.all(all.map((g) => isGrowRule(g.name)));
    this.graphs = all.filter((_, i) => !hidden[i]);
    const has = (name: string) => this.graphs.some((g) => g.name === name);
    const wanted = this.current || decodeURIComponent(location.hash.slice(1)).split("/")[0];
    const open = has(wanted) ? wanted : has(TEMPLATE_NAME) ? TEMPLATE_NAME : this.graphs[0]?.name;
    if (open) await this.load(open);
  }

  private async load(name: string): Promise<void> {
    const cfg = await readGraph(name);
    this.current = name;
    history.replaceState(null, "", `#${encodeURIComponent(name)}`);
    this.render();
    this.show(cfg);
    setStatusLine(this.statusEl, `${this.graphs.length} graphs.`);
  }

  private render(): void {
    const count = (n: number) => n ? `${n} building${n > 1 ? "s" : ""}` : "not used";
    const option = ({ name, buildings }: GraphInfo) =>
      `<option value="${esc(name)}"${name === this.current ? " selected" : ""}>${esc(name)} (${count(buildings.length)})</option>`;
    const real = this.graphs.filter((g) => !g.name.startsWith("_")), presets = this.graphs.filter((g) => g.name.startsWith("_"));
    const users = this.graphs.find((g) => g.name === this.current)?.buildings ?? [];
    byId("fileSum").textContent = this.current;
    this.root.innerHTML = `<label class="field">Graph
        <select id="cf-open">
          <optgroup label="Graphs">${real.map(option).join("")}</optgroup>
          <optgroup label="Presets of one layer">${presets.map(option).join("")}</optgroup>
        </select></label>
      <p class="small">${users.length ? `Used by ${users.map((n) => `<a href="/building-config/#${encodeURIComponent(n)}">${esc(n)}</a>`).join(", ")}` : "No building uses it."}</p>`;
  }
}
