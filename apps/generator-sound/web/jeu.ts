/// <reference lib="dom" />
/**
 * The sounds of the game in the Workshop: read from iso-config/game-sounds, shown in the tab Sons (categories
 * "Instruments" and "Dans le jeu"), and written back there by "Mettre dans le jeu". The game reads the same files.
 */
import { configClient } from "../../../libs/web/configClient.ts";
import { isPiece, type Morceau } from "../../../libs/web/gameUi/sound/music/piece.ts";

interface SoundOfGame {
  id: string;
  fichier: string;
  cat: string;
  recette: Record<string, unknown>;
  avant?: Record<string, unknown>;
}
/** What the plain script of the page (ecran.js) gives to this one. */
export interface Screen {
  onglet(): string;
  dire(text: string): void;
  arreter(): void;
  ouvrir(id: string): void;
  sonsDuJeu(list: SoundOfGame[], save: (file: string, recipe: Record<string, unknown>) => Promise<void>): void;
}
export const screen = (): Screen => (globalThis as unknown as { EcranSons: Screen }).EcranSons;

type File = { recipe?: Record<string, unknown>; before?: Record<string, unknown> };

export class GameFiles {
  readonly files: Record<string, unknown> = {};
  private revs = new Map<string, string>();
  /** An instrument was saved: its notes must be computed again. */
  onInstrument: (name: string) => void = () => {};

  async load(): Promise<void> {
    const { entries } = await configClient.list("game-sounds");
    const sounds: SoundOfGame[] = [];
    for (const e of entries) {
      this.files[e.name] = e.value;
      this.revs.set(e.name, e.rev);
      const f = e.value as File;
      if (f.recipe) sounds.push({ id: soundId(e.name), fichier: e.name, cat: e.name.startsWith("ins-") ? "Instruments" : "Dans le jeu", recette: f.recipe, avant: f.before });
    }
    screen().sonsDuJeu(sounds, (name, recipe) => this.saveSound(name, recipe));
  }

  get pieces(): [string, Morceau][] {
    return Object.entries(this.files).filter((e): e is [string, Morceau] => isPiece(e[1]));
  }

  /** Names and titles of the instruments. */
  get instruments(): [string, string][] {
    return Object.entries(this.files).filter(([n]) => n.startsWith("ins-")).map(([n, f]) => [n, String((f as File).recipe?.nom ?? n)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]));
  }

  /** Writes a file. A file changed elsewhere since it was read is refused by the server. */
  async save(name: string, value: unknown): Promise<void> {
    const rev = this.revs.get(name), { entry } = await configClient.put("game-sounds", name, value, rev ? { expect: rev } : { create: true });
    this.files[name] = entry.value;
    this.revs.set(name, entry.rev);
  }

  private async saveSound(name: string, recipe: Record<string, unknown>): Promise<void> {
    const file = this.files[name] as File, old = file.recipe ?? {};
    await this.save(name, { ...file, recipe: { ...recipe, id: old.id, cat: old.cat } });
    this.onInstrument(name);
  }
}

/** The sounds of the library of the page keep their own names: those of the game get a prefix. */
export const soundId = (file: string): string => `jeu-${file}`;
