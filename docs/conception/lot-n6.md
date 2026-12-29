# Lot N6 : une définition se juge point par point (ancrage#383)

Le lot N6 vient d'un retour d'usage (ancrage-donnees#338). Une carte peut découper sa définition en points
indispensables, en plus, et à ne pas dire. La personne coche ce qu'elle avait dit, et le verdict s'en déduit.
Rien ne change au journal ni à l'API en écriture, et une carte sans la clé ne change en rien.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#386 ;
l'implémentation, ancrage#387 (le format), ancrage#389 (l'écran) et ancrage#390 (les corrections de la revue
finale).

## Ce que le lot reprend

Les points à cocher des niveaux hauts (N3) sont sortis de `QuestionHaute.tsx` : un seul formulaire,
`Points.tsx`, sert aux deux, avec un ou plusieurs groupes. L'état de la carte, `coches`, le mode du journal, la
barre, l'aide et le bouton du mécanisme existaient. Ne sont neufs que la clé, sa règle de verdict et ses mots.

## Les décisions

- **N6-D1. Le format.** Une carte accepte `definition`, un objet strict : `indispensables`, de deux à quatre
  textes, obligatoire ; `en_plus`, d'un à trois textes, et `a_ne_pas_dire`, d'un à trois `{texte, pourquoi}`,
  facultatifs ; `pourquoi` est facultatif. Chaque texte suit la règle du recto. Aucun point n'a d'identifiant
  : rien n'en entre au journal. `verso` reste obligatoire. Un cours de langue la refuse : son verso est une
  traduction.
- **N6-D2. Les doublons.** Deux points égaux, toutes sortes confondues, sont refusés ; un point égal au recto,
  au `verso`, à un `pourquoi` ou à la réponse d'une des `questions` de la carte, ses points compris, aussi.
  L'égalité est celle des points d'une question (`canonique`). Un point indispensable ou en plus n'est pas non
  plus un mauvais choix du verso (`distracteurs`) : le quiz compterait faux ce que la définition demande.
  Aucune erreur ne cite un texte.
- **N6-D3. Des textes du cours.** Les points et les `pourquoi` entrent dans `textesDuCours` ; dans la liste à
  relire quand la carte est « à vérifier », par sorte ; dans l'instantané, sous `definitions`, seulement si le
  cours en a une. Le signalement d'une carte montre ses points à l'administration, avec la raison de ceux à ne
  pas dire, après la phrase, qui reste seule la réponse de l'élément. La recherche de l'application, l'écoute,
  le quiz, l'examen et l'autre sens gardent la phrase.
- **N6-D4. Servie et lue tout ou rien.** L'API la sert champ par champ. Le client la lit sans refuser le cours
  : illisible en un endroit, ou sans un indispensable, elle est ignorée tout entière, et la carte se juge en
  bloc. Ôter un seul point changerait la règle du verdict sans le dire. Une clé inconnue en plus n'empêche
  rien.
- **N6-D5. Sur l'unité directe seule**, et ôtée de la question d'un niveau haut.
- **N6-D6. Le verdict.** La carte est sue si tous les indispensables sont cochés et si aucun point à ne pas
  dire ne l'est. Les rangs cochés suivent l'ordre indispensables, en plus, à ne pas dire. Une fonction pure du
  domaine rend `su`, le nombre d'indispensables qui manquent, et s'il y a un point faux. Rien n'est coché
  d'avance : la carte commence « pas encore su ».
- **N6-D7. L'écran.** Partout où une carte directe se retourne (« Heute », les cartes à feuilleter, la
  descente, l'horizon), les points remplacent le bloc. Trois groupes titrés, dans l'ordre de D6, un groupe
  absent ne se montre pas : trois `fieldset`, chacun sa `legend`. Celle des points à ne pas dire porte un
  signe, pas seulement une couleur. Un tel point, coché, montre son `pourquoi`, qui décrit sa case et
  s'annonce. L'étiquette, la question, la boîte, la marque d'une carte difficile, l'aide, le mécanisme et le
  signalement de la carte restent.
- **N6-D8. Le verdict se lit à mesure**, en une ligne qui dit pourquoi : ce qui manque, en nombre ; ce qui
  était faux ; les deux s'il y a les deux ; sinon « su ». La ligne est dans la barre de réponse, au-dessus du
  bouton : avec dix points, elle serait sinon hors de l'écran. Celle des niveaux hauts y va aussi, le
  formulaire étant le même. Un seul bouton range la réponse. Les touches 1 et 2 ne jugent plus une telle
  carte, et la ligne des touches le dit. Au retournement, l'écran n'écoute pas le doigt pendant 400 ms : le
  second toucher d'un double toucher ne coche rien. Espace et Entrée restées enfoncées ne cochent ni ne
  rangent rien. Il en va de même après « Continuer » : le formulaire s'en va avec sa barre, donc tout l'écran
  devient sourd au doigt, et la touche encore tenue n'a plus d'effet nulle part jusqu'à ce qu'on la relâche.
- **N6-D9. Le mode du journal reste `retournee`**, comme toute carte retournée et jugée par la personne : ni
  l'échéance, ni la descente, ni le rapport de mémoire ne voient de différence. Le rapport ne sépare donc pas
  l'ancien jugement du nouveau, plus sévère.
- **N6-D10. Ce qui retient la séance.** Dès que les points sont montrés, et non à la première case, la mise à
  jour attend et la séance ne se recompose pas, dans « Heute » comme dans les cartes : ce qui entoure la carte
  changerait sinon sous le doigt. Retourner une telle carte pose `coches: []` dans son état, et c'est ce que
  lisent les deux onglets. Les points cochés survivent à un détour par un autre onglet et par le mécanisme.
  Arrêter la séance les perd sans rien ranger, comme pour un niveau haut.
- **N6-D11. La halte de la descente** relit la phrase entière, comme aujourd'hui.
- **N6-D12. L'exemple** est la carte « rüsten » (`hvxcj27n`).

## La mise en production

La clé `definition` n'entre dans un cours monté qu'à partir de la version qui suit la première étiquette posée
après ce lot (invariant 8) : l'image précédente, où ramène un retour arrière, la refuse. D'ici là, aucun cours
monté ne la porte en production ; le staging l'accepte dès la fusion du lot.

## Les limites

- **Les points oubliés ne se gardent pas** : la carte manquée revient entière, sans dire lesquels manquaient.
- **Deux frappes distinctes d'Entrée**, coup sur coup, retournent la carte puis rangent « pas su » sans une case,
  comme pour un niveau haut. L'annulation (lot U4) y répondra ; elle reste à essayer, par ce lot U4, sur une
  carte en points, dont l'état rendu porte `coches`.
- **Le rapport de mémoire** ne sépare pas les réponses d'avant la clé de celles d'après, au jugement plus
  sévère.

## L'essai

Au conteneur, le 29/12/2026, sur une copie d'un cours réel dont onze définitions ont reçu leurs points, à
360 × 640, en français, en clair et en sombre : la carte, ses points, un point à ne pas dire, le verdict et la
suite. L'essai sur un téléphone, au staging, revient à Edouard, une fois qu'un cours portera la clé.
