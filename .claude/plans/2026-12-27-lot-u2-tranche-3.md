# Le lot U2, tranche 3 : répondre sans déplacer le pouce

> **Pour les agents :** ce plan s'exécute tâche par tâche ; les étapes se cochent (`- [ ]`). La
> méthode du dépôt (`docs/modele/methode.md`) l'emporte là où une compétence diffère.

**Issue :** `ancrage#267`, sa tranche B, du deuxième au sixième critère (le premier est fait, tranche
1). **Demande :** EdouardZemb/ancrage-donnees#313 et EdouardZemb/ancrage-donnees#315, les deux
passes de l'audit.

**Objectif.** Mettre les gestes de réponse là où le pouce repose. Aujourd'hui les boutons d'une
question suivent sa carte : leur place change avec la longueur de la réponse, et le bas de l'écran
reste vide. Mesuré à 360 × 640 sur le cours d'exemple : sur la première carte d'un compte neuf, la
paire de boutons d'une carte retournée est entre 645 et 690 px, sous l'écran ; sur les suivantes,
entre 442 et 487. Dans l'onglet des schémas, à l'arrivée, le dessin va de 244 à 539 px et les quatre
noms de 620 à 838 : aucun ne se voit sans défiler.

**Exécution :** une tâche à la fois, le test d'abord, par la session. Les tâches 2 à 5 sont une PR
chacune, relue avant sa fusion, dans cet ordre : la déclaration du clavier d'abord, inoffensive
seule, pour que « Prüfen » ne passe jamais sous un clavier ; puis la barre ; puis la question qui se
place, qui s'appuie sur la place gardée ; puis le schéma. Ce plan est écrit sur la tête de la
tranche 2 (`ancrage#282`), dont il cite les lieux : il se fusionne après elle. Entre la fusion de
la tâche 3 et celle de la tâche 4, un verdict peut rester sous la barre : aucune étiquette de version
n'est proposée entre les deux. Rien ne change dans le journal, l'API ni le format des contenus.

Plan maître : `.claude/plans/2026-12-27-lot-u2.md`

## Les décisions

- **U2-D13. Sous un doigt, les boutons qui font avancer une question sont dans une barre, au bas de
  l'écran.** Ce sont : la paire d'une carte retournée, dans la séance et les cartes ; les deux
  boutons de l'écoute, qui sont toujours là et changent de nom avec la réponse ; « Prüfen » d'une
  carte ou d'un exercice à saisir ; « Letzten entfernen » et « Prüfen » de l'assemblage d'un mot ;
  le bouton de la suite de chaque question (« Weiter », « Nächste Frage », « Nächstes Wort »),
  pré-test compris ; les deux boutons du bilan d'un texte. La barre est posée autour de ces
  boutons, là où ils sont aujourd'hui dans le document : « Prüfen » reste dans son formulaire, la
  suite d'une saisie dans sa carte. Sur un écran tactile sans souris, que reconnaît la règle qui y
  cache déjà les touches du clavier (M17-D1), elle est fixée au bas de l'écran, sur le fond de la
  page, d'un bord à l'autre ; ses boutons tiennent dans la colonne de la page, au-dessus et à
  l'écart des marges de sécurité de l'appareil ; un bouton seul y prend la largeur, deux se la
  partagent. Ailleurs, la barre n'a pas de boîte : chaque bouton garde sa place, ses touches et son
  rang dans l'ordre du focus. Il en va de même tant que l'encart des nouveautés est ouvert : la
  page est retenue en haut, son champ sans le focus (U2-D3), et le début de l'onglet se voit sous
  l'encart (U2-D2) ; l'encart refermé, la barre va au bas de l'écran. Une question ne rend qu'une
  barre à la fois. Restent hors de la barre : une liste de propositions, qui suit sa carte ;
  « Meine Antwort war auch richtig », qui
  reste dans son verdict ; le signalement et la ligne des touches, qui suivent la question dans la
  page ; les écrans de fin d'une série et du pré-test, qui ne sont pas une question ; une fiche,
  dont l'écran porte plusieurs « Prüfen », et l'examen, dont l'écran est celui du lot U3.
- **U2-D14. La page garde la place de la barre.** La hauteur de la barre est lue dès qu'elle paraît
  ou que son contenu change, avant tout défilement de U2-D17, puis à chaque fois qu'elle change.
  Elle s'ajoute à la marge du bas de la page et à sa marge de défilement du bas : la fin de la page,
  signalement ouvert compris, se lit au-dessus de la barre, texte agrandi à 200 % compris. Tant
  qu'une question est posée, la page garde la place de sa dernière barre, même entre deux barres :
  d'une carte retournée à la suivante, la carte ne saute pas. La barre ne dépasse pas la moitié de
  l'écran : au-delà, c'est elle qui défile. La question partie, la page retrouve sa marge.
- **U2-D15. Un second toucher au même endroit ne fait rien.** Dans la barre, « Prüfen » puis
  « Weiter », « Weiter » puis le « Prüfen » de la question suivante, « Antwort hören » puis
  « Gewusst » se suivent au même endroit : un double toucher sauterait un verdict, ou jugerait une
  saisie vide. Quand le contenu de la barre change, elle n'écoute pas le doigt pendant 400 ms.
  Quand elle s'en va et que la question reste, « Weiter » puis les propositions de la question
  suivante, sa place n'écoute pas le doigt pendant ce même temps. Les touches du clavier ne sont
  pas retenues. De même, quand U2-D17 vient de déplacer la page, le
  dessin d'un schéma à toucher n'écoute pas le doigt pendant ce temps.
- **U2-D16. Le clavier du téléphone redimensionne la page.** La page déclare
  `interactive-widget=resizes-content`. Là où le navigateur connaît cette déclaration (Chrome et
  Firefox sur Android ; Safari depuis la version 27.3, d'après caniuse au 26/12/2026), la barre se
  tient au-dessus du clavier ouvert ; ce qui amène le champ au-dessus d'elle est le défilement du
  navigateur vers le champ qui a le focus, que borne la marge de défilement de U2-D14. Ailleurs, le
  clavier recouvre la barre : le champ reste visible, et la touche de validation du clavier vérifie
  la saisie, comme Entrée aujourd'hui. Chaque champ d'une réponse à saisir nomme cette touche
  (`enterkeyhint`) : une carte, un exercice, une tâche de fiche, l'examen. Aucun script ne suit le
  clavier.
- **U2-D17. Une question se tient entre le haut de l'écran et la barre.** Le bloc d'une question
  est tout ce qu'elle rend, sauf sa barre, le signalement et la ligne des touches : sa marque, sa
  carte entière, ses propositions ou ses briques et leur légende, son verdict, son aide. Sur un
  écran tactile, quand la question arrive, quand sa carte se retourne, quand son verdict paraît et
  quand l'encart des nouveautés se referme, si ce bloc dépasse sous la barre ou sous l'écran, la
  page défile juste assez pour qu'il tienne ; s'il est plus haut que la place, son haut vient en
  haut de l'écran, sous la marge de défilement du haut de la page. S'il tient déjà, la page ne bouge
  pas. Si le haut d'un bloc est déjà sorti par le haut, parce que la personne a défilé pour lire sa
  fin ou que la page a suivi le verdict de la question d'avant, la page n'y revient qu'à l'arrivée
  d'une question, que le bloc tienne ou non : au retournement et au verdict, elle reste où elle
  est. Une question de schéma fait exception au
  verdict : il paraît à la fin du bloc, sous le dessin, et la page va jusqu'à lui, le haut du dessin
  dût-il sortir de l'écran ; le même repère reposé aussitôt est une question qui arrive. La page
  suit encore le bloc pendant 400 ms : ce
  qui se charge après coup au-dessus de lui le pousse de quelques pixels. C'est la page qui défile,
  comme pour le plan : jamais `scrollIntoView` ni `focus()`, et jamais sous l'encart des nouveautés
  (U2-D3). Un texte à lire n'est pas un bloc : ses propositions suivent le texte, comme aujourd'hui.
- **U2-D18. Une question de schéma tient dans l'écran.** Sur un écran tactile, la carte du dessin
  perd ses marges hautes dans les deux exercices, et en « Benennen » les noms se rangent sur deux
  colonnes ; le troisième de trois prend sa ligne entière. Si le bloc dépasse encore la place de la
  question (U2-D17 : entre la marge du haut et la barre encore gardée), lue à son arrivée, le
  dessin rétrécit de ce qui dépasse. En « Benennen », où les repères se lisent, jamais sous les
  trois quarts de sa taille : un repère garde les trois quarts de la sienne. En « Zeigen », où ils
  se touchent, jamais sous les neuf dixièmes. Cette taille est fixée à l'arrivée, et ne change pas
  avant la question suivante, verdict compris. À 360 × 640, à la première question comme aux
  suivantes, dans l'onglet comme dans la séance, la question et ses réponses se voient avec le
  dessin, sans défiler. Un schéma qui ne tiendrait pas même ainsi montre son haut à l'arrivée
  (U2-D17) : la mesure de l'atelier dit s'il en existe un, et ce serait un écart au cinquième
  critère, à faire accepter avant la fusion.

## Mécanismes annoncés

- `src/client/cours/questions/QuestionCarte.tsx:188` — `<div class="answer">` — la paire d'une carte
  retournée suit la carte et son aide : sa place dépend de leur hauteur.
- `src/client/cours/questions/QuestionCarte.tsx:226` — `<button type="submit" class="small-btn">` —
  « Prüfen » d'une carte à saisir est dans son formulaire, à droite du champ.
- `src/client/cours/questions/QuestionCarte.tsx:145` — `onReponse(etat.verdict?.juste ?? false, 'saisie')` —
  la suite d'une carte saisie est dans la carte, après le verdict et l'aide (`ancrage#11`).
- `src/client/cours/questions/QuestionCarte.tsx:151` — `{meta}` — la boîte de la carte suit ce
  bouton : la suite est au milieu de sa carte.
- `src/client/cours/questions/QuestionCarte.tsx:134` — `class="linkbtn"` — « Meine Antwort war auch
  richtig » clôt aussi la carte, depuis son verdict.
- `src/client/cours/composants-cours.tsx:385` — `<button type="submit" class="small-btn">` — le
  formulaire d'une réponse à saisir, commun à l'exercice et à une tâche de fiche, porte son
  « Prüfen ».
- `src/client/cours/feuilles/TacheOrthographe.tsx:51` — `<SaisieDeLaReponse` — une tâche de fiche
  rend ce formulaire une fois par mot : plusieurs « Prüfen » sur un écran.
- `src/client/cours/questions/QuestionDExercice.tsx:57` — `{ juste: egalStrict(donnee, exercice.reponse), donnee },` —
  une saisie vide est jugée, et enregistrée : rien ne retient « Prüfen » à vide.
- `src/client/cours/questions/QuestionDExercice.tsx:112` — `onClick={onSuivante}` — la suite d'un
  exercice suit sa carte.
- `src/client/cours/questions/QuestionDeSchema.tsx:92` — `onClick={suivante}` — la suite d'une
  question de schéma suit son verdict et son aide.
- `src/client/cours/questions/QuestionDeSchema.tsx:120` — `options={tache.options.map((j) => schema.points[j].terme)}` —
  les quatre noms suivent la carte du dessin, et laissent leur place au verdict.
- `src/client/cours/questions/QuestionDeSchema.tsx:139` — `choisir={(j) => repondre(j, 'pointage')}` —
  en « Zeigen », la réponse se touche sur le dessin : la question n'a pas de propositions.
- `src/client/cours/DessinSchema.tsx:52` — `<circle r="10" />` — un repère a sa taille en unités
  du dessin : il rétrécit avec lui.
- `src/client/cours/questions/QuestionAChoix.tsx:169` — `{libelleSuivante}` — la suite d'une
  question à choix, pré-test compris, suit ses propositions et ses explications.
- `src/client/cours/questions/QuestionMot.tsx:262` — `<div class="controls">` — l'assemblage d'un
  mot rend « Letzten entfernen » et « Prüfen » sous ses briques.
- `src/client/cours/questions/QuestionMot.tsx:282` — `<div class="legend">` — la légende des
  couleurs, qui sert à répondre, suit ces boutons.
- `src/client/cours/questions/QuestionMot.tsx:307` — `function NaechstesWort` — la suite d'un mot
  est un bouton commun à ses deux exercices.
- `src/client/cours/ecoute/EcouteDeHeute.tsx:253` — `<div class="answer">` — l'écoute de la séance
  rend toujours deux boutons, qui changent de nom et de classe quand la réponse est dite.
- `src/client/cours/onglets/Textes.tsx:327` — `<div class="controls">` — le bilan d'un texte rend
  ses deux boutons après ses questions.
- `src/client/cours/onglets/Textes.tsx:261` — `<Options options={lecture.options} choisir={repondre} />` —
  les propositions d'un texte suivent le texte, sans bouton de suite.
- `src/client/cours/onglets/Heute.tsx:770` — `<QuestionCarte` — la séance rend la question suivante
  dans le même composant, sans le remonter.
- `src/client/cours/onglets/Examen.tsx:177` — `<DessinSchema schema={question.schema} cible={question.point} />` —
  l'examen rend le même dessin dans une carte.
- `src/client/cours/onglets/Examen.tsx:202` — `<button type="submit" class="small-btn">` — et un
  formulaire de la même classe, dont le bouton reste à droite du champ.
- `src/client/cours/composants-cours.tsx:243` — `element?.focus();` — le bouton de la suite prend
  le focus à son apparition : c'est ce focus qui fait aujourd'hui défiler la page jusqu'à lui.
- `src/client/cours/composants-cours.tsx:253` — `return useCours().encartOuvert ? undefined : focaliser;` —
  sous l'encart des nouveautés, un champ ne prend pas le focus (U2-D3) ; sinon il le prend à
  l'arrivée de la question.
- `src/client/cours/onglets/Planning.tsx:155` — `window.scrollTo(0, window.scrollY + top - (window.innerHeight - height) / 2);` —
  le plan place son étape en cours par le défilement de la page.
- `src/client/cours/onglets/Planning.tsx:150` — `if (encartOuvert) return;` — et ne défile pas
  sous l'encart.
- `src/client/routeur.ts:161` — `window.scrollTo(0, 0);` — un changement d'onglet remet la page en
  haut, avant que l'onglet ne se rende.
- `src/client/cours/clavier.ts:30` — `export function useTouches` — les touches d'une question
  s'écoutent sur l'écran, pas sur ses boutons.
- `src/client/styles.css:125` — `padding-bottom: max(48px, env(safe-area-inset-bottom, 0px));` —
  la marge du bas de la page suit déjà le bord sûr de l'écran.
- `src/client/styles.css:613` — `max-width: 760px;` — la page tient dans une colonne.
- `src/client/styles.css:1269` — `@media (hover: none) and (pointer: coarse) {` — la règle qui
  reconnaît un écran tactile sans souris existe (M17-D1), et ne cache qu'une ligne d'aide.
- `src/client/styles.css:1202` — `.answer {` — la paire est une grille de deux colonnes.
- `src/client/styles.css:1131` — `min-height: 240px;` — une carte ne descend pas sous 240 px.
- `src/client/styles.css:1953` — `.sv {` — le dessin prend la largeur de sa carte, jusqu'à 420 px,
  et sa hauteur en découle.
- `src/client/index.html:5` — `viewport-fit=cover` — la page s'étend déjà sous les bords de
  l'écran ; elle ne dit rien du clavier.
- `src/client/App.tsx:161` — `<footer>` — le pied de page suit le cours : c'est la fin de la page.
- `scripts/modele/marque.py:171` — `scroll-padding-top` — sur le staging, le relais pose une bande
  fixe de 20 px en haut de l'écran, et la marge de défilement du haut qui va avec.
- `e2e/aide-cours.ts:152` — `export async function repondreALaTete` — les parcours cherchent les
  boutons d'une question par leur nom, dans l'onglet.
- `e2e/aide-mise-en-page.ts:121` — `export async function blocEtBoutonDansLEcran` — deux parcours
  vérifient que l'aide et « Weiter » tiennent dans l'écran.
- `e2e/mise-a-jour/explication-apres-faute.spec.ts:189` — `await blocEtBoutonDansLEcran(page, bloc, weiter` —
  l'un des deux le fait dans une fiche, qui n'aura pas de barre.
- `e2e/mise-a-jour/compte-neuf.ts:74` — `export async function encartSousLaBarreDOnglets` — un
  parcours mesure que le début de l'onglet se voit sous l'encart des nouveautés (U2-D2).
- `src/client/cours/questions/AideEtMarque.test.tsx:99` — `toBe('answer')` — un test attend la
  paire comme voisine directe de l'aide.
- `e2e/mise-a-jour/seance-du-jour.spec.ts:119` — `await expect(page.locator('.kbd')).toBeHidden();` —
  le téléphone des parcours répond à la règle de l'écran tactile.
- `src/client/nouveautes.ts:134` — `numero: 7,` — la dernière entrée des nouveautés n'est dans
  aucune étiquette.

## Outils et cas limites

- happy-dom — il ne calcule aucune mise en page et n'évalue aucune règle `@media` : la place de la
  barre ne se prouve pas en test unitaire — les tests unitaires gardent la structure (quels boutons
  sont dans la barre, l'ordre du document) ; les parcours mesurent, à 360 × 640 et à 320 × 568.
- happy-dom — son `ResizeObserver` n'appelle jamais sa fonction, et son `matchMedia` répond faux à
  la règle tactile : « ne défile pas sans écran tactile » passerait sans le code — les tests
  remplacent l'un et l'autre, appellent eux-mêmes la fonction observée, et posent chaque cas sans
  écran tactile en regard du même cas avec.
- Preact — il lance les effets d'un enfant avant ceux de son parent, et retire une barre avant d'en
  poser une autre dans le même rendu — un test rend « Prüfen » puis « Weiter » et lit que la place
  gardée ne retombe pas à zéro entre les deux ; un test rend une question et sa barre dans le même
  rendu, et lit que le premier défilement compte déjà la hauteur de la barre.
- Chromium — `env(safe-area-inset-bottom)` y vaut zéro : « au-dessus de la marge de sécurité »
  passerait sans le code — le parcours pose une marge par `Emulation.setSafeAreaInsetsOverride` et
  mesure le bas des boutons ; si ce Chromium ne connaît pas la commande, la règle se garde par une
  mutation à l'atelier, et la PR le dit.
- CSS — un ancêtre transformé ou animé devient le repère d'un élément fixe, qui ne tient plus à
  l'écran ; la feuille n'en a aucun aujourd'hui — le parcours vérifie que la barre va d'un bord à
  l'autre de l'écran et que son bas est celui de l'écran, dans la séance, les cartes, un exercice,
  un schéma, un mot, l'écoute et le bilan d'un texte.
- CSS — une barre sans boîte ne se mesure pas : sa hauteur lue vaut zéro — le parcours du grand
  écran vérifie que la marge du bas de la page est celle d'aujourd'hui.
- Playwright — il n'ouvre pas le clavier du téléphone, et réduire la hauteur de l'écran ne fait
  rien défiler — le parcours réduit la hauteur, comme un navigateur qui suit
  `interactive-widget=resizes-content`, rend le focus au champ, et vérifie qu'il est visible
  au-dessus de la barre : c'est la marge de défilement du bas qu'il garde ; le vrai clavier
  s'essaie sur le staging.
- Playwright — `tap` attend que sa cible soit stable et y défile : deux touchers par `tap` ne sont
  pas un double toucher — le parcours de U2-D15 envoie deux touchers aux mêmes coordonnées, à moins
  de 400 ms l'un de l'autre, et lit qu'un seul geste a compté ; un troisième, après le délai, compte.
- Safari avant la 27.3 — il ignore `interactive-widget` : le clavier recouvre la barre — rien ne
  le prouve à l'atelier ; un test garde `enterkeyhint` et l'envoi du formulaire par Entrée, et
  l'essai sur un iPhone est dit à Edouard.
- Le texte agrandi — un téléphone l'agrandit par un réglage que Playwright n'a pas — le parcours
  double la taille de la police de la racine, fait défiler la page jusqu'au bout, et vérifie que le
  pied de page finit au-dessus de la barre, et que la barre ne dépasse pas la moitié de l'écran.
- Playwright — `click` et `tap` font défiler jusqu'à leur cible : un parcours qui touche ne voit
  pas qu'une réponse était hors de l'écran — le parcours du schéma lit la place des réponses avant
  de toucher.
- SVG — un dessin à `viewBox` ne se déforme jamais, et sa boîte peut être plus large que lui :
  « garde ses proportions » passerait sans le code — le parcours mesure un repère, qui garde les
  trois quarts de sa taille, et la même taille avant et après la réponse.
- Le cours d'exemple — ses réponses sont courtes, et son schéma est petit — le parcours sert une
  variante écrite de l'exemple : une carte à la réponse de plusieurs lignes, inventée, et un schéma
  haut, aux noms longs, inventés.

## Effets cherchés

- La barre (U2-D13) — le clavier et le grand écran, où rien ne doit changer — un parcours sans
  écran tactile, à 1 280 px : « Prüfen » est à droite de son champ, la suite d'une saisie dans sa
  carte, la paire sous la carte ; les tests des touches et de l'ordre du focus passent tels quels.
- La barre (U2-D13) — les parcours, qui cherchent un bouton par son nom dans l'onglet — les boutons
  restent dans l'onglet, sous leur nom : `pnpm e2e` et `pnpm e2e:mise-a-jour` passent, et
  `repondreALaTete` ne change pas.
- La barre (U2-D13) — le test qui attend la paire comme voisine directe de l'aide — il attend la
  barre, puis la paire en elle ; `AideEtMarque.test.tsx` est retouché, les autres tests des
  questions passent tels quels.
- La barre (U2-D13) — les deux parcours qui vérifient que l'aide et « Weiter » tiennent dans
  l'écran, dont l'un dans une fiche, sans barre — `blocEtBoutonDansLEcran` garde ses deux formes :
  avec une barre, le bas de l'aide est au-dessus du haut de la barre ; sans, la mesure d'aujourd'hui.
- La barre (U2-D13) — une tâche de fiche et l'examen, qui partagent le formulaire ou sa classe —
  leur « Prüfen » et leur « Weiter » restent à droite du champ : les règles ne valent que dans la
  barre ; un test de `TacheOrthographe`, et un parcours de l'examen passe tel quel.
- La barre (U2-D13) — un lecteur d'écran, pour qui la suite est décrite par le verdict — les
  attributs des boutons ne changent pas ; les tests de `Verdict` passent tels quels.
- La barre (U2-D13) — l'encart des nouveautés, qui promet le début de l'onglet sous lui à
  360 × 640 (U2-D2), quand la question a une barre dès l'arrivée — tant que l'encart est ouvert,
  la barre reste sans boîte, à sa place dans la page : mesuré à 360 × 640 sur un exercice à saisir,
  l'encart, le début de l'onglet et une barre fixée ne tiennent pas ensemble, il manque 57 px ;
  `encartSousLaBarreDOnglets` lit que la barre est sans boîte, et le parcours des nouveautés la lit
  au bas de l'écran une fois l'encart refermé.
- La place gardée (U2-D14) — les autres écrans, sans barre — la marge du bas de la page y est celle
  d'aujourd'hui ; un test la lit après le départ d'une question.
- La place gardée (U2-D14) — la bande « TEST » du staging, dont le relais pose la marge de
  défilement du haut — la page n'écrit que sa marge de défilement du bas ; un test lit la règle.
- Le second toucher (U2-D15) — le clavier, dont les touches répondent sans délai — un test presse
  deux touches de suite, et les deux comptent.
- Le clavier (U2-D16) — tous les écrans à champs, sur Android : la connexion, l'invitation, la
  recherche, le compte, une fiche, l'examen, l'administration — la page y est redimensionnée à
  l'ouverture du clavier ; aucun n'a d'élément fixe ni de hauteur d'écran dans sa feuille de style,
  et rien ne lit la balise ; leurs parcours passent tels quels, et l'essai sur le staging ouvre la
  recherche et une fiche.
- Le clavier (U2-D16) — l'application précachée de la version précédente — `index.html` change avec
  la version, comme à chaque version : le parcours des deux versions passe.
- La question qui se place (U2-D17) — le focus du bouton de la suite, qui faisait défiler la page —
  la page ne défile plus que par U2-D17 ; un test espionne `window.scrollTo`, et un parcours lit la
  place du verdict et de l'aide après une faute.
- La question qui se place (U2-D17) — l'encart des nouveautés, qui retient la page (U2-D3) — pas de
  défilement tant qu'il est ouvert, et la question se place quand il se referme ; un test, et le
  parcours de l'encart.
- La question qui se place (U2-D17) — l'arrivée dans un onglet, que le routeur ouvre en haut — la
  page défile juste après, et la barre d'onglets peut sortir de l'écran ; un second toucher au même
  endroit peut tomber sur le dessin, que U2-D15 rend sourd un instant ; un parcours ouvre l'onglet
  des schémas en « Zeigen » et touche un repère pendant ce délai, puis après lui.
- La question qui se place (U2-D17) — la bande « TEST » du staging, fixe en haut — le haut d'un
  bloc s'arrête sous la marge de défilement du haut ; un test la pose et lit le défilement.
- La question qui se place (U2-D17) — le plan, qui s'ouvre sur son étape et offre le retour en haut
  (U2-D9), et un texte à lire — ils ne rendent aucun bloc : leur défilement ne change pas ; leurs
  tests passent, et un test rend un texte long sans défilement.
- Le verdict d'un schéma, que la page suit (U2-D17) — la question suivante, de schéma ou non, qui
  tient et dont le haut resterait hors de l'écran — à son arrivée, la page revient au haut d'un bloc
  sorti, qu'il tienne ou non ; un test, et le parcours le lit dans l'onglet et dans la séance.
- Le schéma (U2-D18) — la vue d'étude d'un schéma et l'examen, qui rendent le même dessin, et les
  autres listes de propositions — les règles ne valent que dans le bloc d'une question de schéma ;
  le parcours mesure le dessin de la vue d'étude, et les propositions d'un quiz restent en colonne.
- Les lignes des nouveautés — la dernière entrée, si une étiquette l'a publiée entre-temps — une
  entrée neuve reçoit les lignes ; la CI refuse une nouveauté publiée qui change.

## Revues

- revue du plan, contre le code : Tâche 1
- relecture du diff du clavier, avant sa fusion : Tâche 2
- relecture du diff de la barre, avant sa fusion : Tâche 3
- relecture du diff de la question qui se place, avant sa fusion : Tâche 4
- relecture du diff du schéma, avant sa fusion : Tâche 5

---

### Tâche 1 : la revue du plan

- [x] Relire chaque mécanisme et chaque effet dans le code, par une autre session : vingt et un
      constats, dont trois bloquants, portés dans ce plan.

### Tâche 2 : la déclaration du clavier (U2-D16)

- [x] Tests d'abord : la page déclare `interactive-widget=resizes-content` ; le champ d'une carte,
      celui d'un exercice et d'une tâche de fiche, et celui de l'examen nomment la touche de
      validation ; Entrée envoie toujours chaque formulaire.
- [x] Le code, dans `src/client/index.html`, `QuestionCarte.tsx`, `composants-cours.tsx` et
      `Examen.tsx`. Le champ de l'examen, dont l'envoi passe à la question suivante, nomme la
      touche « suite » ; les autres, « terminé ».
- [x] `lint`, `types`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre U2-D16, par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 3 : la barre de réponse, sa place gardée et le second toucher (U2-D13, U2-D14, U2-D15)

- [x] Tests d'abord, par question (`QuestionCarte`, `QuestionDExercice`, `QuestionDeSchema`,
      `QuestionAChoix`, `QuestionMot`), dans l'écoute et dans le bilan d'un texte : les boutons de
      U2-D13 sont dans la barre, et seulement eux (ni « Meine Antwort war auch richtig », ni le
      signalement, ni une proposition) ; l'ordre du document et les attributs des boutons sont ceux
      d'aujourd'hui ; « Prüfen » reste dans son formulaire ; une question ne rend qu'une barre ; une
      tâche de fiche, l'examen, la fin d'une série et celle du pré-test n'en rendent pas.
- [x] Tests d'abord, pour la place gardée : la hauteur lue arrive sur la racine de la page dès le
      rendu de la barre, suit un changement de hauteur, ne retombe pas quand une barre en remplace
      une autre ni entre une carte retournée et la suivante, et s'en va avec la question.
- [x] Tests d'abord, pour le second toucher : la barre porte la marque qui la rend sourde quand son
      contenu change, et la perd après 400 ms ; deux touches du clavier de suite comptent.
- [x] La barre, commune, dans `src/client/cours/composants-cours.tsx` ; ses règles dans
      `styles.css`, sous la règle de l'écran tactile ; la marge du bas de la page et sa marge de
      défilement du bas.
- [x] Bout en bout, sur une variante écrite de l'exemple, à 360 × 640 et à 320 × 568, en allemand et
      en français : d'une carte courte à une carte longue, le bas de la paire ne bouge pas, et il
      est au bas de l'écran ; « Prüfen », puis la suite, y sont aussi, dans la séance, les cartes,
      un exercice à saisir, un schéma, un mot, l'écoute et le bilan d'un texte ; la barre va d'un
      bord à l'autre ; avec une marge de sécurité posée, les boutons restent au-dessus d'elle ; la
      fin de la page, signalement ouvert, se lit au-dessus de la barre, texte doublé compris, et la
      barre ne dépasse pas la moitié de l'écran ; la carte ne saute pas d'une carte retournée à la
      suivante ; rien ne défile de côté.
- [x] Bout en bout, le second toucher : deux touchers aux mêmes coordonnées sur « Prüfen » laissent
      le verdict à l'écran ; deux sur « Weiter » ne jugent pas la saisie vide de la question
      suivante ; un toucher après le délai compte.
- [x] Bout en bout, la hauteur de l'écran réduite à ce que laisse un clavier, le focus rendu au
      champ : le champ d'une carte à saisir et celui d'un exercice sont visibles au-dessus de la
      barre, et la barre est au bas de l'écran.
- [x] Bout en bout, sans écran tactile, à 1 280 px : les boutons sont à leur place d'aujourd'hui, et
      la marge du bas de la page aussi.
- [x] `blocEtBoutonDansLEcran` garde ses deux formes, et `encartSousLaBarreDOnglets` lit que la
      barre est sans boîte tant que l'encart est ouvert ; le parcours des nouveautés la lit au bas
      de l'écran une fois l'encart refermé.
- [x] Mesurer à l'atelier, sur le cours de l'instance, sans rien en citer : la hauteur de la barre
      à 360 px, en allemand et en français, et la plus haute. Les chiffres vont dans la PR.
- [x] Une ligne des nouveautés, dans les deux langues.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le deuxième, le troisième, le quatrième et le sixième critères de la
      tranche B, U2-D13, U2-D14 et U2-D15, par une autre session ; corriger ; la CI verte, puis la
      fusion.

### Tâche 4 : une question qui se place (U2-D17)

- [x] Tests d'abord, chaque cas avec et sans écran tactile : le défilement part quand le bloc
      dépasse sous la barre ou sous l'écran, à l'arrivée, à la question suivante rendue sans
      remontage, au retournement, au verdict et à la fermeture de l'encart ; il ne part pas quand
      le bloc tient, ni sous l'encart ; un bloc plus haut que la place vient en haut de l'écran,
      sous la marge de défilement du haut, et la page n'y revient qu'à l'arrivée d'une question ;
      l'encart refermé, la hauteur de la barre est lue avant le défilement ; un texte long ne
      défile pas ; le dessin d'un schéma à toucher est sourd un instant après un défilement.
- [x] Le bloc d'une question et son défilement, communs aux cinq questions, après la lecture de la
      hauteur de la barre.
- [x] Bout en bout, à 360 × 640 et à 320 × 568 : sur la première carte d'un compte neuf, la carte
      retournée et son aide finissent au-dessus de la barre ; après une faute, le verdict et l'aide
      aussi, tant que le bloc tient dans la place ; plus haut qu'elle, sur le plus petit écran,
      c'est son haut qui se voit ; une question qui tient ne déplace pas la page ; à l'arrivée
      dans l'onglet des schémas, en « Zeigen », un repère touché pendant le délai ne répond à
      rien, et répond après lui, le temps de la page arrêté. Une page plus courte que l'écran ne
      peut pas porter un bloc qui dépasse sous la barre : ce qui suit le bloc (la marge de la page,
      son pied) est plus haut que la barre. L'ordre des lectures se garde par le test unitaire de
      la question et de sa barre rendues ensemble.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le troisième critère de la tranche B et U2-D17, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 5 : une question de schéma dans l'écran (U2-D18)

- [x] Tests d'abord : en « Benennen », le bloc porte la marque qui range ses noms sur deux colonnes ;
      la taille du dessin, fixée à l'arrivée, est la même après la réponse, et change à la question
      suivante ; en « Zeigen », le dessin ne perd que le dixième de sa taille ; le verdict d'un
      schéma plus haut que la place se montre à la fin du bloc, et le même repère reposé montre son
      haut, la page y remontant ; une question qui tient et dont le haut est sorti y revient à son
      arrivée, et pas ensuite.
- [x] Les règles du bloc d'un schéma dans `styles.css`, et la taille du dessin, lue à l'arrivée.
- [x] Bout en bout, à 360 × 640 et à 320 × 568, sur la variante au schéma haut : à l'arrivée dans
      l'onglet, à la question suivante et dans la séance, la place de la question et de chaque nom
      est lue avant tout toucher, et tient dans l'écran avec le dessin ; un repère garde les trois
      quarts de sa taille, et la même avant et après la réponse ; en « Zeigen », le dessin de la
      variante, qui tient, garde sa taille ; après un verdict que la page a suivi, la question
      suivante arrive à son haut, dans l'onglet et dans la séance ; la vue d'étude garde son dessin,
      et les propositions d'un quiz leur colonne.
- [x] Mesurer à l'atelier, sur le cours de l'instance, sans rien en citer : pour chaque schéma, à
      360 × 640, la taille du dessin dans une question et la place du dernier nom. Les chiffres
      vont dans la PR ; un schéma qui ne tient pas est un écart à faire accepter avant la fusion.
- [x] Une ligne des nouveautés, dans les deux langues, ou la ligne de la tâche 3 complétée.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le cinquième critère de la tranche B et U2-D18, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 6 : l'essai sur le staging

- [ ] Essayer d'abord soi-même ce qui s'essaie sans téléphone, sur le staging.
- [ ] Dire à Edouard ce qu'il regarde au téléphone : la barre sous le pouce dans la séance, sur une
      carte courte puis longue ; un double toucher sur « Prüfen » ; une carte à saisir, clavier
      ouvert ; une question de schéma, à l'arrivée dans l'onglet, et la barre d'onglets qui sort de
      l'écran ; la recherche et une fiche, clavier ouvert ; et, sur un iPhone, une carte à saisir.
      Noter sa réponse dans l'issue du lot.
