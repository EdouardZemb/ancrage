# ADR-0026 — La vitesse d'une série de notes tirées entre au journal

- **Statut** : accepté le 2027-01-01
- **Contexte amont** : le lot MU2 (`ancrage#476`), qui fait tirer des notes au hasard pendant une durée
  écrite ; l'étude EdouardZemb/ancrage-donnees#412, qui lit dans la recherche que le déchiffrage se
  travaille à rythme imposé. Il complète l'ADR-0013 (ce que note une réponse) et l'ADR-0020 (le niveau),
  sans les réécrire.

## Contexte

Une carte à extrait pose toujours les mêmes notes : on finit par reconnaître la carte, pas la note. Une
carte tirée pose des notes différentes à chaque fois, et ce qu'elle mesure est une vitesse, en notes
justes par minute. Il faut décider ce que le journal en garde, et ce qu'une série manquée fait à la
mémoire de la carte.

## Options

**Ce que garde le journal**

- **a. Rien de plus** : la série est une réponse juste ou fausse. La vitesse, qui est le progrès que la
  personne veut voir, serait perdue d'un appareil à l'autre.
- **b. La vitesse**, un entier.
- **c. Chaque note de la série.** Une trentaine d'événements par minute, pour un détail qui ne sert qu'au
  tirage suivant.

**Ce que fait une série manquée**

- **Une faute ordinaire** : la carte revient le jour même, et une série se referait aussitôt. La fiche du
  lot demande une série par jour au plus.
- **Rien dans la mémoire**, comme une faute à un niveau haut : la carte ne reculerait jamais, et
  reviendrait de plus en plus rarement sans que la vitesse soit atteinte.
- **Une faute, due le lendemain.**

## Décision

**b, et une faute due le lendemain.**

- **Une série est une réponse à sa carte** : `resultat: { juste, mode: 'choix', vitesse }`. `vitesse` est
  un entier de 0 à 240. Absente, la réponse n'est pas une série. `v` reste à 1.
- **Elle est juste** si la vitesse atteint le seuil écrit sur la carte et si neuf notes répondues sur dix
  sont justes. Ni le taux ni les notes n'entrent au journal.
- **Une série manquée passe par la mémoire comme une faute**, mais son échéance n'est jamais avant le
  lendemain. La règle est dans le rejeu, sur la présence de `vitesse` : deux appareils au même journal
  s'accordent.
- **Les notes manquées restent sur l'appareil**, hors du journal : elles pèsent dans le tirage suivant, et
  ne suivent pas la personne.
- **Une série quittée n'écrit rien.**
- **L'ajustement de la mémoire et les mesures du poste laissent les séries de côté** : « juste » y veut
  dire « vitesse atteinte », pas « rappelé ». Dans l'usage de la classe, une série compte comme une
  révision de sa carte.

**Deux temps** (invariant 8). La première PR du lot accepte `vitesse` au journal et `tirage` dans le
format, sans rien émettre. La seconde pose la série. Aucune étiquette n'est posée entre les deux, et un
cours monté n'écrit `tirage` qu'à la version qui suit la première étiquette portant la seconde.

## Conséquences

- **La notice change à la version qui émet** : le journal garde aussi la vitesse d'une série, et le
  téléphone les notes manquées.
- **Le retour arrière** ne redescend plus sous la première version qui connaît `vitesse`, une fois une
  vitesse émise : un serveur d'avant refuserait tout lot de réponses qui en porte une, et la file du
  cours attendrait entière.
- **Une application d'avant**, qui dérive l'état sans la règle du lendemain, verrait la carte due le jour
  même après une série manquée. La règle de version du format borne ce cas à une version.
- **Difficile à changer** : le sens de `vitesse` (des notes justes par minute, arrondies), une fois émis.
  Le seuil, la durée, le taux de neuf sur dix et le poids des notes manquées ne sont pas au journal : ils
  se changent dans le cours ou dans le code.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : la vitesse est facultative, entière et bornée.
- `src/domaine/progression/niveaux.test.ts`, `etat.test.ts` et `fsrs.test.ts` : une série manquée est
  due le lendemain dans les deux rejeux, et sa mémoire recule comme pour une faute.
- `src/client/synchro.test.ts` : un serveur qui refuse la vitesse laisse la file entière.
- `src/outillage/memoire/cartes-a-ajuster.test.ts` et `mesures.test.ts` : les séries restent de côté.

## Révision

À rouvrir si l'usage montre qu'une série par jour ne suffit pas à faire monter la vitesse, ou si un
autre exercice minuté (un rythme frappé, une dictée) demande une autre mesure que des notes par minute.
