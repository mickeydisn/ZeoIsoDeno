/// <reference lib="dom" />
/**
 * The tech tree page: loads every rules file (API of the Game Rules editor), edits them in memory
 * IN PLACE (model/edit.ts) and writes back only the files that changed.
 */
import { byId, h } from "../../../libs/web/dom.ts";
import { hasPicture, iconUrl } from "../../../libs/web/itemIcons.ts";
import { formatPhase, type PhaseFiles, phaseOrder } from "../../../libs/engine/game/phases.ts";
import { fetchRules, fetchState, saveRules } from "../../game-rules/web/api.ts";
import type { Doc } from "../../game-rules/web/types.ts";
import { type Analysis, analyze, type Issue } from "./analyzer.ts";
import { renderDetails } from "./details.ts";
import { buildGraph, countBy, type Graph, type GraphNode } from "./model/graph.ts";
import { type DrawLink, drawLinks } from "./model/derived.ts";
import { allAges, allTypes, defaultFilters, visibleIds, withNeighbours } from "./model/filters.ts";
import { forceLayout } from "./model/force.ts";
import { frenchMessage } from "./model/names.ts";
import { addEntry, addLink, linkCandidates, newEntry } from "./model/edit.ts";
import { layout, NODE_H, NODE_W } from "./model/layout.ts";
import { type NodeType, TYPE_LABEL } from "./model/links.ts";
import { GraphView, type Scene, TYPE_COLOR } from "./view.ts";

export class GraphPage {
  private files: PhaseFiles = {};
  private saved: Record<string, string> = {};
  private revs: Record<string, string> = {};
  private undo: string[] = [];
  private graph!: Graph;
  private analysis: Analysis | null = null;
  private selected: string | null = null;
  private byKey = new Map<string, string[]>();
  private focus: string[] = [];
  private filters = defaultFilters();
  /** Hidden nodes shown for a moment (clicked issue, search): the filters do not change. */
  private revealed = new Set<string>();
  private problems = new Map<string, "error" | "warning">();
  private follows = new Set<string>();
  private degree = new Map<string, number>();
  private view = new GraphView(document.querySelector("#svg")!, (id, shift) => this.pick(id, shift));
  /** The map is only computed again when what it shows changed. */
  private mapCache = { key: "", pos: new Map<string, { x: number; y: number }>() };

  async start(): Promise<void> {
    this.bind();
    await this.load();
  }

  private dirty(): string[] {
    return phaseOrder(this.files).order.filter((n) => formatPhase(this.files[n]) !== this.saved[n]);
  }

  private status(text: string, cls = ""): void {
    const s = byId("status");
    s.textContent = text;
    s.className = `status ${cls}`;
  }

  private async load(): Promise<void> {
    try {
      const names = Object.keys((await fetchState()).rules);
      const loaded = await Promise.all(names.map(fetchRules));
      this.files = {};
      this.saved = {};
      this.undo = [];
      for (const [i, name] of names.entries()) {
        this.files[name] = loaded[i].value;
        this.saved[name] = formatPhase(loaded[i].value);
        this.revs[name] = loaded[i].rev;
      }
      this.refresh();
      this.view.fit();
      this.status(`${names.length} rules files loaded`);
    } catch (e) {
      this.status(`Cannot read the rules: ${(e as Error).message}`, "error");
    }
  }

  private async save(): Promise<void> {
    let todo = this.dirty();
    if (!todo.length) return this.status("Nothing to save");
    // a change across files may only be valid once another file is written: try again while it progresses
    let error = "", done = 0;
    for (let progress = true; progress && todo.length;) {
      progress = false;
      for (const name of [...todo]) {
        try {
          const r = await saveRules(name, this.files[name] as Doc, this.revs[name]);
          this.revs[name] = r.rev;
          this.saved[name] = formatPhase(this.files[name]);
          todo = todo.filter((n) => n !== name);
          progress = true;
          done++;
        } catch (e) {
          error = `${name}: ${(e as Error).message}`;
        }
      }
    }
    this.updateButtons();
    if (todo.length) this.status(`Saved ${done}, NOT saved: ${error}`, "error");
    else this.status(`Saved ${done} file(s)`, "ok");
  }

  private edit(change: () => void): void {
    const before = JSON.stringify(this.files);
    try {
      change();
    } catch (e) {
      this.files = JSON.parse(before);
      return this.status((e as Error).message, "error");
    }
    if (JSON.stringify(this.files) === before) return;
    this.undo.push(before);
    this.refresh();
    this.status(`Not saved: ${this.dirty().join(", ") || "no change"}`, "warn");
  }

  private updateButtons(): void {
    byId<HTMLButtonElement>("btnSave").disabled = !this.dirty().length;
    byId<HTMLButtonElement>("btnUndo").disabled = !this.undo.length;
  }

  /** Rules ids of the analyzer -> node ids ("plank" or "item:plank"). */
  private resolve(ref: string): string[] {
    return this.graph.byId.has(ref) ? [ref] : this.byKey.get(ref) ?? [];
  }

  /** Graph, filters, drawing, checks, panels: everything after the files changed. */
  private refresh(): void {
    this.graph = buildGraph(this.files);
    this.byKey.clear();
    for (const n of this.graph.nodes) (this.byKey.get(n.key) ?? this.byKey.set(n.key, []).get(n.key)!).push(n.id);
    if (this.selected && !this.graph.byId.has(this.selected)) this.selected = null;
    this.degree.clear();
    for (const e of this.graph.edges) {
      if (e.kind === "age" || e.kind === "next age") continue;
      for (const id of [e.from, e.to]) this.degree.set(id, (this.degree.get(id) ?? 0) + 1);
    }
    for (const id of this.revealed) if (!this.graph.byId.has(id)) this.revealed.delete(id);
    this.check();
    this.renderFilters();
    byId("searchList").replaceChildren(...this.graph.nodes.map((n) => h("option", { value: n.id }, `${n.label} — ${TYPE_LABEL[n.type]}`)));
    this.redraw();
    this.renderDetails();
    this.updateButtons();
  }

  /** The nodes the filters (or "Problems only") let through, without the revealed ones. */
  private filtered(): Set<string> {
    if (!byId<HTMLInputElement>("problemsOnly").checked) return visibleIds(this.graph, this.filters);
    return withNeighbours(this.graph, new Set(this.problems.keys()));
  }

  private radius(id: string): number {
    return Math.min(30, 11 + 2.4 * Math.sqrt(this.degree.get(id) ?? 0));
  }

  private icon(n: GraphNode): string | undefined {
    const id = n.type === "item" ? n.key : n.type === "recipe" ? String((n.entry.out as { id?: unknown } | undefined)?.id) : "";
    return hasPicture(id) ? iconUrl(id) : undefined;
  }

  private scene(): Scene {
    const ids = new Set([...this.filtered(), ...this.revealed]);
    const nodes = this.graph.nodes.filter((n) => ids.has(n.id));
    const links = drawLinks(this.graph, ids);
    const mode = byId<HTMLSelectElement>("mode").value as Scene["mode"];
    const ageName = (age: number) => this.graph.byId.get(`age:${age}`)?.label ?? `Age ${age}`;
    const base = { mode, nodes, links, radius: (id: string) => this.radius(id), icon: (n: GraphNode) => this.icon(n) };
    const box = document.querySelector("#svg")!.getBoundingClientRect();
    const aspect = box.width / Math.max(1, box.height);
    if (mode === "columns") {
      const edges = links.filter((l) => !l.common).map((l: DrawLink, i) => ({ id: String(i), from: l.from, to: l.to, kind: "link", field: -1, owner: l.to }));
      const l = layout(nodes, edges, "lanes", aspect);
      const pos = new Map([...l.pos].map(([id, p]) => [id, { x: p.x + NODE_W / 2, y: p.y + NODE_H / 2 }]));
      return { ...base, pos, regions: l.lanes.map((b) => ({ label: ageName(b.age), x: b.x, y: b.y ?? 0, w: b.w, h: b.h ?? l.height })) };
    }
    const dots = nodes.map((n) => ({ id: n.id, age: n.age, r: this.radius(n.id) }));
    const pull = links.filter((l) => !l.common);
    const key = JSON.stringify([dots, pull.map((l) => [l.from, l.to]), aspect.toFixed(1)]);
    if (key !== this.mapCache.key) this.mapCache = { key, pos: forceLayout(dots, pull, aspect) };
    const pos = this.mapCache.pos;
    const ages = [...new Set(nodes.map((n) => n.age))].sort((a, b) => a - b);
    const regions = ages.length < 2 ? [] : ages.map((age) => {
      const pts = nodes.filter((n) => n.age === age).map((n) => pos.get(n.id)!);
      const x0 = Math.min(...pts.map((p) => p.x)) - 45, y0 = Math.min(...pts.map((p) => p.y)) - 45;
      return { label: ageName(age), x: x0, y: y0, w: Math.max(...pts.map((p) => p.x)) + 45 - x0, h: Math.max(...pts.map((p) => p.y)) + 45 - y0 };
    });
    return { ...base, pos, regions };
  }

  private redraw(): void {
    const scene = this.scene();
    this.view.draw(scene);
    const derived = scene.links.filter((l) => l.derived && !l.common).length;
    const common = scene.links.filter((l) => l.common).length;
    byId("counts").textContent = `${scene.nodes.length} / ${this.graph.nodes.length} nodes, ${scene.links.length - common} links (${derived} through hidden nodes)` +
      (common ? `, ${common} more through common materials on hover` : "") +
      (this.graph.dangling.length ? `, ${this.graph.dangling.length} link(s) to a missing entry` : "") +
      (scene.nodes.length ? "" : ". Nothing to show: tick an age and a type.");
    this.highlight();
  }

  private highlight(): void {
    const linked = new Set(this.graph.edges.filter((e) => e.kind !== "age").flatMap((e) => [e.from, e.to]));
    // a harvest rule with `gives: null` is scenery: having no link is what it says
    const isolated = new Set(this.graph.nodes.filter((n) => !linked.has(n.id) && !(n.type === "harvest" && n.entry.gives === null)).map((n) => n.id));
    this.view.mark({
      problems: this.problems,
      follows: this.follows,
      isolated,
      selected: this.selected,
      focus: this.focus,
      depth: Number(byId<HTMLSelectElement>("depth").value),
    });
  }

  /** Which nodes are wrong themselves (roots), and which only follow from them. */
  private findProblems(): void {
    this.problems.clear();
    this.follows.clear();
    for (const i of this.analysis?.issues ?? []) {
      if (i.severity === "info") continue;
      for (const id of i.refs.flatMap((r) => this.resolve(r))) {
        if (i.causedBy) this.follows.add(id);
        else if (this.problems.get(id) !== "error") this.problems.set(id, i.severity);
      }
    }
    for (const [ref, r] of Object.entries(this.analysis?.reachability ?? {})) if (!r.reachable && this.graph.byId.has(ref)) this.follows.add(ref);
  }

  private check(): void {
    const box = byId("checks");
    try {
      this.analysis = analyze(this.files);
    } catch (e) {
      this.analysis = null;
      this.findProblems();
      box.replaceChildren(h("h2", null, "Tree check"), h("p", { class: "unavailable" }, `The analyzer failed: ${(e as Error).message}. Nothing was checked.`));
      return;
    }
    const a = this.analysis;
    this.findProblems();
    // roots listed, each with what follows from it folded under it (its lines are made when opened)
    const roots = a.issues.filter((i) => !i.causedBy);
    const under = new Map<Issue, Issue[]>();
    const rootOf = new Map<string, Issue>();
    for (const r of roots) for (const ref of r.refs) if (!rootOf.has(ref)) rootOf.set(ref, r);
    const orphans: Issue[] = [];
    for (const i of a.issues) {
      if (!i.causedBy) continue;
      const r = i.causedBy.map((c) => rootOf.get(c)).find((x) => x);
      if (r) (under.get(r) ?? under.set(r, []).get(r)!).push(i);
      else orphans.push(i);
    }
    const shown = this.filtered();
    const hidden = (i: Issue) => {
      const ids = i.refs.flatMap((r) => this.resolve(r));
      return ids.length > 0 && !ids.some((id) => shown.has(id));
    };
    const line = (i: Issue) =>
      h("button", { class: `issue ${i.severity}`, type: "button", title: i.refs.length ? `${i.code}: ${i.message}` : `${i.code}: names no node`, disabled: !i.refs.length, onclick: () => this.showIssue(i) },
        h("b", null, `${i.severity === "error" ? "✕" : i.severity === "warning" ? "!" : "i"} ${i.severity.toUpperCase()}${i.age !== undefined ? ` · age ${i.age}` : ""} — `),
        frenchMessage(this.graph, i.message),
        hidden(i) ? h("em", null, " (hidden: click to show)") : null);
    const onHidden = roots.filter(hidden).length;
    const fold = (title: string, list: Issue[]) => {
      const d = h("details", { class: "follows" }, h("summary", null, title));
      d.ontoggle = () => {
        if (d.open && d.children.length === 1) d.append(...list.map(line));
      };
      return d;
    };
    const warnings = roots.filter((i) => i.severity === "warning").length;
    box.replaceChildren(
      h("h2", null, "Tree check"),
      h("p", null, `${a.ok ? "OK" : "Problems found"}: ${a.stats.rootErrors} root error(s), ${warnings} warning(s), ${a.stats.consequences} consequence(s)`),
      ...(onHidden ? [h("p", { class: "hidden-count" }, `${onHidden} on hidden nodes (click an issue to show it)`)] : []),
      h("p", { class: "note" }, a.stats.tutorialSteps ? `Tutorial checked: ${a.stats.tutorialSteps} steps. Objectives: ${a.stats.objectives}, orders: ${a.stats.orders}.` : "Tutorial NOT checked."),
      ...roots.flatMap((r) => {
        const list = under.get(r);
        return list ? [line(r), fold(`${list.length} consequence(s)`, list)] : [line(r)];
      }),
      ...(orphans.length ? [fold(`${orphans.length} consequence(s) of no listed root`, orphans)] : []),
    );
  }

  private showIssue(i: Issue): void {
    const ids = i.refs.flatMap((r) => this.resolve(r));
    if (!ids.length) return this.status("This issue names no node of the graph", "warn");
    this.reveal(ids);
    this.focus = ids;
    this.selected = ids.length === 1 ? ids[0] : null;
    this.highlight();
    this.renderDetails(ids[0]);
    this.view.show(ids);
    byId("details").scrollIntoView();
  }

  /** Shows these nodes for a moment, whatever the filters (which stay as they are). */
  private reveal(ids: string[]): void {
    const shown = this.filtered();
    const extra = ids.filter((id) => !shown.has(id));
    if (!extra.length && !this.revealed.size) return;
    this.revealed = new Set(extra);
    this.redraw();
  }

  private go(id: string): void {
    if (!this.graph.byId.has(id)) return this.status(`${id} not found`, "warn");
    this.reveal([id]);
    this.selected = id;
    this.focus = [];
    this.highlight();
    this.renderDetails();
    this.view.show([id]);
  }

  private pick(id: string | null, shift: boolean): void {
    if (shift && id && this.selected && id !== this.selected) {
      const a = this.graph.byId.get(this.selected)!, b = this.graph.byId.get(id)!;
      const found = [...linkCandidates(a, b), ...linkCandidates(b, a)];
      if (!found.length) return this.status(`No field can link ${a.id} and ${b.id}`, "warn");
      const answer = found.length === 1
        ? (confirm(`Add link ${found[0].owner.label} → ${found[0].other.label}: ${found[0].label}?`) ? "1" : null)
        : prompt(found.map((c, i) => `${i + 1}. ${c.owner.label} → ${c.other.label}: ${c.label}`).join("\n"), "1");
      const c = found[Number(answer) - 1];
      if (c) this.edit(() => addLink(this.files, c.owner, c.field, c.other.key));
      return;
    }
    this.selected = id;
    this.focus = [];
    // a click on the background drops what was only shown for a moment
    if (!id && this.revealed.size) (this.revealed.clear(), this.redraw());
    this.highlight();
    this.renderDetails();
  }

  private renderDetails(id = this.selected): void {
    const box = byId("details");
    const node = id ? this.graph.byId.get(id) : undefined;
    if (!node) return void box.replaceChildren(h("p", { class: "note" }, "No node selected."));
    renderDetails(box, { graph: this.graph, files: this.files, edit: (c) => this.edit(c), go: (x) => this.go(x) }, node);
  }

  private filtersChanged(): void {
    this.revealed.clear();
    this.focus = [];
    this.renderFilters();
    this.check();
    this.redraw();
    this.view.fit();
  }

  private renderFilters(): void {
    const box = <T>(set: Set<T>, value: T, label: string, color?: string) =>
      h("label", null,
        h("input", { type: "checkbox", checked: set.has(value), onchange: () => {
          if (!set.delete(value)) set.add(value);
          this.filtersChanged();
        } }),
        h("span", color ? { style: { color } } : null, label));
    const quick = <T>(set: Set<T>, all: T[]) =>
      h("div", { class: "quick" },
        ...([["All", all], ["None", []]] as [string, T[]][]).map(([name, list]) =>
          h("button", { class: "mini", type: "button", onclick: () => {
            set.clear();
            for (const v of list) set.add(v);
            this.filtersChanged();
          } }, name)));
    const ages = allAges(this.graph);
    byId("ageFilter").replaceChildren(quick(this.filters.ages, ages), ...ages.map((a) =>
      box(this.filters.ages, a, this.graph.byId.get(`age:${a}`)?.label ?? `Age ${a} (no age entry)`)));
    const counts = countBy(this.graph.nodes, (n) => n.type);
    const types = allTypes(this.graph);
    byId("typeFilter").replaceChildren(quick(this.filters.types, types), ...types.map((t) =>
      box(this.filters.types, t, `${TYPE_LABEL[t]} (${counts[t]})`, TYPE_COLOR[t])));
  }

  private newNode(): void {
    const type = prompt("New entry type: item, recipe or unlock (technology)", "item")?.trim() as NodeType | undefined;
    if (!type || !["item", "recipe", "unlock"].includes(type)) return;
    const file = prompt(`File (${this.graph.order.join(", ")})`, this.graph.order.at(-1))?.trim();
    if (!file || !this.files[file]) return this.status("Unknown file", "error");
    const id = prompt("Id (a-z, 0-9, _)")?.trim();
    if (!id) return;
    const name = prompt("Name (French)", id)?.trim() || id;
    let created = "";
    this.edit(() => created = addEntry(this.files, file, type, newEntry(type, id, name)));
    if (created) this.go(created);
  }

  private bind(): void {
    byId("btnSave").onclick = () => void this.save();
    byId("btnFit").onclick = () => this.view.fit();
    byId("btnNew").onclick = () => this.newNode();
    byId("btnCheck").onclick = () => {
      this.check();
      this.highlight();
      byId("checks").scrollIntoView();
      this.status(this.analysis ? "Tree checked" : "Not checked: the analyzer failed", this.analysis ? "" : "error");
    };
    byId("btnReload").onclick = () => {
      if (!this.dirty().length || confirm("Drop the changes not saved?")) void this.load();
    };
    byId("btnUndo").onclick = () => {
      const before = this.undo.pop();
      if (!before) return;
      this.files = JSON.parse(before);
      this.refresh();
      this.status(`Undone. Not saved: ${this.dirty().join(", ") || "nothing"}`);
    };
    byId("problemsOnly").onchange = () => this.filtersChanged();
    let resize: ReturnType<typeof setTimeout> | undefined;
    addEventListener("resize", () => {
      clearTimeout(resize);
      resize = setTimeout(() => (this.redraw(), this.view.fit()), 200);
    });
    byId("mode").onchange = () => {
      this.redraw();
      this.view.fit();
    };
    byId("depth").onchange = () => this.highlight();
    byId<HTMLInputElement>("search").onkeydown = (e) => {
      if (e.key !== "Enter") return;
      const q = (e.target as HTMLInputElement).value.trim().toLowerCase();
      if (!q) return;
      const n = this.graph.byId.get(q) ?? this.graph.nodes.find((n) => n.key.toLowerCase() === q || n.label.toLowerCase() === q) ??
        this.graph.nodes.find((n) => `${n.label} ${n.key}`.toLowerCase().includes(q));
      if (n) this.go(n.id);
      else this.status("Not found", "warn");
    };
    addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        void this.save();
      }
    });
    addEventListener("beforeunload", (e) => {
      if (this.graph && this.dirty().length) e.preventDefault();
    });
  }
}
