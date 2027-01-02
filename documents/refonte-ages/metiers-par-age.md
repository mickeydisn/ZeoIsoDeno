# Métiers, stockages et porteurs par âge (contrat, 02/01/2027)

Demande du propriétaire. Ce fichier est la référence des agents : en cas de doute, il gagne ; s'il se trompe, s'arrêter et le dire.

Tout est commandé par un réglage `settings.ageWork` des règles. **Actif dans `iso-config/game-rules/` depuis le 02/01/2027**
(accord du propriétaire). Absent : chacun travaille partout, comme avant.

## 1. Notions
- **Âge du logement (H)** : `Citizen.lives.age`. Les logements de l'âge 7 (`grow_home7`, `tower`) passent de 6 à 7.
- **Bande d'un quartier** : de son âge jusqu'à l'âge avant le quartier suivant de la même famille. `grow_store5` et
  `grow_research5` : 5 et 6. `grow_store7`, `grow_research7` : 7 et plus. Récolte, mine, ferme : un seul quartier, donc tous les âges.
- **Âge d'un bloc** : champ `age` du bloc s'il est écrit ; sinon `gives.storeAge` ; sinon l'âge du bâtiment de travail
  (rôles post, workshop, school, nursery) ; sinon l'âge du quartier (déco, repos, relais, commerce, chemins, grands travaux).
  `study7` de `grow_research7` (bâtiment `study6`) porte `age: 7`.
- **Âge d'un métier (T)** : âge du bloc où l'on travaille, sinon âge du bâtiment.

## 2. Qui travaille où
- Ateliers, récoltes, mines, fermes, pépinières : permis si `H - 2 <= T <= H + 1`.
- Quartiers du savoir (tout métier dans un quartier de famille `research`) : permis seulement si `H = T`.
- Porteurs, transporteurs, commerce : tout le monde (interprétation : le propriétaire n'a cité que récoltes, ateliers et savoir).
- Robots : non concernés.
- Vitesse, réglable dans `ageWork` : même âge +15 %, toujours (sans condition de confort : dans les essais, personne ne le touchait) ;
  T = H+1 : -15 % ; T = H-1 : -10 % ; T = H-2 : -20 %. Remplace `HOME_SPEED` et le manque `old_home`, jamais en plus.
- Qui n'a plus le droit (il a changé de logement) quitte sa place. Personne ne déménage vers un lit qui lui interdit son métier.
- **Relève** : une place vide que nul sans travail ne peut prendre, alors qu'une personne permise travaille ailleurs à une place
  qu'un sans-travail peut tenir : on échange (une fois par seconde au plus, jamais quelqu'un que le joueur a placé).

## 3. Blocs permis
- Logements : comme aujourd'hui, âge courant et âges précédents.
- Ateliers, savoir, stockage : seulement les blocs dont l'âge est dans la bande du quartier. Les blocs déjà posés restent.
- Récolte, mine, ferme : inchangé.

- Une condition (`asks`) qui nomme un bloc interdit dans ce quartier ne compte plus ; s'il n'en reste aucun, rien n'est demandé.
- Le premier bloc d'un quartier (`first`) doit être permis : celui du savoir de l'âge 2 devient `long`, et de même ailleurs.

## 4. Stockages et porteurs
- Le porteur est lié au stockage de son quartier (le relais et la réserve du même quartier).
- Il ne porte que les choses dont l'âge est dans la bande du quartier, plus celles qu'un bloc de ce quartier liste (`accepts`).
- Toute course a son stockage à un bout : soit il rapporte chez lui ce qu'un atelier a fait (s'il y a la place), soit il porte
  de chez lui vers un atelier, une école ou un chantier qui en manque. Jamais atelier vers atelier, ni récolte vers atelier, ni école vers école.
- Échanges entre réserves (`conf.flow`) : permis si l'un des deux bouts est son stockage.
- Une réserve **sans porteur à elle** (réserve du savoir, tas isolé) est servie, comme si elle était à lui, par le porteur du même
  âge le plus proche : sinon ses matières y resteraient pour toujours.
- Les cueilleurs et le transporteur des camps portent toujours à la réserve la plus proche qui accepte : inchangé.
- Tapis mécaniques et trains : inchangés.

## 5. Blocages connus et réponses
| Blocage | Réponse |
|---|---|
| Les recherches qui ouvrent les maisons des âges 2, 3, 5, 6 et 7 coûtent un savoir fait seulement par des gens de cet âge (écorce, rouleau, carte, dépêche, puce) | Elles coûtent le savoir de l'âge d'avant, à valeur proche ; leurs recherches préalables aussi |
| `grow_store1` n'a pas de relais : le bois et la pierre ne bougeraient plus | Un bloc relais dans `grow_store1`, dès l'âge 2 |
| La tablette (âge 1) sert à toutes les recherches | Voulu : il faut garder des gens de l'âge 1, puis 2, 3, etc. |
| Les seuls porteurs de `grow_store7` (robots) coûtent un circuit, fait avec du plastique d'âge 7 que personne ne porterait | Un bloc relais dans `grow_store7` |

Preuve : `agent-tools/mayor/balance/reachable.ts` tient compte des logements (§2), des blocs permis (§3) et des relais (§4).

## 6. Le maire
- Il lit un **rapport des habitants** (`people/workReport.ts`) : par âge de métier, places voulues, tenues, vides faute de gens
  permis ; par âge de logement, lits, lits libres, gens sans travail ; et la moyenne des bonus et malus.
- **Lits** : il vise les lits dont les métiers ont besoin, âge par âge, et garde la marge actuelle de 10 au total, pas par âge.
  Trop de lits d'un âge et pas assez d'un autre : il en ferme ou retire d'un côté et en ajoute de l'autre.
- **Places** : il n'ouvre pas un poste que personne ne pourra tenir ; il prévoit d'abord le lit.
- **Stockages** : une réserve et des porteurs par âge de choses qui circulent, comptés par âge, placés près des ateliers qui
  s'en servent ; il regarde le trajet par la réserve, plus l'atelier voisin.
- **Graphe des besoins** (`mayor/know/plan.ts`) : un métier que personne n'a l'âge de tenir demande d'abord la maison de cet âge
  (sa recherche, son prix), avant ce que le métier fabrique. Un quartier de maisons loge 4 personnes dès qu'il est posé.
- Il ne fonde pas un quartier dont le premier bloc attend une chose que personne ne fabrique (sauf les maisons, pour la raison ci-dessus).
- Règles générales seulement, jamais un cas pour un âge, une matière ou un bloc.

## 7. Stocks et charges (02/01/2027, d'après `documents/stocks-porteurs.md`)
Le propriétaire a dit d'appliquer ce document : ses propositions (§4) et ses réponses proposées (§5) sont prises. Réglage à part,
`settings.haul` : `{ most: 60, bonusMost: 0.4, half: true, outStock: true }` ; absent, rien ne change. À essayer sur la même copie des règles.
- **Plafond** `most` : aucune charge portée par une personne ou un robot ne dépasse 60, tout compris (forme, écurie, équipement, charretier).
  Le charretier garde sa vitesse. Les trains ne sont pas concernés. Bonus choisi + bonus de quartier : `bonusMost` au total.
- **Collecte** (`half`) : le porteur part quand la sortie, moins ce que d'autres vont prendre, a au moins `min(moitié de sa charge, capacité de la sortie)`.
  À l'arrivée il regarde de nouveau et prend tout ce qu'il peut porter et que son stockage peut recevoir.
- **Apport** (`half`) : une entrée se remplit quand elle est au plus à moitié pleine (ce qui est en route compte comme là), puis **jusqu'au plein**,
  en plusieurs trajets si la charge est petite : l'état « en remplissage » est gardé par matière sur l'atelier, et sauvegardé.
  Charge du trajet : `min(charge, manque, disponible en réserve)` ; si la réserve a moins que le manque, on part avec ce qu'il y a.
- **Toujours permis, sans seuil** : vider un atelier bloqué ou éteint ; nourrir une entrée sous une fournée ; les chantiers ; les écoles et
  entrées trop petites pour que la moitié dépasse une fournée.
- **Sorties** (`outStock`) : même règle que l'entrée (24 à 60 selon les métiers de la cour), 160 avec un arrêt de train. Jamais moins que `outCap`.
- **Valeurs** (dans les règles) : recherche 4, 8, 12, 18, 24 ; équipement 3 × +15 % ; écurie +25 %.

## 8. Le maire règle les places des stockages (demande du propriétaire, 02/01/2027)
- Comme il règle les productions, il règle **la place donnée à chaque matière** dans les réserves, selon le besoin : ce qui est
  consommé, ce que demandent les recherches, chantiers et monument à venir, et le temps entre deux livraisons.
- Une matière dont on a peu besoin n'occupe qu'un petit nombre de piles ; une matière utile a toujours de la place.
- Quand la somme des besoins d'un âge dépasse les places de cet âge, il agrandit ou construit un stockage de cet âge ; jamais pour garder du surplus.
- Une seule source du besoin : la même que celle qui règle les productions. La place donnée coupe le surplus produit, jamais le besoin : si la place manque pour le besoin, il bâtit.
- Une matière qu'**aucun stockage de quartier n'accepte** (conserves, cristaux à l'âge 6) compte comme un manque tout de suite ; si le bloc qui
  la prend n'est pas découvert, le maire en fait d'abord la recherche. Les traverses vont dans le Rayonnage automatique (copie des règles).
- Ce que le joueur a réglé lui-même n'est jamais changé.

## 9. Comment un porteur choisit sa course (demande du propriétaire, 02/01/2027)
Réglage `settings.haul.choice` : `{ distance, fill, wait }` (les poids) ; absent, le choix d'avant.
- Toutes les courses permises (collecte, apport, échange entre réserves) sont comparées **avec une seule note**, au lieu d'un ordre fixe par sorte.
- **1. La distance compte le plus** : tout le trajet, de là où il est jusqu'au chargement, puis jusqu'au dépôt.
- **2. Ensuite le pourcentage de remplissage**, rapporté aux limites :
  - collecte : sortie de l'atelier pleine à x % (bloqué = 100 %) ;
  - apport : entrée de l'atelier vide à x % ;
  - réserve : matière à x % de la place qui lui est donnée (piles réglées) ou de la limite de production : plus elle manque, plus
    on va la chercher ; si elle est à sa limite, on n'en rapporte plus que pour débloquer un atelier.
- La priorité mise par le joueur passe toujours avant. Un chantier de quartier n'a pas ce réglage : il compte comme la plus haute, et le score le départage des ateliers urgents. Les seuils du §7 et les stockages par âge du §4 restent.
- Rien n'attend pour toujours : une course qui attend depuis longtemps gagne peu à peu (`wait`).
