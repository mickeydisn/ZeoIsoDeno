# Maisons de l'âge 1 en formes de 2 de large

Quatre sortes de maisons à la place des huttes isolées de `grow_home1` (et des maisons des âges suivants). Image : `essai-maisons-age1.png`.

| Sorte | Groupe | Peut se coller à |
|---|---|---|
| Grande hutte de chaume (`thatchHut`) | `thatch` | seule |
| Dôme de mammouth (`mammothHut`) | `mound` | butte de terre |
| Butte de terre (`earthHut`) | `mound` | dôme de mammouth |
| Hutte d'écorce (`ringShelter`) | `ring` | seule |

## Quand la maison s'allonge
- **Chaume** : un cône de plus à chaque rangée, collés les uns aux autres.
- **Mammouth, butte et écorce** : une seule voûte lisse, ronde aux bouts et aux coudes. Une case ne connaît pas sa voisine : un creux entre deux dômes reviendrait à chaque case et ferait une chenille.

## Grande hutte de chaume
- **Silhouette** : haut cône à quatre étages de paille.
- **Toit et murs** : chaume épais, murs bas en torchis et poteaux, porche de paille.
- **Pointe** : un oiseau de paille sur le nœud du toit.
- **Inspirée de** : la hutte ronde d'aujourd'hui (`home1_hut`), avec les cônes accolés de la hutte jumelée (`home1_twin`).

## Dôme de mammouth
- **Silhouette** : large dôme sombre nervuré d'os blancs ; en long, les côtes passent par-dessus le toit.
- **Toit et murs** : fourrures brunes, os et pierres au pied, défenses à la porte.
- **Pointe** : deux défenses géantes en arche, une peau peinte entre elles.
- **Inspirée de** : l'ancienne hutte de mammouth (`hut_mammoth`, `hutte_c`), agrandie à 2 cases.

## Butte de terre
- **Silhouette** : colline verte, basse et ronde.
- **Toit et murs** : herbe et fleurs, terre et pierres au pied, entrée en pierre sous un rondin.
- **Pointe** : un petit arbre qui pousse sur le toit.
- **Inspirée de** : idée nouvelle, la maison à demi enterrée.

## Hutte d'écorce
- **Silhouette** : maison à pans, large toit débordant, haute cheminée de perches croisées.
- **Toit et murs** : deux rangs de plaques d'écorce claire tenues par des perches sombres, murs bas tressés.
- **Pointe** : un trou à fumée cerclé de pieux au-dessus du feu, sa lueur, quatre grandes perches nouées.
- **Inspirée de** : idée nouvelle, la hutte d'écorce autour d'un foyer.

## Dans la grille
| Kind des règles | Maison | Lits par morceau |
|---|---|---|
| `hut` | Grande hutte de chaume | 2 |
| `oval` | Dôme de mammouth | 3 |
| `twin` | Butte de terre | 4 |
| `longhut` | Hutte d'écorce | 5 |

Un morceau fait 2x2, ou deux rangées de plus au bout d'une maison. Au plus 3 morceaux d'une sorte et 2 sortes par maison, une case libre tout autour.
Les noms montrés au joueur viennent de `iso-config/game-rules` (encore les anciens).
