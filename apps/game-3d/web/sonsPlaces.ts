/** The listening page: the ambience by hour and place, and the music by age, before and after. */
import { ambienceMix, type Place } from "../../../libs/web/gameUi/sound/ambience.ts";
import { arrange, type Piece } from "../../../libs/web/gameUi/sound/arrange.ts";
import { type Clip, renderBefore } from "../../../libs/web/gameUi/sound/render.ts";
import { isPiece, type Morceau, piecesFor, planOf } from "../../../libs/web/gameUi/sound/piece.ts";
import { asksOf } from "../../../libs/web/gameUi/sound/tones.ts";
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
const oldLoops = new Map<string, Clip | null>();
/** The ambience of the first round: the weather's loops alone, steady, with the sounds of before. */
function oldAmbience(on: boolean): void {
  const levels = loopLevels(ambienceMix(place(), "clear", night()), 0, value("fire") ? { campfire: value("fire") } : {});
  for (const name of LOOP_NAMES) {
    if (on && levels[name] && !oldLoops.has(name)) oldLoops.set(name, renderBefore(bank.files[name]));
    const clip = oldLoops.get(name);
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
  turn++;
  clearInterval(timer);
  player().stopMusic();
}

let turn = 0;
/** A piece of the Sound Workshop, as the game plays it. */
async function playNew(age: number, moment: Morceau["moment"]): Promise<void> {
  stopMusic();
  const mine = turn, p = piecesFor(Object.values(bank.files).filter(isPiece) as Morceau[], age, moment)[0], synth = player();
  if (!p) return;
  $("length").textContent = `${p.nom}: rendering...`;
  const plan = planOf(p), tones = await bank.tones(asksOf(plan, bank.files, synth.rate ?? 44100));
  if (mine !== turn) return;
  synth.piece!(plan, tones, bank.files, stopMusic);
  timer = setInterval(() => synth.pieceTick!(), 250);
  $("length").textContent = `${p.nom}, ${plan.length.toFixed(0)} s`;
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
  for (const [label, moment] of [["New, day", "jour"], ["New, night", "nuit"], ["New, rain", "pluie"]] as const) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => void playNew(age, moment);
    cell(b);
  }
  cell(button("Before, day", () => compose(age, false)));
  cell(button("Before, night", () => compose(age, true)));
  cell(button("First round", () => arrange(age)));
  cell(verdictButtons(`musique age ${age}`));
  $("music").append(row);
}
