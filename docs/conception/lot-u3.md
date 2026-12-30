# Lot U3 : un examen et une fiche sans rien autour (ancrage#271)

Pendant un examen blanc ou une fiche, l'écran ne porte que ce qui sert à répondre. Le lot vient de
l'audit de l'interface (EdouardZemb/ancrage-donnees#313, axe 5, et EdouardZemb/ancrage-donnees#315).

Son plan a été supprimé à la clôture ; ce document en garde les décisions. **Le comportement est
fixé par le code et les tests.** L'implémentation, par tâche :

- l'examen en cours dans un fichier à lui : ancrage#324 ;
- la liste des questions avant de rendre : ancrage#328 ;
- l'examen sans rien autour : ancrage#336 ;
- la fiche sans rien autour : ancrage#347 ;
- le second toucher, relevé par la revue finale : ancrage#350 ;
- la réponse tapée qui se perdait par « Zur Abgabe », relevée par la relecture de la clôture :
  ancrage#351.

Le plan est venu par ancrage#321. Le lot ne change ni le journal, ni l'API, ni le format des
contenus, ni la forme de l'examen gardé sur l'appareil : il n'ajoute aucun seuil au retour arrière.

## Les décisions

U3-D1 amende U2-D1 et U2-D3, U3-D5 remplace le cadre de U2-D25 (`docs/conception/lot-u2.md`), et U3-D7
amende F1-R20 (`docs/conception/lot-f1.md`). U3-D12 est née après le plan : elle étend à tout écran
sans rien autour ce que le plan ne disait que de l'examen.

- **U3-D1. Un écran dit qu'il n'a rien autour, et l'écran du cours obéit.** Tant qu'un examen est
  ouvert ou qu'une fiche est ouverte sur ses étapes, l'écran du cours ne rend ni son en-tête (le
  titre, la recherche, le compte), ni la barre d'onglets, ni l'encart des nouveautés ; le lien de
  retour aux cours, rendu hors de lui, s'efface par une marque de plus sur `body`, qui garde celle
  d'un cours. C'est l'écran monté qui le dit, par un crochet du contexte, le temps de son montage,
  et non un état : un onglet quitté par l'adresse, ou dont le rendu échoue, rend l'en-tête et la
  barre sans autre geste. La décision amende U2-D1, qui avait retiré à l'onglet affiché le choix de
  l'en-tête, et U2-D3, pour le champ de l'examen. Ce qui reste : le bandeau d'une erreur
  d'enregistrement ; l'état de l'enregistrement quand il n'est pas calme (hors ligne, des réponses
  en attente, une session à reprendre), sur sa ligne, comme U2-D1 le promet ; le titre du cours,
  titre de niveau 1 de la page, hors de l'écran ; le pied de page de l'application, sous l'écran. Le
  panneau de l'onglet, que la barre ne nomme plus, porte le nom de son onglet. Pour l'onglet,
  l'encart compte comme fermé : un champ y prend le focus à son montage. L'encart revient à la
  sortie, il n'est pas marqué comme lu ; la barre revient avec son onglet choisi en vue. À
  l'entrée, la page est ramenée en haut. La règle vaut à toutes les largeurs.
- **U3-D2. Le haut tient en une ligne.** Pendant un examen : quitter, l'avancement, le temps
  restant s'il y en a un. Pendant une fiche : quitter, l'étape sur le nombre d'étapes. Quitter est
  un bouton de 44 px, « ← », nommé pour un lecteur d'écran : « Prüfung verlassen », « Quitter
  l'examen » ; « Arbeitsblatt verlassen », « Quitter la fiche ». L'avancement d'un examen dit la
  question et leur nombre ; le compte des réponses données passe à la liste des questions (U3-D5)
  et à la proposition de reprise (U3-D3) : à 320 px, les trois ne tiendraient pas avec lui.
- **U3-D3. Un examen s'ouvre par un geste, et se quitte sans rien perdre.** Commencer l'ouvre ;
  quitter ramène à l'onglet de l'examen, avec l'en-tête et la barre, où une proposition de reprise
  dit qu'un examen est en cours, où il en est (la question, les réponses données) et le temps qui
  reste, avec un bouton, « Prüfung fortsetzen ». Ce bouton prend le focus quand on vient de
  quitter, pas au montage de l'onglet, où l'encart peut être ouvert (U2-D3). Une saisie tapée et
  pas encore validée est gardée, à l'instant où l'on quitte, comme la réponse de sa question. Le
  temps court : le minuteur est monté à la reprise, et une échéance passée rend l'examen de là
  comme d'une question. « Ouvert » est un état de l'onglet monté, et rien d'autre : il ne se garde
  ni sur l'appareil ni dans la mémoire des onglets. Après un rechargement de la page, ou un détour
  par un autre onglet, l'onglet propose donc la reprise, à la question et avec les réponses que
  l'appareil garde (M15-D4) ; un contenu neuf qui arrive pendant un examen ouvert, lui, laisse
  l'onglet monté, et la question reste. Un examen n'est ouvert que s'il est en cours : un contenu
  neuf qui ne permet plus le passage (M15-D2) rend les réglages, avec l'en-tête et la barre.
  Rien de plus n'est écrit sur l'appareil, et la règle qui retient une mise à jour pendant un examen
  ne change pas.
- **U3-D4. Le bouton « retour » du téléphone quitte comme le bouton.** Un examen ouvert est une
  étape de l'historique sur la même adresse (M17-D3), comme l'est déjà une fiche ouverte :
  « retour » le quitte, et mène à la proposition de reprise ; un second « retour » quitte l'onglet.
  Le crochet ne défait pas l'étape quand ce qui est ouvert se ferme de lui-même : la remise la
  défait donc par la fonction que rend le crochet, une seule fois, et seulement après que le
  journal a reçu l'examen. Depuis la correction, « retour » quitte alors l'onglet du premier coup.
  Ce recul est une navigation pour la mise à jour de l'application (2a-D2) : une version qui
  attendait se pose à ce moment, la correction relue de l'appareil, au lieu d'attendre le prochain
  changement d'onglet. Une remise que le journal refuse garde l'étape. Le crochet n'est pas modifié.
- **U3-D5. Avant de rendre, la liste des questions.** L'état de confirmation d'avant le lot devient
  un écran : une ligne par question, son numéro, le début de son énoncé, et « beantwortet » ou
  « offen » (« répondue », « à faire ») ; une question pas encore vue est « offen », comme une
  question sautée. Toucher une ligne rend sa question, la page en haut. Sous la liste, la phrase
  qui compte les questions sans réponse (U2-D25), puis « Abgeben ». Le bouton « Abgeben » du haut
  disparaît, et avec lui le second bouton de la confirmation : une ligne ramène à l'examen. La
  liste s'ouvre de trois façons : après la dernière question, comme la confirmation d'avant ;
  par « Zur Abgabe », à la dernière question ; par l'avancement du haut, qui est un bouton, depuis
  toute question. Elle garde la ligne du haut : son avancement dit le nombre de réponses données
  sur le nombre de questions, et le minuteur y reste monté, qui rend l'examen à l'échéance. Les
  touches des chiffres n'y répondent à rien. L'état gardé sur l'appareil ne change pas de forme :
  rechargé pendant que sa liste est affichée, un examen propose la reprise, qui rend la liste.
- **U3-D6. Une fiche : l'étape en haut, la barre des étapes sous la tâche.** Les deux écrans à
  étapes d'une fiche, celui où elle se remplit et celui où elle se déroule, sont sans rien autour,
  de leur première étape à leur écran de fin ; la relecture d'une fiche rendue, qui passe par le
  premier, aussi. La ligne du haut remplace les lignes d'avant. Le titre de la fiche quitte
  l'écran d'une étape : la liste l'a montré, avec son état, et l'écran de fin le montre. La barre
  des étapes, qui précédait la question, passe sous la tâche, au-dessus de « Zurück » et
  « Weiter », à l'écran comme dans l'ordre du focus ; sur l'écran de fin, sous son cadre. La vue
  d'une fiche corrigée (« Ergebnis ») et la correction d'un examen rendu gardent l'en-tête et la
  barre : ce sont des écrans où l'on lit, hors du lot.
- **U3-D7. Quitter une fiche ne perd rien.** Une fiche qui se remplit garde chaque saisie sur
  l'appareil. Une fiche qui se déroule garde au journal chaque réponse jugée ; sa tâche entamée et
  pas encore jugée est gardée de même : quitter laisse le déroulé dans la mémoire des onglets, et la
  ligne de la fiche le rouvre à son étape. « Neu beginnen », « Fehler », la vue du résultat, une
  autre fiche et un rechargement l'oublient. Tant qu'il est gardé, il retient la mise à jour, comme
  pendant un détour. Trois précisions, venues en le construisant :
  - une fiche déjà faite se reprend aussi par sa ligne, qui dit « Weitermachen », et « angefangen » à
    côté du score ; son bouton « Ergebnis » reste à côté ;
  - ce qui se garde est ce qui retient la mise à jour (`seanceSousCle`) : un déroulé ouvert puis
    quitté sans rien y faire est oublié, et sa fiche ne se dit pas commencée ;
  - quitté depuis son écran de fin, il n'est gardé que pour une tâche entamée et pas jugée, et se
    rouvre à sa première étape ouverte.
- **U3-D8. Le premier champ d'une étape est dans le premier écran.** Le premier champ est le
  premier élément de la tâche qui reçoit une réponse : un champ, une liste, une case ou un bouton.
  Sur les trois écrans de mesure (U2-D32), à chaque étape de la fiche à remplir de l'exemple, son
  bas est au-dessus du bas de l'écran, sans défilement. Les fiches de l'instance,
  mesurées une fois à l'atelier, à 360 × 640, tiennent aussi : 237 étapes de 19 fiches, le premier
  champ le plus bas finit à 453 px. La question d'un examen, elle, commence sous la ligne du haut, à
  moins de 80 px du haut de l'écran, contre 196 px avant le lot : ses réponses, de longueur inégale
  d'un tirage à l'autre, ne se mesurent pas.
- **U3-D9. L'examen et la fiche restent hors de la barre de réponse.** Leurs réponses sont des
  listes de propositions et des champs qui suivent leur question dans la page, ce que U2-D13 laisse
  déjà hors de la barre pour les autres onglets. Sans rien autour, elles remontent de plus de
  100 px (U3-D8) : le lot ne leur donne pas de barre.
- **U3-D10. Au clavier et sur un grand écran.** Les chiffres choisissent une réponse, la touche de
  validation passe à la suite, « Zurück » et « Überspringen » restent sous la question. L'ordre du
  focus d'une question : quitter, l'avancement, la question et ses réponses, puis les deux boutons
  du bas ; celui de la liste : quitter, les lignes, « Abgeben ». Dans une fiche, la barre des
  étapes vient après la tâche (U3-D6) : c'est le seul geste dont le rang change au clavier, un écart
  au huitième critère de l'issue, accepté le 28/12/2026.
- **U3-D11. Les deux langues, et les nouveautés.** Chaque texte neuf est dans les deux
  dictionnaires. L'entrée 11 des nouveautés a deux lignes du lot : la liste des questions, puis
  l'examen et la fiche ouverts, en une seule ligne, l'entrée étant à ses douze lignes.
- **U3-D12. Un écran qui change sous le doigt ne l'écoute pas d'abord.** Pendant 400 ms, comme la
  barre de U2-D15, toute la page est sourde au doigt, par une marque de `body`
  (`assourdirLeCours`), le retour aux cours et le pied de page compris : quand un écran sans rien autour s'ouvre ou se quitte, quand une fiche
  passe à une autre étape ou à un autre déroulé, quand un examen passe à une autre question ou à la
  liste des siennes, quand « Abgeben » demande confirmation. Le second de deux touchers ne donne pas une
  réponse, ne rend rien, n'ouvre pas une autre fiche et ne mène pas hors du cours. Le clavier et le
  défilement de la page ne sont pas retenus.

## Les mesures

| À 360 × 640, cours d'exemple | Avant | Après |
|---|---|---|
| Le haut de la question d'un examen chronométré | 196 px | 66 px |
| Le premier champ d'une étape de fiche | commence à 452 px | finit à 333 px, au plus bas des sept étapes |

- Trois parcours, sur les trois écrans de mesure : `liste-des-questions-d-examen`,
  `examen-sans-rien-autour` (et un passage au clavier, à 1 280 × 800), `fiche-sans-rien-autour`.
- Les règles d'écran, que Stryker ne mute pas, ont été éprouvées par des mutants posés à la main :
  chaque PR dit les siens.

## La revue finale

Chaque tâche a été relue par une autre session avant sa fusion, puis le lot entier contre l'issue :
les neuf critères sont tenus, le huitième avec l'écart accepté de U3-D10, rien de bloquant. Elle a
relevé le second toucher (U3-D12), que les relectures suivantes ont étendu à « Abgeben », à la liste
des questions et au passage d'une question à l'autre.

## Les limites

- La remise d'un examen recule d'un pas dans l'historique : c'est un moment de plus où une version
  qui attendait se pose (U3-D4).
- Un contenu neuf qui ne permet plus l'examen, arrivé pendant qu'il est ouvert, rend les réglages et
  laisse son étape dans l'historique : un « retour » y est sans effet, une fois.
- Une saisie tapée et pas validée est perdue quand on saute sa question par « Überspringen ». Quitter,
  la liste, « Zurück », « Zur Abgabe », le temps qui expire et une page rechargée la gardent.
- Une étape dont la consigne seule dépasserait l'écran mettrait son premier champ dessous.
- Des « Weiter » touchés à moins de 400 ms d'intervalle ne comptent que pour un, comme des
  « Überspringen » (U3-D12).
- Un second toucher rapide ôte le focus à ce qui l'a pris, comme tout toucher à côté : le bouton de la
  reprise après « ← », ou le champ de la question suivante.
- Quand la liste des questions paraît, ou rend une question à propositions, aucun élément ne prend le
  focus ; et le nom d'une ligne (« Frage 5 ») ne dit pas à un lecteur d'écran si elle est répondue.
- Le parcours d'une fiche ne se rejoue pas à 1 280 × 800 : l'ordre de ses blocs n'y est gardé que par
  les tests unitaires.

## L'essai

Au staging, sur un téléphone Android : un examen sans onglets, quitté par « ← » puis par « retour »,
et repris ; la liste des questions avant de rendre ; une fiche sans onglets, son premier champ
visible, ses étapes sous la tâche, quittée par « retour » et reprise ; deux touchers rapides sur la
ligne d'une fiche et sur « ← ».

Fait le 28/12/2026 sur un Android 15 émulé (Chrome 124, 360 px de large), avec le cours d'exemple : tout
est conforme, sauf un second toucher sur « Zurück », qui pouvait ouvrir la notice par le pied de page.
Corrigé : le pied de page est sourd lui aussi. Pas essayés : l'application installée, un vrai téléphone.
