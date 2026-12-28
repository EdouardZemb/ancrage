# ADR-0022 — Les objectifs cochés et le programme décalé au journal, l'examen qui nomme son palier

- **Statut** : accepté le 2026-12-28
- **Contexte amont** : issue 355 du dépôt (`ancrage#355`, lot M26) ; ADR-0004 (le journal, auquel on ne
  fait qu'ajouter) ; ADR-0018 (l'absence annoncée, premier réglage au journal, dont la révision
  demandait de peser un événement de réglage plus général) ; ADR-0003 (les identifiants de contenu).

## Contexte

- **Ce que le lot demande.** La personne coche les objectifs d'une étape, décale son programme de quelques
  semaines, et passe l'examen d'un palier. Les trois la suivent d'un appareil à l'autre, se font sans
  réseau, partent avec l'export et s'effacent avec le compte.
- **Ce qui existe.** Le journal fait déjà tout cela, et l'absence y range un réglage.
- **La contrainte de format.** Un serveur d'une version précédente refuse un lot entier dès qu'un de ses
  événements a un type, ou une clé, qu'il ne connaît pas.

## Options

1. **Deux types d'événements, `objectif` et `decalage`, et une clé `palier` dans l'événement `examen`.**
2. **Une table de réglages, et sa route.** Une seconde synchronisation, avec ses conflits, son export et sa
   suppression à écrire, pour quelques événements par mois.
3. **Le stockage de l'appareil.** Il ne suit pas la personne : deux appareils n'auraient pas les mêmes
   dates.
4. **Un seul type `programme`, qui porte tout l'état.** Deux appareils sans réseau qui cochent chacun un
   objectif perdraient l'une des deux coches.

5. **Un type `reglage`, avec le nom du réglage en clé**, que l'ADR-0018 proposait de préférer à un type par
   réglage. Il ne ferait rien gagner : un serveur strict refuserait un nom inconnu comme un type inconnu, et
   chaque lecteur trierait par nom au lieu de trier par type. Et l'absence, déjà émise, garderait sa forme.

## Décision

**Option 1** (`src/domaine/journal/evenement.ts`).

- **`objectif`** : `unite` est l'identifiant de l'objectif, `resultat` est `{ atteint }`. Le dernier du
  journal vaut, objectif par objectif.
- **`decalage`** : `unite` est l'identifiant du cours, `resultat` est `{ decalages }`, la liste entière de
  `{ depuis, semaines }`, douze au plus, de une à quatre semaines chacun. Le dernier événement vaut, comme
  pour une absence. Revenir en arrière, c'est écrire la liste sans sa dernière entrée.
- **`examen`** gagne `palier`, facultatif : l'identifiant du palier que ce passage juge. Il compte partout
  comme un autre examen. « Validé » n'est pas écrit : il se dérive des passages et de la barre du cours.
- **Une coche et un décalage ne sont pas de la progression** (`estDeLaProgression`) : ni révision, ni
  série, ni départ d'un planning en semaines, ni cours commencé.
- **La clé du contenu sépare les versions.** Ces trois formes ne naissent que dans un cours dont le
  planning porte `objectifs`, `decalage` ou `paliers`, et une clé n'entre dans un cours monté qu'à la
  version qui suit celle qui la connaît (invariant 8). La version qui lit ces clés est aussi celle qui
  accepte ces formes : quand la première part, la version d'avant l'accepte déjà. À la différence des
  ADR-0014, 0018 et 0021, les écrans n'attendent donc pas une seconde version. Le format et le journal
  arrivent ensemble, d'une pièce.
- **`v` reste à 1.**

## Conséquences

- **Le seuil du retour arrière** : dès qu'un cours monté porte une de ces clés, le serveur ne redescend plus
  sous la première version qui les connaît. `docs/exploitation.md` l'écrit.
- **Un appareil d'avant** ignore les clés du planning, et n'émet rien. Resté à la `v0.34.0` ou à une version
  plus ancienne, il prend une coche ou un décalage lus au serveur pour une progression : au plus, ils
  avancent le départ d'un planning en semaines et marquent le cours commencé, jusqu'à sa mise à jour. Rien
  n'est perdu.
- **Une coche survit à son texte** : elle suit l'identifiant (ADR-0003). Un objectif retiré du cours laisse
  ses événements au journal, sans effet.
- **La notice change avec l'écran qui émet** : les objectifs cochés et le programme décalé sont gardés,
  facultatifs, et ne servent qu'à la personne.
- **Aucune migration** : `type` et `resultat` sont des textes sans contrainte en base.
- **Difficile à changer** : les deux types, la forme des trois résultats, et la règle du dernier événement.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : les formes, leurs bornes, et ce qui est hors de la progression.
- `src/client/stockage/journal-local.test.ts` : elles partent avec la file, sans se mêler aux réponses.
- `src/client/synchro-restauration.test.ts` : elles repartent après une restauration du serveur.
- `src/serveur/routes-journal.test.ts` et `src/serveur/comptes/export.test.ts` : le serveur les range, les
  relit et les exporte. La suppression d'un compte efface ses événements sans lire leur type
  (`src/serveur/comptes/suppression.test.ts`).
- `src/outillage/memoire/lire-journaux.test.ts` : les outils du poste les écartent.

## Révision

À rouvrir si un réglage du programme doit appartenir à la classe et non à la personne, ou si les coches
doivent se montrer à quelqu'un d'autre.
