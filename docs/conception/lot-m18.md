# Lot M18 : arriver sans se perdre (ancrage#218)

Une personne invitée crée son compte sans impasse, et le lien reçu la ramène à ce compte quand elle
le rouvre.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#219, l'implémentation ancrage#220.

## Les décisions

- **M18-D1. Le lien se vérifie à l'ouverture**, par la route des options, qui existe déjà et ne le
  consomme pas. Seul le refus du lien ferme l'écran ; sans réseau ou devant une autre erreur, le
  bouton reste. Le serveur ne change pas, et ne dit toujours pas si le lien a servi ou expiré.
- **M18-D2. Un appareil qui a un compte n'en crée pas un second sans le savoir.** L'invitation le dit
  et mène aux cours ; l'autre compte demande un geste de plus. Le lien n'est vérifié qu'alors.
- **M18-D3. La passkey s'annonce avant la fenêtre du téléphone.** Un navigateur qui n'en crée pas
  montre le lien à rouvrir dans Safari ou Chrome.
- **M18-D4. À la connexion, un refus ne dit pas sa cause** : le navigateur rend la même erreur pour une
  fenêtre fermée et pour un appareil sans passkey. Le texte dit donc les deux suites.
- **M18-D5. Le français sur un téléphone en français, l'allemand sur tous les autres**, la langue de
  l'école. Le choix de la personne l'emporte toujours.
- **M18-D6. Une page quittée ne synchronise pas.** WebKit la fige pour le bouton « retour » avec la
  transaction qu'elle vient d'ouvrir, et la base reste bloquée pour la page suivante. La file attend
  sur l'appareil : la page suivante l'envoie, ou celle-ci à son retour.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
