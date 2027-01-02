# ADR-0028 — Un pont vit hors des cours, et se révise au journal du premier

- **Statut** : accepté le 2027-01-02
- **Contexte amont** : le lot P2 (`ancrage#506`), des questions qui relient deux cours ; l'étude est au dépôt de
  données. Il applique l'ADR-0001 (les droits par cours) et l'ADR-0004 (le journal), sans les réécrire.

## Contexte

Un pont est une question qui demande ensemble une notion d'un cours et une notion d'un autre. Jusqu'ici, tout
contenu est dans un cours, tout droit se donne sur un cours, et le journal se tient par personne et par cours. Un
pont touche les trois : il faut décider où il s'écrit, qui le reçoit, et où vont ses réponses.

## Options

**Où il s'écrit**

- **a. Dans le premier des deux cours.** La réponse d'un cours est la même pour tous ceux qui l'ont : y citer l'autre
  cours dirait qu'il existe à qui n'y a pas droit (invariant 1). Il faudrait la tailler par personne.
- **b. Dans un cours à part, fait de ponts.** Ce cours demanderait un droit à lui, à tenir d'accord avec les deux
  autres, et paraîtrait dans la liste des cours.
- **c. Dans un fichier à la racine du contenu, servi par une route à lui.**

**Où vont ses réponses**

- **Un journal des ponts.** Une table, un export, une suppression de compte et une synchronisation de plus.
- **Une réponse pour chacune des deux notions.** Un pont manqué ne dit pas laquelle des deux l'a été : les dates des
  deux cartes seraient faussées.
- **Le journal d'un des deux cours**, à l'identifiant du pont.

## Décision

**c, et le journal du premier cours nommé, son cours d'attache.**

- **`ponts.yaml`, à la racine, est facultatif.** Un pont nomme deux cours et une carte de chacun, dans le même ordre.
- **`GET /api/ponts` ne rend que les ponts dont la personne peut lire les deux cours.** La règle est dans
  `src/domaine/acces.ts`, et se contrôle à chaque requête. Qui n'en a aucun reçoit une liste vide, la même que s'il
  n'en existait pas.
- **Un pont « à vérifier » compte ses deux cours comme tels** : un groupe ne le reçoit qu'avec la dérogation des deux
  (invariant 9).
- **Une réponse à un pont est une réponse ordinaire**, à son identifiant, au journal du cours d'attache. Le pont a sa
  propre échéance ; celles de ses deux notions ne bougent pas.
- **Le cours d'attache ne change jamais** : ses réponses resteraient à l'ancien journal. `contenus:verifier --base`
  refuse le changement.

## Conséquences

- **Qui perd le droit sur un des deux cours perd le pont**, et garde ses réponses au journal. Elles reprennent si le
  droit revient.
- **L'appareil garde les ponts à part des cours** : oublier un cours doit aussi retirer ses ponts.
- **Une carte qu'un pont emploie ne se retire pas seule** : le contrôle du contenu refuse un pont sans sa notion.
- **Le retour arrière** ne redescend pas sous la première version qui lit `ponts.yaml`, une fois ce fichier monté.
  Les réponses, elles, ne gênent aucune version (`docs/exploitation.md`).
- **Difficile à changer** : le cours d'attache, et l'identifiant d'un pont. Le rythme, le plafond de nouveaux ponts et
  le moment où un pont s'ouvre ne sont pas au journal : ils se changent dans le code.

## Confirmation

- `src/domaine/acces.test.ts` : chaque droit, et chaque dérogation, qui manque ferme le pont.
- `src/serveur/routes-ponts.test.ts` : sans les deux droits, la réponse est celle d'un contenu sans pont, à l'octet.
- `src/serveur/contenus/cli.test.ts` : un cours d'attache qui change est refusé contre la base.

## Révision

À rouvrir si un pont doit relier plus de deux cours, ou si ses réponses devaient compter pour ses notions.
