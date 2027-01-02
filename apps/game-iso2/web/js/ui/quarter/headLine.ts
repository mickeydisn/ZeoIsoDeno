/// <reference lib="dom" />
/**
 * The first line of a building's window: its state in one sentence, with the button that repairs it when there is one.
 * The reasons are those of the rows of its trades (recipeLine.ts).
 */
import { isOff, placesOf } from "@iso-engine/game/conf.ts";
import { capacityOf } from "@iso-engine/game/sites/levels.ts";
import { lacks } from "@iso-engine/game/towns/cityNeeds.ts";
import type { Dweller, Placed } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { button, say } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { type Mood, MOOD_COLOR } from "../../../../../../libs/web/gameUi/messages/status.ts";
import type { Repair } from "../../../../../../libs/web/gameUi/messages/repair.ts";
import { showResearch } from "../../../../../../libs/web/gameUi/research/text.ts";
import type { Win } from "../parts/win.ts";
import { fixButton, type PartModel, partModel } from "./recipeLine.ts";

/** Why this trade stands still, as its row says it; empty: it does not. */
export const stoppedWhy = (m: PartModel): string => m.lines.find((l) => l.tone === "miss" && l.words)?.words ?? m.words;
/** It stands still and the player can act: what only waits (a full plantation, a limit) does not count. */
export const isStopped = (m: PartModel): boolean => !isOff(m.q) && !m.waits && !!stoppedWhy(m);

interface State {
  text: string;
  mood: Mood;
  action?: HTMLElement;
}

const lower = (t: string) => t[0].toLowerCase() + t.slice(1).replace(/\.$/, "");
const sentence = (t: string) => `${t.replace(/\.$/, "")}.`;

/** It does something that may stop: a trade, a post, a school, a relay, a shop. */
function works(v: Win, q: Placed): boolean {
  const def = v.rules.builds.find((b) => b.id === q.build)!;
  return q.built && def.role !== "depot" && (!!def.workshop || !!def.extractor || !!def.tableOf || placesOf(def, q) > 0);
}

/** What the people of a home miss, or who has no bed; null: all is well. */
function homeState(v: Win): State | null {
  const { s, rules, p } = v, here = s.citizens.filter((z) => z.home === p.id);
  const out = here.filter((z) => z.homeless !== undefined).length;
  if (out) return { text: `${out} sans lit.`, mood: "stuck" };
  const kinds = [...new Set(here.map((z) => z.lives?.kind ?? "villager"))] as Dweller[];
  const no = [...new Set(kinds.flatMap((k) => lacks(s, rules, k)))];
  return no.length ? { text: `Il manque ${no.join(", ")}.`, mood: "wait" } : null;
}

function stateOf(v: Win, parts: Placed[]): State {
  const { s, rules, p, def } = v;
  if (!p.built || p.grow && !p.grow.grown.length) return { text: "En chantier.", mood: "site" };
  const mine = parts.filter((q) => works(v, q)), models = mine.map((q) => partModel(v, q));
  const stopped = models.filter(isStopped);
  if (stopped.length) {
    const fixOf = (m: PartModel): Repair | null => m.fix ?? m.lines.find((l) => l.fix)?.fix ?? null;
    const first = stopped.find(fixOf) ?? stopped[0], why = stoppedWhy(first), fix = fixOf(first);
    const many = stopped.length > 1 ? "métiers arrêtés" : "métier arrêté";
    // a reason is said for all only when they share it: else the others are counted
    const others = stopped.filter((m) => stoppedWhy(m) !== why).length;
    const more = others ? `, et ${others} ${others > 1 ? "autres" : "autre"}` : "";
    return { text: sentence(p.grow ? `${stopped.length} ${many} : ${lower(why)}${more}` : why), mood: "stuck", action: fix ? fixButton(v, fix) : undefined };
  }
  const waiting = models.find((m) => !isOff(m.q) && m.waits);
  if (waiting) return { text: sentence(stoppedWhy(waiting) || "En attente"), mood: "wait" };
  if (def.role === "depot") {
    const held = p.store.reduce((n, x) => n + x.n, 0), room = capacityOf(def, p);
    if (room && held >= room) return { text: "La réserve est pleine.", mood: "stuck" };
  }
  const teaches = !!def.archive || [p, ...parts].some((q) => rules.builds.find((b) => b.id === q.build)?.school);
  if (teaches && !s.research) {
    return { text: "Aucune recherche en cours.", mood: "wait", action: button({ text: "Choisir", mini: true, kind: "go", press: () => showResearch() }) };
  }
  if (mine.length && mine.every((q) => isOff(q))) return { text: "Tout est en pause.", mood: "wait" };
  if (def.houses) return homeState(v) ?? { text: "Tout va bien.", mood: "work" };
  return { text: mine.length ? "Tout tourne." : def.role === "depot" ? "Tout va bien." : "En bon état.", mood: "work" };
}

export function stateLine(v: Win, parts: Placed[]): HTMLElement {
  const { text, mood, action } = stateOf(v, parts);
  const line = say(text, "", { picture: h("i", { class: "ui-dot", style: { "--c": MOOD_COLOR[mood] } }), actions: [action] });
  line.classList.add("bw-state");
  line.dataset.part = "state";
  line.setAttribute("role", "status");
  return line;
}
