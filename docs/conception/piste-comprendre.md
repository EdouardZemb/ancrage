# Piste : comprendre une notion, par ses prérequis et par paliers

Une piste, travaillée par étapes. Cinq sont faites : le lot N1 ([`lot-n1.md`](lot-n1.md)), `emploie`,
`public`, `acquis` et leurs contrôles ; le lot N2 ([`lot-n2.md`](lot-n2.md)), la descente vers les
notions qu'une carte manquée suppose ; le lot N3 ([`lot-n3.md`](lot-n3.md)), la carte qui grandit ; le
lot N4 ([`lot-n4.md`](lot-n4.md)), l'horizon et l'ordre des cartes neuves ; et le lot N5
([`lot-n5.md`](lot-n5.md)), le mécanisme d'une notion sous sa carte. Le reste n'est pas engagé : chaque étape devient une issue
« Lot » le jour où l'on décide de la travailler.

## Le constat

Une carte vérifie qu'on retient une définition, pas qu'on la comprend. Or une définition emploie
d'autres notions, que l'apprenant peut ne pas comprendre, et qu'un formateur doit savoir expliquer
à son tour. Exemple inventé : un cours de cuisine définit la mayonnaise comme « une émulsion
stable » ; réciter la phrase ne dit pas qu'on sait ce qu'est une émulsion, ni pourquoi elle
tranche.

Ajouter une carte au cas par cas ne suffit pas : rien ne dit quelles autres notions manquent, ni où
s'arrêter. Il faut une règle, tenue à l'écriture du cours.

## Le principe : pas d'IA dans l'application

L'IA sert, comme aujourd'hui, à écrire le contenu, relu en PR. L'application reste déterministe :
elle planifie, montre et note. Tout se dérive du manifeste et du journal (ADR-0004).

## La règle de fermeture

Tout terme technique d'une définition reçoit une seule case :

- **lié** : c'est une carte du cours, et la carte qui l'emploie le dit ;
- **appui** : on crée une carte d'appui, avec sa source ;
- **acquis** : le public déclaré du cours le sait déjà, et le cours l'écrit ;
- **reformulé** : la définition se réécrit sans lui.

Une carte d'appui se définit avec des mots courants, des acquis ou d'autres cartes : c'est la règle
d'arrêt, bornée à deux tours. Le public déclaré décide de la limite entre « appui » et « acquis ».

## Où la règle se tient

1. **À l'écriture**, hors de l'application : l'auteur, aidé de l'IA, lit chaque définition, classe
   ses termes, et écrit le relevé dans la PR de contenu.
2. **Dans `contenus:verifier`** : ce qui est déterministe. Refus : un lien vers ce qui n'est pas une
   carte du cours, un cycle. Avertissement : une carte posée avant une notion qu'elle emploie ; une
   définition qui cite le recto d'une autre carte sans lien.
3. **Dans la PR** : la personne qui relit tranche les acquis.

## Ce que le format gagnerait

- `emploie` sur une carte : une liste d'identifiants de cartes. Orienté, distinct de
  `confondu_avec`, qui dit « voisin » et non « prérequis ».
- `public` et `acquis` dans le manifeste du cours.
- `notion` et `palier` sur une tâche de feuille, pour la rattacher à une carte.

La carte reste la notion. Un module de notions à part ne se justifierait que si une notion demandait
plusieurs cartes.

## Quatre paliers, sans échelle stricte

| Palier | Ce qu'on sait faire | Le test | Ce que le format a déjà |
| --- | --- | --- | --- |
| 1. Retenir | redonner la définition | rappel | carte, QCM de définition |
| 2. Discerner | reconnaître la notion dans un cas, la séparer de ses voisines | classer exemples et contre-exemples | `classement`, `appariement`, `vrai-faux`, `confondu_avec` |
| 3. Expliquer | dire pourquoi et comment, relier aux autres notions | expliquer avec ses mots, puis cocher les points attendus | tâche `ouverte` (lot F3) |
| 4. Transférer | s'en servir dans une situation nouvelle | un cas jamais vu | tâche `ouverte` sur un cas |

Les paliers ne dépendent d'aucune certification : un référentiel se traduit vers eux. Ils viennent
de la recherche : des sortes de savoir qui s'apprennent chacune par sa méthode (Koedinger et al.,
cadre KLI), le transfert comme preuve de la compréhension (Mayer, 2002), la production active
(Chi et Wylie, 2014). Ils ne se verrouillent pas l'un derrière l'autre : s'entraîner au haut niveau
sert le haut niveau sans attendre les faits, et le mélange sert les deux (Agarwal, 2019).

Le palier visé se choisit par notion. Le graphe dit où investir : une notion que beaucoup d'autres
emploient mérite d'être expliquée, pas seulement retenue.

## Ce que l'application en ferait

Dans l'ordre où cela vaudrait la peine :

1. **L'ordre**, fait autrement par le lot N4 : sans planning, les cartes neuves dont les notions employées
   sont déjà vues passent d'abord, et aucune n'est bloquée. L'idée de départ : une carte neuve ne se pose pas
   avant les cartes qu'elle emploie. Le principe de pré-entraînement (Mayer) le soutient.
2. **Le prérequis après une faute**, fait autrement par le lot N2 : une halte propose les notions
   employées, et la personne choisit d'y descendre. L'idée de départ : l'aide montre les notions
   employées, comme elle montre `confondu_avec` ; un prérequis fragile revient dans la séance.
3. **Les paliers dans la séance**, faits autrement par le lot N3 : la question d'une notion solide monte
   de niveau, à son échéance, dans la même carte. L'idée de départ : les exercices des paliers 2 à 4 d'une notion s'ouvrent dès que
   sa carte a été vue, et se mêlent aux révisions. Une tâche ouverte, jugée par la personne, doit y
   trouver sa place : c'est le cœur du lot.
4. **L'horizon**, fait par le lot N4 : à la fin d'une séance, une notion solide propose ses voisines jamais
   vues.
5. **Plus tard** : la petite carte d'une notion (avant, après) ; un bouton « je ne comprends pas ce
   mot », à peser contre la minimisation (ADR-0007), comme le bouton « signaler »
   (ancrage-donnees#92).

Écarté : un modèle complet de l'apprenant (espace de connaissances, crédit implicite entre notions).
Il vaut pour des milliers de notions tenues par des équipes d'experts.

Un verrou par maîtrise, s'il y en a un, reste souple, ne joue que dans la séance du jour, et cède
devant l'échéance du cours : la méta-analyse de Kulik et al. (1990) montre un gain, mais aussi un
achèvement en baisse quand le rythme est libre.

## Les essais avant le code

Sur un cours réel, avec le format actuel : deux notions travaillées par niveaux
(ancrage-donnees#240), puis la règle de fermeture passée à la main sur une centaine de
cartes (ancrage-donnees#241). Près d'une définition sur deux citait déjà le terme d'une
autre carte, et la règle a produit une vingtaine de cartes d'appui, fermée en deux tours.
