# Format des contenus

Le code fait foi : `src/domaine/contenu/schemas.ts`, `analyse.ts` et `acces-cours.ts`. Ce
document le décrit ; un écart est un bug à corriger dans la même PR.

L'ADR-0003 fixe les principes (fichiers dans le dépôt, identifiants explicites, statuts). Ce
document fixe la forme exacte des fichiers du format 1. Un changement de format passe par un
nouveau numéro de format et un script de migration.

## Règles générales

- **Écriture des valeurs** : les textes sont toujours entre guillemets doubles, et la validation
  refuse tout texte écrit autrement : sans guillemets, entre guillemets simples, en bloc `|` ou
  `>`. Sans guillemets, un `#` ouvre un commentaire et coupe le texte sans qu'aucune erreur ne
  soit levée.
  - Cela vaut pour les valeurs seulement : une clé s'écrit comme on veut.
  - Les nombres (`format`, `numero`, `x`, `y`) ne sont pas entre guillemets. Un nombre là où un
    texte est attendu est refusé, et un texte là où un nombre est attendu aussi.
  - Les booléens (`vrai` d'une affirmation) s'écrivent `true` ou `false`, sans guillemets : entre
    guillemets, c'est un texte, et il est refusé.
- **Listes de textes** : en style bloc, un élément par ligne, chacun entre guillemets doubles. Le
  style entre crochets est lu aussi, avec les mêmes guillemets.

  ```yaml
  reponses:
    - "Rezept"
    - "Rezepte"
  ```

- **Clés** : toute clé inconnue est refusée.
- **Chemins** : un chemin cité dans un fichier est relatif au dossier de ce fichier.
- **Identifiants** : 8 caractères en base 32 de Crockford, en minuscules
  (`0123456789abcdefghjkmnpqrstvwxyz`), tirés au hasard par `corepack pnpm contenus:id`, jamais
  dérivés du texte. Chaque identifiant est unique dans tout le dossier de contenu.
- **Messages d'erreur** : ils disent le fichier et, quand il existe, le lieu (le chemin de la clé,
  ou la ligne). Ils ne citent jamais un texte du cours.

## Disposition

Un **dossier de contenu** porte les cours d'une instance et les valeurs de sa notice. Il y en a deux
(S1-D2, ADR-0011), dont un seul dans ce dépôt :

- `contenu/` du dépôt de données, `ancrage-donnees`, privé : le contenu de l'instance, le vrai cours.
  Il n'entre jamais dans l'image, ni dans ce dépôt. La chaîne de déploiement en extrait un instantané
  du commit de données et le monte en lecture seule sur `/contenu` (`ANCRAGE_CONTENUS`) ;
  `VERIFIER_CONTENU` (`node dist/serveur/cli.js verifier-contenu`) le vérifie avant chaque
  déploiement ;
- `exemple-contenu/`, le cours d'exemple, inventé (S1-D11). L'image le porte
  (`ANCRAGE_EXEMPLE_CONTENU`), et le serveur le sert hors de la prod quand aucun contenu n'est
  monté. La prod ne le sert jamais : sans contenu monté, elle refuse de démarrer.

Les instantanés de référence du contenu de l'instance sont dans `references/` du dépôt de données
(voir « Commandes »). Les deux dossiers suivent les mêmes règles. Celui de l'exemple :

```
exemple-contenu/
  ids.lock
  notice.yaml                    # les valeurs de la notice de confidentialité (voir « notice.yaml »)
  ponts.yaml                     # facultatif : les ponts entre les cours (voir « ponts.yaml »)
  kueche/
    cours.yaml
    cartes/01-geraete.yaml, 02-zutaten.yaml, 03-zubereitung.yaml
    morphologie.yaml
    schemas/herd.yaml, herd.svg, messer.yaml, messer.svg
    rezepte.yaml
    grammatik.yaml
    feuilles/blatt-01.yaml …     # une feuille par Unit (voir « Module feuille »)
    examen.yaml
    sons/<clé>.mp3 …             # un son par texte dit (voir « Les sons »)
```

Un cours est un dossier de premier niveau du dossier de contenu. Les règles de présence des
fichiers sont strictes :
- un dossier de premier niveau sans `cours.yaml` est une erreur. Aucun autre document ne vit donc
  dans le dossier de contenu : ni notes, ni brouillons ;
- à sa racine, aucun fichier n'est admis en dehors de `ids.lock` et de `notice.yaml`, tous deux
  obligatoires, de `ponts.yaml`, facultatif, et d'un `README.md`, qui est ignoré. Un dossier qui ne porte que ce `README.md`
  compte comme vide : le serveur le traite comme un contenu absent (S1-D3) ;
- dans un cours, tout fichier doit être référencé, par `cours.yaml` ou par un module (un SVG l'est
  par le `dessin` de son schéma ou d'une étape d'explication), hors des sons de `sons/`, que rien ne cite (« Les sons »). Un module
  cité deux fois, ou introuvable, est une erreur.

## `cours.yaml`

```yaml
format: 1
id: "<id>"
titre: "Küchenwörter (Beispielkurs)"
langue: "de"
langue_apprise: "fr"       # facultative : voir « Un cours de langue »
types_de_carte:            # l'ordre est conservé
  k: "Küchengerät"
  z: "Zutat"
  # … d'autres entrées
leitner:                   # obligatoire : voir « Réglages de Leitner »
  intervalles: [0, 1, 2, 4, 8, 16]
  nouvelles_par_seance: 15
memoire:                   # facultative : voir « Réglage de la mémoire »
  algorithme: "fsrs"
  retention: 0.9
planning:                  # facultative : voir « Le planning »
  etapes:
    - titre: "Woche 1"
      semaine: 1
      modules: ["<identifiant d'un module>"]
manuels:                   # facultative : voir « Les manuels »
  - id: "<id>"
    titre: "Beispielbuch Küche"
pose_des_cartes: "ecrite"  # facultative : voir « La pose des cartes »
rebelles:                  # facultative : voir « Les éléments rebelles »
  fautes: 4                # défaut : 5
derogation_diffusion:      # facultative : voir « Dérogation de diffusion »
  motif: "<pourquoi>"
  date: "2026-10-16"
public: "Wer in der Schweiz kochen lernt"   # facultative : voir « Les notions »
acquis: ["Teig", "Sahne"]  # facultative : voir « Les notions »
modules:                   # dans l'ordre du cours (celui de l'affichage, hors « Les manuels »)
  - "cartes/01-geraete.yaml"
  # … les autres modules de cartes, puis :
  - "morphologie.yaml"
  - "schemas/herd.yaml"    # … les autres schémas
  - "rezepte.yaml"
  - "grammatik.yaml"
  - "feuilles/blatt-01.yaml"  # … une feuille par Unit
  - "examen.yaml"
```

**La langue.** `langue` est la langue du cours, et celle de son interface : ses onglets, ses
boutons, la séance du jour, les cartes, l'examen, les progrès, et les formats qui en dépendent (les
dates, la note). L'interface a deux langues, `de` et `fr` (depuis la `v0.24.0`) ; toute autre valeur
est acceptée par le format, et le cours s'affiche alors avec l'interface allemande. Les textes du
cours (titres, cartes, consignes) ne sont jamais traduits : ils sont ceux du contenu. Le reste de
l'application suit la langue que la personne a choisie dans son compte.

**Un module par type.** Un cours a au plus un module de chacun des types `morphologie`,
`exercices` et `examen` : le client en tire un onglet chacun. Le deuxième, dans
l'ordre de `modules`, est une erreur (`Au plus un module « <type> » par cours`). Les modules de
cartes (un par chapitre), de schémas, de textes annotés (depuis la version qui suit la `v0.37.0`) et
les feuilles (une par Unit) sont aussi nombreux qu'on veut.

### Un cours de langue

`langue_apprise` (lots LG1 et LG2), facultative, vaut `de`, `en` ou `fr`. `langue`, celle de l'interface, vaut alors
`de` ou `fr`, et en diffère :
le recto d'une carte est une phrase ou un mot de la langue apprise, le verso sa traduction. Avec elle :
- une carte se demande dans les deux sens même si son recto finit par « ? », ou s'il se lit dans son
  verso (« Pizza », « une pizza »). Un type `q` ou `g`, ou un recto qui porte « – », garde un seul sens ;
- une phrase se compare sans sa ponctuation, sauf entre deux chiffres (« 14.30 » vaut « 14:30 »), « ß » valant « ss » et « œ » « oe »
  (`src/domaine/cartes/phrases.ts`). Une virgule ne sépare plus deux réponses : seule une barre oblique
  entre deux espaces le fait. Une parenthèse peut se taire, sans être une réponse à elle seule.
  `reponses` s'ajoute au recto ;
- une question et l'affirmation qui a les mêmes mots ne partagent pas leurs réponses : le verso garde
  son « ? » ;
- la saisie tolère un accent oublié, jamais un accent de trop ou un autre accent (sauf celui d'une capitale
  française que le cours écrit nue), et une lettre fausse au milieu d'un mot de
  cinq lettres ou plus, ni au début, ni dans les trois dernières (quatre en français et en anglais), ni dans un article,
  un possessif, un pronom ou un nombre ; sinon, l'écran nomme le mot en cause. La Prüfung ne tolère
  rien (`src/domaine/cartes/saisie-phrase.ts`) ;
- en anglais, une forme contractée vaut sa forme longue (« I'm » et « I am ») ; après un pronom, « 's » vaut « is »
  ou « has », et « 'd », « had » ou « would » (`src/domaine/cartes/contractions.ts`). Une apostrophe oubliée se tolère, sauf
  si le mot nu en est un autre (« its », « were ») ; de trop, c'est une faute. Après un nom, « 's » reste tel quel, et
  une graphie britannique ou américaine de plus s'écrit dans `reponses` ;
- les libellés nomment les deux langues (« Français → allemand ») ;
- un texte annoté qui commence par « — » est un dialogue : chaque « — » entre deux espaces ouvre une
  ligne.

Deux cours inventés, `e2e/exemple-langue/` et `e2e/exemple-anglais/`, portent la clé pour les tests ; l'image ne
les porte pas.

**Un cours monté ne reçoit cette clé qu'à partir de la version qui suit la première étiquette posée
après la `v0.34.0`**, ni sa valeur `en` qu'à partir de celle qui suit la première étiquette posée après la
`v0.36.0` : le manifeste est strict, et l'image précédente la refuserait (invariant 8).

### Réglages de Leitner

La clé `leitner` règle la méthode des boîtes : le code ne fixe plus ces valeurs. Pour un cours en
`fsrs` (voir « Réglage de la mémoire »), `leitner.intervalles` n'est pas lu, mais reste obligatoire :
c'est ce qui permet le retour à Leitner. Pour un cours en `par-chapitre`, il est lu pour tout ce qui
n'est pas un chapitre de `chapitres` (mots, points, exercices, fiches, autres modules de cartes). `nouvelles_par_seance` vaut pour les deux algorithmes. Elle est obligatoire, ses deux clés aussi, et toute autre clé est
refusée.

- `intervalles` : exactement 6 entiers, un par boîte de 0 à 5. Ce sont des nombres de jours : une
  réponse juste monte la carte d'une boîte, à revoir après l'intervalle de sa nouvelle boîte.
  Aucun n'est plus petit que le précédent : deux intervalles égaux sont permis. Le premier, celui
  de la boîte 0 (les cartes neuves), vaut 0. Il n'est jamais lu : une réponse juste mène au moins
  en boîte 1, et une carte neuve n'est jamais due, elle entre dans une séance parmi les
  `nouvelles_par_seance`.
- `nouvelles_par_seance` : un entier de 1 à 100. Dans Karteikarten, c'est la taille d'une série de
  cartes neuves. Dans la séance du jour (« Heute »), c'est un plafond par jour : les cartes déjà
  découvertes aujourd'hui, c'est-à-dire dont la première réponse date d'aujourd'hui, où qu'elle ait
  été donnée, en sont retirées. Sans planning, les neuves y viennent du choix fait dans
  Karteikarten ; avec un planning, elles viennent des modules ouverts, et le but et le temps de la
  personne en règlent le nombre (voir « Le planning », qui dit où ce plafond joue encore). Elles
  prennent la place que laissent les dues : les dues passent d'abord, la séance en garde 20 au plus.

Le cours de terminologie reprend ceux du prototype : `[0, 1, 2, 4, 8, 16]` et 15.

### Réglage de la mémoire

La clé `memoire` choisit l'algorithme de répétition espacée du cours. Elle est facultative, et toute
autre clé que celles ci-dessous est refusée.

```yaml
memoire:
  algorithme: "par-chapitre"
  retention: 0.9
  parametres: [0.2120, 1.2931, 2.3065, …]   # les 21 poids de FSRS-6
  examen: "2027-06-30"
  chapitres: ["<identifiant d'un module de cartes>"]
```

- `algorithme` : `"leitner"`, `"fsrs"` ou `"par-chapitre"`. Obligatoire dans `memoire`. Toute autre
  valeur est refusée. Avec `par-chapitre`, les cartes des modules de `chapitres` suivent FSRS ; tout
  le reste du cours (les autres cartes, les mots, les points, les exercices, les fiches) reste en
  Leitner.
- `retention` : sans effet avec `leitner`. Un nombre de 0,80 à 0,95, bornes comprises, la part des cartes que l'apprenante doit
  encore savoir au moment de les revoir. Facultatif : 0,90 par défaut.
- `parametres` : les 21 poids de FSRS-6, ceux que l'ajustement sur le journal d'un cours rend.
  Facultatif : sans eux, les poids par défaut de FSRS-6. Exactement 21 nombres, tous dans les bornes
  du modèle (`checkFSRS6Parameters` de `ts-fsrs`) : 20 ou 22 poids, un poids hors bornes ou qui n'est
  pas un nombre sont refusés. Admis avec `fsrs` et `par-chapitre`, refusé avec `leitner`.
- `examen` : une date `AAAA-MM-JJ` qui existe, entre guillemets doubles. Facultatif. Une carte
  qui ne reviendrait que ce jour-là ou après repasse une dernière fois dans les trois semaines qui
  le précèdent, un jour tiré de son identifiant : les dernières révisions se répartissent au lieu de
  tomber la veille. Celle que FSRS prévoit sue ce jour-là à 95 % au moins, d'après sa stabilité et
  les poids du cours, n'en a pas besoin : elle garde son échéance, ou celle que lui donnent ses
  niveaux (lot M25). Avec ou sans planning.
  Une réponse donnée dans ces trois semaines n'est plus déplacée. Admis avec
  `fsrs` et `par-chapitre`, refusé avec `leitner`. « Heute » et le « Lernplan » en tirent aussi un
  compte à rebours (voir « Le planning »).
- `chapitres` : une liste d'identifiants de modules de cartes du cours, sans doublon. Obligatoire et
  non vide avec `par-chapitre`, refusée avec tout autre algorithme. Un identifiant qui n'est pas celui
  d'un module de cartes du cours est refusé, avec le fichier et la clé dans le message.

Le calcul applique ces clés : les poids de `parametres` à la place de ceux par défaut, la dernière
révision d'avant `examen` sur l'échéance rendue (jamais sur la stabilité que garde FSRS), et, avec
`par-chapitre`, FSRS sur les cartes des modules de `chapitres` seulement. Le cours
d'exemple (`exemple-contenu/kueche/`) est en `par-chapitre`, avec son premier module de cartes en FSRS et un `examen` lointain et inventé.

Sans `memoire`, le cours n'a pas de réglage : la clé est absente du cours analysé, de la forme servie
et de l'instantané de référence, et rien ne change pour lui. Il en va de même de chacune des trois
clés facultatives : absente, elle n'est ni dans la forme servie ni dans l'instantané. Le client qui
reçoit une valeur qu'il ne connaît pas (un autre algorithme, une rétention hors bornes, des poids ou
une date invalides, `par-chapitre` sans chapitres) ignore le réglage, donc calcule en Leitner, sans
refuser le cours.

**Un appareil resté à la version précédente** ne connaît pas les trois clés :
- avec `par-chapitre`, il ne comprend pas la valeur et retombe sur Leitner pour tout le cours, y
  compris les chapitres en FSRS : c'est le repli sûr ;
- avec `fsrs` et `parametres` ou `examen`, il retire ces clés, qu'il ne connaît pas, et calcule avec
  les poids par défaut, sans dernière révision : ses échéances diffèrent de celles des appareils à
  jour jusqu'à sa mise à jour, au lancement suivant.

**Un cours ne reçoit `memoire` qu'une version après celle qui la connaît, et chacune de ses clés de
même.** Le schéma du manifeste est strict : l'image précédente, que le retour arrière remet en
service, refuserait un manifeste qui porte une clé qu'elle ignore (invariant 8). Un serveur d'avant
cette version refuse donc de démarrer sur un manifeste qui porte `parametres`, `examen`, `chapitres`
ou `par-chapitre` : après le premier manifeste neuf, on ne redescend plus sous la version qui les
connaît. Exception : le cours d'exemple vit dans l'image, et l'image précédente garde le sien.

### Le planning

La clé `planning` ouvre les modules d'un cours par étapes : « Heute » ne tire ses cartes neuves que
des modules ouverts. Elle est facultative, et toute autre clé que celles ci-dessous est refusée,
dans `planning` comme dans une étape.

```yaml
planning:
  etapes:
    - titre: "Woche 1"
      semaine: 1             # ou seance: "2030-03-04"
      genre: "cours"         # facultatif : "cours" (défaut) ou "revision"
      modules: ["<identifiant d'un module>"]
```

- `etapes` : au moins une étape, écrites dans l'ordre : une séance ou une semaine n'est jamais avant
  celle de l'étape d'avant (l'égalité est admise).
- `titre` : un texte non vide. C'est un texte du cours : il n'entre jamais dans le client construit.
- `seance` ou `semaine`, jamais les deux ni aucun, et toutes les étapes d'un planning de la même
  forme. `seance` est une date `AAAA-MM-JJ` qui existe, entre guillemets doubles. `semaine` est un
  entier de 1 à 520, sans guillemets (`"2"` est un texte, refusé). La première étape d'un planning
  relatif est en semaine 1.
- `genre` : `cours` (défaut) ou `revision`.
- `modules` : des identifiants de modules du cours, de tout type. Vide pour une étape `revision`
  seulement, jamais pour une étape `cours`. Un module est cité une fois au plus dans tout le
  planning. Les `modules` d'une étape `revision` sont ceux qu'on y révise : ils s'ouvrent avec elle,
  comme ceux d'une étape `cours`. Pour les cartes neuves, rien d'autre ne les distingue, sinon
  qu'une étape `revision` n'a pas de pré-test ; en plus, quand elle est l'étape en cours, « Heute »
  mêle des révisions à la séance (voir « Les révisions »).

**Quand une étape est ouverte.** Une étape datée s'ouvre le jour de sa séance (`seance` au plus
égale à aujourd'hui). Une étape relative s'ouvre au jour `départ + 7 × (semaine − 1)`. Le départ est
le jour, sur l'appareil, de la première réponse ou du premier examen du cours, pré-test compris (une
réponse annulée n'en est pas, ni une absence, une coche ou un décalage) ; il n'est
jamais après aujourd'hui, et sans réponse c'est aujourd'hui : la semaine 1 est donc toujours
ouverte. Limite : le départ peut bouger d'un jour entre deux appareils de fuseaux différents, et
avancer si les premières réponses sont abandonnées à une déconnexion.

**Quand un module est ouvert.** Dès qu'une étape ouverte le cite, ou qu'aucune étape ne le cite.
Sinon il est fermé. Rien n'est gardé : tout se dérive du manifeste, du journal et du jour.

**Ce que « Heute » en fait.** Ce qui est dû reste dû, même d'un module fermé. Pour les cartes
neuves, la règle dépend du planning.

- **Sans planning** (ou avec un planning que le client ne comprend pas), les cartes neuves viennent du
  choix fait dans Karteikarten, chapitre et sens, et leur nombre est au plus le plafond
  `nouvelles_par_seance` moins les cartes découvertes aujourd'hui. Celles dont les notions employées sont
  déjà vues passent d'abord, et la fin d'une séance propose des notions voisines, hors de ce choix aussi
  (lot N4).
- **Avec un planning**, elles viennent des modules ouverts, l'étape la plus récente d'abord (lot
  M13) : les modules des étapes ouvertes, de la plus récente à la plus ancienne et dans l'ordre où
  chacune les cite, puis les modules qu'aucune étape ne nomme, dans l'ordre du cours. Ce que la
  classe étudie passe ainsi avant le retard. Dans un module, les cartes dans le sens direct
  d'abord, dans l'ordre du cours, puis les mêmes dans le sens inverse : à un rythme bas, les deux
  sens d'une carte ne tombent pas le même jour. Le sens choisi dans Karteikarten joue encore dans
  « Heute » ; le chapitre qu'on y choisit n'y joue plus, il garde son rôle dans Karteikarten et dans
  le quiz. La séance prend ses cartes neuves parmi les premières de cet ordre, autant que le nombre
  du jour, puis les mélange ; quand les dues lui laissent moins de place, elle tire au hasard parmi
  ces premières : l'ordre ne vaut qu'au grain du nombre du jour.

La Prüfung coche au départ les chapitres qui ne sont pas fermés, et ne mêle ni schéma, ni texte, ni
exercice, ni fiche d'une étape à venir tant qu'aucun chapitre à venir n'est coché ; tout reste au
choix, et « Bisher behandelt » revient au départ. Hors de « Heute », du « Lernplan » et d'elle, aucun
onglet ne change : Karteikarten, le quiz et les autres onglets proposent tout le cours.

**Le rythme.** Avec un planning, le nombre de cartes neuves du jour vient du but et du temps que la
personne a choisis dans « Heute » (lot M22), pas de `nouvelles_par_seance`. Au sens choisi dans
Karteikarten, chaque sens d'une carte compte pour une.

- **Le but.** « À jour à chaque cours », au départ : les cartes des modules de l'étape en cours, et
  elles seules. « Rattraper aussi » y ajoute celles des autres modules ouverts, qu'une étape passée
  les cite ou qu'aucune ne les nomme.
- **Le pas** d'une part est `⌈R / J⌉`, arrondi vers le haut. `R` est le nombre de ses cartes neuves
  du matin : celles que l'ordonnanceur laisse en boîte 0, plus celles découvertes aujourd'hui (la
  première réponse date d'aujourd'hui) ; il ne bouge pas quand on répond dans la journée. `J` est le
  nombre de jours d'aujourd'hui, compris, à la fin de la part, exclue ; un jour au moins. La fin est
  l'horizon pour l'étape en cours, l'examen pour le reste ou, sans examen à venir, l'horizon.
- **Le temps**, de 15 à 120 minutes, devient un nombre d'éléments, au rythme de la personne ou, tant
  qu'il n'est pas connu, à 8 secondes par élément. Au départ, sans choix, c'est la journée habituelle : la
  portion du jour, ou 30 minutes si elle tient en moins. Les éléments répondus aujourd'hui
  et ceux qui restent dus y prennent leur place d'abord ; les cartes neuves ont le reste, l'étape en
  cours avant le rattrapage. Si le cours a une date d'examen, un jour où tout ne tient pas garde une
  part aux cartes de l'étape : voir « La part de l'étape en cours ».
- **Sans étape en cours**, ou si elle n'a pas de carte, une seule part : tout ce qui est ouvert, avec
  l'horizon pour fin, au plus `nouvelles_par_seance` moins les cartes du cours découvertes
  aujourd'hui, sauf dans le cas qui suit.
- **Une étape sans carte qu'une autre suit sert à rattraper** (lot M25) : une semaine de révision,
  par exemple, qui ne cite que des fiches ou des exercices. La même part, tout ce qui est ouvert
  jusqu'à l'ouverture suivante, sans le plafond `nouvelles_par_seance` : le temps de la personne la
  borne, comme les autres jours, et le but n'y change rien. L'étape est sans carte au sens choisi
  dans Karteikarten. « Heute » le dit avant la première réponse du jour, avec le nombre de cartes
  par jour et ce qu'il en restera à l'ouverture suivante. Il faut pour cela que l'examen du cours
  (`memoire.examen`) vienne après cette ouverture. Sans date d'examen, ou avec un examen qui tombe
  ce jour-là ou avant, comme sous une dernière étape ou avant la première, le plafond reste.

Sans planning, `nouvelles_par_seance` reste le plafond du jour, et le temps borne aussi les cartes
neuves. Une séance compte 20 places, les dues d'abord ; tant qu'il reste des cartes neuves pour
aujourd'hui, la fin d'une séance propose la suivante. « Peu de temps aujourd'hui » borne la journée à
une séance.

**La portion du jour** (M20), avec ou sans planning. Quand ce qui était dû ce matin dépasse
l'habitude de la personne (un jour actif bien rempli de ses 21 derniers) de plus d'un quart, et 20
éléments, « Heute » n'en pose que cette portion, les plus anciennes échéances d'abord, sans carte
neuve, sauf celles de « La part de l'étape en cours », ni révision d'étape. La portion faite, la journée est finie ; un bouton continue avec le reste.
Dans un cours tout en FSRS (`algorithme: "fsrs"`) qui a un planning et une date d'examen, la portion
prend les plus fragiles d'abord (lot M25) : les éléments dont la réussite prévue est la plus basse,
c'est-à-dire le plus de jours depuis la dernière réponse que la mémoire a reçue, pour la stabilité
qu'elle leur donne. Une carte solide que la dernière révision d'avant l'examen ou ses niveaux font
revenir tôt passe ainsi après une carte fragile. Un cours `par-chapitre` garde l'ordre des échéances
pour toute sa portion. « Peu de temps aujourd'hui » prend, dans la portion, les plus anciennes
échéances, et complète la séance avec les autres si la portion a moins de révisions.

**La part de l'étape en cours** (lot M25), dans un cours qui a un planning et une date d'examen
(`memoire.examen`). La journée y a une taille : le temps choisi, révisions comprises ; sans choix, la
journée habituelle, ramenée à la portion quand ce qui était dû ce matin la dépasse. Les cartes neuves
de l'étape, à leur rythme du jour, en gardent une part : un tiers des places au plus. Quand les
révisions du matin et cette part dépassent la taille, « Heute » pose la part et les révisions qui
tiennent à côté, sans rattrapage ni révision d'étape ; les autres révisions restent dues et viennent
les jours suivants, ou tout de suite par le bouton qui continue. L'écran dit combien attendent, et
pourquoi : un retard, le temps choisi, ou une journée plus chargée que d'habitude. De 21 jours avant
l'examen au jour même, c'est l'examen que ces révisions préparent, jamais un retard : l'écran ne
promet alors aucun jour où tout serait rattrapé, et, la veille comme le jour même, il dit que le reste
peut attendre. Les sept jours à venir comptent de même : un soir où rien n'attend, ils n'ont que les
échéances connues, même si le temps choisi est plus court que l'habitude ; tant que des révisions
attendent, ils comptent au moins un jour habituel, et peuvent alors rester pleins sans qu'une durée
se dise. Chaque séance de 20 prend sept de ces cartes au plus, mêlées aux révisions, et davantage quand il n'y a plus assez de
révisions pour les autres places. Une petite journée et un jour libre ne gardent rien. Sans date
d'examen, ou sans planning, rien de cela ne joue : le temps ne borne que les cartes neuves, qui
viennent après les révisions, et un jour de portion n'en a aucune.

Rien n'est à écrire dans le manifeste, et rien n'est gardé : tout se tire du journal. Avec un planning,
l'écran de fin et Fortschritt disent aussi combien de cartes neuves par jour il faut pour avoir vu
l'étape en cours avant la suivante, et combien manqueront si le temps choisi n'y suffit pas. À une
étape sans carte qui sert à rattraper, ces nombres comptent les cartes de tous les modules ouverts.

**Poser un planning sur un cours déjà commencé** change « Heute » dès que le client le lit : les cartes
neuves sont celles de l'étape en cours, et il n'en vient plus quand elle est vue (Karteikarten reste
libre pour prendre de l'avance). Le retard d'avant ne vient que si la personne choisit de le rattraper,
sauf à une étape sans carte, ou quand l'étape en cours cite son module ; « Heute » dit combien de
cartes attendent ce choix.

**L'horizon** est la première ouverture d'une étape, de tout genre, strictement après aujourd'hui.
S'il n'y en a plus, c'est la dernière ouverture plus sept jours, le pas d'un planning relatif. Si
`memoire.examen` tombe après aujourd'hui et avant cet horizon, c'est l'examen. Un horizon
d'aujourd'hui ou passé vaut un jour. Une étape relative suit la même règle, sur ses ouvertures
calculées depuis le départ : l'horizon bouge avec lui, dans la limite dite plus haut. Une étape
`revision` compte comme une autre pour l'horizon, et ses modules comme ceux de toute étape ouverte ;
ce qu'elle mêle d'autre à la séance est dit dans « Les révisions ».

**Un trou du planning.** Pendant un trou du planning, aucune carte neuve n'est ajoutée au-delà des
étapes ouvertes. Aucune étape ne s'ouvre avant longtemps : `J` est grand et le rythme bas ; un
module qu'une étape cite, mais qu'aucune étape ouverte ne cite, reste fermé ; les cartes neuves ne
viennent que des modules ouverts (un module qu'aucune étape ne nomme reste ouvert). Les dues passent
d'abord, et la place qui reste ne se remplit pas d'avance.

**Le retard** ne vient qu'au but « rattraper aussi » : ce qui reste neuf hors de l'étape en cours se
répartit sur les jours avant l'examen, l'étape la plus récente d'abord, en remontant vers les plus
anciennes. Un jour manqué relève le pas des jours qui restent. Les modules de cartes qu'aucune étape ne
nomme sont ouverts depuis le premier jour et comptent avec le retard.

**Un exemple**, sur le cours d'exemple (planning relatif, plafond de 15) et un compte neuf, au
jour 1 : seul le premier module de cartes est ouvert, avec ses 9 cartes dans les deux sens, soit 18
unités ; la semaine 2 s'ouvre dans 7 jours, donc `R = 18`, `J = 7`, et le pas est `⌈18 / 7⌉ = 3`
cartes neuves ce jour-là. Si l'apprenante a découvert le même jour, dans Karteikarten, une carte du
premier module, il en reste 2 pour « Heute » (3 pour une carte d'un module fermé, qui n'est pas de
l'étape).

**La clé du jour** de la séance ne change pas pour le rythme : il y entre par les cartes neuves et
leur nombre, qu'elle porte déjà. À une étape de révision, elle gagne les révisions en cinquième part
(voir « Les révisions »). Avant le premier geste d'une séance, une clé qui change recompose la
séance ; après, la séance ne bouge plus.

**Le « Lernplan ».** Un cours qui a un planning lisible a un onglet de plus, « Lernplan », juste
après « Heute », à `/cours/<id>/planning`. Sans planning, ou sur un appareil d'une version d'avant,
cette adresse mène à l'aperçu. Il ne s'ajoute ni clé de manifeste ni route d'API : tout se dérive du
manifeste, du journal et du jour (invariant 5). L'écran porte d'abord le compte à rebours, puis une
ligne par étape, dans l'ordre du planning : son rang, son titre (un texte du cours), le jour où elle
s'ouvre, son avancement, son état et, pour une étape dépassée, un retard. Un cours qui a déjà un
planning reçoit l'onglet dès la version qui le livre. Il s'ouvre sur l'étape en cours, et toute la
ligne d'une étape qui a des cartes mène à Karteikarten, sur le premier de ses chapitres où il reste
une carte neuve : l'étape en cours l'écrit « Lernen », les autres le portent en nom de leur signe.
Quand l'ouverture a fait défiler la page, l'étape en cours offre le retour en haut.

- **L'état** : « sûre » si l'étape a au moins un élément et que tous sont en boîte 4 ou 5, même
  avant son ouverture ; sinon « à venir » si elle s'ouvre après aujourd'hui ; sinon « ouverte ». Les
  éléments d'une étape sont les cartes de ses modules, comptées dans les deux sens, quel que soit le
  sens choisi dans Karteikarten (comme l'« Übersicht »), puis les mots, les points de schéma, les
  exercices et les questions fermées de fiche. L'avancement, « sûrs/total », en reprend le compte.
- **L'étape en cours** : la dernière étape ouverte, tant qu'aujourd'hui précède l'horizon ; elle
  porte la pastille « Jetzt ». Une dernière étape `revision` reste en cours jusqu'au jour de
  l'examen compris quand il tombe sept jours ou plus après son ouverture ; le rythme des cartes
  neuves ne change pas. Quand l'examen tombe moins de sept jours après l'ouverture de cette
  dernière étape, elle reste en cours sept jours, comme une dernière étape de cours, donc au-delà
  de l'examen.
- **Le retard** : les cartes neuves d'une étape dépassée, c'est-à-dire ouverte avant la dernière
  ouverture passée et qui n'est pas en cours, au sens choisi dans Karteikarten ; une ligne le dit,
  et rien n'est bloqué. Un module qu'aucune étape ne nomme n'est pas dans la vue. Une
  étape déjà dépassée le jour où la personne a commencé ne donne pas de nombre : la ligne dit qu'elle
  vient peu à peu dans « Heute ».
- Ni pourcentage, ni comparaison avec d'autres personnes : « Heute » reste l'entrée de la
  séance. Les dates s'écrivent `JJ.MM.AAAA`.

**L'« Übersicht » par étape.** Dans un cours qui a un planning, l'aperçu range les chapitres par
étape, comme les listes déroulantes : un chapitre va à la première étape qui le cite, dans l'ordre
du planning, et ceux qu'aucune ne cite forment un dernier groupe, « Weitere ». Chaque groupe a un
en-tête, le titre de l'étape et le compte de ses chapitres (les questions sûres sur leur total),
qui le replie ou l'ouvre. Le groupe de la dernière étape ouverte qui cite un chapitre est ouvert,
les autres repliés ; avant la première étape, tous le sont, et une fois le planning fini, le groupe
de sa dernière étape reste ouvert. Un choix fait à la main tient le temps de l'écran du cours. Une
première tuile dit cette étape et le compte de tous ses chapitres, avant le total du cours,
et la ligne du chapitre que le Lernplan ouvrirait pour elle écrit « Lernen » : c'est le seul bouton
plein de l'écran. Dans un cours à manuels, chaque division range ses chapitres ainsi, l'ordre des
étapes y remplace l'ordre du livre, et une division dont aucun chapitre n'est cité reste à plat ;
une étape à cheval sur deux divisions a un groupe dans chacune, qui compte ses chapitres de la
division, et les deux s'ouvrent et se replient ensemble.
Sans planning, ou si aucune étape ne cite un chapitre, l'aperçu garde sa liste.

**Les révisions.** Tant que l'étape en cours est une étape `revision`, « Heute » mêle aux dues et
aux cartes neuves des révisions : des éléments déjà vus des étapes ouvertes, de tout genre, que
l'ordonnanceur ne rend pas dus aujourd'hui. Elles ne demandent aucune clé : un cours qui porte déjà
une étape `revision` les reçoit dès la version qui les livre, sans changer son manifeste.

- **Qui est révisable** : un élément vu (boîte 1 au moins : une réponse de pré-test n'en fait pas
  un), d'un module que cite une étape ouverte (l'étape de révision comprise), pas dû, sans réponse
  aujourd'hui, et parvenu à la moitié au moins de son intervalle : deux fois le nombre de jours
  depuis sa dernière réponse, au moins égal au nombre de jours entre sa dernière réponse et son
  échéance. Un module qu'aucune étape ne nomme n'en donne pas.
- **Pourquoi la moitié** : une deuxième récupération le même jour n'apporte presque rien, et sans ce
  seuil, une révision juste chaque jour mènerait en Leitner de la boîte 2 à la boîte 5 en trois
  jours. À mi-intervalle, le rappel demande un effort, et une boîte ne monte qu'une fois par
  demi-intervalle.
- **L'ordre et le nombre** : tour à tour, une étape ouverte après l'autre dans l'ordre du planning,
  et dans une étape les plus fragiles d'abord (la boîte croissante, puis l'échéance). Le nombre du
  jour est 20 moins les éléments déjà répondus aujourd'hui, jamais négatif ; la séance n'en prend
  que ce que ses 20 places laissent après les dues et les cartes neuves du jour, qui passent avant
  elles. Les cartes neuves gardent leur rythme et restent en fin de file, sauf celles de « La part de
  l'étape en cours », mêlées au reste.
- **Ce que c'est** : une réponse comme une autre, sous le mode de son geste : juste, elle compte
  comme toute réponse juste (en Leitner, la boîte monte et repart de l'intervalle de la nouvelle
  boîte ; en FSRS, la stabilité croît, d'autant moins que l'élément est frais), et ce gain reste au
  journal ; manquée, elle revient une fois (sauf un élément rebelle, qui ne revient pas) et devient due.
- **À l'écran** : la ligne de compte de « Heute » ajoute « · {n} zum Auffrischen », et une phrase
  dit l'étape et la raison. L'écran de fin ne propose « Nächste Runde » que pour des dues : une
  révision n'en relance pas, sauf après un arrêt, qui la propose dès qu'un élément est laissé
  (lot M12, M12-D3). La clé de la séance gagne les révisions en cinquième part, seulement
  quand il y en a ; sans révision, elle est celle d'avant.

**Le compte à rebours** ne dépend pas du planning : « Heute » dit « Noch {n} Tage bis zur Prüfung »
dès que `memoire.examen` est écrit, sur la séance, sur l'écran de fin et sur « Heute ist nichts
fällig », et en tête du « Lernplan », tant qu'il reste zéro jour ou plus (à un jour : « Noch 1 Tag
bis zur Prüfung » ; le jour même : « Heute ist die Prüfung »). Après l'examen, rien ne s'affiche. Un
cours en `leitner` n'a pas d'`examen`, donc pas de compte à rebours.

**Le pré-test** (lot M4, partie B ; ADR-0014). De un à trois jours avant l'ouverture d'une étape de cours,
« Heute » propose un pré-test d'au plus cinq questions à choix sur les cartes neuves des modules
qu'elle ouvre. Il ne demande aucune clé de manifeste : ses
valeurs (la fenêtre, le nombre de questions) sont des constantes du code.

- **L'étape** : la première étape `cours`, dans l'ordre du planning, qui s'ouvre dans un à trois
  jours, datée ou relative, et qui remplit les conditions qui suivent ; une étape qui ne les remplit
  pas laisse sa place à la suivante. Le jour de son ouverture, l'étape est ouverte : plus de pré-test. Ni une
  étape `revision`, ni la semaine 1 d'un planning relatif, toujours ouverte. Le pré-test ne porte
  que sur les modules que l'étape ouvre, ceux qu'aucune étape qui s'ouvre avant elle ne cite, de tout genre, même pas encore ouverte (à
  ouverture égale, l'étape placée avant dans le planning l'emporte) : une étape qui n'ouvre aucun module n'a pas de pré-test.
  Il faut encore deux réponses distinctes au moins parmi leurs unités directes, pour qu'une question
  à choix ait des options, et une unité directe neuve au moins.
- **Une seule fois** : dès la première réponse, le pré-test de l'étape est fait, même abandonné ; il
  ne revient pas. Tant qu'il n'est pas commencé, l'offre revient chaque jour de la fenêtre. Dès que
  le pré-test est fait, même abandonné, l'offre d'une autre étape de la même fenêtre peut paraître.
- **Les questions** : au plus cinq, tirées au hasard parmi les cartes neuves des modules que l'étape
  ouvre (une par carte), au moment où la personne commence. Chacune montre la carte au sens direct,
  avec jusqu'à quatre options tirées dans ces mêmes modules. Le tirage diffère d'un appareil à
  l'autre : « fait » se lit dans le journal.
- **L'écran** : l'offre est un cadre en tête de « Heute », avant le premier geste de la séance, sur
  l'écran de fin et sur « Heute ist nichts fällig » ; jamais en pleine séance. Le pré-test commencé
  prend la place de la séance du jour, qui reste gardée, et « Zur Tagesrunde » y ramène à tout
  moment. Une erreur n'y est pas une faute : la bonne option est en vert, l'option choisie, si elle
  est fausse, garde le style neutre d'un choix, et aucun compte de justes ne se dit. On le passe en
  l'ignorant : l'offre n'a pas de bouton pour la cacher, et reste en tête de « Heute » pendant la
  fenêtre tant qu'il n'est pas commencé. Un pré-test terminé ne revient pas quand on rouvre
  l'onglet ; un pré-test en cours revient à sa question.
- **Au journal** : chaque réponse est un événement `reponse` sur l'unité directe de la carte, avec
  `resultat: { juste, mode: 'pretest' }`. Rien de ce qui mesure la progression ne la compte :
  `journalDesRevisions` la retire de l'état de Leitner, de FSRS, de la projection et de
  l'ajustement, des découvertes du jour et des réponses par jour (donc de la série). Une carte
  pré-testée reste neuve, et sa première vraie réponse est sa découverte ; une faute de pré-test ne
  rend rien due. La comptent, en revanche, le départ d'un planning relatif (toute réponse),
  l'export, la suppression et la purge d'un compte, et le pré-test lui-même, qui lit le journal pour
  savoir s'il est fait.
- **Rien n'est gardé** : l'offre, l'étape et ce qui est fait se dérivent du journal, du manifeste et
  du jour (invariant 5).

**Sans `planning`**, la clé est absente du cours analysé, de la forme servie et de l'instantané de
référence : tout est ouvert, comme avant. Le client qui reçoit un planning qu'il ne comprend pas (un
genre inconnu, une semaine hors bornes, une date mal formée) l'ignore : tout est ouvert, et le cours
reste utilisable.

**Un cours monté ne reçoit `planning` qu'à partir de la version qui suit la `v0.16.0`.** Le schéma du
manifeste est strict : l'image précédente, que le retour arrière remet en service, refuserait un
manifeste qui porte une clé qu'elle ignore (invariant 8). Exception : le cours d'exemple vit dans
l'image, et l'image précédente garde le sien. Le cours d'exemple a un planning relatif : son premier
module de cartes en semaine 1, le deuxième en semaine 2, le troisième en semaine 3, puis une
quatrième étape, « Woche 4 – Wiederholung », de genre `revision` et sans module. Son examen inventé
étant lointain (2030-06-30), cette étape reste en cours jusqu'à ce jour.

#### Les objectifs, les paliers et le décalage

Trois ajouts facultatifs au planning (lot M26) :

```yaml
planning:
  decalage: true             # la personne peut décaler son programme ; sans cette clé, non
  paliers:
    - id: "<id>"
      titre: "Die Backstube"
      but: "Ein Rezept allein nachbacken"
      examen:                # facultatif
        semaine: 4           # ou date: "2030-03-25", selon la forme des étapes
        taille: 20           # de 5 à 60 questions
        barre: 0.6           # de 0.5 à 1 : la part de bonnes réponses qui valide le palier
  etapes:
    - titre: "Woche 1"
      semaine: 1
      palier: "<id du palier>"
      objectifs:             # facultatif : de un à cinq
        - id: "<id>"
          texte: "Ich kann ein Rezept lesen."
      modules: ["<identifiant d'un module>"]
```

- **Les identifiants** des objectifs et des paliers sont ceux du format, inscrits dans `ids.lock`. Un
  objectif retouché garde son identifiant, et la personne sa coche.
- **Les paliers.** Dès que `paliers` est là, chaque étape nomme le sien. Les étapes d'un palier se suivent,
  les paliers sont dans l'ordre des étapes, et chacun a au moins une étape.
- **L'examen d'un palier** demande que le cours ait un module `examen`, dont il prend le tirage et le temps
  par question. Il ne précède pas la dernière étape de son palier, et vient après celui du palier d'avant.
  Il ne tire que dans les modules cités par les étapes de son palier et des précédents, la moitié au moins
  dans le sien. C'est à l'auteur d'y mettre assez de matière : sinon l'examen est plus court, et se juge
  sur les questions posées.
- **Le décalage** est fermé par défaut : le programme d'une classe suit les dates de la classe. Ouvert, la
  personne repousse d'une à quatre semaines, douze fois au plus, les étapes et les examens de palier qui ne
  sont pas encore ouverts, et peut revenir sur le dernier geste. L'examen final garde sa date : une étape
  ou un examen de palier repoussé peut donc passer après lui, et l'écran en avertit. Dans un programme en
  semaines, un départ qui avance après le geste (les premières réponses annulées) peut refermer une étape
  qui était ouverte.

**Un cours monté ne reçoit ces clés qu'à partir de la version qui suit la première étiquette posée après la
`v0.34.0`** : le manifeste est strict, et l'image précédente les refuserait (invariant 8). Un appareil resté
à une version d'avant les ignore : il garde le programme, sans paliers ni objectifs.

#### Un programme qui suit l'effort

Dans un cours que l'on suit seul, les dates peuvent dépendre du travail (lot LG7, ADR-0029) :

```yaml
planning:
  effort: true
  etapes:
    - id: "<id>"             # obligatoire sous `effort`, facultatif sinon
      titre: "Woche 1"
      semaine: 1
      modules: ["<identifiant d'un module>"]
```

- **Une étape s'ouvre quand la précédente est faite**, et trois jours au moins après elle. Des étapes de même
  date s'ouvrent et se finissent ensemble.
- **Une étape est faite** quand ses cartes ont toutes été vues, au sens que la personne a choisi, et que la
  moitié au moins des éléments de ses fiches ont une réponse, hors de leur règle et de leurs questions
  ouvertes. Dans un cours de langue s'y ajoutent les questions de sa règle, un de ses dialogues réussi deux
  jours, et une chose dite. Ce qu'une étape n'a pas ne compte pas.
- **Les dates écrites restent obligatoires.** Elles donnent l'ordre, servent à un appareil qui ne connaît pas la
  clé, et disent ce qui reste ouvert le jour où un cours entamé la reçoit.
- **L'identifiant** d'une étape est celui du format, inscrit dans `ids.lock`. Une étape dont le titre, la date
  ou les modules changent le garde, et reste ouverte.
- **`effort` l'emporte sur `decalage`** : les deux peuvent s'écrire, et rien ne se décale plus.

**Un cours monté ne reçoit `effort`, ni l'`id` d'une étape, qu'à partir de la version qui suit la première
étiquette posée après la `v0.41.0`** : l'image précédente refuserait le manifeste (invariant 8).

### Les manuels

La clé `manuels` nomme les livres dont viennent les chapitres d'un cours. Chaque module de cartes dit
alors son manuel, son numéro de chapitre dans ce manuel et sa Unit, et un schéma peut dire son
manuel. Elle est facultative, et toute autre clé que celles ci-dessous est refusée.

```yaml
manuels:
  - id: "<id>"
    titre: "Beispielbuch Küche"
  - id: "<id>"
    titre: "Beispielheft Geräte"
```

- `manuels` est une liste, pour que l'ordre des divisions soit celui de l'écriture. Elle a au moins un
  manuel.
- `id` : un identifiant du format, tiré par `contenus:id`, inscrit dans `ids.lock` et unique dans
  tout le contenu (invariant 4).
- `titre` : un texte non vide, unique parmi les manuels du cours. C'est un texte du cours : il
  n'entre jamais dans le client construit, et `contenus:client` le cherche dès douze caractères
  (sous douze, un texte n'est pas cherché).

**Les clés des modules.** Un module de cartes admet `manuel` (l'identifiant d'un manuel du cours),
`chapitre` (un entier positif, son numéro dans ce manuel) et `unit` (un entier positif). Un schéma
admet `manuel`. Les autres types de module n'en admettent aucune. `numero` reste obligatoire et
unique dans le cours : il garde son rôle dans l'instantané, et sert de numéro quand le cours n'a pas
de manuels. Un entier s'écrit sans guillemets (`"3"` est un texte, refusé).

**Tout ou rien.** Un cours qui écrit `manuels` donne les trois clés à chacun de ses modules de
cartes ; un cours qui ne l'écrit pas n'en donne aucune, ni `manuel` à un schéma. Chaque clé qui
manque, ou qui est de trop, est une erreur à elle, dans le fichier du module.

**Les contrôles.** Deux manuels n'ont pas le même titre. Un `manuel` désigne un manuel du cours, et
deux modules de cartes n'ont pas le même chapitre du même manuel. Un manuel qu'aucun module ne cite
est admis, et ne se montre pas : un cours peut nommer un manuel avant d'y ranger un module.

**Ce qu'en font les écrans.**
- « Übersicht » se divise : une division par manuel, dans l'ordre de `manuels`, puis « Übungen »,
  toujours la dernière. Une division de manuel range ses chapitres dans l'ordre du livre (`chapitre`
  croissant), ou par étape si le cours a un planning (« L'« Übersicht » par étape »), puis ses schémas dans l'ordre du cours, sur une ligne « Schemata » ; « Übungen » reçoit
  les chapitres sans manuel lisible, puis, à leur place d'avant, la morphologie, la ligne des
  schémas sans manuel lisible, les textes, les exercices et les feuilles. Une division vide ne se montre pas. Une étiquette « Unit {n} » suit le titre d'un
  chapitre. « Üben » d'une ligne de schémas ouvre un schéma de cette ligne.
- Le choix du chapitre (Karteikarten, Quiz) a un groupe par division qui a des chapitres, ses options
  libellées « {n} · {titre} », puis « Alle Kapitel ». La valeur d'une option reste l'identifiant du
  module : les préférences gardées ne changent pas.
- La Prüfung range ses cases par division, « Alle » et « Keine » valant pour tous les chapitres.
- Le numéro d'un chapitre à l'écran est son `chapitre` quand il a un manuel lisible, sinon son
  `numero` : pastille, options, cases, étiquette « Kap. n » d'une carte. Le groupe « Kapitel n » du
  résultat de la Prüfung dit aussi son manuel (« Kapitel {n} · {manuel} »).
- Le mode des divisions s'allume dès qu'un chapitre ou un schéma a un manuel lisible. Sinon chaque
  écran s'affiche comme avant : « Kapitel », puis « Weitere Übungen ».

**Le client lit sans rigueur.** Une liste de manuels qu'il ne comprend pas (pas une liste, vide, un
manuel sans `id` ou sans `titre`, un `id` en double) laisse le cours en mode plat ; un module dont le
manuel ou le chapitre est illisible va dans « Übungen ». Rien ne bloque le cours.

**Dans l'instantané de référence,** `manuels` va dans `cours`, après `planning` ; une entrée de
`chapitres` porte `manuel`, `chapitre` et `unit` après `titre`, et une entrée de `schemas` porte
`manuel` après `titre`, chacun seulement s'il est écrit. **Sans ces clés,** elles sont absentes du
cours analysé, de la forme servie et de l'instantané : l'instantané d'un cours qui n'en a pas ne
change pas.

**Retirer un manuel.** On le retire de `manuels`, et chaque module qui le nomme change de place : un
schéma perd sa clé `manuel` ou en nomme un autre ; un module de cartes nomme un autre manuel du
cours, avec son `chapitre` dans celui-ci (« Tout ou rien »). Retirer le dernier manuel, c'est retirer
la clé `manuels` et, de chaque module, `manuel`, `chapitre` et `unit`. Puis l'on marque sa ligne
d'`ids.lock` `<id> retiré` : jamais on ne la supprime.

**Un cours monté ne reçoit `manuels`, ni les clés `manuel`, `chapitre` et `unit` de ses modules, qu'à
partir de la version qui suit la `v0.17.0`**, la première qui les connaît. Les schémas stricts du manifeste et des modules de l'image précédente, que le retour
arrière remet en service, les refuseraient (invariant 8). Exception : le cours d'exemple vit dans
l'image, et l'image précédente garde le sien. Le cours d'exemple nomme deux manuels inventés,
« Beispielbuch Küche » puis « Beispielheft Geräte », et range ses trois modules de cartes dans leur
ordre à lui, différent de celui du cours.

### La pose des cartes

La clé facultative `pose_des_cartes` dit comment se pose une carte dont la réponse se tape (l'unité
« définition vers terme »). Une carte de l'autre sens, aux longues définitions, se retourne toujours.

```yaml
pose_des_cartes: "retournee"
```

- Deux valeurs : `ecrite` (la carte se pose avec un champ de saisie) ou `retournee` (la carte se
  retourne). Toute autre valeur est refusée.
- Absente, elle vaut `ecrite`, le comportement d'avant la clé : un cours qui ne l'écrit pas ne change
  pas.
- Elle donne la valeur de la case « Begriffe eintippen » de Karteikarten, et « Heute » la suit,
  tant que la personne n'a pas touché la case sur cet appareil. Une fois la case touchée, son choix
  l'emporte, et le cours ne le change plus (M5-D5).
- Le choix de la case n'est gardé comme un choix que depuis cette clé : une case décochée avant elle
  n'a pas de marque, et reprend une fois la valeur du cours (M5-D6).
- L'instantané de référence porte `poseDesCartes` après `manuels` quand le cours l'écrit, et ne
  change pas sans elle.

**Un cours monté ne reçoit cette clé qu'une version après celle qui la connaît** : le manifeste est
strict, et la version en ligne la refuserait (invariant 8).

**Le client lit sans rigueur.** Une valeur qu'il ne connaît pas (servie par une version suivante) vaut
`ecrite`, et le cours reste admis. Rien ne le bloque.

**Un appareil resté à la version précédente** ne connaît pas la clé : il ignore la pose du cours, et
la case « Begriffe eintippen » y reste cochée d'office (sauf si la personne l'a décochée), jusqu'à
sa mise à jour, au lancement suivant.

### Les éléments rebelles

La clé facultative `rebelles` fixe le seuil à partir duquel une unité est dite rebelle : une carte, un
mot, un point de schéma, un exercice ou une question fermée de fiche qui retombe dans la faute après avoir
été sue.

```yaml
rebelles:
  fautes: 4                # défaut : 5
```

- `rebelles` est un objet strict : `fautes` y est obligatoire, un entier de 2 à 20. Une valeur
  hors de ces bornes, une chaîne, un nombre qui n'est pas entier (4.5) ou une clé de plus sont refusés ; `4.0`, qui
  est l'entier 4, est admis.
- Absente, le seuil vaut 5 : un cours qui ne l'écrit pas suit le défaut.
- Une unité est celle du journal : une carte et son sens inverse sont deux unités, jugées chacune à
  part (M6-C1). Seuls les éléments que pose « Heute » peuvent être rebelles.
- Une faute ne compte qu'après une première réponse juste de l'unité, et une seule par jour : la
  faute d'une ronde et celle de son retour, le même jour, n'en font qu'une (T1-D4). Le jour de cette
  faute ne s'oublie pas quand les fautes reviennent à zéro : une faute, trois succès, puis une
  faute le même jour, laissent zéro faute.
- Trois réponses justes de suite remettent à zéro les fautes de l'unité, qu'elle soit rebelle ou
  non (T1-D5). Une faute coupe la suite. L'unité est rebelle quand ses fautes valent le seuil ou
  plus ; le nombre de rebelles ne peut donc que baisser quand le seuil monte.
- Tout se dérive du journal : rien n'est gardé de plus, et une réponse de pré-test ne compte pas.
- L'instantané de référence porte `rebelles` après `poseDesCartes` quand le cours l'écrit, et ne
  change pas sans elle.

**Le client lit sans rigueur** (T1-D6) : une valeur qui n'est pas un objet portant un entier `fautes`
de 2 à 20 vaut 5, et le cours reste admis.

**Ce que la clé change** : le seuil par défaut est 5 (M6-C8). Le rapport de suivi compte les
rebelles par chapitre. Dans « Heute » (M6-C3), un rebelle qui a déjà une réponse aujourd'hui, dans
« Heute » ou dans un onglet, n'est plus posé le jour même, et un rebelle manqué pendant la séance
sort au lieu de revenir en fin de file ; l'ordonnanceur, lui, ne change pas, et les autres onglets
posent un rebelle comme avant. Le compte « heute zu wiederholen » d'« Übersicht » est celui de
« Heute » : il retire les rebelles écartés. Un rebelle porte l'étiquette « schwierig » sur sa
question, et son aide, que décrit « L'aide d'un élément », lui est montrée après toute réponse ; la
liste de Fortschritt la montre aussi. La marque est absente du Quiz et de la Prüfung. Dans les
onglets (Wortbaukasten, schémas, exercices, fiches), la marque suit le journal : un élément qui
devient rebelle par sa réponse la gagne sur l'écran du verdict. Fortschritt remplace
l'ancienne liste des cartes difficiles par la liste « Schwierige Begriffe – nochmal ansehen » : tous les rebelles, par module
puis par nombre de fautes, avec leur réponse, leur aide et « n× falsch ».

**Un cours monté ne reçoit `rebelles` qu'à partir de la version qui suit la première étiquette posée
après la `v0.19.0`** : le manifeste est strict, et l'image précédente, que le
retour arrière remet en service, la refuserait (invariant 8).
Le cours d'exemple fait exception : il est dans l'image, et l'écrit (`fautes: 3`).

### L'aide d'un élément

L'aide d'un élément (M6, T2-D8, M9) est l'`aide` d'une carte et la carte avec laquelle on la
confond (`confondu_avec`), la `correction` d'une affirmation vrai-faux, la `note` d'un schéma, les
morceaux d'un mot ou la règle d'un exercice ; une question de QCM d'une fiche n'en a pas, sauf dans
la liste de Fortschritt, où l'explication de sa bonne réponse en tient lieu (M10-C8). C'est elle que
la liste de Fortschritt montre sous un rebelle. Elle se montre après une réponse fausse, à tous, et
à un rebelle après toute réponse, sauf là où la liste qui suit dit autre chose. Hors de
l'explication d'un QCM (M10), l'aide ne demande aucun champ nouveau, et rien n'en est gardé ni servi
de plus.

- Une carte retournée la montre au verso, quelle que soit la réponse qui suit (M9-C1) : la carte n'a
  pas d'écran après le geste qui juge.
- Une carte saisie la montre avec le verdict d'une réponse fausse, « Fast » compris. Une faute de
  frappe ou un tréma oublié, comptés justes (lot M5), ne la montrent pas, sauf à un rebelle (M9-C2).
- Dans « Heute », la `correction` d'une affirmation et la `note` d'un schéma suivent la même règle
  (M9-C3). Karteikarten suit celle d'une carte, « Fehler als Karteikarten üben » comprise.
- Les morceaux d'un mot et la règle d'un exercice restent montrés à tous, rebelle ou non, dans
  « Heute » comme dans Wortbaukasten et l'onglet des exercices : un mot se pose morceau par morceau,
  et la règle d'un exercice suit son verdict, juste ou faux (M9-C3).
- L'onglet des schémas et Arbeitsblätter montrent la leur à tous, comme avant : la note d'un schéma
  au-dessus de la question, avant la réponse, et la correction d'une affirmation après tout choix,
  juste ou faux, puis dans la vue « Ergebnis ».
- Le Quiz, la Prüfung et le pré-test de « Heute » n'en montrent aucune.

### Les notions

Une définition emploie d'autres notions. Trois clés facultatives permettent de l'écrire et de le
contrôler (lot N1, `docs/conception/piste-comprendre.md`) : `emploie` sur une carte, `public` et
`acquis` dans `cours.yaml`. `public` et `acquis` servent à la personne qui écrit le cours :
l'application ne les reçoit pas. Elle reçoit `emploie`, lu sans rigueur, et s'en sert trois fois : après
une carte manquée, elle propose les notions que la carte suppose (lot N2) ; à la fin d'une séance, dans
un cours sans planning, elle propose les notions jamais vues que lie, dans un sens ou dans l'autre, une
notion solide sue ce jour-là ; et, sans planning toujours, « Heute » tire d'abord ses cartes neuves parmi
celles dont toutes les notions employées ont été vues, sans en bloquer aucune (lot N4).

- `emploie` : une liste non vide d'identifiants de cartes du cours, de n'importe quel module, celles
  qu'il faut comprendre avant celle-ci. Le lien est orienté, à la différence de `confondu_avec`, qui
  dit « voisin ». Sont refusés : ce qui n'est pas une carte du cours, la carte elle-même, une carte
  employée deux fois, et un lien qui ferme un cycle.
- `public` : un texte d'une ligne, à qui le cours s'adresse. L'écrire, c'est dire que le cours suit la
  règle de fermeture : tout terme technique d'une définition est une carte liée, un acquis, ou se
  reformule. `contenus:client` le cherche comme un texte du cours.
- `acquis` : une liste non vide de textes d'une ligne, les termes que ce public connaît déjà. Elle
  demande `public`. Un acquis en double est refusé, et un acquis qui est aussi le terme d'une carte :
  c'est l'un ou l'autre. `contenus:client` ne les cherche pas : ce sont des mots courants.

`contenus:verifier` ajoute des **avertissements**, qui ne font pas échouer la commande :

- **l'ordre** : une carte posée, dans l'ordre du cours et non du planning, avant une carte qu'elle
  emploie. Dans un module, une ligne par lien ; entre deux modules, une seule ligne, qui les compte :
  des chapitres s'emploient souvent l'un l'autre, et aucun ordre n'y convient à tous les liens ;
- **le lien qui manque**, seulement si le cours écrit `public` : une définition qui cite le terme
  d'une autre carte sans l'employer. Suivre tous ces avertissements ne ferme aucun cycle : quand deux
  cartes se citent, un seul lien est demandé, vers celle qui est posée d'abord.

Une carte est citée par son recto hors parenthèses, par chacune de ses parties séparées par `/` ou
`,`, par un sigle entre parenthèses (« (API) », et non « (cuisson) ») et par ses `reponses`. La
recherche se fait mot à mot, sur la forme canonique, et le terme le plus long l'emporte, acquis
compris. Limites : seuls le `s` et le `x` du pluriel sont reconnus, sur un mot qui garde quatre lettres
sans eux ou sur un sigle ; un terme de moins de trois caractères, en forme canonique (« ae » y compte
pour un), ne se cherche pas ; un mot courant
qui est aussi le terme d'une carte est signalé même dans son autre sens.

L'instantané de référence gagne une section `notions` (le public, les acquis, les liens), seulement si
le cours écrit l'une de ces clés : la relecture d'une PR de contenu y voit un lien changer.

**Un cours monté ne reçoit ces trois clés qu'à partir de la version qui suit la première étiquette
posée après la `v0.26.0`** : les schémas sont stricts, et l'image précédente les refuserait
(invariant 8). Le cours d'exemple, qui est dans l'image, écrit `emploie` et `public`.

### Les niveaux d'une notion

Une carte vérifie qu'on retient une définition. La clé facultative `questions` lui en donne d'autres, une
fois la définition solide (lot N3, ADR-0020) : `discerner` (trancher un cas), `expliquer` (dire pourquoi),
`transferer` (s'en servir dans une situation neuve). La carte garde une seule échéance : « Heute »
pose la question du niveau atteint à la place de la définition, un niveau par rendez-vous réussi. Les cartes à
feuilleter, le quiz et l'examen ne demandent que la définition.

- `questions` est une liste non vide, sur n'importe quelle carte. Chaque question a un `id`, tiré et
  verrouillé comme celui d'une carte, un `niveau` et une `question`.
- `discerner` a une `reponse`, un texte que la personne juge su ou pas su. `expliquer` et `transferer` ont
  des `points`, deux au moins et distincts : la personne coche ceux qu'elle avait dits.
  La réponse est juste à partir de deux tiers des points : deux sur trois, trois sur quatre, mais deux sur
  deux. Trois ou quatre points laissent donc le droit d'en oublier un.
- `aide` suit la règle de celle d'une carte. `emploie` nomme les cartes que la question fait travailler :
  des cartes du cours, chacune une fois, jamais la sienne. Ces liens n'entrent ni dans la recherche des
  cycles, ni dans les avertissements d'ordre : une situation peut employer une notion qui vient après.
- Un niveau peut manquer : il se saute. Un niveau peut avoir plusieurs questions : elles alternent.
- Une question n'a pas de `statut` : elle suit celui de sa carte. Ses textes sont des textes du cours :
  ils sont dans la liste à relire, dans ce que `contenus:client` cherche, et dans l'instantané, sous
  `questions`.
- Écrire d'un coup les questions d'une notion : un niveau ajouté plus tard, sous un niveau déjà réussi, se
  redemande.
- Étaler l'écriture sur un cours déjà appris : une notion solide (tenue au moins huit jours) dont une
  question attend revient au plus tard trois semaines après sa dernière réponse. Celles qui n'ont pas été
  vues depuis plus longtemps sont donc toutes dues le jour où leurs questions arrivent.

**Un cours monté ne reçoit `questions` en production qu'à partir de la version qui suit la `v0.33.0`** : les
schémas sont stricts, et l'image précédente, où ramènerait un retour arrière, la refuserait (invariant 8). Le
staging l'accepte dès la `v0.33.0`. Le cours d'exemple, qui est dans l'image, l'écrit.

### L'explication d'une notion

Une définition dit ce qu'est une notion, pas comment elle marche. La clé facultative `explication` d'une
carte porte ce mécanisme (lot N5), qui s'ouvre une fois la réponse vue, à la demande. Elle a une à trois
listes d'étapes, de la plus simple à la plus profonde :

- `idee`, obligatoire : ce qui se passe, sans aucune formule, avec une image ou un cas concret ;
- `formule` : la même chose écrite en signes, puis calculée avec de vrais nombres ;
- `theorie` : d'où vient la formule, et pourquoi elle a cette forme.

```yaml
explication:
  idee:
    - titre: "Der Dampf gart mit"          # facultatif, sauf avec un dessin, dont il est le nom
      texte: "…"
      dessin: "03-duensten.svg"            # à côté du fichier du module
  formule:
    - texte: "…"
      formule: "Q = m × c × (T₂ − T₁)"
      symboles:                            # tout signe de la formule a son nom
        - signe: "Q"
          nom: "die Wärme, in Kilojoule"
      calcul:                              # une ligne par pas
        - "Q = 0,5 × 3,9 × (95 − 20)"
      tableau:
        colonnes: ["…", "…"]               # de 2 à 5
        lignes:                            # de 1 à 10, une case par colonne
          - ["…", "…"]
  retenir: ["<id d'une carte>"]
```

- Seul `texte` est obligatoire dans une étape. Tous les textes suivent la règle du recto. Une liste écrite
  n'est jamais vide.
- **Une formule s'écrit en texte**, avec des signes Unicode (`×`, `−`, `₂`, `ŷ`). Elle se lit de gauche à
  droite, au plus long signe. S'écrivent sans nom les blancs, les chiffres (en exposant et en indice aussi),
  `( ) [ ] { }`, `. , ; : … %` et `+ - − ± * × · / ÷ ^ = ≠ ≈ < > ≤ ≥`. Tout le reste se nomme dans
  `symboles`, `←` et `|` compris. Un chiffre en indice collé à un signe en fait un autre : `T₂` et `T₁` ont
  chacun leur nom. Sont refusés aussi un signe nommé deux fois, et un signe absent de la formule.
- `symboles` demande `formule`, et `dessin` demande `titre`.
- Un dessin a le cadre d'un SVG de schéma et suit les mêmes refus (« Module `schema` »), sans repère à
  toucher. Deux dessins d'une même explication n'ont aucun `id` en commun.
- **`retenir`** nomme les cartes nées de l'explication, qui entrent dans les révisions comme les autres : des
  cartes du cours, chacune une fois, jamais la sienne. Ces liens n'entrent ni dans la recherche des cycles, ni
  dans l'ordre des cartes : ce qu'il faut savoir d'abord s'écrit dans `emploie`.
- Les textes d'une explication sont des textes du cours, sous le statut de sa carte : ils sont dans la liste à
  relire, dans ce que `contenus:client` cherche et dans l'instantané, sous `explications`, seulement si le
  cours en a une.

`contenus:verifier` avertit, dans un cours qui a au moins une explication :

- quand rien d'une explication ne part en révision : ni `retenir`, ni `questions` sur sa carte ;
- quand cinq cartes ou plus emploient une notion qui n'a pas d'explication.

**Un cours monté ne reçoit `explication` en production qu'à partir de la version qui suit la première étiquette
posée après le lot N5** : les schémas sont stricts, et l'image précédente, où ramènerait un retour arrière, la
refuserait (invariant 8). Le staging l'accepte dès la fusion du lot. Le cours d'exemple, qui est dans l'image,
l'écrit.

### Une définition en points

Par défaut, la personne voit la définition d'un bloc et se juge elle-même. La clé facultative `definition` d'une
carte la découpe en points (lot N6) : elle coche ceux qu'elle avait dits, et le verdict s'en déduit.

```yaml
definition:
  indispensables:                          # de 2 à 4 : il les faut tous
    - "das Gemüse waschen"
    - "es klein schneiden"
  en_plus:                                 # facultatif, de 1 à 3 : bien, sans effet sur le verdict
    - "…"
  a_ne_pas_dire:                           # facultatif, de 1 à 3 : un seul suffit pour « pas su »
    - texte: "das Gemüse garen"
      pourquoi: "…"                        # facultatif, montré à qui l'avait dit
```

- `verso` reste la définition entière, en une phrase : le quiz, l'examen, l'écoute, la recherche et l'autre sens de
  la carte s'en servent. Une définition très courte se passe de points.
- Chaque texte suit la règle du recto. Deux points égaux sont refusés, comme un point qui répète le recto, le
  verso, une raison ou la réponse d'une question de sa carte. Un point indispensable ou en plus n'est pas non plus
  un de ses `distracteurs` du verso : le quiz compterait faux ce que la définition demande. L'égalité est celle de la forme canonique : ni la casse, ni les points, ni les guillemets ne distinguent
  deux textes, donc ni « 1.5 » de « 15 » ; une virgule ou un accent, si.
- Un cours de langue la refuse : son verso est une traduction.
- Un point à ne pas dire est une confusion courante, pas un piège : il se lit après la réponse, avec sa raison.
- Les points n'ont pas d'identifiant, et les cases cochées ne se gardent pas. Ce sont des textes du cours, sous le
  statut de leur carte : ils sont dans la liste à relire, dans ce que `contenus:client` cherche et dans
  l'instantané, sous `definitions`, seulement si le cours en a.
- Ajouter ou changer les points ne touche ni l'échéance ni l'histoire de la carte.

**Un cours monté ne reçoit `definition` en production qu'à partir de la version qui suit la première étiquette
posée après le lot N6** : les schémas sont stricts, et l'image précédente, où ramènerait un retour arrière, la
refuserait (invariant 8). Le staging l'accepte dès la fusion du lot. Le cours d'exemple, qui est dans l'image,
l'écrit.

### Un extrait de musique

La clé facultative `musique` d'une carte (lot MU1) lui fait porter quelques notes, à côté de son texte : un
extrait pour la question, un pour la réponse, ou les deux.

```yaml
musique:
  question:                  # montré ou joué avec le recto
    portee: "sol"            # "sol", "sol-8" (une octave plus bas, comme pour la guitare), "fa" ou "piano"
    armure: "2b"             # facultatif : de "1#" à "7#", de "1b" à "7b"
    mesure: "3/4"            # facultatif : "2/4", "3/4", "4/4", "2/2", "3/8", "6/8", "9/8" ou "12/8"
    notes: "D F A | d3"
    mode: "vue"              # facultatif : "vue" (le défaut), "oreille" ou "les-deux"
  reponse:                   # montré avec le verso ; sans `mode`
    portee: "piano"          # les deux portées du piano s'écrivent dans `haut` et `bas`, sans `notes`
    haut: "d2 & B2"
    bas: "[B,,F,]2"
  distracteurs:              # facultatif, de 1 à 3 : les mauvais extraits, si l'on choisit parmi des portées
    - portee: "sol"
      notes: "E G B"
```

Les notes s'écrivent dans un sous-ensemble de la notation ABC, dont l'unité est la noire :

- `C` est le do du milieu, `c` celui d'au-dessus. Une virgule descend une majuscule d'une octave (`C,`), une
  apostrophe monte une minuscule (`c'`).
- `^`, `_` et `=` précèdent la note qu'ils altèrent : dièse, bémol, bécarre.
- Un accord s'écrit entre crochets, cinq notes au plus : `[CEG]`. Un silence s'écrit `z`.
- La durée suit la note, l'accord ou le silence : `2` une blanche, `3` une blanche pointée, `4` une ronde, `/2` ou
  `/` une croche, `/4` une double croche, `3/2` une noire pointée, `3/4` une croche pointée. Rien d'autre.
- Deux notes collées sont liées par leur barre ; une espace les sépare.
- `|` ferme une mesure. `&` ouvre une seconde voix sur la même portée, deux au plus. La première est celle du
  haut, hampes en haut ; la seconde, celle du bas.

Ce que le contrôle refuse, en disant la clé, la place et la raison :

- un caractère hors de cette liste, une durée écrite autrement (`1`, `2/2`, `4/1`), une mesure vide, un extrait
  qui n'a que des silences ;
- avec `mesure`, une mesure incomplète, et plus de deux mesures ; sans `mesure`, une barre, et plus de huit noires ;
- plus de seize notes dans une voix, et des voix qui n'ont pas toutes la même durée, d'une portée à l'autre aussi ;
- `distracteurs` sans `reponse`, deux mauvais extraits égaux, ou l'un d'eux égal à celui de la réponse ;
- `definition` sur la même carte : des points à cocher ne décrivent pas une portée.

Ce que la clé change :

- La note écrite n'est pas la note entendue : l'armure s'applique à sa lettre à toutes les octaves, une altération
  écrite vaut jusqu'à la barre pour sa note à son octave, dans sa voix, et `sol-8` sonne une octave plus bas.
- Deux cartes d'un module peuvent avoir le même recto si leurs extraits de question diffèrent, ou leur mode : la
  même question se pose sur cent portées, à lire ou à reconnaître à l'oreille. Une carte sans extrait de question
  peut partager ce recto aussi. Deux extraits sont égaux quand ils se dessinent pareil : ni les espaces de bord,
  ni l'ordre des notes d'un accord ne les distinguent.
- La carte ne se demande que du recto vers le verso. Dans un choix, ses mauvaises réponses viennent des cartes
  voisines, même de celles qui ont le même recto.
- Avec `distracteurs`, elle se demande aussi du verso vers les portées : le verso s'affiche en entier, et l'on
  choisit entre l'extrait de réponse et les mauvais, deux à quatre portées. Ce sens naît même si le recto est une
  question ou porte un tiret. Il ne se tape ni ne se retourne : il se pose par choix au quiz, à l'examen blanc et
  dans « Heute », et les cartes à feuilleter ne le montrent pas. Au journal, c'est l'unité `<id>:inverse`.
- Un extrait n'est pas un texte du cours : `contenus:client` ne le cherche pas. Il est dans la liste à relire, en
  une ligne, et dans l'instantané, sous `musiques`, seulement si le cours en a.
- L'écoute mains libres passe ces cartes : aucun son de voix n'est fabriqué pour elles.

Ce que l'écran en fait (ADR-0025) :

- La portée se dessine avec le recto si l'extrait de question est à `vue` ou à `les-deux`. À `oreille`, elle ne
  se montre qu'avec la réponse, et l'extrait se joue à l'arrivée de la carte. L'extrait de réponse se dessine
  avec le verso.
- « Noten anhören » joue l'extrait de question, ou à défaut celui de la réponse : dès le recto à `oreille` et à
  `les-deux`, une fois la réponse montrée sinon. Le son est calculé sur le téléphone, à 72 noires par minute.
- Du recto vers le verso, la carte se retourne ; elle se tape si la saisie des termes est cochée ; au quiz et à
  l'examen blanc, elle se pose par choix de textes, sa portée avec la question, et l'examen blanc ne montre pas
  son extrait de réponse. Du verso vers les portées, les options sont des portées, et le résultat de l'examen
  dessine la bonne et celle qu'on a choisie ; une liste de fautes ou une halte dessine la réponse de même.
- Tapée, la réponse se juge comme celle d'une carte de texte : chaque partie du verso séparée par une virgule ou
  une barre oblique, et le plus souvent le contenu d'une parenthèse, sont acceptés seuls ; `reponses` n'y joue pas, il reste lié
  au recto. Une lettre changée n'est pas tolérée : entre deux cartes sœurs, elle ferait la réponse de l'autre.
- Une question de niveau de la carte (`questions`) garde ses extraits : elle porte sur les mêmes notes.
- Une portée à choisir ne compte qu'une fois toutes dessinées : avant, ou si le dessin échoue, toucher ne fait
  rien. Dans une liste, une carte à extrait se nomme par son recto seul.
- Un lecteur d'écran lit « Notenbeispiel », sans les notes : les dire donnerait la réponse. Une portée à choisir
  se nomme par son rang, « Notenbeispiel 2 ».

**Un cours monté ne reçoit `musique` en production qu'à partir de la version qui suit la première étiquette posée
après le lot MU1** : les schémas sont stricts, et l'image précédente, où ramènerait un retour arrière, la refuserait
(invariant 8). Le staging l'accepte dès la fusion du lot. Un appareil resté à la version d'avant, le temps de
prendre la nouvelle, pose la carte en texte seul, sans portée ni son. Le cours d'exemple, qui est dans l'image,
l'écrit : `exemple-contenu/kueche/cartes/04-glocke.yaml`.

### Un tirage de notes

Au lieu de notes fixes, la clé `musique` d'une carte peut écrire un `tirage` (lot MU2) : une étendue où
l'application tire des notes l'une après l'autre, pendant une durée écrite, et mesure une vitesse.

```yaml
musique:
  tirage:
    portee: "sol"     # "sol", "sol-8" ou "fa" ; jamais "piano"
    armure: "1#"      # facultative, comme celle d'un extrait
    de: "C"           # la note la plus basse, dans la notation d'un extrait
    a: "g"            # la note la plus haute
    secondes: 60      # la durée de la série, un entier de 30 à 120
    seuil: 30         # en notes justes par minute, un entier de 5 à 120
```

- `tirage` est seul dans `musique` : ni `question`, ni `reponse`, ni `distracteurs`.
- `de` et `a` écrivent chacune une seule note, sans altération ni durée. L'étendue est la suite de toutes les
  notes de l'une à l'autre : `de` est plus basse que `a`, l'étendue compte cinq notes au moins, et aucune ne
  s'éloigne de plus de quatre lignes supplémentaires de la portée.
- La réponse est l'un des sept noms de notes, et se calcule : elle n'est écrite nulle part. L'armure ne change
  pas le nom à toucher.
- Une carte tirée n'a ni `definition`, ni `questions`, ni `explication`. Son `verso` reste obligatoire : il dit
  le but, et les listes le montrent. Elle n'a pas de sens inverse et n'entre pas dans l'écoute.
- Deux cartes tirées d'un module ont des rectos différents : le tirage ne les distingue pas.
- La liste à relire l'écrit en une ligne, et l'instantané sous `musiques`.
- Elle ne se pose que dans la séance du jour, en série : une note à la fois, sept noms à toucher, jusqu'à
  la fin des `secondes`. La série est juste si la vitesse atteint le `seuil` avec neuf notes justes sur dix.
  Manquée, elle revient le lendemain, jamais le jour même, et la carte n'entre pas parmi les éléments
  difficiles. Une série quittée avant la fin n'écrit rien.
- Le journal ne garde de la série que sa vitesse ; les notes manquées restent sur l'appareil, où elles
  reviennent plus souvent à la série suivante. La vue d'ensemble dit la dernière vitesse et la meilleure.

**Un cours monté ne reçoit `tirage`, sur `main` du dépôt de données comme en production, qu'à partir de la
version qui suit la première étiquette posée après la `v0.40.0`**, qui porte tout le lot MU2 : les schémas sont
stricts, et l'image précédente, où ramènerait un retour arrière, la refuserait (invariant 8). Une étiquette de
données envoie tout `main` : une carte tirée fusionnée plus tôt partirait vers une prod qui la refuse. Un appareil
dont l'application précachée est restée à la `v0.40.0` ou avant, en retard de deux versions, pose la carte en
texte, partout où se pose une carte, et sa réponse part sans vitesse, le temps de prendre la nouvelle.

### Dérogation de diffusion

Un cours qui contient au moins un élément `à vérifier` (voir « Statuts ») ne peut être ouvert à un
groupe, mais seulement à des personnes nommément (invariant 9, ADR-0001). La clé facultative
`derogation_diffusion` de `cours.yaml` lève cette limite par écrit.

- `motif` : un texte non vide, entre guillemets doubles. Un texte fait seulement d'espaces est
  vide. Le motif dit pourquoi le cours peut être diffusé sans être entièrement relu.
- `date` : une date `AAAA-MM-JJ` qui existe, entre guillemets doubles. C'est la date de la
  dérogation.
- Les deux clés sont obligatoires, et toute autre clé est refusée. La valeur de
  `derogation_diffusion` est donc toujours un objet : un simple `true` est refusé.
- L'instantané de référence (`references/<cours>.reference.json`, au dépôt de données) a une section
  `diffusion`, l'état de relecture du cours :
  - `aVerifier` : `true` si le cours compte au moins un élément `à vérifier`, selon la règle
    ci-dessous ;
  - `derogation` : le `motif` et la `date` de `derogation_diffusion`, ou `null` sans dérogation ;
  - `statuts` : pour chaque module à statut, dans l'ordre du cours, son identifiant (`module`) et le
    nombre de ses éléments de chaque statut (`source`, `aVerifier`, `verifie`). Ils se comptent
    selon la règle ci-dessous, et l'examen n'y figure pas.

  La section change quand le cours passe d'un état à l'autre (« à vérifier » ou non), quand sa
  dérogation change, motif et date compris, et quand le nombre d'éléments d'un statut change dans
  un module. L'instantané est le seul contrôle qui voit ces changements. L'accès d'un groupe en
  dépend (invariant 9), et la sincérité du statut `source` aussi (ADR-0003).
  `contenus:reference --verifier` échoue alors, et la différence se relit dans la PR. Les statuts
  des éléments n'y figurent pas un par un : seuls leurs comptes, module par module. D'où une
  limite : deux changements de sens contraire dans un même module (un élément passe de `source` à
  `vérifié`, un autre de `vérifié` à `source`) laissent les comptes égaux, et ne se voient pas.
- La règle joue à chaque requête, pas seulement au moment où l'on donne un droit. Supposons qu'un
  cours déjà ouvert à un groupe gagne un élément `à vérifier` sans dérogation. Les membres du
  groupe ne le voient plus, jusqu'à ce que l'élément soit relu ou qu'une dérogation soit écrite.
  Les droits donnés à une personne nommément ne changent pas.

Le cours est dit « à vérifier » dès qu'un seul de ses éléments l'est, dans n'importe quel module.
Un module de schéma compte pour un élément (ses points héritent de son statut). Les éléments
`source` et `vérifié` ne comptent pas. Le module `examen` n'a pas de statut : ses réglages ne sont
pas un contenu à relire, et il ne compte jamais.

La liste imprimable de ces éléments, pour la relecture sur papier, se génère par
`corepack pnpm contenus:a-verifier [dossier]` (HTML et PDF, en allemand).

## Statuts

- `type`, `id` et `titre` sont communs à tous les modules, et `statut` à tous sauf `examen`. Les
  valeurs de `statut` sont exactement `source`, `à vérifier` et `vérifié` (ADR-0003).
- Le `statut` du module est le statut par défaut de ses éléments.
- Un élément qui a un `id` peut surcharger ce statut par `statut` (et `verifie_le`) : les cartes,
  les morphèmes, les mots, les textes annotés, les exercices et les éléments des tâches d'une
  feuille (paires, éléments à classer, questions, affirmations, phrases et mots). Les jetons, les
  questions d'un texte annoté, celles d'une carte et les points de schéma héritent toujours de leur
  parent.
- Les tâches d'une feuille n'ont pas de statut, et la clé y est refusée : leurs éléments prennent
  directement celui de la feuille.
- `vérifié` exige `verifie_le`, une date `AAAA-MM-JJ` qui existe. `verifie_le` est interdit sans
  `vérifié`.
- `statut` et `verifie_le` s'écrivent **ensemble, dans le même objet**. Cette règle se contrôle
  objet par objet, sans tenir compte de l'héritage : un élément ne peut pas ajouter `verifie_le`
  seul en héritant `vérifié` de son module, ni écrire `statut: "vérifié"` sans `verifie_le`.

## La description d'un module

Les modules `morphologie`, `schema`, `texte-annote` et `exercices` ont une clé `description`
facultative : le sous-titre de leur ligne dans l'aperçu du cours. Les modules `cartes`, `feuille`
et `examen` ne l'ont pas, et la clé y est refusée comme toute clé inconnue.

- C'est un texte entre guillemets doubles, qui n'est ni vide ni fait seulement d'espaces.
- Sans elle, la clé est absente du modèle et de la réponse de l'API.
- Par usage, elle se place après `statut`, avant les autres clés propres au module. Ce n'est pas
  une règle : l'ordre des clés n'est pas contrôlé.
- La `description` d'un `schema` n'est pas affichée : les schémas partagent une ligne de l'aperçu
  (une par division quand le cours nomme ses manuels, voir « Les manuels »), dont le sous-titre est
  leurs titres joints par « · ». Elle reste dans le modèle et
  dans la réponse de l'API.

Le module `texte-annote` a de plus une clé `consigne`, elle aussi facultative : le texte affiché en
tête de l'onglet des comptes rendus. Elle est distincte de la `description`, qui sous-titre la
ligne du module dans l'aperçu. C'est un texte entre guillemets doubles, ni vide ni fait seulement
d'espaces, et les autres types de module la refusent comme toute clé inconnue. (La `consigne` d'une
tâche de feuille est une autre clé, au niveau de la tâche.)

## Module `cartes`

Un module par chapitre.

```yaml
type: "cartes"
id: "<id>"
numero: 8
titre: "Vorsilben der Küche"
manuel: "<id d'un manuel de cours.yaml>"   # voir « Les manuels » : avec chapitre et unit, ou aucun
chapitre: 2
unit: 4
statut: "source"
cartes:
  - id: "<id>"
    type: "k"                # une clé de types_de_carte
    recto: "ab-, weg- (dt.)"
    verso: "weg, fort – z. B. abwaschen, abgiessen"
    # facultatifs :
    # statut: "vérifié"
    # verifie_le: "2027-01-20"
    # reponses:              # réponses acceptées explicites
    #   - "…"
    # aide: "Eine Eselsbrücke in einer Zeile."   # voir « L'aide d'un élément »
    # confondu_avec: "<id d'une autre carte du cours>"
    # distracteurs:          # mauvaises réponses écrites ; l'un des deux côtés suffit
    #   recto:
    #     - "…"
    #   verso:
    #     - "…"
    # emploie: ["<id d'une carte à comprendre avant>"]   # voir « Les notions »
    # questions:             # voir « Les niveaux d'une notion »
    #   - id: "<8 caractères>"
    #     niveau: "discerner"
    #     question: "…"
    #     reponse: "…"
    #   - id: "<8 caractères>"
    #     niveau: "expliquer"    # ou "transferer"
    #     question: "…"
    #     points:            # deux au moins
    #       - "…"
    #       - "…"
    #     aide: "…"            # facultatif, comme `emploie`
    # explication:           # voir « L'explication d'une notion »
    #   idee:
    #     - texte: "…"
    # definition:            # voir « Une définition en points »
    #   indispensables:      # de deux à quatre
    #     - "…"
    #     - "…"
    # musique:               # voir « Un extrait de musique » et « Un tirage de notes »
    #   question:
    #     portee: "sol"
    #     notes: "C D E"
```

Règles des cartes :
- `numero` est un entier positif, unique dans le cours.
- `manuel`, `chapitre` et `unit` : voir « Les manuels ».
- `type` est une clé de `types_de_carte`.
- `recto` et `verso` ne sont pas vides, ne commencent ni ne finissent par un espace, et ne
  contiennent ni tabulation ni saut de ligne.
- `recto` est unique dans le module, sauf pour une carte à extrait de question (voir « Un extrait de musique »).
- `reponses`, si elle est présente, est une liste non vide de textes non vides. Elle remplace les
  alternatives que l'on tire du recto :
  - on accepte alors `canonique(recto)` et le `canonique` de chaque réponse (la forme canonique est
    celle de `src/domaine/cartes/reponses.ts`) ;
  - elle compte aussi pour le test de fuite, qui décide si l'unité inverse de la carte existe : il
    se fait avec les mêmes réponses (`canonique(recto)` et celles de `reponses`), et non avec les
    alternatives du recto.
- `aide`, si elle est présente (M6), est un texte d'une ligne : non vide, sans espace de bord,
  sans tabulation ni saut de ligne, de 300 caractères au plus (comptés comme JavaScript les compte).
  Elle est montrée après une faute, ou à un rebelle (« L'aide d'un élément », M9).
  Elle est un texte du cours : elle entre dans la liste à relire, dans les textes que `contenus:client`
  cherche dans le client construit et dans l'instantané de référence, sous le statut de sa carte.
  Ajouter une aide à une carte « vérifiée » est une modification de contenu comme une autre, que la
  PR de contenu juge : aucun mécanisme ne rétrograde le statut.
- `confondu_avec`, si elle est présente (M6), est l'identifiant d'une autre carte du cours, de
  n'importe quel module de cartes (le contrôle attend que tous les modules soient lus). Sont
  refusés, chacun avec son message : un identifiant qui n'est pas celui d'une carte du cours (une
  carte retirée, ou un autre élément, en est un cas) et celui de la carte elle-même. Le lien n'est
  pas réciproque d'office : chaque carte écrit le sien. La liste à relire et l'instantané le
  portent ; la liste à relire montre le recto de la carte visée.
- Le client lit ces deux clés sans rigueur : la garde du cours servi ne les nomme pas, une `aide`
  qui n'est pas un texte ou un `confondu_avec` qui ne désigne aucune carte du cours servi ne
  s'affichent pas, et le cours reste utilisable. **Un cours monté ne reçoit ces clés
  qu'à partir de la version qui suit la première étiquette posée après la `v0.19.0`** : le module
  est strict, et l'image précédente, que le retour arrière remet en service, les refuserait
  (invariant 8).
  Le cours d'exemple, qui est dans l'image, les écrit.
- `distracteurs`, si elle est présente (lot F2), est un objet qui porte `recto` (de faux termes,
  proposés quand on demande le terme), `verso` (de fausses définitions, proposées quand on demande la
  définition), ou les deux. Chaque côté est une liste non vide de textes qui suivent la règle du
  recto. On l'écrit là où un piège existe : un pluriel, un genre, une orthographe, un préfixe proche.
  - Sont refusés, sans que le message cite le texte : deux distracteurs de même forme canonique ; un
    faux terme que la carte accepte comme réponse ; une fausse définition qui ne dit rien d'autre que
    le verso, sa parenthèse comprise (sur une carte `q` ou `g`, une liste incomplète est bien fausse, et admise) ; un faux terme sur une carte sans sens inverse, où il ne servirait jamais.
  - Ce sont des textes du cours, sous le statut de leur carte : ils sont dans la liste à relire, dans
    les textes que `contenus:client` cherche et dans l'instantané de référence.
- Une question à choix (Quiz, Prüfung, pré-test) propose, dans l'ordre et jusqu'à trois : les
  distracteurs écrits ; la carte de `confondu_avec`, dans un sens ou dans l'autre, si elle est parmi
  les cartes du tirage ; des cartes tirées parmi les six qui ressemblent le plus à la question ou à la
  réponse, du même `type` d'abord (`src/domaine/seances/quiz.ts`, `proximite.ts`).
  - Une carte qui partage avec la question un terme ou une glose de sa définition n'est pas proposée :
    elle serait juste. Les gloses sont les parties de la définition, avant « – » et hors
    parenthèses, séparées par `,`, `;` ou `/` (la virgule d'un nombre ne sépare rien). Les
    `reponses` de la carte comptent parmi ses termes. Dans un petit chapitre, il peut alors rester
    moins de quatre options. S'il ne restait que la bonne réponse, ces cartes reviennent, sauf celles
    que la question accepte : un distracteur écrit l'évite.
- **Un cours monté ne reçoit `distracteurs` ni `seuil_note_4` (module `examen`) qu'à partir de la
  version qui suit la première étiquette posée après le lot F2** : comme pour `aide`, l'image
  précédente les refuserait (invariant 8). Le client lit les deux sans rigueur : une valeur illisible
  est ignorée. Le cours d'exemple, qui est dans l'image, les écrit.
- Saisie d'une carte (sens « définition vers terme ») : une lettre fausse, en trop ou en moins est
  tolérée et signalée sur une réponse d'au moins six caractères, comptés après le repli de « ae »,
  « oe » et « ue » ; « ue » vaut « ü ». Un ou plusieurs trémas oubliés ou en trop (« u » pour « ü »,
  « ü » pour « u ») sont de même tolérés et signalés, quelle que soit la longueur, sauf si la saisie
  ou une réponse de la carte s'écrit avec « ae », « oe » ou « ue ». Un tréma oublié et une lettre
  fausse ne se cumulent pas : c'est faux. Aucune des deux tolérances ne joue si la saisie est la
  réponse d'une autre carte, sauf d'une carte sans sens inverse, qui n'est pas dans l'index. La
  Prüfung reste stricte.

## Module `morphologie`

```yaml
type: "morphologie"
id: "<id>"
titre: "Wortbaukasten"
statut: "source"
chapitres: ["<id module cartes 8>", "<id … 9>", "<id … 10>"]
morphemes:
  - id: "<id>"
    categorie: "s"           # p, s ou x
    forme: "koch"
    sens: "mit Hitze garen"
mots:
  - id: "<id>"
    mot: "Kocherei"
    segments:
      - texte: "Koch"
        morpheme: "<id du morphème>"
    sens: "Ort, an dem gekocht wird"
```

Règles de la morphologie :
- `chapitres` désigne des modules `cartes` du même cours ;
- `segments[].morpheme` désigne un morphème du même module ;
- `mot` est unique dans le module ;
- la concaténation des `texte` des segments, en minuscules, est égale à `mot` en minuscules ;
- une question sur le sens d'un morphème n'en propose pas un autre qui a une glose en commun avec la
  réponse (V1), comme pour une carte (« Module `cartes` »). Deux morphèmes de même sens s'écartent donc
  l'un de l'autre quand leur `sens` partage une partie, écrite de la même façon.

## Module `schema`

Un fichier YAML et son SVG.

```yaml
type: "schema"
id: "<id>"
titre: "Der Kochherd"
manuel: "<id d'un manuel de cours.yaml>"   # facultatif : voir « Les manuels »
statut: "source"
dessin: "herd.svg"
note: "…"
points:
  - id: "<id>"
    x: 211
    y: 40
    terme: "Kochplatte"
    sens: "runde Fläche, die den Topf erhitzt"
```

Le fichier SVG a exactement ce cadre. `<intérieur>` est gardé à l'octet près :

```
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 340">\n<intérieur>\n</svg>\n
```

Règles des schémas :
- `viewBox` est faite de 4 nombres séparés par une espace ;
- chaque point vérifie `x >= 8`, `y >= 8`, `x <= w - 8` et `y <= h - 8`, où `w` et `h` sont la
  largeur et la hauteur de la `viewBox` ;
- deux points sont distants d'au moins 19 ;
- `terme` est unique dans le schéma ;
- dans l'intérieur, chaque balise se ferme, par `/>` ou par la balise de son nom ;
- une forme ou un mot sans couleur prend celle du texte, et les classes de la feuille de style (`o`, `air`,
  `thin`…) suivent le thème : une couleur écrite en dur se relit aussi en mode sombre.

## Module `texte-annote`

Les comptes rendus.

```yaml
type: "texte-annote"
id: "<id>"
titre: "Berichte"
statut: "à vérifier"
description: "…"          # facultative : le sous-titre de l'aperçu
consigne: "…"             # facultative : le texte en tête de l'onglet
reussite: 0.8
textes:
  - id: "<id>"
    titre: "…"
    texte: "… [[EL|Esslöffel|<id du jeton>]] …"
    questions:
      - id: "<id>"
        question: "Ist die Suppe gesalzen?"
        reponse: "Nein"
        distracteurs:
          - "…"
          - "…"
          - "…"
```

Règles des comptes rendus :
- **Proposé dans « Heute »** : un texte s'y propose quand ses mots sont connus. Pour qu'il puisse l'être, la moitié
  de ses termes au moins s'écrivent comme le recto d'une carte du cours (M32-D4, `docs/conception/lot-m32.md`).
- **Plusieurs modules** : un cours peut ranger ses comptes rendus en plusieurs modules, un par étape du
  planning par exemple. Ils partagent un onglet, au titre du premier ; la liste des textes y fait un groupe par
  module, et une étape à venir garde les siens hors de l'examen. La `consigne`, `reussite` et les autres sens
  proposés pour un jeton sont ceux du module : il lui faut au moins quatre sens différents. L'application les
  lit depuis la version qui suit la `v0.37.0` ; les versions d'avant refusent le deuxième module.
- **Réussite** : `reussite` est obligatoire. C'est un nombre de 0 (exclu) à 1 (inclus), la part de
  réponses justes à partir de laquelle un texte est réussi. Le prototype prend 0.8.
- **Jetons** : chaque jeton s'écrit `[[forme|sens|id]]`, sans `|` ni `]` dans la forme, le sens ou
  l'identifiant. Aucun `[[` ni `]]` ne reste hors d'un jeton. L'identifiant d'un jeton est un
  identifiant comme les autres : unique, et dans `ids.lock`.
- **Questions** : exactement 3 distracteurs, distincts, dont aucun n'est égal à la réponse.
- **À l'oreille** : dans un cours de langue, un texte qui a tous ses sons (« Les sons ») s'écoute d'abord.
  Ses questions se posent sans le texte, puis il se montre et ses termes se traduisent. Une question doit donc
  se résoudre en écoutant, sans avoir vu les sens des termes.

## Module `exercices`

La grammaire, matérialisée.

```yaml
type: "exercices"
id: "<id>"
titre: "Grammatik"
statut: "source"
familles:
  - code: "artikel"                               # texte libre ; voir ci-dessous
    libelle: "Artikel (Geschlecht des Nomens)"
    options:                                      # facultatif : options de la famille
      - "der"
      - "die"
      - "das"
    regle: "…"                                    # facultatif : règle de la famille
    etape: "<id d'un module>"                     # facultatif : voir ci-dessous
    # compose: …                                  # facultatif : voir « La famille qui compose ses phrases »
    exercices:
      - id: "<id>"
        invite: "___ Pfanne"
        reponse: "die"
        # facultatifs, ils surchargent ceux de la famille :
        # options: […]
        # regle: "Nomen auf -e: meist weiblich"
```

Règles des exercices :
- **Code de famille** : le schéma accepte n'importe quel texte. Les codes `plural`, `artikel`,
  `endung`, `schreib` et `abk` sont ceux du premier cours ; un autre cours choisit les
  siens.
- **Type** : un exercice est « à choix » s'il a des options, une fois celles de la famille
  appliquées. Sinon, il est « à taper ».
- **Options** : elles sont distinctes et contiennent la réponse.
- **Étape** : `etape` dit la semaine où la famille se travaille, par l'identifiant d'un module que cite l'étape
  du planning (sa fiche, par exemple) : un titre se corrige, un identifiant jamais. Un module qu'aucune étape ne
  cite est refusé. Elle sert dans un cours de langue, à la règle de la semaine (ancrage#490).

**Un cours monté ne reçoit `etape`, ni `regle` sur une partie de fiche (voir « Module `feuille` »), qu'à partir
de la version qui suit la première étiquette posée après la `v0.40.0`** : les schémas sont stricts, et l'image
précédente, où ramènerait un retour arrière, les refuserait (invariant 8).

### La famille qui compose ses phrases

Dans un cours de langue, une famille peut porter `compose` (ancrage#491) : l'application y compose des phrases
neuves, pour réviser la règle une fois les exercices faits. Elle ne conjugue ni n'accorde rien : tout est écrit.

```yaml
    regle: "Nach «mit» steht der Dativ."          # obligatoires ici, comme `etape`
    etape: "<id d'un module>"
    compose:
      id: "<id>"                                  # l'identifiant de la règle, au journal
      invite: "{debut} ___ {nom}. ({nom.base} {nom})"
      reponse: "{nom.datif}"
      formes:                                     # facultatif : des champs que des mots partagent
        m: { base: "der", datif: "dem" }
        f: { base: "die", datif: "der" }
      places:
        debut:
          - texte: "Ich grabe mit"
            sens: ["outil"]
          - texte: "Ich komme mit"
        nom:
          - { texte: "Spaten", forme: "m", sens: ["outil"] }
          - { texte: "Katze", forme: "f", sens: ["animal"] }
      fautes:
        - code: "cas"
          nom: "der falsche Fall"
          reponses: ["{nom.base}"]
          explication: "Nach «mit» der Dativ: {nom.base} wird {nom.datif}."
```

- **Modèles** : `{place}` cite le texte du mot tiré, `{place.champ}` un de ses champs. Un champ est un texte, sous
  le nom qu'on veut ; ceux de sa `forme` s'y ajoutent, et le sien l'emporte. Un champ cité manque-t-il à un seul
  mot, la vérification refuse.
- **Sens** : deux mots de deux places vont ensemble si l'un des deux n'a pas de `sens`, ou s'ils en partagent un.
  C'est ce qui écarte les phrases absurdes : « Ich grabe mit ___ Katze » ne sort pas.
- **Réponse** : avec des `options` dans la famille, elle se choisit, et chaque réponse est l'une d'elles ; sinon,
  elle se tape.
- **Fautes prévues** : dans l'ordre, la première dont une réponse est celle de la personne la nomme. Son `nom` se lit au bilan, quand elle
  revient. Le `code` va au
  journal (ADR-0027) : des minuscules sans accent et des tirets, 20 caractères au plus, et il ne change plus. Une
  autre faute montre la bonne réponse et la règle.
- **Ce que la vérification refuse** : moins de trente phrases, plus de 5 000 combinaisons, une même phrase deux fois,
  une phrase à deux réponses, une faute égale à la réponse.
- **Relire** : `contenus:phrases` écrit la liste.

**Un cours monté ne reçoit `compose` qu'à partir de la version qui suit celle qui la connaît** (invariant 8).

## Module `feuille`

Les fiches de la semaine (« Arbeitsblätter »), une par Unit, après leur correction en classe. Une
feuille est faite de parties, une partie de tâches, et une tâche d'éléments. Chaque élément reçoit
une réponse : il a son identifiant, et son statut.

```yaml
type: "feuille"
id: "<id>"
numero: 1                  # le numéro de la Unit
titre: "Unit 1 – In der Küche"
statut: "à vérifier"
parties:
  - titre: "Teil A: Zuordnungsaufgaben"
    # regle: true            # facultatif : voir « La partie qui enseigne la règle »
    taches:
      - id: "<id>"
        genre: "appariement"
        consigne: "Ordnen Sie die Begriffe den richtigen Definitionen zu."
        paires:
          - id: "<id>"
            terme: "Sieb"
            cible: "Teigwaren abgiessen"
            # facultatifs :
            # explication: "Eine Erklärung in einer Zeile."   # voir « Explications »
            # statut: "vérifié"
            # verifie_le: "2026-10-26"
```

Une tâche a un `id`, un `genre` et une `consigne`, puis les champs propres à son genre :

| Genre | Champs propres |
| --- | --- |
| `appariement` | `paires` : `id`, `terme`, `cible`, `explication` facultative |
| `classement` | `categories` (une liste de textes), et `elements` : `id`, `terme`, `categorie` |
| `qcm` | `questions` : `id`, `question`, `reponse`, `distracteurs` (2 ou 3), `explication` et `explications_distracteurs` facultatifs |
| `vrai-faux` | `affirmations` : `id`, `affirmation`, `vrai` (`true` ou `false`), `correction` facultative |
| `trous` | `liste` facultative (la liste de mots), et `phrases` : `id`, `texte` avec ses `___`, `reponses` dans l'ordre des trous, `variantes`, `ordre_libre`, `exacte` et `explication` facultatives |
| `orthographe` | `mots` : `id`, `fautif`, `reponse` |
| `ouverte` | `questions` : `id`, `question`, `reponse` (la réponse modèle) |

Règles des feuilles :
- **Numéro** : `numero` est un entier positif, unique parmi les feuilles du cours. Une feuille peut
  porter le numéro d'un module de cartes.
- **Genres** : un genre inconnu est refusé, et une tâche n'admet que les clés de son genre.
- **Identifiants** : la feuille, chaque tâche et chaque élément ont le leur, unique et dans
  `ids.lock`.
- **Statuts** : celui de la feuille vaut pour ses éléments ; un élément peut le surcharger (voir
  « Statuts »). Une tâche n'a pas de statut.
- **Parties, tâches, éléments** : une feuille a au moins une partie, une partie au moins une tâche,
  et une tâche au moins un élément.
- **La partie qui enseigne la règle** : `regle: true`, sur une partie, dit que ses tâches travaillent la règle de
  la semaine et que leur consigne l'explique (ancrage#490). Une partie ne l'écrit que pour dire oui, et une fiche
  à venir ne la connaît pas. La version qui l'admet dans un cours monté est celle d'`etape` (module `exercices`).
- **Appariement** : `terme` est unique dans la tâche, et `cible` aussi.
- **Classement** : `terme` est unique dans la tâche, chaque catégorie n'est écrite qu'une fois dans
  `categories`, et `categorie` est l'une des `categories` de la tâche.
- **QCM** : 2 ou 3 distracteurs, distincts, dont aucun n'est égal à la réponse : la question a
  trois ou quatre choix, comme sur le papier (ancrage#133). **Un cours monté ne reçoit une question
  à trois choix qu'à partir de la version qui suit la première qui les connaît**, soit la première
  étiquette posée après la PR d'ancrage#133 : l'image d'avant, que le retour arrière remettrait en
  service, refuse deux distracteurs comme trois options (invariant 8).
- **Trous** : un trou s'écrit `___`, exactement trois tirets bas : une suite de quatre ou plus est
  refusée, car elle se lirait comme un trou collé à un tiret bas. Une phrase a au moins une réponse,
  et autant de trous que de `reponses`. Avec une `liste`, chaque mot n'y est écrit qu'une fois, et
  chaque réponse en est un, écrit à l'identique ; sans liste, chaque trou se tape.
- **Variantes** (V1) : `variantes`, sur une phrase qui se tape, donne les autres réponses admises :
  une liste par trou, dans l'ordre des trous, vide (`[]`) pour un trou qui n'en a pas. On n'y écrit
  que ce qui est aussi juste que la réponse, jamais une faute courante.

  ```yaml
  texte: "Den Teig knetest du in einer grossen ___."
  reponses:
    - "Schüssel"
  variantes:
    - ["Schale", "Teigschüssel"]
  ```

  Sont refusés, sans que le message cite le texte : des variantes dans une tâche à `liste`, où le mot
  se choisit ; un nombre de listes autre que celui des `reponses` ; des listes toutes vides ; un texte
  vide ou à espaces de bord ; une variante qui, comparée comme une saisie, vaut déjà la réponse ou une
  autre variante du trou. Après une faute, l'écran montre la réponse, pas ses variantes. Ce sont des
  textes du cours : la liste à relire et l'instantané de référence les portent, et `contenus:client`
  les cherche. Le client les lit sans rigueur : une valeur illisible est ignorée. **Un cours monté ne
  reçoit cette clé qu'à partir de la version qui suit la première étiquette posée après le lot V1** :
  l'image précédente la refuserait (invariant 8). Le cours d'exemple, qui est dans l'image, l'écrit.
- **Ordre libre** (V2) : `ordre_libre: true`, sur une phrase d'au moins deux trous, avec ou sans
  `liste`, admet ses réponses dans tous les ordres, chacune une fois. Une variante suit sa réponse.

  ```yaml
  texte: "Für einen einfachen Brotteig brauchst du vor allem ___ und ___."
  reponses:
    - "Mehl"
    - "Wasser"
  ordre_libre: true
  ```

  Sont refusées : la clé sur une phrase à un trou, et deux trous qui admettent la même réponse,
  variantes comprises. La clé vaut pour tous les trous de la phrase : quand un seul garde sa place,
  elle ne convient pas.
- **Graphie exacte** (V2) : `exacte: true`, sur une phrase qui se tape, juge ses trous comme un mot
  d'`orthographe` : la casse, les accents, les tirets et la ponctuation comptent, et c ne se confond
  ni avec k ni avec z. Une majuscule admise s'écrit dans `variantes` (« K » pour « k »), comparées de
  même. La clé est refusée dans une tâche à `liste`, où le mot se choisit déjà à l'identique.

  Ces deux clés ne s'écrivent qu'à `true` : sans elles, la phrase est jugée comme avant. Le client les
  lit sans rigueur, et la liste à relire les dit. **Un cours monté ne les reçoit qu'à partir de la
  version qui suit la première étiquette posée après le lot V2** : l'image précédente les refuserait
  (invariant 8). Le cours d'exemple, qui est dans l'image, les écrit.
- **Orthographe** : `fautif` diffère de `reponse`.
- **Lien** (ancrage#495) : `lien`, sur une tâche de n'importe quel genre, ouvre une page extérieure, hors de
  l'application : une vidéo, une émission, un article. Il s'affiche sous la consigne, avec le nom de son site.

  ```yaml
  consigne: "Antworte in einem ganzen Satz."
  lien:
    texte: "Anleitung zum Rüsten ansehen"
    adresse: "https://example.org/gemuese-ruesten"
  ```

  `texte` suit la règle d'un texte de carte : non vide, d'une ligne, sans espace de bord. `adresse` est une
  adresse complète en `https://`, sans espace ni identifiant de connexion ; toute autre est refusée. Rien ne
  vérifie que la page existe. Ce sont des textes du cours : la liste à relire et l'instantané de référence les
  portent, et `contenus:client` les cherche. Le client n'affiche pas un lien mal formé. Une fiche à venir
  n'admet pas la clé. **Un cours monté ne la reçoit qu'à partir de la version qui suit la première étiquette
  posée après la `v0.40.0`** : l'image précédente la refuserait (invariant 8). Le cours d'exemple, qui est dans
  l'image, l'écrit.
- **Explications** (M10) : `explication` d'une paire d'appariement, d'une question `qcm` ou d'une
  phrase à trous dit pourquoi la bonne réponse est la bonne. Elle suit la règle de l'`aide` d'une
  carte : un texte non vide, d'une ligne, sans espace de bord, de 300 caractères au plus.
  `explications_distracteurs`, sur une question `qcm`, est un objet dont chaque clé est un
  distracteur de la question, écrit à l'identique ; la clé s'écrit entre guillemets doubles, comme
  tout texte, mais la validation ne contrôle pas ses guillemets : une clé qui, lue, ne nomme aucun
  distracteur est refusée. La valeur suit la règle d'une `explication`. L'objet est partiel, mais
  jamais vide ; l'erreur d'une entrée, clé ou valeur, se situe par le rang de sa clé dans l'ordre
  écrit, compté depuis 0, jamais par son texte. La `correction` d'une affirmation ne change pas :
  une affirmation, un élément à classer, un mot ou une question ouverte n'ont pas d'explication, et
  une clé écrite là est refusée comme toute clé inconnue. Ces textes sont des textes du cours : la
  liste à relire et l'instantané de référence les portent, et `contenus:client` les cherche dans le
  client construit. Le client les lit sans rigueur : une valeur qui n'est pas un texte ne s'affiche
  pas, et le cours reste utilisable. **Un cours monté ne reçoit ces clés qu'à partir de la version
  qui suit la `v0.22.0`**, la première qui les connaît, soit la `v0.22.1` : les schémas sont stricts, et l'image
  précédente, que le retour arrière remet en service, les refuserait (invariant 8). Le cours
  d'exemple, qui est dans l'image, les écrit.

**Quand une explication paraît** (M10). Dans Arbeitsblätter, celle du distracteur choisi paraît juste
après le choix ; celle de la bonne réponse, après une faute ou à un rebelle (M9, « L'aide d'un
élément »), dans un bloc « Erklärung » qu'un lecteur d'écran annonce. Celle d'une phrase à trous et
celle d'une paire paraissent après « Prüfen », selon la même règle, sans annonce : « Prüfen » en fait
paraître plusieurs d'un coup. Dans « Heute », celle d'un QCM paraît de même, entre les options et
« Weiter ». Dans « Ergebnis », celle de la bonne réponse paraît toujours, et celles des distracteurs
après une dernière réponse fausse, ce qui est faux d'abord. Jamais dans le Quiz, la Prüfung ni le
pré-test. Dans la liste « Schwierige Begriffe » de Fortschritt, l'explication d'un QCM rebelle sert
d'aide.

Comment l'application juge une réponse (F1-D4, F1-D5), dans l'onglet comme dans la Prüfung :
- **Orthographe** : la saisie et `reponse` se comparent en forme Unicode NFC, sans les espaces de
  bord, et les espaces internes réduits à un. La casse et les accents comptent : « kartoffel »
  est faux pour « Kartoffel ».
- **Trous sans liste** : chaque trou se compare comme une réponse de carte dans la Prüfung (`canonique`, sans « ue » ni
  faute tolérée). La casse,
  les guillemets, la ponctuation de fin (`. … ! ?`), les tirets de bord, ae/ä et oe/ö ne comptent
  pas ; la virgule, les deux-points et les parenthèses comptent. Entre deux nombres, « bis »,
  « - » et « – » se valent, avec ou sans espaces : « 4 bis 6 » est juste pour « 4-6 ». Tout autre tiret
  vaut une espace, sauf un signe moins (« auf -18 ») : « Back Ofen » est juste pour « Back-Ofen »,
  mais « Backofen » est faux. « ß » vaut
  « ss ». Une des `variantes` du trou est juste aussi. Enfin, la lettre c se confond
  avec k (avec z devant e, i, y, ä, ö). Ainsi « c » est jugé juste pour un trou dont la réponse
  est « k » : une phrase qui porte sur ces lettres s'écrit avec `exacte` (V2), ou avec une `liste`.
- **Trous avec liste, QCM, vrai/faux** : le choix doit être l'option, à l'identique.
- **Phrase à plusieurs trous** : c'est un seul élément, juste si chacun de ses trous l'est. Les trous
  se jugent un par un, dans l'ordre : le premier trou contre la première des `reponses`, et ainsi de
  suite, sauf à l'`ordre_libre` (V2), où chaque réponse vaut dans n'importe quel trou. La Prüfung ne pose que les phrases à un trou.
- **La phrase d'avant** (V1) : dans la Prüfung, une phrase dont la première proposition porte un mot
  de renvoi (« Dort », « Sie », « Dieses »… ; « il », « cette »… en français ;
  `src/domaine/feuilles/contexte.ts`) s'affiche avec la phrase qui la précède dans sa tâche, et
  celle-ci de même avec la sienne. Leurs trous sont remplis, sauf ceux dont la réponse est celle
  d'une question de l'examen, montrés « … » ; la réponse d'une phrase à trou de l'examen y est cachée
  de même, où qu'elle soit écrite.

## Module `feuille-a-venir`

La fiche d'une Unit **avant** sa correction en classe (lot F4) : le fichier de la feuille de sa
Unit, écrit sans aucune réponse, parce que le transcripteur n'a pas encore la correction. Sa forme
est celle d'une feuille, privée de tout ce qui parle de la réponse : ni réponse, ni explication, ni
`correction`, ni statut.

```yaml
type: "feuille-a-venir"
id: "<id>"
numero: 2                  # le numéro de la Unit
titre: "Unit 2 – Am Herd"
parties:
  - titre: "Teil A: Zuordnungsaufgaben"
    taches:
      - id: "<id>"
        genre: "appariement"
        consigne: "Ordnen Sie die Begriffe den richtigen Definitionen zu."
        paires:
          - id: "<id>"
            terme: "Bratpfanne"
        cibles: ["Ein Spiegelei braten"]
```

| Genre | Champs propres |
| --- | --- |
| `appariement` | `paires` : `id`, `terme` ; et `cibles`, la liste des cibles, une par paire, dans l'ordre du papier |
| `classement` | `categories`, et `elements` : `id`, `terme` |
| `qcm` | `questions` : `id`, `question`, `options` (3 ou 4, dans l'ordre du papier) |
| `vrai-faux` | `affirmations` : `id`, `affirmation` |
| `trous` | `liste` facultative, et `phrases` : `id`, `texte` avec ses `___` |
| `orthographe` | `mots` : `id`, `fautif` |
| `ouverte` | `questions` : `id`, `question` |

Règles des fiches à venir :
- **Aucune réponse** : toute autre clé, une réponse, une explication, une `correction`, un
  `statut` ou un `verifie_le`, à la fiche comme à un élément, est refusée comme une clé inconnue,
  avec son lieu.
- **Rien à vérifier** : une fiche à venir n'a pas de statut, et ne compte jamais parmi les éléments
  « à vérifier » (invariant 9). La liste à relire n'en montre rien.
- **Numéro** : unique parmi toutes les feuilles du cours, à venir comprises. Une fiche à venir peut
  porter le numéro d'un module de cartes.
- **Identifiants** : la fiche, chaque tâche et chaque élément ont le leur, tiré par `contenus:id`
  et inscrit dans `ids.lock` dès la fiche à venir.
- **Structure** : celle d'une feuille. Au moins une partie, une tâche, un élément ; les termes
  uniques dans leur tâche ; les cibles uniques, et autant de cibles que de paires ; les catégories
  écrites une fois ; les 3 ou 4 options distinctes (à l'identique) ; un trou en `___`, rien de plus
  long ; une `liste` sans doublon.
- **Ce que les réponses imposaient** : une phrase a au moins un trou, un classement au moins une
  catégorie, et une `liste`, si elle est écrite, au moins un mot.
- **Servie sans réponse** : le serveur la sert sous le type `feuille-a-venir`, les choix dans
  l'ordre écrit ; ses textes sont des textes du cours, que `contenus:client` cherche dans le client
  construit. L'instantané de référence la range sous `fichesAVenir`, une clé qui n'existe que si le
  cours en a une.

**Le passage à la feuille corrigée.** Quand la correction arrive, le même fichier devient une
`feuille` : les identifiants restent, la ligne `type` change, et les réponses s'ajoutent à leurs
éléments (la `cible` de chaque paire, la `categorie` de chaque élément, la `reponse` et les
`distracteurs` de chaque question, le `vrai` de chaque affirmation, les `reponses` de chaque
phrase, la `reponse` de chaque mot et de chaque question ouverte), avec le `statut` de la feuille.
Les `cibles` et les `options` disparaissent.

**La correction attend « Abgeben ».** Une fiche corrigée qu'une personne n'a pas commencée se
remplit d'abord en entier, comme une fiche à venir, et sa correction ne se voit qu'une fois rendue.
Il en va de même d'une fiche à venir commencée, pas encore rendue quand sa correction arrive
(ancrage#241, `src/domaine/feuilles/premier-passage.ts`).

**La version.** La `v0.26.0` est la première qui connaît le type : elle contrôle la fiche à venir
sans la montrer. La version qui la suit la montre dans « Arbeitsblätter », la fait remplir et
rendre, puis juge les saisies d'une fiche rendue quand elle arrive corrigée. Un cours monté ne reçoit une fiche à
venir qu'une fois cette version suivante en service en prod (invariant 8) : l'image qu'un retour
arrière remet alors en service est la `v0.26.0`, qui la lit ; l'image d'avant la refuserait. Sur
le staging, qui suit `main`, elle s'essaie plus tôt. Le cours d'exemple, qui est dans l'image, en
porte une (`kueche/feuilles/blatt-02.yaml`).

## Module `examen`

Les réglages de l'examen blanc (« Prüfung »). Ce n'est pas un contenu à relire : le module n'a
pas de `statut`, ni de `verifie_le`, ni de `description`, et il ne compte jamais pour « à
vérifier ». Il a un `id`, verrouillé comme les autres. Au plus un par cours.

```yaml
type: "examen"
id: "<id>"
titre: "Prüfung"
tailles: [20, 30, 50]
taille_par_defaut: 30
secondes_par_question: 45
minutes_minimum: 5
note_suffisante: 4
seuil_chapitre: 0.6
seuil_note_4: 0.55    # facultatif
tirage:
  schema: 0.10
  texte: 0.17
  exercice: 0.25
  feuille: 0.35
  mot: 0.12
  direct: 0.45
  a_taper: 0.72
```

Toutes les clés sont obligatoires, sauf `seuil_note_4`, et toute autre clé est refusée.

| Clé | Règle |
| --- | --- |
| `titre` | Un texte : le libellé de l'onglet. |
| `tailles` | Les nombres de questions proposés : au moins un, des entiers positifs, strictement croissants. |
| `taille_par_defaut` | L'une des `tailles`. |
| `secondes_par_question` | Un entier positif : le temps accordé par question, quand l'examen est chronométré. |
| `minutes_minimum` | Un entier positif : la durée minimale d'un examen chronométré. |
| `note_suffisante` | Un nombre de 1 à 6 : la note à partir de laquelle l'examen est réussi. |
| `seuil_chapitre` | Un nombre de 0 (exclu) à 1 (inclus) : la part de réponses justes à partir de laquelle un chapitre est réussi. |
| `seuil_note_4` | Facultatif (lot F2). Un nombre entre 0 et 1, exclus : la part de réponses justes qui donne la note 4. La note suit deux droites, 0 % → 1, ce seuil → 4, 100 % → 6, arrondie ensuite au demi-point : 3,75 donne donc déjà 4, un peu sous le seuil. Absent, il vaut 0.6. Changer le seuil ne change pas les notes passées : le journal garde chaque note. |
| `tirage` | Les sept seuils ci-dessous. |

Les seuils du `tirage` sont ceux du prototype, sauf `feuille`, venu avec les feuilles (F1-D6). Ils
sont tous dans [0, 1].
- `schema`, `texte`, `exercice` et `feuille` se cumulent : `schema` ≤ `texte` ≤ `exercice` ≤
  `feuille`. Un nombre au hasard choisit une question de module : sous `schema` elle porte sur un
  schéma, sous `texte` sur un compte rendu, sous `exercice` sur un exercice de grammaire, sous
  `feuille` sur un élément d'une feuille. Seuls y viennent un `qcm`, une affirmation d'un
  `vrai-faux`, une phrase de `trous` qui n'a qu'un trou (F1-D5) et un mot d'`orthographe` ; une
  phrase avec liste se choisit dans la liste, une phrase sans liste et un mot se tapent. Avec
  `feuille` égal à `exercice`, aucune question de feuille n'est tirée.
- `mot`, `direct` et `a_taper` se lisent sur un autre nombre au hasard : sous `mot` la question
  porte sur un mot du Wortbaukasten ; sinon sur une carte, dans le sens direct sous `direct`, dans
  le sens inverse au-delà. Une carte inverse tirée à `a_taper` ou plus se tape.

`feuille` est obligatoire dans `examen.yaml`, mais facultatif dans ce que l'API sert : le contenu
mis en cache par la version précédente n'en a pas. Absent, il vaut `exercice`.

## Les sons

`<cours>/sons/<clé>.mp3` : ce que la voix dit de la question et de la réponse de chaque carte,
et du thème qui l'annonce : le début du titre de son chapitre, avant « · » ou « / »
(ADR-0017). La clé, 16 chiffres hexadécimaux, est l'empreinte du texte dit et de la voix
(`src/domaine/ecoute/sons.ts`) : elle ne s'écrit jamais à la main. Un son qui manque n'est pas une
erreur, sa carte ne s'écoute pas. Tout autre fichier du dossier est refusé.

Le texte dit n'est pas le texte écrit (`src/domaine/ecoute/texte-dit.ts`) : une abréviation courante se
dit en toutes lettres, un sigle s'épelle, un suffixe s'annonce, une parenthèse se dit entre deux pauses.
Un texte qui garde un signe ou une abréviation inconnus n'a pas de son, ni aucun texte d'un cours dont
`langue` n'est pas `de`, sauf dans un cours de langue.

Dans un cours de langue (`langue_apprise`), chaque côté se dit par la voix de sa langue, et aucun thème
n'est annoncé (`src/domaine/ecoute/phrase-dite.ts`). Une phrase dont la diction n'est pas sûre reste sans
son : un ordinal au cas incertain (« und der 3. »), une annotation comme « un(e) » ou « (fam.) ». L'écoute prend le sens qui fait dire la langue apprise,
dès qu'il a été vu.

Dans un cours de langue, un texte annoté s'écoute aussi, en entier (`src/domaine/ecoute/repliques.ts`). Un
texte qui commence par « — » est un dialogue : une seconde voix dit la première réplique, celle des cartes lui
répond, et ainsi de suite. Le premier à parler est une femme en allemand, un homme en anglais, et les rôles
alternent toujours. Une
réplique indicible laisse tout le texte sans son.

**Les mots affichés** d'un cours de langue ont aussi leur son, pour s'entendre au toucher (lot LG3). Rien ne
s'écrit au contenu : la commande tire les mots des textes du cours (`src/domaine/ecoute/mots-du-cours.ts`).
Les rectos, leurs distracteurs et les textes annotés sont dans la langue apprise. Ailleurs (une aide, une fiche,
un exercice), un mot prend la langue de la majorité des passages où il est, et un passage celle de la plupart de
ses mots connus. Citer la langue apprise entre « » aide donc ce tri, et un mot qui n'est qu'au milieu du
français reste muet. Un mot qui s'écrit pareil dans les deux langues ne s'entend que dans une phrase de la langue
apprise ; un mot à deux prononciations reste muet. Un cours de langue corrigé demande donc presque toujours de
nouveaux sons : `contenus:sons --verifier` refuse celui à qui il en manque un, et la CI d'un dépôt de données la
lance.

Fabriquer les sons, après une PR qui ajoute ou corrige des cartes ou des dialogues, avec `piper-tts` et `ffmpeg` :

```
corepack pnpm contenus:sons travail.json --contenu <dossier>
python -I scripts/fabriquer-sons.py travail.json <dossier> de_DE-thorsten-high.onnx
```

Le travail nomme la voix de chaque son. Pour un cours de langue, donner aussi `fr_FR-siwis-medium.onnx`,
dans sa version de fin 2026 : son `MODEL_CARD`, à garder à côté, nomme `hifi_tts_92` (ADR-0017). Pour l'anglais,
donner `en_US-ljspeech-high.onnx` ; pour un dialogue, `de_DE-kerstin-medium.onnx` en allemand et
`en_US-norman-medium.onnx` en anglais.

`travail.json` cite les textes du cours : il reste hors des dépôts.

**Un cours monté ne reçoit des sons qu'à partir de la `v0.28.0`** : l'image d'avant refuserait ces
fichiers.

## `ids.lock`

Une ligne par identifiant jamais émis : `<id>`, ou `<id> retiré`, dans l'ordre d'émission. Les
lignes vides et les commentaires `#` (une ligne entière) sont admis.

**Ce fichier est obligatoire** : sans lui, le contenu est refusé, et `contenus:verrouiller` ne le
recrée pas. Il est lu strictement, et ces deux cas sont des erreurs (`ids.lock ligne <n> : …`) :
- une ligne mal formée : autre chose que `<id>` ou `<id> retiré`, y compris avec une espace en
  trop ou un commentaire en fin de ligne ;
- un identifiant qui figure sur deux lignes.

```
# Tous les identifiants jamais émis dans ce contenu (ADR-0003). Ce fichier ne fait que grandir.
# Une ligne par identifiant : « <id> », ou « <id> retiré » quand l'élément a été supprimé.
# Nouvel élément : pnpm contenus:id, puis pnpm contenus:verrouiller.
<id>
<id>
```

**Ce fichier ne fait que grandir.**
- Tout identifiant du contenu doit y figurer.
- Un identifiant qui disparaît du contenu sans être marqué `retiré` est une erreur. Pour
  supprimer un élément à dessein, on ajoute ` retiré` à sa ligne.
- Un identifiant `retiré` ne peut plus être utilisé, et son retrait ne s'annule pas.
- La CI compare le fichier à celui de la base de la PR (`pnpm contenus:verifier --base`) : aucune
  ligne de la base ne disparaît.

## `notice.yaml`

Les valeurs de la notice de confidentialité de l'instance (S1-D7). Le texte de la notice est un
gabarit, dans le code (`src/domaine/notice-gabarit.ts`), dont les trous `{cle}` prennent ces
valeurs. **Ce fichier est obligatoire.**

```yaml
format: 1
date: "2026-11-03"        # le dernier changement des valeurs (AAAA-MM-JJ)
fr:
  responsable: "…"        # les six premières clés remplacent un paragraphe ou une puce entière
  lieu_du_serveur: "…"
  tiers_tunnel: "…"
  tiers_sauvegardes: "…"
  transferts: "…"
  qui_ne_voit_pas: "…"
  sauvegarde_distante: "…" # les quatre dernières, un fragment d'une phrase du gabarit
  tunnel: "…"
  delai_reponse: "…"
  autorites: "…"
de:
  …                       # exactement les mêmes clés
liens:
  - texte: "…"            # une adresse du texte, rendue cliquable
    cible: "https://…"    # ou « mailto:… »
```

- `fr` et `de` portent exactement ces dix clés : une clé absente ou en trop est une erreur. Une
  valeur vide fait disparaître la puce ou le paragraphe qu'elle remplit.
- La cible d'un lien commence par `https://` ou par `mailto:` ; toute autre est une erreur.
- La notice affiche la plus récente de `date` et de la version du gabarit (`NOTICE_VERSION`).
- Une valeur s'affiche telle quelle : un `{…}` ou une balise qu'elle porte n'est ni remplacé ni
  interprété.

## `ponts.yaml`

Les ponts entre les cours (ADR-0028) : une question qui demande ensemble deux notions de deux cours.
Le fichier est facultatif, à la racine, car un pont n'appartient pas à un cours : il ne sort que par
`GET /api/ponts`, pour qui peut lire les deux.

```yaml
format: 1
ponts:
  - id: "pnt00001"
    cours: ["<cours A>", "<cours B>"]      # l'identifiant des deux cours ; le premier est l'attache
    notions: ["<carte A>", "<carte B>"]    # une carte de chaque cours, dans le même ordre
    question: "Qu'ont en commun les deux ?"
    points:                                # au moins deux, à cocher en se corrigeant
      - "Le premier point de la réponse"
      - "Le second"
    aide: "Un indice."                     # facultatif
    statut: "à vérifier"                   # « Statuts » ; avec `verifie_le` une fois relu
```

- Refusés : deux fois le même cours, un cours absent, une notion qui n'est pas une carte du cours nommé
  au même rang, deux ponts pour les deux mêmes notions, deux points identiques, une liste de ponts vide.
- **Le premier cours ne change plus** : les réponses au pont sont rangées à son journal.
  `contenus:verifier --base` refuse un changement. Pour changer, retirer le pont et en écrire un autre,
  avec un identifiant neuf.
- L'identifiant d'un pont est dans `ids.lock`, comme les autres, et se retire de même. Retirer une
  carte qu'un pont emploie demande de retirer le pont aussi.
- Un pont « à vérifier » compte ses deux cours comme tels : sans la dérogation des deux, un groupe ne
  le reçoit pas (invariant 9). `contenus:a-verifier` n'imprime pas les ponts.
- La question et les points restent courts et se répondent sans ouvrir les cartes : ce sont elles que
  l'application montre après une faute.

**Un contenu monté ne reçoit `ponts.yaml` qu'à partir de la version qui suit la première étiquette posée
après la `v0.41.0`** : l'image d'avant refuse ce fichier à la racine.

## Une PR de contenu

Les PR de contenu se font au dépôt de données, et leurs commandes partent du clone du code, voisin
(S3-D4) : voir « Commandes ». Ce dépôt ne reçoit que le cours d'exemple. Les chemins ci-dessous
visent le clone principal des données, `../ancrage-donnees` ; pour une PR qui vit dans un worktree
des données, on y met ce worktree.

- **Avant de pousser**, sur une branche du dépôt de données à jour de `origin/main` (après
  `git fetch` et un rebase), depuis le clone du code :
  `corepack pnpm contenus:verifier --contenu ../ancrage-donnees/contenu --base origin/main`. La CI
  du dépôt de données fait le même contrôle contre la base de la PR.
- **Ajouter un élément** : `contenus:id` tire son identifiant, puis `contenus:verrouiller`
  l'inscrit dans `ids.lock`.
- **Retirer un élément** : supprimer l'élément, et marquer sa ligne `<id> retiré` dans `ids.lock`.
  Ne jamais supprimer une ligne de `ids.lock`.
- **Conflit sur `ids.lock`** entre deux PR de contenu : garder les deux côtés, car le fichier ne
  fait que grandir. Puis relancer `contenus:verifier`.
- **Toute modification** : lancer
  `contenus:reference --references ../ancrage-donnees/references --contenu ../ancrage-donnees/contenu`,
  puis relire dans la PR la différence de l'instantané `references/<cours>.reference.json`.
- **La fiche de la semaine** (les Arbeitsblätter d'une Unit, après sa correction en classe) :
  `/feuille <zip de la Unit>`, compétence du dépôt de données (`.claude/skills/feuille/`), qui ouvre
  sa PR là-bas. Le zip et les fichiers de l'enseignante restent hors des dépôts.
- **Relecture de l'enseignante** : la liste imprimable se génère par
  `corepack pnpm contenus:a-verifier`. Puis passer l'élément en `statut: "vérifié"`, avec
  `verifie_le` dans le même objet (« Statuts »).

## Reporter les corrections faites dans l'application

Une carte corrigée dans l'application (ADR-0024) se montre aussitôt, par-dessus le texte de git. Pour que
git la porte :

1. dans l'administration, « Corrections », télécharger le fichier `corrections-AAAA-MM-JJ.json`. Il cite
   les textes du cours : il reste hors des dépôts ;
2. `corepack pnpm contenus:reporter <fichier> --contenu ../ancrage-donnees/contenu`, sur une branche du dépôt
   de données à jour de `origin/main` ;
3. regarder ce qu'il n'a pas écrit : un champ que git a changé entre-temps se tranche à la main ;
4. finir comme toute PR de contenu, avec `contenus:reference` et, si le cours a des sons, `contenus:sons`.

Une fois l'étiquette de données en service, le serveur voit que git porte ces textes, et les dit reportés.

## Commandes

La CLI de contenu (`src/serveur/contenus/cli.ts`) est un outil du poste et de la CI. Toute commande
lit `exemple-contenu/` par défaut, ou le dossier que donne `--contenu <dossier>`. Un chemin donné se
lit depuis le dossier courant ; le défaut, depuis la racine du dépôt. Pour le cours de l'instance, on
lance la commande depuis le clone de ce dépôt, avec le dépôt de données à côté (S3-D4), par exemple
`--contenu ../ancrage-donnees/contenu`. Depuis le clone des données :
`cd ../ancrage && corepack pnpm …` (`--dir` est refusé par corepack).

- `corepack pnpm contenus:id [n]` tire `n` identifiants neufs (un par défaut).
- `corepack pnpm contenus:verrouiller` ajoute à `ids.lock` les identifiants du contenu qui n'y sont
  pas.
- `corepack pnpm contenus:verifier [--base <réf>]` contrôle tout le dossier de contenu ; avec
  `--base`, il compare aussi son `ids.lock` et les cours d'attache de `ponts.yaml` à ceux de `<réf>`, lus au même chemin, par `git -C <dossier du contenu>` : la base se lit donc dans le
  dépôt du contenu, même si on lance la commande depuis un autre dépôt. Il écrit aussi des
  avertissements, sans changer son code de sortie, et seulement sur un contenu valide : ceux des
  notions (« Les notions »), et chaque question à choix qui montre moins de trois options (deux dans
  un chapitre de deux cartes, une liste de deux mots), car elle se devine. Un vrai/faux n'est pas
  compté, ni un classement, ni un appariement, ni une fiche à venir. `verifier-contenu`, avant une
  mise en ligne, n'en dit rien.
- `corepack pnpm contenus:notions` écrit le graphe des liens `emploie` de chaque cours : les dix cartes
  les plus employées, la plus longue chaîne et les cartes sans lien. Il cite les rectos.
- `corepack pnpm contenus:phrases` écrit, pour chaque règle qui compose ses phrases, les phrases dans l'ordre où
  elles se posent, leur réponse et ce que dit chaque faute prévue : c'est la liste à relire. Au-delà de deux
  cents, il écrit les deux cents premières.
- `corepack pnpm contenus:reference --references <dossier>` régénère l'instantané
  `<cours>.reference.json`, celui des ponts, `ponts.json`, s'il y en a, et celui de la notice composée, `notice.json`, dans `<dossier>` ; leur
  différence se relit dans la PR. `--references` est obligatoire, sans défaut (code 64 sans lui) : au
  dépôt de données, c'est `references/`. `--verifier` compare sans écrire (c'est ce que fait la CI du
  dépôt de données).
- `corepack pnpm contenus:sons [fichier]` compte, par cours, les sons à fabriquer et ceux en trop ; avec
  `fichier`, il y écrit le travail de `scripts/fabriquer-sons.py` (« Les sons »). Avec `--verifier`, il refuse un
  cours de langue à qui il en manque un.
- `corepack pnpm contenus:reporter <fichier>` écrit dans le contenu les corrections faites dans
  l'application, champ par champ, là où git porte encore le texte qu'elles ont corrigé. Il dit ce qu'il
  n'écrit pas, et n'écrit rien si le contrôle refuse le résultat.
- `corepack pnpm contenus:a-verifier [dossier]` écrit la liste imprimable des éléments « à
  vérifier » de chaque cours, en HTML et en PDF (Chromium de Playwright), dans `dossier`
  (`dist/a-verifier` par défaut). Elle est en allemand, pour la relecture sur papier : les cartes et
  la morphologie en tableau, les autres éléments en cadres.
- `corepack pnpm contenus:client [dossier] [--exclure <nom>]… [--toleres <fichier>]` cherche les
  textes des cours, bruts et sous leurs échappements JavaScript, avec les blancs ramenés à une
  espace et sans la ponctuation finale, et les valeurs de la notice, qui ne sortent que par
  `GET /api/notice`. Il cherche dans `dossier` (`dist/client` par défaut, après `build`, service
  worker compris), hors des dossiers nommés à sa racine : il ne doit y en avoir aucun (invariant 3).
  La CI de ce dépôt le lance sur le client construit, avec l'exemple. Celle du dépôt de données le
  lance avec le contenu de l'instance, sur le client construit et sur le `/app` de l'image `:main`,
  hors de `node_modules` (S1-D12, S3-D5).

Dans l'image, `node dist/serveur/cli.js verifier-contenu <dossier> [<en service>]` charge un
dossier de contenu comme le démarrage, et compare son `ids.lock` à celui de `<en service>` s'il en
a un. Elle rend 0 si le contenu est conforme, 2 sinon (une ligne par erreur), 64 en cas d'usage
refusé.
