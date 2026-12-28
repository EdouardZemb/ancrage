# Lot AD4 : l'utilisation vue de l'administration (ancrage#269)

Le lot AD4 dit au propriétaire si l'application sert, où le cours résiste, et qui relancer : des
chiffres de toute la classe, et une courte liste nominative. **Le comportement est fixé par le code et
les tests** ; ce document garde les décisions. L'implémentation est ancrage#270 ; le calcul est dans
`src/domaine/utilisation.ts`, la route dans `src/serveur/routes-utilisation.ts`.

## Les décisions

- **AD4-D1. Le serveur masque.** Un nombre de une à quatre personnes sort nul de l'API, et l'écran le
  dit « moins de 5 » ; un taux n'existe qu'à partir de cinq personnes. Un zéro se dit : il ne désigne
  personne en particulier. Un chiffre caché seulement à l'écran se lirait dans la réponse.
- **AD4-D2. La classe, ce sont les personnes qui ont droit au cours aujourd'hui**, sans le propriétaire,
  par la règle du module `acces`. Qui a perdu son droit ne compte plus, même pour ses réponses passées.
- **AD4-D3. Chaque personne compte autant.** Un taux est la moyenne des taux des personnes : une seule qui
  répond cent fois ne fait pas une question ratée. Un pré-test, une fiche remplie avant sa correction et
  l'examen blanc n'y entrent pas.
- **AD4-D4. Une personne à relancer l'est pour une seule raison** : aucune réponse sur un compte de plus de
  sept jours, sinon aucune activité depuis quatorze jours. Rien d'autre ne se dit d'elle. Une invitation
  ne porte pas de nom : l'écran donne leur nombre.
- **AD4-D5. L'application dit sa révision** par l'en-tête `x-ancrage-revision` de la lecture du profil. Le
  serveur la range sur la session, quand elle change et si elle a la forme d'une révision ; l'export la
  rend. Une personne compte pour son appareil le plus en retard. Le nom affiché de chaque version n'est
  pas gardé : l'écran dit « à jour », « version d'avant » ou « inconnue ».
- **AD4-D6. L'écoute se compte par un mode de plus, `ecoutee`**, en deux versions (ADR-0019). La première
  l'accepte ; la suivante l'émet, et la notice la nomme alors.
- **AD4-D7. Les étapes suivent le programme**, la dernière ouverte en tête. Un programme en semaines
  s'ouvre à un jour propre à chaque personne : seules ses étapes commencées se montrent.

## Ce qui a été mesuré

- **Dans l'application construite**, sur une copie du cours de l'instance, avec douze personnes inventées
  et 18 600 réponses : la route répond en 0,15 s. À 320, 360 et 412 px, en clair et en sombre, rien ne
  déborde.
- **Au staging**, à la révision e8c7445, dans un navigateur de bureau : la section s'affiche, la route
  n'est pas mise en cache, et la notice porte sa date neuve. Le staging n'a que le propriétaire : les
  deux cours s'y disent masqués, et la liste des personnes à relancer est vide. Les chiffres d'une vraie
  classe ne s'y voient donc pas.

## Les limites

- Une question de fiche posée par « Heute » ou par l'examen blanc compte pour les fiches : le journal ne
  dit pas l'écran.
- La dernière activité est celle d'un appareil encore connecté : qui s'est déconnecté partout compte
  depuis la création de son compte.
- Les versions ne se remplissent qu'à la première ouverture de l'application neuve : d'ici là, elles sont
  « inconnues ».
- Il n'y a pas d'historique au-delà de quatre semaines.

## La seconde version

Une fois la `v0.32.0` en prod, ancrage#311 a fait émettre la carte écoutée, l'a ajoutée à la notice et a
écrit le seuil du retour arrière dans `docs/exploitation.md`. Une écoute d'avant cette version reste au
journal comme une carte retournée : « Utilisation » ne la compte pas.
