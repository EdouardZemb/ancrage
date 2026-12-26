# Lot « signaler » : une erreur de contenu, depuis une question (ancrage#36)

Depuis une question répondue, la personne signale une erreur par un motif. Le propriétaire lit les
signalements par élément, avec leur nombre, sans savoir de qui ils viennent. La décision de fond est
l'ADR-0016.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan et l'ADR
sont ancrage#141, l'implémentation ancrage#149 ; le lot AD2 y a ajouté la réponse attendue (AD2-D5).

## Les décisions

- **SIG-D1. Le domaine** (`src/domaine/signalements.ts`, nouveau, muté). `MOTIFS` ;
  `schemaSignalement`, un `strictObject` `{ id: UUID version 4, element: identifiant, motif }` ;
  `elementsSignalables(cours)`, une table de l'identifiant vers `{ fichier, texte }` : les cartes, les
  mots, les points, les textes annotés, leurs jetons et leurs questions, les exercices, les éléments
  des feuilles. Ni les modules, ni les morphèmes, ni les fiches à venir. `elementDeQuestion` rend
  l'élément d'une question de Prüfung, pour chacun des six genres : un jeton est le sien, une carte
  inverse est sa carte.
- **SIG-D2. La table** `signalement` (migration 0004, `WITHOUT ROWID`, écrit à la main dans la migration générée :
  l'ordre d'arrivée ne se lit pas) et son dépôt
  (`src/serveur/signalements/depot-signalements.ts`) : ajouter (un `id` déjà reçu est ignoré),
  compter par cours, élément et motif, effacer ceux d'un élément.
- **SIG-D3. Les routes** (`src/serveur/routes-signalements.ts`). `POST /api/cours/:id/signalements`,
  classée `cours`, exige `x-ancrage-personne` comme le journal, rend 204, que l'élément soit connu ou
  non, et n'écrit aucune ligne au journal technique d'un envoi réussi (`logLevel: 'warn'`). `GET /api/admin/signalements` et `DELETE /api/admin/signalements/:cours/:element`, classées
  `proprietaire`. La liste va du plus signalé au moins signalé, et garde un élément qui n'est plus au
  cours, `texte` et `fichier` nuls, pour qu'on puisse l'effacer.
- **SIG-D4. La purge** : `DUREE_SIGNALEMENT_JOURS = 180`, un compte de plus au bilan.
- **SIG-D5. Le téléphone** (`src/client/stockage/signalements-locaux.ts`). Une clé par personne et
  cours ; chaque geste lit puis écrit dans une transaction. L'envoi va un par un : un 204 ou un 400
  retire le signalement (un 400 ne passera jamais) ; tout autre échec arrête et garde le reste.
  `oublierCours`, quand le droit est retiré, efface aussi la clé du cours.
- **SIG-D6. Le contexte du cours** : un membre `signalements`, `{ faits, signaler(element, motif) }`,
  fourni par `useSignalements`, qui envoie au montage, après un signalement, et par
  `installerDeclencheurs`.
- **SIG-D7. Le bouton** (`src/client/cours/questions/Signaler.tsx`), un seul composant : « Fehler
  melden », puis les cinq motifs et « Abbrechen », puis « Danke, gemeldet. ». Il paraît une fois la
  question répondue, jamais avant : il ne détourne pas de la réponse. Une carte inverse signale sa
  carte. Trois cas : une carte à retourner l'a dès qu'elle est retournée, car elle disparaît au
  jugement ; une question ouverte l'a dès que la réponse est montrée ; « Ergebnis » l'a sur chaque
  ligne, même jamais répondue, puisqu'il en montre la solution.
- **SIG-D8. Où il est** : les cinq questions partagées, donc les onglets et « Heute » ; les tâches
  d'une fiche ; chaque ligne d'« Ergebnis » ; le bilan d'un texte annoté (le texte, ses
  termes et ses questions) ; les fautes d'une Prüfung remise. Un pré-test est une question à choix : il l'a aussi. Une
  question réussie d'une Prüfung n'a pas de bouton : l'écran du résultat ne montre que les fautes.
- **SIG-D9. Le bouton dans la fiche** : une tâche à glisser montre ses paires jugées ensemble ; le
  bouton de chaque terme y serait de trop. Elle se signale dans « Ergebnis », dont chaque ligne a le
  sien.
- **SIG-D10. L'administration** (`src/client/ecrans/AdminSignalements.tsx`) : par élément, le cours,
  le texte, le fichier et l'identifiant, le nombre de chaque motif, et « Traité ». Un serveur sans la
  route (404) donne une liste vide, et le reste de l'écran s'affiche.
- **SIG-D11. La notice** : « Quelles données ? », « Combien de temps ? », « Sur ton téléphone » et
  « Tes droits », avec les phrases que le bouton rendrait fausses : « Rien d'autre » (« Pourquoi ? »),
  « Les données de la liste ci-dessus sont nécessaires », « Deux choses n'y sont pas » ; en français et en allemand ; `NOTICE_VERSION` prend la date de fusion.
- **SIG-D12. L'ordre de mise en ligne.** Une seule version suffit : la route est neuve, et rien n'est
  obligatoire. Mais la notice change : les personnes sont prévenues avant l'étiquette, et
  l'étiquette attend l'essai d'Edouard au staging. Sa place par rapport à l'ouverture
  (EdouardZemb/ancrage-donnees#9) est à lui.

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
- Une question réussie d'une Prüfung n'a pas de bouton (SIG-D8).
