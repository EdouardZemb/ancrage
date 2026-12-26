# Lot AD2 : une administration courte, qui dit ce qui se passe (ancrage#200)

Au téléphone, la personne qui administre voit d'abord ce qui demande son attention, et chaque geste
réussi se dit.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#205, l'implémentation ancrage#214.

## Les décisions

- **AD2-D1. Une ligne par personne**, un `<details>` du navigateur : le nom, la dernière activité et le
  nombre d'appareils. La toucher ouvre ses groupes, ses cours, ses passkeys et ses boutons. Une fiche
  ouverte le reste quand la liste se relit.
- **AD2-D2. Le sommaire** mène à chaque section et en dit le nombre d'éléments. Il ne change pas
  l'adresse : le « retour » du téléphone quitte l'écran.
- **AD2-D3. « Compte »** demande au propriétaire seul la liste des éléments signalés, et en montre le
  nombre à côté d'« Administration ». Un échec se tait. Pas de route de plus : la liste est courte.
- **AD2-D4. Les erreurs signalées en tête** dès qu'il y en a, et jusqu'à la sortie de l'écran :
  traiter la dernière ne fait pas partir la section sous le doigt.
- **AD2-D5. La réponse attendue** est ajoutée par le serveur (`reponse`), tirée du cours chargé. Un
  texte annoté entier n'en a pas. Rien de plus sur qui signale (ADR-0016).
- **AD2-D6. Un geste réussi se dit** en une phrase près de ses boutons, en `role="status"`, et elle
  reçoit le focus : le bouton touché s'est désactivé, ou a disparu avec sa ligne. La suppression d'un
  compte se dit sous la liste. Pour un lien créé, la phrase est celle qui l'accompagne déjà.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
