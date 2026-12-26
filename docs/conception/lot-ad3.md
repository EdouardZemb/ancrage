# Lot AD3 : suivre les invitations et tenir les groupes (ancrage#201)

Une invitation créée se voit et s'annule, et n'ouvre plus un compte vide sans prévenir. Un groupe se
renomme, et se supprime quand il ne sert plus. Des gênes plus petites partent avec.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#206, l'implémentation ancrage#215.

## Les décisions

- **AD3-D1. Les invitations en attente** se listent, avec leur échéance et ce qu'elles donnent. Le
  serveur ne garde que l'empreinte d'un lien : la réponse ne porte ni l'un ni l'autre, mais un
  identifiant tiré de l'empreinte à sens unique, par lequel l'invitation s'annule. Celle d'un
  propriétaire, écrite par la CLI, n'y figure pas.
- **AD3-D2. Une invitation sans cours prévient** avant de se créer, y compris quand le groupe coché
  n'ouvre rien. Elle reste possible. Un groupe unique est coché d'avance. Changer une case retire le
  lien affiché, qui donnait autre chose.
- **AD3-D3. Un groupe se renomme**, et se supprime sans membre ni droit seulement ; sinon 409
  `groupe_utilise`. Une invitation qui nomme un groupe supprimé l'ignore, comme aujourd'hui.
- **AD3-D4. Deux groupes ne portent pas le même nom**, aux majuscules et à l'écriture des accents près.
  Un nom trop long se refuse avant la requête, en disant la limite.
- **AD3-D5. Deux personnes du même nom** se distinguent par la date de leur compte, partout dans
  l'administration ; le début de l'identifiant tranche si la date ne suffit pas.
- **AD3-D6. Les aides** sur les droits et le lien de secours disent ce qui arrive, en peu de mots.
- **AD3-D7. Le propriétaire** a « tous les cours » : l'écran le dit au lieu de les lister.
- **AD3-D8. L'écran se relit** quand la page redevient visible.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
