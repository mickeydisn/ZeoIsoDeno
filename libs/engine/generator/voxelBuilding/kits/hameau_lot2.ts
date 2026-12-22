/**
 * Les pièces du kit « hameau » pour le lot de règles suivant : four à briques 2×2, métier à tisser 3×3,
 * fosse à goudron 2×2, glaisière 3×3, poste de cueillette du lin 2×2, résinier 2×2.
 * Mêmes conventions que hameau.ts (repère, emprise, `fill` = tas de sortie).
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree } from "../types.ts";
import { bundle, ground, rock, rod } from "./camp.ts";
import { barrel, barrow, board, box, cyl, gable, heap, moved, pad, post, smoke, trunk, turned, type Rng } from "./hameau_outils.ts";

type Piece = (p: ParamTree, rng: Rng, hr: Rng, fill: number, v: number) => Primitive[];

/** Four à briques : dôme de briques à bouche noire et braise, cheminée, briques cuites en pile, briques crues qui sèchent, bûches. 2 × 2. */
const fourBriques: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earthDark", 0.97, 1, 1, 201)];
  const cx = -0.05, cy = -0.05;
  out.push({ shape: "lathe", sides: 12, role: "brick", pos: [cx, cy, 0], profile: [[0.56, 0], [0.56, 0.2], [0.5, 0.42], [0.38, 0.6], [0.2, 0.72], [0.0, 0.76]] });
  for (const [z, r] of [[0.12, 0.575], [0.34, 0.54], [0.55, 0.43]]) out.push(cyl("brickB", r, 0.045, cx, cy, z, 12));
  // la cheminée et la bouche d'alimentation
  out.push(cyl("brickPale", 0.12, 0.38, cx, cy + 0.05, 0.62, 8, 0.09), cyl("ember", 0.08, 0.02, cx, cy + 0.05, 1.0, 8));
  out.push(cyl("fire", 0.06, 0.22, cx, cy + 0.05, 1.0, 6, 0.004), cyl("flame", 0.035, 0.15, cx + 0.02, cy + 0.05, 1.0, 5, 0.003));
  out.push(...smoke(cx + 0.03, cy + 0.05, 1.3, 3, rng, 0.09));
  out.push(box("dark", 0.3, 0.16, 0.3, cx, cy - 0.53, 0.04), box("brickPale", 0.42, 0.08, 0.06, cx, cy - 0.52, 0.34), box("ember", 0.2, 0.02, 0.1, cx, cy - 0.62, 0.08));
  out.push(cyl("ash", 0.17, 0.02, cx, cy - 0.72, 0.0, 10), cyl("ember", 0.09, 0.03, cx, cy - 0.72, 0.02, 8), cyl("fire", 0.07, 0.2, cx, cy - 0.72, 0.04, 6, 0.005));
  // les bûches du foyer, à l'ouest
  [[-0.7, 0.2, 0.07], [-0.7, 0.38, 0.07], [-0.7, 0.29, 0.2]].forEach(([x, y, z]) => out.push(...trunk([x - 0.2, y, z], [x + 0.22, y + (rng() - 0.5) * 0.04, z], 0.08, "log", "logCut", 6)));
  // les briques cuites : la pile de sortie, au sud-est (3 colonnes sur 2 rangs, 5 couches)
  const n = Math.ceil(fill * 12);
  for (let i = 0; i < 12; i++) {
    const layer = Math.floor(i / 4), k = i % 4, x = 0.42 + (k % 2) * 0.24, y = 0.33 + Math.floor(k / 2) * 0.42, j = (hr() - 0.5) * 0.03;
    if (i < n) out.push(box(i % 3 ? "brick" : "brickB", 0.22, 0.42, 0.075, x + j, y, layer * 0.08, layer % 2 ? 0.0 : 0.0), box("brickPale", 0.18, 0.38, 0.01, x + j, y, layer * 0.08 + 0.075));
  }
  // les briques crues, claires, qui sèchent au sud-ouest
  for (let i = 0; i < 6; i++) out.push(box("clayPale", 0.2, 0.1, 0.05, -0.85 + 0.23 * (i % 3), 0.75 + 0.18 * Math.floor(i / 3), 0, (rng() - 0.5) * 0.1));
  return out;
};

/** Métier à tisser : métier à plat (chaîne tendue, tissu à moitié fait, lisses), auvent de chaume, paniers de laine, rouleaux de tissu. 3 × 3. */
const metierTisser: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 202)];
  // le cadre : deux ensouples, quatre piquets, les fils de chaîne
  const x0 = -1.35, x1 = 0.35, y0 = -0.15, y1 = 1.05;
  out.push(box("woodDark", x1 - x0 + 0.2, 0.09, 0.09, (x0 + x1) / 2, y0, 0.1), box("woodDark", x1 - x0 + 0.2, 0.09, 0.09, (x0 + x1) / 2, y1, 0.1));
  for (const [x, y] of [[x0 - 0.05, y0], [x1 + 0.05, y0], [x0 - 0.05, y1], [x1 + 0.05, y1]]) out.push(post(x, y, 0.28, 0.045, "log"));
  const warp = 14, woven = 0.52;
  for (let i = 0; i < warp; i++) out.push(box(i % 2 ? "linen" : "linenB", 0.014, y1 - y0, 0.014, x0 + 0.04 + (i * (x1 - x0 - 0.08)) / (warp - 1), (y0 + y1) / 2, 0.15));
  // le tissu déjà fait : bandes de couleurs naturelles, du côté sud
  const done = (y1 - y0) * woven, cloth = ["wool", "woolDark", "flaxB", "wool", "linenB"];
  for (let k = 0; k < 5; k++) out.push(box(cloth[k], x1 - x0 - 0.04, done / 5 + 0.005, 0.03, (x0 + x1) / 2, y1 - done + (k + 0.5) * (done / 5), 0.14));
  out.push(rod([x0 + 0.1, y0 + 0.55, 0.2], [x1 - 0.1, y0 + 0.55, 0.2], 0.022, 0.022, "polePale", 5), rod([x0 + 0.1, y0 + 0.4, 0.17], [x1 - 0.1, y0 + 0.4, 0.17], 0.015, 0.015, "pole", 5));
  out.push(rod([x0 + 0.2, y1 - done - 0.04, 0.2], [x0 + 0.75, y1 - done - 0.04, 0.2], 0.018, 0.018, "polePale", 5)); // la navette
  // l'auvent de chaume au nord, ouvert, et les paniers de laine dessous
  for (const [x, y] of [[-1.4, -1.42], [0.2, -1.42], [-1.4, -0.72], [0.2, -0.72]]) out.push(post(x, y, 0.62, 0.05, "log"));
  out.push(...gable("thatch", "thatchB", "thatchB", -0.6, -1.07, 0.58, 1.65, 0.85, 0.32, 4));
  // la laine, les fuseaux, la marmite de teinture : à l'est
  for (let i = 0; i < 3; i++) out.push(...[cyl("wicker", 0.14, 0.2, 0.95 + 0.0, -1.0 + i * 0.4, 0, 9, 0.18), rock("wool", 0.95, -1.0 + i * 0.4, 0.2, 0.17, 0.17, 0.1, rng, 0.2, 0)]);
  out.push(cyl("clay", 0.18, 0.22, 0.95, 0.38, 0, 10, 0.21), cyl("clayWetB", 0.17, 0.02, 0.95, 0.38, 0.2, 10), cyl("ash", 0.28, 0.02, 0.95, 0.38, -0.0, 8));
  out.push(rod([0.62, 0.8, 0.0], [0.75, 0.72, 0.45], 0.012, 0.012, "polePale", 4), cyl("stoneDark", 0.05, 0.03, 0.74, 0.72, 0.28, 8));
  // les rouleaux de tissu : le tas de sortie (au sud-est)
  const n = Math.ceil(fill * 6);
  const slots: [number, number, number][] = [[0.85, 1.1, 0.0], [0.85, 0.9, 0.0], [0.85, 1.3, 0.0], [0.85, 1.0, 0.17], [0.85, 1.2, 0.17], [0.85, 1.1, 0.33]];
  slots.forEach(([x, y, z], i) => {
    const r = hr();
    if (i < n) out.push(...[trunk([x - 0.34, y, z + 0.09], [x + 0.34 + r * 0.04, y, z + 0.09], 0.095, i % 2 ? "linen" : "wool", "linenB", 8, 2)].flat());
  });
  // la pierre des poids tendeurs, éparse au sol
  for (let i = 0; i < 4; i++) out.push(rock("stoneDark", -1.3 + i * 0.4, 1.3, 0.05, 0.08, 0.08, 0.05, rng, 0.2, 0));
  return out;
};

/** Fosse à goudron : cuvette noire cerclée de pierres, tas de billots, rigole de planches jusqu'au tonneau, petit feu, fumée. 2 × 2. */
const fosseGoudron: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earthDark", 0.97, 1, 1, 203)];
  const cx = -0.2, cy = -0.15;
  out.push(...ground("spoil", 0.62, 1, 0.92, 207, 0.92));
  for (let i = 0; i < 11; i++) {
    const t = (i / 11) * Math.PI * 2, k = 0.09 + 0.03 * rng();
    out.push(rock(i % 2 ? "stone" : "stoneDark", cx + 0.56 * Math.cos(t), cy + 0.5 * Math.sin(t), k * 0.5 + 0.02, k * 1.2, k, k * 0.8, rng, 0.15));
  }
  out.push({ shape: "frustum", r0: 0.44, r1: 0.44, h: 0.03, sides: 16, role: "tar", pos: [cx, cy, 0.04], scale: [1, 0.92, 1] });
  out.push({ shape: "frustum", r0: 0.17, r1: 0.17, h: 0.01, sides: 10, role: "tarHi", pos: [cx - 0.12, cy - 0.1, 0.075], scale: [1.4, 0.6, 1], rot: [0, 0, 0.5] });
  // les billots résineux, empilés au nord-ouest (en couches croisées)
  [[-0.6, 0.62, 0.07, 3], [-0.6, 0.8, 0.2, 2]].forEach(([x, y, z, n]) => {
    for (let i = 0; i < n; i++) out.push(...trunk([x - 0.27, y + (i - (n - 1) / 2) * 0.17, z], [x + 0.27, y + (i - (n - 1) / 2) * 0.17, z], 0.075, i % 2 ? "log" : "logB", "logCut", 6));
  });
  // la rigole de planches qui mène au tonneau, au sud-est
  for (let i = 0; i < 4; i++) out.push(box("plankB", 0.26, 0.18, 0.03, 0.15 + i * 0.17, 0.12 + i * 0.1, 0.05 + 0.0, 0.5), box("tar", 0.22, 0.07, 0.01, 0.15 + i * 0.17, 0.12 + i * 0.1, 0.081, 0.5));
  out.push(...barrel(0.66, 0.6, 0.45, 0.18), cyl("tar", 0.13, 0.015, 0.66, 0.6, 0.44, 10));
  // les pots de goudron (le tas de sortie)
  const n = Math.ceil(fill * 4);
  for (let i = 0; i < 4; i++) {
    const j = hr();
    if (i < n) out.push(cyl("clay", 0.1, 0.16, -0.25 + i * 0.22, 0.82 + j * 0.02, 0, 9, 0.13), cyl("tar", 0.09, 0.012, -0.25 + i * 0.22, 0.82 + j * 0.02, 0.16, 9));
  }
  // le petit feu qui entretient la chaleur, et sa fumée
  out.push(cyl("ash", 0.17, 0.02, 0.62, -0.7, 0, 9), cyl("ember", 0.09, 0.03, 0.62, -0.7, 0.02, 8), cyl("fire", 0.07, 0.22, 0.62, -0.7, 0.04, 6, 0.005), cyl("flame", 0.04, 0.15, 0.64, -0.7, 0.04, 5, 0.003));
  out.push(...smoke(0.65, -0.72, 0.5, 3, rng, 0.1));
  for (let i = 0; i < 6; i++) out.push(rock("sawdust", -0.85 + rng() * 1.6, 0.3 + rng() * 0.7, 0.01, 0.05, 0.035, 0.012, rng, 0.2, 0));
  return out;
};

/** Glaisière : cuvette d'argile orangée entourée de déblais, flaque, briques d'argile qui sèchent, brouette, pelle, planches. 3 × 3. */
const glaisiere: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earthDark", 1.44, 1, 1, 204)];
  const cx = -0.3, cy = -0.35;
  // la fosse : un rebord de terre en blobs, l'argile mouillée au fond, une flaque
  out.push({ ...pad("clayWet", 0.82, 1, 0.82, 0.03, 0.0, 18), pos: [cx, cy, 0.0] });
  out.push({ ...pad("clayWetB", 0.62, 1, 0.78, 0.02, 0.03, 16), pos: [cx + 0.1, cy + 0.04, 0.03] }, { ...pad("water", 0.3, 1.2, 0.6, 0.012, 0.05, 12), pos: [cx - 0.25, cy + 0.12, 0.05] });
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2, k = 0.14 + 0.05 * rng();
    out.push(rock(i % 3 ? "spoil" : "earth", cx + 0.88 * Math.cos(t), cy + 0.74 * Math.sin(t), k * 0.45, k * 1.3, k, k * 0.7, rng, 0.2, 0));
  }
  // les rangs de briques d'argile qui sèchent, à l'est
  const n = Math.ceil(fill * 12);
  for (let i = 0; i < 12; i++) {
    const c = i % 3, r = Math.floor(i / 3), j = hr() * 0.03;
    if (i < n) out.push(box(i % 2 ? "clayWet" : "clayWetB", 0.3, 0.2, 0.1, 0.62 + c * 0.34, -0.7 + r * 0.3 + j, 0, (hr() - 0.5) * 0.1));
  }
  // la brouette chargée d'argile, le long de planches posées en passerelle
  for (let i = 0; i < 4; i++) out.push(board("plankB", -0.1 + i * 0.4, 0.85, 0.01, 0.4, 0.28, 0.0, 0.04));
  out.push(...moved(turned(barrow(rng, ["clayWet", "clayWetB"], 6), 0.0), -0.05, 0.85, 0.045));
  // la pelle et la pioche, appuyées sur une pierre ; seaux d'eau
  out.push(rod([-1.3, 0.6, 0], [-1.15, 0.5, 0.75], 0.02, 0.018, "polePale", 5), box("steel", 0.14, 0.04, 0.17, -1.15, 0.5, 0.7), rock("stone", -1.35, 0.62, 0.0, 0.14, 0.12, 0.1, rng, 0.2, 0));
  out.push(...barrel(1.1, 1.0, 0.3, 0.14), cyl("water", 0.12, 0.012, 1.1, 1.0, 0.29, 9));
  out.push(...heap(["stone", "stoneDark"], -1.0, 1.1, 0.3, 0.2, 5, 0.1, 0.1, rng));
  return out;
};

/** Poste de cueillette du lin : un carré de lin EN FLEURS (rangs bleu ciel), bac de rouissage plein d'eau, deux moyettes de lin sec, claie, bottes liées, planche à teiller. 2 × 2. */
const cueilleurLin: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 0.97, 1, 1, 206)];
  // le champ de lin fleuri, au nord-est : sol labouré, quatre rangs de tiges vertes, de grosses fleurs bleues bien visibles
  out.push(box("earthDark", 0.96, 0.92, 0.03, 0.46, -0.52, 0));
  for (let i = 0; i < 4; i++) {
    const y = -0.84 + i * 0.22;
    out.push(box(i % 2 ? "flaxLeaf" : "flaxLeafB", 0.86, 0.1, 0.3, 0.46, y, 0.02, (rng() - 0.5) * 0.03));
    for (let k = 0; k < 7; k++) out.push({ shape: "frustum", r0: 0.075, r1: 0.06, h: 0.045, sides: 6, role: (i + k) % 2 ? "flaxBlue" : "flaxBlueB", pos: [0.08 + k * 0.125 + (rng() - 0.5) * 0.03, y + (rng() - 0.5) * 0.04, 0.3 + 0.03 * rng()] });
  }
  // le bac de rouissage : quatre planches, l'eau, des bottes qui trempent
  const bx = -0.45, by = -0.5;
  out.push(box("plankB", 0.84, 0.08, 0.2, bx, by - 0.26, 0), box("plankB", 0.84, 0.08, 0.2, bx, by + 0.26, 0), box("plankB", 0.08, 0.6, 0.2, bx - 0.42, by, 0), box("plankB", 0.08, 0.6, 0.2, bx + 0.42, by, 0));
  out.push(box("water", 0.76, 0.46, 0.012, bx, by, 0.12));
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "flax" : "flaxB", 0.64, 0.12, 0.05, bx + (rng() - 0.5) * 0.06, by - 0.15 + i * 0.15, 0.13, (rng() - 0.5) * 0.08));
  out.push(rod([bx - 0.3, by - 0.26, 0.2], [bx + 0.3, by + 0.26, 0.2], 0.03, 0.03, "pole", 5), rock("stone", bx + 0.15, by, 0.15, 0.1, 0.09, 0.06, rng, 0.2, 0));
  // deux moyettes de lin sec : bottes liées en cône, avec quelques fleurs bleues séchées au sommet
  [[-0.5, 0.1], [-0.15, 0.22]].forEach(([x, y], k) => {
    for (let i = 0; i < 3; i++) {
      const t = (i / 3) * 6.28 + k;
      out.push(...bundle(x + 0.06 * Math.cos(t), y + 0.06 * Math.sin(t), 0, 0.055, 0.6, [0.18 * Math.cos(t), 0.18 * Math.sin(t)], i % 2 ? "flax" : "flaxB", "rope", rng));
    }
    out.push(rock("flaxBlue", x, y, 0.62, 0.06, 0.06, 0.04, rng, 0.1, 0));
  });
  // la claie basse du sud : des bottes couchées en travers
  for (const x of [-0.85, 0.85]) out.push(post(x, 0.62, 0.36, 0.04, "pole"));
  out.push(rod([-0.9, 0.62, 0.36], [0.9, 0.62, 0.36], 0.03, 0.03, "pole", 6));
  for (let i = 0; i < 5; i++) out.push({ shape: "frustum", r0: 0.045, r1: 0.06, h: 0.5, sides: 7, role: i % 2 ? "flax" : "flaxB", pos: [-0.65 + i * 0.3, 0.38, 0.42], rot: [-Math.PI / 2 + 0.15, 0, 0] });
  // les bottes liées prêtes : le tas de sortie, à l'est
  const n = Math.ceil(fill * 5);
  for (let i = 0; i < 5; i++) {
    const r = hr();
    if (i < n) out.push({ shape: "frustum", r0: 0.05, r1: 0.06, h: 0.55, sides: 7, role: i % 2 ? "flax" : "flaxB", pos: [0.38 + r * 0.03, 0.05 + 0.09 * i, 0.07 + 0.11 * (i % 2)], rot: [0, Math.PI / 2, 0] }, cyl("rope", 0.065, 0.025, 0.65, 0.05 + 0.09 * i, 0.07 + 0.11 * (i % 2) - 0.0, 6));
  }
  out.push(box("plank", 0.5, 0.16, 0.04, 0.6, 0.85, 0.2, 0.0), rod([0.42, 0.85, 0.0], [0.42, 0.85, 0.2], 0.03, 0.03, "pole", 5), rod([0.78, 0.85, 0.0], [0.78, 0.85, 0.2], 0.03, 0.03, "pole", 5));
  return out;
};

/** Résinier : pin entaillé en chevrons avec ses godets, marmite sur trépied au feu, barils de résine, mottes ambrées. 2 × 2. */
const resinier: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 0.97, 1, 1, 206)];
  const tx = -0.4, ty = -0.35;
  // le tronc, les entailles pâles en chevrons côté sud, les godets
  out.push({ shape: "frustum", r0: 0.24, r1: 0.16, h: 1.55, sides: 9, role: "pine", pos: [tx, ty, 0] });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) out.push(box("woodCut", 0.1, 0.02, 0.022, tx + s * 0.07, ty + 0.2 - 0.02 * i, 0.3 + i * 0.13, s * 0.6));
  for (let i = 0; i < 3; i++) out.push(box("resin", 0.024, 0.02, 0.1, tx + (i - 1) * 0.09, ty + 0.24, 0.36 + i * 0.0));
  out.push(cyl("clay", 0.08, 0.1, tx - 0.0, ty + 0.34, 0.12, 9, 0.095), cyl("resin", 0.07, 0.012, tx, ty + 0.34, 0.22, 9));
  out.push(cyl("clay", 0.06, 0.08, tx + 0.28, ty + 0.2, 0.0, 9, 0.075), cyl("resin", 0.055, 0.012, tx + 0.28, ty + 0.2, 0.08, 9));
  // quelques branches et une petite couronne de pin, en haut seulement
  for (const [dx, dy, z] of [[0.3, 0.1, 1.2], [-0.3, 0.05, 1.05], [0.0, -0.3, 1.3]]) out.push(rod([tx, ty, z - 0.1], [tx + dx, ty + dy, z], 0.03, 0.015, "pine", 5));
  out.push({ shape: "lathe", sides: 8, role: "needle", pos: [tx, ty, 1.35], profile: [[0.3, 0], [0.22, 0.16], [0.1, 0.32], [0, 0.46]] });
  // le trépied, la marmite et le feu
  const px = 0.45, py = 0.3;
  for (let i = 0; i < 3; i++) {
    const t = (i / 3) * 6.28 + 0.4;
    out.push(rod([px + 0.3 * Math.cos(t), py + 0.3 * Math.sin(t), 0], [px, py, 0.62], 0.025, 0.02, "pole", 5));
  }
  out.push(cyl("ash", 0.22, 0.02, px, py, 0, 10), cyl("ember", 0.12, 0.03, px, py, 0.02, 8), cyl("fire", 0.09, 0.22, px, py, 0.04, 6, 0.005), cyl("flame", 0.05, 0.16, px + 0.03, py, 0.04, 5, 0.003));
  out.push(cyl("clay", 0.13, 0.16, px, py, 0.4, 10, 0.16), cyl("resinDark", 0.15, 0.012, px, py, 0.555, 10));
  out.push(...smoke(px + 0.03, py, 0.85, 2, rng, 0.09));
  // les mottes de résine (le tas de sortie), un baril, des écorces
  const n = Math.ceil(fill * 8);
  for (let i = 0; i < 8; i++) {
    const t = i * 2.1, d = 0.1 + 0.05 * (i % 3), k = 0.07 + 0.03 * hr();
    if (i < n) out.push(rock(i % 3 ? "resin" : "resinDark", -0.55 + d * Math.cos(t), 0.7 + d * Math.sin(t) * 0.8, k * 0.5 + 0.1 * (i > 4 ? 1 : 0), k * 1.1, k, k * 0.8, rng, 0.2, 0));
  }
  out.push(box("plankB", 0.5, 0.45, 0.04, -0.55, 0.7, 0.0, 0.2));
  out.push(...barrel(0.75, -0.65, 0.4, 0.17, "wood", "woodDark"), cyl("resin", 0.12, 0.012, 0.75, -0.65, 0.39, 9));
  for (let i = 0; i < 5; i++) out.push(rock("barkDark", -0.9 + rng() * 1.8, -0.9 + rng() * 1.8, 0.01, 0.07, 0.05, 0.015, rng, 0.2, 0));
  return out;
};

export const LOT2: Record<string, Piece> = {
  four_briques: fourBriques, metier_tisser: metierTisser, fosse_goudron: fosseGoudron, glaisiere, cueilleur_lin: cueilleurLin, resinier,
};
