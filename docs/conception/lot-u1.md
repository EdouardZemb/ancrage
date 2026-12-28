# Lot U1 : l'interface à l'usage (ancrage#257)

Le lot U1 reprend dix gênes relevées en essayant l'application comme une personne qui révise, à la
taille d'un téléphone : des pages trop longues, un en-tête qui prend la place des questions, une
correction de fiche sans repère, des listes à plat. Le relevé : EdouardZemb/ancrage-donnees#311.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions. **Le
comportement est fixé par le code et les tests.** L'implémentation est ancrage#259 (les fiches à trous
et les réglages du jour), ancrage#260 (l'en-tête), ancrage#261 (la correction d'une fiche et les petites
gênes), ancrage#262 (la prévision, l'examen blanc, les listes, la ligne du jour) et ancrage#263 (les
titres de page et les corrections de la revue finale). Un retour d'usage au staging, sur un téléphone, a
repris l'en-tête : ancrage#264 (la ligne réduite) et ancrage#265 (le moment où il se réduit).

## Les décisions

- **U1-D1. Un trou à banque de mots se remplit par une liste déroulante**, la même que celle d'un
  appariement, au lieu d'un bouton par mot. « Weiss ich nicht » reste un bouton de la phrase, et n'est
  pas une option de la liste. Les cartes à trous ne changent pas.
- **U1-D2. Le rang d'un trou ne s'affiche que si la phrase en a plusieurs.** Seul, il reste le nom
  accessible de la liste ou du champ.
- **U1-D3. Les réglages disent ce que la journée donne avec le choix du moment** : les cartes neuves,
  les révisions, leur durée au rythme de la personne. Le plafond en cartes du temps choisi ne se dit que
  quand ce que la journée donne le remplit. Le calcul de la journée ne change pas : « Heute » passe aux
  réglages ce qu'elle a déjà compté.
- **U1-D4. Un panneau de réglage ouvert le reste** quand son réglage change l'écran qui le porte : son
  état vit dans la mémoire de l'onglet. Le gestionnaire lit l'état du panneau, il ne l'inverse jamais.
- **U1-D5. Dès qu'une question est à l'écran dans l'onglet affiché, l'en-tête du cours tient en une
  ligne** (remplacée par U2-D1, `docs/conception/lot-u2.md` : il tient en une ligne partout, et le
  signal `useEnSeance` a disparu). L'écran du cours le décide, sur un signal que pose l'onglet
  affiché (`useEnSeance`). Il se
  réduit dès l'ouverture de l'onglet, pas à la première réponse : la page remontait alors de 156 px
  sous le doigt. La ligne garde le titre et la recherche, et reçoit le lien vers le compte ; l'en-tête de
  l'application s'efface. L'état calme de l'enregistrement (`synchroCalme` : tout est gardé, ou le sera
  sans geste) s'y tait, car sa largeur ôtait le titre et passait les liens à la ligne ; celui qui
  attend la personne reste écrit, sur sa propre ligne. La barre d'onglets, le retour aux cours, l'encart
  des nouveautés et le bandeau d'erreur restent ; les liens gardent 32 px à l'œil et 44 px au doigt.
  L'écoute, un écran de fin, la liste des fiches et le départ de l'examen blanc gardent l'en-tête entier.
- **U1-D6. La prévision ajoute le premier retour des cartes neuves qu'elle prévoit**, en supposant
  chaque carte réussie le jour où elle est prévue : son retour tombe à un intervalle que la prévision
  reçoit en entrée, tiré de l'ordonnanceur du cours (`premier-retour.ts`). Jusqu'à la fin d'un
  rattrapage, les jours gardent leur compte d'aujourd'hui, qui porte déjà ces retours.
- **U1-D7. Une saisie vide garde son sens** : un exercice à saisir dit qu'elle vaut « je ne sais pas »,
  comme les cartes à saisir. Dans une fiche, c'est le bouton « Weiss ich nicht » qui le dit. Là où elle
  est refusée ou sans effet (les cartes à trous, l'orthographe, l'examen), rien ne change.
- **U1-D8. Les listes se rangent par étape du planning** : les chapitres des cartes, du quiz et de
  l'examen blanc, et les schémas. Un élément va à la première étape qui le cite ; ce qu'aucune ne cite
  forme un dernier groupe. Sans planning, le rangement par manuel reste, puis la liste à plat. Un
  chapitre ou un schéma entièrement su porte une coche. Sur un appareil qui ne garde aucun choix, la
  liste s'ouvre sur la dernière étape ouverte ; un choix gardé reste.
- **U1-D9. La ligne de « Heute » compte les réponses du jour**, tous onglets confondus, comme la vue
  d'ensemble : elle suit le journal tant que la séance n'a jugé aucune réponse, puis c'est la séance qui
  compte. Elle ne repart plus de zéro après un rechargement.
- **U1-D10. Le titre de la page dit l'écran**, et dans un cours l'onglet puis le cours. L'annonce du
  résultat d'une réponse et la langue du cours sur son contenu tenaient depuis le lot M10 : le relevé
  les croyait absentes, et rien n'y a changé.

## Ce qui a été mesuré

- **Dans l'application construite**, sur une copie du cours de l'instance, en 360 × 640 : une étape de
  fiche à huit trous passe de neuf écrans à moins de trois ; en séance, le contenu d'un onglet commence
  à 136 px au lieu de 304 ; le bouton de départ de l'examen blanc se voit sans descendre ; les 201
  schémas se rangent en 18 groupes. En 320 px de large, aucun des treize onglets ne déborde, en séance
  non plus, avec un état d'enregistrement long.
- **Au staging**, à la révision 8c5718d, dans un navigateur de bureau : la ligne de « Heute » et sa barre
  (11 faites, 20 à faire), la phrase des réglages, le panneau des chapitres de l'examen blanc replié
  sous le bouton de départ (22 étapes), les schémas en 18 groupes ouverts sur l'étape en cours,
  l'en-tête réduit après une réponse au quiz, la correction d'une fiche (les fautes par étape, 5
  questions sur 90 avec les fautes seules), le titre de page de chaque écran et de chaque onglet, et la
  consigne d'orthographe absente d'un exercice à options. Une seule réponse y a été donnée.
- **Après le retour d'usage**, en local, à 320, 360 et 412 px, en allemand et en français, en ligne puis
  hors ligne : la ligne réduite fait 32 px, 48 px quand des réponses attendent le réseau, et ni sa
  hauteur ni la place de la barre d'onglets ne changent pendant qu'on répond, sur six onglets.

## Les limites

- L'en-tête réduit ne revient pas quand on remonte dans la page : la barre d'onglets et le retour aux
  cours suffisent à tout atteindre. La barre d'onglets change de hauteur quand on passe d'un onglet sans
  question à un onglet à question.
- Le départ d'un planning en semaines est pris au jour de la lecture des préférences : sur un appareil
  neuf, ses listes s'ouvrent sur la première semaine. Un appareil qui garde déjà un chapitre le garde.
- « Je ne sais pas » ne se montre en neutre que dans la correction qui suit le rendu, pas dans la
  correction rouverte plus tard.
- Les choix à rang ne se trient que dans une fiche à remplir, pas dans le quiz ni l'examen.
- Tant qu'un cours charge, le titre de la page reste celui de l'écran d'avant.
- L'essai s'est fait dans un navigateur, à la taille d'un téléphone en local ; pas sur un téléphone.
- La phrase des réglages ne compte pas les révisions d'une étape de révision.
