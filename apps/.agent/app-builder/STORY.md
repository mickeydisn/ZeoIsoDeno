# STORY : Voxel Environment (`asset-voxel-env`)

Générateur procédural d'assets statiques (arbres, rochers, plantes...) dans le
style des assets du jeu, paramétrable par fichiers de config, avec un modèle
réutilisable par les autres apps (sprites 2D du jeu iso, `game-world3d`).

Statut : **étapes 1 à 7 faites (19/12/2026)** : le jeu lancé sur
`default-max` (`/game-iso/indexIso.html?map=default-max`) affiche les 75
assets `vox_*` avec les couleurs de biome ; `default` n'a pas changé. Reste
l'étape 8 (plus tard).

Règle d'or : **on ne touche pas à l'existant**. Les feuilles `Nature*`, leurs
configs Asset Manager et la carte `default` restent telles quelles. Les
nouveaux assets sont générés à part et seule la carte `default-max` les
utilise.

---

## 1. Résumé des choix de génération

| Famille | Algo retenu | Écartés (pourquoi) |
| --- | --- | --- |
| **Arbres** | **Squelette récursif paramétrique** (Weber-Penn simplifié, comme Blender Sapling) : tronc puis N niveaux de branches (longueur, angle, nombre, effilement, courbure, gravité), puis une **couronne par archétype** posée sur le squelette : cônes empilés (pins), nuage de blobs aux bouts de branches (feuillus), palmes (palmier), colonne (cyprès), cubes (tree_blocks), segments (cactus). | **L-system** : grammaire illisible dans un panneau de curseurs, difficile à régler pour un rendu low-poly. **Space colonization** (Runions 2007) : très naturel, mais trop de branches fines pour des sprites de 192 px. Gardé comme option plus tard pour les grands feuillus. |
| **Rochers** | **Polyèdre convexe taillé** : une forme de base (boîte, prisme à n pans, ellipsoïde grossier) coupée par K plans aléatoires (biseaux), puis **amas** de 1 à N blocs placés autour d'un centre (tailles décroissantes, appui au sol). Options : strates (coupes horizontales), écrasement, légère érosion (bruit sur les sommets). | **Marching cubes sur bruit** : formes molles et arrondies, pas les facettes nettes des assets actuels, et lourd. **Fracture de Voronoï** : joli mais lourd pour le gain. |
| **Plantes** | **Assemblage de petites primitives** : touffes de lames effilées (herbe), **phyllotaxie** à l'angle d'or 137,5° (feuilles, pétales), **Poisson-disk** pour répartir les éléments d'un groupe (champignons, buissons, bambous), un paramètre **croissance 0→1** pour les stades des cultures (blé, bambou). | Sprites peints ou billboards : pas de 3D, donc pas de 4 directions cohérentes ni de réutilisation en 3D. |
| **Variations** | **Graine + plages** : chaque paramètre vaut une valeur ou une plage `[min, max]`. La variante *i* = graine de base + *i*, avec le PRNG du repo (`createRng`, mulberry32, `@iso-engine/core/rng.ts`). **Un sous-générateur par sous-système** (tronc, branches, couronne, couleur) : changer les feuilles ne change pas le tronc. | PRNG global unique : un réglage change toute la forme, impossible de garder une variante qu'on aime. |
| **Style** | Les générateurs produisent des **primitives** (boîte, cône tronqué, prisme, blob, polyèdre convexe), pas des triangles. Un **styliseur** les transforme en maillage : `lowpoly` (facettes plates, comme les assets actuels, **par défaut**), `rounded` (boîtes arrondies du Voxel Rigger, avec son `roundedBox`), `voxel` (grille de cubes : chaque primitive a une fonction de distance (SDF), on voxelise à la résolution R puis on maille les faces visibles). **Validé : `lowpoly` par défaut.** | Un générateur par style : trois fois le code. |
| **Couleur** | **Rôles de palette** comme le rigger (`bark`, `leaf`, `leafDark`, `rock`, `rockDark`, `petal`, `cap`...). Petit écart de luminosité aléatoire par face (rendu low-poly), dégradé de hauteur (faux AO). Palette par défaut **neutre** (sarcelle / bleu glacier) : le jeu recolore par biome avec `cFilter`. | Couleurs finales figées dans le PNG : il faudrait une feuille par biome. |
| **Rendu PNG** | **Rasteriseur logiciel pur dans le moteur** (triangles, z-buffer, éclairage Lambert hémisphère + soleil comme le rigger, suréchantillonnage 2× puis réduction). Il écrit sur un `Raster` (`@iso-engine/raster/`) : le **builder du pipeline serveur** rend la feuille au Save, comme `renderSheet` / `renderJob`. L'aperçu sprite du navigateur appelle la **même** fonction : même image. Three.js sert seulement à la vue 3D en orbite. | Rendu Three.js dans le navigateur + POST du PNG (méthode du rigger) : contraire à la règle « l'app n'écrit jamais d'image » de l'AGENT.md, et pas de rendu possible sans page ouverte. |
| **Caméra** | Calée sur le jeu (`@iso-engine/asset/placement.ts`). Unité 3D = 1 case de la carte. Orthographique, **élévation 30°** (losange 2:1), azimuts NE, NW, SW, SE (ordre des colonnes de `sheetConfig.ts`). Échelle **90,5 px par case** dans la cellule 192×224, case 128×64, pied au sommet bas du losange (96, 216). Vérification : 1 niveau = 90,5 × cos 30° ≈ 78 px = `ISO_LVL_SCALE` × 2. | Les 28° et 5 px/unité du rigger : réglés à l'œil, pas exacts. |

---

## 2. Ce qui existe

### Voxel Rigger (`apps/asset-voxel-rigger/`)

- Ce n'est pas une grille de voxels : une hiérarchie de `BoxGeometry` arrondies
  (`partStyle.ts` `roundedBox`) en Three.js 0.128, `MeshLambertMaterial`,
  lumière hémisphère + soleil.
- Tout est côté navigateur : `spriteSheet.ts` rend 8 directions × 4 frames
  (caméra orthographique, 192×224), puis POST du PNG. `serve.ts` écrit
  `img/asset-opti/perso-render/<group>/anim-<n>.png` et la config Asset Manager.
- Les presets (espèces, animations) sont **dans le code** (`species.ts`,
  `presets.ts`). Une seule config : `web/config/appearance.json`. Pas de
  domaine dans `iso-config`, pas de module moteur, pas de tests.
- `game-world3d/web/actors.ts` importe directement les fichiers du rigger.
- **À reprendre** : `roundedBox`, l'idée des rôles de palette, la lumière.
  **À ne pas reprendre** : presets dans le code, rendu par le navigateur.

### Assets utilisés par les biomes de la carte `default`

Règles dans `iso-config/generator-map/default/items.json` (247 lignes × 4
directions, couleur par `cFilter`). Trois feuilles, toutes en `imgType`
`default` (4 colonnes NE NW SW SE, cellule 192×224) :
`img/asset-opti/environement/NatureTree.png`, `NatureRock.png`,
`NatureFlower.png` (configs `iso-config/asset-manager/Nature*.json`).

Style : low-poly à facettes, peu de détails, silhouettes lisibles, couleurs
neutres recolorées par le jeu.

---

## 3. Inventaire à refaire (75 assets + 2 non utilisés)

Le jeu trouve un asset par son **label**, unique dans tout l'Asset Manager
(`items.ts` : index label -> groupe). Chaque nouvel asset prend donc le label
`vox_<ancien label>` (ex. `tree_oak` -> `vox_tree_oak`), et une clé d'item
`tree_oak_NE#cFilter` devient `vox_tree_oak_NE#cFilter` dans `default-max`.

Les noms ci-dessous viennent du rapport d'exploration. À l'étape 2, la liste
exacte est **relue dans `iso-config/asset-manager/Nature*.json`** (ex. le
fichier dit `tree_pineRoundE`, pas `pineRoundE`) et seuls les labels cités par
`default-max/items.json` sont refaits.

| Archétype | Labels |
| --- | --- |
| `pine` (cônes empilés) | pineRoundA..E, pineSmallA, pineSmallB, pineGroundA, pineTallB, pineTallD |
| `broadleaf` (blobs) | tree_detailed, tree_detailed_dark, tree_small, tree_small_dark, tree_default, tree_default_dark, tree_simple, tree_simple_dark, tree_fat, tree_fat_darkh, tree_thin, tree_oak, tree_plateau, tree_tall_dark |
| `cone` / `column` | tree_cone (et la variante colonne type cyprès) |
| `blocks` (cubes) | tree_blocks |
| `palm` | tree_palmTall, tree_palmDetailedTall |
| `cactus` | cactus_short, cactus_tall |
| `rock` (polyèdre taillé, amas) | rockLarge, rocks, rockSmall, rocksTall, stone_tallA/B/E/F/H/J, stone_largeC/D/F, stone_smallC/G/H/I, stone_smallTopA/B |
| `bush` | plant_bush, plant_bushSmall, plant_bushLarge, plant_bushDetailed, plant_bushTriangle, plant_bushLargeTriangle, plant_flatShort, plant_flatTall |
| `grass` (touffes) | grass, grass_large, grass_leafs, grass_leafsLarge |
| `flower` (phyllotaxie) | flower_purpleA..C, flower_redA..C, flower_yellowA |
| `mushroom` | mushroom_red, mushroom_redGroup, mushroom_redTall |
| `crop` (croissance) | crops_wheatStageA/B, crops_bambooStageA/B |
| `lily` (non utilisés) | lily_small, lily_large |

---

## 4. Architecture proposée

```
libs/engine/asset/voxelEnv/            pur : pas de DOM, pas de Deno, réutilisable partout
  types.ts        EnvConf, ModelConf, Primitive, EnvMesh (positions, normales, couleurs, faces)
  params.ts       valeurs ou plages, tirage par sous-graine, spec des champs (label, plage, aide)
  primitives.ts   boîte, cône tronqué, prisme, blob, polyèdre convexe (plans) + leurs SDF
  generators/     tree.ts (squelette + couronnes), rock.ts, plant.ts : conf + graine -> primitives
  stylize.ts      primitives -> EnvMesh : lowpoly | rounded | voxel
  render.ts       EnvMesh + vue (azimut) -> Raster : le rasteriseur logiciel
  sheet.ts        une config de feuille -> Raster 4 colonnes × N lignes
  tests/          déterminisme (même graine = mêmes octets), golden PNG, configs réelles valides
libs/web/voxelEnvThree.ts              EnvMesh -> THREE.BufferGeometry (aperçu 3D, game-world3d)
apps/asset-voxel-env/                  l'app (serve.ts, configFiles.ts, web/ selon l'AGENT.md)
iso-config/asset-voxel-env/
  models/<model>.json                  une recette : archétype + paramètres (valeurs ou plages) + palette + style
  sheets/<Sheet>.json                  une feuille : lignes { label, model, seed, overrides }
```

- **Config store** : domaine `asset-voxel-env` dans `CONFIG_DOMAINS`, `dependsOn`
  vide ; une feuille lit ses modèles (règle `READS`). Changer un modèle
  refait seulement les feuilles qui l'utilisent.
- **Builder** : rend `img/asset-gen/voxel-env/<Sheet>.png` (feuilles
  `VoxTree`, `VoxRock`, `VoxFlower`, même découpage que les `Nature*` :
  `imgType` `default`, 4 colonnes NE NW SW SE, 192×224). Ensuite la chaîne
  existante s'en occupe : Row Composer (`iso-config/asset-composer/voxel-env.json`)
  vers `img/asset-opti/voxel-env/`, Asset Manager
  (`iso-config/asset-manager/VoxTree.json`... `mgroup` `4xEnvItems`, labels
  `vox_*`), puis le jeu. Aucun fichier de `environement/` n'est écrit.
- **Réutilisation** : n'importe quelle app importe `generateModel(conf, seed)`
  et reçoit un `EnvMesh`. `game-world3d` peut remplacer ses cônes
  (`chunks.ts`, `InstancedMesh(this.cone)`) par les vrais modèles.
- **UI** (modèle Sheet Editor) : à gauche, les feuilles et les modèles ; au
  centre, l'orbite 3D, les 4 directions du sprite, une grille de 16 variantes
  (graines) et la comparaison avec l'ancien asset du même label ; à droite,
  les paramètres générés depuis la spec des champs. Clic sur une variante :
  elle devient la ligne de la feuille.

---

## 5. Formats de config

Un **modèle** = une recette réutilisable. Chaque paramètre est une valeur ou
une plage `[min, max]` tirée par la graine.

```jsonc
// iso-config/asset-voxel-env/models/oak.json
{
  "version": 1,
  "archetype": "broadleaf",
  "style": "lowpoly",
  "description": "Chêne large, couronne en 5 à 7 blobs",
  "palette": { "bark": "#d9825b", "leaf": "#2fd1b0", "leafDark": "#1fa58c" },
  "params": {
    "height": [1.6, 2.0],          // en cases (1 = 1 case = 1 niveau)
    "trunk": { "radius": [0.08, 0.11], "taper": 0.6, "bend": [0, 0.15], "sides": 6 },
    "branches": { "levels": 2, "count": [3, 5], "angle": [35, 55], "length": [0.35, 0.5] },
    "crown": { "kind": "blobs", "count": [5, 7], "size": [0.35, 0.5], "facets": 1, "squash": 0.85 },
    "shade": { "faceJitter": 0.06, "heightAO": 0.25 }
  }
}
```

Une **feuille** = la liste des lignes d'un PNG. `overrides` change un
paramètre pour cette ligne seulement.

```jsonc
// iso-config/asset-voxel-env/sheets/VoxTree.json
{
  "version": 1,
  "out": "voxel-env/VoxTree.png",
  "rows": [
    { "label": "vox_tree_oak", "model": "oak", "seed": 1204 },
    { "label": "vox_tree_fat", "model": "oak", "seed": 77, "overrides": { "height": 1.3 } }
  ]
}
```

- Formats stables (clés dans un ordre fixe, une ligne par ligne de feuille),
  vérifiés et formatés par le moteur (`checkModel`, `formatModel`,
  `checkSheet`, `formatSheet`), comme `generator-city/conf.ts`.
- La **spec des champs** (label, plage, pas, aide) par archétype est dans
  le moteur : l'UI, le serveur et les tests s'en servent tous.
- Les paramètres manquants prennent les **valeurs par défaut de
  l'archétype** : un modèle ne contient que ce qui diffère.

---

## 6. Plan

Chaque étape finit par `deno check` et `deno test` (section 9 de l'AGENT.md)
et par un contrôle visuel quand elle produit des images. On ne passe à
l'étape suivante que si la condition « Fini quand » est vraie.

### Étape 1. Moteur de base (`libs/engine/asset/voxelEnv/`)

- `types.ts` : `Vec3`, `Primitive` (boîte, cône tronqué, prisme, blob, polyèdre
  convexe avec position, rotation, échelle, rôle de couleur), `EnvMesh`
  (`Float32Array` positions, normales, couleurs ; `Uint32Array` index),
  `ModelConf`, `SheetConf`, `EnvView`.
- `params.ts` : tirage d'une valeur ou d'une plage, sous-graines par nom
  (`subRng(seed, "trunk")`) sur `createRng`, fusion défauts + modèle + overrides.
- `primitives.ts` : chaque primitive -> triangles à facettes plates.
  Polyèdre convexe = intersection de plans (sommets par intersection de 3
  plans, puis enveloppe) : il sert aux rochers.
- `stylize.ts` : mode `lowpoly` seulement (facettes, `faceJitter`, `heightAO`).
- `render.ts` : rasteriseur logiciel : projection orthographique 30°, azimut,
  90,5 px par case, pied en (96, 216) ; z-buffer ; Lambert hémisphère + soleil
  (mêmes valeurs par défaut que `appearance.json` du rigger) ;
  suréchantillonnage 2× puis réduction ; sortie `Raster` 192×224 transparent.
- `sheet.ts` : `renderSheet(sheetConf, models)` -> `Raster` 768 × (224 × lignes).
- Tests : même graine = mêmes octets ; un cube de 1×1×1 case rendu en NE
  remplit exactement le losange du guide tile iso (`@iso-engine/asset/tileIso`)
  et monte de 78 px ; formats stables (format(format(x)) = format(x)).
- **Fini quand** : les tests passent et une image du cube posée sur le guide
  tile iso est montrée à Gaïlen.
- **Fait (19/12/2026)** : `libs/engine/asset/voxelEnv/` = `types`, `params`,
  `primitives` (boîte, cône tronqué, blob icosaèdre, polyèdre par plans),
  `stylize`, `render`, `sheet`, `conf` (check / format des modèles et
  feuilles), `archetypes` (seul `block`, le cube de calage), `generate`
  (`generateModel`). La caméra est **la projection du jeu elle-même**
  (`project` de `iso/tileOutline.ts`, affine : 64 / 32 px par case, 78 px
  par niveau), pas une caméra 30° approchée : le cube tombe au pixel près sur
  le guide. La lumière reste fixe à l'écran dans les 4 directions.
  6 tests dans `voxelEnv/tests/voxelEnv_test.ts` (OK). Image de contrôle :
  `deno run -A apps/asset-voxel-env/tools/preview.ts <out.png>` (cube + guide,
  composition de test, ancienne feuille `NatureRock`).
- À régler à l'étape 2 : les faces du dessus sortent très claires (lumière du
  rigger, plafonnée à 1) ; comparer aux anciens assets et baisser le ciel ou
  le soleil si besoin.

### Étape 2. Arbres (`generators/tree.ts`)

- Lire la liste exacte des labels arbres de `default-max/items.json` et de
  `NatureTree.json`.
- Squelette récursif : tronc (hauteur, rayon, effilement, courbure, pans),
  N niveaux de branches (nombre, angle, longueur, gravité), en cônes tronqués.
- Couronnes : `cones` (pins : étages, rayon décroissant, décalage),
  `blobs` (feuillus : polyèdres arrondis aux bouts de branches), `column`,
  `blocks` (cubes), `fronds` (palmes en arc), `cactus` (segments + bras).
- Modèles de départ dans `iso-config/asset-voxel-env/models/` (un par famille
  d'arbres) et la feuille `sheets/VoxTree.json` avec tous les labels `vox_*`.
- Outil de contrôle : script `deno run` qui rend une **planche de comparaison**
  (ancien asset à gauche, nouveau à droite, label dessous) dans le dossier
  scratch, pour juger sans l'app.
- **Fini quand** : tous les labels arbres existent et la planche de
  comparaison est validée par Gaïlen (taille, silhouette, pied au bon endroit).
- **Fait (19/12/2026)**, en attente de validation :
  - 30 labels arbres utilisés par `default-max` (relus dans `items.json` et
    `NatureTree.json` ; `default-max/items.json` est encore identique à
    `default`). Tous ont leur ligne `vox_*` dans `sheets/VoxTree.json`.
  - `generators/tree.ts` : 5 archétypes. `broadleaf` (tronc en segments
    courbés, racines, branches avec une pièce au bout, couronne de 1..n pièces
    `egg` / `ball` / `box`), `pine` (étages en jupe), `palm` (palmes en arc :
    `rise` puis `droop` degrés au total, noix), `cactus` (colonne et bras),
    `blocks` (cubes). Les variantes « dark » = même modèle +
    `overrides: { crown: { role: "leafDark" } }`.
  - Nouvelle primitive `lathe` (anneaux superposés) : oeufs, étages, cactus.
  - 18 modèles dans `iso-config/asset-voxel-env/models/`.
  - Lumière recalée sur les anciens assets : ciel 0,6, soleil 0,6 plus bas
    (hauteur 5) ; palettes = couleur mesurée de la face éclairée / 0,95
    (feuillage `#2edfbd`, foncé `#2eb3bd`, pin `#2eb5b5`, écorce `#f48f5d`).
  - Outils : `tools/compare.ts <Sheet> <out.png> [all]` (ancien | nouveau, ou
    les 4 directions), `tools/format.ts` (remet les configs au format stable
    tant que le config store ne connaît pas le domaine, étape 6).
  - Tests : `voxelEnv/tests/tree_test.ts` (archétypes valides, dans la case,
    pied au centre, déterminisme, couronne indépendante du tronc) et
    `apps/asset-voxel-env/tests/configs_test.ts` (configs réelles valides et
    formatées, un `vox_` par arbre de `default-max`). 12 tests OK.
  - Écarts restants : pins un peu plus étroits que les anciens, couronne de
    cubes moins dense, pas de noeuds sur les troncs.

### Étape 3. Rochers (`generators/rock.ts`)

- Polyèdre taillé : forme de base, K coupes (angle, profondeur), écrasement,
  strates, érosion légère ; amas (nombre de blocs, taille décroissante,
  répartition, appui au sol, enfoncement).
- Modèles `rock_large`, `rock_tall`, `rock_small`, `rock_cluster`, `stone_*`
  et la feuille `sheets/VoxRock.json`.
- **Fini quand** : tous les labels rochers + planche de comparaison validée.
- **Fait (19/12/2026)**, en attente de validation :
  - 19 labels rochers de `default-max` (relus dans `NatureRock.json`), tous
    dans `sheets/VoxRock.json`.
  - `generators/rock.ts`, archétype `rock` : un bloc = prisme à `sides` pans
    (rayon par pan ± `jitter`, `taper` vers le haut, `stretch`), `cuts`
    biseaux sur l'arête du haut (`bevel`, `tilt`) et `under` sur le pied ;
    peu de coupes = colonnes nettes, beaucoup = galet rond. Amas (`cluster` :
    `count`, `spread`, `shrink`, `lower`, `vary`), bloc posé dessus (`top`),
    enfoncement (`sink`). Strates et érosion pas faites (pas utiles pour ces
    assets).
  - 8 modèles : `rock_large`, `rock_small`, `rock_cluster`, `stone_slab`,
    `stone_boulder`, `stone_pebble`, `stone_top`, `stone_tall` ; les lignes
    règlent taille et hauteur par `overrides`. Couleur `#cafdff`.
  - Tests : `tests/archetypes_test.ts` (ex `tree_test.ts`, tous les
    archétypes) et `configs_test.ts` (VoxTree et VoxRock complets). 13 OK.

### Étape 4. Plantes (`generators/plant.ts`)

- `bush` (blobs groupés, version triangle), `grass` (touffes de lames),
  `flower` (tige + pétales en phyllotaxie), `mushroom` (pied + chapeau,
  groupe en Poisson-disk), `crop` (tiges, croissance 0 -> 1), `lily` (disques
  sur l'eau).
- Feuille `sheets/VoxFlower.json`.
- **Fini quand** : tous les labels plantes + planche de comparaison validée.
- **Fait (19/12/2026)**, en attente de validation :
  - 26 labels plantes de `default-max` (relus dans `NatureFlower.json`),
    tous dans `sheets/VoxFlower.json`. `lily` non fait (pas utilisé).
  - Constat : les `plant_bush*` des anciens assets ne sont pas des boules
    mais des touffes de grandes feuilles pointues.
  - `generators/plant.ts`, 4 archétypes : `tuft` (feuilles en losange plat,
    angle d'or, pieds en Poisson-disk : herbes, feuilles, buissons),
    `flower` (tige, feuilles, tête `cup` / `bud` / `petals`, coeur),
    `mushroom` (pied + chapeau, groupe en Poisson-disk), `crop` (`kind`
    `bamboo` à noeuds ou `wheat` à épis, `growth` 0 -> 1 pour les stades).
    `scatter()` = Poisson-disk par fléchettes.
  - 11 modèles : `grass`, `leaves`, `bush`, `bush_triangle`, `plant_flat`,
    `flower_cup`, `flower_bud`, `flower_petals`, `mushroom`, `bamboo`,
    `wheat`. Couleurs par rôle (`petal` violet, `red`, `yellow`, `ripe`
    pour le blé mûr) choisies par `overrides: { crown: { role } }`.
  - 14 tests OK (les 3 feuilles complètes).

### Étape 5. App `apps/asset-voxel-env/` (port 8092)

- Selon l'AGENT.md : `serve.ts`, `configFiles.ts`, `web/` (index, main, app,
  api, types, `ui/`), entrée dans `APP_LINKS` (section « Assets »), montage dans
  `webServer.ts`, constante `VOXEL_ENV_CONF_DIR` dans `paths.ts`.
- Gauche : Feuilles (lignes de la feuille) et Modèles. Centre : orbite 3D
  (Three.js via `libs/web/voxelEnvThree.ts`), les 4 directions rendues par le
  moteur, la grille de 16 variantes (graines), l'ancien asset du même label à
  côté. Droite : paramètres générés depuis la spec des champs, palette,
  graine.
- Clic sur une variante : sa graine va dans la ligne. Ctrl+S, Revert, Save
  all, point « modifié », préférences dans `localStorage`, lien direct par
  `location.hash`.
- **Fini quand** : on change un paramètre, on voit les variantes, on
  enregistre, et la config écrite est stable (même octets si rien ne change).
- **Fait (19/12/2026)**, testé dans Chrome (port 8092) :
  - `apps/asset-voxel-env/` : `serve.ts`, `configFiles.ts` (`GET api/state`
    = modèles, feuilles et anciens assets par label ; `GET api/image` ;
    `PUT|DELETE api/models/:name` et `api/sheets/:name` par le config
    store), `web/` (`app.ts`, `api.ts`, `types.ts`, `ui/sidebar.ts`,
    `ui/stage.ts`, `ui/inspector.ts`). Monté dans `webServer.ts`, entrée
    « Voxel Environment » dans `APP_LINKS` (Assets).
  - `libs/web/voxelEnvThree.ts` : `envGeometry` (EnvMesh -> three.js, z-up ->
    y-up), `envLights`, `EnvOrbitView` (vue 3D en orbite). Réutilisable par
    `game-world3d`.
  - `voxelEnv/fields.ts` : la spec des champs, faite depuis les défauts de
    chaque archétype + une aide par nom de paramètre ; `getParam`,
    `setParam`.
  - **Changement par rapport à la section 4** : deux domaines au lieu d'un,
    parce que le store veut un dossier par domaine : `asset-voxel-model`
    (`models/`, ne lit rien) et `asset-voxel-env` (`sheets/`, dépend de
    `asset-voxel-model` ; règle `READS` : une feuille lit les modèles que
    ses lignes citent). Handlers dans `domains.ts` (check + format du
    moteur). Constantes `VOXEL_ENV_*` dans `paths.ts`. Fait dès l'étape 5
    pour que Save passe par le store.
  - Contrôlé : modifier un paramètre redessine la 3D, les 4 directions et
    les 16 variantes ; Ctrl+S écrit le modèle au format stable ; remettre la
    valeur par défaut et enregistrer redonne **les mêmes octets** ; un clic
    sur une variante donne sa graine à la ligne ; Revert ; aucune erreur
    console ; `git status img` vide.
  - Tests : `voxelEnv/tests/fields_test.ts` (spec complète, `setParam`,
    relation feuille -> modèles). 17 tests OK. La suite `libs` complète a 2
    échecs **déjà présents avant** ces changements (vérifié en les retirant) :
    `pipeline_test` « a sheet change renders its _fixed… » et `store_test`
    « store watcher… » (délais de l'observateur de fichiers sous Windows).
    `deno check` global : une erreur déjà présente dans
    `asset-composer/web/ui/dragDrop.ts`.

### Étape 6. Config store et pipeline

- Domaine `asset-voxel-env` (`CONFIG_DOMAINS`, `dependsOn` vide), handler dans
  `domains.ts` (check + format des modèles et des feuilles), règle `READS` :
  une feuille lit les modèles qu'elle cite.
- `Builder` dans `builders.ts` : rend `img/asset-gen/voxel-env/<Sheet>.png`
  avec `renderSheet` du moteur. Le pipeline enchaîne ensuite sur le composer.
- Créer `iso-config/asset-composer/voxel-env.json` (3 groupes `VoxTree`,
  `VoxRock`, `VoxFlower`, layout `default`) et les 3 configs Asset Manager
  (`mgroup` `4xEnvItems`, labels `vox_*`).
- Test dans `libs/server/config/tests/pipeline_test.ts` : on change un modèle,
  seule la feuille qui le lit est refaite, puis l'export du composer.
- **Fini quand** : un Save dans l'app refait le PNG dans `img/asset-gen` et
  `img/asset-opti/voxel-env/`, et `git status img` ne montre rien d'autre.
- **Fait (19/12/2026)** :
  - Domaines déjà créés à l'étape 5 (`asset-voxel-model`, `asset-voxel-env`).
  - `Builder` `asset-voxel-env` dans `builders.ts` : rend
    `img/asset-gen/<out>` avec `renderSheet` du moteur ; signature = la
    feuille + les modèles qu'elle cite (lus dans iso-config) +
    `VOXEL_RENDER_VERSION` (à monter quand un générateur change ses images).
    Une feuille supprimée laisse son PNG.
  - Relations : le composer (et la config Sheet Editor du dossier, si elle
    existe) lit les feuilles voxel qui écrivent dans sa source : le rendu et
    l'export se font dans le **même passage** du pipeline.
  - `voxelEnv/exports.ts` : `composerConfigFor` (un groupe par feuille, toutes
    ses lignes, layout `default`) et `assetConfigFor` (`mgroup` `4xEnvItems`,
    labels `vox_*`). Configs créées par le store :
    `asset-composer/voxel-env.json`, `asset-manager/VoxTree.json`,
    `VoxRock.json`, `VoxFlower.json`. **Après un ajout ou une suppression de
    lignes dans une feuille** : `deno run -A apps/asset-voxel-env/tools/exports.ts`
    (un test le rappelle).
  - Contrôlé sur le vrai dépôt (app autonome, port 8092) : un Save du modèle
    `bamboo` refait seulement `VoxFlower.png` dans `img/asset-gen/voxel-env/`
    et `img/asset-opti/voxel-env/` ; `git status img` ne montre que ces deux
    dossiers. L'export du composer ne diffère de la source que sur les
    pixels semi-transparents (± 2, arrondi habituel du composer).
  - Tests : `libs/server/config/tests/voxel_pipeline_test.ts` (bac à sable :
    un modèle change -> seule sa feuille est rendue, puis l'export ; rien
    quand rien ne change) et `configs_test.ts` (configs composer et Asset
    Manager à jour). 153 tests OK dans `libs` + apps ; les 2 échecs déjà
    présents restent (voir étape 5).
  - À savoir : le port 8081 (`SERVER_PORT`) est pris sur ce PC par
    **LanguageTool** : `deno task start` ne peut pas démarrer tant qu'il
    tourne.

### Étape 7. Carte `default-max`

- Script de bascule (pur, testé) : dans `iso-config/generator-map/default-max/items.json`,
  chaque clé `<label>_<DIR>#<cFilter>` dont le label a une version `vox_`
  devient `vox_<label>_<DIR>#<cFilter>`. Biomes, `flore`, `cFilter` : inchangés.
  Écrit par le config store.
- Contrôle : chaque clé de `default-max` trouve son asset (index des labels de
  `items.ts`) ; `default/items.json` et les `Nature*` sont identiques à avant
  (`git diff` vide sur eux).
- **Fini quand** : le jeu lancé sur `default-max` affiche les nouveaux assets
  avec les couleurs de biome, et `default` n'a pas changé. Captures montrées
  à Gaïlen.
- **Fait (19/12/2026)** :
  - `voxelEnv/mapSwitch.ts` : `switchItemsToVoxel` (pure, testée dans
    `tests/mapSwitch_test.ts`, une 2e passe ne change rien). Outil
    `tools/mapSwitch.ts [map]` (refuse `default`), écrit par le config store.
  - `default-max/items.json` : **988 clés** passées en `vox_`, rien d'autre
    (comparé en JSON : identique hors préfixe). Chaque clé trouve son asset ;
    `default/items.json`, les `Nature*`, `environement/` : `git diff` vide.
  - Le jeu ne savait charger que `default` : ajout d'un paramètre **optionnel**
    `?map=<nom>` (`apps/game-iso/web/js/main.ts` -> `initWorker { map }` ->
    `loadMapConf(origin, map)` dans `handlers-init.ts`). Sans paramètre, rien
    ne change. Attention : la carte change mais la base des tuiles sauvées
    (`map_data.db`) reste la même.
  - Contrôlé dans Chrome (serveur sur le port 8090) : une tuile de forêt
    affiche `vox_tree_fat_NE#H270_S70_C140_B90`, l'arbre est recoloré par le
    filtre du biome.
  - Tests : `configs_test.ts` vérifie aussi que chaque clé de `default-max`
    trouve son asset et que `default` n'a aucun `vox_`. 19 tests voxel OK.

### Étape 8. Plus tard

- Styles `rounded` (avec `roundedBox` du rigger) et `voxel` (SDF + grille).
- `game-world3d` : remplacer le cône unique des plantes (`chunks.ts`) par les
  vrais modèles en `InstancedMesh`.
- Space colonization pour les grands feuillus.
- Plusieurs variantes par label (demande une évolution des règles d'items).

---

## 7. Décisions prises (19/12/2026)

1. **Style par défaut : `lowpoly`**, comme les assets actuels des biomes.
2. **On ne touche pas à l'existant** : `Nature*`, `environement/`, la carte
   `default` restent tels quels. Les nouveaux assets sont générés à part
   (`voxel-env/`, labels `vox_*`) et **seule la carte `default-max`** est
   modifiée pour les utiliser.
3. **Une variante par label** pour l'instant.

---

## 8. Points relevés pendant l'exploration (non testés, à vérifier)

- `libs/engine/generator/map/defaults/items.ts` l.628 : `Filter` au lieu de
  `cFilter`. Les items jungle (biome 8) ont `"#undefined"` dans `items.json`.
- `iso-game/render/asset/assetUtils.ts` l.123-128 : dans `colorVariation`,
  luminosité et contraste semblent inversés.
- `assetUtils.ts` l.52 : sans token `S`, la saturation par défaut serait 19 %.
- Le rigger utilise 28° d'élévation ; le jeu correspond à 30°.
