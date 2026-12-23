# Lot F4 : la fiche faite avant sa correction (EdouardZemb/ancrage-donnees#176)

Le lot F4 (issue EdouardZemb/ancrage-donnees#176, milestone « Les fiches de la semaine ») laisse
l'apprenante remplir dans l'application la fiche d'exercices de la semaine suivante avant que la
classe la corrige, sans que l'application lui en donne les réponses avant cette correction. Une
étiquette de données apporte la **fiche à venir**, sans aucune réponse ; ses saisies restent sur le
téléphone ; quand une seconde étiquette apporte la même fiche corrigée, l'application juge les
saisies, qui deviennent des réponses au journal, et les efface.

Ce document est la spec du lot, réécrite à sa clôture : ses décisions gardent leurs libellés, auxquels
le code renvoie. Le plan maître et les plans des deux tranches ont été supprimés à la clôture ; leurs
décisions sont reprises ici. **Le comportement est fixé par le code et les tests.** Les exemples sont
pris au cours d'exemple, ou inventés.

Les PR du lot : la spec et le plan maître (ancrage#122), la version N (ancrage#123, la `v0.26.0`),
le plan de la tranche 2 (ancrage#124), la version N+1 (ancrage#125), les corrections de la revue
finale (ancrage#130), le renommage de ce document (ancrage#131), puis la clôture. Au dépôt de
données : la notice composée (EdouardZemb/ancrage-donnees#245), la première fiche à venir
(EdouardZemb/ancrage-donnees#246), le ménage des feuilles qui ne venaient pas de la classe
(EdouardZemb/ancrage-donnees#247), la feuille de l'Unit 7 (EdouardZemb/ancrage-donnees#251).

## L'usage

1. Avant le cours, une étiquette de données apporte la fiche de la Unit suivante, sans aucune
   réponse. Dans « Arbeitsblätter », elle prend son rang par son numéro, avec la marque « vor der
   Korrektur ».
2. L'apprenante la remplit dans l'application, à la place du papier. Chaque saisie est gardée sur son
   téléphone, et nulle part ailleurs. « Abgeben » la rend : elle ne se rouvre plus qu'en lecture.
3. Pendant la correction en classe, elle la rouvre (« Ansehen ») et voit ce qu'elle a répondu.
4. Une fois la correction publiée, une seconde étiquette apporte la même fiche, avec ses réponses.
   L'application juge les saisies : chacune devient une réponse `anticipee` au journal, et elles
   quittent le téléphone. La fiche montre son score et son « Ergebnis », comme une fiche faite.

## Les décisions

### Les décisions d'Edouard

Du 03/11/2026 : l'usage ci-dessus ; la garantie (les réponses sont absentes de tout ce que la fiche
envoie au téléphone, les cartes du cours restant servies) ; l'étiquette ouvre la correction, deux
étiquettes par Unit ; l'accord de l'enseignante avant la première fiche à venir (donné, et étendu le
05/12/2026 à l'usage de ses feuilles) ; l'ordre, après F3 et avant F2.

Les six questions de la spec (04/12/2026) :

- **F4-C1.** Un mode à lui, `anticipee`, écarté des dérivations comme le pré-test.
- **F4-C2.** « Abgeben » fige la fiche, qui ne se rouvre plus qu'en lecture.
- **F4-C3.** La saisie d'une question ouverte reste après la correction, s'affiche quand
  l'apprenante se juge, et part à ce jugement. C'est l'exception à la règle de l'ADR-0015, qui dit
  que le jugement retire les saisies : elle s'écrit ici, un ADR ne se réécrivant pas (F4-E15).
- **F4-C4.** L'essai de la version N+1 sur le staging, sur la vraie fiche à venir fusionnée sur
  `main` des données, sans branche de données d'essai (réponse du 05/12/2026).
- **F4-C5.** Les textes allemands tels quels, relus ensuite avec EdouardZemb/ancrage-donnees#80.
- **F4-C6.** La méthode du modèle sans *superpowers* : une tâche à la fois, le test d'abord, la
  relecture d'un agent neuf avant chaque PR (réponse du 05/12/2026).

Le 06/12/2026, Edouard a décidé que les feuilles du cours de l'instance ne viennent que de la classe,
telles quelles : les feuilles écrites d'après le manuel ont été retirées
(EdouardZemb/ancrage-donnees#247).

### La spec

- **F4-S1. La forme écrite : un module `feuille-a-venir`.** Le fichier de la feuille de sa Unit, de
  type `feuille-a-venir`, sans aucune réponse ; l'analyse refuse toute clé de réponse, toute
  explication et tout statut. Par genre :

  | Genre | Corrigée | À venir |
  | --- | --- | --- |
  | `appariement` | `paires` : `id`, `terme`, `cible` | `paires` : `id`, `terme` ; et `cibles`, une par paire |
  | `classement` | `categories`, `elements` : `id`, `terme`, `categorie` | `categories`, `elements` : `id`, `terme` |
  | `qcm` | `questions` : `id`, `question`, `reponse`, `distracteurs` | `questions` : `id`, `question`, `options` (exactement 4, distinctes) |
  | `vrai-faux` | `affirmations` : `id`, `affirmation`, `vrai` | `affirmations` : `id`, `affirmation` |
  | `trous` | `liste` facultative, `phrases` : `id`, `texte`, `reponses` | `liste` facultative, `phrases` : `id`, `texte` |
  | `orthographe` | `mots` : `id`, `fautif`, `reponse` | `mots` : `id`, `fautif` |
  | `ouverte` | `questions` : `id`, `question`, `reponse` | `questions` : `id`, `question` |

  Une fiche à venir n'a pas de statut et ne compte jamais parmi les éléments « à vérifier »
  (invariant 9). Ses identifiants sont tirés et verrouillés dès la fiche à venir ; le `numero` est
  unique parmi toutes les feuilles du cours, à venir comprises. Les règles de structure des feuilles
  restent, et trois règles que les réponses imposaient sans les dire s'écrivent : une phrase a au
  moins un trou, un classement au moins une catégorie, une `liste` écrite au moins un mot.
- **F4-S2. La forme servie : un type de module à lui.** Le serveur sert `feuille-a-venir`, construit
  champ par champ. Un client de la version précédente ignore un type qu'il ne connaît pas, et le
  cours reste utilisable ; il aurait refusé tout le cours pour un module `feuille` privé de ses
  réponses. Les choix sont servis dans l'ordre écrit, celui du papier : la forme écrite ne portant
  aucune réponse, cet ordre ne trahit rien.
- **F4-S3. La garantie** tient par construction, chaque étage ayant son test : le modèle n'a aucun
  champ de réponse ; les schémas stricts refusent une clé de réponse avec son lieu ; le test des clés
  servies donne la liste exacte des clés du type ; `contenus:client` et le hook
  `scripts/cours-absent.ts` cherchent aussi les textes de la fiche à venir. Les cartes du cours, qui
  donnent une part des réponses, restent servies.
- **F4-S4. Le passage à la fiche corrigée.** La seconde étiquette porte le même fichier, de type
  `feuille`, les réponses ajoutées, les identifiants gardés (invariant 4). La saisie d'un élément
  retiré est effacée ; un élément ajouté reste « jamais répondu » ; une saisie qui n'a plus la forme
  de l'élément corrigé n'est pas jugée, et part. Aucune règle de l'analyse ne compare les deux
  fiches.
- **F4-S5. Le magasin local.** Les saisies vivent dans IndexedDB, dans le magasin `etat`, sous
  `saisies/<personne>/<cours>/<feuille>`, sans changer la version de la base : une montée ferait
  échouer l'ouverture par l'application que le retour arrière remet en service. Pour chaque élément,
  la saisie et son heure (`saisiA`, au format de `repondu_a`). Relues sans rigueur. `reserverA`
  efface celles d'une autre personne dès la version N ; la déconnexion les efface. Les saisies d'une
  fiche qui n'est plus au cours, ni à venir ni corrigée, sont effacées au chargement suivant d'une
  copie du cours lue au réseau.
- **F4-S6. Remplir la fiche.** « Ausfüllen », « Weiter ausfüllen » si une saisie existe, « Ansehen »
  une fois rendue, sans score. Le remplissage suit les tâches, avec « Weiter », sans rien juger ; une
  saisie simple par genre, sans glisser-déposer. Chaque saisie est rangée à chaque changement : le
  remplissage n'est pas une séance et ne retient pas la mise à jour. « Abgeben » fige la fiche
  (F4-C2) ; une fiche non rendue est jugée de même.
- **F4-S7. Juger, à l'arrivée des réponses.** Au chargement d'un cours dont une fiche corrigée a des
  saisies, une fois, sur l'appareil qui les a. Les règles de la fiche corrigée (F1-D4, F1-D5,
  F1-D7). La question ouverte n'est pas jugée par l'application (F4-C3). Une réponse par élément
  jugé, `resultat: { juste, mode: 'anticipee' }`, datée de la saisie. Les événements entrent au
  journal local et à la file, et les saisies jugées ou écartées quittent `etat`, dans une seule
  transaction.
- **F4-S8. Le journal : un mode à lui, que rien de ce qui se dérive ne compte.** `anticipee`, le
  onzième mode, suit la règle du pré-test (ADR-0014) : Leitner, FSRS, la série, les découvertes, le
  rapport de suivi et l'ajustement l'écartent ; seule la fiche le compte (score, état,
  « Ergebnis », « Fehler wiederholen »). L'ADR-0015 le décide ; le texte saisi n'entre dans aucun
  événement (ADR-0007).
- **F4-S9. Ce qui reste à l'écart.** Le Quiz et la Prüfung ne tirent rien d'une fiche à venir :
  `elementsTirables` lit `cours.feuilles`, qui n'a que les feuilles corrigées (F4-E7, F4-E15).
  L'aperçu ne la compte ni ne la montre. Le pré-test de « Heute » ne lit pas les réponses
  anticipées. Le planning cite la fiche par son identifiant, le même avant et après la correction.
- **F4-S10. La notice**, à la version N+1 : « Sur ton téléphone » et « Auf deinem Handy » disent ce
  qui reste sur le téléphone jusqu'à la correction ; la liste des modes ajoute la réponse anticipée ;
  `NOTICE_VERSION` change ; la classe est prévenue avant l'étiquette (ADR-0007).
- **F4-S11. La compétence `/feuille` en deux temps**, au dépôt de données : avant le cours, la feuille
  de la classe seule, en fiche à venir ; après la correction publiée, le même fichier, de type
  `feuille`, les réponses et les statuts ajoutés, sans toucher aux identifiants. Écrite après la
  clôture (ancrage-donnees#255).

### La version N, qui accepte (tranche 1, la `v0.26.0`)

- **F4-D1. Le mode.** `MODE_ANTICIPEE` entre dans `MODES_DE_REPONSE`, après `pretest`.
  `horsDesRevisions(evenement)` rend vrai pour `pretest` et `anticipee`, et remplace `estPretest`
  dans `journalDesRevisions` (`etat.ts`), `etat-tenu.ts` et `cartes-a-ajuster.ts` ; `pretest.ts`
  garde `estPretest`. `dernieresReponsesDatees` lit déjà tout.
- **F4-D2. L'ADR-0015**, « La fiche à venir » : il amende l'ADR-0013 et l'ADR-0014, et décide ce que
  le téléphone garde.
- **F4-D3. Le format écrit** (`schemas.ts`) : le module `feuille-a-venir`, strict, de la forme de
  F4-S1 ; l'union des genres a son message d'erreur.
- **F4-D4. Le modèle** (`modele.ts`) : `ModuleFeuilleAVenir`, `TacheAVenir`, `ElementAVenir`, sans
  champ de réponse ; chaque `switch` sur `module.type` a son cas (`statutsDuModule` rend
  `undefined`, `a-verifier.ts` ne le liste pas, `textesDuCours` prend tous ses textes).
- **F4-D5. L'analyse** (`analyse-feuilles.ts`, `resoudreFeuilleAVenir`) : les règles de F4-S1 ;
  « Attendu exactement 4 options. » ; aucun message ne cite un texte du cours. `controlerNumeros`
  compte les deux types de feuille ensemble.
- **F4-D6. L'instantané de référence** range les fiches à venir à part, sous une clé facultative :
  le JSON d'un cours qui n'en a pas reste octet pour octet celui d'avant.
- **F4-D7. La forme servie** (`servi.ts`) : `moduleServi` construit le type champ par champ ; le
  client en contrôle la forme (`FORME_DES_MODULES`), et la version N ne le montre nulle part.
- **F4-D8. Le cours d'exemple** porte une fiche à venir de tous les genres,
  `exemple-contenu/kueche/feuilles/blatt-02.yaml`.
- **F4-D9. La version** : la `v0.26.0`, en prod depuis le 05/12/2026.
- **F4-D10. L'appareil réservé à une personne** (`reserverA`) efface dès N les clés `saisies/` d'une
  autre personne.

### La version N+1, qui émet (tranche 2)

- **F4-E1. Les saisies, au domaine** (`src/domaine/feuilles/saisies.ts`, muté) :
  `{ rendue, elements: { [id]: { valeur, saisiA } } }`, la `valeur` selon le genre. Un texte vide
  retire l'élément. `lireSaisies` relit sans rigueur. `idsDeTacheAVenir` lit les éléments d'une
  `TacheAVenir`.
- **F4-E2. Le jugement, fonction pure** (`jugerLesSaisies(feuille, saisies, dejaAnticipees)`) : les
  verdicts et leurs heures, les saisies gardées (la question ouverte) et les écartées (F4-S4, et
  l'élément qui a déjà une réponse `anticipee`).
- **F4-E3. Le stockage** (`src/client/stockage/saisies-locales.ts`) : chaque geste est une
  transaction sur `etat`. `jugerEtRanger` ouvre `evenements`, `file` et `etat` dans une seule
  transaction : il relit les saisies et le journal, juge, range les événements contrôlés par
  `schemaEvenement`, et réécrit la clé avec les seules gardées. Un identifiant d'événement déjà au
  journal annule tout le passage : le journal ne fait que grandir (invariant 5). Deux jugements qui
  se croisent ne rangent jamais deux fois.
- **F4-E4. La fabrique d'événements** (`useProgression.ts`) : une réponse jugée porte l'unité de
  l'élément, `repondu_a` = `saisiA`, l'appareil de `identifiantAppareil()`.
- **F4-E5. Juger quand le cours change** : un effet de `useProgression` sur la personne, le cours et
  `duReseau`. Il tourne sur la copie de l'appareil, puis sur celle du réseau ; les événements entrent
  au journal en mémoire, la file est relue, l'envoi programmé. Un échec du stockage laisse les
  saisies.
- **F4-E6. Le ménage** (même effet) : les saisies d'une fiche qui n'est plus au cours, ni à venir ni
  corrigée, sont effacées, mais seulement sur une copie lue au réseau (`duReseau`, porté par l'état
  `pret` d'`EcranCours`) : la copie de l'appareil peut être plus ancienne que celle où la fiche
  était à venir. Une saisie gardée de question ouverte dont l'élément a déjà une réponse part aussi.
- **F4-E7. La préparation** (`prepare.ts`) : `CoursPrepare` gagne `fichesAVenir` ; `feuilles` ne
  change pas ; « Arbeitsblätter » paraît s'il y a l'une ou l'autre.
- **F4-E8. Le contexte des onglets** : un membre `saisies` (les fiches, `lues`, écrire, retirer,
  rendre), fourni par `useSaisies`. Les onglets ne touchent jamais la base. Tant que `lues` est faux,
  la fiche à venir ne s'ouvre pas : un champ ouvert vide remplaçait la saisie gardée.
- **F4-E9. La liste** (`onglets/Feuilles.tsx`) : la fiche à venir à son rang par `numero`, sa marque
  et son bouton.
- **F4-E10. Le remplissage** (`feuilles/RemplirFiche.tsx`) : les tâches dans l'ordre du papier, sans
  rien juger ; son état vit sous sa propre clé de la mémoire de l'onglet, sans prédicat de séance.
  Un genre inconnu est sauté (F1-D11).
- **F4-E11. La question ouverte** (`feuilles/TacheOuverte.tsx`) : la saisie gardée s'affiche
  au-dessus de la réponse modèle, sous « Deine Antwort vor der Korrektur », et part une fois
  l'auto-jugement rangé (F4-C3).
- **F4-E12. La notice** (`notice-gabarit.ts`) : F4-S10 ; le rapport de suivi et `cli-ajuster.ts`
  nomment aussi les réponses anticipées.
- **F4-E13. Le seuil du retour arrière** (`docs/exploitation.md`) : une fois N+1 en ligne, le
  serveur ne redescend plus sous la `v0.26.0`.
- **F4-E14. L'essai sur le staging** : le staging suit `main` du code et des données, la prod leurs
  étiquettes. N+1 s'essaie sur la vraie fiche à venir, puis sur sa correction.
- **F4-E15. Ce que la clôture reprend** : l'exception de F4-C3 à l'ADR-0015, et la formulation de
  F4-S9 ; toutes deux sont écrites ci-dessus.

## Les écarts

- **`idsDeTacheAVenir`** : le plan de la tranche 2 nommait `elementsDeTacheAVenir` ; la fonction
  rend les identifiants, et porte ce nom.
- **Le ménage attend la copie du réseau** (F4-E6) : la spec le faisait « au chargement suivant du
  cours ». La revue finale a montré qu'une copie ancienne de l'appareil pouvait effacer les saisies
  d'une fiche encore à venir.

## Ce qui est livré

Les onze critères de la spec (§ 5) sont tenus ; chacun a ses tests, du domaine (mutation à 98,67 % sur
`evenement.ts`, `etat.ts`, `etat-tenu.ts` et `saisies.ts`), du magasin, de l'onglet et de l'écran,
et un parcours Pixel 7 (`pnpm e2e:mise-a-jour`) : remplir, rendre, recevoir la correction, voir le
score. Edouard a essayé la version N+1 sur le staging, sur un téléphone Android, le 23/12/2026, sur
la fiche à venir de la Unit suivante : remplir, fermer, rouvrir par « Weiter ausfüllen », rendre,
relire.

## Ce que les revues ont trouvé

- **La revue finale** (tranche 3), par un agent qui n'avait écrit aucune tranche : aucun défaut
  bloquant, et quatre défauts mineurs : trois corrigés par ancrage#130, le quatrième laissé (AM-6). Le ménage pouvait effacer les saisies
  sur une copie ancienne de l'appareil (F4-E6) ; un champ ouvert avant la lecture des saisies les
  remplaçait (F4-E8) ; `jugerEtRanger` n'avait pas le dédoublonnage que F4-E3 promettait (LE-37).
  Elle a aussi relevé les écarts de documentation que la clôture règle.
- **La relecture des corrections**, par le même agent : justes ; un test attendait un délai, il
  attend un signal.

## Ce qui n'a pas été vérifié

- L'arrivée de la fiche corrigée sur le téléphone : le jugement, le score et l'effacement des
  saisies. Il s'essaie sur le staging quand la correction de la Unit suivante entre au dépôt de
  données, avant l'étiquette de N+1.

## Les limites

- Une écriture de saisie encore en vol pendant le jugement peut recréer la clé des saisies après
  lui : la fenêtre est minime ; au passage suivant, la saisie recréée est écartée si l'élément est
  déjà jugé, sinon jugée à une heure d'après la correction (AM-6).
- Une saisie se range en quelques millisecondes, sans attendre « Weiter ». Une application tuée dans
  cet intervalle perd la dernière frappe, jamais les précédentes. Le rechargement d'une mise à jour,
  lui, attend la fin de l'écriture (`attendreLesSaisies`).
- Une saisie retirée d'une fiche rendue reste possible par le code (`retirerLaSaisie`), que l'écran
  n'offre que pour la question ouverte jugée.
- Hors ligne, ou face à un serveur d'une autre version, le ménage attend la prochaine copie lue au
  réseau.

## Les suites

- La compétence `/feuille` en deux temps (F4-S11), au dépôt de données : faite
  (ancrage-donnees#255).
- La correction de la fiche à venir de la Unit suivante, une fois publiée ; son essai sur le staging.
- Prévenir la classe du changement de notice, puis l'étiquette `vX.Y.Z` de N+1, puis celle des
  données : des gestes 👤 d'Edouard.
- Sans urgence, dans ancrage#11 : la fenêtre de l'écriture en vol (AM-6) ; restreindre
  `retirerLaSaisie` à la question ouverte.
