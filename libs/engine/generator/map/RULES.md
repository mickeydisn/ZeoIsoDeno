# Règles du monde (plantes, minerais, eau)

Chaque règle est un réglage dans `iso-config/generator-map/<carte>/items.json`, contrôlé par `conf.ts`, et surveillé par un test (`tests/deposits_test.ts`).

| Règle | Réglage | Test |
|---|---|---|
| Rien ne pousse dans l'eau ni collé à la rive ; seuls les roseaux, au bord | `banks` (`river`, `sea`, `keep`) | « banks » |
| Un minerai n'est que dans son biome ; la pierre est partout | `deposits.kinds[].b` | « each ore stays in its biome » |
| Deux filons ne se touchent jamais (4 cases nues au moins) | `GAP` dans `deposits.ts` | le même |
| Un filon est riche au centre, pauvre au bord, son bord est cassé | labels `ore`, `ore_mid`, `ore_low` | — |
| Chaque minerai a sa rareté, sa taille, sa distance au camp | `kinds[].chance`, `size`, `from` | la part du sol couverte reste entre 0,2 et 4 % |
| Un premier filon garanti de chaque sorte, dans son biome | `deposits.start` | « every sort of ore » |
| Pas de filon au hasard sur le camp ; ceux du départ sont fixes | `deposits.clear`, `deposits.start` | — |
| La même graine donne le même monde, morceau par morceau | — | « the same from another region » |

Biomes de `bois-vallee` : plaine = charbon, prairie = argile, forêt = cuivre, montagne = fer.
