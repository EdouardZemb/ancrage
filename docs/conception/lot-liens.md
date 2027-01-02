# Lot « liens » : un lien touchable dans une fiche (ancrage#495)

Une tâche de fiche peut renvoyer à une page extérieure, qui s'ouvre d'un geste. Une seule PR porte le code, ses
tests et cette clôture : le lot n'a pas eu de plan à part, son issue tenant lieu de spec. **Le comportement est
fixé par le code et les tests.**

## Les décisions

- **LI-D1. La clé** `lien` (`texte`, `adresse`) est facultative, sur la tâche d'une `feuille`, quel que soit son
  genre. Une fiche à venir la refuse. Elle n'a ni identifiant ni statut : le lien ne reçoit pas de réponse.
- **LI-D2. Un seul juge de l'adresse**, `siteDuLien` (`src/domaine/contenu/lien.ts`), pour le contrôle du contenu
  et pour l'écran : `https://` seulement, sans espace, ni barre oblique inverse, ni identifiant de connexion, qui
  ferait croire à un autre site. Un cours servi par une autre version avec un lien mal formé reste utilisable, sans ce lien.
- **LI-D3. Le site se dit** à côté du texte, tel que le navigateur le lit : un nom en lettres étrangères paraît
  sous sa forme réelle (`xn--…`).
- **LI-D4. L'ouverture** est un lien ordinaire, dans une autre page, sans `opener` ni `referrer`. Aucun script,
  aucun aperçu, et la politique de sécurité ne change pas.
- **LI-D5. Hors ligne**, le lien reste touchable et dit qu'il demande une connexion : le navigateur peut se
  tromper sur le réseau.

## La mise en production

La clé n'entre dans un cours monté qu'à partir de la version qui suit la première étiquette posée après la
`v0.40.0` (invariant 8). L'application précachée d'avant l'ignore.

## Les limites

- Rien ne dit qu'une page a disparu ou changé.
- Le retour d'une application installée, sur un vrai téléphone, reste à voir.
