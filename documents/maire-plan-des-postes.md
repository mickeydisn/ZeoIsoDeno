# Pourquoi on tournait en rond, et le plan des postes (30 décembre 2026)

## Le maire : il se règle sur ce qu'il vient lui-même de provoquer
| Ce qu'il mesure | Ce qu'il en fait | Ce que ça provoque |
|---|---|---|
| ce qui a été consommé (`gauge.rate(…, "used")` dans keep.ts, demand.ts) | le chiffre à garder, puis l'arrêt des producteurs | un atelier arrêté ne consomme plus : le chiffre baisse, on arrête aussi ses fournisseurs |
| la matière présente à l'instant (`workable`) | ferme le poste | il ne demande plus rien : personne ne lui apporte sa matière |
| les postes ouverts (`wanted`) | le nombre d'habitants voulus | postes fermés, gens renvoyés, plus personne pour rouvrir |
| ce que les porteurs ont porté | le nombre de porteurs | moins de porteurs, moins porté, moins demandé |
| qui attend debout (`busy`, `halted`) | réduit ou ferme | une attente courte devient une fermeture |

À chaque boucle on a ajouté un frein (`steady`, `held`, `lately`, `holds`) ou une exception (`!first`), jamais retiré la
boucle. Et deux mains écrivent les mêmes réglages : `crews.staff` toutes les 30 s, et les `holds` de l'échelle.

**La règle : ce que la ville demande vient des buts, jamais de ce que la ville fait en ce moment.** Le compte idéal
(`know/ideal.ts`) sait déjà, depuis les buts, ce qu'il faut de chaque chose, à quel rythme et avec combien de gens.

## Le plan des postes (`know/posts.ts`)
Une fonction, un tableau : pour chaque poste `{ gens, arrêt, priorité, raison }`.
1. Elle part des buts : la quête, l'étape du monument, la recherche et leurs chaînes entières ; puis les repas du nombre
   d'habitants ; puis ce qu'il faut garder, réserve du train comprise. Dans cet ordre, tant qu'il reste des gens.
2. Seule mesure admise : le rendement réel d'un poste **qui a sa matière**, en moyenne longue, prise au bilan.
3. Un poste sans matière à l'instant reste ouvert : attendre est l'affaire du moteur, c'est sa matière qui manque au plan.
   Un poste qui a assez produit est arrêté par le moteur (`stopAt`) ; ses gens ne changent qu'au plan suivant.
4. Le plan ne change qu'au bilan, ou si un but, un âge, une recherche, un bâtiment change, si la nourriture baisse, ou si
   l'échelle ajoute un bien « attendu ». Entre deux, rien n'est écrit. Le chiffre à garder monte tout de suite, descend au bilan.
5. Habitants voulus = gens du plan **si tous les postes utiles étaient pourvus**, plus la marge. Porteurs : du plan (tonnes et distances).
6. **Un seul écrivain** : `act/crews.ts` applique le plan, et n'envoie que ce qui change. L'échelle n'écrit plus de
   réglage : elle ajoute un bien attendu, et le plan se refait.

Disparaissent : `busy`, `halted`, `steady`, `held`, `lately`, `holds` sur les postes, `gluts`, `rivals`, `closed`, `porters` réglé par pas de 0,1.

## Nous
| Ce qui nous faisait tourner | Ce qui l'arrête |
|---|---|
| on réparait le blocage vu, à la fin d'une partie entière | banc des villes bloquées, moins d'une minute, avant d'enregistrer |
| une règle nouvelle s'ajoutait à l'ancienne | un lot retire plus de lignes qu'il n'en ajoute, et une seule main écrit chaque réglage (vérifié par le banc) |
| on gardait un changement qui faisait moins bien | un champion : la meilleure partie de chaque ville. Un lot qui ne le bat pas est retiré, pas réparé |
| une seule partie par version : chance et progrès se ressemblent | petites tournées sur plusieurs villes ; un écart plus petit que celui de deux parties du même code ne compte pas |

Champions : vallée âge 7 à 559 min, bord de mer 590 min (e163e1c3b) ; montagne 829 min (56e4cb932).
