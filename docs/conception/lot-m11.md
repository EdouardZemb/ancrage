# Lot M11 : une réponse ne rejoue que son unité (ancrage#31)

Le lot M11 (issue ancrage#31, milestone « Le parcours et la mémoire ») fait qu'après une réponse
l'application ne recalcule que l'unité répondue, au lieu de rejouer tout le journal du cours. C'est la
suite du lot M3 (M3-R1 : « un cours entier attend que le rejeu ne recalcule que l'unité répondue »).
Le relevé du lot M3 sur un téléphone Android (13/11/2026) donnait, en FSRS, 189 ms pour 10 000
réponses et 541 ms pour 30 000, pour un seuil de 300 ms : un cours réel qui passerait en entier en
FSRS franchirait le seuil au fil de l'année. La mesure du cadrage, au poste, a montré que le coût est
dans le rejeu FSRS de toutes les unités, pas dans le tri : une seule unité se rejoue en moins d'une
milliseconde.

Son plan, à tâches et sans tranches, a été supprimé à la clôture, comme le veut la méthode. Ce
document en garde les décisions sous leurs libellés, parce que le code et les docs renvoient à
« M11-C<n> » et « M11-D<n> ». **Le comportement, lui, est fixé par le code et les tests.** Le lot ne
change ni le journal, ni son format, ni les routes, ni le manifeste, ni la notice, ni le stockage de
l'appareil : rien ne change pour l'apprenante, sauf la vitesse. Le plan est ancrage#100 ; le domaine
et la mesure sont ancrage#101 (PR 1) ; le client et la synchronisation sont ancrage#102 (PR 2) ; la
revue finale a porté ses corrections par ancrage#112.

## Les décisions

M11-C1 à M11-C10 sont les arbitrages d'Edouard du 28/11/2026 (« OK pour les défauts ») ; certaines
reçoivent une précision tirée du code, dite comme telle. M11-D1 à M11-D14 sont du plan.

- **M11-C1. Ce qu'on garde en mémoire.** `useProgression` garde l'état de chaque unité d'une réponse
  à l'autre. Après une réponse, une fonction pure du domaine recalcule entièrement la ou les unités
  touchées (moins d'une milliseconde chacune), sans garder la carte interne de FSRS. Précision du
  plan : la copie garde aussi, dérivés du même journal, le journal rangé, ses `id` et les réponses de
  chaque unité (M11-D4) ; ni stabilité, ni difficulté, ni carte `ts-fsrs`.
- **M11-C2. L'invariant 5.** Cet état gardé est une copie, refaite au lancement, et au changement de
  cours, de personne ou de réglages (algorithme, paramètres, examen, chapitres). Un test vérifie
  qu'elle égale le recalcul complet, l'ordre des clés compris. Sans ADR : la copie est un cache
  dérivé, qui se retire sans migration, et la décision est ici. Précision du plan : un changement de
  réglages se lit au changement du cours préparé, mémoïsé sur le cours servi, qui ne change que si
  son contenu change (`memeContenu`, `EcranCours.tsx`). Tout changement du contenu refait donc tout,
  même celui qui ne touche ni les réglages ni les chapitres (M11-D9).
- **M11-C3. La synchronisation.** Les réponses reçues se comparent par leur `id`, et seules les
  unités qui en reçoivent une nouvelle se recalculent, y compris pour une réponse datée d'avant (un
  autre appareil). Une synchronisation sans nouveauté ne recalcule rien.
- **M11-C4. Les autres calculs sur le journal.** Le journal est trié une seule fois par changement,
  et une nouvelle réponse est insérée à sa place. Les éléments rebelles sont recalculés par unité,
  comme les états. Le reste (réponses du jour, planning, comptes) lit ce journal trié partagé.
  Précision du plan : « le reste » le lit sans le trier de nouveau (M11-D2) ; il le parcourt encore
  (`reponduesLe`, `decouvertesLe`, `departDuPlanning`…), sans rien rejouer. Précision de la clôture,
  confirmée par Edouard (voir « Les arbitrages ») : M11-C4 vise le journal en mémoire ; la
  synchronisation relit et retrie encore le journal stocké sur l'appareil (« Les limites »).
- **M11-C5. Le seuil.** `/mesure` gagne la mesure du coût d'une réponse : 30 000 réponses, puis une
  de plus, tout le recalcul du domaine compris. Le seuil est de 300 ms en FSRS, relevé par Edouard sur
  Android. En CI, aucun test de durée, mais un test qui compte les unités recalculées. Précision du
  plan : « tout le recalcul du domaine » est chaque fonction du domaine que l'écran rappelle après
  une réponse, relevées dans le code : `apresNouveaux`, puis `unitesRebelles` et `reponduesLe` (les
  rebelles et les écartés du jour), `departDuPlanning`, et dans « Heute » `sansLesEcartes`,
  `duesDuJour`, `neuvesDuJour` (et ses `decouvertesLe`), `revisionsDuJour` et `pretestDuJour`. N'y
  sont pas `composerSeance`, qui ne tourne qu'avant le premier geste d'une séance, `posablesDuCours`,
  mémoïsé sur le cours, ni les calculs du client sur de petits ensembles (`ecartesDuMoment`,
  `cleDuJour`). La mesure chronomètre deux cas, une carte déjà vue et une carte neuve, qui refait
  l'ordre des clés (M11-D5) ; le seuil porte sur le plus lent des deux.
- **M11-C6. Le test d'égalité** tire ses journaux au hasard, avec une graine fixe. Ils comprennent
  des réponses datées d'avant, deux appareils, des doublons, des pré-tests et des examens (M11-D6).
- **M11-C7. Un examen remis** recalcule ses N unités.
- **M11-C8. Le contenu qui change.** Si le cours servi change (une unité qui change de chapitre en
  `par-chapitre`, par exemple), tout est recalculé. Les unités disparues sont traitées comme avant :
  elles restent dans l'état, et l'appelant les ignore.
- **M11-C9. La mutation.** La nouvelle fonction du domaine entre dans Stryker (groupe `domaine`). La
  partie client reste mince et elle est éprouvée par des mutants posés à la main. Précision du plan :
  les ajouts à `evenement.ts`, `etat.ts` et `ordonnanceur.ts` sont dans des fichiers déjà mutés ;
  `mesure-rejeu.ts` et `cours-invente.ts` restent hors de Stryker ; les tests qui rejouent des
  journaux entiers et ceux de la mesure sont écartés de la mutation (M11-D6, M11-D7).
- **M11-C10. Le découpage.** Un plan à tâches, deux PR d'implémentation : (1) le domaine et la
  mesure ; (2) le client et la synchronisation ; puis la revue finale et la clôture.

- **M11-D1. Le journal rangé** (`src/domaine/journal/evenement.ts`). `rangerLeJournal` rend un
  journal sans doublon, dans l'ordre du journal (`comparerPositions`), reconnu par un `WeakSet` du
  module, que lit `estUnJournalRange` ; un journal déjà rangé est rendu tel quel. Une copie
  (`[...journal]`, `slice`) n'est pas rangée. `placerDansLeJournal(journal, nouveaux)` refuse d'abord
  un journal qui n'est pas rangé (`RangeError`, « Le journal n'est pas rangé. »), même quand
  `nouveaux` est vide ; il place chaque nouveau par recherche dichotomique, ignore une position
  (instant et `id`) déjà présente, et assemble le résultat en une seule passe, en
  O(n + k log n), sans toucher `journal`. Un même `id` à un autre instant n'est pas vu ici : c'est
  `apresNouveaux` qui l'écarte. Le journal n'est pas figé (`Object.freeze` fait quitter à V8 le chemin
  rapide de `filter` et des autres parcours) : le type `readonly` en interdit l'écriture. Ni le
  format, ni `schemaEvenement`, ni le tri ne changent.
- **M11-D2. Le journal rangé se lit tel quel** (`src/domaine/progression/etat.ts`).
  `journalSansDoublon` rend un journal rangé lui-même ; sinon, comme avant,
  `fusionnerEvenements(evenements, [])`. Son type de retour devient `readonly Evenement[]`. Tous ceux
  qui lisent le journal partagé (`decouvertesLe`, `revisionsDuJour`, `reponduesLe`,
  `reponsesParJour`, `dernieresReponses`, `departDuPlanning`, l'état de Leitner et de FSRS) cessent
  ainsi de le trier, sans changer de signature.
- **M11-D3. Le rejeu d'un cours** (`src/domaine/progression/ordonnanceur.ts`). `rejeuDe(reglages)`
  rend `{ ordonnanceur, part }` : l'ordonnanceur d'aujourd'hui, et la part d'une unité dans l'ordre
  des clés qu'il rend (en `par-chapitre`, 0 pour une unité en FSRS et 1 pour une unité en Leitner,
  puisque la carte range les unités en FSRS d'abord ; sinon 0). `part` et la branche `par-chapitre`
  tirent d'une seule fonction privée le fait qu'une unité est en FSRS : les deux ne peuvent pas
  diverger. `ReglagesDOrdonnanceur` nomme le type des réglages.
- **M11-D4. La copie tenue** (`src/domaine/progression/etat-tenu.ts`, mutée). `EtatTenu` porte le
  rejeu qui l'a calculée, le journal rangé, ses `id`, les réponses de chaque unité hors pré-test
  (chaque liste un journal rangé), les états et les fautes ; chaque champ égale ce que rend le rejeu
  complet du même journal, l'ordre des clés compris. `etatTenu(evenements, rejeu)` est le rejeu
  complet. `apresNouveaux(tenu, nouveaux)` : (1) les inconnus, par `id`, le premier de chaque `id` ;
  aucun, et la même copie revient ; (2) le journal par `placerDansLeJournal`, les `id` copiés ; (3) les
  unités touchées, celles des inconnus qui sont des réponses hors pré-test ; aucune (un pré-test, un
  examen seul), et les cartes restent les mêmes objets ; (4) pour chaque unité touchée, sa liste
  reçoit ses inconnus, son état est `rejeu.ordonnanceur(liste).get(unite)`, ses fautes
  `fautesDuJournal(liste).get(unite)` : l'état d'une unité ne dépend que de ses propres réponses ;
  (5) toute autre unité garde le même objet (critère 1 de l'issue) ; (6) `recalculees` nomme les unités
  touchées ; (7) rien de `tenu` n'est modifié. `pourLeRejeu(tenu, rejeu)` rend `tenu` s'il vient de ce
  rejeu, sinon le refait en entier (M11-C8).
- **M11-D5. L'ordre des clés.** Une unité déjà présente dont la première réponse ne change pas garde
  sa place. Sinon (une unité neuve, ou une réponse datée d'avant la première de son unité), l'ordre
  se refait : les clés des états triées par `rejeu.part`, puis par la position de la première réponse
  de leur unité ; celles des fautes par cette position seule. C'est l'ordre du rejeu complet.
- **M11-D6. Les journaux tirés** (`src/domaine/progression/journal-tire.fixture.ts`) et le test
  d'égalité (`etat-tenu-tirage.test.ts`). Rien ne tire que `hasardDeterministe(graine)` : deux
  appareils à deux fuseaux, 30 réponses tirées dont cinq pré-tests, et cinq cas forcés (le jour local
  qui recule, une réponse datée d'avant toute autre, le même instant sur deux appareils, un examen
  remis avec ses quatre réponses, une unité neuve datée d'avant) ; des `id` mélangés ; une arrivée par
  lots, avec des synchronisations qui renvoient des copies déjà arrivées. Pour les graines 1 à 4 et
  pour chacun des trois rejeux (Leitner, FSRS, `par-chapitre`), chaque lot passe par `apresNouveaux`
  et se compare au rejeu complet de tout ce qui est arrivé. Le fichier est écarté de la mutation :
  ses rejeux entiers feraient survivre, après les avoir tous relancés, les mutants qui changent à
  l'identique le rejeu par unité et le rejeu complet. Les tests écrits à la main portent seuls le
  score d'`etat-tenu.ts`.
- **M11-D7. Le coût d'une réponse** (`cours-invente.ts`, `mesure-rejeu.ts`, `Mesure.tsx`). Un cours
  inventé, de textes inventés, préparé hors du chronomètre : une carte par unité du journal inventé,
  cent cartes jamais répondues et un planning daté dont l'étape de révision tombe le jour de la
  réponse de plus. `recalculDUneReponse` fait, dans l'ordre de l'écran, tout le recalcul de M11-C5.
  L'écran a trois tableaux de mêmes lignes et colonnes : « Rejeu complet », « Une carte déjà vue »,
  « Une carte neuve ». Le seuil y est écrit : une réponse de plus, sous 300 ms à 30 000 réponses en
  FSRS, carte neuve comme carte déjà vue. Le rejeu `par-chapitre` de la mesure lit le chapitre par la
  parité du rang : la carte neuve mesurée y prend le chemin le plus cher, l'ordre des clés refait.
  Depuis la revue finale, un crochet facultatif `surRejeu`, appelé hors du chronomètre, rend
  observable ce qu'a rejoué chaque colonne du rejeu complet.
- **M11-D8. Le seuil de la marche à suivre** (`docs/exploitation.md`, « Mesurer le rejeu sur un
  téléphone »). Le seuil du lot M3 portait sur le rejeu complet ; depuis le lot, il porte sur le coût
  d'une réponse. Le rejeu complet ne tourne plus qu'au lancement et au changement de cours ou de
  réglages : la marche à suivre le relève encore, sans seuil. Une valeur de 0 ms est sous la
  résolution de l'horloge du navigateur.
- **M11-D9. Le client** (`src/client/cours/useProgression.ts`). L'état React passe du journal à la
  copie. Le rejeu est mémoïsé sur le cours. `charger(lus)`, le lancement, refait la copie en entier
  (la copie d'avant d'abord : le premier reçu fait foi) ; `ajouter(nouveaux)`, une réponse, un
  examen ou une synchronisation, passe par `pourLeRejeu` puis `apresNouveaux`. Tous deux s'appellent
  après le `try` du stockage, chacun dans un `try` à part, qui signale l'erreur
  (`ancrage : le recalcul de la progression a échoué`) sans la prendre pour une panne du stockage :
  la réponse reste rangée, et la copie reçoit ce qui lui manque à la synchronisation suivante ou au
  lancement suivant. Les posables sont mémoïsés sur le cours. Au rendu, `pourLeRejeu(tenu, rejeu)` ;
  aucun effet ne range la copie du rendu dans l'état, qui reçoit le nouveau rejeu à l'arrivée
  suivante : après un changement de contenu, tout se rejoue deux fois au plus. Le type `Progression`
  ne change pas.
- **M11-D10. Le cours, les rebelles et le contexte des tests.** `rejeuDuCours(cours)`
  (`ordonnanceur-du-cours.ts`) ; `rebellesDuCours` reçoit les posables et les fautes de la copie,
  qu'il rend telles quelles ; `contexteDeTest` tient une copie à côté de son journal, et `enregistrer`
  y passe par `apresNouveaux` : les tests des onglets exercent le chemin par unité.
- **M11-D11. Les tests et les mutants.** Le test d'abord ; `etat-tenu.ts` muté par Stryker, chaque
  survivant tué ou dit équivalent ; le client et la mesure éprouvés par des mutants posés à la main ;
  le critère 1 se teste par `toBe`, jamais par `toEqual` seul ; des données inventées.
- **M11-D12. Ce qui ne change pas, et la version.** Ni le journal et son format, ni les routes, ni le
  manifeste, ni la notice, ni le stockage de l'appareil : la copie ne vit qu'en mémoire. Le retour
  arrière remet une image dont le client rejoue tout, devant le même journal et le même contenu
  (invariant 8). Aucune règle de version, aucune étiquette de données : la version qui porte le lot
  est la première `vX.Y.Z` posée après la fusion de la PR 2.
- **M11-D13. La pesée de la spec** (LE-27). Chaque critère de ancrage#31 et chaque arbitrage du
  cadrage pesé contre le plan ; aucun écart déclaré. La revue finale a trouvé une restriction de
  M11-C4 que cette pesée n'avait pas pesée (voir « Ce que les revues ont trouvé »).
- **M11-D14. Les cases de ancrage#11.** La PR 2 a coché celles de `rebelles-du-cours.ts` (les tris
  des rebelles, que `/mesure` ne chronométrait pas) et de `useProgression.test.tsx` (deux bases dans
  un même `it`) ; celles des phrases « boîtes de Leitner », du départage par `id` de `fsrs.test.ts` et
  de la durée du job `mutation (domaine)` restent ouvertes.

## Les écarts

Aucun écart à l'issue ancrage#31 ni au cadrage n'est déclaré. La revue finale a fait trancher la
portée de M11-C4 (le journal en mémoire, non le journal stocké) : Edouard l'a confirmée (voir « Les
arbitrages »), et la synchronisation est une limite.

## Ce qui est livré

- `src/domaine/journal/evenement.ts` : le journal rangé (`rangerLeJournal`, `estUnJournalRange`,
  `placerDansLeJournal`) ; `src/domaine/progression/etat.ts` le lit tel quel.
- `src/domaine/progression/ordonnanceur.ts` : `rejeuDe` et sa `part`.
- `src/domaine/progression/etat-tenu.ts` : la copie tenue, mutée (groupe `domaine`), avec
  `etat-tenu.test.ts`, `journal-tire.fixture.ts` et `etat-tenu-tirage.test.ts`.
- `/mesure` : `cours-invente.ts`, `mesure-rejeu.ts` (le coût d'une réponse, `recalculDUneReponse`,
  le crochet `surRejeu`) et `src/client/ecrans/Mesure.tsx` (trois tableaux) ; `docs/exploitation.md`
  dit le seuil.
- Le client : `useProgression.ts`, `ordonnanceur-du-cours.ts` (`rejeuDuCours`),
  `rebelles-du-cours.ts`, `contexte-cours.fixture.tsx`.

## Les relevés

**Le poste**, Windows, Chrome 158, le client construit de la PR 1, `/mesure`, 30 000 réponses,
médiane de cinq :

| | Leitner | FSRS | Par chapitre |
|---|---|---|---|
| Rejeu complet | 102,3 ms | 597,8 ms | 327 ms |
| Une carte déjà vue | 27,7 ms | 20,6 ms | 20,3 ms |
| Une carte neuve | 31,3 ms | 28,1 ms | 26,4 ms |

Sous Node, avec les mêmes réglages : rejeu 126, 738 et 438 ms ; carte déjà vue 37, 37 et 39 ms ;
carte neuve 45, 39 et 44 ms.

**Le téléphone Android**, au staging, `/mesure`, relevé d'Edouard :

Le 04/12/2026, staging à `1571cf4` (la tête de `main` après la PR 2 et la documentation qui l'a
suivie), médiane de cinq :

| | Réponses | Leitner | FSRS | Par chapitre |
|---|---|---|---|---|
| Rejeu complet | 1 000 | 3,8 ms | 24,1 ms | 14,7 ms |
| | 10 000 | 36,3 ms | 206,4 ms | 122,4 ms |
| | 30 000 | 105,3 ms | 612,1 ms | 363,5 ms |
| Une carte déjà vue | 1 000 | 5,9 ms | 3,6 ms | 3,3 ms |
| | 10 000 | 7,9 ms | 8,8 ms | 9 ms |
| | 30 000 | 17,2 ms | 16,6 ms | 16 ms |
| Une carte neuve | 1 000 | 4,9 ms | 4,4 ms | 4 ms |
| | 10 000 | 9,9 ms | 11,8 ms | 11,8 ms |
| | 30 000 | 18,1 ms | 18,4 ms | 18,5 ms |

À 30 000 réponses en FSRS, une réponse coûte 16,6 ms (carte déjà vue) et 18,4 ms (carte neuve), loin
sous le seuil de 300 ms : le critère 3 de l'issue est tenu. Le rejeu complet, à 612,1 ms, reste du
même ordre que le relevé du lot M3 sur le même téléphone (541 ms), mais il ne tourne plus qu'au
lancement.

**La première synchronisation d'un appareil neuf** (le journal local vide, puis tout le journal du
serveur par `ajouter`), relevé de la revue finale au poste, `journalInvente(30000, 2000, 1)`, médiane
de cinq :

| | ordonnanceur seul | `etatTenu` (le rejeu complet de la copie) | première synchronisation | rapport à l'ordonnanceur | rapport à `etatTenu` |
|---|---|---|---|---|---|
| Leitner | 76 ms | 119 ms | 148 ms | 1,95 | 1,24 |
| FSRS | 464 ms | 704 ms | 641 ms | 1,38 | 0,91 |
| par chapitre | 270 ms | 334 ms | 410 ms | 1,52 | 1,23 |

Avant le lot, chaque arrivée coûtait au moins `etatTenu` (la fusion triée, l'état, les fautes et les
réponses du jour, chacun avec son tri) : la première synchronisation coûte une fois ce que coûtait
chaque réponse. La PR 1 l'avait chiffrée de 1,3 à 2,1 fois « le rejeu complet », au poste chargé et
contre l'ordonnanceur seul.

## Ce que les revues ont trouvé

- Les revues de tâche ont renversé un arbitrage du tirage (l'arrivée de B, tirée par événement et
  non cumulée), fait éprouver par des tests les cas que la revue avait essayés à part, et tué les
  mutants de la mesure qui survivaient (la graine, le crochet `surReponse`, les colonnes vue et neuve
  à l'écran par un test d'ordre).
- La revue finale, sur `main` après la PR 2, a rejoué le test d'égalité sur les graines 1 à 200, sous
  deux modèles d'arrivée (1 200 rejeux lot par lot), sans aucune divergence, et n'a trouvé aucun
  défaut de comportement. Elle a trouvé :
  - **F1, important** : le critère 1 et le chemin rapide de M11-D5 n'étaient gardés par aucun test.
    Le test qui compte les unités recalculées lit `recalculees`, une déclaration, pas ce que le rejeu
    lit ; six mutants qui rejouaient ou relisaient tout le journal survivaient, dont les trois
    survivants de Stryker que la PR 1 disait équivalents. Deux tests les tuent : un journal piégé qui
    compte ses lectures, et un espion sur `part`. Stryker sur `etat-tenu.ts` : 98,86 % (87 sur 88),
    le seul survivant, `() => undefined`, étant équivalent (`NaN || comparerPositions(…)`).
  - **F2, important** : M11-C4 promet un tri unique par changement, et chaque synchronisation relit et
    retrie tout le journal stocké sur l'appareil ; la pesée M11-D13 ne le pesait pas. Edouard a
    confirmé que M11-C4 visait le journal en mémoire : c'est une limite.
  - **F3, F4, mineurs** : quatre survivants sur des promesses écrites (les fautes rendues telles
    quelles, les posables refaits avec le cours, la colonne « déjà vue », le rejeu complet par
    algorithme), tués par des tests de la PR de revue finale.
  - **F5, mineur** : un commentaire de `planning-du-cours.ts` rendu faux par le journal rangé.
  - **F6 à F8** : des suites (voir « Les suites »).

## Ce qui n'a pas été vérifié

- Le passage dans « Heute », au staging, sur le téléphone Android d'Edouard (04/12/2026) : quelques
  réponses, une faute, aucun changement vu, ni dans le parcours ni dans la vitesse. Le parcours
  complet (l'aide d'un rebelle, l'écran de fin, l'état de la synchronisation) n'a pas été suivi pas à
  pas.

- Les mutants de la mesure qui restent non éprouvés : la copie refaite dans le chronomètre, `etatTenu`
  chronométré avec la réponse, et le nombre de répétitions (cinq). Ils ne changent aucun résultat
  qu'un test lise.
- La liste des passes de la mesure est tenue à la main contre le code de « Heute » (M11-C5) : une
  passe ajoutée à l'écran par un lot suivant n'est pas vue par un test.

## Les limites

- **Le rejeu complet au lancement** reste au coût du lot M3 (hors périmètre de l'issue) ; il est à
  mesurer quand un cours entier sera en FSRS.
- **Un lot qui touche presque toutes les unités**, comme la première synchronisation d'un appareil
  neuf, coûte un rejeu complet (voir « Les relevés »), une fois par appareil.
- **Tout changement du contenu servi**, même sans réglage touché, rejoue tout, deux fois au plus
  (M11-D9).
- **En `par-chapitre`**, la liste d'une unité se retrie dans l'ordonnanceur (une quinzaine de
  réponses).
- **La synchronisation** relit et retrie encore tout le journal local à chaque passage
  (`journal-local.ts`, `evenementsDuCours`), et copie les `id` de la copie avant de savoir s'il y a du
  neuf : M11-C4 ne vaut que pour le journal en mémoire.
- **La mesure suit « Heute »** : une réponse dans un autre onglet refait moins de passes
  (Arbeitsblätter : `dernieresReponses`, un parcours du journal).

## Les suites

Elles sont dans ancrage#11, sous « Les suites du lot M11 » : le rejeu complet au lancement, à mesurer
quand un cours entier sera en FSRS ; la première synchronisation d'un appareil neuf, au coût d'un
rejeu complet ; la synchronisation qui relit et retrie tout le journal local ; un changement de
contenu qui ne touche ni les réglages ni les chapitres, et rejoue tout ; la copie des `id` à chaque
synchronisation (F6) ; la dépendance des rebelles au jour, sans test (F7, antérieure au lot) ; un
second modèle d'arrivée dans le test d'égalité (F8).

## Les arbitrages

Les arbitrages d'Edouard du 28/11/2026 (« OK pour les défauts ») portent M11-C1 à M11-C10. Celui du
04/12/2026 confirme que M11-C4 visait le journal en mémoire (F2 de la revue finale), et décide de
la porte du 3e constat du motif « valeur gardée sans test ni mutant » (LE-29, LE-30).

La version attendue pour le lot est la `v0.23.0`, à Edouard ; aucune étiquette de données n'est à
poser.
