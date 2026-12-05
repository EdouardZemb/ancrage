# ADR-0015 — La fiche à venir : un mode au journal, des saisies sur le téléphone

- **Statut** : accepté le 2026-12-04
- **Contexte amont** : issue 176 du dépôt de données (`ancrage-donnees#176`, lot F4) ; sa spec,
  `docs/conception/spec-f4.md` (F4-S5, F4-S8, § 4) ; ADR-0004 (le journal, auquel on ne fait
  qu'ajouter) ; ADR-0007 (ce que l'application collecte, et sa « Difficile à changer ») ; ADR-0013 (le
  mode d'une réponse) ; ADR-0014 (le pré-test). Il amende l'ADR-0013 sur un point, un deuxième mode
  qui dit un moment et non un geste, et l'ADR-0014 sur un point, la règle des dérivations, qui vaut
  désormais pour deux modes.

## Contexte

- **Ce que le lot demande.** En classe, l'apprenante remplit une fiche avant que l'enseignante la
  corrige. Le lot F4 lui permet de la remplir sur le téléphone avant la correction : la fiche est
  publiée sans ses réponses, en fiche à venir (`feuille-a-venir`), puis, la correction venue, avec
  elles. À l'arrivée des réponses, ce qu'elle a saisi est jugé, et la fiche montre son score.
- **Ce que le journal sait déjà.** Une réponse porte un mode (ADR-0013) ; `pretest` en est un, qui
  dit un moment, et qu'aucune dérivation ne compte (ADR-0014). Le texte saisi par une personne
  n'entre jamais dans un événement (ADR-0007).
- **Le risque.** Les réponses jugées à l'arrivée de la correction entrent au journal. Comptées comme
  des révisions, elles changeraient l'état de Leitner et de FSRS, la série, les découvertes du jour,
  le rapport de suivi et l'ajustement, alors qu'elles ont été données avant d'avoir appris, parfois
  des jours plus tôt. Mais la fiche, elle, doit les lire : son score, son état, « Ergebnis » et
  « Fehler wiederholen » viennent d'elles.
- **Ce qui est tapé avant la correction** doit tenir jusqu'au jugement : quitter la fiche,
  recharger, ou voir l'application fermée ne doit rien perdre. Or ce texte n'a pas sa place au
  journal, que le serveur garde.
- **La contrainte de format.** Comme pour `pretest`, un serveur d'une version précédente refuse un
  lot dont une réponse porte un mode qu'il ne connaît pas, et le lot entier avec elle ; une
  application d'une version précédente ne connaît pas le type de module nouveau.

## Options

1. **Un onzième mode, `anticipee`**, dans `resultat: { juste, mode: 'anticipee' }`, sur l'unité de
   l'élément, `type: 'reponse'`, que les dérivations écartent comme `pretest` ; les saisies, sur le
   téléphone seul, jusqu'au jugement.
2. **Reprendre `pretest`.** Aucun mode de plus ; mais `pretest` dit un choix au sens direct d'une
   carte, posé par « Heute », et le pré-test lit les siens dans le journal : il prendrait une fiche
   pour un pré-test fait. Une réponse anticipée peut être tapée, et vient d'une fiche.
3. **Aucun mode** : les réponses jugées entrent comme des réponses ordinaires. Rien à valider de
   plus, mais chaque fiche remplie d'avance changerait l'état de ses éléments et les mesures.
4. **Les saisies au serveur**, pour les retrouver sur un autre appareil. Le texte saisi sortirait du
   téléphone, contre l'ADR-0007, et la notice changerait de nature.

## Décision

**Option 1.** `anticipee` est le onzième mode : `MODES_DE_REPONSE` vaut les neuf gestes
(`MODES_DE_REVISION`), puis `MODE_PRETEST`, puis `MODE_ANTICIPEE` (`src/domaine/journal/evenement.ts`).

- **La règle des dérivations vaut pour les deux modes** (amende l'ADR-0014). `horsDesRevisions`
  rend vrai pour une réponse `pretest` ou `anticipee` ; `journalDesRevisions`
  (`src/domaine/progression/etat.ts`), l'état tenu (`etat-tenu.ts`) et l'ajustement
  (`src/outillage/memoire/cartes-a-ajuster.ts`) l'appellent, et tout ce qui se dérive passe par eux :
  Leitner, FSRS, les rebelles, « Heute », les révisions, la série, les découvertes du jour, le
  rapport de suivi. Un élément répondu d'avance reste neuf pour le Quiz et la Prüfung.
- **`estPretest` garde son sens** : le pré-test ne lit que les siens, et une fiche remplie d'avance
  n'est pas un pré-test fait.
- **Ce qui la compte, parce que c'est le journal tout entier** : la fiche elle-même
  (`dernieresReponsesDatees` lit tout le journal), l'export, la suppression et la purge d'un compte.
- **Un deuxième mode qui dit un moment** (amende l'ADR-0013). `anticipee` nomme le moment, avant la
  correction, et non le geste : une réponse anticipée peut être un choix, un texte tapé, un
  appariement. Le geste se perd ; il ne sert qu'aux mesures du rapport, qui l'écartent de toute
  façon.
- **Ce que le téléphone garde** (F4-S5). Les saisies vivent dans IndexedDB, dans le magasin `etat`,
  sous une clé `saisies/<personne>/<cours>/<feuille>`, sans changer la version de la base : la saisie
  et son heure, jusqu'au jugement, qui les retire dans la même transaction que l'entrée des
  événements. Un appareil réservé à une personne efface les saisies d'une autre (`reserverA`), dès la
  version N ; la déconnexion les efface avec le reste. Elles ne quittent jamais le téléphone, et le
  texte saisi n'entre dans aucun événement.
- **Deux versions** (invariant 8, comme les ADR-0013 et 0014). La version N accepte : le serveur, le
  domaine et le client valident `anticipee`, et toute dérivation l'écarte ; l'analyse lit
  `feuille-a-venir`, le serveur la sert, le client en contrôle la forme et l'ignore ; aucun écran ne
  change. La version N+1 émet : le remplissage, les saisies, le jugement, l'envoi du mode, et la
  notice. N+1 ne se pose qu'une fois N en service en prod.
- **`v` reste à 1**, le mode reste facultatif, et rien d'autre n'entre dans l'événement.

## Conséquences

- **Un appareil d'avant la version N** range une réponse anticipée sans la valider, et son rejeu la
  compte comme une réponse ordinaire, jusqu'à sa mise à jour. Rien ne casse.
- **Le seuil du retour arrière.** Une fois la version N+1 en ligne, le serveur ne redescend plus sous
  la version N : un serveur d'avant refuserait tout lot qui porte `anticipee`, et la file resterait
  entière, sans perte, jusqu'au retour d'un serveur qui accepte. N est aussi la version qui tient la
  règle des saisies par personne, si le retour arrière la remet en service. La version N+1 écrit
  ce seuil dans `docs/exploitation.md`, comme celui de la `v0.17.0`.
- **La notice change à la version N+1**, pas avant : elle dit que les saisies d'une fiche remplie
  d'avance restent sur le téléphone jusqu'à la correction, et que la réponse anticipée ne compte pas
  dans le progrès. Les personnes sont prévenues avant l'étiquette (ADR-0007).
- **L'export d'une personne** rend ses réponses anticipées avec leur mode ; la suppression de son
  compte les efface avec son journal. Les saisies, elles, ne sont pas au serveur : l'export ne les
  rend pas.
- **Une saisie ne suit pas la personne d'un appareil à l'autre** avant le jugement : c'est le prix de
  la garder sur le téléphone.
- **Aucune migration ni colonne** : `resultat` est un JSON que le dépôt, l'export et la relecture
  recopient tel quel.
- **Difficile à changer** :
  - la valeur `anticipee` : retirée, elle rendrait invalide, pour un serveur d'après, un événement
    déjà rangé ;
  - la règle qu'aucune dérivation ne la compte : la lever changerait l'état de chaque élément répondu
    d'avance, rejoué à chaque lecture du journal ;
  - la clé des saisies dans `etat`, une fois N+1 en service : la changer abandonnerait les saisies
    en cours ;
  - le seuil du retour arrière, une fois la version N+1 en ligne.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : le schéma accepte `anticipee`, la liste des modes et son
  ordre, `horsDesRevisions` pour les deux modes et pour eux seuls.
- `src/domaine/progression/etat.test.ts`, `etat-tenu.test.ts`,
  `src/outillage/memoire/cartes-a-ajuster.test.ts` et `mesures.test.ts` : chaque dérivation l'écarte.
- `src/domaine/feuilles/deroulement.test.ts` : la fiche la lit.
- `src/serveur/routes-journal.test.ts` et `src/serveur/comptes/export.test.ts` : le serveur la range,
  la relit et l'exporte avec son mode.
- La mutation de `evenement.ts`, `etat.ts` et `etat-tenu.ts` (`stryker.config.json`).

## Révision

À rouvrir si une fiche à venir doit suivre la personne d'un appareil à l'autre avant sa correction,
si un lecteur du journal doit compter une réponse anticipée comme une révision, ou si un troisième
mode qui dit un moment se présente : la règle se dirait alors par une propriété du mode plutôt que
par une liste.
