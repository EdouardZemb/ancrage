# Lot U2 : des listes légères et des gestes sous le pouce (ancrage#267)

Le lot U2 corrige ce que deux passes d'un audit de l'interface trouvent en écart avec les guides
d'Android et d'Apple, WCAG 2.2 et les pratiques des applications d'apprentissage
(EdouardZemb/ancrage-donnees#313, puis EdouardZemb/ancrage-donnees#315, à 360 px de large) : une
barre d'onglets qui change de place, un encart des nouveautés qui prend le premier écran, des listes
où chaque ligne porte un bouton plein, des gestes de réponse loin du pouce, des cibles et des champs
sous les repères. Il y ajoute une invitation à installer l'application.

Son plan maître et ses cinq plans de tranche ont été supprimés à la clôture ; ce document en garde
les décisions. **Le comportement est fixé par le code et les tests.** L'implémentation, par
tranche :

- la barre d'onglets qui ne bouge plus et l'encart court : ancrage#273, ancrage#276 ;
- des listes où la ligne se touche : ancrage#278, ancrage#279, ancrage#280, ancrage#281,
  ancrage#282 ;
- répondre sans déplacer le pouce : ancrage#284, ancrage#285, ancrage#288, ancrage#295 ;
- aux repères des plateformes : ancrage#297, ancrage#298, ancrage#299, ancrage#300, ancrage#301 ;
- inviter à installer, et les deux langues : ancrage#307, ancrage#308, ancrage#309, ancrage#312 ;
- les corrections de la revue finale : ancrage#314, ancrage#316, ancrage#315.

Les plans sont venus par ancrage#268, ancrage#277, ancrage#283, ancrage#296 et ancrage#305. Le lot
ne change ni le journal, ni l'API, ni le format des contenus : il n'ajoute aucun seuil au retour
arrière. La `v0.32.0` en porte les quatre premières tranches, la `v0.33.0` la cinquième et les
corrections de la revue finale ; ancrage#315, qui ne touche que les parcours, vient après elle.

## Les décisions

U2-D1 remplace U1-D5 (`docs/conception/lot-u1.md`), U2-D2 amende A1-D9 (`docs/conception/lot-a1.md`)
et U2-D31 amende M16-D6 (`docs/conception/lot-m16.md`).

- **U2-D1. Dans un cours, l'en-tête tient toujours en une ligne.** Elle remplace U1-D5 : ce n'est
  plus l'onglet affiché qui le décide. Le signal `useEnSeance` et ses appels disparaissent. La
  marque sur `body` suit le rendu de l'en-tête du cours : un cours qui charge, introuvable, en
  erreur ou au droit retiré ne la pose pas, et garde l'en-tête de l'application. La ligne porte le
  titre, coupé s'il le faut, la recherche et le lien du compte, qui dit sa langue ; l'en-tête de
  l'application s'efface. L'état calme de l'enregistrement se tait dans tout le cours ; celui qui
  attend la personne reste écrit, sur sa ligne. Le titre du cours devient le titre de niveau 1 de la
  page, à la taille de la ligne : il n'est plus écrit en grand nulle part. U3-D1 l'amende
  (`docs/conception/lot-u3.md`) : un examen ou une fiche ouverts n'ont pas d'en-tête.
- **U2-D2. Dans un cours, l'encart passe sous la barre d'onglets, montre une nouveauté et replie les
  autres.** La barre d'onglets ne bouge donc pas quand il s'ouvre ou se referme, et le titre du
  cours précède le sien. Il porte son titre, la première ligne de la dernière entrée, les autres
  repliées, la phrase de la notice quand elle a changé, et « Verstanden ». Trois lignes restent le
  défaut du composant, que l'accueil garde. Elle amende A1-D9 : dans un cours, une seule ligne est
  en tête. Sur un écran de 360 × 640, le début de l'onglet se voit sous l'encart. Le reste se déplie
  sur place, au lieu du lien que l'issue écrit vers une autre page (écart accepté, ancrage#276).
- **U2-D3. Tant que l'encart est ouvert dans un cours, rien ne déplace la page au montage d'un
  onglet.** Le champ d'une carte à saisir, celui d'un exercice, celui de l'examen et celui de la
  recherche ne prennent pas le focus, et le plan ne défile pas jusqu'à l'étape en cours. Le refermer
  rend le focus au champ, et fait défiler le plan. Cela vaut pour chaque champ qui apparaît tant que
  l'encart est ouvert, celui de la question suivante compris : l'issue ne rend le focus qu'une fois
  l'encart refermé. L'écran du cours sait si l'encart est ouvert, et le dit aux onglets par le
  contexte du cours. U3-D1 l'amende : pendant un examen ouvert, l'encart compte pour fermé, et le
  champ prend le focus.
- **U2-D4. Dans une liste, toute la ligne ouvre.** Dans l'aperçu (chapitres et exercices), le plan
  (les étapes qui ont des cartes), la liste des fiches et les résultats de la recherche, la ligne
  garde un bouton d'ouverture : un signe « › » sans fond, à droite, dont la zone à toucher couvre
  toute la ligne. Il ouvre ce qu'ouvrait le bouton plein, et garde son nom d'avant pour le clavier
  et un lecteur d'écran (« Lernen », « Üben », le mot de la fiche ; dans le plan, « Lernen: » suivi
  du titre). Le signe est une classe neuve : la règle du bouton plein, que d'autres écrans
  emploient, ne bouge pas. Une ligne qui n'ouvre rien (une étape sans carte) n'a ni bouton ni signe.
  Une fiche à remplir dont les saisies ne sont pas encore lues garde son bouton éteint ; son état
  (commencée, rendue), que disait le mot de son bouton, suit sa marque dans la liste. Une fiche
  corrigée ouvre, par sa ligne : neuve, « Bearbeiten » ; entamée, « Weitermachen » ; faite, son
  résultat, « Ergebnis ». Ses autres boutons restent discrets, au-dessus de la zone de la ligne, et
  se touchent seuls. Pour une fiche faite, c'est un écart à la lettre du premier critère, dont le
  bouton plein était « Neu beginnen » : toucher une ligne ne doit pas faire recommencer une fiche
  finie (écart accepté, ancrage#280).
- **U2-D5. Un écran de liste porte au plus un bouton plein, celui de la suite.** Dans le plan, c'est
  l'étape en cours, si elle a des cartes. Dans l'aperçu d'un cours qui a un plan, c'est le chapitre
  que le plan ouvrirait pour l'étape du groupe ouvert (U2-D6) ; sans plan, ou sans groupe ouvert,
  aucun. Dans les fiches, c'est la première fiche à remplir qui n'est pas rendue ; sinon aucun. Dans
  la recherche, aucun. Ce bouton plein est le bouton d'ouverture de sa ligne, écrit avec son mot :
  la ligne n'en porte pas un second. Le compte se fait dans l'onglet, encart des nouveautés refermé.
- **U2-D6. Dans l'aperçu d'un cours qui a un plan, les chapitres se rangent par étape, un groupe
  ouvert.** Le rangement est celui des listes déroulantes (`parEtape`, lot U1) : un chapitre va à la
  première étape qui le cite, quel que soit le genre de l'étape, et ceux qu'aucune ne cite forment
  un dernier groupe. Dans un cours à manuels, chaque section range ses chapitres ainsi : l'ordre des
  étapes y remplace l'ordre du livre, et une étape à cheval sur deux sections a un groupe dans
  chacune. Une section dont aucun chapitre n'est cité reste à plat. Le groupe ouvert est celui de
  l'étape en cours ; si elle ne cite aucun chapitre (une révision sans module), c'est celui de la
  dernière étape ouverte qui en cite ; avant la première étape, aucun. Une fois le plan fini, ce
  groupe reste celui de la dernière étape ouverte, comme dans les listes déroulantes, alors que le
  plan n'a plus d'étape en cours. Les autres groupes sont repliés, et un groupe replié ne rend pas
  ses lignes. L'en-tête d'un groupe dit le titre de l'étape et le compte des cartes de ses
  chapitres, la somme de ses lignes, écrit court (« sûres/total », comme une ligne d'exercice) pour
  qu'un titre courant tienne sur une ligne à 360 px. Le choix des groupes ouverts se garde le temps
  de l'écran du cours, comme les autres états d'onglet : revenir des cartes retrouve le groupe
  ouvert à la main. Il se garde par rang d'étape dans le plan, et non par titre : deux étapes au
  même titre s'ouvrent chacune pour elle, et une étape à cheval sur deux sections s'ouvre et se
  replie dans les deux d'un seul geste.
- **U2-D7. La première tuile de l'aperçu dit l'étape du groupe ouvert.** Une tuile sur toute la
  largeur dit, sous le titre de l'étape, les cartes sûres de ses chapitres sur leur total : le même
  compte que l'en-tête de son groupe et que la tuile du cours, qui suit. Pour une étape à cheval sur
  deux sections, la tuile compte l'étape entière : la somme de ses deux en-têtes. Le plan, lui,
  compte aussi les schémas et les mots de l'étape : les deux chiffres peuvent différer. La tuile ne
  compte donc que les cartes de l'étape, pas ses exercices : un écart de lecture, accepté. Sans
  groupe ouvert, ou si ce total est nul, pas de tuile.
- **U2-D8. Dans le plan, le texte d'une étape a la largeur de la ligne.** Les pastilles passent sous
  le texte, sur une ligne ; la colonne de droite ne garde que le signe d'ouverture. Un titre ne se
  coupe plus par césure : il passe à la ligne entre deux mots, et chaque mot tient dans la largeur.
- **U2-D9. Le plan qui s'ouvre sur l'étape en cours offre le retour en haut.** Quand l'ouverture a
  fait défiler la page, au montage ou quand l'encart des nouveautés se referme (U2-D3), la ligne de
  l'étape en cours porte un bouton discret vers le haut, où est la barre d'onglets. Il fait défiler
  la page et donne le focus à l'onglet choisi de la barre : le clavier repart de là. Sans
  défilement, il n'y est pas. Le critère écrit « un lien » : c'est un bouton, puisqu'il agit dans la
  page sans changer d'adresse, un écart de lecture, accepté.
- **U2-D10. Le bouton de l'écoute est discret.** Il prend la forme des boutons secondaires, pendant
  la séance et à sa fin, où le même bouton est rendu ; son nom et sa place ne changent pas.
- **U2-D11. Une option choisie garde sa police.** Dans le compte, la langue et l'apparence sont
  chacune un groupe de boutons accolés, sur une ligne, à la même police ; l'option choisie se marque
  par son fond et sa bordure, et par `aria-pressed`. La langue de la notice, qui a le même défaut,
  prend la même forme. Les noms des options ne changent pas : une nouveauté déjà publiée les cite,
  dans les deux langues. À 320 px, c'est le remplissage des boutons qui cède, puis le nom d'une
  option passe sur deux lignes dans son bouton ; le groupe reste sur une ligne. L'invitation, dont
  le groupe porte des boutons radio, garde sa forme.
- **U2-D12. La ligne du jour ne laisse aucun mot seul.** Chaque morceau de la ligne, entre deux
  « · », est insécable, par le mécanisme du plan (`.morceau`) : la ligne se coupe à un « · », jamais
  avant le dernier mot. Son texte ne change pas.
- **U2-D13. Sous un doigt, les boutons qui font avancer une question sont dans une barre, au bas de
  l'écran.** Ce sont : la paire d'une carte retournée, dans la séance et les cartes ; les deux
  boutons de l'écoute, qui sont toujours là et changent de nom avec la réponse ; « Prüfen » d'une
  carte ou d'un exercice à saisir ; « Letzten entfernen » et « Prüfen » de l'assemblage d'un mot ;
  le bouton de la suite de chaque question (« Weiter », « Nächste Frage », « Nächstes Wort »),
  pré-test compris ; les deux boutons du bilan d'un texte. La barre est posée autour de ces boutons,
  là où ils étaient dans le document : « Prüfen » reste dans son formulaire, la suite d'une saisie
  dans sa carte. Sur un écran tactile sans souris, que reconnaît la règle qui y cache déjà les
  touches du clavier (M17-D1), elle est fixée au bas de l'écran, sur le fond de la page, d'un bord à
  l'autre ; ses boutons tiennent dans la colonne de la page, au-dessus et à l'écart des marges de
  sécurité de l'appareil ; un bouton seul y prend la largeur, deux se la partagent. Ailleurs, la
  barre n'a pas de boîte : chaque bouton garde sa place, ses touches et son rang dans l'ordre du
  focus. Il en va de même tant que l'encart des nouveautés est ouvert (écart accepté, ancrage#285) :
  la page est retenue en haut, son champ sans le focus (U2-D3), et le début de l'onglet se voit sous
  l'encart (U2-D2) ; l'encart refermé, la barre va au bas de l'écran. Une question ne rend qu'une
  barre à la fois. Restent hors de la barre : une liste de propositions, qui suit sa carte ; « Meine
  Antwort war auch richtig », qui reste dans son verdict ; le signalement et la ligne des touches,
  qui suivent la question dans la page ; les écrans de fin d'une série et du pré-test, qui ne sont
  pas une question ; une fiche, dont l'écran porte plusieurs « Prüfen », et l'examen, dont l'écran
  est celui du lot U3 (U3-D9).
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
  saisie vide. Quand le contenu de la barre change, elle n'écoute pas le doigt pendant 400 ms. Quand
  elle s'en va et que la question reste, « Weiter » puis les propositions de la question suivante,
  sa place n'écoute pas le doigt pendant ce même temps. Les touches du clavier ne sont pas retenues.
  De même, quand U2-D17 vient de déplacer la page, le dessin d'un schéma à toucher n'écoute pas le
  doigt pendant ce temps.
- **U2-D16. Le clavier du téléphone redimensionne la page.** La page déclare
  `interactive-widget=resizes-content`. Là où le navigateur connaît cette déclaration (Chrome et
  Firefox sur Android ; Safari depuis la version 27.3, d'après caniuse au 26/12/2026), la barre se
  tient au-dessus du clavier ouvert ; ce qui amène le champ au-dessus d'elle est le défilement du
  navigateur vers le champ qui a le focus, que borne la marge de défilement de U2-D14. Ailleurs, le
  clavier recouvre la barre : le champ reste visible, et la touche de validation du clavier vérifie
  la saisie, comme Entrée. Chaque champ d'une réponse à saisir nomme cette touche (`enterkeyhint`) :
  une carte, un exercice, une tâche de fiche, l'examen ; sauf une réponse longue, où elle va à la
  ligne. Dans une fiche à remplir et dans des trous à taper, elle passe au champ suivant de la tâche,
  puis à la suite : l'étape suivante, ou la vérification. Aucun script ne suit le clavier.
- **U2-D17. Une question se tient entre le haut de l'écran et la barre.** Le bloc d'une question est
  tout ce qu'elle rend, sauf sa barre, le signalement et la ligne des touches : sa marque, sa carte
  entière, ses propositions ou ses briques et leur légende, son verdict, son aide. Sur un écran
  tactile, quand la question arrive, quand sa carte se retourne, quand son verdict paraît et quand
  l'encart des nouveautés se referme, si ce bloc dépasse sous la barre ou sous l'écran, la page
  défile juste assez pour qu'il tienne ; s'il est plus haut que la place, son haut vient en haut de
  l'écran, sous la marge de défilement du haut de la page. S'il tient déjà, la page ne bouge pas. Si
  le haut d'un bloc est déjà sorti par le haut, parce que la personne a défilé pour lire sa fin ou
  que la page a suivi le verdict de la question d'avant, la page n'y revient qu'à l'arrivée d'une
  question, que le bloc tienne ou non : au retournement et au verdict, elle reste où elle est. Une
  question de schéma fait exception au verdict : il paraît à la fin du bloc, sous le dessin, et la
  page va jusqu'à lui, le haut du dessin dût-il sortir de l'écran ; le même repère reposé aussitôt
  est une question qui arrive. La page suit encore le bloc pendant 400 ms : ce qui se charge après
  coup au-dessus de lui le pousse de quelques pixels. C'est la page qui défile, comme pour le plan :
  jamais `scrollIntoView` ni `focus()`, et jamais sous l'encart des nouveautés (U2-D3). Un texte à
  lire n'est pas un bloc : ses propositions suivent le texte, comme avant.
- **U2-D18. Une question de schéma tient dans l'écran.** Sur un écran tactile, la carte du dessin
  perd ses marges hautes dans les deux exercices, et en « Benennen » les noms se rangent sur deux
  colonnes ; le troisième de trois prend sa ligne entière. Si le bloc dépasse encore la place de la
  question (U2-D17 : entre la marge du haut et la barre encore gardée), lue à son arrivée, le dessin
  rétrécit de ce qui dépasse. En « Benennen », où les repères se lisent, jamais sous les trois
  quarts de sa taille : un repère garde les trois quarts de la sienne. En « Zeigen », où ils se
  touchent, jamais sous les neuf dixièmes. Cette taille est fixée à l'arrivée, et ne change pas
  avant la question suivante, verdict compris. À 360 × 640, à la première question comme aux
  suivantes, dans l'onglet comme dans la séance, la question et ses réponses se voient avec le
  dessin, sans défiler. Un schéma qui ne tient pas même ainsi montre son haut à l'arrivée (U2-D17).
  Mesuré sur le cours de l'instance, sans rien en citer : sur son schéma le plus haut, 2 questions
  sur 315 tirées finissent 22 px sous l'écran, le dessin à ses trois quarts (écart accepté,
  ancrage#295).
- **U2-D19. Ce qui se touche fait 44 px de haut.** Sept cibles reçoivent une hauteur minimale de
  44 px, avec ou sans écran tactile : un onglet, une liste déroulante d'un cours, le libellé d'une
  case à cocher d'un cours, un bouton plein (`.primary`, dont « Prüfung starten » et le « Prüfen »
  de l'assemblage), une brique à choisir, le lien qui conteste une réponse refusée, et le lien du
  compte hors d'un cours. Une brique à choisir fait aussi 44 px de large au moins ; une brique posée
  dans le mot n'est pas une cible, et garde sa taille. Le libellé d'un bouton radio fait déjà 44 px,
  et les boutons d'une barre de réponse 48 sous un doigt (U2-D13) : un parcours les mesure, et le
  lot n'y touche pas. Dans un cours, le lien du compte, celui de la recherche et le retour aux cours
  gardent leurs 32 px à l'écran et leur surface de 44 px, posée au lot U1 : le lot ne la change pas,
  un parcours la mesure là où le doigt se pose, au bord d'une cible de 44 px centrée sur le lien. Le
  premier critère écrit « font au moins 44 px de haut » : tenir ces trois liens pour conformes par
  leur surface est un écart de lecture, accepté. L'en-tête d'un cours grandit des 5 px de sa
  barre d'onglets, et de rien d'autre. Le lien qui conteste reste à 8 px au moins du bouton de la
  suite, sous un doigt comme sans écran tactile. Restent sous 44 px, hors du critère : un repère à
  toucher sur un schéma, une pastille et un trou d'une fiche (40 px environ), et les liens écrits
  comme des boutons dans une phrase.
- **U2-D20. Le texte d'un champ fait 16 px.** Une liste déroulante d'un cours passe de 0,92 à 1 rem,
  celles d'une fiche comprises. Les autres champs le faisaient déjà : un parcours le garde, qui lit
  la taille de chaque champ et de chaque liste des écrans qu'il visite.
- **U2-D21. La correction automatique est coupée là où l'on tape une réponse, et dans la
  recherche.** Six champs : la saisie d'une carte, celle d'un exercice, un trou d'une fiche, une
  réponse d'une fiche à remplir, courte ou longue, la saisie de l'examen, la recherche. Un seul lieu
  du code écrit cet état, avec l'orthographe coupée, et il l'écrit par la voie de l'attribut : écrit
  en propriété, « off » est une chaîne non vide, que le navigateur lit vraie. C'est l'état lu dans
  le navigateur qui fait foi. Les majuscules automatiques ne changent nulle part : elles restent
  coupées là où elles le sont, et une réponse d'une fiche, où l'on écrit une phrase, garde les
  siennes. Le nom affiché d'un compte et les champs de l'administration ne sont pas des réponses :
  ils ne changent pas.
- **U2-D22. Un compteur fait 14 px, et aucun texte ne descend sous 12 px.** Les compteurs d'une
  séance et d'une série, la ligne de l'examen à venir, et dans l'aperçu les nombres d'un chapitre,
  d'une ligne d'exercice et de l'en-tête d'un groupe passent à 0,875 rem. Les trois lignes de
  l'aperçu reçoivent pour cela une classe à elles : la règle `.meta` sert aussi au plan, aux fiches,
  à la recherche et à la boîte d'une carte, qui ne changent pas. Le genre d'une carte et les jours
  du calendrier de la progression passent à 0,75 rem : avec le numéro d'un repère (U2-D23),
  c'étaient les trois seules tailles de la feuille sous 12 px, et un test qui lit la feuille garde
  qu'il n'en revient pas. Les tailles restent en `rem` : elles suivent le texte agrandi du
  téléphone. Les autres textes de 12 à 13,6 px (les dates du plan, les pastilles, une légende) ne
  changent pas : le critère ne les nomme pas, et le plan est serré à 360 px.
- **U2-D23. Le numéro d'un repère grandit avec son repère.** Le rayon d'un repère passe de 10 à
  11 unités de son dessin, et son numéro de 10 à 14. C'est dans une carte que le dessin est le plus
  étroit : 278 px à 360 px de large, dans une question, la séance et l'examen. Un dessin large de
  320 unités y est rendu à 0,87 de sa taille, et le numéro passe de 8,7 à 12,2 px. C'est le cas de
  l'exemple, et de neuf schémas sur dix du cours de l'instance. Dans la vue d'étude, où le dessin
  fait 328 px et où le numéro renvoie à la légende, il passe de 10,3 à 14,4 px. Deux cas restent
  sous 12 px, dans une carte : un dessin plus large que 320 unités (11,4 px à 340), et un dessin
  rétréci pour tenir dans l'écran (U2-D18), où le numéro fait 11 px aux neuf dixièmes et 9,1 px aux
  trois quarts. Le repère demandé s'y reconnaît à sa couleur. C'est un écart à la lettre du
  cinquième critère (« aucun texte utile ne descend sous 12 px »), accepté (ancrage#301) avec un
  troisième cas : sur un écran plus étroit que 360 px, le numéro fait 10,4 px dans toute question
  (U2-D32). Un numéro à deux chiffres tient dans son repère de 11 unités : un parcours le mesure. Le
  format admet deux points à 19 unités l'un de l'autre, et ce seuil ne change pas dans ce lot : le
  relever ferait refuser un cours en place. Deux repères de 11 unités se recouvrent à moins de 22.
  Mesuré sur le cours de l'instance, sans rien en citer : c'était le cas sur un schéma des 213, et
  sur deux à 12 unités ; une PR de contenu a écarté ces repères, au dépôt de données
  (EdouardZemb/ancrage-donnees#330). Rien ne garde ensuite cet écart : c'est une limite du lot.
- **U2-D24. Le bord de la barre d'onglets dit qu'elle continue.** Tant que des onglets sont hors de
  vue d'un côté, la barre s'estompe de ce côté, sur 24 px : le dernier onglet visible s'y fond. Le
  côté où rien ne manque reste net. L'état se lit sur la barre quand elle défile, quand sa taille
  change, quand le cours change d'onglets et quand les polices sont arrivées ; il s'écrit sur elle,
  et la feuille de style en fait un masque. L'onglet choisi n'entre pas dans un bord estompé :
  ramené dans la barre, il s'arrête à 24 px du côté où des onglets restent, et au bord même du côté
  où il n'en reste pas. Il y revient quand la barre change de taille (un téléphone tourné) et quand
  les polices sont arrivées. Pendant qu'un onglet a le focus du clavier, la barre n'estompe rien, et
  cet onglet est ramené comme l'onglet choisi — un navigateur le laisse rogné s'il est en partie
  visible : l'anneau du focus se voit entier. Une barre qui tient entière n'a aucun bord estompé. Dès
  1 000 px de large, où une souris ne la fait pas défiler, la barre d'un cours aux douze onglets passe
  à la ligne dans sa colonne de 760 px au lieu de déborder (30/12/2026).
- **U2-D25. La confirmation d'un examen compte ce qui manque.** Avant de rendre, la confirmation dit
  le nombre de questions sans réponse, et qu'elles comptent comme fausses ; sans question en
  attente, elle garde sa phrase. Une question, le singulier. Le nombre est celui des questions de
  l'examen moins celui des réponses données : la liste des réponses est courte tant que la dernière
  question n'est pas atteinte, et pleine après un rechargement. Son bouton pour continuer prend un
  mot à lui, « Prüfung fortsetzen », « Continuer l’examen », et non celui du passage à la question
  suivante. La confirmation passe déjà à la ligne quand elle ne tient pas : à 360 px de large, ses
  deux boutons gardent 44 px de haut et ne sortent pas de l'écran. Depuis U3-D5, c'est la liste des
  questions qui porte ce compte, et une ligne ramène à l'examen.
- **U2-D26. Un nom cité par l'encart est dans la langue de l'écran qui le porte.** Les lignes des
  nouveautés et la phrase de la notice citent des noms entre guillemets. Au rendu, un nom qui est un
  texte de l'interface d'un cours (`TEXTES_COURS`) est donné dans la langue du cours ; un nom qui
  est un texte de l'application (`textes`) est donné dans la langue de la personne. Dans un cours,
  l'encart est écrit dans la langue du cours : seuls les noms de l'application changent, ceux du
  lien du compte et de la page de confidentialité. À l'accueil, il est écrit dans la langue de la
  personne : un nom d'un cours prend la langue de ses cours quand ils ont tous la même ; quand ils
  en ont deux, il est donné dans les deux, celle de la ligne d'abord, l'autre entre parenthèses ;
  sans cours, rien ne change. La ligne garde ses guillemets et le reste de son texte. Le texte des
  entrées ne change pas : une entrée publiée ne se retouche pas, et le remplacement se fait au
  rendu. Un nom se rend par la clé de son texte. Quand plusieurs clés d'un dictionnaire portent le
  même texte et se traduisent autrement, une table écrite à la main dit la clé : c'est le cas de
  « Weiter », que la descente, une carte et une question portent, et de « Continuer ». Un test lit
  chaque nom cité par chaque entrée, dans les deux langues : il est dans cette table, ou toutes les
  clés qui portent son texte ont la même traduction, ou il est l'un des quatre autres (deux boutons
  de l'écran verrouillé, deux exemples de prononciation), listés ; aucun n'est dans les deux
  dictionnaires. Une entrée à venir qui cite un nom inconnu ou ambigu fait échouer ce test ; un
  libellé renommé, que cite une entrée publiée, rejoint la liste des autres. La liste de toutes les
  nouveautés, repliée dans le compte, n'est pas l'encart : elle garde la langue de la personne, un
  écart de lecture, accepté.
- **U2-D27. Le choix de la langue dit qu'un cours garde la sienne.** Dans le compte, sous les
  boutons du choix, sur sa propre ligne, une phrase : « Ein Kurs bleibt in seiner eigenen
  Sprache. », « Un cours garde sa propre langue. »
- **U2-D28. La fin de la séance dit les jours de suite.** Sous le titre des trois écrans de fin de
  « Heute » (la séance arrêtée, une série faite, la portion du jour faite), une ligne dit le nombre
  de jours de suite, compté comme dans l'aperçu et la progression, jours libres compris, avec les
  textes de la progression, au singulier pour un jour. À zéro, la ligne est absente : la portion
  peut être faite sans réponse aujourd'hui ni hier. La fin de l'écoute, qui a son écran, ne change
  pas.
- **U2-D29. La fin d'une séance faite dans la page invite à installer, dans le navigateur
  seulement.** Tout en bas de l'écran de la séance arrêtée et de celui d'une série faite, une ligne
  propose de poser l'application sur l'écran d'accueil. Ces deux écrans demandent une réponse donnée
  dans la page : leur état est en mémoire, et un rechargement les efface. L'écran de la portion
  faite, lui, paraît dès l'ouverture : il ne porte pas l'invitation, ni la fin de l'écoute, ni
  l'écran où il n'y a rien à faire. La ligne ne paraît ni dans l'application installée (affichage
  `standalone`, ou `navigator.standalone` vrai), ni une fois refermée sur cet appareil. Là où le
  navigateur a offert de lancer l'installation (`beforeinstallprompt`, écouté dès l'évaluation de
  `main.tsx`, avant le chargement), un bouton la lance ; la ligne se retire après la réponse, quelle
  qu'elle soit, et l'appareil s'en souvient, comme à l'évènement `appinstalled`. Ailleurs, la ligne
  dit le geste : sur un iPhone ou un iPad, le bouton de partage puis l'ajout à l'écran d'accueil ;
  sinon, le menu du navigateur, s'il l'offre, la phrase restant vraie là où il n'offre rien. Un
  bouton la referme, de 44 px. L'installation est une affaire de l'application : ses textes sont
  dans `textes`, dans la langue de la personne, comme le lien du compte dans un cours.
- **U2-D30. L'appareil garde que l'invitation a été refermée, et la notice le dit.** Une clé du
  `localStorage`, `ancrage.installation`, sans identifiant de personne : elle vaut pour l'appareil,
  et reste après la déconnexion, le changement de personne et la suppression du compte, comme le
  code de l'appareil. L'apparence, autre choix de l'appareil, s'efface à la déconnexion ; cette clé
  reste, parce que le critère veut que la ligne ne revienne pas sur l'appareil. Elle ne dit rien de
  la personne. La notice l'ajoute aux deux phrases qui disent ce qui reste, dans les deux langues.
  `NOTICE_VERSION` ne recule jamais, et deux textes n'ont jamais la même : la version d'avant
  portait déjà le jour de la fusion, le 28/12/2026, et celle-ci prend le lendemain, que l'entrée 8
  des nouveautés annonce par son champ `notice`.
- **U2-D31. La fin d'une séance propose la suite.** Sur l'écran de la séance arrêtée, sur celui
  d'une série faite et sur celui de la portion faite, « Heute » nomme la fiche de la semaine, si
  elle est à remplir, et mène aux fiches par un bouton. La fiche de la semaine est la plus récente
  du cours, la première de la liste des fiches (lecture du critère confirmée le 28/12/2026), parmi
  celles des étapes déjà ouvertes depuis ancrage#484, pour la liste comme pour la fin ; elle
  est à remplir au sens de U2-D5, et une même fonction du domaine, `premiereARemplir`, le dit pour
  la liste et pour la fin de la séance. Une fiche plus ancienne restée à remplir garde le bouton
  plein de la liste, mais la fin d'une séance ne la propose pas : elle mène alors au plan, si le
  cours en a un. Sans fiche de la semaine à remplir ni plan, et tant que les saisies ne sont pas
  lues, l'écran reste comme avant. Le bouton de la suite est plein quand l'écran n'en a pas
  d'autre : à côté de la série suivante, ou quand l'écran offre un pré-test, il est discret ; sur
  l'écran de la portion faite, c'est le bouton pour continuer qui le devient. L'écran sans rien à
  faire n'est pas une fin de séance : il garde son bouton vers l'aperçu. Le journal ne se relit,
  pour savoir si la fiche est à remplir, que sur un écran de fin : le test
  `le_journal_ne_se_relit_pour_la_suite_qu_une_fois_la_serie_finie` (`HeuteSuiteCout.test.tsx`) le
  garde par un espion. La décision amende M16-D6 (`docs/conception/lot-m16.md`) : la journée finie
  ne renvoie toujours pas à l'aperçu, mais elle propose la fiche ou le plan.
- **U2-D32. Une mesure du lot se fait sur trois écrans.** Les parcours qui mesurent une mise en page
  (la confirmation d'un examen, l'invitation à installer, le bord de la barre d'onglets, les textes
  lisibles, les repères, les zones de 44 px, la question qui se place, le schéma dans l'écran)
  tournent à 360 × 640 en allemand, puis à 320 × 568 en allemand et en français. Aucune des deux
  langues n'est la plus longue partout : le français l'est le plus souvent, l'allemand dans l'onglet
  des cartes. Les trois écrans sont `ECRANS_DE_MESURE` (`e2e/mise-a-jour/compte-neuf.ts`), et
  `pourChaqueEcran` y déclare les tests d'un parcours. Trois autres parcours refont leur largeur à
  320 px dans leur propre montage : l'aperçu d'un grand cours, à 320 × 740 dans les deux langues ;
  les noms de l'encart, en français aux deux largeurs ; la barre de réponse, qui avait déjà deux
  langues et deux tailles, et dont le clavier ouvert se mesure maintenant aux deux. Quatre mesures
  changent à 320 px, et le parcours le dit là où il les prend. Le numéro d'un repère y fait 10,4 px
  dans toute question, quelle que soit la langue : c'est le troisième cas de l'écart de U2-D23, que
  le parcours mesure au lieu de le calculer ; la vue d'étude garde ses 12 px. Un bord net de la
  barre d'onglets s'y lit au demi-pixel près ; un bord estompé, au pixel. La case à cocher de
  l'onglet des cartes y passe sous la liste des sens, sur une troisième ligne, dans l'écran. Et
  l'aperçu d'un cours de cinquante chapitres y dépasse de peu ses quatre écrans : 2 971 px en
  allemand et 3 046 px en français, pour 2 960, parce que les compteurs d'un chapitre et les lignes
  d'exercice s'y replient plus tôt. C'est un écart, accepté (ancrage#315) ; le parcours garde qu'il
  ne grandisse pas (4,2 écrans au plus). Le parcours des champs sans correction ne se refait pas :
  une propriété d'un champ et la taille de sa police ne dépendent ni de la langue ni de la largeur.

## Les écarts acceptés

Dix points s'écartent de la lettre de l'issue. Chacun a été déclaré dans une PR et accepté par le
propriétaire de l'instance, à la date dite.

- Le reste des nouveautés se déplie sur place, sous la première, au lieu d'un lien vers une autre
  page (U2-D2, ancrage#276, 27/12/2026).
- La ligne d'une fiche faite ouvre son résultat, et le bouton qui la recommence devient discret
  (U2-D4, ancrage#280, 27/12/2026).
- Tant que l'encart des nouveautés n'est pas refermé, les boutons d'une question restent à leur
  place dans la page : à 360 × 640, l'encart, le début de l'onglet et une barre fixée ne tiennent
  pas ensemble (U2-D13, ancrage#285, 27/12/2026).
- Sur le schéma le plus haut du cours de l'instance, 2 questions à nommer sur 315 tirées finissent
  22 px sous l'écran à 360 × 640, le dessin à ses trois quarts (U2-D18, ancrage#295, 27/12/2026).
- Dans une question, le numéro d'un repère reste sous 12 px sur un dessin plus large que 320 unités,
  sur un dessin rétréci pour tenir dans l'écran et sur un écran plus étroit que 360 px (U2-D23,
  ancrage#301, 27/12/2026).
- Dans un cours, le lien du compte, celui de la recherche et le retour aux cours font 32 px à l'œil
  et 44 px au doigt (U2-D19, 27/12/2026).
- À 320 px de large, l'aperçu d'un cours de cinquante chapitres dépasse de peu quatre écrans de
  740 px de haut (U2-D32, ancrage#315, 28/12/2026).
- Le retour en haut du plan est un bouton, pas un lien (U2-D9, 28/12/2026).
- La première tuile de l'aperçu ne compte que les cartes de l'étape, pas ses exercices (U2-D7,
  28/12/2026).
- Dans le compte, la liste des nouveautés garde les noms dans la langue de la personne ; seul
  l'encart les donne dans celle du cours (U2-D26, 28/12/2026).

Une lecture a été confirmée le 28/12/2026, sans écart : la « fiche de la semaine » que propose la
fin d'une séance est la fiche la plus récente du cours (U2-D31).

## Ce qui a été mesuré

- **La barre d'onglets**, à 360 × 740, interface en français, sur les douze onglets d'un cours : à
  84 px du haut sur chacun, quand elle était à 84 px sur six et à 240 px sur les six autres ;
  l'en-tête fait 32 px.
- **L'encart des nouveautés**, à 360 × 640, interface en français, sur un compte qui n'a refermé
  aucune entrée : il va de 136 à 521 px, et le début de l'onglet est à 533 px ; il allait de 40 à
  689 px, la barre d'onglets à 745 px.
- **L'aperçu d'un cours de cinquante chapitres et vingt étapes**, inventé, à 360 × 740 : vingt
  en-têtes de 44 px, un groupe ouvert, quatre écrans au plus (2 960 px) ; à 320 px de large,
  2 971 px en allemand et 3 046 px en français.
- **Les questions de schéma**, sur une copie du cours de l'instance, sans rien en citer :
  315 questions tirées à 360 × 640, dont 2 finissent 22 px sous l'écran.
- **Les cibles et les textes** : le premier lien mesuré faisait 36 px, la première liste 14,72 px,
  le compteur de la séance 12,8 px ; les parcours gardent 44 px, 16 px et 14 px.
- **Les parcours** : treize fichiers de plus dans `e2e:mise-a-jour`, qui joue 58 tests en près de
  cinq minutes. Ceux qui mesurent une mise en page tournent sur trois écrans (U2-D32).
- **Les mutants**, écrits à la main dans les écrans, que Stryker ne mute pas : chaque PR dit les
  siens, de cinq à quarante-six, tous tués avant la fusion.

## Les limites

- La fiche et l'examen restent hors de la barre de réponse : U3-D9 (`docs/conception/lot-u3.md`)
  l'a tranché.
- L'application installée et un iPhone n'ont pas de parcours de bout en bout : l'invitation qui s'y
  tait, le geste du partage et le clavier s'y lisent à l'essai. La phrase du partage ne nomme aucun
  navigateur : depuis iOS 16.4, les autres que Safari offrent aussi ce geste.
- La fin de l'écoute et celle d'un pré-test ne proposent pas la suite. Le bouton de la suite ouvre
  l'onglet des fiches tel qu'il a été laissé, et une fiche de la semaine jamais ouverte est proposée
  à chaque fin de séance.
- Rien ne garde, dans le format, deux points d'un schéma à moins de 22 unités l'un de l'autre
  (U2-D23).
- La taille d'un dessin rétréci ne se recalcule pas quand l'encart des nouveautés se referme.
- À 320 px de large, en français, la ligne des compteurs d'un chapitre de l'aperçu qui porte un
  bouton laisse un « · » seul sur une ligne.
- Pendant l'écoute, le bouton qui arrête la séance reste plein.
- Le parcours de la suite d'une séance ne tourne qu'en français, et celui de la descente qu'à
  360 × 640.
- Le temps d'ouverture de l'onglet de la progression sur un téléphone lent n'a pas été repris : il
  était hors du lot.

## L'essai

Le propriétaire de l'instance a reçu, pour le staging, la liste de ce qu'il fallait regarder au
téléphone, et a répondu : pour les tranches 2 à 4 le 27/12/2026, réponse notée dans l'issue du lot,
puis, le 28/12/2026, pour les jours de suite, l'invitation à installer, la confirmation d'un examen
et la suite proposée en fin de séance. La tranche 1 n'a pas de réponse à elle : elle est en prod
depuis la `v0.32.0`, un parcours garde la place de la barre d'onglets, et la session a vu l'encart
sous cette barre, une nouveauté en tête et les autres repliées.

Il a confié le reste à la session, qui l'a vu le 28/12/2026 sur le staging, à la révision 77c9030,
dans un navigateur de bureau, sur un compte à l'interface en français :

- à l'accueil, l'encart est en français, et un nom d'un cours y est donné dans les deux langues des
  cours du compte ; dans un cours en allemand, il est en allemand, sous la barre d'onglets, et seuls
  le nom du compte et celui de la page de confidentialité y sont en français, comme sur l'écran ;
- dans le compte, la phrase est sous les deux boutons de la langue, sur sa ligne ;
- à la fin d'une séance arrêtée, l'invitation est le dernier élément de l'écran, avec le bouton que
  le navigateur permet et un bouton de 44 px qui la referme ; refermée, la clé de l'appareil est
  posée, et la fin de la série suivante ne l'a plus.

L'application installée n'a pas pu se voir ainsi. À l'atelier, sur l'application construite, une
page à qui l'on donne le signal de l'installation (l'affichage `standalone`, puis la propriété
propre à Safari) finit sa séance sans invitation, aux trois écrans de mesure ; sans ce signal, la
même fin invite. Sur un vrai téléphone, cela reste à voir.
