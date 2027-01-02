# Stocks des ateliers et porteurs : passation (2027-01-02)

Pour l'agent qui fera les changements. Rien n'a encore été modifié dans le code ni dans les règles :
on a seulement lu le code pour comprendre. Rien n'a été testé en jeu.

## 1. Pourquoi

Le propriétaire regardait les panneaux du Camp de récolte et de la Cour des artisans et ne comprenait pas
quels stocks ils ont, ni comment agir dessus. Il en est ressorti que :

- la sortie d'un atelier (8) est bien plus petite qu'un trajet de porteur (40 à 60 et plus) ;
- l'atelier se bloque vite, et le porteur repart presque à vide ;
- les bonus de portage s'empilent beaucoup trop ;
- le panneau n'affiche pas les stocks des ateliers.

## 2. Comment ça marche aujourd'hui

Chemins relatifs à `libs/engine/game/`.

**Réserve.** Un bâtiment de stockage, commun à tout ce qui lui est relié par un chemin. Pas de réserve par
quartier d'artisans ou de récolte. Le quartier du savoir est lui-même une réserve, limitée aux fioles
(`tablet`, puis `bark` et `soot` à l'âge 2) ; ses maîtres y prennent directement (`research/research.ts`).

**Ateliers.** Chaque métier a sa propre petite entrée (par matière) et sa propre sortie. Rien n'est partagé.

- Entrée : `min(60, 12 × (1 + métiers d'atelier construits dans la cour))`, soit 24, 36, 48, 60
  (`goods/workshopStock.ts`, `settings.workshopStock`). Agrandir un même métier n'y change rien.
  Certains ateliers ont une base autre que 12 (`inCap` dans les règles).
- Entrée avec un arrêt de train dans le quartier : 160 (`settings.mono.stopStock`).
- Sortie : `outCap` fixe (8 pour la plupart, 12 pour certains) ; atelier bloqué quand elle est pleine
  (`work/workshops.ts`, `outputRoom`). Tables travaillées : `max(10, quantité × 4)` (`work/tableWork.ts`).
- Sous-produits : tas à part (`byCap`, 200 au Charpentier, 80 au Four) ; le surplus est perdu.

**Récolte.** Le travailleur porte lui-même sa charge à la réserve (`goods/delivery.ts`). Des pièces
n'attendent au poste que pour un tapis, un transporteur ou un train.

**Limite de production** (`goods/limits.ts`). Porte sur la quantité dans les réserves reliées (60 par
défaut, ou sans limite), reprise 10 % plus bas.

**Porteurs** (`carriers/tripChoice.ts`). Dès qu'il est libre, par priorité des bâtiments puis :
1. vider un atelier bloqué par sa sortie pleine (`emptyStopped`) ;
2. nourrir l'atelier le plus à court, dès qu'il reste `min(charge, quantité d'une fournée)` de place
   (`feedShortest`) ;
3. collecter une sortie, dès qu'elle a `min(charge, outCap)` pièces (`emptyLoaded`).

Un trajet = une sorte d'objet, un seul atelier. Un produit peut aller directement à un atelier qui en manque.

**Charge d'un porteur** (`research/effects.ts`, `carryOf` ; `goods/carried.ts`, `loadOf`) :

| Source | Valeur |
|---|---|
| Recherche (la meilleure compte) | 4, puis 8, 15, 40, 60 |
| Bonus choisi + bonus de quartier (`quarters/bonus.ts`) | 20 à 60 % par bonus ; part du quartier plafonnée à 60 % |
| Équipement des porteurs d'un stockage (`settings.carriers`) | 3 × +40 % = +120 % |
| Écurie approvisionnée près du relais | +75 % |
| Forme du porteur (`day/rules.ts`, `vigourOf`) | plus ou moins |
| Charretier (`carry.load: 2`, `carriers/transport.ts`) | ×2, part déjà à mi-charge |

**Train** (`mono/`). Charge et décharge lui-même à ses arrêts (réserves, ateliers, postes). Wagon 120
(2 places de 60), 4 wagons au plus, environ 32 pièces/s.

## 3. Ce que le propriétaire demande (confirmé)

1. **Collecter une sortie (mi-charge).** Le porteur part dès que la sortie contient au moins la moitié de
   ce qu'il peut porter. Il ne réserve pas toute sa charge au départ : il garde de la place pour ce qui
   sera fabriqué pendant le trajet. À l'arrivée, il regarde de nouveau ce qui est disponible et prend tout
   ce qu'il peut porter.
2. **Apporter à un atelier (stock à moitié vide).** Le porteur attend que le stock d'entrée soit au moins à
   moitié vide. Il part alors avec tout ce qui manque (au moins la moitié du stock), dans la limite de sa
   charge. Ici le seuil porte sur le stock de l'atelier, pas sur la charge du porteur.
3. **Charge maximale 60, tous bonus compris.** Rééquilibrer les bonus pour y arriver.
4. **Stocks plus grands** : une sortie de 8 ne va pas. Quand on installe un **arrêt de train** dans le
   quartier, les stocks grandissent pour accumuler davantage.

Exemples pour l'apport, avec un stock d'entrée de 24 et une charge de 60 :

| Dans l'atelier | Manque | Le porteur |
|---|---|---|
| 20 | 4 | attend |
| 12 | 12 | part avec 12 |
| 4 | 20 | part avec 20 |

## 4. Propositions de départ (non validées)

**Charge** (à appliquer dans les règles, avec un plafond de 60 dans le code) :

| Source | Aujourd'hui | Proposé |
|---|---|---|
| Recherche | 4, 8, 15, 40, 60 | 4, 8, 12, 18, 24 |
| Bonus choisi + quartier | jusqu'à plus de +60 % | +40 % au total |
| Équipement | 3 × +40 % | 3 × +15 % |
| Écurie | +75 % | +25 % |

24 × 1,40 × 1,45 × 1,25 ≈ 61, coupé à 60. Le plafond vaut aussi pour la forme et le Charretier.
Les textes des bonus qui annoncent un pourcentage sont à mettre à jour avec les valeurs.

**Sorties :** même règle que l'entrée (24 à 60 selon les métiers de la cour), 160 avec un arrêt de train.
La sortie doit toujours être au moins égale au seuil de mi-charge.

**Seuils :**
- collecte : sortie `>= min(ceil(charge / 2), capacité de la sortie)` ;
- apport : `manque >= ceil(capacité d'entrée / 2)`, puis `min(charge, manque, disponible en réserve)`.

Avec une petite charge (4 au départ), l'apport se fait en plusieurs trajets. À vérifier : une fois parti le
premier, le stock ne doit pas repasser sous le seuil et bloquer la suite (compter ce qui est en route, ou
continuer tant que l'atelier n'est pas rempli).

## 5. À confirmer avec le propriétaire

- Apport : si la réserve a moins que ce qui manque, partir avec ce qu'il y a (proposé) ou attendre ?
- Charge plus petite que la moitié du stock : enchaîner les trajets jusqu'au plein (proposé) ?
- Le Charretier est-il aussi limité à 60 ? Il n'aurait alors plus d'avantage en fin de partie.

## 6. Pièges à éviter

- Les chantiers et agrandissements ne demandent que ce qui manque : le seuil ne doit pas bloquer les
  dernières pièces.
- Un atelier éteint doit toujours pouvoir être vidé, même d'une seule pièce.
- Un atelier bloqué (sortie pleine) reste vidé en premier (`emptyStopped`).
- Une petite entrée (`inCap` sous 12, ou fournée proche de la moitié du stock) ne doit pas rester sous la
  quantité d'une fournée en attendant le seuil.
- Le train laisse et prend des quantités calculées sur la charge et les stocks (`mono/pickup.ts`,
  `mono/waits.ts`, `carriers/transport.ts`) : les revoir avec les nouvelles valeurs.
- Fioles des écoles (10 à 12) et fours à combustible : vérifier que le seuil ne les affame pas.

## 7. Hors demande, pour information

Dans le panneau (`apps/game-iso2/web/js/ui/quarter/recipeLine.ts`), le chiffre d'un carré est la quantité
d'une fournée ; le stock présent ne se voit qu'au survol, et « 38 / 60 » parle des réserves. Un clic pose
depuis le sac ou prend le produit (à 4 cases au plus). Une maquette qui montre les stocks a été proposée :
le propriétaire n'en a pas voulu à ce stade.

## 8. Travail

- Suivre `agent-tools/skills/check-balance.md`, puis `agent-tools/skills/check-code.md`.
- Tests liés (`libs/engine/game/tests/`), par nom : `carriers_stock_test.ts`, `age_carriers_test.ts`,
  `transport_test.ts`, `graph_carry_test.ts`, `mono_pickup_test.ts`, `mono_run_test.ts`.
- L'arbre de travail contient beaucoup de changements non commités d'autres travaux : pas de
  `git checkout`, `stash` ni `reset`.
