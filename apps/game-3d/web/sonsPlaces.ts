/** The listening page: the ambience by hour and place, and the music by age, before and after. */
import { ambienceMix, type Place } from "../../../libs/web/gameUi/sound/ambience.ts";
import { arrange, type Piece } from "../../../libs/web/gameUi/sound/arrange.ts";
import { LOOP_NAMES } from "../../../libs/web/gameUi/sound/catalog.ts";
import { compose } from "../../../libs/web/gameUi/sound/compose.ts";
import { moodOf } from "../../../libs/web/gameUi/sound/moods.ts";
import { loopLevels } from "../../../libs/web/gameUi/sound/scene.ts";
import { NO_LIFE } from "../../../libs/web/gameUi/sound/wild.ts";
import { daylight } from "../../../libs/3d/look/daylight.ts";
import { $, bank, game, player, verdictButtons } from "./sonsShared.ts";

const value = (id: string) => Number($<HTMLInputElement>(id).value);
const night = () => daylight(value("hour"), 1.5).night;
const place = (): Place => ({ forest: value("forest"), water: value("water"), village: value("people"), height: value("height") });

/** The new ambience, as the game plays it, from the sliders. */
function apply(): void {
  $("hourShown").textContent = `${value("hour")} h`;
  const boat = $<HTMLSelectElement>("boat").value;
  game.setNight(night());
  game.setPlace(place());
  game.setLife({
    ...NO_LIFE, ...place(), people: value("people"), cattle: value("cattle"),
    boats: { ...NO_LIFE.boats, hull: boat ? 1 : 0, ...(boat && boat !== "hull" ? { [boat]: 0.8 } : {}) },
  });
  game.setMachines(value("fire") ? { campfire: value("fire") } : {});
}
for (const id of ["hour", "forest", "water", "people", "cattle", "fire", "height", "boat"]) $(id).oninput = apply;

$("after").onclick = () => {
  oldAmbience(false);
  game.unlock();
  game.setVolumes({ music: 0, ambience: 1, effects: 1, interface: 1 });
  apply();
  game.ambient(true);
};
/** The ambience of the first round: the weather's loops alone, steady. */
function oldAmbience(on: boolean): void {
  const levels = loopLevels(ambienceMix(place(), "clear", night()), 0, value("fire") ? { campfire: value("fire") } : {});
  for (const name of LOOP_NAMES) {
    const clip = bank.get(name);
    if (clip) player().loop(name, clip, "ambience", on ? levels[name] ?? 0 : 0);
  }
}
$("before").onclick = () => {
  game.ambient(false);
  oldAmbience(true);
};
$("silence").onclick = () => {
  game.ambient(false);
  oldAmbience(false);
  stopMusic();
};
$("ambienceVerdict").append(verdictButtons("ambiance"));

let timer: ReturnType<typeof setInterval> | undefined;
function stopMusic(): void {
  clearInterval(timer);
  player().stopMusic();
}

/** Plays a piece from its second bar of interest, note by note. */
function playPiece(piece: Piece): void {
  stopMusic();
  const synth = player(), start = synth.now() + 0.2 - value("from");
  let i = piece.notes.findIndex((n) => n.t >= value("from"));
  timer = setInterval(() => {
    while (i >= 0 && i < piece.notes.length && start + piece.notes[i].t < synth.now() + 0.2) synth.note(piece.notes[i], start + piece.notes[i++].t);
  }, 50);
  $("length").textContent = `${piece.length.toFixed(0)} s, ${piece.notes.length} notes`;
}

for (let age = 1; age <= 10; age++) {
  const row = document.createElement("tr");
  const cell = (v: string | HTMLElement) => row.insertCell().append(v);
  const button = (label: string, piece: () => Piece) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => playPiece(piece());
    return b;
  };
  cell(`Age ${age} (${moodOf(age).id})`);
  cell(button("Before", () => arrange(age)));
  cell(button("After, day", () => compose(age, false)));
  cell(button("After, night", () => compose(age, true)));
  cell(verdictButtons(`musique age ${age}`));
  $("music").append(row);
}
