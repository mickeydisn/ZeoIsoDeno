# Enquête : les chemins et les quartiers

Rien n'a été modifié. Chemins relatifs à `libs/`.

## 1. Aujourd'hui

**La cause : les règles et ce qu'on voit ne disent pas la même chose.**

- Pour les règles, un quartier est relié dès qu'un chemin touche n'importe quelle case, même un mur, de tous les côtés, sans regarder la hauteur (`engine/game/graph.ts:50` `doorsOf`).
- Mais les allées intérieures n'atteignent presque jamais le bord. Mesure sur 6 quartiers (graine 7, après 14 commandes, sans chemin autour) : sur 15 à 40 cases de bord par côté, 0 à 2 sont une allée ou une cour (jusqu'à 6 côté entrée). Environ la moitié du bord est pourtant libre (jardins, buissons).
- Là où aucune allée ne touche le chemin, les gens vont tout droit depuis le milieu (`graph.ts:212` `route`) puis contournent les murs (`walls.ts` `byCourts`), et aucun raccord n'est dessiné (`apps/game-iso2/web/js/play/network/courtSides.ts`).
- Deux chemins sur deux côtés opposés servent le quartier, mais on ne le traverse pas s'il n'y a pas d'allée de l'un à l'autre (`field.ts:66`).

**L'entrée** n'est choisie qu'à la naissance : côté longé par un chemin, sinon vers la caméra (`generator/building/grow/grow.ts` `courtStart`, `research.ts` `frontOf`). Ensuite la seule sortie voulue vers l'extérieur est la case devant cette entrée (`research.ts:1107`). Les autres chemins sont seulement évités.

**Tracer un chemin** (`web/gameUi/routing.ts`, `play/routeTool.ts`) :

- Toutes les cases du quartier sont interdites, cours comprises (`paths.ts:63` et `:89`, elles sont sautées sans message).
- En partant du quartier ou en finissant dessus, le tracé s'accroche à la case de bord la plus proche de l'autre bout, souvent un mur (`routing.ts:112`, `:211`). L'aperçu dit pourtant « Relie : … ».
- Refus : « Le sol est déjà pris ici. », « Pas de chemin possible. », « Rien à changer sur ces cases. », brouillard, pont, pente.
- À la pose, un petit chemin est tracé tout seul vers le village (`web/gameUi/build/extend.ts:46`, `placeAdvice.ts` `joinTiles`). Il n'est pas refait quand le quartier grandit.

**Croissance.** Un chemin du joueur est un obstacle (`growing.ts:354`) : le quartier le contourne, ne le rejoint pas, ne l'avale pas. Les allées sont recalculées à chaque agrandissement (`research.ts:1045-1110`, `winding` pour les allées sinueuses, `everyDoor` pour servir chaque porte ; `around` permet de bâtir aussi devant l'entrée). Seul le drapeau attire une allée (`research.ts:902` `spur`). Trois poseurs différents : `research.ts`, `yard.ts` avec `grow.ts` (`lanes`), `dense.ts` (réserves).

**Trajets et coût.** Les cours font partie du graphe au pas de la terre battue (`courts.ts:72`, `field.ts`) : on les traverse si c'est plus court. Les jardins non (`courts.ts`). Ne doivent pas ralentir (1 500 habitants à ×8) : la reconstruction du graphe quand chemins ou bâtiments changent (`graph.ts:108`), les trajets et réseaux gardés (`linkedTo`, `detour.ts:14`), les murs (`walls.ts`), le cache des cours de la page (`courtSides.ts`).

**Hauteurs.** Un chemin rejoint une cour s'il est au plus 1 niveau dessous ou 2 dessus (`courts.ts:86`) ; entre cours, 1 niveau (`field.ts:66`). Contre un mur, aucun contrôle. Le quartier tient les niveaux de ses bords (`quarterGround.ts` `growRange`), le terrassement du chemin doit s'y plier.

**Vieilles sauvegardes.** Sont gardés : les cases, l'entrée (`gate`), les chemins (`save.ts:480-500`). Les cours sont relues à partir des noms de tuiles : une règle calculée s'applique donc tout de suite.

## 2. Options

```
 A raccord             B anneau        D rue traversante
 ====.                 =========           ||
 [##|:##]              =[#####]=       [###||###]
 [##:::##]             =[#####]=       [###||###]
 [####:##].====        =========           ||
 . : allée ajoutée     = : chemin      || : chemin du joueur
```

| | Le joueur voit et fait | Comment | Fichiers | Effort, risques | Performance, sauvegardes |
|---|---|---|---|---|---|
| **A. Raccord automatique** | Il trace un chemin contre n'importe quel côté : une petite allée traverse le jardin jusqu'à la cour. On peut traverser le quartier. | Calculé, non enregistré : de la case de bord touchée, chercher par les cases libres la cour la plus proche (6 cases au plus, 1 niveau par pas), l'ajouter aux cours. Un par côté et par tronçon. | `courts.ts`, `courtSides.ts`, `paths.ts` (page), `routing.ts` | Moyen. Un côté tout en murs reste sans raccord ; le dessin sur jardin ; le raccord peut changer après agrandissement. | Recherche courte, seulement quand chemins ou quartier changent. Marche tout de suite sur les vieilles parties. |
| **B. Anneau autour** | Un chemin fait le tour et suit la croissance. | Poser des chemins au bord après chaque agrandissement. | `growing.ts`, `paths.ts`, rendu | Grand. L'anneau bloque la croissance (un chemin est interdit), coûte des matériaux, gêne rails et canaux, efface jardins. | Beaucoup de cases en plus, graphe plus lourd. Ajoute des chemins aux vieilles parties. |
| **C. Plusieurs entrées** | Il amène un chemin : une entrée s'ouvre là et le quartier la garde en grandissant. | Le générateur reçoit les points d'arrivée, garde un couloir libre et y mène une allée (comme `spur`). | `growTypes.ts`, `growing.ts`, `research.ts`, `grow.ts`, `dense.ts` | Moyen à grand. Trois poseurs ; entrées qui prennent de la place. | Nul en jeu. Effet au prochain agrandissement. |
| **D. Rue traversante** | Il trace à travers le quartier ; le chemin devient une rue, les maisons la bordent. | Autoriser un chemin sur les cases libres du quartier ; le générateur la voit comme une rue. | `paths.ts`, `routing.ts`, `growing.ts`, générateur, `save.ts` | Grand. Conflits avec maisons, enclos, champs ; hauteurs ; effacement et remboursement. | Rails et gros porteurs à travers : à mesurer. Rien ne change tant qu'on ne trace pas. |
| **E. Mélange conseillé** | A, puis C, puis D si l'envie reste. Pas de B automatique. | | | | |

## 3. Ordre conseillé

1. **Accrochage honnête** (petit) : en partant du quartier ou en y arrivant, `edgeTile` choisit une case devant une cour ou une ouverture, pas un mur. Seul, il n'aide que là où une ouverture existe.
2. **Raccord calculé (A)** (moyen) : le plus grand gain pour le risque le plus faible, sans toucher au générateur ni aux sauvegardes. Un exemple sur un seul quartier de maisons à montrer avant de généraliser. À livrer avec l'étape 1.
3. **Entrées gardées (C)** (moyen à grand) : le générateur connaît les arrivées, d'abord `research.ts` seul.
4. **Rue traversante (D)** (grand) : à spécifier à part.

Tests à viser : `engine/game/tests/courts_test.ts`, `grow_free_ways_test.ts`, `grow_slopes_test.ts`, `chemins_test.ts`, `web/gameUi/tests` (tracé).

**Risque principal** : A ajoute des passages que les porteurs empruntent, donc des trajets et parfois des réseaux nouveaux. Il faut garder peu de raccords, les mettre en cache et remesurer la ville de 1 500 habitants.

## 4. Décisions à prendre

1. Un raccord s'ouvre-t-il tout seul dès qu'un chemin longe un côté ? *Conseil : oui, gratuit, un par côté.*
2. Un mur touché par un chemin doit-il encore compter comme relié ? *Conseil : oui, pour ne rien casser.*
3. Veux-tu un tour de chemin automatique ? *Conseil : non.*
4. Les porteurs d'autres bâtiments peuvent-ils couper par un quartier ? *Conseil : oui, au pas de la terre battue, comme aujourd'hui dans les cours.*
5. Peut-on un jour tracer à travers un quartier (D) ? *Conseil : oui, mais après avoir joué avec A et C.*
