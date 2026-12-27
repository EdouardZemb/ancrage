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
chacune, relue avant sa fusion. Elles ne dépendent pas l'une de l'autre ; elles se fusionnent dans
cet ordre, chacune sur `main` à jour, parce que toutes touchent `src/client/styles.css`. Rien ne
change dans le journal, l'API ni le format des contenus.

Plan maître : `.claude/plans/2026-12-27-lot-u2.md`

## Les décisions

- **U2-D19. Ce qui se touche fait 44 px de haut.** Un onglet, une liste déroulante d'un cours, le
  libellé d'une case à cocher ou d'un bouton radio d'un cours, un bouton plein (`.primary`), une
  brique de l'assemblage d'un mot et le lien qui conteste une réponse refusée reçoivent une hauteur
  minimale de 44 px, avec ou sans écran tactile. Une brique fait aussi 44 px de large au moins. Le
  lien du compte, celui de la recherche et le retour aux cours gardent 32 px dans la mise en page
  et font 44 px de haut par leur propre boîte, qui déborde de 6 px au-dessus et au-dessous : elle
  remplace la surface ajoutée par le lot U1, que la mesure d'une boîte ne voyait pas. L'en-tête
  d'un cours grandit des 5 px de sa barre d'onglets, et de rien d'autre. Les boutons d'une barre
  de réponse font déjà 48 px (U2-D13) : la tranche le mesure, sans y toucher. Le lien qui conteste
  reste à 8 px au moins du bouton de la suite, sous un doigt comme sans écran tactile.
- **U2-D20. Le texte d'un champ fait 16 px.** Une liste déroulante d'un cours passe de 0,92 à
  1 rem. Les autres champs le font déjà : la tranche le garde par un parcours qui lit la taille de
  chaque champ et de chaque liste des écrans qu'il visite.
- **U2-D21. La correction automatique est coupée là où l'on tape une réponse, et dans la
  recherche.** Six champs : la saisie d'une carte, celle d'un exercice, un trou et une réponse
  libre d'une fiche, la saisie de l'examen, la recherche. Un seul lieu du code écrit cet état,
  avec l'orthographe et les majuscules automatiques coupées, et il l'écrit comme attribut de
  l'élément : écrit en propriété, « off » est une chaîne non vide, que le navigateur lit vraie.
  C'est l'état lu dans le navigateur qui fait foi : le parcours lit la propriété de chaque champ,
  là où le navigateur l'a. Le nom affiché d'un compte et les champs de l'administration ne sont
  pas des réponses : ils ne changent pas.
- **U2-D22. Un compteur fait 14 px, et aucun texte ne descend sous 12 px.** Les compteurs d'une
  séance et d'une série, la ligne de l'examen à venir et les nombres d'un chapitre dans l'aperçu
  passent à 0,875 rem. Le genre d'une carte et les jours du calendrier de la progression passent à
  0,75 rem. Les tailles restent en `rem` : elles suivent le texte agrandi du téléphone. Les autres
  textes de 12 à 13 px (les dates du plan, les pastilles, une légende) ne changent pas : le critère
  ne les nomme pas, et le plan est serré à 360 px.
- **U2-D23. Le numéro d'un repère grandit avec son repère.** Le rayon d'un repère passe de 10 à 11
  unités de son dessin, et son numéro de 10 à 14. À 360 px de large, un dessin large de 320 unités
  est rendu à 0,87 de sa taille : le numéro passe de 8,7 à 12,2 px, dans la vue d'étude, où il
  renvoie à la légende, comme dans une question. C'est le cas de l'exemple, et de neuf schémas sur
  dix du cours de l'instance. Deux cas restent sous 12 px : un dessin plus large que 320 unités
  (11,4 px à 340), et un dessin rétréci pour tenir dans l'écran (U2-D18), où le numéro fait 11 px
  aux neuf dixièmes et 9,1 px aux trois quarts. Le repère demandé s'y reconnaît à sa couleur. C'est
  un écart à la lettre du cinquième critère (« aucun texte utile ne descend sous 12 px ») : il se
  fait accepter avant la PR de la tâche 4 ; sans accord, cette tâche ne touche pas aux repères, et
  le critère reste ouvert pour eux. Un numéro à deux chiffres doit tenir dans son repère : s'il n'y
  tient pas à 11 unités, le rayon passe à 12. Mesuré sur le cours de l'instance, sans rien en
  citer : des repères se recouvrent sur un schéma des 213 à 11 unités, sur deux à 12 ; une PR de
  contenu les écarte, au dépôt de données, avant la fusion de la tâche 4.
- **U2-D24. Le bord de la barre d'onglets dit qu'elle continue.** Tant que des onglets sont hors de
  vue d'un côté, la barre s'estompe de ce côté, sur 24 px : le dernier onglet visible s'y fond. Le
  côté où rien ne manque reste net. L'état se lit sur la barre quand elle défile, quand sa taille
  change et quand le cours change d'onglets ; il s'écrit sur elle, et la feuille de style en fait un
  masque. Une barre qui tient entière n'a aucun bord estompé.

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
  `getBoundingClientRect` du lien ne compte pas.
- `src/client/cours/questions/QuestionCarte.tsx:249` — `spellcheck={false}` — la saisie d'une carte
  coupe l'orthographe et les majuscules, pas la correction.
- `src/client/cours/composants-cours.tsx:492` — `spellcheck={false}` — celle d'un exercice aussi.
- `src/client/cours/feuilles/TacheATrous.tsx:182` — `spellcheck={false}` — un trou d'une fiche aussi.
- `src/client/cours/feuilles/RemplirFiche.tsx:160` — `spellcheck: false,` — une réponse libre d'une
  fiche aussi.
- `src/client/cours/onglets/Examen.tsx:198` — `spellcheck={false}` — la saisie de l'examen aussi.
- `src/client/cours/onglets/Recherche.tsx:97` — `autocorrect="off"` — la recherche l'écrit, et
  Preact le pose en propriété.
- `src/client/styles.css:1119` — `font: 500 0.8rem var(--f-mono);` — les compteurs d'une séance et
  la ligne de l'examen.
- `src/client/styles.css:968` — `font: 500 0.78rem var(--f-mono);` — les nombres d'un chapitre, et
  d'autres lignes qui ne changent pas.
- `src/client/cours/onglets/Apercu.tsx:195` — `<span class="meta">` — les nombres d'un chapitre de
  l'aperçu.
- `src/client/styles.css:1176` — `font: 700 0.72rem var(--f-mono);` — le genre d'une carte.
- `src/client/styles.css:2013` — `font: 500 0.65rem var(--f-mono);` — les jours du calendrier.
- `src/client/styles.css:2230` — `font: 700 10px var(--f-mono);` — le numéro d'un repère, en unités
  du dessin.
- `src/client/cours/DessinSchema.tsx:52` — `<circle r="10" />` — le rayon d'un repère.
- `src/client/cours/DessinSchema.tsx:53` — `<text y="3.5">{i + 1}</text>` — et la place de son
  numéro.
- `e2e/mise-a-jour/schema-dans-l-ecran.spec.ts:35` — `const DIAMETRE_D_UN_REPERE = 20;` — le
  parcours du schéma lit la taille d'un repère contre ce diamètre.
- `src/client/styles.css:779` — `overflow-x: auto;` — la barre d'onglets défile, sans rien montrer.
- `src/client/cours/EcranCours.tsx:287` — `const barre = useRef<HTMLDivElement>(null);` — l'écran
  d'un cours tient déjà la barre, pour y ramener l'onglet choisi.
- `src/client/cours/EcranCours.tsx:458` — `<div class="tabs" role="tablist"` — la barre.

## Outils et cas limites

- happy-dom — il ne calcule aucune mise en page : une hauteur, une taille de texte, un masque ne se
  prouvent pas en test unitaire — les parcours mesurent, à 360 × 640 et sans écran tactile ; les
  tests unitaires gardent ce qui s'écrit (un attribut, une classe, l'état du bord).
- Playwright — `click` et `tap` défilent jusqu'à leur cible et la touchent en son centre : une cible
  trop basse ne se voit pas à un toucher réussi — le parcours lit la boîte de chaque cible, et
  touche le lien du compte à 5 px de son bord, puis lit l'adresse.
- CSS — une hauteur minimale ne joue pas sur un élément en ligne — le parcours lit la boîte du
  libellé d'une case et celle du lien qui conteste, pas leur style.
- Preact — il écrit une propriété quand l'élément la connaît, et un attribut sinon :
  `autocorrect="off"` devient la propriété, vraie — un test unitaire lit l'attribut écrit sur
  l'élément, et le parcours lit la propriété dans Chromium, fausse, sur les six champs.
- Chromium — il connaît la propriété `autocorrect` ; un navigateur qui ne la connaît pas ne lit que
  l'attribut — le parcours lit les deux, et un iPhone s'essaie sur le staging.
- iOS — Safari zoome sur un champ de moins de 16 px à la prise du focus ; Chromium ne le fait pas —
  le parcours lit la taille calculée de chaque champ ; le zoom s'essaie sur un iPhone, au staging.
- Le cours d'exemple — il n'a ni fiche à réponse libre dans chaque genre, ni examen long — le
  parcours ouvre une fiche à remplir, une carte à saisir, un exercice, l'examen et la recherche de
  l'exemple ; un champ que l'exemple ne rend pas se garde par le test unitaire de son attribut.
- SVG — la taille d'un numéro dépend de la largeur du dessin : « 12 px » passerait sur un grand
  écran — le parcours la mesure à 360 px, dans la vue d'étude, par la taille en unités et l'échelle
  du dessin.
- CSS — `mask-image` s'écrit encore avec son préfixe pour des Safari d'avant 15.4 — la règle porte
  les deux écritures ; le parcours lit le masque calculé dans Chromium.
- Le défilement d'une barre — il s'arrête à une fraction de pixel de sa fin — l'état du bord
  tolère un pixel, et un test le pose à un demi-pixel de chaque bout.

## Effets cherchés

- Les onglets à 44 px (U2-D19) — l'en-tête d'un cours, plus haut de 5 px, et tout ce qui se place
  sous lui : la barre d'onglets à la même place d'un onglet à l'autre (tranche 1), la question qui
  se place (U2-D17), le plan qui s'ouvre sur son étape — les parcours de ces écrans passent tels
  quels ; aucun ne lit une place absolue sous l'en-tête.
- Les listes déroulantes plus hautes et plus larges (U2-D19, U2-D20) — la ligne des réglages d'un
  onglet, qui passe à la ligne plus tôt à 360 px, et pousse la question — le parcours mesure qu'à
  360 px deux listes tiennent encore sur une ligne dans les cartes, et les parcours des questions
  passent.
- Le bouton plein (U2-D19) — tous les boutons pleins, dont ceux d'une barre de réponse, de 48 px
  déjà — leur hauteur ne baisse pas ; le parcours de la barre passe.
- Les briques plus hautes (U2-D19) — le bloc d'un mot à assembler, plus haut d'un rang de briques à
  l'autre — le parcours de la question qui se place passe pour un mot.
- Le lien qui conteste (U2-D19) — les autres liens écrits comme des boutons (le signalement, la
  séance, la descente, les fautes d'un examen), dans une phrase ou seuls — la règle ne vise que le
  lien du verdict d'une carte ; un parcours lit qu'une ligne de la séance garde sa hauteur.
- Les liens de l'en-tête (U2-D19) — la barre d'onglets, sous eux, qu'ils recouvrent de 6 px comme
  aujourd'hui — un toucher sur le haut d'un onglet l'ouvre encore ; le parcours le fait.
- La correction coupée (U2-D21) — les autres états du clavier de ces champs (la touche de
  validation, U2-D16 ; la saisie automatique) — le lieu unique ne porte que les trois états ; les
  tests de la touche de validation passent.
- Les compteurs à 14 px (U2-D22) — la ligne du jour, où aucun mot ne reste seul (U2-D12), et les
  lignes de l'aperçu à 360 px — leurs parcours passent ; sinon la ligne se retouche dans la même PR.
- Le repère plus grand (U2-D23) — la vue d'étude, les deux exercices, l'examen, et le parcours du
  schéma (U2-D18), qui lit la taille d'un repère — sa constante suit ; à l'atelier, les repères
  qui se recouvrent sont comptés sur le cours de l'instance, avant et après.
- Le bord estompé (U2-D24) — l'anneau de focus et le trait de l'onglet choisi, près d'un bord —
  l'onglet choisi est ramené dans la barre, à l'écart du bord (lot U1) : le parcours lit qu'il est
  hors des 24 px estompés.
- Les lignes des nouveautés — la dernière entrée, si une étiquette l'a publiée entre-temps — une
  entrée neuve reçoit la ligne ; la CI refuse une nouveauté publiée qui change.

## Revues

- revue du plan, contre le code : Tâche 1
- relecture du diff des cibles, avant sa fusion : Tâche 2
- relecture du diff des champs, avant sa fusion : Tâche 3
- relecture du diff des textes et des repères, avant sa fusion : Tâche 4
- relecture du diff du bord de la barre, avant sa fusion : Tâche 5

---

### Tâche 1 : la revue du plan

- [ ] Relire chaque mécanisme et chaque effet dans le code, par une autre session ; corriger.

### Tâche 2 : des cibles de 44 px (U2-D19)

- [ ] Bout en bout d'abord, à 360 × 640 sous un doigt puis sans écran tactile, sur le cours
      d'exemple : la boîte de chaque onglet, de chaque liste déroulante, du libellé de chaque case,
      du lien du compte, de celui de la recherche et du retour aux cours, de « Prüfung starten »,
      d'une brique, des boutons de la suite d'un quiz, d'une carte et d'un mot, et du lien qui
      conteste, fait 44 px de haut au moins ; ce lien est à 8 px au moins du bouton de la suite ;
      un toucher à 5 px du bord du lien du compte ouvre le compte, un toucher sur le haut d'un
      onglet ouvre l'onglet ; deux listes tiennent sur une ligne dans les cartes ; une ligne de la
      séance qui porte un lien garde sa hauteur.
- [ ] Les règles dans `styles.css`.
- [ ] Une ligne des nouveautés, dans les deux langues, pour la tranche.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre les deux premiers critères de la tranche C et U2-D19, par une autre
      session ; corriger ; la CI verte, puis la fusion.

### Tâche 3 : des champs de 16 px, sans correction automatique (U2-D20, U2-D21)

- [ ] Tests d'abord : chacun des six champs porte, sur son élément, les trois attributs du lieu
      unique, et garde sa touche de validation.
- [ ] Bout en bout : sur une carte à saisir, un exercice, une fiche à remplir, l'examen et la
      recherche, la propriété `autocorrect` de chaque champ est fausse et son attribut dit « off » ;
      chaque champ et chaque liste déroulante visités ont un texte de 16 px au moins.
- [ ] Le lieu unique, ses six emplois, et la taille des listes d'un cours.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre les troisième et quatrième critères de la tranche C, U2-D20 et U2-D21,
      par une autre session ; corriger ; la CI verte, puis la fusion.

### Tâche 4 : des textes de 12 px au moins (U2-D22, U2-D23)

- [ ] Faire accepter l'écart de U2-D23 ; sans accord, la tâche laisse les repères.
- [ ] Bout en bout d'abord, à 360 × 640 : les compteurs d'une séance, d'une série, la ligne de
      l'examen et les nombres d'un chapitre font 14 px au moins ; dans la séance, les cartes,
      l'aperçu, la progression et la vue d'étude d'un schéma, aucun texte visible ne fait moins de
      12 px, le numéro d'un repère de l'exemple compris, mesuré à l'échelle de son dessin ; un
      numéro à deux chiffres tient dans son repère.
- [ ] Les tailles dans `styles.css`, le rayon et le numéro dans `DessinSchema.tsx`, la constante
      du parcours du schéma.
- [ ] Mesurer à l'atelier, sur le cours de l'instance, sans rien en citer : les repères qui se
      recouvrent, avant et après. La PR de contenu qui les écarte, au dépôt de données, relue sur
      le dessin rendu.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre le cinquième critère de la tranche C, U2-D22 et U2-D23, par une autre
      session ; corriger ; la CI verte, puis la fusion.

### Tâche 5 : le bord de la barre d'onglets (U2-D24)

- [ ] Tests d'abord : l'état du bord pour une barre au début, au milieu, à la fin, à un demi-pixel
      de chaque bout, et qui tient entière ; il suit le défilement, la taille de la barre et le
      nombre d'onglets ; une barre partie n'écoute plus rien.
- [ ] Bout en bout, à 360 × 640 : à l'arrivée, le bord droit est estompé et le gauche net ; le
      dernier onglet ouvert, l'inverse ; au milieu, les deux ; à 1 400 px de large, aucun ;
      l'onglet choisi est hors des 24 px estompés.
- [ ] L'état du bord dans `barre-d-onglets.ts`, son emploi dans l'écran d'un cours, le masque dans
      `styles.css`.
- [ ] `lint`, `types`, `duplication`, `test`, `build`, `e2e`, `e2e:mise-a-jour`.
- [ ] Relire le diff contre le sixième critère de la tranche C et U2-D24, par une autre session ;
      corriger ; la CI verte, puis la fusion.

### Tâche 6 : l'essai sur le staging

- [ ] Essayer d'abord soi-même ce qui s'essaie sans téléphone.
- [ ] Dire à Edouard ce qu'il regarde au téléphone : un onglet et une liste déroulante sous le
      pouce ; une carte à saisir, dont le clavier ne corrige plus ; la recherche, de même ; les
      compteurs de la séance ; un schéma dans la vue d'étude ; le bord de la barre d'onglets ; et,
      sur un iPhone, une liste déroulante et un champ, qui ne zooment plus. Noter sa réponse dans
      l'issue du lot.
