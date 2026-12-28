# Lot N3 : la carte qui grandit (ancrage#302)

Le lot N3 est la troisième étape de la piste [« comprendre une notion »](piste-comprendre.md), « les
paliers dans la séance ». Une notion solide change de question : la définition, un cas à trancher, un
« pourquoi », une situation neuve. Elle garde une seule carte et une seule échéance.
L'[ADR-0020](../decisions/0020-la-carte-qui-grandit.md) porte le choix, ses options et ses simulations.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs
libellés, auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#303 ; l'implémentation, ancrage#304 et ancrage#306 (la première version, qui accepte et calcule
sans rien montrer, en prod avec la `v0.33.0`), ancrage#310 (la seconde, qui pose les questions) et
ancrage#323 (les corrections de la revue finale).

L'issue mettait le calcul du niveau dans la seconde version. Il est passé dans la première, où il ne se
voyait pas, pour qu'un retour arrière sache lire les réponses hautes.

## Les décisions

- **N3-D1. Le format.** Une carte peut porter `questions`, une liste non vide. Chacune a `id`, `niveau`
  (`discerner`, `expliquer`, `transferer`) et `question` ; `discerner` a une `reponse`, les deux autres
  des `points`, deux au moins, sans doublon. `aide` et `emploie` sont facultatifs, aux règles de ceux de
  la carte, sauf un : les liens d'une question n'entrent ni dans la recherche des cycles, ni dans l'ordre du
  cours. Une situation peut employer une notion qui vient plus tard. Les textes suivent la règle des textes d'une carte. Une question n'a pas de statut : elle
  suit celui de sa carte. Elle se signale par son propre identifiant, que le serveur connaît dès la version N.
- **N3-D2. Le sens direct seul** reçoit les questions. Une carte sans sens inverse peut en porter.
- **N3-D3. Le journal** : `resultat.niveau`, facultatif, l'un des trois noms ; `retenir` ne s'écrit pas,
  absent le dit.
- **N3-D4. Monter.** Les crans d'une notion sont `retenir`, puis les niveaux qui ont une question. Elle
  monte d'un cran après une réponse juste à la question de son cran, si la mémoire la tient après cette
  réponse (`boite` d'au moins 4), si la réponse vient à l'échéance ou après, et un autre jour que la
  réponse d'avant : une reprise du jour même ne fait pas monter, une carte neuve non plus.
- **N3-D5. Trois semaines au plus.** L'échéance d'une réponse juste vient au plus tard 21 jours après
  elle, tant que la dernière question n'a pas été réussie : un cran plus haut attend, ou le dernier est
  atteint et sa question pas encore réussie, aux conditions de N3-D4. Descendre annule cette réussite. Tant
  qu'une question attend, une réponse juste donnée en avance, ou à un autre niveau que le cran, ne recule pas
  une échéance encore à venir : la plus proche des deux reste. La borne ne touche ni la mémoire ni une notion sans question.
- **N3-D6. Descendre.** Une faute au niveau `n` ramène au plus haut cran sous `n`, ou laisse plus bas celle qui y
  est déjà. La notion revient le lendemain, sa mémoire, sa boîte et son compte de fautes ne bougent pas.
  Une définition manquée est une faute ordinaire, et ramène à `retenir`. Une faute haute sur une notion
  jamais répondue la laisse neuve. Le jour est celui que le rejeu retient déjà, pour FSRS comme pour Leitner.
- **N3-D7. Une réponse d'un autre niveau que le cran** (deux appareils, une question retirée du cours)
  compte pour la mémoire si elle est juste, et ne fait pas monter. La règle d'une faute haute vaut même
  si la notion n'a plus de question. Un cran ajouté plus tard sous un cran déjà réussi se demande : le
  document du format conseille d'écrire d'un coup les questions d'une notion.
- **N3-D8. L'alternance** : la question d'un cran est celle dont le rang est le nombre des réponses déjà
  données à ce niveau, modulo leur nombre. Rien d'autre n'est gardé.
- **N3-D9. Les éléments rebelles.** Une faute haute est ignorée, et ne coupe pas la suite des justes ; une réussite haute compte dans la
  suite qui en fait sortir, sinon une notion montée resterait rebelle.
- **N3-D10. « Heute » pose la question du cran**, tirée quand la carte vient en tête, et dit le niveau
  de toute carte qui a des questions. Tant qu'aucun geste n'y est fait, la question de tête suit le cran :
  une définition manquée ailleurs, en descendant ou dans un autre onglet, la remplace par la définition.
  Elle ne dépasse pas le cran où la séance a trouvé la notion : montée ailleurs entre-temps, elle attend
  son rendez-vous suivant. Manquée à un niveau haut, la carte sort de la file sans revenir.
  Partout ailleurs, la définition se demande, et la réponse n'a pas de niveau.
- **N3-D11. « Discerner »** se retourne et se juge comme une carte, en `retournee`. **« Expliquer » et
  « transférer »** montrent leur réponse en points à cocher : une ligne dit le compte et le verdict à
  mesure, et un seul bouton, « Continuer », range la réponse, en `montree`. Juste à partir de deux tiers
  des points, sans arrondi : deux sur trois, trois sur quatre, deux sur deux. Une réponse montrée en points
  est un geste : la séance ne se recompose plus et retient la mise à jour ; l'arrêt, lui, ne la range pas.
- **N3-D12. La descente après une faute haute** propose les notions `emploie` de la question, à défaut
  celles de la carte. La halte montre la question manquée et sa réponse, et nomme la carte par son terme.
- **N3-D13. L'écran de fin** dit le nombre de notions montées d'un cran, comparé au cran où la séance les
  a trouvées, et liste une question haute manquée telle qu'elle a été posée.
- **N3-D14. Les outils.** L'ajustement de la mémoire arrête la suite d'une notion à sa première réponse
  haute : ôter ces réponses du milieu ferait lire de longs intervalles sans révision. Le rapport les sort de
  ses délais, de ses modes et de ses reprises, et donne à part leur réussite par niveau, sous le même
  contrôle de confidentialité : c'est elle qui dira si les taux supposés de l'ADR tiennent. Sa projection
  part de l'échéance du rejeu, ne simule pas les crans, et le dit si le cours a des questions. Les « questions
  les plus ratées » et l'avancement de la classe, dans l'administration, ne comptent que les définitions.
- **N3-D15. Le cours servi** porte les questions à la version qui les pose, et non avant. Le client les
  lit sans rigueur : une question illisible est ignorée, sa carte reste.

## Les suites

- **L'horizon** : proposer les notions voisines d'une notion solide. Il reprendra le seuil de N3-D4, et
  demande son propre lot.
- **La réussite réelle par niveau**, que donne le rapport de mémoire (N3-D14), dira si les taux supposés
  par l'ADR-0020 tiennent.
- **Accepté** : l'écoute, les cartes et le quiz demandent la définition. Une notion révisée là à son
  échéance repousse donc sa question d'un rendez-vous, trois semaines au plus. Qui ne passe jamais par
  « Heute » ne voit pas les niveaux.

## L'essai

Au conteneur, le 28/12/2026, sur un cours réel à 360 × 640 : ses 36 questions sortent chacune à leur niveau et
tiennent au-dessus des boutons. Au téléphone, sur le staging, Edouard l'a essayé le
même jour, avec cinq notions préparées pour montrer les trois niveaux : « Ok ».
