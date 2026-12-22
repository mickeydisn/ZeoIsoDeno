/** Small textures painted in a canvas for the objects the pack does not have: bark, cut wood, rough cloth, fur, stone. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The same speckles every time. */
function dice(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

type Paint = (ctx: CanvasRenderingContext2D, random: () => number) => void;

/** Painted on 512 pixels; the paints below are written for a square of 128. */
function texture(base: string, paint: Paint): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!, random = dice(11);
  ctx.scale(4, 4);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  paint(ctx, random);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = random() < 0.65 ? "rgba(0,0,0,0.14)" : "rgba(255,235,200,0.07)";
    ctx.fillRect(random() * 128, random() * 128, 0.7, 0.7);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Soft stains and worn patches, then creases: leather and rough cloth. */
const worn = (dark: string, light: string, creases: number): Paint => (ctx, random) => {
  for (let i = 0; i < 45; i++) {
    const x = random() * 128, y = random() * 128, r = 3 + random() * 16;
    const fade = ctx.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, random() < 0.6 ? dark : light);
    fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.lineWidth = 0.6;
  for (let i = 0; i < creases; i++) {
    const x = random() * 128, y = random() * 128;
    ctx.strokeStyle = random() < 0.65 ? "rgba(12,7,3,0.5)" : "rgba(220,190,150,0.22)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + random() * 10 - 5, y + 6, x + random() * 8 - 4, y + 8 + random() * 14);
    ctx.stroke();
  }
};

/** Leather straps wound round, one over the other. */
const wound: Paint = (ctx, random) => {
  for (let y = -40; y < 160; y += 13) {
    ctx.strokeStyle = "rgba(10,6,2,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y + random() * 3);
    ctx.lineTo(128, y + 26 + random() * 3);
    ctx.stroke();
    ctx.strokeStyle = "rgba(215,175,125,0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(128, y + 29);
    ctx.stroke();
  }
};

const rings: Paint = (ctx, random) => {
  for (let r = 6; r < 56; r += 5 + random() * 3) {
    ctx.strokeStyle = "rgba(110,72,36,0.6)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = random() * 6.3;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55);
    ctx.stroke();
  }
  ctx.strokeStyle = "#35230f";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(64, 64, 61, 0, Math.PI * 2);
  ctx.stroke();
};

/** Deep wandering cracks and fine fibres along the trunk. */
const bark: Paint = (ctx, random) => {
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 260; i++) {
    const x = random() * 128, y = random() * 148 - 20;
    ctx.strokeStyle = ["#43352a", "#6e5c48", "#35291f", "#857058"][Math.floor(random() * 4)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + random() * 4 - 2, y + 8 + random() * 26);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    let x = i * 8 + random() * 5;
    ctx.beginPath();
    ctx.moveTo(x, -4);
    for (let y = 6; y < 140; y += 10) ctx.lineTo(x += random() * 5 - 2.5, y);
    ctx.strokeStyle = "#261a10";
    ctx.lineWidth = 0.8 + random() * 2;
    ctx.stroke();
  }
};

/** Seams sewn down the cloth, on top of the wear. */
const sewn = (paint: Paint): Paint => (ctx, random) => {
  paint(ctx, random);
  for (const x of [30]) {
    ctx.fillStyle = "rgba(25,16,9,0.45)";
    ctx.fillRect(x, 0, 1.6, 128);
    ctx.fillStyle = "rgba(225,200,160,0.3)";
    for (let y = 0; y < 128; y += 6) ctx.fillRect(x - 2, y, 5.6, 1.2);
  }
};

export function makeGrains() {
  const mat = (map: THREE.Texture) => new THREE.MeshPhongMaterial({ map, shininess: 2, specular: 0x030303, side: THREE.DoubleSide });
  const dark = "rgba(30,20,10,0.25)", light = "rgba(200,172,135,0.22)";
  return {
    bark: mat(texture("#5a4838", bark)),
    cut: mat(texture("#cfa874", rings)),
    stub: mat(texture("#9c7a50", rings)),
    wood: mat(texture("#5e442a", worn(dark, light, 90))),
    leather: mat(texture("#5e442f", worn(dark, light, 90))),
    tunic: mat(texture("#66523e", sewn(worn(dark, light, 130)))),
    trousers: mat(texture("#5c4c3c", worn(dark, light, 90))),
    rope: mat(texture("#a58c62", worn(dark, light, 160))),
    cloth: mat(texture("#d8d2c6", worn("rgba(60,50,40,0.22)", "rgba(255,250,240,0.3)", 120))),
    red: mat(texture("#784238", worn("rgba(40,16,10,0.35)", "rgba(180,130,105,0.25)", 45))),
    wrap: mat(texture("#a89478", wound)),
    straps: mat(texture("#6e5038", wound)),
    fur: mat(texture("#a8947a", worn("rgba(45,30,18,0.5)", "rgba(225,208,180,0.5)", 420))),
    steel: new THREE.MeshPhongMaterial({ color: 0x42454a, shininess: 40, specular: 0x333333 }),
    edge: new THREE.MeshPhongMaterial({ color: 0xa8b0ba, emissive: 0x181c20, shininess: 60, specular: 0x555555 }),
  };
}
export type Grains = ReturnType<typeof makeGrains>;
