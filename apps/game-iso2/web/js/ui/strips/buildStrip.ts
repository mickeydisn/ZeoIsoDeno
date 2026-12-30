/// <reference lib="dom" />
/** "Bâtir": the composed buildings first, one card for each family; the special ones, the decor and the single ones apart. A search looks everywhere. */
import { isViaduct, viaductGives } from "../../../../../../libs/web/gameUi/build/viaductText.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import type { BuildDef, GameState, Rules } from "@iso-engine/game/types.ts";
import { buildList, type ClosedBuild } from "../../../../../../libs/web/gameUi/build/buildList.ts";
import { type GroupPieces, groupPieces, piecesLine, studyText } from "../../../../../../libs/web/gameUi/build/groupPieces.ts";
import { canPlace } from "../../../../../../libs/web/gameUi/buildIcons.ts";
import { buildPicture, picturesStamp } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { icon, type IconName, picture } from "../icons.ts";
import type { StripDef } from "../shell/strip.ts";
import type { Say, StripView } from "../types.ts";
import { card, missing, price } from "./card.ts";
import { type BuildMenu, buildModel, type Family, type FamilyId, type Group, lightSays, type TabId, TABS } from "./buildModel.ts";

const TAB_ICONS: Record<TabId, IconName> = { main: "town", special: "order", decor: "palette", unit: "tiles" };
export const BUILD_TABS = TABS.map((t) => ({ ...t, icon: TAB_ICONS[t.id] }));

/** What can be placed now: one alone of some kinds. */
export const openBuilds = (s: GameState, rules: Rules): BuildDef[] =>
  availableBuilds(s, rules).filter((b) => canPlace(b) && !(b.max !== undefined && s.placed.filter((p) => p.build === b.id).length >= b.max));

/** What opens a closed building, in the player's words; "": nothing to tell. */
export function opener(s: GameState, rules: Rules, say: Say, b: BuildDef): string {
  if (!canPlace(b) || availableBuilds(s, rules).some((x) => x.id === b.id)) return "";
  const u = rules.unlocks.find((x) => x.effects.builds?.includes(b.id) && !s.unlocks.includes(x.id));
  if (u) return `Savoir : ${u.name}`;
  return b.age > s.age ? say("ui_opens_age", { n: b.age }) : "";
}

/** Where a closed building leads: the research that opens it, else the way to the next age. `id` "": the window as it is. Null: nowhere. */
export function wayTo(s: GameState, rules: Rules, b: BuildDef): { id: string } | null {
  const u = rules.unlocks.find((x) => x.effects.builds?.includes(b.id) && !s.unlocks.includes(x.id));
  if (u) return { id: u.id };
  const goal = b.age > s.age ? ageGoal(s, rules) : null;
  return goal ? { id: goal.researches.find((r) => r.state !== "done")?.id ?? "" } : null;
}

/** The closed ones shown at the end of a group: the next ones only, the list stays short. */
const LATER = 4;

/** The closed ones a group shows: the next monuments, and the next of the others. */
const laterOf = (g: Group, most = LATER): ClosedBuild[] => [true, false].flatMap((m) => g.later.filter((c) => (c.def.role === "totem") === m).slice(0, most));

/** What a monument is for, in a line: the age it opens and what it gives the buildings around it. */
const monumentNote = (b: BuildDef): string | null =>
  b.ageUp !== undefined && b.aura ? `Ouvre l'âge ${b.ageUp} et accélère les voisins de ${Math.round(b.aura.bonus * 100)} %` : null;

/** The most open pieces named beside a card: the closed ones are all told. */
const NAMES = 8;

/** The pieces of a group, beside its card while it is in hand: the open ones, then those that wait for a research, greyed. */
function piecesPanel(rules: Rules, { open, shut }: GroupPieces): HTMLElement {
  return h("div", { class: "i2-pieces", attrs: { role: "list", "aria-label": "Morceaux" } },
    ...open.slice(0, NAMES).map((k) => h("span", { attrs: { role: "listitem" } }, k.name)),
    ...(open.length > NAMES ? [h("span", { attrs: { role: "listitem" }, title: open.slice(NAMES).map((k) => k.name).join(", ") }, `et ${open.length - NAMES} autres`)] : []),
    ...shut.map((k) => h("span", { class: "unsearched", attrs: { role: "listitem" }, title: `${k.name} : ${studyText(rules, k.unlock!)}` }, icon("lock"), k.name)));
}

/** The tabs that have something to show. */
const holds = (m: BuildMenu, id: TabId): boolean => !!(id === "main" ? m.families.length : m[id].length);

/** Every building a tab shows, for the marks of the tutorial and of "À faire": they light the tab too (markSelector). */
const shown = (m: BuildMenu, id: TabId): string[] =>
  id === "main"
    ? m.families.flatMap((f) => [...f.open, ...f.later.slice(0, 1).map((c) => c.def)].map((b) => b.id))
    : m[id].flatMap((g) => [...g.open, ...laterOf(g).map((c) => c.def)].map((b) => b.id));

export class BuildStrip implements StripDef {
  readonly id = "build";
  private tab: TabId = "main";
  private search = "";
  private searching = false;
  /** The age chosen for a family, kept while no newer one opens. */
  private chosen: Partial<Record<FamilyId, { id: string; newest: string }>> = {};
  /** The tool already looked at: a new one is a choice too (pipette, quest...). */
  private seen: string | null = null;

  stamp({ s }: StripView): unknown {
    return [s.inventory.slots, s.age, s.unlocks.length, s.placed.length, this.tab, this.search, this.searching, this.chosen, picturesStamp()];
  }

  private menu({ s, rules, say }: StripView): BuildMenu {
    const open = openBuilds(s, rules);
    return buildModel(s, rules, buildList(rules, s.age, open, (b) => opener(s, rules, say, b), this.search), open);
  }

  lead(v: StripView, again: () => void): HTMLElement[] {
    const m = this.menu(v), have = BUILD_TABS.filter((t) => holds(m, t.id));
    if (!this.searching && !holds(m, this.tab)) this.tab = have[0]?.id ?? "main";
    const find = h("button", { type: "button", class: `i2-cat find${this.searching ? " on" : ""}`, attrs: { title: "Chercher un bâtiment" }, dataset: { cat: "search" }, onclick: () => {
      this.searching = !this.searching;
      this.search = "";
      again();
      if (this.searching) document.querySelector<HTMLInputElement>(".i2-search input")?.focus();
    } }, icon("search"), h("small", {}, this.searching ? "Fermer" : "Chercher"));
    const tabs = h("div", { class: "i2-cats i2-btabs" }, ...(this.searching ? [] : have).map((t) =>
      h("button", { type: "button", class: `i2-cat${t.id === this.tab ? " on" : ""}`, dataset: { cat: t.id, holds: shown(m, t.id).join(" ") }, attrs: { title: t.label }, onclick: () => {
        this.tab = t.id;
        again();
        const line = document.querySelector(".i2-strip-line");
        if (line) line.scrollLeft = 0;
      } }, icon(t.icon), h("small", {}, t.label))), find);
    if (!this.searching) return [tabs];
    const field = h("input", { type: "text", value: this.search, attrs: { placeholder: "Nom du bâtiment", "aria-label": "Nom du bâtiment" } }) as HTMLInputElement;
    field.addEventListener("input", () => {
      const at = field.selectionStart;
      this.search = field.value;
      again();
      const next = document.querySelector<HTMLInputElement>(".i2-search input");
      next?.setSelectionRange(at, at);
    });
    return [tabs, h("label", { class: "i2-search" }, field)];
  }

  /** What the card of a building says on hover, and what placing it asks. */
  private about({ s, rules }: StripView, b: BuildDef) {
    const lacks = missing(s, rules, b.cost), note = monumentNote(b), pieces = groupPieces(b, s.unlocks), line = piecesLine(pieces);
    const more = isViaduct(rules, b.id) ? viaductGives(rules) : [];
    const title = [b.name, b.grows ? `Âge ${b.age}, peut grandir` : null, note, line || null, line ? `À rechercher : ${pieces.shut.map((k) => k.name).join(", ")}` : null, ...more.map((t) => t.replace(/\.$/, "")), lacks, lacks && "Les villageois apporteront le reste"].filter(Boolean).join(". ");
    return { lacks, note, line, title };
  }

  /** An open building as a card: `under` is drawn under its name. */
  private open(v: StripView, b: BuildDef, shape: string, name: string, under: HTMLElement | null, press = () => v.on.build(b.id)): HTMLElement {
    const { title, lacks } = this.about(v, b);
    const made = card({ id: b.id, name, picture: picture(buildPicture(b, v.s.age)), under, poor: !!lacks, on: v.tool === b.id, title, press });
    made.className += ` ${shape}`;
    return made;
  }

  private shut(v: StripView, c: ClosedBuild, shape: string, name = c.def.name): HTMLElement {
    const way = wayTo(v.s, v.rules, c.def);
    // the event opens the researches (menus.ts), which closes this bar; nowhere to go: the reason is said
    const ask = () => void (way ? globalThis.dispatchEvent(new CustomEvent("zeoiso-research", { detail: way.id })) : v.message?.(`${c.def.name} : ${c.why}`));
    const made = card({ id: c.def.id, name, picture: picture(buildPicture(c.def, c.def.age)), closed: c.why, ask });
    made.className += ` ${shape}`;
    made.title = `${c.def.name} : ${way ? "voir la recherche" : c.why}`;
    return made;
  }

  /** The age on the big card: the one in hand, else the one chosen, else the newest. */
  private big(v: StripView, f: Family): BuildDef | undefined {
    const newest = f.open[0], held = f.open.find((b) => b.id === v.tool), kept = this.chosen[f.id];
    if (held && v.tool !== this.seen) this.chosen[f.id] = { id: held.id, newest: newest.id };
    return held ?? f.open.find((b) => kept?.newest === newest?.id && b.id === kept.id) ?? newest;
  }

  /** One family: a big card for one age, small ones beside it for the others and the next one to open, in the order of ages. */
  private family(v: StripView, f: Family): HTMLElement {
    const big = this.big(v, f), next = f.later[0];
    let cards: (HTMLElement | null)[];
    if (big) {
      const { note, line } = this.about(v, big);
      const made = this.open(v, big, "big", big.name, h("span", { class: "i2-card-foot" }, h("span", { class: `i2-card-line${line ? " pieces" : ""}` }, line || note || f.purpose), price(v.s, v.rules, big.cost)));
      made.append(h("span", { class: "i2-age" }, `Âge ${big.age}`));
      // a chip takes its age in hand, which makes it the big one
      const take = (b: BuildDef) => () => {
        this.chosen[f.id] = { id: b.id, newest: f.open[0].id };
        v.on.build(b.id);
      };
      const chips = [
        ...f.open.filter((b) => b !== big).map((b) => ({ age: b.age, card: this.open(v, b, "chip", `Âge ${b.age}`, null, take(b)) })),
        ...(next ? [{ age: next.def.age, card: this.shut(v, next, "chip", `Âge ${next.def.age}`) }] : []),
      ].sort((a, b) => a.age - b.age).map((c) => c.card);
      cards = [made, chips.length ? h("div", { class: "i2-chips" }, ...chips) : null];
    } else cards = [this.shut(v, next, "lone")];
    return h("section", { class: "i2-bgroup", dataset: { family: f.id } }, h("h3", { class: "i2-bhead" }, f.label), h("div", { class: "i2-bfam" }, ...cards.filter((c): c is HTMLElement => !!c)));
  }

  /** A group of a tab: small cards in columns; the monuments stand tall before them, with what they are for. */
  private group(v: StripView, g: Group, label = g.label, key: string = g.id, most = LATER): HTMLElement {
    const later = laterOf(g, most);
    const cards = (tall: boolean) => {
      const mine = (b: BuildDef) => (b.role === "totem") === tall;
      return [
        ...g.open.filter(mine).map((b) => {
          const note = tall ? monumentNote(b) : b.deco && b.light ? lightSays(b.light) : null;
          return this.open(v, b, tall ? "tall" : "row", b.name, h("span", { class: "i2-card-foot" }, note ? h("span", { class: "i2-card-line" }, note) : null, price(v.s, v.rules, b.cost)));
        }),
        ...later.filter((c) => mine(c.def)).map((c) => this.shut(v, c, tall ? "tall" : "row")),
      ];
    };
    const parts = [true, false].map((tall) => ({ tall, list: cards(tall) })).filter((p) => p.list.length)
      .map((p) => h("div", { class: p.tall ? "i2-bline" : "i2-brows" }, ...p.list));
    return h("section", { class: "i2-bgroup", dataset: { group: key } }, h("h3", { class: "i2-bhead" }, label), h("div", { class: "i2-bmix" }, ...parts));
  }

  /** The search: what was found, said by tab. */
  private found(v: StripView, m: BuildMenu): HTMLElement[] {
    return BUILD_TABS.filter((t) => holds(m, t.id)).map((t) => {
      const groups: { open: BuildDef[]; later: ClosedBuild[] }[] = t.id === "main" ? m.families : m[t.id];
      return this.group(v, { id: "village", label: t.label, open: groups.flatMap((g) => g.open), later: groups.flatMap((g) => g.later) }, t.label, `found-${t.id}`, Infinity);
    });
  }

  body(v: StripView): HTMLElement[] {
    const m = this.menu(v), typed = !!this.search.trim();
    if (!BUILD_TABS.some((t) => holds(m, t.id))) return [h("p", { class: "i2-empty" }, this.search ? "Aucun bâtiment avec ce nom." : "Rien à bâtir ici pour l'instant.")];
    const out = typed
      ? this.found(v, m)
      : this.tab === "main"
      ? m.families.map((f) => this.family(v, f))
      : m[this.tab].map((g) => this.group(v, g));
    this.seen = v.tool;
    if (!typed && this.tab === "unit") out.unshift(h("p", { class: "i2-bnote" }, "Déjà compris dans les bâtiments composés"));
    const held = v.tool ? v.rules.builds.find((b) => b.id === v.tool) : undefined;
    const pieces = held && groupPieces(held, v.s.unlocks);
    if (pieces && piecesLine(pieces)) out.push(piecesPanel(v.rules, pieces));
    return out;
  }
}
