/// <reference lib="dom" />
/**
 * The tech tree page: loads every rules file (API of the Game Rules editor), edits them in memory
 * IN PLACE (model/edit.ts) and writes back only the files that changed.
 */
import { byId, h } from "../../../libs/web/dom.ts";
import { formatPhase, type PhaseFiles, phaseOrder } from "../../../libs/engine/game/phases.ts";
import { fetchRules, fetchState, saveRules } from "../../game-rules/web/api.ts";
import type { Doc } from "../../game-rules/web/types.ts";
import { type Analysis, analyze, type Issue } from "./analyzer.ts";
import { renderDetails } from "./details.ts";
import { buildGraph, countBy, type Graph, reach } from "./model/graph.ts";
import { addEntry, addLink, linkCandidates, newEntry } from "./model/edit.ts";
import { layout, type LayoutMode } from "./model/layout.ts";
import { NODE_TYPES, type NodeType, TYPE_LABEL } from "./model/links.ts";
import { GraphView, TYPE_COLOR } from "./view.ts";

const MEMBER = (kind: string) => kind !== "age" && kind !== "next age";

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
  private hiddenAges = new Set<number>();
  private hiddenTypes = new Set<NodeType>(["harvest", "order", "biome", "neighbour", "relic"]);
  private view = new GraphView(document.querySelector("#svg")!, document.querySelector("#world")!, (id, shift) => this.pick(id, shift));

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
    this.check();
    this.renderFilters();
    byId("searchList").replaceChildren(...this.graph.nodes.map((n) => h("option", { value: n.id }, `${n.label} — ${TYPE_LABEL[n.type]}`)));
    this.redraw();
    this.renderDetails();
    this.updateButtons();
  }

  private redraw(): void {
    const nodes = this.graph.nodes.filter((n) => !this.hiddenAges.has(n.age) && !this.hiddenTypes.has(n.type));
    const ids = new Set(nodes.map((n) => n.id));
    const edges = this.graph.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
    const l = layout(nodes, edges, byId<HTMLSelectElement>("mode").value as LayoutMode);
    const drawn = edges.filter((e) => e.kind !== "age");
    this.view.draw(nodes, drawn, l, (age) => this.graph.byId.get(`age:${age}`)?.label ?? `Age ${age}`);
    byId("counts").textContent = `${nodes.length} / ${this.graph.nodes.length} nodes, ${drawn.length} links drawn` +
      (this.graph.dangling.length ? `, ${this.graph.dangling.length} link(s) to a missing entry` : "");
    this.highlight();
  }

  private highlight(): void {
    const depth = Number(byId<HTMLSelectElement>("depth").value);
    const sel = this.selected;
    const up = sel ? reach(this.graph, sel, "up", MEMBER, depth) : new Set<string>();
    const down = sel ? reach(this.graph, sel, "down", MEMBER, depth) : new Set<string>();
    const linked = new Set(this.graph.edges.filter((e) => e.kind !== "age").flatMap((e) => [e.from, e.to]));
    // a harvest rule with `gives: null` is scenery: having no link is what it says
    const givesNothing = new Set(this.graph.nodes.filter((n) => n.type === "harvest" && n.entry.gives === null).map((n) => n.id));
    // roots are marked strongly; what only follows from them, lightly
    const marks = new Map<string, "error" | "warning">();
    const follows = new Set<string>();
    for (const i of this.analysis?.issues ?? []) {
      if (i.severity === "info") continue;
      for (const id of i.refs.flatMap((r) => this.resolve(r))) {
        if (i.causedBy) follows.add(id);
        else if (marks.get(id) !== "error") marks.set(id, i.severity);
      }
    }
    const unreachable = new Set(Object.entries(this.analysis?.reachability ?? {}).filter(([, r]) => !r.reachable).map(([r]) => r).filter((r) => this.graph.byId.has(r)));
    for (const [id, g] of this.view.nodeEls) {
      const c = g.classList;
      c.toggle("selected", id === sel);
      c.toggle("focus", this.focus.includes(id));
      c.toggle("up", up.has(id));
      c.toggle("down", down.has(id));
      c.toggle("isolated", !linked.has(id) && !givesNothing.has(id));
      c.toggle("unreachable", unreachable.has(id));
      c.toggle("error", marks.get(id) === "error");
      c.toggle("warning", marks.get(id) === "warning");
      c.toggle("consequence", !marks.has(id) && follows.has(id));
    }
    const upSide = new Set([...up, sel ?? ""]), downSide = new Set([...down, sel ?? ""]);
    for (const e of this.graph.edges) {
      const p = this.view.edgeEls.get(e.id);
      if (!p) continue;
      p.classList.toggle("up", !!sel && MEMBER(e.kind) && up.has(e.from) && upSide.has(e.to));
      p.classList.toggle("down", !!sel && MEMBER(e.kind) && down.has(e.to) && downSide.has(e.from));
    }
    byId("svg").classList.toggle("has-focus", !!sel || this.focus.length > 0);
  }

  private check(): void {
    const box = byId("checks");
    try {
      this.analysis = analyze(this.files);
    } catch (e) {
      this.analysis = null;
      box.replaceChildren(h("h2", null, "Tree check"), h("p", { class: "unavailable" }, `The analyzer failed: ${(e as Error).message}. Nothing was checked.`));
      return;
    }
    const a = this.analysis;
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
    const line = (i: Issue) =>
      h("button", { class: `issue ${i.severity}`, type: "button", title: i.refs.length ? i.code : `${i.code}: names no node`, disabled: !i.refs.length, onclick: () => this.showIssue(i) },
        `${i.severity.toUpperCase()}${i.age !== undefined ? ` (age ${i.age})` : ""}: ${i.message}`);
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
  }

  /** Lifts the filters that hide one of these nodes. */
  private reveal(ids: string[]): void {
    let changed = false;
    for (const id of ids) {
      const n = this.graph.byId.get(id)!;
      changed = this.hiddenAges.delete(n.age) || changed;
      changed = this.hiddenTypes.delete(n.type) || changed;
    }
    if (changed) (this.renderFilters(), this.redraw());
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
    this.highlight();
    this.renderDetails();
  }

  private renderDetails(id = this.selected): void {
    const box = byId("details");
    const node = id ? this.graph.byId.get(id) : undefined;
    if (!node) return void box.replaceChildren(h("p", { class: "note" }, "No node selected."));
    renderDetails(box, { graph: this.graph, files: this.files, edit: (c) => this.edit(c), go: (x) => this.go(x) }, node);
  }

  private renderFilters(): void {
    const box = <T>(set: Set<T>, value: T, label: string, color?: string) =>
      h("label", null,
        h("input", { type: "checkbox", checked: !set.has(value), onchange: () => {
          if (!set.delete(value)) set.add(value);
          this.redraw();
          this.view.fit();
        } }),
        h("span", color ? { style: { color } } : null, label));
    const ages = [...new Set(this.graph.nodes.map((n) => n.age))].sort((a, b) => a - b);
    byId("ageFilter").replaceChildren(...ages.map((a) =>
      box(this.hiddenAges, a, `${a}. ${this.graph.byId.get(`age:${a}`)?.label ?? "(no age entry)"}`)));
    const counts = countBy(this.graph.nodes, (n) => n.type);
    byId("typeFilter").replaceChildren(...NODE_TYPES.filter((t) => counts[t]).map((t) =>
      box(this.hiddenTypes, t, `${TYPE_LABEL[t]} (${counts[t]})`, TYPE_COLOR[t])));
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
