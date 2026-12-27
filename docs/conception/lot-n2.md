# Lot N2 : la descente vers les notions qu'une carte suppose (ancrage#287)

Le lot N2 est la deuxième étape de la piste [« comprendre une notion »](piste-comprendre.md), « le
prérequis après une faute ». Après une carte manquée, l'application propose jusqu'à trois notions que la
carte emploie (`emploie`, lot N1), en fait réviser une ou plusieurs, sur deux crans au plus, puis ramène
à la carte de départ. Rien de nouveau n'entre au journal, dans l'API en écriture, ni dans le format des
contenus. L'étude qui l'a choisie, parmi cinq mécaniques : EdouardZemb/ancrage-donnees#324.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs
libellés, auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#289 ; l'implémentation, ancrage#290 (le calcul des notions et le cours servi) et ancrage#292
(l'écran).

Au retour, la carte de départ n'est pas reposée : elle se relit avec sa réponse, et revient en fin de
séance. Reposée aussitôt, elle se jugerait sur une réponse qu'on vient de lire. Edouard l'a décidé le
27/12/2026.

## Les décisions

- **N2-D1. `emploie` est servi**, et lui seul des trois clés du lot N1 : `public` et `acquis` restent
  à l'auteur. Cette décision remplace N1-D8. Le client le lit sans rigueur : ce qui n'est pas une
  liste, un élément qui n'est pas un texte, un identifiant qui ne désigne aucune carte, la carte
  elle-même et un double sont ignorés.
- **N2-D2. Les notions proposées** sont les unités directes (terme vers définition) des cartes
  employées, trois au plus par halte, fixées quand elle s'ouvre. D'abord les jamais vues (boîte 0),
  puis les moins solides (la boîte), puis l'ordre des liens. N'y sont pas : la carte de départ, une
  notion déjà répondue dans cette descente, une notion sue en descendant plus tôt dans la même séance,
  ni, dans « Heute », un élément écarté pour aujourd'hui (T2-D3). Un lien vaut pour les deux sens de
  la carte manquée.
- **N2-D3. La descente s'ouvre après une carte manquée** dans « Heute » et dans l'onglet des cartes,
  « Pas su » ou saisie fausse, s'il y a une notion à proposer. Une saisie déclarée juste par la
  personne est juste. Le quiz, l'examen blanc, le pré-test et l'écoute ne l'ouvrent pas.
- **N2-D4. Un seul écran, la halte** : la carte du cran, sa question et sa réponse, puis « Cette carte
  suppose » et les notions, une par bouton. Le bouton principal quitte le cran : au départ, il
  reprend la séance ; plus bas, il remonte d'un cran et nomme la carte où il ramène. Un repère dit le
  cran. Il ne demande jamais de rejuger la carte. Une notion répondue quitte la liste ; quand il n'en
  reste aucune, le titre de la liste s'en va aussi. Le bouton d'une notion coupe un terme long à deux
  lignes, son nom entier restant celui que lit un lecteur d'écran.
- **N2-D5. Toucher une notion pose sa carte**, retournée puis « Su » ou « Pas su », jamais en saisie,
  par `QuestionCarte`. Sue, on revient à la halte d'où l'on vient. Manquée, on descend à la sienne
  s'il lui reste une notion à proposer et si l'on n'est qu'au premier cran ; sinon on revient à la
  halte d'où l'on vient. Pendant la question, un lien ramène à la carte de départ sans rien ranger.
- **N2-D6. Une réponse de la descente est une réponse ordinaire** : même événement, mode `retournee`.
  Elle compte dans la mémoire, les cartes découvertes du jour et les éléments rebelles comme
  n'importe quelle réponse.
- **N2-D7. La file de la séance.** Sue en descendant, une notion en sort si elle y attendait, et de
  `revenus` seulement dans ce cas : déjà reprise et sortie, elle y reste, sinon le bilan la compterait
  deux fois. Manquée, rien ne bouge, même un élément rebelle : la file ne change pas non plus quand un
  autre onglet y fait répondre pendant la séance. La carte de départ suit sa règle d'aujourd'hui : la fin de file, une fois
  dans « Heute ». Une notion manquée hors de la file est due le jour même, comme toute faute : l'écran
  de fin la compte et offre une ronde.
- **N2-D8. Les comptes.** Le bilan garde les siens sur les éléments de la file, et dit à part, dans
  une ligne, le nombre de notions distinctes revues en descendant, dans « Heute » comme dans l'onglet
  des cartes ; aucune, pas de ligne ; une série neuve repart de zéro. La ligne et la barre de
  progression de « Heute » ajoutent les réponses de la descente : elles ne reculent pas. Une notion
  neuve découverte en descendant entre dans les cartes découvertes de la séance, et l'arrêt ne l'en
  retire pas.
- **N2-D9. La descente ouverte est une séance en cours**, file vide comprise : elle retient la mise à
  jour de l'application, ne se recompose pas à minuit, et survit à un détour par un autre onglet. Si
  la file était vide, la synchronisation repart à la sortie de la descente. Un choix de chapitre ou de
  sens, ou une autre séance imposée, dans l'onglet des cartes, la ferme avec la série. Accepté : dans
  l'onglet des cartes, si la personne n'a jamais choisi de chapitre et qu'une étape s'ouvre à minuit,
  le chapitre par défaut change et la série repart, descente comprise ; les réponses sont au journal.
- **N2-D10. Un cours sans lien, ou gardé sur l'appareil sans les liens, ne voit rien changer**, ni un
  geste ni un écran.
- **N2-D11. La halte se place comme une question** (U2-D17) : à son arrivée, la page l'amène au-dessus
  de la barre de réponse, notions comprises. Pendant la descente, les choix de chapitre, de sens et de
  saisie de l'onglet des cartes sont cachés : à 360 × 640, la halte tient sans défiler, avec une
  réponse de 190 caractères et trois termes longs.

## Les suites

- La carte qui grandit, l'étape suivante, demande d'abord un ADR : ce que le journal note, et ce
  qu'une faute à un niveau haut fait à la mémoire (`docs/pistes.md`).
- Un cours sans lien ne montre rien. En écrire dans un cours existant est un travail de contenu, que
  `contenus:notions` et les avertissements de `contenus:verifier` guident.

L'essai au staging, le 27/12/2026, sur un cours à liens, dans « Heute » et dans l'onglet des cartes : deux
crans, la remontée, l'arrêt et son bilan ; sur un cours sans lien, rien ne change.
