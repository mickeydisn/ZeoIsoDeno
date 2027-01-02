/**
 * What the game says when something happens: from the events of the rules to the words, banners and sounds of the
 * player. Pure: `saidOf` only answers what to say, the screen says it.
 */
import { say } from "@iso-engine/game/rules.ts";
import { GRADE_NAMES } from "@iso-engine/game/research/skills.ts";
import { SETTLERS, TOWN_RANKS } from "@iso-engine/game/towns/townLife.ts";
import type { GameEvent, GameState, Rules } from "@iso-engine/game/types.ts";
import type { SoundName } from "../../sound/sound.ts";
import { SIZES } from "../../build/tradeText.ts";
import { leftText } from "../../messages/growthText.ts";
import { gradesSaid, masterSaid } from "../../messages/masters.ts";
import { momentsOf } from "../../messages/moments.ts";
import { nameOf, wordOf } from "@iso-engine/game/rules/lookup.ts";

export type Said =
  /** One line at the top; `bad`: a refusal. */
  | { kind: "message"; text: string; tone: "info" | "good" | "bad" }
  /** A wide banner: a new rank, a wish of the town. */
  | { kind: "banner"; name: string; gives: string }
  /** A card with pictures: a goal done, a big moment. */
  | { kind: "cheer"; text: string; title: string; items?: string[]; builds?: string[] }
  /** "+3 Bois" beside the bag. */
  | { kind: "gain"; item: string; n: number }
  | { kind: "sound"; name: SoundName };

const line = (text: string, tone: "info" | "good" | "bad"): Said => ({ kind: "message", text, tone });
const banner = (name: string, gives: string): Said => ({ kind: "banner", name, gives });
const bell: Said = { kind: "sound", name: "bell" };

/** The villages whose first merchant of this game was already told: the next ones come back in silence. */
const toldBack = new Set<string>();

/** What one event says, in order. Most events say nothing. `s`: the state after it. */
export function saidOf(e: GameEvent, s: GameState, rules: Rules): Said[] {
  const town = (id: number) => s.towns?.find((t) => t.id === id);
  switch (e.type) {
    case "found":
      return [line(say(rules, "ui_found", { item: rules.items.find((i) => i.id === e.item)?.name ?? e.item }), "info")];
    case "built":
      return [line(say(rules, "ui_built", { build: rules.builds.find((b) => b.id === e.build)?.name ?? "" }), "good")];
    case "wolvesNear":
      return [line(say(rules, "ui_wolves_near"), "bad")];
    case "wolvesCame":
      return [line(say(rules, e.lost ? "ui_wolves_took" : "ui_wolves_away"), e.lost ? "bad" : "good")];
    case "beastBorn":
      return [line(say(rules, "ui_beast_born"), "good")];
    case "citizenArrived":
      return [line(say(rules, "ui_new_citizen", { name: s.citizens.find((z) => z.id === e.id)?.name ?? "" }), "good")];
    case "lastFire":
      return [line("Plus aucun feu : personne ne viendra. Bâtis un feu de camp.", "bad")];
    case "homeless":
      return [line(`${s.citizens.find((z) => z.id === e.id)?.name ?? "Un habitant"} n'a plus de lit : bâtis ou agrandis une maison.`, "bad")];
    case "citizenLeft":
      return [line(leftText(e.why), "bad")];
    case "gain":
      return [{ kind: "gain", item: e.item, n: e.n }];
    case "refused":
      return e.reason === "gesture_busy" ? [] : [line(e.text, "bad")];
    case "crafted":
      return [line(say(rules, "ui_crafted", { item: nameOf(rules, e.item) }), "good")];
    case "objectiveDone": {
      const o = rules.objectives.find((x) => x.id === e.id);
      if (!o) return [];
      // what was done, not how to do it: the first steps have a short title, the others are cut before how to do them
      const short = say(rules, `tuto_${o.id.replace(/^m_/, "")}`);
      return [{ kind: "cheer", text: short.startsWith("tuto_") ? o.text.split(" : ")[0] : short, title: "Fait !" }];
    }
    case "byproductNear":
      return [line(say(rules, "byproduct_near", { item: nameOf(rules, e.item) }), "bad")];
    case "townFounded": {
      const t = town(e.id);
      return t ? [line(say(rules, "town_left", { n: SETTLERS, name: t.name }), "good")] : [];
    }
    case "linked": {
      const l = s.links?.find((x) => x.id === e.id);
      return l ? [line(`Liaison créée : ${town(l.a)?.name ?? "le camp"} vers ${town(l.b)?.name ?? "le camp"} (${nameOf(rules, l.item)}).`, "good")] : [];
    }
    case "linkArrived":
      return [line(`Première livraison : ${e.n} × ${wordOf(rules, e.item)} arrivent ${e.to === 0 ? "au camp" : `à ${town(e.to)?.name ?? "la ville"}`}.`, "good")];
    case "townRank": {
      const t = town(e.id);
      return [...t ? [banner(`${t.name} : ${TOWN_RANKS[e.rank][0]}`, e.rank === 2 ? "Sa spécialité commence" : "Elle grandit")] : [], bell];
    }
    case "peopleSent":
      return [line(`${e.n} habitants partent à pied !`, "good")];
    case "villageGrew": {
      const v = rules.neighbours?.find((x) => x.id === e.id);
      return [...v ? [banner(`${v.name} : ${TOWN_RANKS[e.rank][0]}`, "Il t'envoie plus de choses")] : [], bell];
    }
    case "show":
      return [line(`Théâtre : ${e.n} pains offerts !`, "good")];
    case "feteAsked":
      return [banner("La ville veut une fête", "Ouvre café, kiosque, théâtre"), bell];
    case "chosen":
    case "leveled":
      return [bell];
    case "graded": {
      const who = s.citizens.find((z) => z.id === e.id);
      if (!who) return [];
      // the masters come all the time in a big town (messages/masters.ts)
      const said = e.grade < 2 ? gradesSaid(s) && `${who.name} est ${GRADE_NAMES[e.grade]} ! ${"★".repeat(e.grade + 1)}` : masterSaid(s, rules, who.name);
      return said ? [line(said, "good")] : [];
    }
    case "roadTraced": {
      const v = rules.neighbours?.find((x) => x.id === e.id);
      return v ? [line(`Chemin tracé vers ${v.name} (${e.tiles} cases).`, "good")] : [];
    }
    case "outpostGrew": {
      const v = rules.neighbours?.find((x) => x.id === e.id);
      return v ? [line(`${v.name} s'agrandit : ${SIZES[e.size - 1].toLowerCase()}.`, "good")] : [];
    }
    case "tradeBack": {
      const v = rules.neighbours?.find((x) => x.id === e.village), key = `${s.seed}:${e.village}`;
      if (!v || toldBack.has(key)) return [];
      toldBack.add(key);
      return [line(`Premier retour de ${v.name} : ${e.got.map((g) => `${g.n} × ${wordOf(rules, g.id)}`).join(", ")}.`, "good")];
    }
    case "villageGift":
      return [line(`Charrette : ${e.n} × ${wordOf(rules, e.item)}`, "good")];
    case "ageUp":
      return [line(rules.ages.find((a) => a.id === e.age)?.name ?? "", "good")];
    default:
      return [];
  }
}

/** The big moments of these events (moments.ts), each with its sound. */
export const momentsSaid = (events: readonly GameEvent[], s: GameState, rules: Rules): Said[] =>
  momentsOf(events, s, rules).flatMap((m): Said[] => [{ kind: "cheer", text: m.text, title: m.title, items: m.items, builds: m.builds }, { kind: "sound", name: "research" }]);
