# Lot M32 : un texte à lire, à la place de cartes neuves (ancrage#478)

Un cours peut porter des textes annotés, et aucun écran n'y menait : il fallait ouvrir leur onglet. Lire ses
mots dans un texte aide à les comprendre (EdouardZemb/ancrage-donnees#426, proposition 1). Mais la personne qui
révise le plus a déjà de longues journées : le texte s'échange contre des cartes neuves, il ne s'ajoute pas.

Le lot tient en une PR, sans plan à part. **Le comportement est fixé par le code et les tests.**

## Les décisions

- **M32-D1. Un texte lu compte pour autant de cartes neuves qu'il demande de réponses**, termes et questions
  (`placesDesTextesLus`, `src/domaine/seances/textes-a-lire.ts`). Le quota baisse d'autant, à chaque
  lecture finie, que le texte vienne de la proposition ou de son onglet. Les cartes ôtées restent neuves, et le
  rythme des jours suivants les reprend. Les révisions ne bougent pas.
- **M32-D2. Il ne se propose qu'un jour qui a des cartes neuves**, assez pour la première part de l'échange
  (M32-D6), celles déjà découvertes ce jour-là comprises. Donc ni un jour libre, ni une petite journée, ni une
  journée sans carte neuve. Un texte commencé et pas fini retient aussi la proposition : en ouvrir un autre
  l'effacerait.
- **M32-D3. Un texte par semaine au plus** : rien dans les sept jours qui suivent une lecture, lue dans le
  journal, ou un « Pas maintenant », rangé avec les préférences du cours, sur l'appareil.
- **M32-D4. Les mots connus se lisent dans les cartes.** Un terme d'un texte n'est relié à aucune carte : il s'en
  rapproche par son écriture, avec la tolérance des réponses tapées (`alternatives`). Le texte se propose si la
  moitié de ses termes au moins ont une carte, et si une seule de ces cartes au plus n'a jamais eu de réponse.
  Aucune clé nouvelle du format. Le premier texte du cours qui convient passe d'abord.
- **M32-D5. C'est une suite de séance de plus** (U2-D31), après l'examen blanc (M27-D9), avant la fiche et le
  programme. Son bouton reste discret tant qu'une autre série attend, et devient celui de l'écran quand la
  journée est finie. Le choix ne se calcule qu'à l'écran de fin d'une série.
- **M32-D6. L'échange s'étale sur sept jours**, à partir de la lecture, en parts égales. La première version le
  faisait tout entier le jour même : à une dizaine de cartes neuves par jour, un texte de dix réponses n'était
  alors jamais proposé, soit presque toute la seconde moitié du cours. La journée de la lecture dure une à deux
  minutes de plus, que les suivantes rendent. Sept jours, comme M32-D3 : un échange finit quand le texte
  suivant peut venir.

## Les limites

- La part d'un jour sans carte neuve (jour libre, retard à rattraper) est perdue : elle ne se reporte pas.
- Un terme fléchi, ou écrit autrement que sa carte, compte comme un terme sans carte.
- Le temps annoncé suppose qu'une réponse de texte dure autant qu'un élément de « Heute ».
- L'estimation de l'examen (M27) et la prévision des sept jours ne retirent pas les cartes que le texte remplace.
- L'essai sur un téléphone Android, au staging, reste à faire.
