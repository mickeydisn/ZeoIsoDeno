/// <reference lib="dom" />
/**
 * The panel of the research chosen (or of a piece that needs none): picture, name, one sentence, why it is blocked,
 * its price, what it opens, one button. Its group and the rest are folded.
 */
import { lessonSeconds, STUDY_LINE, waitsStage } from "@iso-engine/game/research/research.ts";
import { researchWait } from "@iso-engine/game/research/researchWait.ts";
import { availableBuilds, nameOf, unlockOf } from "@iso-engine/game/rules/lookup.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import type { Action, BuildDef, GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { ageGoal } from "@iso-engine/game/goals/ageGoal.ts";
import { h } from "../../dom.ts";
import { itemPicture, square, squares } from "../kit/goods.ts";
import { picture } from "../kit/icons.ts";
import { bar, button, fold, note, row, stack, title } from "../kit/pieces.ts";
import { tile, tiles } from "../kit/tile.ts";
import { directParents, firstToDo, piecesOf, unlockedBy } from "./window/researchTree.ts";
import { type Group, groupOf, groupRule, isOpened, type Member, plainPiece } from "./groups.ts";
import { type Gives, givesName, givesOf, givesOfKind, kindOf, kindOfPiece, markName } from "./kinds.ts";
import { shortName } from "./mapTiles.ts";
import { chip, givesSign, sign } from "./parts.ts";
import { homeOf, type Piece, pieceOf, researchPiece } from "./pieces.ts";
import { buildUrl, pieceBuild, piecePicture, unlockPicture } from "./pictures.ts";
import { blockers, KIND_NAME, researchAge, statusOf } from "./status.ts";
import { time, relayWords, showMonument, waitText } from "./text.ts";
import { quarterBuild } from "./treeLayout.ts";

export interface SideActions {
  /** Shows another research or piece. */
  pick(id: string): void;
  send(action: Action): void;
  build(id: string): void;
  /** Whether the fold is open: it stays so from one drawing to the next. */
  folded?: { open: boolean };
}

export interface Side {
  body: HTMLElement[];
  foot: HTMLElement[];
}

/** The first sentence of a text. */
export const sentence = (text: string): string => /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;

const known = (s: GameState, id: string) => s.unlocks.includes(id);

/** The buildings the player may take in hand now. */
const placeable = (s: GameState, rules: Rules): Set<string> => new Set(availableBuilds(s, rules).filter((b) => !b.hidden).map((b) => b.id));

const head = (url: string, name: string, state: HTMLElement): HTMLElement => row(picture(url, "kn-art"), stack(h("b", {}, name), row(state)));

/** The one button of the panel: green when it does something for the research. */
const main = (text: string, press: () => void, data: Record<string, string>, go = false, off?: string | false) => button({ text, kind: go ? "go" : undefined, wide: true, data, press, off });

function member(s: GameState, rules: Rules, m: Member, on: SideActions): HTMLElement {
  const press = () => on.pick(m.id);
  if (m.build) {
    const open = isOpened(s, m);
    return tile({ name: m.build.name, picture: picture(buildUrl(m.build)), title: `${m.build.name}${open ? "" : ` · âge ${m.build.age}`}`, cls: open ? "" : "st-blocked", data: { pick: m.id }, press });
  }
  const u = unlockOf(rules, m.id)!, st = statusOf(s, rules, u);
  return tile({ name: u.name, picture: picture(unlockPicture(rules, u)), title: `${u.name} · ${KIND_NAME[st.kind]}`, note: KIND_NAME[st.kind], cls: `st-${st.kind}`, data: { pick: u.id }, press });
}

/** What is not needed at a glance, under one line to open. */
function folded(label: string, on: SideActions, ...body: (HTMLElement | null)[]): HTMLElement {
  const inside = stack(...body);
  inside.hidden = !on.folded?.open;
  const line = fold(!inside.hidden, label, () => {
    inside.hidden = !inside.hidden;
    line.setAttribute("aria-expanded", String(!inside.hidden));
    if (on.folded) on.folded.open = !inside.hidden;
  }, h("span", { class: "ui-grow" }, label));
  return h("div", { class: "kn-group" }, line, inside);
}

function groupFold(s: GameState, rules: Rules, g: Group, on: SideActions, extra: HTMLElement[]): HTMLElement | null {
  if (!g.members.length && !extra.length) return null;
  const open = g.members.filter((m) => isOpened(s, m)).length;
  return folded(g.members.length ? `Le groupe · ${open} / ${g.members.length} ouvertes` : "Nouveaux morceaux", on,
    g.members.length ? tiles(g.members.map((m) => member(s, rules, m, on))) : null,
    g.members.length ? note(groupRule(s, g)) : null, ...extra);
}

/** For each colour, used of needed; then why it waits, or how long. */
export function runningBlock(s: GameState, rules: Rules): HTMLElement[] {
  const w = researchWait(s, rules);
  if (!w) return [];
  const { text, bad } = waitText(w, relayWords(s, rules));
  return [
    ...w.colours.map((c) => {
      const line = row(itemPicture(c.id), bar(c.need ? c.used / c.need : 1, nameOf(rules, c.id), "blue"), h("b", {}, `${c.used} / ${c.need}`));
      line.title = `sac ${c.bag} · études ${c.school} · réserves ${c.depot}`;
      return line;
    }),
    note(text, bad ? "bad" : "dim"),
  ];
}

/** What a research has been paid or holds of its price, as squares, and the time it takes. */
export function costSquares(s: GameState, rules: Rules, u: UnlockDef): HTMLElement {
  const fed = (s.research?.unlock === u.id ? s.research.fed : s.kept?.[u.id]) ?? {};
  return row(squares(u.cost.map((c) => {
    const have = Math.min(c.n, count(s.inventory, c.id) + (fed[c.id] ?? 0));
    return square({ id: c.id, n: `${have}/${c.n}`, title: `${nameOf(rules, c.id)} : ${have} sur ${c.n}`, cls: have >= c.n ? "yes" : "short" });
  }), { across: "line" }), h("small", { title: "Temps" }, time(Math.ceil(lessonSeconds(s, rules, u)))));
}

/** A thing opened: its picture and name, a button when it can be placed now. */
function gain(b: BuildDef, place?: () => void): HTMLElement {
  return place ? tile({ name: b.name, picture: picture(buildUrl(b)), shape: "line", data: { build: b.id }, press: place }) : row(picture(buildUrl(b)), h("b", {}, b.name));
}

/** What it opens: the buildings, then the effects. */
function opens(s: GameState, rules: Rules, u: UnlockDef, on: SideActions): HTMLElement | null {
  const can = placeable(s, rules), builds = (u.effects.builds ?? []).map((id) => rules.builds.find((b) => b.id === id)).filter((b) => !!b);
  const rows = [
    ...builds.map((b) => gain(b, known(s, u.id) && can.has(b.id) ? () => on.build(b.id) : undefined)),
    ...unlockedBy(rules, { ...u, effects: { ...u.effects, builds: [] } }).map((t) => h("p", {}, t)),
  ];
  return rows.length ? stack(title("Ça ouvre"), ...rows) : null;
}

/** Why it cannot start, and what to search first. */
function reason(s: GameState, rules: Rules, u: UnlockDef, on: SideActions): HTMLElement | null {
  const st = statusOf(s, rules, u);
  if (st.kind === "line") {
    const before = unlockOf(rules, (st.line === 1 ? s.research?.unlock : s.studies[st.line! - 2]) ?? "")?.name;
    return note(`En file, place ${st.line}${before ? ` : elle part après ${before}` : ""}.`, "gold");
  }
  if (st.kind !== "blocked") return null;
  const stage = st.later ? null : waitsStage(s, rules, u);
  if (stage) {
    return row(h("span", { class: "gold" }, "Attend la fin de l’étape ", String(stage.n), " :"),
      button({ text: stage.name, kind: "link", data: { monument: stage.build }, press: () => showMonument(stage.build) }));
  }
  if (st.later) return note(`S’ouvre à l’âge ${st.later}.`, "gold");
  if (u.auto) return note(`Elle vient toute seule : ${st.reason}`, "gold");
  const needs = blockers(s, rules, u).flatMap((b) => "need" in b ? [b.need] : []);
  if (!needs.length) return note(st.reason || "Pas encore possible.", "gold");
  return stack(title(u.needsAny && !u.needs?.some((n) => !known(s, n)) ? "Cherche d’abord l’une de" : "Cherche d’abord"),
    ...needs.map((n) => main(n.name, () => on.pick(n.id), { pick: n.id })));
}

/** What it came after in an earlier age: no arrow of the tree goes that far, so it is said here. */
function before(s: GameState, rules: Rules, u: UnlockDef, age: number): HTMLElement | null {
  const names = directParents(rules, u).flatMap((id) => {
    const p = unlockOf(rules, id)!, from = researchAge(rules)(p);
    return from < age && known(s, id) ? [`${p.name} (âge ${from})`] : [];
  });
  return names.length ? note(`Vient après : ${names.join(", ")}.`) : null;
}

function footer(s: GameState, rules: Rules, u: UnlockDef, on: SideActions): HTMLElement[] {
  const st = statusOf(s, rules, u), start = () => on.send({ type: "research", unlock: u.id });
  if (st.kind === "running") return [main("Arrêter (rien n’est perdu)", () => on.send({ type: "stopResearch" }), { stop: "1" })];
  if (st.kind === "line") {
    return [
      button({ text: "Retirer", data: { unqueue: u.id }, press: () => on.send({ type: "unstudy", index: st.line! - 1 }) }),
      main("Chercher maintenant", start, { start: u.id }, true),
    ];
  }
  if (st.kind === "possible") {
    if (!s.research) return [main("Chercher", start, { start: u.id }, true)];
    return [
      button({ text: "Maintenant", data: { start: u.id }, press: start }),
      main("Chercher ensuite", () => on.send({ type: "study", unlock: u.id }), { study: u.id }, true, s.studies.length >= STUDY_LINE && `La file est pleine (${STUDY_LINE}).`),
    ];
  }
  if (st.kind === "known") {
    const can = placeable(s, rules), id = u.effects.builds?.find((b) => can.has(b)), b = rules.builds.find((x) => x.id === id);
    return b ? [main("Poser", () => on.build(b.id), { build: b.id }, true)] : [];
  }
  if (st.later) {
    const goal = ageGoal(s, rules)?.researches.find((r) => r.state === "startable")?.id ?? s.research?.unlock;
    return goal ? [main("Voir quoi faire maintenant", () => on.pick(goal), { pick: goal })] : [];
  }
  // further back than what is listed above
  const first = u.auto ? undefined : firstToDo(s, rules, u);
  return first && !blockers(s, rules, u).some((b) => "need" in b && b.need.id === first.id) ? [main("Y aller", () => on.pick(first.id), { pick: first.id })] : [];
}

function plainSide(s: GameState, rules: Rules, group: Group, b: BuildDef, on: SideActions): Side {
  const open = b.age <= s.age, can = placeable(s, rules).has(b.id);
  return {
    body: [
      head(buildUrl(b), b.name, chip("plain", `Âge ${b.age} · sans recherche`)),
      h("p", {}, !open ? `Elle vient avec l’âge ${b.age}.` : can ? "Rien à chercher : tu peux la poser." : `Elle vient avec : ${group.build.name}.`),
    ],
    foot: open && can ? [main("Poser", () => on.build(b.id), { build: b.id }, true)] : [],
  };
}

/** What one of a piece gives, in words. */
function gives(rules: Rules, p: Piece): string[] {
  const g = p.kind.gives ?? {}, work = pieceBuild(rules, p), n = p.kind.seats;
  return [
    g.beds ? `${g.beds} lit${g.beds > 1 ? "s" : ""}` : "",
    g.hands ? `${g.hands} place${g.hands > 1 ? "s" : ""} de travail` : "",
    g.capacity ? `${g.capacity} places de réserve en plus` : "",
    work ? `Travail : ${work.name}` : "",
    typeof n === "number" ? `${n} place${n > 1 ? "s" : ""} assise${n > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
}

/** What it gives, said under what it is. */
const givesLine = (g: Gives | undefined): HTMLElement | null => g ? row(givesSign(g), h("small", {}, givesName(g))) : null;

/** A piece with no research: what it is, its price in goods, what it gives, the quarter that opens it. */
function pieceSide(s: GameState, rules: Rules, p: Piece, on: SideActions): Side {
  const mark = kindOfPiece(p.build, p.kind);
  const open = known(s, p.quarter.id), told = gives(rules, p);
  return {
    body: [
      head(piecePicture(rules, p), p.kind.name, chip(open ? "known" : "blocked", open ? `Morceau de ${p.build.name}` : `S’ouvre avec ${p.build.name}`)),
      row(mark && sign(mark, true), h("small", {}, "Un morceau de quartier, sans recherche")),
      givesLine(givesOfKind(rules, p.kind)),
      p.kind.text ? h("p", { title: p.kind.text }, sentence(p.kind.text)) : null,
      p.kind.cost.length ? squares(p.kind.cost.map((c) => square({ id: c.id, n: c.n, title: `${nameOf(rules, c.id)} : ${c.n}` })), { across: "line" }) : null,
      told.length ? stack(title("Donne"), ...told.map((t) => h("p", {}, t))) : null,
    ].filter((x) => !!x),
    foot: [main("Voir le quartier", () => on.pick(p.quarter.id), { pick: p.quarter.id })],
  };
}

export function sidePanel(s: GameState, rules: Rules, id: string, on: SideActions): Side {
  const piece = pieceOf(rules, id);
  if (piece) return pieceSide(s, rules, piece, on);
  const plain = plainPiece(rules, id);
  if (plain) return plainSide(s, rules, plain.group, plain.build, on);
  const u = unlockOf(rules, id);
  if (!u) return { body: [], foot: [] };
  const st = statusOf(s, rules, u), age = researchAge(rules)(u), home = groupOf(rules, u.id);
  const own = home?.id === u.id ? home : undefined, quarter = !!own || !!quarterBuild(rules, u);
  const brings = kindOf(rules, u), grown = homeOf(rules, u.id);
  // the piece's name is what the player looks for; the quests quote the research's
  const made = researchPiece(rules, u.id)?.kind.name, other = !!made && made.toLowerCase() !== shortName(u.name).toLowerCase();
  // a thing placed alone or grown in its quarter says both
  const where = !grown ? "" : !grown.alone ? `Fait partie de : ${grown.build.name}` : grown.alone.hidden ? `Pousse dans ${grown.build.name}.` : `Se pose seul, ou pousse dans ${grown.build.name}.`;
  const pieces = piecesOf(rules, u).map((t) => note(`Nouveaux morceaux, ${t}`));
  return {
    body: [
      head(unlockPicture(rules, u), other ? made! : u.name, chip(st.kind, `Âge ${age} · ${KIND_NAME[st.kind]}`)),
      other ? note(`Recherche : ${u.name}`) : null,
      brings ? h("div", { class: "ui-row kn-brings" }, sign(brings, quarter || !!home || !!grown), h("small", {}, quarter ? "Un quartier" : markName(brings))) : null,
      givesLine(givesOf(rules, u)),
      where || home && !quarter ? note(where || `Fait partie de : ${home!.build.name}`) : null,
      h("p", { title: u.text }, sentence(u.text)),
      reason(s, rules, u, on),
      before(s, rules, u, age),
      ...(st.kind === "running" ? runningBlock(s, rules) : st.kind === "known" ? [] : [title("Il faut"), costSquares(s, rules, u)]),
      opens(s, rules, u, on),
      own ? groupFold(s, rules, own, on, pieces) : pieces.length ? folded("Nouveaux morceaux", on, ...pieces) : null,
    ].filter((x) => !!x),
    foot: footer(s, rules, u, on),
  };
}
