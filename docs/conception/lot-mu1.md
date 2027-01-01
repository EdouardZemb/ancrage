# Lot MU1 : une carte montre et fait entendre de la musique (ancrage#466)

Une carte écrit quelques notes dans une notation courte. L'application les dessine sur une portée et les joue,
sans fichier son. Les questions, les choix, l'aide et le verdict restent ceux des cartes. Étude :
EdouardZemb/ancrage-donnees#412 et EdouardZemb/ancrage-donnees#413.

**Le comportement est fixé par le code et les tests** ; le format est dans `docs/format-des-contenus.md`
(« Un extrait de musique »), et la décision de fond est l'ADR-0025.

## Les décisions

- **MU1-D1. La clé `musique` d'une carte** porte `question`, `reponse`, ou les deux : un extrait montré ou joué
  avec la question, un extrait montré avec la réponse. `distracteurs` y liste les mauvais extraits du sens inverse.
- **MU1-D2. Un extrait est un objet strict** : `portee` (`sol`, `sol-8`, `fa` ou `piano`), `armure`, `mesure`, et
  ses notes : `notes` pour une portée, `haut` et `bas` pour le piano. Seul l'extrait de la question porte `mode` :
  `vue` (le défaut), `oreille` ou `les-deux`.
- **MU1-D3. Les notes s'écrivent dans un sous-ensemble de la notation ABC**, l'unité étant la noire : lettres et
  marques d'octave, altérations, accords entre crochets, silences, durées de la double croche à la ronde, barre,
  et `&` pour une seconde voix sur la même portée.
- **MU1-D4. Un extrait est court** : deux mesures au plus, huit noires au plus sans `mesure`, seize notes au plus
  par voix. Avec `mesure`, chaque mesure est complète, et deux voix ont la même durée.
- **MU1-D5. La note écrite n'est pas la note entendue** : le domaine applique l'armure, garde une altération
  jusqu'à la barre, et descend `sol-8` d'une octave.
- **MU1-D6. Le dessin est fait par une bibliothèque de gravure**, dans un morceau du client chargé à la première
  portée. Un cours sans extrait ne le charge jamais : un test l'observe (`Portee.cout.test.tsx`).
- **MU1-D7. Le son est un fichier WAV calculé** sur le téléphone, joué comme les bips de l'écoute. Le tempo est
  fixe.
- **MU1-D8. Deux cartes peuvent partager leur recto si leurs extraits de question diffèrent, ou leur mode** : la même question se
  pose sur cent portées.
- **MU1-D9. Une carte à extrait se demande dans le sens direct.** Elle n'a de sens inverse que si
  `musique.distracteurs` existe : le texte de la réponse s'affiche, et l'on choisit parmi des portées. Cette unité
  naît avant les règles qui retirent une inverse, et ne se tape nulle part.
- **MU1-D10. Un extrait n'est pas un texte du cours** : la recherche dans le code public ne le lit pas.
- **MU1-D11. Une carte à extrait n'a pas de son de voix** : l'écoute mains libres ne la compte pas.
- **MU1-D12. Le libellé d'une portée, pour un lecteur d'écran, ne nomme aucune note.** Une portée à choisir se
  nomme par son rang.
- **MU1-D13. La clé est entrée au cours d'exemple avec l'écran qui la dessine**, pas avant.
- **MU1-D14. L'unité d'une carte à extrait porte son extrait.** La directe se retourne, et se tape quand la saisie
  est cochée : c'est la seule directe qui se tape. Tapée, elle ne tolère pas une lettre changée : entre deux
  cartes sœurs, cette lettre fait la réponse de l'autre, et l'index des réponses ne porte que des inverses.
- **MU1-D15. L'inverse à portées se pose par choix partout** : au quiz, à l'examen blanc, et dans la séance du
  jour. Les cartes à feuilleter ne la montrent pas, même dans une série imposée. Sa réponse, pour le verdict et le
  journal, est la notation de l'extrait, qui ne s'écrit nulle part à l'écran : une liste, une halte ou un résultat
  d'examen la dessinent.
- **MU1-D16. Deux unités à extrait se comparent par leur extrait**, pas par leur recto, sauf si leurs réponses sont les mêmes.
- **MU1-D17. Le morceau de gravure est dans le précache**, pour que la carte marche hors ligne. Le code chargé à
  l'ouverture ne grossit pas de plus de 5 Ko compressés.
- **MU1-D18. `explication` et `questions` restent permises sur une carte à extrait ; `definition` y est refusée.**
- **MU1-D19. La liste à relire et l'instantané écrivent la notation de l'extrait à côté du recto.** Les autres
  lieux qui nomment une carte par son recto ne changent pas.
- **MU1-D20. Une portée à choisir ne compte qu'une fois toutes dessinées.** Avant, ou si le dessin échoue, un
  toucher ou une touche ne range aucune réponse (revue finale).

## Ce que l'essai a montré

- Au conteneur, dans Chromium à la taille d'un téléphone Android, sur le cours d'exemple : une carte à extrait se
  lit, s'entend et se juge sans réseau ; au quiz, la portée accompagne la question ; du texte vers les portées,
  quatre portées de piano tiennent deux par ligne à 320 px ; les extraits les plus chargés tiennent à 320 px, en
  clair comme en sombre.
- Le code chargé à l'ouverture pèse 219,7 Ko compressés, contre 214,9 avant le lot ; le morceau de gravure,
  153,5 Ko ; le précache passe de 1 124 à 1 681 Kio.
- Le groupe de mutation `musique` a pris 31 min à lui seul : trois mutants sur quatre y sont statiques, car
  plusieurs tests lisent le cours d'exemple à leur chargement, et chacun rejoue alors toute la suite. Il est coupé
  en deux groupes, `notation` et `musique`.

## Les limites

- L'essai n'a pas été fait dans WebKit, absent du conteneur, ni sur un téléphone : le son et le dessin sur iPhone
  et sur Android restent à voir, sur les premières cartes d'un cours qui emploie la clé.
- La clé n'entre dans un cours monté qu'à partir de la version qui suit la première à la connaître (invariant 8).
  Aucune nouveauté n'est annoncée tant qu'aucun cours ne l'emploie.
- La marge de 5 Ko à l'ouverture n'est gardée par aucun test : elle se mesure à la main, et il en reste 0,2.
- Dans une liste (fautes, cartes rebelles, recherche, confusion), une carte à extrait se nomme par son recto seul :
  des cartes sœurs y sont des lignes identiques. La halte d'une directe manquée montre le recto sans sa portée.
- Un client resté à la version d'avant celle qui connaît la clé lit la carte en texte seul, et peut poser une inverse de texte sous
  l'identifiant que la version à jour pose en portées.
- `reponses` et `distracteurs.recto` passent le contrôle sur une carte à extrait sans y servir. Corriger un extrait
  dans l'application est hors du lot.
- Une inverse à portées ne peut pas se répondre sans voir : c'est la conséquence de MU1-D12.
- Si le dessin échoue, le message d'échec d'une portée à choisir n'est pas lu par un lecteur d'écran, qui entend
  encore son rang. Dans la séance du jour, la question attend alors : arrêter la séance ou recharger la page la
  relance, car l'échec vient d'un morceau pas encore précaché.
- Le cours d'exemple n'a ni carte `sol-8`, ni carte à deux voix : un parcours les fabrique dans une copie.
