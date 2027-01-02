# ADR-0029 — L'étape ouverte et le temps prévu par jour au journal

- **Statut** : accepté le 2027-01-02
- **Contexte amont** : issue 504 du dépôt (`ancrage#504`, lot LG7) ; ADR-0004 (le journal, auquel on ne fait
  qu'ajouter) ; ADR-0022 (les réglages du programme au journal, et la clé du contenu qui sépare les
  versions) ; ADR-0003 (les identifiants de contenu).

## Contexte

- **Ce que le lot demande.** Dans un cours que l'on suit seul, une étape s'ouvre quand la précédente est faite,
  et la fin du programme se déduit du temps prévu par jour. Les deux suivent la personne d'un appareil à
  l'autre, se font sans réseau, partent avec l'export et s'effacent avec le compte.
- **Ce qu'on pourrait dériver.** Le journal dit quand la dernière carte d'une étape a été vue : l'ouverture de la
  suivante s'en déduirait, sans rien ranger.
- **Ce qui s'y oppose.** Une carte ajoutée à une étape finie, un sens de cartes changé ou une réponse annulée
  refermeraient les étapes d'après, avec leurs cartes déjà vues. Et « Ouvrir la suite », un choix, ne se
  dérive de rien.

## Options

1. **Deux types d'événements, `etape` et `rythme`.**
2. **Tout dériver du journal des réponses.** Rien à ranger, mais le programme se refermerait à chaque retouche
   du contenu, et le choix d'avancer n'aurait nulle part où vivre.
3. **Un seul événement qui porte toutes les ouvertures**, comme le décalage. Deux appareils sans réseau qui
   ouvrent chacun une étape perdraient l'une des deux.
4. **Garder le temps prévu sur l'appareil**, comme avant. Deux appareils n'annonceraient pas la même fin.

## Décision

**Option 1** (`src/domaine/journal/evenement.ts`).

- **`etape`** : `unite` est l'identifiant de l'étape, ou celui du palier dont l'examen s'ouvre ; `resultat` est
  `{ depuis }`, le jour de l'ouverture. Le premier jour du journal vaut. Rien ne referme une étape.
- **`rythme`** : `unite` est l'identifiant du cours ; `resultat` est `{ minutes }`, un entier de 5 à 240, ou `null`
  pour la journée habituelle. Le dernier événement vaut.
- **L'application écrit une ouverture** quand elle la constate, ou quand la personne ouvre la suite. Une ouverture
  écrite deux fois, par deux appareils, ne change rien.
- **Le jour où un cours entamé reçoit la clé**, ce que les dates écrites ont ouvert le reste, à ces dates. Ces
  premières ouvertures ne s'écrivent qu'une fois l'appareil à jour avec le serveur : un journal reçu à moitié
  ferait croire à un début.
- **Ni l'un ni l'autre n'est de la progression** (`estDeLaProgression`) : ni révision, ni série, ni départ d'un
  planning en semaines, ni cours commencé.
- **La clé du contenu sépare les versions**, comme dans l'ADR-0022 : ces événements ne naissent que dans un cours
  dont le planning porte `effort: true`, et cette clé n'entre dans un cours monté qu'à la version qui suit
  celle qui la connaît.
- **`v` reste à 1.**

## Conséquences

- **Le seuil du retour arrière** : dès qu'un cours monté porte `effort`, ou l'`id` d'une étape, le serveur ne
  redescend plus sous la première version qui les connaît. `docs/exploitation.md` l'écrit.
- **Un appareil d'avant** ignore la clé, garde les dates écrites, et n'émet rien.
- **Une étape retirée du cours** laisse son ouverture au journal, sans effet. Une étape ajoutée entre deux étapes
  ouvertes est ouverte avec celle qui la suit.
- **La fin du programme n'est pas écrite** : elle s'estime à chaque ouverture du cours, et change avec le cours,
  le temps prévu et le travail fait.
- **La notice change avec l'écran qui émet.**
- **Aucune migration** : `type` et `resultat` sont des textes sans contrainte en base.
- **Difficile à changer** : les deux types, la forme de leurs résultats, et les règles du premier jour et du dernier
  événement.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : les formes, leurs bornes, et ce qui est hors de la progression.
- `src/domaine/seances/enchainement.test.ts` : le premier jour, l'arrivée de la clé, ce qui ne se referme pas.
- `src/serveur/routes-journal.test.ts` et `src/serveur/comptes/export.test.ts` : le serveur les range, les relit et
  les exporte.
- `src/outillage/memoire/lire-journaux.test.ts` : les outils du poste les écartent.

## Révision

À rouvrir si le programme d'une classe doit suivre l'effort de chacun, ou si une étape doit pouvoir se refermer.
