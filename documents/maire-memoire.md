# La mémoire des changements du maire

Une ligne par changement de comportement, écrite avant de coder, complétée après la tournée. À lire avant tout nouveau
changement : si le thème y est déjà deux fois, on ne corrige plus, on cherche la cause commune (skill `update-mayor`).
Verdict : gain, perte, mixte, non prouvé.

| Thème | Changement (code) | Problème visé | Effet vu ensuite | Verdict |
|---|---|---|---|---|
| Raisons | chaque souhait écarté dit pourquoi (2c33235b5) | blocages illisibles | les causes suivantes se lisent grâce à lui | gain |
| Lieux | une seule règle pour placer les ateliers (e163e1c3b) | places prises par le mauvais atelier | tournée 3 : vallée et mer à l'âge 7 ; mais un quartier de mines vide interdit toutes les autres mines | gain, avec une faute |
| Lieux | mine permise sur la place du village (1cdb6b608) | montagne bloquée à l'âge 2 | débloquée | gain |
| Stocks | place jugée ressource par ressource (56e4cb932) | réserves pleines d'une seule chose | montagne jusqu'à l'âge 7 | gain |
| Carte | gisements connus dès le début (ad8e35e46) | mêmes recherches refaites | pas de tournée à elle seule | non prouvé |
| Stocks | un seul chiffre à garder (1416c604c) | trop de fer | tous le lisent, mais il bouge sans arrêt et tout bouge avec lui | non prouvé |
| Postes | un poste seulement s'il y a du travail (1416c604c) | habitants sans travail | tournée 4 : l'atelier attendu est fermé, la ville perd la moitié de ses habitants | perte |
| Postes | porteurs selon les transports (0eb41f529) | 100 porteurs pour 40 utiles | même nombre de quêtes, plus de gens sans travail visibles | mixte |
| Échecs | se débloquer par quatre pas (0eb41f529) | blocages réparés un par un | tournée 4 : 72 min sans rien proposer ; fonde des quartiers vides au loin | non prouvé |
| Vitesse | longues recherches coupées (0eb41f529) | jusqu'à 12 s de réflexion | 1,2 à 2,4 s | gain |
| Postes | ce que l'objectif attend reste ouvert (f7d42b33d) | tournée 4 | vallée et mer à l'âge 6, montagne bloquée, gens sans travail de retour | mixte |
| Lieux | un seul état par quartier ; un refus ne vaut que pour un minerai ; pas de quartier de mines sans sa mine | montagne bloquée au charbon (tournées 3 et 5) | petite tournée : le charbon passe dans les deux parties bloquées, le cuivre dans celle de la tournée 5 | gain en petite tournée |
| Postes | un plan des postes tiré des buts, un seul écrivain (`know/posts.ts`) | réglages qui balancent, postes attendus fermés | tournée 6 (arrêtée sur demande vers 570 min) : âges 6/5/6, sans travail 1/14/0 contre 104/105/74, âge 2 plus lent | gain sur les sans-travail, perte à l'âge 2 |
| Postes | ce qui est attendu prend toutes les places utiles que les autres laissent ; la graine ne ferme plus un atelier une fois les réserves regarnies | planches attendues avec 1 personne et des libres ; ateliers fermés 20 min pour une graine revenue | reprises d'âge 2 (165 min, avant → après) : âge 3 à 136 → 142 (vallée), jamais → 161 (montagne), jamais → 171 (mer) | gain : tournée 7, âges 7/7/6, sans travail 11/5/0 ; âge 7 de la vallée à 639 min (tournée 5 : 838, record 559), montagne 648 (record d'avant 829) |
| Lieux | un quartier vide sans terrain pour l'attendu est démonté ; une mine rendue faute de place n'est pas recommandée (`cramped`, `scrap`) | mer arrêtée à l'âge 6 : radio sans place 73 min, mine de charbon rendue 175 fois | reprise de 30 min : radio commandée et bâtie, 27 radios ; une réflexion de 38 s à la refondation | gain : tournée 8, vallée 639 → 514, mer bloquée → 490, bois brûlé divisé par deux ; montagne arrêtée par un enclos vide |
| Postes | la façon la moins chère : coût en matière de base (`know/ways.ts`) ; la chère ferme quand la moins chère tient et couvre l'attendu ; recherche ou bâtiment proposé si l'économie est grande | bois brûlé en briquettes, planches du charpentier | pas encore joué | gain : tournée 8, vallée 639 → 514, mer bloquée → 490, bois brûlé divisé par deux ; montagne arrêtée par un enclos vide |
| Stocks | le chiffre à garder d'un bien fabriqué est borné par ce que les buts prennent encore (rien = 0) | surplus de caisses, poulies, pistons | pas encore joué | gain : tournée 8, vallée 639 → 514, mer bloquée → 490, bois brûlé divisé par deux ; montagne arrêtée par un enclos vide |
| Démarrage | ce qu'un atelier attend pour démarrer (premières bêtes) passe avant les autres travaux des mains ; sans paire : 1 personne au plus, pas d'agrandissement (`beastless`) | montagne arrêtée au fromage (tournées 6 et 8) : enclos à chèvres vide, 18 personnes, le travail « herds » jamais atteint | rejeu de 3 min : 4 bêtes, 27 laits | gain sur le fromage : tournée 9, la montagne passe à l'âge 7, mais en 880 min |
| Porteurs | les gens encore libres après tous les postes portent tant qu'un bien de la chaîne s'entasse (`jammed`) ; au-delà des places, l'envie d'un entrepôt les voit (`know/posts.ts`) | âge 2 en 206 min : 4 places de porteurs pleines, 9 à 31 libres (mer t7, montagne t8) | pas rejoué | sans effet en tournée 9, retirée : les places manquent, pas les gens voulus |
| Porteurs | quand il manque 4 places de porteurs et que 4 personnes sont libres (`shortPlaces`), le bloc relais d'un entrepôt debout passe avant un nouveau quartier et se paie sur ce qui est gardé (`lever/carriers.ts`) | montagne t9, âge 2 : l'envie demandait surtout un quartier neuf (60 « sans place », 80 planches ou pierres taillées) au lieu du bloc à 6 bois et 2 cordes | rejeu de 5 min : 4 à 8 places (partie d’origine : 6 à 125 min, 8 à 165) | gain d'ensemble : tournée 10, vallée 506 → 469, montagne 880 → 583, mer 533 → 538 |
| Habitants | tout porteur d'un poste est voulu, charretiers compris (`know/demand.ts`) | mer t9 : charretiers oubliés, 10 départs puis lits fermés, 114 habitants pendant deux heures | rejeu de 5 min : 114 → 120 | gain d'ensemble : tournée 10, vallée 506 → 469, montagne 880 → 583, mer 533 → 538 |
| Trains | la réserve au bout d'une ligne qui ne peut plus décharger est réservée à ce que la ligne apporte (`lever/trains/lines.ts`) | montagne t9 : train plein de charbon devant une réserve comble, aciéries vides, mine « assez » | seul l'ordre donné est vérifié, le charbon qui arrive ne l'est pas ; la réserve reste réservée si la ligne disparaît | gain d'ensemble : tournée 10, vallée 506 → 469, montagne 880 → 583, mer 533 → 538 |
| Lieux | un quartier au terrain encore inconnu ne fait plus attendre : un autre quartier passe avant, sinon un neuf (`place/quarters.ts`) | montagne t9 : serre à cristaux, 73 min | pas rejoué ; ce qui avait débloqué la partie n'est pas établi | gain d'ensemble : tournée 10, vallée 506 → 469, montagne 880 → 583, mer 533 → 538 |
| Buts | réglage « direct » : droit au monument sans les quêtes (103a59cc8) | les quêtes ne débloquent rien, le monument commence tard | tournée 10 : montagne 569 contre 583, mer 677 contre 538, vallée arrêtée à l'âge 5 | mixte, plutôt perte |
| Recherche | la monnaie des recherches (`know/coin.ts`) : son atelier est fondé et pourvu d'abord, ses matières gardées et apportées | chaque âge attend quelques pièces du bien qui paie ses recherches : 238 min sur 469 (vallée), 302 sur 583 (montagne) | essai de 60 min, vallée : terre cuite à 54 au lieu de 84, 30 habitants au lieu de 15. Y ajouter le prix de l'atelier : 49, mais 14 habitants, retiré | perte, retirée : tournée 11, vallée 469 → 491, montagne 583 → 656, mer 538 → 570 ; l'attente visée monte (239 → 265, 302 → 338, 227 → 302), famines 4 → 17 |
| Place | un atelier attendu a toujours sa place : un quartier la garde (`crowds`), sinon un quartier de plus, éclairé ensuite (`lever/power.ts`) | 8 parties complètes sur 24 bloquées pour de bon, 5 sur la radio : quartier des sciences plein ou sans courant | ville du bord de mer reprise au blocage : radio 7 min après, âge 7 atteint ; montagne encore bloquée | à juger sur 24 parties |
| Mémoire | une chose mise de côté sans matière qui manque n'est plus refusée pour toujours ; un bloc est retenu avec son quartier | montagne : la centrale qui devait éclairer la radio refusée à jamais | reprise au blocage : radio faite, âge 7 à 699 min | à juger sur 24 parties |
| Cercle | une voie dont le prix attend la chose voulue n'en est pas une (`place/quarters/circle.ts`) : un quartier de plus | vallée : parchemins ← place ← poutres ← recherche ← parchemins | reprise au blocage : alchimiste 3 min après | à juger sur 24 parties |
| Loin | ce qui dort dans une réserve que ni rue ni train ne joint ne compte pas comme assez, le maire l'apporte ; pas de tas près d'un arrêt de train | montagne : 309 charbons au loin, ville à 0, pas d'acier en 130 min | reprise au blocage : acier fait, observatoire bâti | à juger sur 24 parties |
| Courant | un quartier qu'on ne peut plus éclairer ne compte plus comme à éclairer ; tous les autres sont essayés, puis un quartier de plus (`lever/power.ts`) | 24 parties : 3 des 17 premières finies bloquées sur la radio, toutes avec une marge de 8 | deux villes reprises au blocage : radio faite, âge 7 à 641 et 695 min | à juger sur 24 parties |
| Marge | marge d'habitants (`demand.spare`) de 3 à 10, décidée par l'utilisateur, plus comparée | 162 parties courtes : 8 gagne 30 min jusqu'à l'âge 6 | lampes automatiques au 3e bloc, hors du maire | à juger sur 12 cartes différentes |
| Refus | un bloc refusé faute de sol, ou un quartier plein, n'est plus candidat, un seul test pour tous (`place/quarters/fit.ts`) ; puis le suivant, puis un quartier de plus | 12 cartes : 8 à l'âge 7 ; 3 villes redemandaient sans fin le même acte refusé | reprises au blocage : vallée 2 à 606 min, île 3 à 776 min | à juger sur 12 nouvelles cartes |
| Terrain | sans place à la taille moyenne, le quartier est fondé plus petit (`place/land/search.ts`, `trial.ts`) | île 1 : scriptorium refusé 48 fois, 995 places bonnes pourtant | reprise à l'âge 3 : âge 7 à 531 min | à juger sur 12 nouvelles cartes |
| Cercle | une chose mise de côté faute d'un bien redevient possible dès que son propre prix est en stock (`know/memory.ts`) | montagne 2 : ateliers mis de côté « faute de radio », la radio venait d'eux | reprise au blocage : âge 7 à 665 min | à juger sur 12 nouvelles cartes |
| Étape | ce que la prochaine étape du monument ou un chantier attend n'est plus pris par les ateliers qui font autre chose (`know/stage.ts`), sauf la faim | montagne 3 : 11-61 fils en stock pendant 50 min, 350 fabriqués, la radio prenait tout | reprise au blocage : mât non payé à 632 → payé à 613 | gain : tournée 14, 10 parties sur 12 à l’âge 7 |
| Sous-produit | un sous-produit manque dès qu'il est sous ce que la ville garde, son atelier reste ouvert même si son produit principal suffit (`know/demand.ts` `left`) ; une voie n'est fermée que si les autres couvrent le manque | montagne 3 : 6 menuisiers fermés 2 h, 3 sciures pour 47 voulues, plus de papier | reprise à 480 : dépêches 0 → 66 | gain : tournée 14, 10 parties sur 12 à l’âge 7, avec le moulin à sciure |
| Courant | le maire mesure la portée d'un poteau du même point que le jeu (`place/currents.ts`) | tournée 14, île 3 : laboratoire à 7,00 cases pour le maire, 7,52 pour le jeu ; radio sans courant 72 min, blocage | reprise au blocage : âge 7 à 617 min | gain : tournée 15, 11 parties sur 12 à l’âge 7 |
| Essais | ce qui aide sans fabriquer le bien (courant) se juge quartier par quartier (`lever/means.ts`) | tournée 14, vallée 2 : centrale refusée 33 min parce que bâtie ailleurs sans effet | reprise à l'âge 6 : âge 7 à 471 min, arrêtée à 507 avant | gain : tournée 15, 11 parties sur 12 à l’âge 7 |
| Courant | le maire pose le drapeau du joueur : le poteau pousse vers le laboratoire, ou le laboratoire vers le poteau (`lever/power.ts`) | tournée 15, montagne 3 : poteau du mauvais côté, à 7,5 et 8,9 cases pour une portée de 7 ; six laboratoires fondés pour rien | reprises : âge 7 à 559 min depuis le blocage, à 533 min depuis l'âge 6 | à juger sur 12 nouvelles cartes |
| Refus | un moyen de déblocage refusé faute de place est réessayé quand le terrain a changé, comme tous les autres refus (`act/scarce.ts`) | il regardait un échec sous un nom que personne n'écrit : il ne réessayait qu'après une recherche ou un agrandissement | mêmes ordres dans les 13 villes figées sur 6 min | à juger sur 12 nouvelles cartes |
| Échanges | un avant-poste est une source comme une autre, pesée contre la ville (`lever/villages.ts`) ; marchands, limites et trains suivent le plan, un seul écrivain (`act/villages.ts`) ; l'ancien réflexe est retiré | un réflexe ouvrait les routes avec des limites fixes de 15 et 60, sans regarder les buts ni poser de train | pas joué, sur demande : types et tests seulement | à juger sur 12 nouvelles cartes |
| Échanges | ce qui dort en réserve, ni gardé ni demandé, ne coûte plus que le trajet du marchand (`know/trades.ts`, `asleep`) | essai des nouvelles règles : aucune route ouverte en 4 parties, 241 peaux dormaient mais étaient comptées à leur plein prix | reprises de l'âge 3 : 2 routes ouvertes, 312 pièces reçues en 40 min ; tournée 16 : 8 villes sur 12 ouvrent 1 à 4 routes, 1 200 à 4 200 pièces reçues avant l’arrêt ; seulement des villages des âges 2 et 3, échanges ouverts puis fermés 2 à 6 fois | gain, à compléter |
| Recherche | un bien fait à la main ne compte comme possible que si ses matières le sont aussi (`act/studies.ts`, `made`) | « outils de fer » lancée sans fer, pour deux charnières : arrêtée 30 à 55 min dans 3 villes sur 3 | reprises d'une heure : arrêt total 46 → 18, 30 → 40, 42 → 37 min ; plus de quêtes dans les trois ; tournée 16 : la charnière arrête encore les recherches de l’âge 3, 27 min par ville | mixte |
| Lieux | faute de place là où un bien pousse, le quartier le moins utile à cet endroit cède son terrain, si d'autres font déjà tout ce qu'il ramasse ; un à la fois (`act/giveWay.ts`, dernier pas de `act/scarce.ts`) | tournée 16, îles 2 : plus de résine à l'âge 6, tous les quartiers près des pins pris par des métiers qui ne vont pas avec ; 84 min d'attente | reprise du blocage : repart en 12 min, deux camps remplacés, âge 7 à 716 min ; mêmes alertes dans les villes figées | à juger sur 12 nouvelles cartes |
| Retiré | ramasser à la main ce qu'aucun poste ne peut prendre (essai du même blocage) | îles 2, résine | refusé par le propriétaire : pas de récolte à la main à ce stade ; jamais enregistré | retiré |

## Essayé et retiré avant ce tableau (29 et 30 décembre 2026)

| Essai | Résultat |
|---|---|
| tas « Importer » près des ateliers, ou pour les produits finis | +2,9 % de biens, sous le hasard (environ 4 %) |
| quête payable posée avant le portage | attente divisée par deux, mais perdue en recherches |
| garde-manger des ateliers | pas de gain clair |
| compter dans l'attente les commandes en cours | mieux à l'âge 2, moins bien aux âges 3 et 5 |
| juger une action après 12 minutes au lieu de 6 | un peu moins bien |
| porteurs réglés par petits pas, usage mesuré dans le chiffre à garder | boucles : la ville se réglait sur ce qu'elle venait de provoquer |

## Thèmes qui tournent en rond (30 décembre 2026)

| Thème | Fois repris | Cause commune |
|---|---|---|
| Habitants et postes | 8 | plusieurs règles ferment et ouvrent le même poste |
| Où poser une mine | 7 | « quartier vide ou plein » a quatre définitions |
| Stocks | 7 | le chiffre à garder n'a pas de frein |
| Échecs et nouveaux essais | 6 | plusieurs mémoires, sans nouvel essai garanti |

À retenir : trois gros changements sans petite tournée pour chacun (avant la tournée 4), et plus personne ne sait lequel a
cassé. Chaque changement passe d'abord seul une petite tournée d'un ou deux jours ; la grande tournée les essaie tous ensemble.

### Tournées 7 à 9 : ce qui revient sans avoir été réglé
Attentes de 8 min et plus sur neuf parties : bois 261 min (8 parties sur 9), cristal 214 (8), radio 208 (6), minerai de cuivre
127 (8, mêmes durées à la minute près en tournées 8 et 9), pièce de machine 114 (6). Deux tiers des minutes viennent de deux causes :
commencé trop tard (recherche ou atelier absent quand le but arrive) et atelier debout qui tourne mal. Les corrections ont visé à
chaque fois le blocage qui avait arrêté une ville, pas ces deux causes.
