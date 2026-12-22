/// <reference lib="dom" />
/**
 * Le fanion planté au coin nord-est d'un bâtiment : un petit mât et un rectangle de couleur.
 * Rouge : l'icône de l'objet qui manque est posée à côté. Aucun rond.
 * Les matières sont gardées : une par couleur et par objet.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { iconUrl } from "../../../libs/web/gameUi/icons.ts";
import { MOOD_COLOR, type Look } from "../../../libs/web/gameUi/status.ts";

const cache = new Map<string, THREE.SpriteMaterial>();
const INK = "#2a2118";

/** Taille du dessin (carré) et du sprite dans le monde, en cases : le drapeau fait ~13 × 18 px à 64 px par case. */
export const FLAG_SIZE = 0.55;

/** La matière d'un fanion (dessinée à la première demande). */
export function flagMaterial(look: Look): THREE.SpriteMaterial {
  const key = `${look.mood}|${look.item ?? ""}`;
  const known = cache.get(key);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  // le mât
  c.fillStyle = INK;
  c.fillRect(5, 4, 5, 58);
  // le drapeau : un rectangle de 24 × 32, contour sombre
  c.fillRect(10, 4, 28, 36);
  c.fillStyle = MOOD_COLOR[look.mood];
  c.fillRect(12, 6, 24, 32);
  // un chantier : une barre claire au milieu ; un blocage : un trait sombre
  c.fillStyle = "rgba(255,255,255,.55)";
  if (look.mood === "site") c.fillRect(12, 20, 24, 6);
  const texture = new THREE.CanvasTexture(canvas);
  if (look.item) {
    // l'icône de l'objet, dans un carré sombre à droite du drapeau
    c.fillStyle = INK;
    c.fillRect(40, 4, 22, 22);
    const img = new Image();
    img.onload = () => {
      c.drawImage(img, 41, 5, 20, 20);
      texture.needsUpdate = true;
    };
    img.src = iconUrl(look.item);
  }
  const mat = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
  cache.set(key, mat);
  return mat;
}
