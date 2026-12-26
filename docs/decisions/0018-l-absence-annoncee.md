# ADR-0018 — L'absence annoncée : un réglage au journal, que rien ne compte comme une réponse

- **Statut** : accepté le 2026-12-26
- **Contexte amont** : issue 251 du dépôt (`ancrage#251`, lot M24) ; ADR-0004 (le journal, auquel on ne
  fait qu'ajouter) ; ADR-0007 (ce que l'application collecte) ; ADR-0014 et ADR-0015 (deux versions pour
  une valeur neuve au journal). Il amende l'ADR-0004 sur un point : le journal porte aussi un réglage.

## Contexte

- **Ce que le lot demande.** Une personne annonce un jour libre par semaine, ou une pause de 14 jours au
  plus. Le réglage vaut pour un cours, se retrouve sur tous ses appareils, sort dans son export et
  disparaît avec son compte.
- **Ce qui existe.** Le but et le temps par jour (lot M22) restent sur l'appareil. Seul le journal
  voyage : il a sa file sans réseau, son renvoi après une restauration du serveur, son export, sa
  suppression.
- **Le passé compte.** Un jour libre ne casse pas la série de jours. Il faut donc savoir quel réglage
  valait un jour passé, et non le seul réglage courant.
- **La contrainte de format.** Un serveur d'une version précédente refuse un lot entier dès qu'un de ses
  événements a un type qu'il ne connaît pas.

## Options

1. **Un troisième type d'événement, `absence`**, qui porte le réglage entier. Tout ce que le journal sait
   faire vaut pour lui. Chaque lecteur du journal doit l'écarter.
2. **Une table et une route de réglages au serveur.** Rien n'entre au journal ; mais il faut une seconde
   synchronisation, avec son attente sans réseau et ses conflits, un ajout à l'export, une migration, et
   un historique pour la série.
3. **Le réglage sur l'appareil**, comme le but et le temps. Il ne suit pas la personne, et n'est pas dans
   son export.

## Décision

**Option 1.** Un événement `absence` (`src/domaine/journal/evenement.ts`) a pour `unite` l'identifiant du
cours, et pour `resultat` le réglage entier : `libre`, le jour de la semaine de 1 (lundi) à 7, ou `null` ;
`pause`, `{ du, au }`, deux jours compris, 14 au plus, ou `null`.

- **Le réglage d'un jour** est celui du dernier événement `absence` posé ce jour-là ou avant. Un
  changement ne touche pas les jours passés. Retirer le jour libre, ou arrêter une pause, est un événement
  de plus.
- **Rien ne le compte comme une réponse.** `EvenementDuJournal`, ce que le journal range et envoie, est
  distinct d'`Evenement`, une réponse ou un examen, que lit le domaine. Le stockage de l'appareil fait le
  tri (`evenementsDuCours`), et les outils du poste ne lisent que les réponses. Une absence n'ouvre pas un
  planning relatif, et ne dit pas un cours commencé.
- **Deux versions** (invariant 8). La version N l'accepte, la garde, l'exporte et la tient à l'écart ;
  aucun écran ne change. La version suivante l'émet et s'en sert ; elle ne se pose qu'une fois N en
  service en prod.
- **`v` reste à 1.**

## Conséquences

- **Le seuil du retour arrière.** Une fois la version suivante en ligne, le serveur ne redescend plus sous
  la version N : un serveur d'avant refuserait tout lot qui porte une absence, et la file resterait
  entière, sans perte, jusqu'au retour d'un serveur qui l'accepte. La version suivante écrit ce seuil dans
  `docs/exploitation.md`.
- **Un appareil d'avant la version N** range une absence lue au serveur sans la valider. Il ne la compte
  pas comme une réponse ; au plus, elle avance le départ d'un planning relatif, jusqu'à sa mise à jour.
- **La notice change à la version suivante** : elle dit que le jour libre et les dates d'une pause entrent
  au journal. Le motif d'une pause n'est jamais demandé.
- **Aucune migration** : `type` et `resultat` sont des textes sans contrainte en base.
- **Difficile à changer** : la valeur `absence` et la forme de son `resultat`, une fois émises ; la règle
  du dernier événement, qui ferait bouger les séries passées ; le seuil du retour arrière.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : la forme, ses bornes, et ce qui est hors de la progression.
- `src/client/stockage/journal-local.test.ts`, `src/client/synchro-restauration.test.ts` et
  `src/client/cours/dues-du-cours.test.ts` : elle part avec la file, repart après une restauration, et ne
  se mêle pas aux réponses.
- `src/serveur/routes-journal.test.ts`, `src/serveur/comptes/export.test.ts` et
  `src/outillage/memoire/lire-journaux.test.ts` : le serveur la range, la relit et l'exporte ; les outils
  l'écartent.

## Révision

À rouvrir si un autre réglage doit suivre la personne d'un appareil à l'autre : le but et le temps par
jour, par exemple. Un événement de réglage plus général vaudrait alors mieux qu'un type par réglage.
