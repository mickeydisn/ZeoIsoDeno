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
import { fetchRules, fetchState, saveRules } from "./api.ts";
import type { Doc, Row, SectionId, ServerState } from "./types.ts";
import type { Ctx } from "./ui/context.ts";
import { renderChain } from "./ui/chainView.ts";
import { type Form, rowForm, settingsForm } from "./ui/forms.ts";
import { iconImg } from "./ui/itemIcons.ts";
import { renderIssues, type Where } from "./ui/issues.ts";
import { jsonSection } from "./ui/jsonSection.ts";
import { SECTIONS, sectionOf } from "./ui/labels.ts";
import { renderTable } from "./ui/table.ts";

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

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
  /** Tous les âges ensemble. */
  private game: Doc = {};
  private jsonError = "";
  private form: Form | null = null;
  private ctx!: Ctx;
  private statusTimer: ReturnType<typeof setTimeout> | undefined;

  async start(): Promise<void> {
    this.ctx = {
      doc: this.doc,
      usable: {},
      rules: checkRules({}).rules,
      chain: chain(checkRules({}).rules),
      server: this.server,
      changed: () => this.changed(),
      rerender: () => (this.changed(), this.renderForm()),
      go: (s, i) => this.go(s, i),
    };
    this.bindButtons();
    try {
      this.server = await fetchState();
      this.ctx.server = this.server;
      const names = phaseOrder(this.files()).order;
      if (!names.length) return this.status("Aucun fichier de règles trouvé.", "error");
      this.renderFiles();
      const at = ruleAddress(location.hash);
      await this.load(at && names.includes(at.file) ? at.file : names[0]);
      this.openAddress();
      addEventListener("hashchange", () => void this.openAddress());
    } catch (e) {
      this.status(`Impossible de lire les règles : ${(e as Error).message}`, "error");
    }
  }

  // ---------- chargement, enregistrement ----------

  private async load(name: string): Promise<void> {
    const r = await fetchRules(name);
    this.name = name;
    this.rev = r.rev;
    this.setDoc(r.value);
    this.saved = JSON.stringify(this.doc);
    this.jsonError = "";
    if (this.section === "all" || ((this.section === "settings" || this.section === "texts") && !this.doc[this.section])) this.section = "items";
    this.refreshAll();
    this.status(`« ${name} » est ouvert.`);
  }

  /** "#<file>/<build id>" (a link from Voxel Building): that building's row. */
  private async openAddress(): Promise<void> {
    const at = ruleAddress(location.hash);
    if (!at || !this.server.rules[at.file]) return;
    if (at.file !== this.name) {
      if (this.dirty) return this.status("Enregistre d'abord tes changements.", "error");
      await this.load(at.file);
    }
    const index = this.rows_("builds").findIndex((r) => r.id === at.id);
    if (index >= 0) this.go("builds", index);
  }

  private setDoc(value: Doc): void {
    this.doc = value;
    this.ctx.doc = value;
  }

  get dirty(): boolean {
    return JSON.stringify(this.doc) !== this.saved;
  }

  private async save(): Promise<void> {
    if (this.jsonError) return this.status(`Pas enregistré : le JSON n'est pas valide (${this.jsonError}).`, "error");
    try {
      const out = await saveRules(this.name, this.doc, this.rev);
      this.rev = out.rev;
      this.setDoc(out.value);
      this.saved = JSON.stringify(this.doc);
      this.server.rules[this.name] = JSON.stringify(out.value);
      this.refreshAll();
      this.status(out.changed ? `Enregistré. Recharge le jeu pour voir le changement.` : "Rien n'a changé dans le fichier.", "ok");
    } catch (e) {
      this.status((e as Error).message, "error", true);
    }
  }

  private async reload(): Promise<void> {
    await this.load(this.name);
  }

  private revert(): void {
    this.setDoc(JSON.parse(this.saved));
    this.jsonError = "";
    this.refreshAll();
    this.status("Les changements sont annulés.");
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
    // le tableau et la chaîne suivent les frappes ; les réglages et les zones JSON gardent leur place (le curseur y est)
    if (["items", "recipes", "builds", "unlocks", "chain"].includes(this.section)) this.renderStage(true);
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
    const { rules } = checkRules(this.game);
    this.ctx.rules = rules;
    try {
      this.ctx.chain = chain(rules);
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
        type: "button", class: `menu-item${current ? " is-active" : ""}`, title: needs.length ? `Dépend de ${needs.join(", ")}` : "Le premier âge : il ne dépend de rien", onclick: () => !current && void this.switchFile(name),
      }, h("span", { class: "name" }, name), current && this.dirty ? h("span", { class: "dirty-dot", title: "Pas enregistré" }) : null,
      h("span", { class: `badge ${n ? "err" : "used"}`, title: n ? `${n} à corriger` : "Aucun problème" }, n ? `${n} à corriger` : "bon")));
    }
  }

  private async switchFile(name: string): Promise<void> {
    if (this.dirty && !confirmTwice(byId("fileList"), `Tu as des changements pas enregistrés. Clique encore pour les perdre.`, this.status.bind(this))) return;
    await this.load(name);
    this.renderFiles();
  }

  private renderSections(): void {
    const box = byId("sectionList");
    box.replaceChildren();
    for (const s of SECTIONS) {
      // les réglages et les textes sont dans l'âge qui les écrit (le premier)
      if ((s.id === "settings" || s.id === "texts") && !this.doc[s.id]) continue;
      const count = s.key && Array.isArray(this.doc[s.key]) ? this.doc[s.key].length : s.id === "texts" ? Object.keys(this.doc.texts ?? {}).length : null;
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
    bar.hidden = !(info.mode === "form" && info.key);
    if (!bar.hidden && !bar.dataset.ready) this.buildAddBar(bar);
    // les zones de texte JSON ne sont pas redessinées pendant la frappe
    if (info.mode === "json") {
      if (keepScroll && stage.querySelector(".json-area")) return;
      const key = info.key;
      stage.replaceChildren(jsonSection({
        title: info.label,
        hint: info.id === "all"
          ? "Le fichier entier. Les champs inconnus de la page sont ici aussi."
          : `${info.hint} Modifie le texte : il est contrôlé à chaque frappe, et rien n'est enregistré avant « Enregistrer ».`,
        get: () => (key ? this.doc[key] : this.doc),
        set: (v) => {
          if (key) this.doc[key] = v;
          else if (v && typeof v === "object" && !Array.isArray(v)) this.setDoc(v as Doc);
          else return this.setJsonError("il faut un objet { ... }");
          this.changed();
        },
        onError: (m) => this.setJsonError(m),
      }));
      return;
    }
    if (info.id === "settings") {
      stage.replaceChildren(settingsForm(this.ctx));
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

  private setJsonError(m: string): void {
    this.jsonError = m;
    this.renderIssuesBox();
    this.updateConfig();
  }

  /** Fiche de la ligne choisie (colonne de droite). */
  private renderForm(): void {
    const body = byId("formBody");
    const title = byId("formTitle");
    const info = this.sectionInfo();
    this.form = null;
    body.replaceChildren();
    if (info.mode !== "form" || !info.key) {
      title.textContent = "Fiche";
      body.append(h("p", { class: "hint" }, info.id === "settings" ? "Les réglages se modifient au milieu de la page." : "Choisis une partie avec des lignes (Objets, Recettes, Bâtiments, Recherches) pour voir sa fiche."));
      return;
    }
    const rows = this.rows();
    const i = Math.max(0, Math.min(this.selected[info.id] ?? 0, rows.length - 1));
    const r = rows[i];
    if (!r) {
      title.textContent = "Fiche";
      body.append(h("p", { class: "hint" }, "Rien n'est choisi."));
      return;
    }
    title.replaceChildren(info.id === "items" ? iconImg(String(r.id), 24) : "", String(r.name ?? r.id));
    this.form = rowForm(info.id, this.ctx, r);
    if (!this.form) return;
    if (info.id === "builds") body.append(voxelLinks(r as { id: string; building: string }));
    body.append(this.form.el, this.deleteButton(info.id, i));
    this.form.calc();
  }

  private deleteButton(section: SectionId, index: number): HTMLElement {
    const btn = h("button", { type: "button", class: "danger", id: "btnDelete" }, "Supprimer cette ligne");
    let armed = false;
    btn.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        btn.textContent = "Sûr ? Clique encore pour supprimer";
        setTimeout(() => ((armed = false), (btn.textContent = "Supprimer cette ligne")), 4000);
        return;
      }
      this.rows_(section).splice(index, 1);
      this.selected[section] = Math.max(0, index - 1);
      this.changed();
      this.renderForm();
    });
    return btn;
  }

  private buildAddBar(bar: HTMLElement): void {
    bar.dataset.ready = "1";
    const input = h("input", { type: "text", id: "newId", placeholder: "nom court, sans espace (ex. corde_fine)", autocomplete: "off", spellcheck: false }) as HTMLInputElement;
    const add = () => {
      const id = input.value.trim();
      const info = this.sectionInfo();
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return this.status("Pour le nom court : lettres, chiffres, _ et - seulement.", "error");
      if ((this.game[info.key!] as Row[] ?? []).some((r) => r.id === id)) return this.status(`« ${id} » existe déjà.`, "error");
      const first = this.ctx.usable.items?.[0]?.id ?? "";
      const make: Partial<Record<SectionId, Row>> = {
        items: { id, name: id, stack: 20 },
        recipes: { id, name: id, at: "hand", in: [{ id: first, n: 1 }], out: { id: first, n: 1 }, seconds: 3 },
        builds: { id, name: id, building: this.server.buildings[0] ?? "", look: this.server.looks[0] ?? "", cost: [], role: "other", age: this.doc.ages?.[0]?.id ?? 1, seconds: 3 },
        unlocks: { id, name: id, text: "", cost: [{ id: first, n: 1 }], seconds: 6, effects: {} },
      };
      const rows: Row[] = (this.doc[info.key!] ??= []);
      rows.push(make[info.id]!);
      this.selected[info.id] = rows.length - 1;
      input.value = "";
      this.changed();
      this.renderForm();
      this.status(`« ${id} » est ajouté en bas de la liste.`, "ok");
    };
    input.addEventListener("keydown", (e) => e.key === "Enter" && add());
    bar.append(h("label", { for: "newId" }, "Ajouter :"), input, h("button", { type: "button", id: "btnAdd", onclick: add }, "＋ Ajouter"));
  }

  private renderIssuesBox(): void {
    let warnings: ReturnType<typeof balanceIssues> = [];
    try {
      warnings = this.problems.length ? [] : balanceIssues(this.ctx.rules);
    } catch (e) {
      console.warn("balance:", e);
    }
    renderIssues(byId("issuesBox"), { problems: this.problems, warnings, jsonError: this.jsonError, doc: this.game, problemDoc: this.problemDoc, go: (w: Where, doc: Doc) => void this.goTo(w, doc) });
  }

  // ---------- boutons, état ----------

  private updateConfig(): void {
    const dirty = this.dirty;
    byId("configName").textContent = this.name ? `${this.name}.json` : "—";
    byId("configDirty").hidden = !dirty;
    (byId("btnSave") as HTMLButtonElement).disabled = !dirty;
    (byId("btnRevert") as HTMLButtonElement).disabled = !dirty;
    byId("dirtyText").textContent = dirty ? "Pas enregistré" : "Enregistré";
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
      if (this.dirty && !confirmTwice(byId("btnReload"), "Tu as des changements pas enregistrés. Clique encore sur Recharger pour les perdre.", this.status.bind(this))) return;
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
