/** What the parts of the listening page share: the sounds, the player, and the list of what is kept or refused. */
import { makeSynth, type Synth } from "../../../libs/web/gameUi/sound/engine.ts";
import { MASTER_CEILING, Sound } from "../../../libs/web/gameUi/sound/player.ts";

export const soundsUrl = "/game-3d/api/sounds";
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const db = (v: number) => (20 * Math.log10(v || 1e-9)).toFixed(1);

let synth: Synth | null = null;
/** Made on the first click: browsers refuse sound before it. */
export function player(): Synth {
  if (!synth) {
    synth = makeSynth(new AudioContext());
    synth.volumes({ music: 1, ambience: 1, effects: 1, interface: 1 }, MASTER_CEILING);
  }
  return synth;
}

/** The game's own sound player, on the page's synth (the places use it). */
export const game = new Sound(player);
export const bank = game.bank;

const verdicts = new Map<string, string>();
/** "je garde / je refuse": writes the list at the bottom of the page. */
export function verdictButtons(name: string): HTMLElement {
  const box = document.createElement("span");
  const buttons = ["je garde", "je refuse"].map((v) => {
    const b = document.createElement("button");
    b.textContent = v;
    b.onclick = () => {
      verdicts.set(name, v);
      buttons.forEach((o) => o.classList.toggle("on", o === b));
      $<HTMLTextAreaElement>("verdicts").value = [...verdicts].map(([n, w]) => `${w} : ${n}`).join("\n");
    };
    return b;
  });
  box.append(...buttons);
  return box;
}
