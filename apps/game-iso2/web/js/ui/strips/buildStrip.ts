/// <reference lib="dom" />
/** "Bâtir": one column a family (the chosen age large, every age under it); the special ones, the decor and the single ones apart. A search looks everywhere. */
import { isViaduct, viaductGives } from "../../../../../../libs/web/gameUi/build/viaductText.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import type { BuildDef, GameState, Rules } from "@iso-engine/game/types.ts";
import { buildList, type ClosedBuild } from "../../../../../../libs/web/gameUi/build/buildList.ts";
import { type GroupPieces, groupPieces, piecesLine, studyText } from "../../../../../../libs/web/gameUi/build/groupPieces.ts";
import { canPlace } from "../../../../../../libs/web/gameUi/buildIcons.ts";
import { buildPicture, picturesStamp } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { missing, price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon, type IconName, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button, choices, note, row, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile, tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import type { StripDef } from "../shell/strip.ts";
import type { Say, StripView } from "../types.ts";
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

/** The closed ones shown at the end of a group of a tab: the next ones only, the list stays short. */
const LATER = 4;

/** The closed ones a group shows: the next monuments, and the next of the others. */
const laterOf = (g: Group, most = LATER): ClosedBuild[] => [true, false].flatMap((m) => g.later.filter((c) => (c.def.role === "totem") === m).slice(0, most));

/** What a monument is for, in a line: the age it opens and what it gives the buildings around it. */
const monumentNote = (b: BuildDef): string | null =>
  b.ageUp !== undefined && b.aura ? `Ouvre l'âge ${b.ageUp} et accélère les voisins de ${Math.round(b.aura.bonus * 100)} %` : null;

/** The most open pieces named: the closed ones are all told. */
const NAMES = 8;

/** The pieces of the quarter in hand: the open ones, then those that wait for a research, greyed. */
function piecesList(rules: Rules, { open, shut }: GroupPieces): HTMLElement {
  const item = (text: string, more: Record<string, unknown> = {}) => h("span", { attrs: { role: "listitem" }, ...more }, text);
  return h("div", { class: "ui-key pieces", attrs: { role: "list", "aria-label": "Morceaux" } },
    ...open.slice(0, NAMES).map((k) => item(k.name)),
    ...(open.length > NAMES ? [item(`et ${open.length - NAMES} autres`, { title: open.slice(NAMES).map((k) => k.name).join(", ") })] : []),
    ...shut.map((k) => h("span", { class: "unsearched", title: `${k.name} : ${studyText(rules, k.unlock!)}`, attrs: { role: "listitem" } }, icon("lock"), k.name)));
}

/** The tabs that have something to show. */
const holds = (m: BuildMenu, id: TabId): boolean => !!(id === "main" ? m.families.length : m[id].length);

/** Every building a tab shows, for the marks of the tutorial and of "À faire": they light the tab too (markSelector). */
const shown = (m: BuildMenu, id: TabId): string[] =>
  id === "main"
    ? m.families.flatMap((f) => [...f.open, ...f.later.map((c) => c.def)].map((b) => b.id))
    : m[id].flatMap((g) => [...g.open, ...laterOf(g).map((c) => c.def)].map((b) => b.id));

export class BuildStrip implements StripDef {
  readonly id = "build";
  private tab: TabId = "main";
  private search = "";
  /** The heading of "Déco" shown. */
  private deco = "";
  /** The age chosen for a family, kept while no newer one opens. */
  private chosen: Partial<Record<FamilyId, { id: string; newest: string }>> = {};
  /** The tool already looked at: a new one is a choice too (pipette, quest...). */
  private seen: string | null = null;

  stamp({ s }: StripView): unknown {
    return [s.inventory.slots, s.age, s.unlocks.length, s.placed.length, this.tab, this.search, this.deco, this.chosen, picturesStamp()];
  }

  private menu({ s, rules, say }: StripView): BuildMenu {
    const open = openBuilds(s, rules);
    return buildModel(s, rules, buildList(rules, s.age, open, (b) => opener(s, rules, say, b), this.search), open);
  }

  head(v: StripView, again: () => void): HTMLElement[] {
    const m = this.menu(v), have = BUILD_TABS.filter((t) => holds(m, t.id)), typed = !!this.search.trim();
    if (!typed && !holds(m, this.tab)) this.tab = have[0]?.id ?? "main";
    const tabs = choices(have, typed ? null : this.tab, (id) => {
      this.tab = id;
      this.search = "";
      again();
      const line = document.querySelector(".strip-line");
      if (line) line.scrollLeft = line.scrollTop = 0;
    }, "cat");
    have.forEach((t, i) => ((tabs.children[i] as HTMLElement).dataset.holds = shown(m, t.id).join(" ")));
    const find = h("input", { type: "text", class: "ui-field find", value: this.search, attrs: { placeholder: "Chercher", "aria-label": "Nom du bâtiment" }, oninput: (e: Event) => {
      this.search = (e.target as HTMLInputElement).value;
      again();
    } });
    return [tabs, find];
  }

  says({ rules, tool }: StripView): string {
    const held = tool ? rules.builds.find((b) => b.id === tool) : undefined;
    return held ? `En main : ${held.name}, clique sur la carte pour poser` : "Choisis, puis clique sur la carte pour poser";
  }

  /** An open building: what it asks, what it is for, all of it on hover. */
  private open(v: StripView, b: BuildDef, shape: "big" | "line", said: string | null, press = () => v.on.build(b.id)): HTMLElement {
    const { s, rules } = v, lacks = missing(s, rules, b.cost), pieces = groupPieces(b, s.unlocks), line = piecesLine(pieces);
    const more = isViaduct(rules, b.id) ? viaductGives(rules) : [];
    const about = [b.name, b.grows ? `Âge ${b.age}, peut grandir` : null, monumentNote(b), line || null, line ? `À rechercher : ${pieces.shut.map((k) => k.name).join(", ")}` : null, ...more.map((t) => t.replace(/\.$/, "")), lacks, lacks && "Les villageois apporteront le reste"].filter(Boolean).join(". ");
    return tile({ name: b.name, picture: picture(buildPicture(b, s.age)), note: line || said, cost: price(rules, b.cost, { s, most: 4 }), data: { card: b.id }, on: v.tool === b.id, title: about, shape, press });
  }

  /** The event opens the researches (menus.ts), which closes this bar; nowhere to go: the reason is said. */
  private ask(v: StripView, c: ClosedBuild): () => void {
    const way = wayTo(v.s, v.rules, c.def);
    return () => void (way ? globalThis.dispatchEvent(new CustomEvent("zeoiso-research", { detail: way.id })) : v.message?.(`${c.def.name} : ${c.why}`));
  }

  private shut(v: StripView, c: ClosedBuild, shape: "big" | "line"): HTMLElement {
    return tile({ name: c.def.name, picture: picture(buildPicture(c.def, c.def.age)), shut: c.why, data: { card: c.def.id }, shape, press: this.ask(v, c) });
  }

  /** The age shown large: the one in hand, else the one chosen, else the newest. */
  private big(v: StripView, f: Family): BuildDef | undefined {
    const newest = f.open[0], held = f.open.find((b) => b.id === v.tool), kept = this.chosen[f.id];
    if (held && v.tool !== this.seen) this.chosen[f.id] = { id: held.id, newest: newest.id };
    return held ?? f.open.find((b) => kept?.newest === newest?.id && b.id === kept.id) ?? newest;
  }

  private family(v: StripView, f: Family): HTMLElement {
    const big = this.big(v, f), next = f.later[0];
    const all = [...f.open.map((b) => ({ b, c: null as ClosedBuild | null })), ...f.later.map((c) => ({ b: c.def, c }))].sort((x, y) => x.b.age - y.b.age);
    const age = ({ b, c }: typeof all[number]) => {
      // taking an age makes it the large one
      const press = c ? this.ask(v, c) : () => {
        this.chosen[f.id] = { id: b.id, newest: f.open[0].id };
        v.on.build(b.id);
      };
      const made = button({ text: String(b.age), mini: true, on: b === big, icon: c ? "lock" : undefined, title: c ? `${b.name} : ${c.why}` : b.name, data: { card: b.id }, press });
      if (c) made.className += " shut";
      return made;
    };
    const held = v.tool === big?.id ? groupPieces(big!, v.s.unlocks) : null;
    return h("section", { class: "fam", dataset: { family: f.id, holds: all.map((x) => x.b.id).join(" ") } },
      row(h("b", { class: "gold" }, f.label), h("small", { class: "ui-cut", title: f.purpose }, f.purpose)),
      big ? this.open(v, big, "big", monumentNote(big)) : this.shut(v, next, "big"),
      all.length < 2 ? note(`Âge ${all[0].b.age}`) : h("div", { class: "ages" }, ...all.map(age)),
      held && piecesLine(held) ? piecesList(v.rules, held) : null);
  }

  /** A group of a tab: lying tiles, the monuments first with what they are for. */
  private group(v: StripView, g: Group, key: string = g.id, most = LATER, head: string | null = g.label): HTMLElement {
    return h("section", { dataset: { group: key } }, head ? title(head) : null, tiles([
      ...g.open.map((b) => this.open(v, b, "line", monumentNote(b) ?? (b.deco && b.light ? lightSays(b.light) : null))),
      ...laterOf(g, most).map((c) => this.shut(v, c, "line")),
    ], true));
  }

  /** The search: what was found, said by tab. */
  private found(v: StripView, m: BuildMenu): HTMLElement[] {
    return BUILD_TABS.filter((t) => holds(m, t.id)).map((t) => {
      const groups: { open: BuildDef[]; later: ClosedBuild[] }[] = t.id === "main" ? m.families : m[t.id];
      return this.group(v, { id: "village", label: t.label, open: groups.flatMap((g) => g.open), later: groups.flatMap((g) => g.later) }, `found-${t.id}`, Infinity);
    });
  }

  /** "Déco": one heading at a time. */
  private decor(v: StripView, list: Group[], again: () => void): HTMLElement[] {
    const held = list.find((g) => g.open.some((b) => b.id === v.tool));
    if (held && v.tool !== this.seen) this.deco = held.id;
    const now = list.find((g) => g.id === this.deco) ?? list[0];
    const pick = choices(list.map((g) => ({ id: g.id as string, label: `${g.label} ${g.open.length}` })), now.id, (id) => {
      this.deco = id;
      again();
    });
    list.forEach((g, i) => ((pick.children[i] as HTMLElement).dataset.holds = [...g.open, ...laterOf(g).map((c) => c.def)].map((b) => b.id).join(" ")));
    return [pick, this.group(v, now, now.id, LATER, null)];
  }

  body(v: StripView, again: () => void = () => {}): HTMLElement[] {
    const m = this.menu(v), typed = !!this.search.trim();
    if (!BUILD_TABS.some((t) => holds(m, t.id))) return [note(this.search ? "Aucun bâtiment avec ce nom." : "Rien à bâtir ici pour l'instant.")];
    let out: HTMLElement[];
    if (!typed && this.tab === "main") out = m.families.map((f) => this.family(v, f));
    else if (typed) out = [stack(...this.found(v, m))];
    else if (this.tab === "decor") out = [stack(...this.decor(v, m.decor, again))];
    else {
      const list = m[this.tab as "special" | "unit"];
      out = [stack(this.tab === "unit" ? note("Déjà compris dans les bâtiments composés") : null, ...list.map((g) => this.group(v, g, g.id, LATER, list.length > 1 ? g.label : null)))];
    }
    this.seen = v.tool;
    return out;
  }
}
