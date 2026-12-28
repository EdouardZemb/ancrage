# ADR-0021 — La réponse annulée : un événement de plus au journal, qui en écarte un autre

- **Statut** : accepté le 2026-12-28
- **Contexte amont** : issue 272 du dépôt (`ancrage#272`, lot U4) ; ADR-0004 (le journal, auquel on ne
  fait qu'ajouter) ; ADR-0014, ADR-0015 et ADR-0018 (deux versions pour une valeur neuve au journal). Il
  amende l'ADR-0004 sur un point : un événement peut écarter une réponse de tout ce qui se dérive.

## Contexte

- **Ce que le lot demande.** Un toucher de trop sur « su » ou « pas su » fausse l'échéance d'une carte, et
  rien ne le répare. La personne doit pouvoir annuler la réponse qu'elle vient de donner.
- **Ce qui existe.** La progression est un journal auquel on ne fait qu'ajouter (invariant 5) : tout état
  en est dérivé. Une réponse part au serveur en quelques secondes, et de là vers les autres appareils.
- **La contrainte de format.** Un serveur d'une version précédente refuse un lot entier dès qu'un de ses
  événements a un type qu'il ne connaît pas.

## Options

1. **Un quatrième type d'événement, `annulation`**, qui nomme la réponse à écarter. Rien ne s'efface ; il
   voyage, s'exporte et se supprime comme les autres. Chaque lecteur du journal doit l'appliquer.
2. **Retirer la réponse du journal.** L'invariant 5 tombe, et il faut un ordre d'effacement qui voyage : un
   appareil qui a déjà la réponse la renverrait au serveur, comme après une restauration.
3. **Retenir la réponse quelques secondes avant de la ranger.** Rien ne change au journal ; mais une
   application fermée pendant ce temps perd la réponse, et l'annulation n'est plus possible ensuite.
4. **Une réponse inverse de plus.** « Pas su » puis « su » n'est pas « su » : la mémoire, les fautes et le
   compte du jour gardent les deux.

## Décision

**Option 1.** Un événement `annulation` (`src/domaine/journal/evenement.ts`) a pour `resultat`
`{ reponse }`, l'`id` de la réponse annulée, et pour `unite` celle de cette réponse.

- **Une réponse annulée ne compte nulle part**, comme si elle n'avait pas été donnée : ni la mémoire, ni le
  niveau, ni les fautes, ni le compte du jour, ni la série, ni le départ d'un planning relatif.
- **La règle.** Une annulation vise l'événement de même personne, de même cours, de type `reponse`, dont
  l'`id` est `resultat.reponse`. Ni l'heure ni l'ordre d'arrivée n'y entrent : elle vaut si elle est lue avant
  sa réponse, et reste sans effet si celle-ci manque, ou si elle nomme autre chose qu'une réponse. Deux
  annulations de la même réponse en valent une. `unite` ne sert qu'à qui lit l'export.
- **On n'annule pas une annulation** : la personne répond de nouveau à la carte.
- **Un seul endroit l'applique, par lecteur** : `progressionDe` et la copie tenue (`apresNouveaux`) dans
  l'application, une même sous-requête pour les chiffres de classe, `lireJournaux` pour les outils du poste.
- **Un type inconnu reste hors de la progression.** L'application ne lit plus que `reponse` et `examen`, et
  non « tout sauf une absence ».
- **Deux versions** (invariant 8). La version N l'accepte, la garde, l'exporte et l'applique ; aucun écran
  ne change. La version suivante l'émet ; elle ne se pose qu'une fois N en service en prod.
- **`v` reste à 1.**

## Conséquences

- **Le seuil du retour arrière.** Une fois la version suivante en ligne, le serveur ne redescend plus sous
  la version N : un serveur d'avant refuserait tout lot qui porte une annulation, et la file resterait
  entière, sans perte, jusqu'au retour d'un serveur qui l'accepte. La version suivante écrit ce seuil dans
  `docs/exploitation.md`.
- **Un appareil d'avant la version N** range une annulation lue au serveur sans la valider, et compte
  encore la réponse annulée jusqu'à sa mise à jour. L'annulation y passe pour une progression d'un genre
  inconnu : elle ne donne ni état ni faute, mais son unité peut y sembler répondue ce jour-là. Rien
  n'est perdu : à la mise à jour, tout se dérive de nouveau du même journal.
- **Le rapport de mémoire dit les réponses annulées à part** : leur nombre pour une personne, leur part
  pour l'ensemble, sous les mêmes seuils que ses autres cases. « Utilisation » ne compte ni la réponse ni
  son annulation.
- **La notice change à la version suivante** : elle dit que l'annulation d'une réponse entre au journal, et
  que la réponse y reste.
- **Aucune migration** : `type` et `resultat` sont des textes sans contrainte en base.
- **Difficile à changer** : la valeur `annulation` et la forme de son `resultat`, une fois émises ; la règle
  de ce qu'elle vise, qui ferait bouger des échéances passées ; le seuil du retour arrière.

## Confirmation

- `src/domaine/journal/evenement.test.ts` et `src/domaine/progression/etat-tenu*.test.ts` : la forme, la
  règle, et la copie tenue égale au rejeu complet du même journal, tiré au hasard, dans tous les ordres.
- `src/client/stockage/journal-local.test.ts`, `src/client/stockage/saisies-locales.test.ts`,
  `src/client/synchro-restauration.test.ts`, `src/client/cours/dues-du-cours.test.ts` et
  `src/client/cours/useProgression.test.tsx` : elle part avec la file, repart après une restauration, et
  chaque lecture du journal l'applique.
- `src/serveur/routes-journal.test.ts`, `src/serveur/comptes/export.test.ts`,
  `src/serveur/journal/lire-usage.test.ts` et `src/outillage/memoire/lire-journaux.test.ts` : le serveur
  la range, la relit et l'exporte ; les chiffres de classe et les outils l'appliquent.

## Révision

À rouvrir si une réponse plus ancienne que la dernière doit pouvoir s'annuler, ou un examen : la forme
le permet pour une réponse, pas la règle pour un examen. Une réponse donnée dans un examen, que rien
n'annule aujourd'hui, demanderait aussi un changement : la relecture des fautes d'un examen
(`src/domaine/progression/fautes-d-examen.ts`) s'arrête à la première réponse qui manque.
