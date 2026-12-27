# ADR-0020 — La carte qui grandit : une notion, une échéance, et le niveau de la question au journal

- **Statut** : accepté le 2026-12-27
- **Contexte amont** : la piste `docs/conception/piste-comprendre.md` et ses quatre paliers ; le lot N2
  (la descente) ; l'étude EdouardZemb/ancrage-donnees#324. Il complète l'ADR-0012 (la mémoire) et
  l'ADR-0013 (ce que note une réponse), sans les réécrire.

## Contexte

Une carte vérifie qu'on retient une définition, pas qu'on sait s'en servir. La piste distingue quatre
niveaux : retenir, discerner, expliquer, transférer. Il faut décider où vit le niveau d'une notion, ce
que le journal en garde, et ce qu'une faute à un niveau haut fait à la mémoire.

Exemple inventé, la notion « émulsion » : la définition ; « ta mayonnaise tranche : qu'est-ce qui a
lâché ? » ; « pourquoi le jaune d'œuf la tient-il ? » ; « rattrape une vinaigrette pour vingt
personnes ».

Deux faits mesurés par simulation, avec l'ordonnanceur de l'application (rétention 0,9) :

- **Une échéance par niveau coûte cher** : 29 révisions par jour pour 146 notions, contre 7 avec une
  seule échéance par notion.
- **Les rendez-vous se raréfient vite** : une carte toujours sue revient aux jours 2, 13, 59, puis 222.
  Un niveau par rendez-vous amènerait donc le quatrième au bout de sept mois.

## Options

**Où vit le niveau**

1. **Une carte par niveau**, chacune avec son échéance. Rien à changer au code, mais quatre fois plus de
   révisions, et rien ne relie les niveaux d'une notion.
2. **Une seule carte, qui porte plusieurs questions**, et une seule échéance. La mémoire dit quand elle
   revient, le niveau dit quelle question se pose.

**Ce que garde le journal**

- **a. Rien** : le niveau se déduit de la suite des réponses. Impossible : l'onglet des cartes, le quiz
  et la descente demandent la définition d'une notion déjà haute, et rien ne le dirait.
- **b. Le niveau de la question posée.** Un mot parmi trois.
- **c. L'identifiant de la question.** Il dirait aussi laquelle échoue le plus. Mais une question retirée
  du cours ferait perdre le niveau des réponses passées, et changerait donc l'état d'une personne.

**Ce que fait une faute à un niveau haut**

- **Une faute ordinaire** (« Again ») : la notion repart de presque zéro. On savait pourtant la
  définition.
- **Une note de plus** (« Hard ») : contraire à la note binaire de l'ADR-0012.
- **Rien dans la mémoire** : la faute change le niveau et l'échéance, pas la solidité.

## Décision

**Option 2, avec b, et une faute haute qui ne touche pas la mémoire.**

- **Une carte peut porter des `questions`**, chacune d'un niveau : `discerner`, `expliquer`,
  `transferer`. Sa définition est le premier niveau, `retenir`. Une carte sans question ne change pas.
- **Une réponse note son niveau** : `resultat: { juste, mode?, niveau? }`, une énumération fermée.
  Absent, c'est `retenir` : toutes les réponses d'avant, et celles de l'onglet des cartes, du quiz, de
  l'écoute et de la descente. `v` reste à 1.
- **Le niveau se dérive du journal**, comme la mémoire (invariant 5). Rien n'est stocké.
- **Une notion est solide** quand la mémoire la tient au moins huit jours : le niveau 4 sur 5 de
  l'ADR-0012 (`boite`). Une carte sue du premier coup l'est à son deuxième rendez-vous, deux jours plus
  tard. Avec Leitner, c'est la quatrième boîte.
- **On monte d'un cran** après une réponse juste, donnée à l'échéance ou après, à la question du niveau
  en cours, si la notion est solide. La nouvelle question se pose au rendez-vous suivant, jamais dans la
  foulée. Un niveau sans question se saute.
- **Ce rendez-vous vient dans trois semaines au plus**, tant qu'un niveau plus haut attend. Sans cette
  borne, le dernier niveau viendrait au bout de sept mois ; avec elle, vers le 70e jour.
- **On descend d'un cran** après une faute à un niveau haut, et la notion revient le lendemain. Sa
  mémoire ne bouge pas. Elle ne repasse pas dans la même séance : la réponse vient d'être lue.
- **La définition manquée** reste une faute ordinaire (ADR-0012), et ramène à `retenir`, d'où que l'on
  vienne : ce qui manque est la base.
- **Les niveaux vivent dans le sens du terme vers la définition.** L'autre sens, retrouver le terme, garde
  sa question et son échéance à lui : c'est un autre savoir, et sa progression existe déjà.
- **« Expliquer » et « transférer » se jugent par des points** : la personne répond pour elle, la réponse
  s'affiche découpée, elle coche ce qu'elle avait dit. Juste à partir des deux tiers. Ni les points
  cochés ni un texte n'entrent au journal (ADR-0007) ; le mode est `montree`.
- **Aucune IA** dans l'application : les questions s'écrivent et se relisent en PR de contenu.

**Deux versions** (invariant 8). La version N accepte `niveau` au journal et `questions` dans le format ;
elle n'émet rien. La version suivante pose les questions et note le niveau. Un cours monté n'écrit
`questions` qu'une fois N en production.

## Conséquences

- **La charge**, simulée pour 146 notions installées en un mois, avec 90, 80, 65 et 55 % de réussite du
  premier au quatrième niveau : 6,6 révisions par jour sans question, 6,9 si 12 notions en portent, 9,9
  si toutes en portent (jours 60 à 90). Ces taux sont supposés, pas mesurés.
- **L'état d'une notion dépend aussi du cours** : ajouter une question à une notion solide avance son
  prochain rendez-vous, à trois semaines au plus après la dernière réponse. C'est voulu.
- **La solidité mesure la définition, avec un biais** : une réussite haute la renforce, une faute haute ne
  l'affaiblit pas. L'ajustement de la mémoire laisse les réponses hautes de côté.
- **Une faute haute ne rend pas une carte « rebelle »** (lot M6) : les fautes de définition seules
  comptent.
- **La notice change à la version qui émet** : le journal garde aussi le niveau de la question.
- **Le retour arrière** ne redescend plus sous la version N, une fois la suivante en ligne : un serveur
  d'avant refuserait tout lot de réponses qui porte un niveau.
- **Difficile à changer** : les trois noms de niveau, une fois émis ; l'unité à laquelle s'attachent les
  réponses hautes (la carte, dans le sens du terme vers la définition). Le seuil de huit jours, la borne
  de trois semaines et la règle des deux tiers ne sont pas au journal : ils se changent dans le code, et
  l'état se redérive, sauf le verdict des points, déjà donné.

## Confirmation

- `src/domaine/journal/evenement.test.ts` : la liste fermée des niveaux ; une réponse sans niveau reste
  valide.
- Les tests du niveau dérivé, à écrire dans `src/domaine/progression/` : monter, descendre, sauter un
  niveau, la borne, une réponse en avance, la définition manquée ; deux appareils au même journal
  s'accordent. Ils passent à la mutation.

## Révision

À rouvrir si les vraies réussites aux niveaux hauts s'écartent beaucoup des taux supposés, si l'usage
montre qu'on se juge trop large en cochant, ou si l'horizon (proposer les notions voisines d'une notion
solide) demande un autre seuil que huit jours.
