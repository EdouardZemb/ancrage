# Le lot U2, tranche 4 : aux repères des plateformes

> **Pour les agents :** ce plan s'exécute tâche par tâche ; les étapes se cochent (`- [ ]`). La
> méthode du dépôt (`docs/modele/methode.md`) l'emporte là où une compétence diffère.

**Issue :** `ancrage#267`, sa tranche C. **Demande :** EdouardZemb/ancrage-donnees#313 et
EdouardZemb/ancrage-donnees#315, les deux passes de l'audit.

**Objectif.** Mettre ce qui se touche et ce qui se lit aux tailles que demandent Android et iOS.
Mesuré à 360 × 640 sur le cours d'exemple, sur `main` : un onglet fait 39 px de haut ; une liste
déroulante d'un cours, 37 px, en 14,7 px ; le libellé d'une case à cocher, 22 px ; « Prüfung
starten », 41 px ; une brique de l'assemblage d'un mot, 39 px ; le lien « Meine Antwort war auch
richtig », 25 px. Les compteurs d'une séance sont en 12,8 px, les nombres d'un chapitre en 12,5 px,
le genre d'une carte en 11,5 px, les jours du calendrier en 10,4 px, et le numéro d'un repère en
10 unités de son dessin. Le champ d'une carte à saisir a la correction automatique active ; celui de
la recherche l'écrit coupée, et le navigateur la lit active. La barre d'onglets fait 1 171 px pour
328 visibles, et rien ne dit qu'elle continue.

**Exécution :** une tâche à la fois, le test d'abord, par la session. Les tâches 2 à 5 sont une PR
chacune, relue avant sa fusion, dans cet ordre, chacune sur `main` à jour : toutes touchent
`src/client/styles.css`, et la tâche 3 élargit les listes que la tâche 2 mesure. Chaque tâche écrit
dans les nouveautés ce qu'elle livre, et rien de plus : une étiquette posée entre deux tâches
n'annonce que ce qui est en ligne. Rien ne change dans le journal, l'API ni le format des contenus.

Plan maître : `.claude/plans/2026-12-27-lot-u2.md`

## Les décisions

- **U2-D19. Ce qui se touche fait 44 px de haut.** Sept cibles reçoivent une hauteur minimale de
  44 px, avec ou sans écran tactile : un onglet, une liste déroulante d'un cours, le libellé d'une
  case à cocher d'un cours, un bouton plein (`.primary`, dont « Prüfung starten » et le « Prüfen »
  de l'assemblage), une brique à choisir, le lien qui conteste une réponse refusée, et le lien du
  compte hors d'un cours. Une brique à choisir fait aussi 44 px de large au moins ; une brique
  posée dans le mot n'est pas une cible, et garde sa taille. Le libellé d'un bouton radio fait déjà
  44 px, et les boutons d'une barre de réponse 48 sous un doigt (U2-D13) : la tranche les mesure,
  sans y toucher. Dans un cours, le lien du compte, celui de la recherche et le retour aux cours
  gardent leurs 32 px à l'écran et leur surface de 44 px, posée au lot U1 : la tranche ne la
  change pas, elle la mesure là où le doigt se pose, au bord d'une cible de 44 px centrée sur le
  lien. Le premier critère écrit « font au moins 44 px de haut » : tenir ces trois liens pour
  conformes par leur surface est une lecture, qui se fait accepter ; sans accord, leur boîte passe
  à 44 px. L'en-tête d'un cours grandit des 5 px de sa barre d'onglets, et de rien d'autre. Le lien qui conteste reste à 8 px au
  moins du bouton de la suite, sous un doigt comme sans écran tactile. Restent sous 44 px, hors du
  critère : un repère à toucher sur un schéma, une pastille et un trou d'une fiche (40 px environ), et les
  liens écrits comme des boutons dans une phrase.
- **U2-D20. Le texte d'un champ fait 16 px.** Une liste déroulante d'un cours passe de 0,92 à
  1 rem, celles d'une fiche comprises. Les autres champs le font déjà : la tranche le garde par un
  parcours qui lit la taille de chaque champ et de chaque liste des écrans qu'il visite.
- **U2-D21. La correction automatique est coupée là où l'on tape une réponse, et dans la
  recherche.** Six champs : la saisie d'une carte, celle d'un exercice, un trou d'une fiche, une
  réponse d'une fiche à remplir, courte ou longue, la saisie de l'examen, la recherche. Un seul
  lieu du code écrit cet état, avec l'orthographe coupée, et il l'écrit par la voie de l'attribut :
  écrit en propriété, « off » est une chaîne non vide, que le navigateur lit vraie. C'est l'état lu
  dans le navigateur qui fait foi. Les majuscules automatiques ne changent nulle part : elles
  restent coupées là où elles le sont, et une réponse d'une fiche, où l'on écrit une phrase, garde
  les siennes. Le nom affiché d'un compte et les champs de l'administration ne sont pas des
  réponses : ils ne changent pas.
- **U2-D22. Un compteur fait 14 px, et aucun texte ne descend sous 12 px.** Les compteurs d'une
  séance et d'une série, la ligne de l'examen à venir, et dans l'aperçu les nombres d'un chapitre,
  d'une ligne d'exercice et de l'en-tête d'un groupe passent à 0,875 rem. Les trois lignes de
  l'aperçu reçoivent pour cela une classe à elles : la règle `.meta` sert aussi au plan, aux
  fiches, à la recherche et à la boîte d'une carte, qui ne changent pas. Le genre d'une carte et
  les jours du calendrier de la progression passent à 0,75 rem : avec le numéro d'un repère
  (U2-D23), ce sont les trois seules tailles de la feuille sous 12 px, et un test qui lit la
  feuille garde qu'il n'en revient pas. Les tailles restent en `rem` : elles suivent le texte
  agrandi du téléphone. Les autres textes de 12 à 13,6 px (les dates du plan, les pastilles, une
  légende) ne changent pas : le critère ne les nomme pas, et le plan est serré à 360 px.
- **U2-D23. Le numéro d'un repère grandit avec son repère.** Le rayon d'un repère passe de 10 à 11
  unités de son dessin, et son numéro de 10 à 14. C'est dans une carte que le dessin est le plus
  étroit : 278 px à 360 px de large, dans une question, la séance et l'examen. Un dessin large de
  320 unités y est rendu à 0,87 de sa taille, et le numéro passe de 8,7 à 12,2 px. C'est le cas de
  l'exemple, et de neuf schémas sur dix du cours de l'instance. Dans la vue d'étude, où le dessin
  fait 328 px et où le numéro renvoie à la légende, il passe de 10,3 à 14,4 px. Deux cas restent
  sous 12 px, dans une carte : un dessin plus large que 320 unités (11,4 px à 340), et un dessin
  rétréci pour tenir dans l'écran (U2-D18), où le numéro fait 11 px aux neuf dixièmes et 9,1 px aux
  trois quarts. Le repère demandé s'y reconnaît à sa couleur. C'est un écart à la lettre du
  cinquième critère (« aucun texte utile ne descend sous 12 px ») : il se fait accepter avant la PR
  de la tâche 4 ; sans accord, cette tâche ne touche pas aux repères, et le critère reste ouvert
  pour eux. Un numéro à deux chiffres doit tenir dans son repère : s'il n'y tient pas à 11 unités,
  le rayon passe à 12. Le format admet deux points à 19 unités l'un de l'autre, et ce seuil ne
  change pas dans ce lot : le relever ferait refuser un cours en place. Deux repères de 11 unités
  se recouvrent à moins de 22. Mesuré sur le cours de l'instance, sans rien en citer : c'est le cas
  sur un schéma des 213, et sur deux à 12 unités ; une PR de contenu les écarte, au dépôt de
  données, avant la fusion de la tâche 4. Rien ne garde ensuite cet écart : une case de l'issue des
  suites sans urgence le dira, à la clôture du lot.
- **U2-D24. Le bord de la barre d'onglets dit qu'elle continue.** Tant que des onglets sont hors de
  vue d'un côté, la barre s'estompe de ce côté, sur 24 px : le dernier onglet visible s'y fond. Le
  côté où rien ne manque reste net. L'état se lit sur la barre quand elle défile, quand sa taille
  change, quand le cours change d'onglets et quand les polices sont arrivées ; il s'écrit sur elle,
  et la feuille de style en fait un masque. L'onglet choisi n'entre pas dans un bord estompé :
  ramené dans la barre, il s'arrête à 24 px du côté où des onglets restent, et au bord même du
  côté où il n'en reste pas. Il y revient quand la barre change de taille (un téléphone tourné) et
  quand les polices sont arrivées. Pendant qu'un onglet a le focus du clavier, la barre n'estompe
  rien, et cet onglet est ramené comme l'onglet choisi — un navigateur le laisse rogné s'il est en
  partie visible : l'anneau du focus se voit entier. Une barre qui tient entière n'a aucun bord
  estompé. La barre d'un cours aux douze onglets déborde aussi sur un grand écran, où la page est
  bornée à 760 px : son bord s'y estompe de même.

## Mécanismes annoncés

- `src/client/styles.css:788` — `padding: 10px 12px;` — un onglet tient sa hauteur de sa marge
  intérieure : 39 px.
- `src/client/styles.css:1090` — `min-height: 0;` — une liste déroulante d'un cours renonce à la
  hauteur des champs.
- `src/client/styles.css:1091` — `font: 600 0.92rem var(--f-body);` — et à leurs 16 px.
- `src/client/styles.css:218` — `min-height: 2.75rem;` — la règle des champs, qu'elle défait.
- `src/client/styles.css:1111` — `display: inline-flex;` — le libellé d'une case d'un cours n'a que
  la hauteur de son texte.
- `src/client/styles.css:1247` — `padding: 12px 20px;` — un bouton plein fait 41 px.
- `src/client/styles.css:1704` — `padding: 8px 12px;` — une brique fait 39 px.
- `src/client/styles.css:1463` — `padding: 2px;` — un lien écrit comme un bouton fait 25 px.
- `src/client/cours/questions/QuestionCarte.tsx:146` — `class="linkbtn"` — le lien qui conteste une
  réponse refusée en est un.
- `src/client/styles.css:730` — `padding: 4px 0;` — les liens de l'en-tête font 32 px.
- `src/client/styles.css:736` — `inset: -6px 0;` — leur surface de 44 px est un élément ajouté, que
  `getBoundingClientRect` du lien ne compte pas, et qu'un toucher atteint.
- `e2e/aide-mise-en-page.ts:274` — `toBeLessThanOrEqual(34);` — un parcours garde déjà les 32 px de
  l'en-tête d'un cours.
- `src/client/styles.css:647` — `padding: 10px 0;` — hors d'un cours, le lien du compte n'a que sa
  marge intérieure : 36 px.
- `src/client/cours/questions/QuestionMot.tsx:268` — `class="tile"` — une brique à choisir, un
  bouton.
- `src/client/cours/questions/QuestionMot.tsx:237` — `<span key={id} class="tile"` — une brique
  posée dans le mot porte la même classe, et n'est pas une cible.
- `src/client/cours/onglets/ExamenReglages.tsx:35` — `<label key={chapitre.id} class="inline">` —
  l'examen rend une case par chapitre, l'une sous l'autre.
- `src/client/cours/questions/QuestionCarte.tsx:249` — `spellcheck={false}` — la saisie d'une carte
  coupe l'orthographe et les majuscules, pas la correction.
- `src/client/cours/composants-cours.tsx:492` — `spellcheck={false}` — celle d'un exercice aussi.
- `src/client/cours/feuilles/TacheATrous.tsx:182` — `spellcheck={false}` — un trou d'une fiche aussi.
- `src/client/cours/feuilles/RemplirFiche.tsx:160` — `spellcheck: false,` — une réponse d'une fiche
  à remplir, courte ou longue, coupe l'orthographe seule : ses majuscules restent.
- `src/client/cours/onglets/Examen.tsx:198` — `spellcheck={false}` — la saisie de l'examen aussi.
- `src/client/cours/onglets/Recherche.tsx:97` — `autocorrect="off"` — la recherche l'écrit, et
  Preact le pose en propriété.
- `src/client/styles.css:1119` — `font: 500 0.8rem var(--f-mono);` — les compteurs d'une séance et
  la ligne de l'examen.
- `src/client/styles.css:968` — `font: 500 0.78rem var(--f-mono);` — les nombres d'un chapitre, et
  d'autres lignes qui ne changent pas.
- `src/client/cours/onglets/Apercu.tsx:124` — `<span class="meta">` — les nombres d'un chapitre de
  l'aperçu.
- `src/client/cours/onglets/Apercu.tsx:150` — `<span class="meta">` — ceux d'une ligne d'exercice.
- `src/client/cours/onglets/Apercu.tsx:195` — `<span class="meta">` — ceux de l'en-tête d'un groupe.
- `src/client/styles.css:1176` — `font: 700 0.72rem var(--f-mono);` — le genre d'une carte.
- `src/client/styles.css:2013` — `font: 500 0.65rem var(--f-mono);` — les jours du calendrier.
- `src/client/styles.css:2230` — `font: 700 10px var(--f-mono);` — le numéro d'un repère, en unités
  du dessin.
- `src/client/cours/DessinSchema.tsx:52` — `<circle r="10" />` — le rayon d'un repère.
- `src/client/cours/DessinSchema.tsx:53` — `<text y="3.5">{i + 1}</text>` — et la place de son
  numéro.
- `e2e/mise-a-jour/schema-dans-l-ecran.spec.ts:35` — `const DIAMETRE_D_UN_REPERE = 20;` — le
  parcours du schéma lit la taille d'un repère contre ce diamètre.
- `src/client/cours/DessinSchema.test.tsx:42` — `toBe('10');` — un test unitaire lit le rayon : il
  change d'abord.
- `src/domaine/contenu/analyse.ts:73` — `const ECART_MINIMAL = 19;` — le format admet deux points à
  19 unités l'un de l'autre.
- `src/client/styles.css:779` — `overflow-x: auto;` — la barre d'onglets défile, sans rien montrer.
- `src/client/cours/EcranCours.tsx:287` — `const barre = useRef<HTMLDivElement>(null);` — l'écran
  d'un cours tient déjà la barre, pour y ramener l'onglet choisi.
- `src/client/cours/EcranCours.tsx:458` — `<div class="tabs" role="tablist"` — la barre.
- `src/client/cours/barre-d-onglets.ts:38` — `export function defilementPourVoir(` — l'onglet choisi
  est ramené au bord même de la barre, là où elle s'estompera.
- `src/client/styles.css:623` — `max-width: 760px;` — la page est bornée : sur un grand écran, la
  barre d'un cours aux douze onglets déborde encore.
- `e2e/mise-a-jour/question-qui-se-place.spec.ts:109` — `toBeLessThanOrEqual(ecran.height);` — à
  360 × 640, la première carte de la séance doit tenir sans défiler : elle finit à 631 px.
- `e2e/mise-a-jour/compte-neuf.ts:97` — `toBeLessThanOrEqual(hauteur - DEBUT_DE_L_ONGLET);` — sous
  l'encart des nouveautés, le haut de l'onglet doit rester à 48 px du bas de l'écran : il est à
  580 px pour 592.
- `e2e/mise-a-jour/apercu-d-un-grand-cours.spec.ts:180` — `ECRANS_AU_PLUS * ECRAN.height,` —
  l'aperçu d'un grand cours tient en quatre écrans : 2 641 px pour 2 960.

## Outils et cas limites

- happy-dom — il ne calcule aucune mise en page : une hauteur, une taille de texte, un masque ne se
  prouvent pas en test unitaire — les parcours mesurent, à 360 × 640 et sans écran tactile
  (`isMobile` et `hasTouch` faux) ; les tests unitaires gardent ce qui s'écrit (un attribut, une
  classe, l'état du bord).
- happy-dom — il ne connaît pas la propriété `autocorrect` : Preact y écrit toujours un attribut,
  et la mauvaise écriture y passerait — le test unitaire pose d'abord sur le prototype de l'élément
  un accesseur `autocorrect`, comme Chromium en a un : la mauvaise écriture n'y laisse plus
  d'attribut, et le test échoue avant le code.
- Preact — il écrit une propriété quand l'élément la connaît, et un attribut sinon :
  `autocorrect="off"` devient la propriété, vraie — le lieu unique passe par un nom que l'élément
  ne connaît pas, et le parcours lit la propriété dans Chromium, fausse.
- Preact — `spellcheck={false}` écrit la propriété, et ne laisse aucun attribut dans happy-dom —
  l'orthographe coupée se lit dans le parcours, pas en test unitaire.
- Chromium — il connaît la propriété `autocorrect` ; un navigateur qui ne la connaît pas ne lit que
  l'attribut — le parcours lit les deux, et un iPhone s'essaie sur le staging.
- Playwright — `click` et `tap` défilent jusqu'à leur cible et la touchent en son centre : une cible
  trop basse ne se voit pas à un toucher réussi — le parcours lit la boîte de chaque cible ; pour
  les liens de l'en-tête d'un cours, il lit l'élément que le navigateur trouve à 22 px au-dessus et
  au-dessous de leur milieu, puis y touche et lit l'adresse.
- CSS — une hauteur minimale ne joue pas sur un élément en ligne, et un bouton ne centre pas son
  texte comme un lien — le parcours lit la boîte de chaque cible, pas son style.
- iOS — Safari zoome sur un champ de moins de 16 px à la prise du focus ; Chromium ne le fait pas —
  le parcours lit la taille calculée de chaque champ ; le zoom s'essaie sur un iPhone, au staging.
- Le cours d'exemple — son examen tire ses questions au hasard, et le trou d'une fiche corrigée ne
  paraît qu'après toute une fiche rendue — le parcours lit les six champs : une carte à saisir, un
  exercice, une réponse courte puis longue d'une fiche à remplir, le trou de cette fiche une fois
  rendue, la recherche, et la saisie de l'examen, dont un tirage sans question à taper se rend
  pour qu'un autre se tire.
- Le cours d'exemple — il est seul, et le retour aux cours ne paraît qu'avec plusieurs cours ; ses
  schémas ont six points au plus — le parcours pose le cours voisin (`e2e/voisin/poser.ts`), et une
  variante écrite par le test porte un schéma à douze points.
- SVG — la taille d'un numéro dépend de la largeur du dessin : « 12 px » passerait dans la vue
  d'étude, où le dessin est plus large — le parcours la mesure à 360 px dans une carte, par la
  taille en unités et l'échelle du dessin.
- CSS — `mask-image` s'écrit encore avec son préfixe pour des Safari d'avant 15.4, et `:has()`
  n'y existe pas — la règle porte les deux écritures du masque ; sans `:has()`, la barre garde son
  bord estompé pendant le focus du clavier, et rien d'autre ne change.
- Le défilement d'une barre — il s'arrête à une fraction de pixel de sa fin — l'état du bord
  tolère un pixel, et un test le pose à un demi-pixel de chaque bout.
- Les polices — elles arrivent après le premier rendu, et élargissent les onglets sans que la
  taille de la barre change — l'état du bord se relit à `document.fonts.ready`.

## Effets cherchés

- Les onglets à 44 px (U2-D19) — l'en-tête d'un cours, plus haut de 5 px, et trois parcours qui
  lisent une place sous lui : la première carte de la séance, qui tient à 360 × 640 avec 9 px de
  marge ; l'onglet sous l'encart des nouveautés, avec 12 px ; l'aperçu d'un grand cours, avec
  319 px — ils passent tels quels ; si une marge manque, c'est l'écart de 12 px sous la barre
  d'onglets qui se réduit d'autant, jamais l'assertion.
- Les listes déroulantes plus hautes et plus larges (U2-D19, U2-D20) — les lignes de réglages des
  cartes, des schémas, de l'examen et des fiches, qui passent à la ligne plus tôt à 360 px et
  poussent la question. À 360 px, les réglages des cartes sont déjà sur deux lignes : la liste des
  chapitres, puis celle du sens et sa case. En 16 px, la liste du sens fait 182 px, et la case
  passait à une troisième ligne pour 2 px : la marge de côté d'une liste passe de 8 à 6 px — le
  parcours des cibles lit que les réglages restent sur deux lignes, et les parcours des questions
  passent.
- Le libellé d'une case à 44 px (U2-D19) — la liste des chapitres de l'examen, dans son panneau
  replié : une case par chapitre, sur une colonne à 360 px, de 26 à 48 px par ligne avec l'écart
  de 4 px, qui reste. Sur un cours à cinquante chapitres, le panneau ouvert passe de 1 300 à
  2 400 px — le parcours de l'examen passe ; c'est le prix du critère, à regarder au téléphone à
  la tâche 6.
- Le bouton plein (U2-D19) — tous les boutons pleins, dont ceux d'une barre de réponse, de 48 px
  déjà — leur hauteur ne baisse pas ; le parcours de la barre passe.
- Les briques à choisir plus hautes (U2-D19) — le bloc d'un mot à assembler, plus haut d'un rang de
  briques à l'autre, et la rangée du mot, dont les briques posées gardent leur taille — le parcours
  de la question qui se place passe pour un mot, et celui des cibles lit la hauteur d'une brique
  posée.
- Le lien qui conteste (U2-D19) — le verdict d'une carte refusée, plus haut de 19 px, et la page
  qui le suit ; les autres liens écrits comme des boutons (le signalement, la séance, la descente,
  les fautes d'un examen) — le parcours de la question qui se place passe « après une faute » ; la
  règle ne vise que le lien du verdict : un test lit dans la feuille de style que le lien écrit
  comme un bouton n'a pas de hauteur à lui.
- Le lien du compte hors d'un cours (U2-D19) — l'en-tête de l'accueil, du compte et de
  l'administration, plus haut de 8 px — leurs parcours passent ; aucun ne lit de place sous lui.
- La correction coupée (U2-D21) — les autres états du clavier de ces champs (la touche de
  validation de ceux qui en ont une, U2-D16 ; les majuscules ; la saisie automatique) — le lieu
  unique ne porte que la correction et l'orthographe ; les tests de la touche de validation
  passent, et le parcours lit que les majuscules de chaque champ n'ont pas changé.
- Les compteurs à 14 px (U2-D22) — la ligne du jour, où aucun mot ne reste seul (U2-D12), les
  lignes de réglages qui portent un compteur, les lignes de l'aperçu à 360 px, et la première carte
  de la séance, à qui il reste 4 px de marge après la tâche 2 — leurs parcours passent ; sinon la
  ligne se retouche dans la même PR.
- Le repère plus grand (U2-D23) — la vue d'étude, les deux exercices, l'examen ; le test unitaire
  du dessin, qui lit le rayon ; le parcours du schéma (U2-D18), qui lit la taille d'un repère ; le
  seuil du format, qui reste à 19 — le test et la constante suivent ; à l'atelier, les repères qui
  se recouvrent et les textes écrits dans un dessin sont comptés sur le cours de l'instance, avant
  et après.
- Le bord estompé (U2-D24) — l'onglet choisi, que la barre ramenait au bord même ; l'anneau de
  focus d'un onglet atteint au clavier ; le trait du bas de la barre, estompé avec elle — les tests
  de `defilementPourVoir` changent d'abord ; le parcours lit que l'onglet choisi est hors des 24 px
  estompés, par son adresse comme par un toucher, et que la barre n'a plus de masque quand un
  onglet a le focus du clavier.
- Les lignes des nouveautés — l'encart, sous lequel l'onglet doit rester visible, et la dernière
  entrée, si une étiquette l'a publiée entre-temps — le parcours de l'encart juge une ligne
  ajoutée, et c'est elle qui raccourcit ; une entrée neuve reçoit la ligne si la dernière est
  publiée, ce que la CI refuse d'oublier.

## Revues

- revue du plan, contre le code : Tâche 1
- relecture du diff des cibles, avant sa fusion : Tâche 2
- relecture du diff des champs, avant sa fusion : Tâche 3
- relecture du diff des textes et des repères, avant sa fusion : Tâche 4
- relecture du diff du bord de la barre, avant sa fusion : Tâche 5

---

### Tâche 1 : la revue du plan

- [x] Relire chaque mécanisme et chaque effet dans le code, par une autre session ; corriger.

### Tâche 2 : des cibles de 44 px (U2-D19)

- [x] Bout en bout d'abord, à 360 × 640 sous un doigt puis sans écran tactile, sur le cours
      d'exemple et son voisin : la boîte de chaque onglet, de chaque liste déroulante, du libellé
      de chaque case et de chaque bouton radio, de « Prüfung starten », d'une brique à choisir, du
      « Prüfen » de l'assemblage, des boutons de la suite d'un quiz, d'une carte et d'un mot, du
      lien qui conteste, et du lien du compte hors d'un cours, fait 44 px de haut au moins ; une
      brique à choisir fait 44 px de large, une brique posée garde sa hauteur ; le lien qui
      conteste est à 8 px au moins du bouton de la suite ; au bord d'une cible de 44 px centrée sur
      le lien du compte, sur celui de la recherche et sur le retour aux cours, au-dessus comme
      au-dessous, c'est le lien que le navigateur trouve, et un toucher à cet endroit ouvre sa
      page ; leur boîte et l'en-tête d'un cours gardent leurs 32 px ; un onglet fait 44 px, pas un
      de plus ; les réglages des cartes restent sur deux lignes. Aucune brique de l'exemple n'est
      étroite : le parcours en pose une d'une lettre.
- [x] Un test de la feuille de style : le lien écrit comme un bouton n'a pas de hauteur à lui.
- [x] Les règles dans `styles.css`.
- [x] Dans les nouveautés, dans les deux langues : des zones plus grandes sous le doigt.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre les deux premiers critères de la tranche C et U2-D19, par une autre
      session ; corriger ; la CI verte, puis la fusion.

- [x] Les liens de l'en-tête d'un cours gardent 32 px à l'œil, pour 44 px au doigt : cet écart au
      premier critère de la tranche C est accepté le 27/12/2026, et la PR de clôture le déclare.

### Tâche 3 : des champs de 16 px, sans correction automatique (U2-D20, U2-D21)

- [x] Tests d'abord, l'accesseur `autocorrect` posé sur le prototype : chacun des six champs porte
      l'attribut `autocorrect="off"` sur son élément, et garde la touche de validation qu'il a ;
      une réponse d'une fiche à remplir garde ses majuscules.
- [x] Bout en bout : sur une carte à saisir, un exercice, une réponse courte puis longue d'une
      fiche à remplir, le trou de la fiche rendue, la recherche et la saisie de l'examen, la
      propriété `autocorrect` du champ est fausse, son attribut dit « off », son orthographe est
      coupée et ses majuscules sont celles d'avant ; chaque champ et chaque liste déroulante
      visités, page du compte et administration comprises, ont un texte de 16 px au moins.
- [x] Le lieu unique, ses six emplois, la taille et la marge de côté des listes d'un cours.
- [x] Dans les nouveautés : le clavier ne corrige plus une réponse.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre les troisième et quatrième critères de la tranche C, U2-D20 et U2-D21,
      par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 4 : des textes de 12 px au moins (U2-D22, U2-D23)

Les textes (U2-D22) d'abord, dans une PR à eux ; les repères (U2-D23) ensuite, une fois leur écart
accepté.

- [x] Tests d'abord : aucune taille de police de la feuille de style ne vaut moins de 0,75 rem ni
      de 12 px, hors du numéro d'un repère, en unités de son dessin.
- [x] Bout en bout, à 360 × 640 : les compteurs d'une séance, d'une série, la ligne de l'examen et
      les trois nombres de l'aperçu font 14 px au moins ; les dates du plan gardent leur taille ;
      dans la séance, les cartes, l'aperçu, le plan et la progression, aucun texte visible ne fait
      moins de 12 px, hors des dessins.
- [x] Les tailles et la classe des nombres de l'aperçu dans `styles.css` et `Apercu.tsx`.
- [x] Dans les nouveautés : des compteurs plus lisibles.
- [x] Un compteur que sa taille fait passer sur deux lignes à 360 px (les mots, les schémas, les
      exercices, la ligne d'un chapitre de l'aperçu) ne se coupe qu'à un « · », entre deux
      morceaux insécables, comme la ligne du jour (U2-D12).
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le cinquième critère de la tranche C et U2-D22, par une autre
      session ; corriger ; la CI verte, puis la fusion.
- [x] Faire accepter l'écart de U2-D23 ; sans accord, la tâche laisse les repères. Accord du
      27/12/2026.
- [x] Tests d'abord : le rayon et le numéro d'un repère dans `DessinSchema.test.tsx`.
- [x] Bout en bout, à 360 × 640 : dans une carte, le numéro d'un repère de l'exemple fait 12 px au
      moins, mesuré à l'échelle de son dessin ; sur une variante écrite à douze points, un numéro
      à deux chiffres tient dans son repère.
- [x] Le rayon et le numéro dans `DessinSchema.tsx`, la constante du parcours du schéma.
- [x] Mesurer à l'atelier, sur le cours de l'instance, sans rien en citer : les repères à moins de
      22 unités l'un de l'autre et les textes écrits dans un dessin, avant et après. La PR de
      contenu qui écarte les repères, au dépôt de données, relue sur le dessin rendu.
- [x] Dans les nouveautés : des numéros de schéma plus lisibles.
- [x] Les mêmes contrôles, puis relire le diff contre U2-D23, par une autre session ; corriger ;
      la CI verte, puis la fusion.

### Tâche 5 : le bord de la barre d'onglets (U2-D24)

- [x] Tests d'abord : `defilementPourVoir` arrête l'onglet à 24 px du côté où des onglets restent,
      au bord du côté où il n'en reste pas, et ne bouge pas un onglet déjà hors des bords
      estompés ; l'état du bord pour une barre au début, au milieu, à la fin, à un demi-pixel de
      chaque bout, et qui tient entière ; il suit le défilement, la taille de la barre, le nombre
      d'onglets, leur texte et l'arrivée des polices ; l'onglet choisi revient quand la taille de
      la barre change et quand les polices arrivent, et un onglet qui prend le focus revient de
      même ; une barre partie n'écoute plus rien, et une barre remontée est suivie de nouveau ; le
      masque de la feuille de style a la largeur que compte le défilement.
- [x] Bout en bout, à 360 × 640 : à l'arrivée, le bord droit est estompé et le gauche net ; le
      dernier onglet ouvert, l'inverse ; un onglet du milieu ouvert par son adresse, puis des
      onglets pris dans chaque bord ouverts par un toucher : les deux bords estompés, et l'onglet
      choisi hors des 24 px de chacun ; la barre défilée au doigt, son bord suit ; quatre onglets
      atteints au clavier, dont un que la barre rognait : aucun masque, et chacun entier dans la
      barre, son anneau avec lui ; à 1 400 px de large, la barre déborde encore et son bord droit
      est estompé ; l'écran rétréci à 360 px, l'onglet choisi revient dans la barre.
- [x] L'état du bord et le défilement dans `barre-d-onglets.ts`, leur emploi dans l'écran d'un
      cours, le masque dans `styles.css`.
- [x] Dans les nouveautés : le bord de la barre d'onglets montre qu'elle continue.
- [x] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [x] Relire le diff contre le sixième critère de la tranche C et U2-D24, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 6 : l'essai sur le staging

- [x] Essayer d'abord soi-même ce qui s'essaie sans téléphone.
- [x] Dire à Edouard ce qu'il regarde au téléphone : un onglet et une liste déroulante sous le
      pouce ; une carte à saisir, dont le clavier ne corrige plus ; la recherche, de même ; les
      compteurs de la séance ; les numéros d'un schéma, dans une question ; le bord de la barre
      d'onglets ; la liste des chapitres de l'examen, plus longue ; et, sur un iPhone, une liste
      déroulante et un champ, qui ne zooment plus. Noter sa réponse dans l'issue du lot.
