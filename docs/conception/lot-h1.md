# Lot H1 : ouvrir sans attendre le réseau (ancrage#412)

Le lot H1 vient d'une étude de l'application sur un mauvais réseau (ancrage-donnees#378). Un téléphone qui se
croit connecté, alors que rien ne passe, restait sur l'écran de chargement, le cours étant sur l'appareil. Et un
cours changé depuis la dernière visite remplaçait la question pendant qu'on tapait. Rien ne change au journal, à
l'API ni au contenu.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#413 ;
l'implémentation, ancrage#415.

## Ce que le lot reprend

La copie du cours, la liste des cours et la file des réponses étaient déjà sur l'appareil, et le mode avion les
montrait déjà. Sont neufs la limite de temps (`src/client/requete.ts`), la porte
(`src/client/session-verifiee.ts`) et l'attente d'un contenu neuf dans `EcranCours.tsx`.

## Les décisions

- **H1-D1. La limite de temps porte sur le silence, non sur la durée.** Une requête qui ne reçoit plus rien
  pendant 15 s est abandonnée, et compte comme une absence de réseau. Un cours qui arrive lentement, mais arrive,
  n'est pas coupé. Un envoi a en plus le temps de monter ses octets à 4 Ko par seconde. La lecture de la session,
  courte, n'attend que 8 s. Le corps d'une réponse coupé en route est aussi une absence de réseau.
- **H1-D2. La session « à vérifier ».** L'appareil connaît la personne : l'accueil et le cours s'affichent
  aussitôt sous son nom. Les autres écrans, qui ne vivent que du serveur, attendent. La session se résout ensuite
  comme avant : connectée, expirée, hors ligne, ou celle d'une autre personne.
- **H1-D3. Une seule porte.** Tant que la session est à vérifier, rien ne part et rien de ce que le serveur
  rendrait n'est rangé : la liste, le contenu, la synchronisation, les signalements, les sons et la voix attendent
  la même promesse. Elle se tient après l'affichage de la session résolue : l'écran d'une autre personne est alors
  démonté. Une réponse donnée d'ici là entre au journal de l'appareil, comme hors ligne.
- **H1-D4. L'accueil part de la liste de l'appareil** quand elle n'est pas vide. Avec un seul cours, il y mène
  tout de suite ; la liste du serveur se relit alors depuis l'écran du cours, sans quoi un second cours ouvert
  depuis ne se verrait jamais.
- **H1-D5. Un contenu neuf attend la fin de ce qui est commencé.** Commencé : la personne a touché l'onglet (un
  clic, une touche, une saisie), une séance est en cours, ou une carte cherchée est posée. Le contenu est rangé, et
  prend effet à la série suivante (« Heute » et les cartes), à la sortie de l'onglet, ou à l'ouverture suivante.
  À la sortie de l'onglet comme à la série suivante, ce qui a une fin et ne l'a pas atteinte, dans n'importe quel
  onglet, le retient encore : une fiche pas encore jugée,
  un texte avant son bilan, une série de cartes, un terme vérifié que « Weiter » n'a pas compté. Le quiz et les
  exercices n'ont pas de fin, et rangent chaque réponse aussitôt : la sortie de l'onglet leur suffit. Une journée
  libre ou courte, et l'examen de palier visé, survivent au contenu neuf.
- **H1-D6. L'onglet de l'examen garde son comportement** : le contenu y prend effet tout de suite, et le passage
  gardé y revient (M15-D4).
- **H1-D7. Le champ de saisie appartient à sa carte** : une autre carte en monte un neuf.
- **H1-D8. La session relue après une absence de réseau synchronise** l'écran ouvert, par le même geste que
  l'événement `online`.

## Les mesures

Au conteneur, sur un téléphone simulé, un cours réel et un historique inventé de 7 115 réponses : avec un serveur
qui accepte et ne répond pas, la première question est là en 0,5 s ; avant le lot, elle ne venait pas en cinq
minutes. Le bandeau « hors ligne » paraît au bout de 8 s.

## Les limites

- Changer de chapitre ou de sens dans les cartes compose encore la série sur l'ancien contenu.
- Une application laissée ouverte plusieurs jours sur une série inachevée garde l'ancien contenu jusqu'à sa fin.
- L'écoute demande toujours le réseau, et la vitesse d'ouverture après des mois de réponses est un autre lot.
