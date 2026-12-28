# Lot LG1 : un cours de langue, avec du son (ancrage#354)

Le lot LG1 sert un cours où l'on apprend une langue (étude : `EdouardZemb/ancrage-donnees#337`). Une clé du
manifeste, `langue_apprise`, la nomme. Avec elle, une carte se demande dans les deux sens, une phrase se
compare en phrase, et chaque côté se dit par une voix de sa langue. Sans elle, rien ne change : ni écran, ni
unité, ni échéance, ni son. Rien ne change non plus au journal ni à l'API en écriture.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#359 ;
l'implémentation, ancrage#362 (la clé, les deux sens, la saisie, les écrans) et ancrage#366 (l'écoute).

## Ce que le lot reprend

Il fait évoluer l'existant : la carte et sa saisie, le quiz, la Prüfung, l'écoute de « Heute », la
fabrication des sons, les textes annotés, les libellés. Ni onglet, ni écran, ni route, ni table. Sont neufs
la clé, la forme comparée d'une phrase, le mot en cause, et ce que dit la voix française.

Aucun cours de `exemple-contenu/` ne porte la clé : un second cours servi changerait l'accueil et ses
parcours. Un cours inventé, dans une fixture, la porte pour les tests et le parcours
`e2e/mise-a-jour/cours-de-langue.spec.ts`.

## Les décisions

- **LG1-D1. La clé** est `langue_apprise`, facultative, `"de"` ou `"fr"`, différente de `langue`, qui doit
  alors être `"de"` ou `"fr"` : les deux langues sont celles de l'interface et des deux voix. Le recto est
  dans la langue apprise, le verso dans celle du cours. L'API la sert ; un client la lit sans rigueur.
- **LG1-D2. L'unité porte sa langue apprise** (`langueApprise`), absente ailleurs. Tout ce qui juge ou
  compare une réponse lit l'unité, sans rien savoir du cours. `unitesDeCartes` la reçoit par un argument
  obligatoire : `pnpm types` trouve l'appelant qui l'oublie.
- **LG1-D3. Les deux sens.** Le « ? » final ne retire plus le sens inverse. Les identifiants ne changent
  pas : une carte qui gagne ce sens garde la progression du premier. Le type `q` ou `g`, et le « – » du
  recto, gardent leur effet. Une réponse contenue dans la question (« Pizza », « une pizza ») ne retire plus ce
  sens. Une question et son affirmation ne partagent pas leurs réponses : l'index garde le « ? » final.
- **LG1-D4. La forme comparée d'une phrase** est la forme canonique, où virgule, point-virgule et
  deux-points valent une espace, sauf entre deux chiffres (où un point vaut deux-points), où « ß » vaut
  « ss », « œ » « oe », et où l'apostrophe courbe vaut la droite. Une virgule ne sépare plus deux réponses, une
  barre oblique ne le fait qu'entre deux espaces, et une parenthèse peut se taire sans être jamais une
  réponse à elle seule. La Prüfung, le quiz, l'analyse du contenu et le verdict de l'écran emploient la même
  forme ; deux phrases qui n'ont qu'un morceau commun s'opposent dans un quiz.
- **LG1-D5. La lettre fausse.** Une lettre d'écart reste tolérée si elle est dans un seul mot, si les deux
  écritures de ce mot ont cinq lettres au moins, commencent par la même et finissent par les trois mêmes en
  allemand, les quatre mêmes en français, dont les terminaisons sont plus longues. Un article, un possessif,
  un démonstratif, un pronom, la négation « kein » ou « aucun », ou un nombre en chiffres n'a pas cette
  tolérance, ni un mot tapé qui est un autre mot des réponses du cours. Une espace ou un trait d'union en
  trop ou en moins est toléré, mais « 2-3 » n'est pas « 23 ». Un accent oublié aussi, quelle que soit la
  longueur, même s'il fait un autre mot du cours : un clavier français n'a pas de tréma. Un accent de trop,
  ou un autre accent, est une faute, sauf sur une capitale française que le cours écrit nue. La phrase
  entière d'une autre carte est une faute aussi. Limite acceptée : un verbe changé de temps par une seule
  lettre du milieu peut passer. Tout ce qui est toléré est signalé, avec la bonne écriture. La Prüfung ne
  tolère rien.
- **LG1-D6. Le mot en cause.** Après une saisie fausse qui ne diffère d'une réponse écrite que par un mot
  remplacé ou manquant, l'écran nomme le mot attendu, tel qu'il s'écrit. Un seul mot en trop se nomme
  tel qu'il fut tapé.
- **LG1-D7. Deux voix.** Chaque côté se dit par la voix de sa langue : l'allemande d'aujourd'hui, dont les
  clés ne bougent pas, et `fr_FR-siwis-medium` de Piper, dont les données sont en CC BY 4.0. Le crédit est
  dans l'ADR-0017 amendé, et dans l'écran d'écoute de ces cours. Le travail de `contenus:sons` nomme la
  voix de chaque son, et `fabriquer-sons.py` reçoit les deux modèles. Un cours en français sans la clé n'a
  toujours aucun son. Dans un cours de langue, un mot seul (« Danke. ») et une phrase courte suivie d'une
  autre se disent ; ailleurs, la règle d'aujourd'hui les tait, et rien n'est à refaire.
  Une phrase dont la diction n'est pas sûre reste sans son : un ordinal au cas incertain (« und der 3. »),
  une annotation (« un(e) », « (fam.) »).
- **LG1-D8. Pas de thème annoncé** dans un cours de langue : une phrase se suffit, et le titre du chapitre
  la retarderait.
- **LG1-D9. Le sens de l'écoute.** Quand les deux sens d'une carte ont été vus, l'écoute prend l'inverse :
  entendre sa langue, dire l'autre. Une carte vue dans un seul sens s'écoute dans celui-là. La carte se
  range par l'échéance du sens retenu.
- **LG1-D10. Les libellés** d'un cours de langue nomment les langues, dans les deux langues de
  l'interface : une table de remplacements par-dessus les textes du cours. Elle couvre tout texte qui
  dit « notion », « terme » ou « définition » : le sens, la saisie, la recherche, le premier niveau, la
  descente, l'horizon, les éléments difficiles, la Prüfung et les textes annotés.
- **LG1-D11. Les répliques.** Dans un cours de langue, un texte annoté qui commence par « — » est un
  dialogue : chaque « — » précédé d'une espace ouvre une ligne.

## La mise en production

La clé, et les sons d'un cours qui la porte, n'entrent dans un cours monté qu'à partir de la version qui suit
la première étiquette posée après ce lot (invariant 8) : l'image précédente, où ramène un retour arrière, la
refuse. Le staging lit le même cours : il ne montre la clé qu'à ce moment-là.

## Les limites

- **La voix française n'a pas été entendue.** Son modèle existe en deux versions sous le même nom. L'ancienne
  descend de données réservées à la recherche ; le script la refuse, et n'admet que celle dont le
  `MODEL_CARD` nomme `hifi_tts_92`. Le conteneur ne la joint pas : la phrase d'essai s'écoute avant de
  fabriquer les premiers sons d'un cours.
- **Un nombre écrit autrement** (« 3,50 » pour « 3.50 », « 1200 » pour « 1.200 », « 3. 5. » pour « 3.5. »)
  est compté faux : la carte donne l'autre écriture dans `reponses`. « 14.30 » et « 14:30 » se valent.
- **Un autre ordre des mots** est compté faux, sauf si `reponses` le donne ; « Ma réponse était juste aussi »
  reste là.
- **Écouter une carte depuis sa question**, et comprendre un texte sans le lire, ne sont pas dans ce lot.

## L'essai

Au conteneur, le 28/12/2026, sur une copie d'un cours réel à laquelle la clé a été ajoutée, à 360 × 640, en
français : les cartes du français vers l'allemand (une juste, une fausse, un mot en trop, un mot à revoir), un
dialogue réplique par réplique, les exercices, le quiz, l'examen, les fiches, et une séance d'écoute, avec des
sons factices au bon format. L'essai du vrai cours, au staging, attend la version qui peut porter la clé.
