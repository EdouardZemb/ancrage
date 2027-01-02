# ADR-0027 — Une règle composée se révise au journal, avec le code de la faute

- **Statut** : accepté le 2027-01-02
- **Contexte amont** : le lot LG6 (`ancrage#491`), qui compose des phrases neuves pour réviser une règle de
  grammaire ; l'étude EdouardZemb/ancrage-donnees#436. Il complète l'ADR-0013 (ce que note une réponse) et
  suit la forme de l'ADR-0026 (la vitesse), sans les réécrire.

## Contexte

Un exercice fixe se retient par cœur : on sait la réponse, pas la règle. Une règle composée pose une phrase
différente à chaque fois. Ce qui se révise n'est donc plus un élément du cours qui a son texte, mais la règle.
Il faut décider ce que le journal en garde, et qui calcule son échéance.

## Options

**Ce que garde le journal**

- **a. Une réponse par séance de cinq phrases**, juste si aucune n'est manquée. Un rechargement au milieu
  perdrait la séance, et le compte des fautes.
- **b. Une réponse par phrase, à l'identifiant de la règle**, et le code de la faute quand le cours l'a prévue.
- **c. La phrase et la saisie.** L'ADR-0007 l'écarte : ce que la personne tape n'entre jamais au journal.

**L'échéance de la règle**

- **Celle des cartes** (Leitner ou FSRS) : cinq réponses du même jour y compteraient pour cinq révisions, et une
  faute suivie de quatre justes, pour une réussite.
- **Une échéance à elle**, dérivée du journal par séance.

## Décision

**b, et une échéance à elle.**

- **Une phrase composée est une réponse à sa règle** : `resultat: { juste, mode, faute }`, à l'unité de la règle.
  `mode` est `saisie` ou `choix`. `faute` est le code que le cours donne à une faute prévue, de 20 caractères au
  plus, des minuscules et des tirets ; absent pour une réponse juste et pour une faute imprévue. `v` reste à 1.
- **Le rang de la phrase ne s'écrit pas** : c'est le nombre de réponses que la règle a déjà au journal. Deux
  appareils au même journal posent la même phrase.
- **L'échéance d'une règle se dérive à part**, jour par jour (`src/domaine/phrases/`). Le rejeu des cartes ne
  change pas ; l'état qu'il calcule pour l'unité d'une règle n'est lu par personne.
- **L'ajustement de la mémoire et les mesures du poste laissent ces réponses de côté** : elles disent une règle
  appliquée, pas un rappel.

**Deux temps** (invariant 8). La version qui accepte `faute` lit aussi la clé `compose` du format. Un cours monté
n'écrit `compose` qu'à la version qui la suit : aucune réponse de ce genre ne peut partir avant.

## Conséquences

- **La notice change à la version qui pose les phrases** : le journal garde aussi la sorte de faute.
- **Le retour arrière** ne redescend plus sous la première version qui connaît `faute`, une fois une faute
  émise : un serveur d'avant refuserait tout lot de réponses qui en porte une.
- **Changer les mots d'une règle change l'ordre de ses phrases** : une phrase déjà vue peut revenir. Rien
  d'autre ne se perd.
- **Difficile à changer** : le sens d'un code de faute, une fois émis. Un cours qui renomme un code perd le compte
  de l'ancien. Les intervalles et la taille d'une séance ne sont pas au journal : ils se changent dans le code.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : la faute est facultative, bornée, et refusée sur une réponse juste.
- `src/domaine/contenu/regle-composee.test.ts` : un code que le journal refuserait ne s'écrit pas au cours.
- `src/outillage/memoire/mesures.test.ts` : les réponses d'une règle restent de côté.

## Révision

À rouvrir après les quatre semaines de l'essai, selon les phrases jugées absurdes et les fautes par règle.
