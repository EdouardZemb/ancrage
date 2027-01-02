# Lot MU2 : une lecture de notes tirée au hasard, avec la vitesse (ancrage#476)

Une carte écrit une étendue de notes, une durée et un but. L'application tire les notes une à une, sur le
téléphone, pendant la durée dite, et compte les notes justes par minute. La vitesse va au journal ; la mémoire
traite la série comme une réponse à la carte. Étude : EdouardZemb/ancrage-donnees#412 et
EdouardZemb/ancrage-donnees#418.

**Le comportement est fixé par le code et les tests** ; le format est dans `docs/format-des-contenus.md`
(« Un tirage de notes »), et la décision de fond est l'ADR-0026.

## Les décisions

- **MU2-D1. La clé `musique.tirage` d'une carte** remplace `question`, `reponse` et `distracteurs` : elle ne va
  avec aucune des trois. Elle porte `portee` (`sol`, `sol-8` ou `fa`, jamais `piano`), `armure` (facultative),
  `de` et `a` (la note la plus basse et la plus haute, dans la notation du lot MU1), `secondes` (de 30 à 120) et
  `seuil` (de 5 à 120 notes justes par minute). L'unité porte son tirage dans `musique`, comme une question ou
  une réponse en notes : `lireMusique` rend un objet à `tirage`. Deux cartes tirées d'un module se distinguent
  par leur recto, et le format le dit.
- **MU2-D2. L'étendue est une suite de degrés** : toutes les notes écrites sur une ligne ou dans un interligne de
  `de` à `a`, sans altération écrite. `de` est plus basse que `a`, l'étendue a cinq degrés au moins, et aucune
  note ne s'éloigne de plus de quatre lignes supplémentaires de la portée.
- **MU2-D3. La réponse est l'un des sept noms de notes.** L'armure ne change pas le nom à toucher : elle change
  le nom que l'écran dit après la réponse (« fa dièse »). La réponse attendue se calcule, elle n'est écrite nulle
  part.
- **MU2-D4. Le tirage se fait sur l'appareil**, avec un hasard injecté : jamais deux fois la même note de suite,
  et une note manquée à la série précédente de la carte pèse trois fois. Les notes manquées restent sur
  l'appareil, hors du journal, dans la base locale, rangées par personne et par carte : elles ne suivent pas la
  personne d'un appareil à l'autre, et partent avec la déconnexion, la suppression du compte et le changement
  de personne.
- **MU2-D5. La série finit à l'heure.** La note encore à l'écran quand le temps s'arrête ne compte pas. La
  vitesse est le nombre de notes justes ramené à la minute, arrondi à l'entier le plus proche avant d'être
  comparé au seuil, et bornée à ce que le journal admet ; le taux de justes porte sur les notes répondues. La
  série est juste si la vitesse atteint le seuil et le taux 90 % ; sans aucune réponse, elle est manquée. Le
  temps se lit sur l'horloge monotone de la page : un instant qui recule ne compte pas.
- **MU2-D6. La série est une réponse à la carte**, de mode `choix`, qui porte une clé de plus, `vitesse`, un
  entier de 0 à 240. Rien d'autre n'entre au journal : ni les notes, ni le taux. Un ADR le décide, avec le seuil
  du retour arrière. Les outils de mémoire du poste écartent une réponse à `vitesse` de leurs mesures et de
  l'ajustement. L'usage de l'administration, qui ne compte pas par choix, la garde comme une révision de sa
  carte.
- **MU2-D7. Une série ne revient pas le jour même, juste ou manquée.** Manquée, elle passe par la mémoire comme
  une faute ordinaire, mais son échéance n'est jamais avant le lendemain : la règle est dans le domaine, sur la
  présence de `vitesse`, et la file reconstruite le même jour ne la rend pas. Dans la séance, elle compte parmi
  les cartes faites, comme une question d'un niveau haut.
- **MU2-D8. Une carte tirée ne se pose que dans « Aujourd'hui ».** Les cartes à feuilleter, le quiz, l'examen
  blanc, l'examen de palier, le pré-test et l'écoute ne la posent pas, elle ne sert de mauvaise réponse à aucune
  autre, et le contrôle des choix pauvres ne la juge pas. Elle n'a pas de sens inverse.
- **MU2-D9. La vue d'ensemble montre, pour chaque carte tirée déjà répondue, la dernière vitesse et la
  meilleure**, lues dans le journal, sans les réponses annulées.
- **MU2-D10. Une série quittée n'écrit rien** : changer d'onglet, fermer l'application ou la mettre en
  arrière-plan l'abandonne (`visibilitychange` et `pagehide`), une mise à jour qui prend la main aussi, et la
  carte reste due. La série ne vit pas dans l'état gardé de l'onglet. La réponse d'une série finie s'annule
  comme une autre.
- **MU2-D11. `definition`, `questions` et `explication` sont refusées sur une carte tirée** : elle n'a ni verso à
  juger, ni notion à expliquer. Son `verso` reste obligatoire, comme pour toute carte : il dit le but, et les
  listes le montrent.
- **MU2-D12. La notice dit les données de plus** : le journal garde aussi la vitesse d'une série, et le téléphone
  les notes manquées. Sa version change dans la PR qui émet.
- **MU2-D13. La clé est entrée au cours d'exemple avec l'écran qui la pose**, pas avant. Aucune étiquette n'a été
  posée entre les deux PR du lot. Un cours monté n'écrit la clé, sur `main` du dépôt de données comme en
  production, qu'à partir de la version qui suit la première étiquette posée après la `v0.40.0`.
- **MU2-D14. L'encart des nouveautés n'annonce pas la série** tant qu'aucun cours ouvert à un groupe n'emploie la clé. Il dit seulement, en une ligne, que la notice a changé : un test l'exige de tout changement de la notice.
- **MU2-D15. Une série finie est rangée dès la fin du temps**, pas au toucher de « Weiter ». Son bilan vit dans
  l'état gardé de l'onglet : il survit à un changement d'onglet, la série en cours non.
- **MU2-D16. Une carte tirée n'est jamais rebelle**, la recherche n'offre pas de l'apprendre, la descente après
  une faute ne la pose pas comme notion, et la séance ne propose pas de la retourner.
- **MU2-D17. Le journal refuse `vitesse` hors du mode `choix`, ou avec un niveau haut.**
- **MU2-D18. Les sept noms tiennent sur deux rangs, quatre et trois, sous 30rem**, pour des cibles d'au moins
  44 px ; sur un rang au-delà. La série se place dans l'écran comme une question, sans défilement.
- **MU2-D19. Le temps ne part qu'à la première note dessinée.** Une portée qui ne se dessine pas arrête la série
  sans rien écrire (revue de la seconde PR).
- **MU2-D20. Le taux s'affiche arrondi vers le bas, en entiers** : un verdict qui demande 90 % ne se lit jamais
  sous « 90 % » (revue de la seconde PR, puis revue finale).
- **MU2-D21. La série arrêtée sur son bilan sort de la file** comme à « Weiter » : manquée, elle ne compte pas
  parmi les éléments laissés (revue de la seconde PR).
- **MU2-D22. À l'heure, la série prévient la séance du moment**, pas celle du rendu où elle a commencé : une
  séance recomposée pendant la série n'est pas réécrite par l'ancienne (revue finale).
- **MU2-D23. L'examen de palier ne filtre pas lui-même ses propositions** : le filtre des mauvaises réponses,
  plus bas, écarte la carte tirée, et un test le garde.

## Ce que l'essai a montré

- Au conteneur, dans Chromium à la taille d'un téléphone Android, sur le cours d'exemple, réseau coupé : une
  série entière de douze notes justes rend 24 par minute ; annulée puis rejouée en répondant toujours le même
  nom, elle rend 8 par minute et 28 %, et l'écran dit que la carte revient le lendemain. La vue d'ensemble dit la
  dernière vitesse et la meilleure, sans la série annulée. Le réseau revenu, le journal reçoit les deux réponses
  et l'annulation, rien des notes.
- À 320 px, en clair et en sombre, la note la plus basse et la plus haute de l'étendue tiennent dans l'écran avec
  les sept noms (parcours `serie-de-notes.spec.ts`).
- Le groupe de mutation `musique` a pris 33 min sur 35 à la première PR : des tests appelaient le code muté à
  leur chargement, et chaque mutant devenu statique rejouait toute la suite. Ces appels déplacés dans les tests,
  il tient en quelques minutes.
- Le parcours du quiz à portées échouait une fois sur cent : cinq questions tirées avec remise pouvaient n'en
  montrer aucune à portée. Il en pose jusqu'à quinze.

## Les limites

- L'essai n'a été fait ni dans WebKit, ni sur un téléphone. Restent à voir au doigt : le bilan, qui arrive sous
  un doigt qui tape, et « Weiter », qui peut se toucher trop tôt ; des touchers rapprochés sur iPhone.
- Une carte tirée dont l'écran ne se charge pas, ou dont la portée ne se dessine pas, garde la tête de la
  séance : on n'en sort que par l'arrêt. Le précache porte les deux morceaux, et le contrôle des contenus refuse
  un tirage illisible.
- Une séance recomposée pendant une série en tête (des réponses venues d'un autre appareil, minuit) peut retirer
  la série de l'écran sans le dire. Rien n'est écrit dans ce cas.
- Deux notes de même nom à la suite, à l'octave, donnent deux fois le même retour : l'œil ne voit pas de
  changement, et un lecteur d'écran ne le redit pas. La fin de la série n'est pas annoncée à un lecteur d'écran.
- Une série annulée garde ses notes manquées ; elles ne sont relues qu'à l'ouverture de la carte.
- La mise à jour qui prend la main pendant une série l'abandonne par le rechargement de la page : aucun test ne
  lie les deux.
- Une série manquée d'une carte qui porte des liens ouvre la descente vers ses notions, comme toute faute.
- Les comptes de la vue d'ensemble, du programme et de la portion du jour gardent la carte tirée parce qu'ils
  comptent toutes les unités : un test garde la liste des unités, aucun ne regarde ces trois comptes.
- La projection du poste (`memoire:rapport`) ignore la règle du lendemain.
- Une application précachée restée à la `v0.40.0` ou avant ne connaît pas la clé : devant un serveur qui sert
  une carte tirée, elle la pose en texte, partout où se pose une carte, et sa réponse part sans vitesse, le temps
  de prendre la nouvelle version. La règle de version ramène ce cas à un appareil en retard de deux versions :
  l'application d'avant celle qui peut écrire la clé a déjà l'écran.
- Une application sans la règle du lendemain verrait la carte due le jour même après une série manquée : c'est
  le cas que l'ADR-0026 dit borné par la règle de version, et c'est le même appareil en retard.
- Aucune nouveauté n'annonce la série tant qu'aucun cours ouvert à un groupe n'emploie la clé.
