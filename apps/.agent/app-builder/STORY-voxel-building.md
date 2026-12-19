# STORY : Voxel Building (`asset-voxel-building`)

Générateur procédural des **bâtiments en 3D**, dans le style des assets
`img/asset-opti/banana3` (panneaux gris clair, bande orange, socle sombre,
montants, toits en pente). Même idée que `asset-voxel-env` : des recettes
paramétrables dans des fichiers de config, un moteur pur réutilisable, un
rendu PNG par le pipeline du serveur.

Le but : refaire en 3D ce que fait `generator-building-asset` (le dessin des
tuiles d'un bâtiment), pour **tous les bâtiments d'un coup**, en changeant
seulement quelques paramètres.

Règle d'or : **la config 2D est lue, jamais écrite**. `iso-config/generator-building/`
(la disposition et le dessin 2D) reste tel quel. Le dessin 3D a son propre
dossier : `iso-config/asset-voxel-building/`.

---

## 1. Résumé des choix de génération

| Sujet | Choix | Écartés (pourquoi) |
| --- | --- | --- |
| **D'où vient la forme** | **Des bords de la tuile.** Chaque tuile du générateur a 4 bords `[N, E, S, W]` nommés `<calque>_<type>` : `out` = bord extérieur, `outD` = extérieur avec porte, `in` / `eq` = intérieur, `l` / `r` = le long du mur, `all` = cour. La forme 3D se **déduit** de ces bords : un mur sur chaque bord `out`, une porte sur `outD`, un toit qui monte avec la distance au bord extérieur. Une seule règle fait toutes les tuiles de tous les bâtiments. | Un modèle 3D dessiné à la main par tuile (comme les 12 lignes de `Wall-A`) : il faudrait refaire chaque tuile de chaque bâtiment, pas de génération en masse. |
| **Toit** | **Toit par champ de distance** : hauteur = `min(cap, pente × distance au bord extérieur)`. Un bord extérieur donne une pente, deux bords voisins un coin de croupe, quatre une pyramide, aucun le dessus plat (`cap`). Un **coin rentrant** (tuile sans bord extérieur dont deux bords voisins sont `l` / `r`) donne `pente × max(dx, dy)` depuis ce coin : la noue. Les tuiles voisines se raccordent toujours (même formule des deux côtés). Chaque morceau est un **polyèdre convexe par plans** (primitive `hull` de voxelEnv) ; une noue = union de 2 polyèdres. | Toit par grammaire de formes (CGA shape) : il faut connaître tout le contour du bâtiment, or le jeu dessine tuile par tuile. Maillage d'une grille de hauteurs : arêtes en escalier. |
| **Murs, clôtures, couloirs** | **Kits paramétriques** : un mur est un empilement de boîtes le long du bord (socle sombre, panneau, bande orange par étage, montants aux bouts, joints entre panneaux, fenêtres tirées au hasard, porte). Clôture : poteaux + `rails`, `panel` ou `mesh`. Couloir : murs sur `out`, ouvert sur `in`, dalle de toit. | Voxels purs (grille de cubes) : trop gros pour des détails de 2 px. |
| **Étages** | `storeys: "auto"` lit le dessin 2D de la tuile (hauteur `h` du toit, ou du plus haut mur + 1) : les tours d'angle d'`arcology_a` restent plus hautes, sans rien régler. Ou un nombre fixe. | Un nombre par calque seulement : perd les tours. |
| **Cour, allées** | Archétype `yard` : dalle facultative + objets posés en Poisson-disk : `barrel`, `crate`, `tank` simples, et **tous les modèles de `asset-voxel-env`** (`env:pine_round`, `env:wheat`...) : arbres et cultures réutilisés. | Recopier des arbres : deux codes pour la même chose. |
| **Variantes** | Graine + plages, comme voxelEnv (`subRng` par sous-système). Une tuile a `variants` lignes (graine + v) : fenêtres, objets de cour différents. | |
| **Découpe en niveaux** | Une cellule fait 224 px = moins de 2 niveaux. Comme en 2D (mur `h0`, mur `h1`, toit `h2`), chaque tuile est **coupée en tranches d'un niveau** (faces découpées par les plans z = k, Sutherland-Hodgman) ; la tranche k est une ligne de la feuille, dessinée par le jeu à `h = k`. Une tranche dépasse de 0,02 niveau dans la suivante (pas de joint visible). | Cellules plus hautes : le jeu et l'Asset Manager ne connaissent que 192×224. |
| **Directions** | Colonne r de la feuille = la tuile tournée r quarts de tour, `keyR = 0` : c'est le sens de rotation du générateur (`expandRotations` : N -> E) et de `turn` du rendu voxelEnv (même repère que la carte : x vers E, y vers S). | |
| **Rendu** | Le rasteriseur de voxelEnv (`renderMesh`), même lumière, même caméra que le jeu. Le pipeline du serveur rend la feuille au Save ; l'aperçu du navigateur appelle la même fonction. | |
| **Couleur** | Rôles de palette (`wall`, `base`, `band`, `trim`, `glass`, `door`, `roof`, `roofBase`, `panel`, `post`, `rail`, `floor`, `metal`...). Palette par défaut = mesurée sur banana3 (gris clair, orange, gris sombre). | |

---

## 2. Ce qui existe et ce qu'on réutilise

- `@iso-engine/asset/voxelEnv/` : primitives (`box`, `frustum`, `hull`, `lathe`),
  paramètres (valeurs ou plages, `subRng`, `mergeParams`), rendu (`renderMesh`,
  `turn`, lumière), format des arbres de paramètres. **Réutilisé tel quel.**
- `@iso-engine/generator/building/` : types (`BuildingConfig`, `TileDef`),
  `generateLayout` (la disposition d'un bâtiment), `withSteps`, les tailles.
  **Lu seulement.**
- `iso-config/generator-building/*.json` : 14 bâtiments + 5 `_preset-*`.
  Calques : `X` (vide), `F` (clôture), `0` (cour), `FP` (allée / cultures),
  `CL` (couloir), `H` (maison, 1 à 4 niveaux). Les presets ne sont pas
  des bâtiments du jeu : pas de dessin 3D par défaut.

---

## 3. Formats de config

```
iso-config/asset-voxel-building/
  kits/<kit>.json      une recette : archétype house | fence | corridor | yard, palette, params
  looks/<look>.json    le dessin 3D d'un bâtiment : quel kit par calque, réglages par tuile
```

```jsonc
// kits/house_panel.json  (même forme qu'un modèle voxelEnv)
{
  "version": 1,
  "archetype": "house",
  "style": "lowpoly",
  "description": "Panneaux gris, bande orange, toit en croupe",
  "palette": { "wall": "#dfe4ea", "band": "#f0a030" },
  "params": { "roof": { "kind": "hip", "pitch": 0.8 }, "wall": { "windows": [0.3, 0.6] } }
}

// looks/shed_a.json
{
  "version": 1,
  "building": "shed_a",            // le fichier de iso-config/generator-building lu
  "description": "",
  "seed": 1,
  "layers": {
    "H": { "kit": "house_panel", "storeys": "auto" },
    "F": { "kit": "fence_rails" },
    "CL": { "kit": "corridor_panel" },
    "0": { "kit": "yard_crates", "variants": 4 }
  },
  "tiles": {
    "HouseWallDoor": { "overrides": { "wall": { "windows": 0 } } }
  }
}
```

- Sortie : `img/asset-gen/voxel-building/<look>.png`, une ligne par
  (tuile, variante, tranche), 4 colonnes. Labels :
  `vb_<look>_<tuile>_<variante>_<tranche>`.
- Chaîne existante ensuite : Row Composer `asset-composer/voxel-building.json`
  (un groupe par look) -> `img/asset-opti/voxel-building/<look>.png` ->
  Asset Manager `asset-manager/vb_<look>.json` (`mgroup` `voxel-building`).
- Couleurs et style par look (19/12/2026) : un calque ou une tuile peut avoir
  sa `palette` (rôle -> `"#rrggbb"` ou **liste** de couleurs) et ses
  `overrides` (style de murs : `{ "wall": { "windows": [0.2, 0.6] } }`).
  Avec une liste, chaque bâtiment porte **une** des couleurs, choisie par sa
  graine (`buildingFaces(..., { scheme })`, par défaut la graine) : même
  indice pour tous les rôles. Les feuilles PNG prennent la 1re couleur.
  Plages `[min, max]` : seulement fenêtres, panneaux, détails (épaisseur,
  hauteur de bande, pente du toit fixes, sinon deux tuiles voisines ne se
  raccordent plus).
- `lookDrawing(look, building)` donne, pour chaque tuile, ses `variants` au
  format du jeu (`TileVariant[]`, une pile de tranches `h = k`) : ce qu'un
  bâtiment 3D dessinerait dans le jeu (étape 6).

---

## 4. Architecture

```
libs/engine/asset/voxelBuilding/      pur, réutilisable (game-world3d, autres apps)
  types.ts        KitConf, LookConf, TileShape
  edges.ts        bords d'une tuile -> TileShape (murs, portes, ouvertures, coins rentrants)
  kits/house.ts   murs + toit par champ de distance
  kits/fence.ts   kits/corridor.ts   kits/yard.ts
  archetypes.ts   registre des 4 archétypes
  conf.ts         check / format des kits et des looks
  storeys.ts      étages "auto" depuis le dessin 2D
  generate.ts     tileFaces / tileMesh (une tuile, une variante), sliceMesh (une tranche)
  sheet.ts        renderLookSheet : la feuille d'un look ; lookRows (labels)
  building.ts     buildingMesh : tout un bâtiment placé (aperçu 3D)
  exports.ts      configs composer / Asset Manager, lookDrawing
  tests/
apps/asset-voxel-building/            l'app (port 8093)
```

Config store : domaines `asset-voxel-kit` (kits/) et `asset-voxel-building`
(looks/, dépend de `asset-voxel-kit`). Règle `READS` : un look lit ses kits,
**son bâtiment de `generator-building`** et les modèles voxel-env cités par ses
kits de cour. Le builder rend la feuille ; le composer l'exporte dans le même
passage (comme voxel-env).

---

## 5. Plan

1. **Moteur** (`voxelBuilding/`) : bords, 4 archétypes, tranches, feuille.
   Tests : déterminisme, toits raccordés entre tuiles voisines, un mur `out`
   au N tourné r fois = mur à l'E, configs réelles valides.
   Fini quand : une planche « banana3 | 3D » est rendue.
2. **Kits de départ + un look par bâtiment** (outil `tools/looks.ts`, écrit par
   le config store, devine le kit par calque depuis les assets 2D).
3. **Config store et pipeline** : domaines, handlers, `READS`, builder, configs
   composer / Asset Manager (`tools/exports.ts`).
4. **App** `apps/asset-voxel-building/` : gauche looks et kits ; centre le
   bâtiment entier en 3D (graine, taille), les tuiles et leurs 4 directions ;
   droite le look (kit par calque, étages, variantes) et les paramètres du kit.
5. **Contrôle** : Chrome, Save -> PNG refait, `git status` montre seulement
   `voxel-building/` ; `generator-building/` intact.
6. **Plus tard** (à décider par Gaïlen) : faire dessiner un bâtiment 3D par le
   jeu (un look lu par le jeu à la place des `variants` 2D, comme
   `default-max` pour voxel-env), et `game-world3d` avec `buildingMesh`.

---

## 6. Suivi

### 19/12/2026 : étapes 1 à 5 faites (reste l'étape 6, à décider)

- **Moteur** `libs/engine/asset/voxelBuilding/` : `edges`, `parts` (mur à
  panneaux : socle, bande par étage, montants, joints, fenêtres, porte,
  aérations et tuyaux), `kits/house` (toit par champ de distance : `hip`,
  `dome`, `flat`, `none`, option `panels: "solar"`), `kits/fence` (`rails`,
  `panel`, `mesh`, `bars`, portail sur `outD`), `kits/corridor`, `kits/yard`
  (`barrel`, `crate`, `tank`, `env:<modèle voxel-env>`), `storeys` (auto),
  `generate` (plan, faces, tranches), `sheet`, `building` (bâtiment entier
  par `generateLayout`), `suggest`, `exports` (`lookDrawing`), `fields`,
  `relations`, `conf`. Réutilise voxelEnv (primitives, rendu, paramètres) :
  `checkTree` / `formatTree` / `fieldsOf` y sont maintenant exportés.
- **Contrôle visuel** : `tools/compare.ts <bâtiment> <out.png> [look]` (2D
  banana3 | 3D, 4 rotations). Les 4 colonnes 3D tombent sur les 4 colonnes
  2D (coins, coins rentrants, murs, clôtures) : `keyR = 0` est juste.
  Deux étages (`townhouse_a`) : les tranches s'empilent sans joint.
- **Configs** : 12 kits (`house_panel|solar|dome|flat`, `fence_panel|rails|mesh`,
  `corridor_panel`, `yard_crates|garden|rocks|crops`) et **14 looks**, un par
  bâtiment (pas les `_preset-*`), créés par `tools/looks.ts` qui choisit les
  kits d'après le dessin 2D. `tools/exports.ts` : `asset-composer/voxel-building.json`
  et 14 `asset-manager/vb_<look>.json` (20 à 37 lignes chacun).
  `generator-building/` : **aucun fichier modifié**.
- **Config store** : domaines `asset-voxel-kit`, `asset-voxel-building`,
  handlers, `READS` (look -> kits, modèles voxel-env, bâtiment), builder
  `voxelBuildingBuilder` (`VOXEL_BUILDING_RENDER_VERSION`).
  Deux retouches du code commun :
  - `relations.ts` : un bâtiment dont un label est introuvable lit toutes
    les configs Asset Manager **sauf** celles de `voxel-building/` (sinon
    boucle bâtiment -> vb_ -> composer -> look -> bâtiment).
  - `pipeline.ts` : une racine sans image (pas de builder, ou un `check`)
    est marquée « changée » dès le début du passage : le look, rangé avant
    `generator-building`, est refait quand le bâtiment change.
- **Tests** : `voxelBuilding/tests/voxelBuilding_test.ts` (9),
  `apps/asset-voxel-building/tests/configs_test.ts` (2),
  `libs/server/config/tests/voxel_building_pipeline_test.ts` (1).
  Suite complète : 203 OK (un test existant, `usage_test`, adapté à
  l'exclusion ci-dessus).
- Écarts avec banana3 : couloirs en boîte (banana3 : voûtes arrondies),
  moins de détails peints (câbles, écrans), clôture `wire` pas faite.

- **App** `apps/asset-voxel-building/` (port 8093, menu « Voxel Building ») :
  looks et kits à gauche ; bâtiment entier en 3D (taille, graine, Re-roll),
  tuiles en 4 directions avec la 2D à côté ; inspecteur look / tuile / kit.
  `EnvOrbitView.setMesh(mesh, frame)` cadre un bâtiment entier.
- **Contrôlé** : Save par l'API (graine 1 -> 2) refait `vb_shed_a.png` dans
  `img/asset-gen` et `img/asset-opti` (≈ 1 s) ; retour à 1 : PNG identique
  à l'octet. `generator-building/` intact. Erreurs de `deno check` global :
  seulement dans `asset-composer` et `game-iso` (déjà là avant).
- Pas encore cliqués dans le navigateur : New look, Duplicate, Delete,
  Revert. 3D calculée sans worker (peut saccader sur un très gros bâtiment).

### 19/12/2026 (suite) : les 30 bâtiments des recettes en 3D, couleurs et style réglables

- **Moteur** : `LayerLook.palette` / `TileLook.palette` (`LookPalette`, une
  couleur ou une liste de 1 à 8), contrôlés et formatés par `conf.ts` ;
  `TilePlan.palette` ; `tileFaces(..., scheme)` ; `buildingFaces(..., { scheme })`
  (par défaut la graine) ; `schemeColor`.
- **App** : chaque calque a un volet « Colours & style » : par rôle du kit,
  la couleur du kit en grisé, `+` pour une couleur propre au calque, encore
  `+` pour une variante de couleur (une par bâtiment), `×` pour l'enlever ;
  « Wall style » (beaucoup / peu de fenêtres, aveugle épais, varié) qui
  remplit les overrides du calque ; la tuile a aussi ses couleurs. Dans la
  vue 3D, changer la graine change aussi les couleurs.
- **Configs** (`tools/themes.ts`, `--force` pour réécrire) : 20 kits
  `house|fence|corridor|yard_<thème>` pour timber, stone, tech, colony,
  frontier, et **30 looks** `<layout>_a|b|c` (thème pris dans
  `generator-building-recipe/catalogue.json`). Maisons : `storeys: auto`
  (H 1, H2 2, H3 3, HW 2), 3 variantes, 3 jeux de couleurs ; étages
  (H2, H3, HW) avec leur couleur propre ; clôtures F2 / F3 plus hautes ;
  `FP` en jardin. Puis `tools/exports.ts` : 30 `asset-manager/vb_<look>.json`.
  Le serveur a rendu les 30 feuilles (`asset-gen` et `asset-opti`).
- **Prêt pour game-world3d** : `buildingFaces(look, building, kits, { seed, envModels })`
  fait tout le bâtiment (sans DOM) ; test `apps/asset-voxel-building/tests/themes_test.ts`
  (les 30 looks valides, chaque tuile dessinée, bâtiment entier en 3D,
  graines -> couleurs). Poids, graine 5 : 10 000 à 106 000 triangles par
  bâtiment (100 à 210 par cellule) ; cultures (blé, bambou : jusqu'à
  1 750 triangles par tuile) retirées des cours des thèmes.
- **Contrôlé dans Chrome** : manor_a (timber, graine 1 puis 2 : autre plan,
  autres couleurs) et citadel_b (tech, 741 cellules), volets couleurs et
  « Wall style » présents. Rien sauvegardé depuis l'app.
- Pas fait : brancher game-world3d (ses bâtiments sont encore des boîtes).
