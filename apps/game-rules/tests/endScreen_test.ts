/** The end screen on real towns: the games the robot kept give the figures and the timelapse. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { filmOf } from "../../../libs/web/gameUi/launch/endScreen.ts";
import { figureLines } from "../../../libs/web/gameUi/launch/launchData.ts";
import { figuresOf } from "@iso-engine/game/ending.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse } from "@iso-engine/game/save.ts";
import { keptGames, recall } from "../tools/robot/checkpoints.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("end screen: each kept game gives real figures and a timelapse of the town", () => {
  for (const name of keptGames()) {
    const s = parse(recall(rules, name).save).state!;
    const f = figuresOf(s, rules), film = filmOf(s);
    console.log(name, f.people, "people", f.buildings, "buildings", film.length, "pictures", JSON.stringify(figureLines(f, 1, rules)));
    assert(f.people > 0 && f.buildings > 0 && f.made > 0 && f.time > 0, name);
    assert(film.length >= 1, name); // one picture per game day: a young town has few
    assertEquals(film.at(-1)!.builds.length, s.placed.filter((p) => p.built).length);
  }
});
