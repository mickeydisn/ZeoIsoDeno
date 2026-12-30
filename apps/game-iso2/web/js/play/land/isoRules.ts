/** What this game changes in the rules of the land, where it is drawn another size. Pure. */
import { withHandHelp } from "../../../../../../libs/engine/game/work/handHelp.ts";
import { withLandings } from "../../../../../../libs/engine/game/water/landings.ts";
import { livelyRules } from "../../../../../../libs/engine/game/people/lively.ts";
import { shorterGame } from "../../../../../../libs/engine/game/day/pace.ts";
import type { IsoQuest, ObjectiveDef, Rules } from "../../../../../../libs/engine/game/types.ts";

/** `quest` put in the chain just after `after`; nothing when the rules have no such objective. */
function insert(objectives: ObjectiveDef[], { after, transport: _, ...quest }: IsoQuest): ObjectiveDef[] {
  return objectives.flatMap((o) => o.id !== after ? [o] : [{ ...o, next: quest.id }, { ...quest, ...(o.next ? { next: o.next } : {}) }]);
}

const land = (rules: Rules): Rules => {
  const transport = rules.settings.townTransport === true;
  const base = shorterGame(withHandHelp(livelyRules(rules)));
  // high bridges, canals, the viaduct and the water quests: iso-config/game-rules, `settings.isoGame`
  const { isoGame, ...settings } = withHandHelp(livelyRules(rules)).settings;
  const { quests = [], ...works } = isoGame ?? {};
  const wanted = transport ? quests : quests.filter((q) => !q.transport);
  return { ...base, objectives: wanted.reduce(insert, rules.objectives), unlocks: transport ? base.unlocks : base.unlocks.filter((u) => !u.effects.towns), planets: withLandings(rules).planets, settings: { ...settings, ...works } };
};

/** The words that differ on this screen: the path is chosen in its bar. */
export const isoRules = (rules: Rules): Rules => {
  const made = land(rules);
  return { ...made, texts: { ...made.texts, ui_path_switch: "Choisis le chemin dans la barre du bas" } };
};
