# Règles du monde (plantes, minerais, eau)

Chaque règle est un réglage dans `iso-config/generator-map/<carte>/items.json` (ou `biomes.json`), contrôlé par `conf.ts`, et surveillé par un test (`tests/deposits_test.ts`). Le fichier `items.json` de `bois-vallee` n'est jamais édité à la main : il sort de `apps/generator-map/tools/biome-plants.py`.

| N° | Règle | Réglage | Test |
|---|---|---|---|
| 1 | Rien ne pousse dans l'eau ni à moins de 2,3 cases de la rive, sauf les roseaux | `banks` (`river`, `sea`, `keep`) | « banks » |
| 2 | Un minerai n'est que dans son biome, filons de départ compris | `deposits.kinds[].b`, `start` | « rule 2 » |
| 3 | Aucun filon au hasard à moins de 40 cases du camp | `deposits.clear` | « rules 3, 4 and 5 » |
| 4 | Un filon n'est jamais plus près du camp que son `from` | `deposits.kinds[].from` | le même |
| 5 | Deux filons sont séparés de 4 cases nues au moins, un seul par cellule | `GAP` dans `deposits.ts`, `deposits.cell` | « rule 2 » et le précédent |
| 6 | Les filons couvrent entre 0,3 % et 1,5 % du sol (aujourd'hui 0,37 %) | `cell`, `chance`, `size` | « rule 6 » |
| 7 | Rareté : pierre > charbon ≈ argile > fer > cuivre (par filon, dans ses biomes) | `weight`, `chance` | « rule 7 » |
| 8 | À moins de 200 cases du camp : 1 à 5 filons de pierre, charbon, argile et fer | `start` et les chances | « rule 8 » |
| 9 | Aucun arbre, rocher ou plante sur une case de minerai | le filon prend ses cases avant les plantes (`generate.ts`) | « rule 9 » |
| 10 | Aucun filon sur une pente de plus d'un niveau | pas faite : la pente lissée n'est connue qu'après la pose des plantes | — |
| 11 | Les pins ne sont que dans la forêt de pins, le lin (fleurs violettes) que dans la prairie | bandes de `apps/generator-map/tools/biome-plants.py` | « rule 11 » |
| 12 | Au zoom le plus loin (53 × 30 cases), 2 filons au plus dans 95 % des vues | `deposits.cell` | « rule 12 » |
| 13 | Sur une carte neuve (code de 8 lettres), pierres à la main et fibre partout, pins en montagne ; une carte déjà donnée ne change pas | `stocked.ts` | `apps/game-rules/tests/start_land_test.ts` |
| — | Un filon est riche au centre, pauvre au bord, son bord est cassé | labels `ore`, `ore_mid`, `ore_low` | — |
| — | La même graine donne le même monde, morceau par morceau | — | « the same from another region » |

Biomes de `bois-vallee` : plaine (`1`) = charbon, prairie (`-2`) = argile et lin, forêt de pins (`-6`) = pins (bois et résine), montagne (`mont1`) = fer, forêt de feuillus (`2`) = cuivre (très loin du camp). La pierre est en plaine, prairie, forêt de feuillus et montagne, jamais en forêt de pins.

La matrice de `biomes.json` a été changée : la grande forêt proche du camp (au sud-ouest) est la forêt de pins `-6`, la forêt de feuillus `2` est passée à l'endroit où était la forêt de pins, à plus de 400 cases.

## Drawn lands
The length of a code says which generator drew it (5 letters first, 9 last: `meadows.ts` adds wild wheat and flax less than
80 tiles from the start; only Iso game 2 asks for it). A shorter code keeps its land for ever.

`lands.ts` turns a code ("V-4K7M2") into a MapConf made from the map read; the config files are never changed.
`shape.ts` adds what only those lands have (`world.shape`: river near the start, gulf, strait, valley, massifs).
`landCheck.ts` says if a land is fair to start on (among them: a dry flat square of 10 x 10 tiles with few trees and
rocks by the start, the room of the first camp); `landPicture.ts` draws one and its small map. Changing any of
these changes the land of a code already played.
