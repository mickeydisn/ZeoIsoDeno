/// <reference lib="dom" />
/**
 * Éditeur des règles du jeu : la page.
 *
 * Un fichier par âge : celui qui est ouvert est dans `doc`, les autres servent à le contrôler. Les fiches le modifient EN PLACE, champ par champ :
 * un champ que la page ne connaît pas n'est jamais effacé. À chaque frappe, `checkRules` et
 * `balanceIssues` (le même code que le jeu) recontrôlent tout.
 */
import { ruleAddress, voxelLinks } from "./ui/voxelLinks.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { balanceIssues, chain } from "../../../libs/engine/game/chain.ts";
import { checkPhases, entryKey, mergePhases, needsOf, phaseClosure, type PhaseFiles, phaseOrder } from "../../../libs/engine/game/phases.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { fetchRules, fetchState, saveRules } from "../../../libs/web/gameRulesApi.ts";
import type { Doc, Row, SectionId, ServerState } from "./types.ts";
import type { Ctx } from "./ui/context.ts";
import { renderChain } from "./ui/chainView.ts";
import { type Form, rowForm, settingsForm } from "./ui/forms.ts";
import { iconImg } from "./ui/itemIcons.ts";
import { renderIssues, type Where } from "./ui/issues.ts";
import { FILE_KEYS, sectionOf, type SectionInfo, sectionsFor } from "./ui/labels.ts";
import { englishLabel } from "./ui/english.ts";
import { blankFor, examplesAt, labelOf, nextNumberId, type Obj } from "./ui/schema.ts";
import { dictFields, objectFields, valueControl } from "./ui/valueEditor.ts";
import { field, numberField, textField } from "./ui/fields.ts";
import { renderTable } from "./ui/table.ts";

export class RulesApp {
  private server: ServerState = { rules: {}, buildings: [], looks: [] };
  private name = "";
  private rev = "";
  private doc: Doc = {};
  /** Le texte du fichier tel qu'enregistré : sert à savoir s'il y a des changements. */
  private saved = "";
  private section: SectionId = "items";
  private selected: Partial<Record<SectionId, number>> = {};
  private problems: string[] = [];
  /** L'âge qui a les problèmes, et les règles dont ils parlent. */
  private problemPhase = "";
  private problemDoc: Doc = {};
  /** Les champs que le jeu ne lit pas, dits par le serveur à la lecture et à l'enregistrement. */
  private ignored: string[] = [];
  /** Tous les âges ensemble. */
  private game: Doc = {};
  private form: Form | null = null;
  private ctx!: Ctx;
  private statusTimer: ReturnType<typeof setTimeout> | undefined;

  async start(): Promise<void> {
    this.ctx = {
      doc: this.doc,
      usable: {},
      game: {},
      phases: [],
      rules: checkRules({}).rules,
      chain: chain(checkRules({}).rules),
      server: this.server,
      changed: () => this.changed(),
      rerender: () => {
        this.changed();
        if (this.sectionInfo().mode === "object") this.renderStage(true);
        else this.redrawForm();
      },
      go: (s, i) => this.go(s, i),
    };
    this.bindButtons();
    try {
      this.server = await fetchState();
      this.ctx.server = this.server;
      const names = phaseOrder(this.files()).order;
      if (!names.length) return this.status("No rules file found.", "error");
      this.renderFiles();
      const at = ruleAddress(location.hash);
      await this.load(at && names.includes(at.file) ? at.file : names[0]);
      this.openAddress();
      addEventListener("hashchange", () => void this.openAddress());
    } catch (e) {
      this.status(`Cannot read the rules: ${(e as Error).message}`, "error");
    }
  }

  // ---------- chargement, enregistrement ----------

  private async load(name: string): Promise<void> {
    const r = await fetchRules(name) as Awaited<ReturnType<typeof fetchRules>> & { warnings?: string[] };
    this.ignored = r.warnings ?? [];
    this.name = name;
    this.rev = r.rev;
    this.setDoc(r.value);
    this.saved = JSON.stringify(this.doc);
    this.recompute();
    if (!this.visibleSections().some((s) => s.id === this.section)) this.section = "items";
    this.refreshAll();
    this.status(`"${name}" is open.`);
  }

  /** "#<file>/<section>/<key>" (links from Voxel Building): that row (ui/voxelLinks.ts). */
  private async openAddress(): Promise<void> {
    const at = ruleAddress(location.hash);
    if (!at || !this.server.rules[at.file]) return;
    if (at.file !== this.name) {
      if (this.dirty) return this.status("Save your changes first.", "error");
      await this.load(at.file);
    }
    const key = sectionOf(at.section).key;
    const index = key ? this.rows_(at.section).findIndex((r) => entryKey(key, r) === at.id) : -1;
    if (index >= 0) this.go(at.section, index);
    else this.status(`"${at.id}" is not in ${at.section} of "${this.name}".`, "error");
  }

  private setDoc(value: Doc): void {
    this.doc = value;
    this.ctx.doc = value;
  }

  get dirty(): boolean {
    return JSON.stringify(this.doc) !== this.saved;
  }

  private async save(): Promise<void> {
    try {
      const out = await saveRules(this.name, this.doc, this.rev) as Awaited<ReturnType<typeof saveRules>> & { warnings?: string[] };
      this.ignored = out.warnings ?? [];
      this.rev = out.rev;
      this.setDoc(out.value);
      this.saved = JSON.stringify(this.doc);
      this.server.rules[this.name] = JSON.stringify(out.value);
      this.refreshAll();
      this.status(out.changed ? `Saved. Reload the game to see the change.` : "Nothing changed in the file.", "ok");
    } catch (e) {
      this.status((e as Error).message, "error", true);
    }
  }

  private async reload(): Promise<void> {
    await this.load(this.name);
  }

  private revert(): void {
    this.setDoc(JSON.parse(this.saved));
    this.refreshAll();
    this.status("Changes reverted.");
  }

  // ---------- recalcul ----------

  /** Le document a changé : on recontrôle, on redessine les listes (pas la fiche ouverte, pour garder le curseur). */
  private changed(): void {
    this.recompute();
    this.renderFiles();
    this.renderSections();
    this.renderIssuesBox();
    this.updateConfig();
    this.form?.calc();
    // the tables and the chain follow the typing; the forms in the middle stay (the cursor is there)
    if (this.sectionInfo().mode !== "object") this.renderStage(true);
  }

  /** Tous les âges, avec celui qui est ouvert tel qu'il est à l'écran. */
  private files(): PhaseFiles {
    const files: PhaseFiles = {};
    for (const [n, text] of Object.entries(this.server.rules)) files[n] = n === this.name ? this.doc : JSON.parse(text);
    return files;
  }

  private recompute(): void {
    const files = this.files();
    const found = checkPhases(files);
    this.problems = found.problems;
    this.problemPhase = found.phase;
    this.problemDoc = found.value;
    this.game = mergePhases(files).value;
    this.ctx.usable = mergePhases(phaseClosure(files, this.name)).value;
    this.ctx.game = this.game;
    this.ctx.phases = Object.keys(files);
    const { rules } = checkRules(this.game);
    this.ctx.rules = rules;
    try {
      const c = chain(rules);
      for (const it of c.items) for (const x of [...it.sources, ...it.uses]) x.label = englishLabel(x.label);
      this.ctx.chain = c;
    } catch (e) {
      console.warn("chain:", e);
    }
  }

  private refreshAll(): void {
    this.recompute();
    this.renderFiles();
    this.renderSections();
    this.renderStage(false);
    this.renderForm();
    this.renderIssuesBox();
    this.updateConfig();
  }

  private sectionInfo() {
    return sectionOf(this.section);
  }

  private visibleSections(): SectionInfo[] {
    return sectionsFor(this.game).filter((s) => {
      if (s.id === "file" || s.id === "chain" || s.mode === "form") return true;
      // a single object shows in the age that writes it, a list in every age (to add to it)
      return s.mode === "object" ? this.doc[s.id] !== undefined : this.game[s.id] !== undefined;
    });
  }

  /** Redraws the open form, keeping where it was scrolled to. */
  private redrawForm(): void {
    const box = byId("inspector");
    const top = box.scrollTop;
    this.renderForm();
    box.scrollTop = top;
  }

  private rows(): Row[] {
    const key = this.sectionInfo().key;
    return key ? this.doc[key] ?? [] : [];
  }

  go(section: SectionId, index?: number): void {
    this.section = section;
    if (index !== undefined) this.selected[section] = index;
    this.renderSections();
    this.renderStage(false);
    this.renderForm();
    if (index !== undefined) document.querySelector(`tr[data-row="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }

  /** Ouvre la ligne d'un problème, dans l'âge où elle est écrite. `doc` : les règles dont parle `w`. */
  private async goTo(w: Where, doc: Doc): Promise<void> {
    const key = sectionOf(w.section).key;
    const id = key && w.index !== undefined ? entryKey(key, doc[key]?.[w.index]) : "";
    if (!id) return this.go(w.section);
    const at = (file: unknown) => ((file as Doc)[key!] as Row[] | undefined ?? []).findIndex((r) => entryKey(key!, r) === id);
    const files = this.files();
    const name = at(files[this.name]) >= 0 ? this.name : phaseOrder(files).order.find((n) => at(files[n]) >= 0);
    if (!name) return this.go(w.section);
    if (name !== this.name) await this.switchFile(name);
    if (name === this.name) this.go(w.section, at(this.doc));
  }

  // ---------- dessin ----------

  private renderFiles(): void {
    const box = byId("fileList");
    box.replaceChildren();
    const files = this.files();
    for (const name of phaseOrder(files).order) {
      const current = name === this.name;
      const n = this.problems.length && (this.problemPhase || this.name) === name ? this.problems.length : 0;
      const needs = needsOf(files[name]);
      box.append(h("button", {
        type: "button", class: `menu-item${current ? " is-active" : ""}`, title: needs.length ? `Depends on ${needs.join(", ")}` : "The first age: it depends on nothing", onclick: () => !current && void this.switchFile(name),
      }, h("span", { class: "name" }, name), current && this.dirty ? h("span", { class: "dirty-dot", title: "Not saved" }) : null,
      h("span", { class: `badge ${n ? "err" : "used"}`, title: n ? `${n} to fix` : "No problem" }, n ? `${n} to fix` : "ok")));
    }
  }

  private async switchFile(name: string): Promise<void> {
    if (this.dirty && !confirmTwice(byId("fileList"), `You have unsaved changes. Click again to lose them.`, this.status.bind(this))) return;
    await this.load(name);
    this.renderFiles();
  }

  private renderSections(): void {
    const box = byId("sectionList");
    box.replaceChildren();
    for (const s of this.visibleSections()) {
      const count = s.id === "texts" ? Object.keys(this.doc.texts ?? {}).length : s.mode === "form" || s.mode === "list" ? this.doc[s.id]?.length ?? 0 : null;
      box.append(h("button", {
        type: "button", class: `menu-item section-btn${s.id === this.section ? " is-active" : ""}`, title: s.hint, dataset: { section: s.id },
        onclick: () => this.go(s.id),
      }, h("span", { class: "sec-icon" }, s.icon), h("span", { class: "name" }, s.label), count !== null ? h("span", { class: "count" }, String(count)) : null));
    }
  }

  private renderStage(keepScroll: boolean): void {
    const stage = byId("stage");
    const info = this.sectionInfo();
    byId("stageTitle").textContent = `${info.icon} ${info.label}`;
    byId("stageHint").textContent = info.hint;
    const scroll = stage.scrollTop;
    const bar = byId("addBar");
    bar.hidden = !(info.mode === "form" || info.mode === "list");
    if (!bar.hidden && bar.dataset.ready !== info.id) this.buildAddBar(bar);
    if (info.mode === "object") {
      stage.replaceChildren(this.objectForm(info));
    } else if (info.id === "chain") {
      stage.replaceChildren(renderChain(this.ctx, (id) => this.go("items", this.rows_("items").findIndex((r) => r.id === id))));
    } else {
      const rows = this.rows();
      const sel = Math.min(this.selected[info.id] ?? 0, Math.max(0, rows.length - 1));
      stage.replaceChildren(renderTable(info.id, this.ctx, rows, sel, (i) => {
        this.selected[info.id] = i;
        this.renderStage(true);
        this.renderForm();
      }));
    }
    if (keepScroll) stage.scrollTop = scroll;
  }

  private rows_(section: SectionId): Row[] {
    return this.doc[sectionOf(section).key!] ?? [];
  }

  /** A section that is one object, edited in the middle of the page. */
  private objectForm(info: SectionInfo): HTMLElement {
    if (info.id === "settings") return settingsForm(this.ctx);
    const box = h("div", { class: "form object-form" });
    if (info.id === "file") {
      for (const key of FILE_KEYS) {
        if (this.doc[key] === undefined) continue;
        const control = typeof this.doc[key] === "number" ? numberField(this.ctx, this.doc, key) : textField(this.ctx, this.doc, key, { area: true });
        box.append(field(labelOf(key), control, key === "version" ? "The format of the file: leave it as it is." : ""));
      }
      return box;
    }
    const value = this.doc[info.id];
    if (info.id === "texts") return dictFields(this.ctx, value as Obj, ["texts"]);
    if (info.id === "weather") return dictFields(this.ctx, value as Obj, ["weather"]);
    box.append(value && typeof value === "object" && !Array.isArray(value) ? objectFields(this.ctx, value as Obj, [info.id]) : valueControl(this.ctx, this.doc, info.id, [info.id]));
    return box;
  }

  /** Fiche de la ligne choisie (colonne de droite). */
  private renderForm(): void {
    const body = byId("formBody");
    const title = byId("formTitle");
    const info = this.sectionInfo();
    this.form = null;
    body.replaceChildren();
    if ((info.mode !== "form" && info.mode !== "list") || !info.key) {
      title.textContent = "Details";
      body.append(h("p", { class: "hint" }, info.mode === "object" ? "This section is edited in the middle of the page." : "Pick a section with rows to see the details of a row."));
      return;
    }
    const rows = this.rows();
    const i = Math.max(0, Math.min(this.selected[info.id] ?? 0, rows.length - 1));
    const r = rows[i];
    if (!r) {
      title.textContent = "Details";
      body.append(h("p", { class: "hint" }, "Nothing is selected."));
      return;
    }
    title.replaceChildren(info.id === "items" ? iconImg(String(r.id), 24) : "", String(r.name ?? r.id ?? [r.sheet, r.label].filter(Boolean).join(" · ")));
    this.form = info.mode === "list"
      ? { el: objectFields(this.ctx, r as Obj, [info.id, "[]"], { readonly: ["id"] }), calc: () => {} }
      : rowForm(info.id, this.ctx, r);
    if (!this.form) return;
    if (info.id === "builds") body.append(voxelLinks(r as { id: string; building: string }));
    body.append(this.form.el, this.deleteButton(info.id, i));
    this.form.calc();
  }

  private deleteButton(section: SectionId, index: number): HTMLElement {
    const btn = h("button", { type: "button", class: "danger", id: "btnDelete" }, "Delete this row");
    let armed = false;
    btn.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        btn.textContent = "Sure? Click again to delete";
        setTimeout(() => ((armed = false), (btn.textContent = "Delete this row")), 4000);
        return;
      }
      this.rows_(section).splice(index, 1);
      this.selected[section] = Math.max(0, index - 1);
      this.changed();
      this.renderForm();
    });
    return btn;
  }

  /** The "add a row" bar. A list whose ids are words asks for one; numbers follow on; some have no id. */
  private buildAddBar(bar: HTMLElement): void {
    const section = this.section;
    bar.dataset.ready = section;
    const ids = examplesAt(this.game, [section, "[]", "id"]);
    const kind = this.sectionInfo().mode === "form" || ids.some((x) => typeof x === "string") ? "word" : ids.length ? "number" : "none";
    const input = h("input", { type: "text", id: "newId", placeholder: "short name, no spaces (e.g. fine_rope)", autocomplete: "off", spellcheck: false }) as HTMLInputElement;
    const add = () => {
      const id = input.value.trim();
      if (kind === "word") {
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return this.status("For the short name: letters, digits, _ and - only.", "error");
        if ((this.game[section] as Row[] ?? []).some((r) => String(r.id) === id)) return this.status(`"${id}" already exists.`, "error");
      }
      const first = this.ctx.usable.items?.[0]?.id ?? "";
      const make: Partial<Record<SectionId, () => Row>> = {
        items: () => ({ id, name: id, stack: 20 }),
        recipes: () => ({ id, name: id, at: "hand", in: [{ id: first, n: 1 }], out: { id: first, n: 1 }, seconds: 3 }),
        builds: () => ({ id, name: id, building: this.server.buildings[0] ?? "", look: this.server.looks[0] ?? "", cost: [], role: "other", age: this.doc.ages?.[0]?.id ?? 1, seconds: 3 }),
        unlocks: () => ({ id, name: id, text: "", cost: [{ id: first, n: 1 }], seconds: 6, effects: {} }),
      };
      const row = make[section]?.() ?? blankFor(this.game, [section, "[]"]) as Row;
      if (!make[section]) {
        if (kind === "word") {
          row.id = id;
          if ("name" in row) row.name = id;
        } else if (kind === "number") row.id = nextNumberId(this.game[section] as Row[]);
      }
      const rows: Row[] = (this.doc[section] ??= []);
      rows.push(row);
      this.selected[section] = rows.length - 1;
      input.value = "";
      this.changed();
      this.renderForm();
      this.status("A row was added at the bottom of the list.", "ok");
    };
    input.addEventListener("keydown", (e) => e.key === "Enter" && add());
    const button = h("button", { type: "button", id: "btnAdd", onclick: add }, "＋ Add");
    bar.replaceChildren(...(kind === "word" ? [h("label", { htmlFor: "newId" }, "Add:"), input, button] : [button]));
  }

  private renderIssuesBox(): void {
    let warnings: ReturnType<typeof balanceIssues> = [];
    try {
      warnings = this.problems.length ? [] : balanceIssues(this.ctx.rules);
    } catch (e) {
      console.warn("balance:", e);
    }
    renderIssues(byId("issuesBox"), { problems: this.problems, warnings, doc: this.game, problemDoc: this.problemDoc, ignored: this.ignored, go: (w: Where, doc: Doc) => void this.goTo(w, doc) });
  }

  // ---------- boutons, état ----------

  private updateConfig(): void {
    const dirty = this.dirty;
    byId("configName").textContent = this.name ? `${this.name}.json` : "—";
    byId("configDirty").hidden = !dirty;
    (byId("btnSave") as HTMLButtonElement).disabled = !dirty;
    (byId("btnRevert") as HTMLButtonElement).disabled = !dirty;
    byId("dirtyText").textContent = dirty ? "Not saved" : "Saved";
    byId("dirtyText").classList.toggle("is-dirty", dirty);
    const needs = needsOf(this.doc);
    byId("needsList").replaceChildren(...Object.keys(this.server.rules).filter((n) => n !== this.name).map((n) => {
      const box = h("input", { type: "checkbox", checked: needs.includes(n) }) as HTMLInputElement;
      box.addEventListener("change", () => {
        const next = box.checked ? [...needs, n] : needs.filter((x) => x !== n);
        if (next.length) this.doc.needs = next;
        else delete this.doc.needs;
        this.changed();
      });
      return h("label", { class: "check" }, box, n);
    }));
  }

  private bindButtons(): void {
    byId("btnSave").addEventListener("click", () => void this.save());
    byId("btnRevert").addEventListener("click", () => this.revert());
    byId("btnReload").addEventListener("click", () => {
      if (this.dirty && !confirmTwice(byId("btnReload"), "You have unsaved changes. Click Reload again to lose them.", this.status.bind(this))) return;
      void this.reload();
    });
    addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (this.dirty) void this.save();
      }
    });
    addEventListener("beforeunload", (e) => {
      if (this.dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  private status(text: string, kind: "ok" | "error" | "" = "", sticky = false): void {
    const el = byId("status");
    el.textContent = text;
    el.className = `status ${kind}`;
    const msg = byId("saveMsg");
    msg.textContent = kind === "error" || kind === "ok" ? text : "";
    msg.className = `save-msg ${kind}`;
    clearTimeout(this.statusTimer);
    if (!sticky && kind !== "error") this.statusTimer = setTimeout(() => (el.textContent = ""), 8000);
  }
}

/** Demande de confirmer en cliquant deux fois : le premier clic affiche le message. Rend true au 2e clic dans les 5 s. */
const armed = new WeakMap<HTMLElement, number>();
function confirmTwice(el: HTMLElement, message: string, say: (t: string, k?: "error") => void): boolean {
  const t = armed.get(el);
  if (t && Date.now() - t < 5000) {
    armed.delete(el);
    return true;
  }
  armed.set(el, Date.now());
  say(message, "error");
  return false;
}
