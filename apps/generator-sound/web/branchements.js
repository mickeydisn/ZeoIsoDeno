/* =====================================================================
   BRANCHEMENTS — les fichiers mis dans le paquet pour les jeux.
   ===================================================================== */
globalThis.BRANCHEMENTS = {
  /** Les évènements du jeu ZeoIso et le son qui va avec. */
  evenements: { pickup: "ramasser", chop: "couper-bois", place: "poser-batiment", demolish: "demolir", click: "clic", research: "decouverte", alert: "alerte", workshop: "atelier", ambient: "vent-plaine" },

  godot: `# Sons.gd : à mettre dans res://sons/ puis dans Projet > Paramètres > Globales, sous le nom Sons.
# Ensuite, partout dans le jeu :
#   Sons.jouer("couper-bois")            un coup, variante au hasard
#   var feu = Sons.jouer("feu-camp")     une boucle ; feu.queue_free() pour l'arrêter
#   Sons.jouer_a("foreuse", position)    un son placé dans le monde 2D
extends Node

const DOSSIER := "res://sons/"
var _sons := {}
var _flux := {}

func _ready() -> void:
	var texte := FileAccess.get_file_as_string(DOSSIER + "sons.json")
	var lu = JSON.parse_string(texte)
	if lu == null:
		push_warning("sons.json est introuvable ou abîmé")
		return
	_sons = lu["sons"]

func existe(id: String) -> bool:
	return _sons.has(id)

func jouer(id: String, volume_db := 0.0) -> AudioStreamPlayer:
	var lecteur := AudioStreamPlayer.new()
	_preparer(lecteur, id, volume_db)
	return lecteur

func jouer_a(id: String, position: Vector2, volume_db := 0.0) -> AudioStreamPlayer2D:
	var lecteur := AudioStreamPlayer2D.new()
	lecteur.position = position
	_preparer(lecteur, id, volume_db)
	return lecteur

func _preparer(lecteur, id: String, volume_db: float) -> void:
	add_child(lecteur)
	if not _sons.has(id):
		push_warning("son inconnu : " + id)
		lecteur.queue_free()
		return
	var son: Dictionary = _sons[id]
	var fichier: String = son["fichiers"].pick_random()
	if not _flux.has(fichier):
		var flux = load(DOSSIER + fichier)
		if flux is AudioStreamWAV and son["boucle"]:
			flux.loop_mode = AudioStreamWAV.LOOP_FORWARD
			flux.loop_begin = 0
			flux.loop_end = int(son["echantillons"])
		_flux[fichier] = flux
	lecteur.stream = _flux[fichier]
	lecteur.volume_db = volume_db
	if not son["boucle"]:
		lecteur.pitch_scale = randf_range(0.96, 1.04)
		lecteur.finished.connect(lecteur.queue_free)
	lecteur.play()
`,

  zeoiso: `/// <reference lib="dom" />
/**
 * The sounds made in the Atelier de sons, behind the game's own \`Synth\` interface.
 * Nothing else in the game changes: in libs/web/gameUi/sound/sound.ts, the last lines become
 *     export const sound = new Sound(() => atelierSynth("/sons/"));
 * A sound that is missing or not loaded yet falls back to the built-in recipe.
 */
import { RECIPES, type Synth, type Tone, webSynth } from "./sound.ts";

interface Pack {
  evenements: Record<string, string>;
  sons: Record<string, { fichiers: string[]; boucle: boolean }>;
}

export function atelierSynth(base: string): Synth | null {
  const plain = webSynth();
  if (!plain) return null;
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const loaded = new Map<string, AudioBuffer[]>();
  let air: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  let wanted = 0;

  const ambient = (gain: number) => {
    wanted = gain;
    const buffers = loaded.get("ambient");
    if (!buffers) return plain.ambient(gain);
    plain.ambient(0);
    air?.src.stop();
    air = null;
    if (gain <= 0) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buffers[0];
    src.loop = true;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(Math.min(1, gain * 6), ctx.currentTime + 2);
    src.connect(g).connect(out);
    src.start();
    air = { src, gain: g };
  };

  const load = async () => {
    const pack = await (await fetch(base + "sons.json")).json() as Pack;
    for (const [event, id] of Object.entries(pack.evenements)) {
      const files = pack.sons[id]?.fichiers ?? [];
      const buffers = await Promise.all(files.map(async (f) => ctx.decodeAudioData(await (await fetch(base + f)).arrayBuffer())));
      if (buffers.length) loaded.set(event, buffers);
    }
    if (wanted > 0) ambient(wanted);
  };
  load().catch((e) => console.warn("Atelier de sons: built-in sounds kept", e));
  document.addEventListener("visibilitychange", () => void (document.hidden ? ctx.suspend() : ctx.resume()));

  return {
    play(tones: readonly Tone[], gain: number, done: () => void) {
      const event = Object.entries(RECIPES).find(([, r]) => r === tones)?.[0] ?? "";
      const buffers = loaded.get(event);
      if (!buffers) return plain.play(tones, gain, done);
      void ctx.resume();
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buffers[Math.floor(Math.random() * buffers.length)];
      src.playbackRate.value = 0.96 + Math.random() * 0.08;
      g.gain.value = gain;
      src.connect(g).connect(out);
      src.onended = () => {
        g.disconnect();
        done();
      };
      src.start();
    },
    ambient,
    master(volume: number) {
      out.gain.value = volume;
      plain.master(volume);
    },
  };
}
`,

  lisezmoi: `PAQUET DE SONS

sons/            les fichiers .wav et leur liste, sons.json
sons/Sons.gd     pour Godot (jeu Silex et Étoiles)
zeoiso-sons.ts   pour le jeu ZeoIso (à montrer à papa avant)

GODOT
1. Copie le dossier sons dans ton projet.
2. Projet > Paramètres > Globales : ajoute res://sons/Sons.gd sous le nom Sons.
3. Dans ton code : Sons.jouer("couper-bois")

ZEOISO
Tout est expliqué en haut de zeoiso-sons.ts : un fichier à ajouter, une ligne à changer.
`,
};
