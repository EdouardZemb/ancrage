# Lot LG3 : entendre tout mot affiché, et redire la réponse (ancrage#485)

Dans un cours de langue, toucher un mot de la langue apprise le fait entendre, la réponse se dit quand elle
paraît, et « Dire » fait entendre à la personne sa propre voix, puis le modèle. Étude :
EdouardZemb/ancrage-donnees#434.

**Le comportement est fixé par le code et les tests** ; la fabrication des sons est dans
`docs/format-des-contenus.md` (« Les sons »), et la décision de fond est l'ADR-0017.

## Les décisions

- **LG3-D1. Un mot est une suite de lettres**, apostrophes et traits d'union compris. Une terminaison (« -st »),
  un mot à trou, un nombre et une lettre seule restent muets, sauf les mots anglais d'une lettre. La casse, la
  forme de l'apostrophe et « ß » écrit « ss » ne comptent pas.
- **LG3-D2. Le lexique d'un cours se calcule, rien ne s'écrit au contenu.** Les rectos, leurs distracteurs et les
  textes annotés donnent le lexique sûr ; les versos et les sens donnent celui de l'autre langue, qui s'étend aux
  phrases d'explication. Un texte du reste du cours se coupe en passages : un passage dont la moitié des mots sont
  sûrs apporte ses autres mots. Les choix, les réponses et les listes d'un exercice ou d'un texte à trous
  apportent les leurs, sauf ceux de l'autre langue.
- **LG3-D3. Un mot qui s'écrit pareil dans les deux langues** ne se dit que dans un passage de la langue apprise,
  jugé sur le texte affiché autour de lui. Seul, il reste muet. Une courte liste ajoute les mots français courants
  que les versos ne portent pas.
- **LG3-D4. Un mot à deux prononciations reste muet** (une liste par langue) ; il s'entend dans la phrase, par le
  haut-parleur de sa carte.
- **LG3-D5. Les sons des mots sont des sons du cours** : même dossier, même clé, même voix que les cartes. Une
  carte d'un seul mot et ce mot partagent un fichier.
- **LG3-D6. Le client reçoit une table des mots**, puis les sons par paquets de quelques dizaines de mots, rangés
  d'après leur clé. Un paquet porte l'empreinte de ce qu'il contient : un mot ajouté n'en renouvelle qu'un. Le
  premier toucher charge le paquet du mot ; les autres viennent ensuite, en fond, sauf si le téléphone demande
  d'économiser les données.
- **LG3-D7. Les paquets et les sons des cartes du jour se gardent dans la base locale**, par personne et par
  cours, jamais dans le cache du service worker. Ils partent avec la déconnexion et le changement de personne. Le
  son d'une carte se garde avec le texte qu'il dit : un texte corrigé ne rejoue pas l'ancien son. L'ADR-0017, qui
  ne rangeait rien, est amendé.
- **LG3-D8. Toucher un mot du texte passe par une seule écoute**, sur l'écran du cours : la place du doigt donne
  le mot, sans une balise par mot. Un bouton, un lien, un champ, une carte à retourner gardent leur geste. Le mot
  se marque par une surbrillance du navigateur, qui ne touche pas à la page.
- **LG3-D9. Un haut-parleur** se pose à côté d'une option et sous une carte quand le texte entier a son son. Les
  options d'un choix en ont toutes un, ou aucune : la bonne réponse serait sinon parfois la seule à en avoir un,
  une mauvaise réponse écrite n'étant le recto d'aucune carte (revue de la seconde PR). Là où
  des textes à toucher n'en ont pas (une liste à placer, des phrases à choisir), un bouton « Écouter les mots »
  ouvre la liste des mots affichés, chacun à toucher. La même liste est l'accès du clavier et du lecteur d'écran,
  sur tous les onglets : un seul arrêt de tabulation, puis les flèches.
- **LG3-D10. Aucun son ne dit ce que l'écran ne montre pas** : un son se demande par un texte affiché, et le côté
  de la réponse n'a son haut-parleur qu'une fois la réponse parue. Pendant un examen, ni toucher, ni haut-parleur,
  ni liste, et un son demandé juste avant, encore en chargement, est annulé (revue de la seconde PR).
- **LG3-D11. Quand la réponse paraît, le côté dans la langue apprise se dit tout seul**, dans les deux sens de la
  carte. Le réglage est une préférence du cours, gardée sur l'appareil, allumée au départ. Le son passe par
  l'interface audio de la page, que l'iPhone fait taire avec son bouton silencieux.
- **LG3-D12. « Dire »** ouvre le micro au toucher, dit qu'il écoute, s'arrête au second toucher ou seul après un
  temps tiré de la durée du modèle, referme le micro, puis joue la voix et le modèle. « Me réécouter » les rejoue.
  L'enregistrement vit dans l'état du composant et part avec la carte. Rien ne va au journal.
- **LG3-D13. `en_US-norman-medium` ouvre un dialogue anglais**, la voix des cartes répond. Ses données sont du
  domaine public : aucun crédit.
- **LG3-D14. Un son qui manque à un cours de langue est un refus de la CI des données, pas du chargement** :
  `contenus:sons --verifier` rend une erreur, et le serveur, lui, sert le cours avec ce mot muet. Un refus au chargement bloquerait le
  staging entre la fusion du code et celle des sons, et tout retour arrière des données.

## Ce que l'essai a montré

- Sur les deux cours montés : 2 689 mots allemands et 1 260 anglais, listes relues. Les sons pèsent quelque 9 Mo.
- Au conteneur, dans Chromium, à 320 et 360 px, en clair et en sombre : un mot touché, la liste des mots, la
  réponse dite et « Dire » marchent, puis de même réseau coupé (parcours `entendre.spec.ts`).
- Un mot anglais seul, suivi d'un point, sort avalé de la voix des cartes, et traîné de celle qui ouvre les
  dialogues. Une virgule et un débit plus lent le règlent (`scripts/fabriquer-sons.py`).
- Le groupe de mutation `musique` a pris 34 min 50 sur 35 sur une machine lente, `ecoute` 32 : d'ordinaire, 20 et 17.
  Un groupe de plus sera à couper au prochain lot qui touche le domaine.

## Les limites

- L'essai n'a été fait ni dans WebKit, ni sur un téléphone, ni avec un vrai micro. Restent à voir : la voix après
  le passage du micro sur iPhone, le premier mot touché sur un réseau lent, et le niveau de la voix rendue.
- Un mot touché pendant l'écoute de la séance ou d'un dialogue s'entend par-dessus.
- Un mot à deux prononciations, ou qui s'écrit pareil dans les deux langues hors d'une phrase, reste muet.
- Une phrase de fiche ou d'exercice n'a pas son son entier : ses mots se touchent un à un.
- Dans un tout petit cours, un mot français d'une aide peut passer pour un mot de la langue apprise : le lexique
  n'a pas assez de textes pour le départager.
