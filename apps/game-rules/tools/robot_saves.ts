/**
 * The games of the robot as saves of the player: one for the end of each age, in iso-saves/iso2, to be loaded from the
 * menus of the game or from Game World. They are made from the kept games (tests/checkpoints), whose "age N + 1" is
 * the end of age N. Run it again after `age_run.ts <age> 1500 keep`: a save is written over under its own name.
 *
 *   deno run -A apps/game-rules/tools/robot_saves.ts
 */
import { ISO2_MAP } from "../../../libs/web/saves/browserIso2.ts";
import { SaveStore } from "../../../libs/server/saves/store.ts";
import { recall } from "./robot/checkpoints.ts";
import { LAND, playRules } from "../../../libs/server/play/playRules.ts";

export const robotSaveName = (age: number) => `Robot - fin de l'âge ${age}`;

/** The save of the player's game made of a game of the robot: it is played on the same land, under the land's name. */
export function robotSave(text: string, code = LAND) {
  const save = JSON.parse(text), id = `${ISO2_MAP}-${code}`;
  save.world = { ...save.world, id };
  return { land: { id, map: ISO2_MAP, code }, content: { save } };
}

if (import.meta.main) {
  const rules = await playRules(), store = new SaveStore(new URL("../../../iso-saves", import.meta.url).pathname);
  const { saves } = await store.list();
  for (let age = 1; age <= 6; age++) {
    const name = robotSaveName(age), input = { ...robotSave(recall(rules, `age${age + 1}`).save), name }, old = saves.find((s) => s.game === "iso2" && s.name === name);
    const meta = old ? await store.update("iso2", old.id, { ...input, overwrite: true, base: old.hash }) : await store.create("iso2", input);
    console.log(`${meta.file}: ${JSON.stringify(meta.facts)}, ${Math.round(meta.size / 1000)} kB`);
  }
}
