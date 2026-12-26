# Lot M17 : les petites gênes (ancrage#209)

Le lot retire sept petites gênes relevées à l'usage, sans changer ce que l'application fait
apprendre.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#210, l'implémentation ancrage#212.

## Les décisions

- **M17-D1. Les touches du clavier** se cachent par le style, là où le pointeur est un doigt et où rien
  ne survole : les textes et les touches restent, pour qui branche un clavier à un ordinateur.
- **M17-D2. L'en-tête** ne dit « wartet auf Verbindung » que si le serveur ne répond pas ou si la
  session est à rouvrir. Sinon, une réponse pas encore partie s'enregistre : il le dit.
- **M17-D3. Une fiche ouverte est une étape de l'historique**, sur la même adresse. Le bouton
  « retour » du téléphone fait ce que fait « Zurück », et « Zurück » défait l'étape au lieu d'en
  ajouter une.
- **M17-D4. Le nom d'un chapitre** se compose en un seul endroit : « numéro · titre », ou le titre seul
  s'il commence déjà par un chiffre. Le résultat de la Prüfung l'emploie.
- **M17-D5. La date d'une Prüfung passée** prend en allemand la forme des étapes du Lernplan, et une
  série d'un jour est au singulier, dans les deux langues.
- **M17-D6. Les fiches** n'affichent plus leur numéro. Elles se rangent par l'étape du planning qui les
  cite, la plus récente d'abord ; une fiche que rien ne cite garde la place que lui donne son numéro
  parmi les étapes, et sans planning le numéro range seul, comme avant.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
