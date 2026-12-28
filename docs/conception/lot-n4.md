# Lot N4 : l'horizon, élargir depuis ce qu'on sait (ancrage#338)

Le lot N4 est la quatrième étape de la piste [« comprendre une notion »](piste-comprendre.md). À la fin
d'une séance, une notion solide propose ses voisines jamais vues, et les cartes neuves arrivent, quand il y a
le choix, après celles qu'elles emploient. Rien ne change au journal, à l'API ni au format des cours : tout se dérive des
liens `emploie` et du journal, et le retour à la version précédente reste possible.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#339 ;
l'implémentation, ancrage#340 (les propositions), ancrage#345 (l'ordre des cartes neuves) et ancrage#348
(les corrections de la revue finale).

Le lot ne joue que dans un cours sans planning, dont au moins une carte a un lien. Partout ailleurs, ni un
écran, ni un tirage ne change.

## Les écarts à l'issue

Edouard les a acceptés le 28/12/2026 :

- un jour libre, une pause, une petite journée, ou un jour où il reste du retard hors de la portion ne
  proposent rien (N4-D4) ;
- les propositions partent des notions sues dans la journée, et non dans la seule séance (N4-D1) : le
  journal ne connaît pas les séances, et deux appareils doivent proposer la même chose ;
- l'ordre des cartes neuves vaut pour « Heute », pas pour les séries de l'onglet des cartes (N4-D8).

## Les décisions

- **N4-D1. D'où l'on part.** Une notion est un point de départ si son sens direct a reçu aujourd'hui une
  réponse de révision, si la dernière du jour est juste, et si sa boîte est d'au moins `BOITE_SOLIDE`.
  Une réponse au sens inverse ou un pré-test n'en font pas un. Une réponse d'examen blanc compte comme
  celle du quiz : le journal ne les distingue pas.
- **N4-D2. Une voisine** est une carte que la notion emploie, ou qui l'emploie, dont aucun des deux sens
  n'a jamais été répondu. Les liens se lisent sans rigueur, comme dans la descente (N2-D1) : une même
  fonction du domaine les résout contre les cartes du cours, et ôte ce qui n'est pas un texte, un lien
  mort, un double et la carte elle-même. Ceux d'une question d'un niveau haut ne comptent pas. Le chapitre
  choisi dans l'onglet des cartes ne la restreint pas : passer d'un chapitre à l'autre est le but. Un
  élément écarté pour aujourd'hui n'est pas proposé.
- **N4-D3. L'ordre des propositions** : d'abord celles dont toutes les notions employées ont été vues,
  dans un sens au moins ; puis celles que le plus de points de départ touchent ; puis l'ordre du cours.
  Trois au plus. Chacune dit son terme, la notion dont elle vient (le premier point de départ dans
  l'ordre du cours) et son chapitre.
- **N4-D4. Le plafond.** Il n'y a pas plus de propositions que ce que `nouvelles_par_seance` laisse, une
  fois ôtées les cartes découvertes aujourd'hui (M2-P9). La place que laissent les révisions (M22-D4) ne
  compte pas : la personne choisit d'en faire plus. Un jour sans révision, la série prend d'abord ses cartes
  neuves : à vingt ou moins par jour, il peut ne rien rester à proposer, et c'est voulu, puisque ces cartes
  suivent déjà les liens (N4-D8). Rien ne se propose un jour libre ou de pause, une petite journée, ni tant
  qu'il reste des dues un jour de portion (`deborde`).
- **N4-D5. L'écran.** Sur l'écran de la séance finie et sur celui de la séance arrêtée, après le bouton de la
  série suivante ou la phrase qui en tient lieu, et avant la fiche ou le plan proposés (U2-D31), un titre et
  une liste de boutons, un par proposition : la liste peut paraître un instant après l'écran, le temps que la
  dernière réponse soit rangée, sans déplacer le bouton de la série suivante. Aucun des siens n'est plein. Sans proposition, l'écran est celui d'aujourd'hui. L'écran d'une
  portion faite dès l'ouverture, et celui sans rien à faire, ne proposent rien. Les notions
  d'où l'on part ne se relisent au journal que sur ces écrans, et une seule fois par état du journal ; le
  compte des cartes découvertes du jour se refait à chaque retour sur l'écran.
- **N4-D6. Toucher une proposition pose sa carte**, du terme vers la définition, retournée et jamais
  tapée, par `QuestionCarte`. Un repère dit d'où elle vient, et un lien ramène à l'écran de fin sans rien
  ranger. La réponse est une réponse ordinaire, en `retournee`. Sue, on revient à l'écran de fin et à ce
  qui reste à proposer. Manquée, la descente du lot N2 s'ouvre s'il y a une notion à proposer ; à sa
  sortie, on revient à l'écran de fin. Une carte qui porte des questions dit son niveau, comme dans la
  séance (N3-D10). Au retour, les propositions déjà montrées gardent leur place, et la liste se
  complète à trois tant que le plafond le permet (revue finale).
- **N4-D7. Les comptes.** Une notion apprise ainsi entre dans les cartes découvertes du bilan ; le reste
  du bilan ne bouge pas, puisqu'elle n'était pas dans la file. Les cartes découvertes de la séance sortent
  des propositions et entrent dans le plafond au geste même, sans attendre le journal, et sans compter deux
  fois ensuite, même si le rangement échoue. Manquée, elle est due le jour même : l'écran de la séance finie
  la compte et offre une série de plus ; l'écran arrêté l'offre déjà, et la compte dans ce qui vient demain.
  Un jour de portion, elle va dans le reste, et l'écran redevient celui de la portion faite. La carte ouverte est une séance en cours : elle retient la
  mise à jour, ne se recompose pas à minuit, et survit à un détour par un autre onglet. La synchronisation
  part après chaque réponse, ou à la sortie de la descente.
- **N4-D8. L'ordre des cartes neuves.** Dans « Heute », sans planning, les candidates sont mélangées comme
  aujourd'hui, puis celles dont toutes les notions employées ont été vues passent devant, chaque groupe
  gardant l'ordre du mélange ; les places se prennent ensuite. Leur nombre ne change pas, aucune carte
  n'est bloquée, et le hasard se tire autant de fois qu'avant : un cours sans lien donne la même file.
- **N4-D9. Au clavier et au lecteur d'écran.** La liste est reliée à son titre. Chaque bouton a pour nom son
  terme, et pour description la notion dont il vient et son chapitre. Au retour d'une carte, le focus va au
  titre de l'écran de fin, lu par un lecteur d'écran, et jamais sur un bouton : un second toucher ou une
  Entrée tenue n'ouvre rien.
- **N4-D10. Rien n'est gardé au-delà de la séance**, ni au journal, ni sur l'appareil : ni proposition
  montrée, ni refus. La séance retient seulement l'ordre de la liste où l'on a choisi (N4-D6). Une proposition ignorée revient quand une
  notion voisine est de nouveau sue.

## Ce que l'ordre change

Mesuré avec les fonctions du domaine sur un cours réel de 146 cartes, dont 100 ont un lien, en ne comptant
que les cartes neuves, sur 40 tirages : la part des cartes liées posées un jour avant une notion qu'elles
emploient, ou plus tôt encore, passe de 61 % à 1 % à dix neuves par jour, et de 61 % à 7 % à vingt. L'issue annonçait de 57 % à 9 % à dix
par jour, d'après une simulation écrite avant le code.

## Les limites

- **Une notion sans lien, et sans carte qui l'emploie**, n'a pas de voisine : elle n'est jamais
  proposée.
- **L'ordre parcourt toutes les cartes à chaque lien** : 40 ms à 1 000 cartes et 312 ms à 3 000, mesurés dans
  Node, une fois par séance composée. Un cours de cette taille, sans planning, demanderait un index.
- **Une réponse d'examen blanc** fait un point de départ comme une autre (N4-D1).

## L'essai

Au conteneur, le 28/12/2026, sur un cours réel à 360 px de large : trois propositions tiennent à l'écran de
fin, l'une s'apprend et les autres restent. L'essai sur un téléphone, au staging, revient à Edouard.
