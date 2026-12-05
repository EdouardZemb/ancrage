# Lot F4 — la fiche faite avant sa correction : la spec

- **Statut** : projet du 04/12/2026. Le plan suit les défauts du § 8 tant qu'Edouard n'y a pas
  répondu autrement.
- **Issue** : EdouardZemb/ancrage-donnees#176 (milestone « Les fiches de la semaine »). L'issue
  demande une spec avant le plan : un nouveau type de module, un magasin local et un changement de
  notice.
- **Ce qui la suit** : le plan du lot, dans `.claude/plans/`, puis, à la clôture, `lot-f4.md`, qui
  reprend les décisions que le code cite (« F4-D<n> ») ; cette spec y est alors fondue.

Les exemples sont pris au cours d'exemple, ou inventés. Aucun texte du cours de l'instance n'y
paraît.

## 1. L'usage

L'apprenante veut faire dans ancrage la fiche d'exercices de la semaine suivante avant que la classe
la corrige, sans que l'application lui en donne les réponses avant cette correction.

1. Avant le cours, une étiquette de données apporte la **fiche à venir** : la fiche de la Unit
   suivante, **sans aucune réponse**. Dans « Arbeitsblätter », elle paraît en tête de liste, avec une
   marque « vor der Korrektur ».
2. L'apprenante la remplit dans l'application, à la place du papier. Chaque saisie est gardée **sur
   son téléphone**, et nulle part ailleurs.
3. Pendant la correction en classe, elle rouvre la fiche et voit ce qu'elle a répondu.
4. Une fois la correction publiée (la « Lö. » de l'enseignante), une seconde étiquette de données
   apporte la même fiche, **avec ses réponses**. L'application juge alors les saisies gardées :
   chacune devient une réponse au journal, et les saisies sont effacées du téléphone. La fiche
   montre son score et son « Ergebnis », comme une fiche faite.

## 2. Ce qui est décidé (03/11/2026, Edouard)

1. **L'usage** : celui du § 1. La notice change d'une ligne, « Sur ton téléphone », et la classe en
   est prévenue.
2. **La garantie** : les réponses sont absentes de tout ce que la fiche envoie au téléphone, et pas
   seulement de l'écran. Les cartes du cours, qui en donnent une part, restent servies.
3. **L'ouverture de la correction** : c'est l'étiquette qui apporte les réponses. Deux étiquettes par
   Unit : l'une avant le cours, l'autre une fois la correction publiée.
4. **L'accord de l'enseignante** : l'apprenante lui demande, avant la première fiche à venir, si elle
   accepte que sa fiche soit diffusée avant sa correction.
5. **L'ordre** : après F3, avant F2 (EdouardZemb/ancrage-donnees#91).

## 3. Les décisions de la spec

### F4-S1 — La forme écrite : un module `feuille-a-venir`

Une fiche à venir est le fichier de la feuille de sa Unit (`feuilles/unit-NN.yaml`), de type
`feuille-a-venir`, sans **aucune réponse**. Le transcripteur n'a pas encore la correction : la forme
écrite ne peut pas la porter, et l'analyse refuse toute clé de réponse.

| Genre | Corrigée (aujourd'hui) | À venir |
| --- | --- | --- |
| `appariement` | `paires` : `id`, `terme`, `cible` | `paires` : `id`, `terme` ; et `cibles`, la liste des cibles, une par paire |
| `classement` | `categories`, `elements` : `id`, `terme`, `categorie` | `categories`, `elements` : `id`, `terme` |
| `qcm` | `questions` : `id`, `question`, `reponse`, `distracteurs` | `questions` : `id`, `question`, `options` (exactement 4, distinctes) |
| `vrai-faux` | `affirmations` : `id`, `affirmation`, `vrai` | `affirmations` : `id`, `affirmation` |
| `trous` | `liste` facultative, `phrases` : `id`, `texte`, `reponses` | `liste` facultative, `phrases` : `id`, `texte` |
| `orthographe` | `mots` : `id`, `fautif`, `reponse` | `mots` : `id`, `fautif` |
| `ouverte` | `questions` : `id`, `question`, `reponse` | `questions` : `id`, `question` |

```yaml
type: "feuille-a-venir"
id: "<id>"
numero: 2
titre: "Unit 2 – Am Herd"
parties:
  - titre: "Teil A: Zuordnungsaufgaben"
    taches:
      - id: "<id>"
        genre: "appariement"
        consigne: "Ordnen Sie die Begriffe den richtigen Definitionen zu."
        paires:
          - id: "<id>"
            terme: "Sieb"
        cibles: ["Teigwaren abgiessen"]
```

- Les explications, la `correction` d'une affirmation et les statuts n'y sont pas : ils parlent de la
  réponse. Une fiche à venir n'a pas de statut, et ne compte jamais parmi les éléments « à vérifier »
  (invariant 9) : il n'y a rien à vérifier tant qu'il n'y a pas de réponse.
- Les identifiants (la feuille, chaque tâche, chaque élément) sont tirés et verrouillés dès la fiche
  à venir, comme ceux d'une feuille corrigée. Le `numero` reste unique parmi toutes les feuilles du
  cours, à venir comprises.
- Le type est distinct de `feuille` : l'analyse reste une union stricte par `type`, et le passage
  se lit dans la PR de contenu, à la ligne du type.
- Les règles de structure restent : au moins une partie, une tâche, un élément ; les termes
  uniques ; les cibles uniques, autant que de paires ; les catégories écrites une fois ; les trous
  en `___` ; une `liste` sans doublon.
- Trois règles que les réponses imposaient sans les dire s'écrivent : une phrase a au moins un
  trou ; un classement a au moins une catégorie ; une `liste`, si elle est écrite, a au moins un
  mot. Sans elles, une fiche où il n'y a rien à remplir passerait l'analyse.

### F4-S2 — La forme servie : un type de module à lui

Le serveur sert une fiche à venir sous un **type de module nouveau, `feuille-a-venir`**, construit
champ par champ comme les autres (`moduleServi`, liste blanche). Ce choix vient du code :

- un client de la version précédente qui recevrait un module `feuille` privé de ses réponses
  refuserait tout le cours (`coursServiUtilisable`, garde de forme) ;
- un module d'un type qu'il ne connaît pas, lui, est ignoré (`?? true`), et le cours reste
  utilisable : la fiche à venir n'y paraît simplement pas.

**L'ordre des choix est celui du papier** : les `options` d'un QCM, les `cibles` d'un appariement,
les `categories` et la `liste` sont servies dans l'ordre écrit. La forme écrite ne porte aucune
réponse, si bien que cet ordre ne trahit rien ; et c'est celui que l'apprenante suit pendant la
correction en classe. La crainte de l'issue, un ordre qui trahirait la clé, ne vaut que pour une
forme qui porterait les réponses, et F4-S1 l'écarte.

### F4-S3 — La garantie

Elle tient par construction, et chaque étage a son test :

- **le modèle** : le type `ModuleFeuilleAVenir` n'a aucun champ de réponse ;
- **l'analyse** : les schémas sont stricts ; une clé de réponse dans une fiche à venir est refusée
  comme une clé inconnue, avec son lieu ;
- **l'API** : le test des clés servies (`cles_servies_de_chaque_type_de_module`) donne la liste
  exacte des clés du nouveau type ;
- **le client construit** : `contenus:client` y cherche les textes du cours, une fois les textes
  de la fiche à venir ajoutés à `textesDuCours` ; le hook `scripts/cours-absent.ts` les cherche
  alors aussi dans les commits du dépôt public.

Ce que la garantie ne couvre pas, et que l'issue accepte : les cartes du cours, qui donnent une part
des réponses, restent servies.

### F4-S4 — Le passage de la fiche à venir à la fiche corrigée

La seconde étiquette porte le même fichier : son type devenu `feuille`, les réponses ajoutées, les
identifiants gardés (invariant 4). Le module redevient un `feuille` servi tel qu'aujourd'hui.

**Si la correction change la structure**, la saisie d'un élément n'est jugée que si elle a encore
un sens :

- un élément absent de la fiche corrigée (retiré du contenu) : sa saisie est effacée ;
- un élément ajouté : il n'a pas de saisie, et reste « jamais répondu » ;
- une saisie qui n'a plus la forme de l'élément corrigé (un nombre de trous différent, un choix qui
  n'est plus une option, une cible ou une catégorie qui n'existe plus) : elle n'est **pas jugée**,
  ni juste ni fausse, et elle est effacée. L'élément reste « jamais répondu » ; l'apprenante le fait
  dans le déroulé ordinaire.

Aucune règle de l'analyse ne compare la fiche corrigée à la fiche à venir : le jugement absorbe un
écart, et la PR de contenu de la correction le relit.

### F4-S5 — Le magasin local

Les saisies vivent dans IndexedDB, dans le magasin `etat`, sous une clé par personne, par cours et par
fiche : `saisies/<personne>/<cours>/<feuille>`. **La version de la base ne change pas.**

- Une montée de version (un magasin `saisies` neuf) ferait échouer l'ouverture de la base par
  l'application de la version précédente, que le retour arrière remet en service (`VersionError`
  d'IndexedDB). Le magasin `etat` admet déjà des clés de plusieurs sortes, et l'application
  précédente ne lit que les siennes ; c'est le même choix que `envoyes`, ajouté sans montée de
  version (2b-D4).
- La valeur, pour chaque élément saisi : la saisie et son heure (`saisiA`, au format de
  `repondu_a`). La saisie dépend du genre : le texte de l'option choisie (`qcm`), un booléen
  (`vrai-faux`), un texte par trou (`trous`), un texte tapé (`orthographe`, `ouverte`), le texte de
  la cible choisie pour chaque terme (`appariement`), la catégorie choisie (`classement`).
- Elle est relue sans rigueur : une valeur qui n'a pas la forme attendue est ignorée, sans planter.
- **Par personne** : `reserverA`, qui n'efface aujourd'hui dans `etat` que `moi`, efface aussi les
  clés `saisies/` d'une autre personne, **dès la version N** : c'est la version que le retour
  arrière remet en service une fois N+1 en ligne, et elle doit tenir la règle ; la
  déconnexion les efface avec tout ce qui n'est pas une file d'envoi (`viderSaufLesFiles`, que
  rien ne change), et la notice le dit déjà (« Beim Abmelden wird alles gelöscht »).
- **Le ménage** : les saisies d'une fiche qui n'est plus au cours, ni à venir ni corrigée, sont
  effacées au chargement suivant du cours.

### F4-S6 — Remplir la fiche

- Dans la liste d'« Arbeitsblätter », la fiche à venir porte la marque « vor der Korrektur » et un
  bouton « Ausfüllen » (« Weiter ausfüllen » si une saisie existe), sans score.
- Le remplissage suit le déroulé d'une fiche, tâche par tâche, avec « Weiter » ; mais rien n'y est
  jugé : ni « Prüfen », ni correction, ni explication.
- Chaque genre a une saisie simple, la même pour tous les choix : des boutons d'option (`qcm`,
  `vrai-faux`, et un trou avec `liste`), une liste déroulante par terme ou par élément
  (`appariement`, `classement`), un champ de texte (`trous` sans liste, `orthographe`, `ouverte`).
  Pas de glisser-déposer : il juge à « Prüfen » dans la fiche corrigée, et ici rien ne se juge.
- Chaque saisie est rangée **à chaque changement** : quitter la fiche, recharger, ou voir
  l'application fermée ne perd rien. Le remplissage n'est donc pas une séance : il ne retient pas
  la mise à jour de l'application (2a).
- **« Abgeben »** clôt la fiche : ses saisies sont figées, et la fiche ne se rouvre plus qu'en
  lecture, pour suivre la correction en classe. Sans lui, l'apprenante corrigerait ses réponses
  pendant la correction, et le jugement les dirait justes. Une fiche non rendue est jugée de même
  à l'arrivée des réponses (question 2).

### F4-S7 — Juger, à l'arrivée des réponses

- **Quand** : au chargement d'un cours dont une fiche corrigée a des saisies gardées sur le
  téléphone. Le jugement est fait une fois, sur l'appareil qui a les saisies.
- **Comment** : une fonction pure du domaine, `jugerLesSaisies(feuille, saisies)`, rend pour chaque
  élément jugeable son verdict et son heure, et la liste des saisies écartées (F4-S4). Les règles
  sont celles de la fiche corrigée (F1-D4, F1-D5, F1-D7) : l'option exacte pour un choix,
  `phraseJuste` pour une phrase, `egalOrthographe` pour un mot ; la cible ou la catégorie exacte.
- **La question ouverte** n'est pas jugée par l'application, qui ne corrige pas un texte libre. Sa
  saisie reste sur le téléphone après la correction ; dans le déroulé ordinaire, la tâche ouverte la
  montre au-dessus de la réponse modèle, et l'apprenante juge elle-même ; la saisie est effacée à
  ce jugement (question 3).
- **L'événement** : une réponse par élément jugé, `type: 'reponse'`, sur l'identifiant de
  l'élément, `resultat: { juste, mode: 'anticipee' }` (F4-S8), et pour `repondu_a` l'heure de la
  saisie : c'est le moment où l'apprenante a répondu, et il ordonne le journal avant toute réponse
  donnée après la correction.
- **D'un seul tenant** : les événements entrent au journal local et à la file, et les saisies
  jugées ou écartées quittent `etat`, **dans une seule transaction**, par une fonction nouvelle :
  `ajouterEvenements` n'ouvre que `evenements` et `file`. Une coupure en route ne rejuge rien deux
  fois sous des `id` différents.
- **Ce qui s'en voit** : la liste montre la fiche comme une fiche faite ou entamée, son score et
  « Ergebnis » ; « Fehler wiederholen » reprend les éléments faux. Aucun message de plus.

### F4-S8 — Le journal : un mode à lui, que rien de ce qui se dérive ne compte

Les réponses jugées portent un onzième mode, **`anticipee`** : une réponse donnée avant la correction
de la fiche, et jugée à son arrivée. La règle est celle du pré-test (ADR-0014) :

- **rien de ce qui se dérive du journal ne la compte comme une révision** : Leitner, FSRS, la série,
  les découvertes du jour, le rapport de suivi et l'ajustement l'écartent, comme `pretest`
  (`journalDesRevisions`, `etat-tenu.ts`, `cartes-a-ajuster.ts`). Un élément ainsi répondu reste neuf
  pour le Quiz et la Prüfung ;
- **ce qui la compte** : la fiche elle-même. `dernieresReponsesDatees` lit déjà les pré-tests ; le
  score, l'état, « Ergebnis » et « Fehler wiederholen » lisent donc les réponses anticipées ;
- l'export, la suppression et la purge, comme pour tout événement.

Pourquoi un mode à lui et non `pretest` : `pretest` dit un choix au sens direct d'une carte, posé
par « Heute » (ADR-0014) ; une réponse anticipée peut être tapée, et vient d'une fiche. Le coût est
le même : deux versions sont de toute façon nécessaires pour le type `feuille-a-venir` (§ 4). Un ADR,
l'ADR-0015, le décide : il amende l'ADR-0013 (un mode qui dit un moment) et l'ADR-0014 (la règle des
dérivations, qui vaut pour les deux modes), et dit ce que le téléphone garde (F4-S5) : ce qui est
tapé, sur le téléphone seul, jusqu'au jugement. Le texte saisi n'entre toujours dans aucun
événement (ADR-0007).

### F4-S9 — Ce qui reste à l'écart

- **Le Quiz et la Prüfung** ne tirent rien d'une fiche à venir : `elementsTirables` ne lit que les
  modules `feuille`. Le poids `feuille` de `examen.yaml` ne change pas.
- **L'aperçu** ne compte pas la fiche à venir dans le score des feuilles ; il ne la montre pas.
- **Le pré-test de « Heute »** ne pose que des cartes, et ne lit pas les réponses anticipées.
- **Le planning** cite une fiche par son identifiant, le même avant et après la correction : rien
  ne change.
- **L'invariant 9** : une fiche à venir n'a rien « à vérifier » (F4-S1) ; la fiche corrigée suit la
  règle d'aujourd'hui.

### F4-S10 — La notice

À la version qui stocke les saisies (§ 4, version N+1), pas avant :

- « Sur ton téléphone » / « Auf deinem Handy » dit que les réponses d'une fiche remplie avant sa
  correction restent sur le téléphone jusqu'à l'arrivée de la correction, puis en sont effacées ;
- la liste des modes du journal ajoute la réponse anticipée, qui ne compte pas dans le progrès ;
- `NOTICE_VERSION` prend la date de fusion, et l'instantané de la notice composée change au dépôt
  de données ;
- la classe est prévenue avant l'étiquette (ADR-0007) : un geste 👤 d'Edouard.

### F4-S11 — La compétence `/feuille` en deux temps

Au dépôt de données, par une PR à lui (le code et la compétence ne sont pas dans le même dépôt) :

- **avant le cours** : la fiche TN seule, sans « Lö. », écrite en fiche à venir (`feuille-a-venir`, aucune
  réponse), ses identifiants tirés et verrouillés ; puis une étiquette de données ;
- **après la correction publiée** : le même fichier, de type `feuille`, les réponses et les statuts
  ajoutés d'après la « Lö. », sans toucher aux identifiants ; puis la seconde étiquette ;
- la règle d'aujourd'hui, « une Unit ne se transcrit qu'après sa correction », devient « ne se
  transcrit **avec ses réponses** qu'après sa correction ».

`docs/format-des-contenus.md` décrit le type `feuille-a-venir`, ses formes et la version qui la connaît, dans
la PR du code qui l'ajoute.

## 4. Deux versions, puis le contenu (invariant 8)

Une clé neuve du format n'entre dans un cours monté qu'à partir de la version qui suit celle qui la
connaît, et un mode neuf n'est émis qu'une version après que le serveur l'accepte (ADR-0013,
ADR-0014). D'où trois temps :

1. **La version N, qui accepte.** L'analyse lit le type `feuille-a-venir` ; le serveur sert
   `feuille-a-venir` ; le client en contrôle la forme et l'ignore ; le domaine, le serveur et le client
   valident `anticipee`, et toute dérivation l'écarte. L'ADR-0015 et `format-des-contenus.md`. Aucun
   écran ne change, et la notice non plus.
2. **La version N+1, qui émet**, une fois N en service en prod : le remplissage, les saisies
   locales, « Abgeben », le jugement, la tâche ouverte qui montre la saisie, la notice. Elle se
   pose après l'essai d'Edouard sur le staging.
3. **Le contenu**, une fois N+1 en service en prod et l'accord de l'enseignante obtenu : la
   compétence `/feuille` en deux temps, puis la première fiche à venir, par une étiquette de données.

**Le seuil du retour arrière** : une fois N+1 en ligne, le serveur ne redescend plus sous N (un
serveur d'avant refuserait tout lot qui porte `anticipee`) ; `docs/exploitation.md` le dit, comme
pour la `v0.17.0`.

**L'essai sur le staging** (décision d'Edouard, 05/12/2026) : le staging suit `main` des deux
dépôts, le code et les données, et la prod leurs étiquettes. Aucune branche de données d'essai :
le staging est l'aperçu de la prochaine étiquette. N+1 s'essaie donc sur la vraie fiche à venir de
la prochaine Unit, fusionnée sur `main` des données après l'accord de l'enseignante, puis sur sa
correction ; viennent ensuite l'étiquette du code, puis celle des données, qui l'amène en prod. Le
cours d'exemple sert aux tests automatiques.

## 5. Critères d'acceptation

- Une fiche `feuille-a-venir` sans réponse passe `contenus:verifier` ; une clé de réponse, une
  explication ou un statut y sont refusés, avec leur lieu, sans citer de texte du cours.
- `GET /api/cours/:id` sert la fiche à venir sous `feuille-a-venir`, avec exactement les clés de
  F4-S2, dans l'ordre écrit ; aucune réponse n'y est.
- Un client de la version précédente reçoit un cours qui porte une fiche à venir, le garde
  utilisable, et n'en montre rien.
- Le serveur accepte une réponse de mode `anticipee` ; aucune dérivation ne la compte, sauf la
  fiche (score, état, « Ergebnis », « Fehler wiederholen »).
- L'apprenante remplit une fiche à venir hors ligne, la quitte, recharge, la retrouve telle quelle,
  la rend, puis la relit sans pouvoir la changer.
- À l'arrivée de la fiche corrigée, chaque saisie jugeable devient une réponse `anticipee` datée de
  sa saisie, la fiche montre son score, et les saisies jugées ou écartées ont quitté le téléphone,
  d'un seul tenant.
- Une saisie qui n'a plus de sens après la correction n'est pas jugée, et son élément reste à faire.
- La question ouverte remplie avant la correction montre la saisie au moment de se juger.
- La déconnexion efface les saisies ; une autre personne sur le même téléphone ne les voit pas.
- La notice, en français et en allemand, dit ce qui reste sur le téléphone ; `NOTICE_VERSION`
  change.
- Des tests du domaine (mutation ≥ 90 %), des tests de l'onglet et du magasin, et un parcours bout
  en bout Pixel 7 : remplir, rendre, recevoir la correction, voir le score.

## 6. Hors périmètre

- **Garder les saisies sur le serveur**, ou les faire passer d'un appareil à l'autre : il faudrait
  un nouvel ADR.
- **Une ouverture de la correction par date ou par interrupteur**, ou **par groupe** : l'étiquette
  l'ouvre, et il n'y a qu'une classe.
- **Comparer la fiche corrigée à la fiche à venir dans l'analyse** (F4-S4).
- **Montrer, dans « Ergebnis », ce que l'apprenante avait saisi** : la saisie est effacée au
  jugement (ADR-0007, la donnée la plus courte).
- **Le glisser-déposer** dans la fiche à venir (F4-S6).

## 7. Les gestes d'Edouard 👤

- Les étiquettes `vX.Y.Z` de N, puis de N+1, chacune après son essai sur le staging.
- Prévenir la classe du changement de notice, avant l'étiquette de N+1.
- Faire demander à l'enseignante son accord, avant la première fiche à venir (décision 4).
- Les étiquettes de données, deux par Unit.

## 8. Les questions à Edouard (04/12/2026)

Chacune a sa réponse par défaut, que la spec suit tant qu'il n'a pas répondu.

1. **Le mode des réponses jugées** : un mode à lui, `anticipee`, écarté des dérivations comme le
   pré-test (F4-S8) ? Défaut : oui. L'autre voie reprend `pretest`, sans ADR de mode.
2. **« Abgeben »** fige la fiche, qui ne se rouvre plus qu'en lecture pendant la correction en
   classe (F4-S6) ? Défaut : oui. Sans lui, les saisies restent modifiables jusqu'à l'arrivée des
   réponses, et une saisie corrigée en classe serait jugée juste.
3. **La question ouverte** : sa saisie reste après la correction et s'affiche quand l'apprenante se
   juge (F4-S7) ? Défaut : oui. L'autre voie l'efface avec les autres, et la question reste à faire.
4. **L'essai de N+1 sur le staging** par une branche de données d'essai, que `env/staging.env` nomme
   le temps de l'essai (§ 4) ? Défaut : oui. **Réponse (05/12/2026) : non.** Le staging reste sur
   `main` des données ; l'essai passe par la vraie fiche à venir (§ 4).
5. **Les textes allemands** (« vor der Korrektur », « Ausfüllen », « Weiter ausfüllen »,
   « Abgeben ») tels quels, puis relus avec EdouardZemb/ancrage-donnees#80, comme pour F3 ?
   Défaut : oui.
6. **L'exécution du plan par sous-agents**, comme pour F3 ? Défaut : oui. **Réponse (05/12/2026) :**
   la méthode du modèle ; sans *superpowers*, une tâche à la fois, le test d'abord, et la relecture
   d'un agent neuf avant la PR. Les questions 1, 2, 3 et 5 suivent leur défaut.
