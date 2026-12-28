/// <reference lib="dom" />
/**
 * The economy page: it reads the rules once when the page loads (the API of the Game Rules editor, reads only; reload the
 * page to take a change). Each tab is rendered from the model; no write, nothing saved.
 */
import { byId, esc as escHtml } from "../../../libs/web/dom.ts";
import { fetchRules, fetchState } from "../../../libs/web/gameRulesApi.ts";
import { chain, type ChainResult } from "../../../libs/engine/game/chain.ts";
import { ageOf } from "../../../libs/engine/game/research.ts";
import type { Rules } from "../../../libs/engine/game/types.ts";
import { rulesFrom } from "./model/load.ts";
import { ageDemand, resourceRows, type AgeDemand, type FlagCode, type ResourceRow } from "./model/resources.ts";
import { bedsByAge, homeRows, type AgeBeds, type HomeRow } from "./model/homes.ts";
import { scienceAges, type ScienceAge, type ScienceOptions } from "./model/science.ts";
import { DEFAULT_PARAMS, balanceVillage, defaultVillage, village, type VillageParams, type VillageInput } from "./model/village.ts";
import { bonusRows } from "./model/bonuses.ts";
import { DEFAULT_SCENARIO, type Scenario } from "./model/scenario.ts";
import { proposalReport, type ProposalReport } from "./model/report.ts";
import { proposalTab } from "./view/proposal.ts";
import { filterRows, itemTrees, resourcesTable, type ResourceFilter } from "./view/resources.ts";
import { agesTab, type AgeState, type AgeResult } from "./view/ages.ts";
import { homesTab } from "./view/homes.ts";
import { scienceTab } from "./view/science.ts";
import { FLAG_LABEL } from "./view/html.ts";

type Tab = "res" | "ages" | "homes" | "science" | "prop";
const TABS: [Tab, string][] = [["res", "Ressources"], ["ages", "Âges"], ["homes", "Maisons"], ["science", "Science"], ["prop", "Proposition"]];
const FLAGS = Object.keys(FLAG_LABEL) as FlagCode[];

export class EconomyPage {
  private rules!: Rules;
  private ch!: ChainResult;
  private rows!: ResourceRow[];
  private homes!: HomeRow[];
  private beds!: AgeBeds[];
  private demand!: AgeDemand[];
  private tab: Tab = "res";
  private res: ResourceFilter = { age: null, flag: "", q: "" };
  private item: string | null = null;
  private ageState!: AgeState;
  private sci: ScienceOptions = { schools: 1, workers: 1, producers: 1, bag: false, homeBonus: 0 };
  private sciAge = 1;
  private sc: Scenario = structuredClone(DEFAULT_SCENARIO);
  private rep!: ProposalReport;
  private propAge = 1;

  async start(): Promise<void> {
    byId("tabs").onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
      if (!b) return;
      this.tab = b.dataset.tab as Tab;
      this.render();
    };
    const view = byId("view");
    view.onclick = (e) => this.onClick(e);
    view.onchange = (e) => this.onChange(e);
    view.oninput = (e) => this.onInput(e);
    await this.load();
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
      const files = Object.fromEntries(names.map((n, i) => [n, loaded[i].value]));
      this.rules = rulesFrom(files);
      this.ch = chain(this.rules);
      this.rows = resourceRows(this.rules);
      this.homes = homeRows(this.rules);
      this.beds = bedsByAge(this.rules);
      this.demand = ageDemand(this.rules);
      const first = this.rules.ages[0].id;
      this.ageState = this.stateFor(first, { ...DEFAULT_PARAMS });
      this.sciAge = first;
      this.status(`${names.length} fichiers de règles lus au chargement de la page`);
      this.render();
      this.recompute();
    } catch (e) {
      this.status(`Impossible de lire les règles : ${(e as Error).message}`, "error");
    }
  }

  /** The proposal: the model of the scenario, shown when its tab is open. */
  private recompute(): void {
    this.rep = proposalReport(this.rules, this.sc);
    if (this.tab === "prop") this.render();
  }

  /** The inputs of the proposal tab: the age, or a scenario value (data-sc). */
  private onScenario(t: HTMLInputElement & HTMLSelectElement): void {
    if (t.id === "pAge") {
      this.propAge = Number(t.value);
      return this.render();
    }
    const key = t.dataset.sc as keyof Scenario | undefined;
    if (!key) return;
    const v = Number(t.value);
    if (!Number.isFinite(v)) return;
    (this.sc as unknown as Record<string, number>)[key] = Math.max(0, v);
    this.recompute();
  }

  private stateFor(age: number, params: VillageParams): AgeState {
    const d = defaultVillage(this.rules, age);
    return { age, counts: d.counts, growth: d.growth, params };
  }

  private render(): void {
    for (const b of byId("tabs").querySelectorAll<HTMLElement>("[data-tab]")) b.setAttribute("aria-pressed", String(b.dataset.tab === this.tab));
    if (!this.rules) return;
    const view = byId("view");
    if (this.tab === "res") {
      const ages = this.rules.ages.map((a) => `<option value="${a.id}"${this.res.age === a.id ? " selected" : ""}>Âge ${a.id}</option>`).join("");
      const flags = FLAGS.map((f) => `<option value="${f}"${this.res.flag === f ? " selected" : ""}>${escHtml(FLAG_LABEL[f])}</option>`).join("");
      view.innerHTML = `<section class="resources">
        <div class="toolbar">
          <label>Âge <select id="fAge"><option value="">Tous</option>${ages}</select></label>
          <label>Signal <select id="fFlag"><option value="">Tous</option>${flags}</select></label>
          <input type="search" id="fQ" placeholder="Chercher un nom ou un id" value="${escHtml(this.res.q)}">
        </div>
        <div id="resList"></div><div id="resTrees"></div></section>`;
      this.renderResList();
      this.renderTrees();
    } else if (this.tab === "ages") {
      view.innerHTML = agesTab(this.rules, this.ageState, this.agesResult());
    } else if (this.tab === "homes") {
      view.innerHTML = homesTab(this.rules, this.homes, this.beds);
    } else if (this.tab === "prop") {
      view.innerHTML = proposalTab(this.rules, this.rep, { age: this.propAge });
    } else {
      view.innerHTML = scienceTab(this.sci, this.rules.ages, this.scienceFor(), this.scienceBonus());
    }
  }

  private renderResList(): void {
    const el = document.getElementById("resList");
    if (el) el.innerHTML = resourcesTable(filterRows(this.rows, this.res), this.item);
  }

  private renderTrees(): void {
    const el = document.getElementById("resTrees");
    if (!el) return;
    el.innerHTML = this.item ? itemTrees(this.rules, this.ch, this.item) : `<p class="empty">Cliquez un objet pour voir comment l'obtenir et à quoi il sert.</p>`;
  }

  private agesResult(): AgeResult {
    const s = this.ageState;
    const input: VillageInput = { age: s.age, counts: s.counts, growth: s.growth, params: s.params };
    const report = village(this.rules, input);
    const demand = this.demand.find((d) => d.age === s.age) ?? { age: s.age, once: [], raw: [] };
    return { report, demand, bonuses: bonusRows(this.rules, input) };
  }

  private scienceFor(): ScienceAge {
    return scienceAges(this.rules, { ...this.sci, postBonus: this.postBonusUpTo(this.sciAge) })[this.rules.ages.findIndex((a) => a.id === this.sciAge)];
  }

  /** The posts' bonus of the researches of this age and the ages before (effects.posts). */
  private postBonusUpTo(age: number): number {
    return this.rules.unlocks.filter((u) => (u.effects.posts ?? 0) > 0 && ageOf(this.rules, u) <= age).reduce((t, u) => t + (u.effects.posts ?? 0), 0);
  }

  private scienceBonus(): { without: ScienceAge; with: ScienceAge } {
    const i = this.rules.ages.findIndex((a) => a.id === this.sciAge);
    return {
      without: scienceAges(this.rules, { ...this.sci, postBonus: 0 })[i],
      with: scienceAges(this.rules, { ...this.sci, postBonus: this.postBonusUpTo(this.sciAge) })[i],
    };
  }

  private onClick(e: Event): void {
    const t = e.target as HTMLElement;
    const item = t.closest<HTMLElement>("[data-item]");
    if (item && this.tab === "res") {
      this.item = item.dataset.item ?? null;
      this.renderResList();
      this.renderTrees();
      return;
    }
    if (t.id === "btnDefault") {
      this.ageState = this.stateFor(this.ageState.age, this.ageState.params);
      this.render();
    } else if (t.id === "btnBalanced") {
      const plan = balanceVillage(this.rules, this.ageState.age, this.ageState.params);
      this.ageState = { ...this.ageState, counts: plan.counts, growth: plan.growth };
      this.status(`Village équilibré : ${plan.added.reduce((n, a) => n + a.count, 0)} bâtiments ajoutés, ${plan.homesAdded} maisons, ${plan.converged ? "stable" : "pas stable"}`, plan.converged ? "" : "warn");
      this.render();
    }
  }

  private onInput(e: Event): void {
    const t = e.target as HTMLInputElement;
    if (t.id === "fQ") {
      this.res.q = t.value;
      this.renderResList();
    }
  }

  private num(v: string, fallback: number): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  private onChange(e: Event): void {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    if (t.id === "pAge" || t.dataset.sc) return this.onScenario(t);
    const p = this.ageState.params;
    switch (t.id) {
      case "fAge": this.res.age = t.value ? Number(t.value) : null; return this.renderResList();
      case "fFlag": this.res.flag = t.value as FlagCode | ""; return this.renderResList();
      case "ageSelect": {
        const age = Number(t.value);
        this.ageState = this.stateFor(age, this.ageState.params);
        return this.render();
      }
      case "pDifficulty": this.ageState.params = { ...p, difficulty: t.value }; break;
      case "pWinter": this.ageState.params = { ...p, winter: t.checked }; break;
      case "pDistance": this.ageState.params = { ...p, distance: Math.max(0, this.num(t.value, p.distance)) }; break;
      case "pGrade": this.ageState.params = { ...p, grade: Number(t.value) as 0 | 1 | 2 }; break;
      case "pFed": this.ageState.params = { ...p, fed: t.checked }; break;
      case "pHome": this.ageState.params = { ...p, homeBonus: Math.max(0, this.num(t.value, p.homeBonus)) }; break;
      case "sAge": this.sciAge = Number(t.value); break;
      case "sSchools": this.sci.schools = Math.max(0, Math.floor(this.num(t.value, 1))); break;
      case "sWorkers": this.sci.workers = Math.min(3, Math.max(1, Math.floor(this.num(t.value, 1)))); break;
      case "sProducers": this.sci.producers = Math.max(1, Math.floor(this.num(t.value, 1))); break;
      case "sBag": this.sci.bag = t.checked; break;
      case "sHome": this.sci.homeBonus = Math.max(0, this.num(t.value, 0)); break;
      default:
        if (t.dataset.unlock) {
          const set = new Set(p.unlocks);
          if (t.checked) set.add(t.dataset.unlock); else set.delete(t.dataset.unlock);
          this.ageState.params = { ...p, unlocks: [...set] };
        } else if (t.dataset.build) {
          this.ageState.counts = { ...this.ageState.counts, [t.dataset.build]: Math.max(0, Math.floor(this.num(t.value, 0))) };
        } else return;
    }
    this.render();
  }
}
