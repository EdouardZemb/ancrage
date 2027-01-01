# ADR-0024 — Un cours se corrige dans l'application, par-dessus git

- **Statut** : accepté le 2027-01-01
- **Contexte amont** : `ancrage#460` (le lot ED1) ; `EdouardZemb/ancrage-donnees#408` et
  `EdouardZemb/ancrage-donnees#409` (l'étude). Il amende ADR-0003 (les contenus) et ADR-0001 (les droits), et
  complète ADR-0007 (les données d'une personne) et ADR-0011 (le contenu monté).

## Contexte

- Le contenu d'un cours vit dans git : il se change par une PR, se vérifie en CI, et arrive en prod par une
  étiquette. Une enseignante n'a ni git, ni étiquette, et voit les fautes la première.
- Le contenu est monté en lecture seule, et le serveur n'écrit jamais dans git.
- L'apprentissage ne doit pas en souffrir : un identifiant de carte ne change pas, la progression non plus.

## Options

1. **Le serveur écrit dans git.** Une seule source, mais un jeton d'écriture au serveur, et une étiquette
   à chaque faute de frappe.
2. **Le cours passe en base, et quitte git.** Une seule source aussi. En échange, tout ce que git donne est à
   refaire (l'histoire, la relecture, les instantanés, les outils), et le fonctionnement d'aujourd'hui s'arrête.
3. **Git reste la base, les corrections se posent par-dessus.** Les deux fonctionnements tiennent ensemble, et ce
   qui est corrigé se reporte dans git. En échange, deux endroits à réconcilier.

## Décision

**Option 3**, pour les cours qui vivent dans git.

- **Une correction est un geste** : une ligne de la table `correction`, avec chaque champ changé, son texte dans
  git ce jour-là, celui d'avant et celui d'après. Le journal ne fait que grandir : annuler ou reporter pose une
  date. Seul le texte d'une carte se corrige ; ni son identifiant, ni son type, ni ses liens.
- **Le texte montré** est celui de la dernière correction active du champ. Git le porte : elle est reportée. Git
  porte un troisième texte : elle se montre toujours, et l'écart se signale au propriétaire.
- **Le cours corrigé passe le contrôle du contenu**, le même que celui de git, sur le même texte YAML. Il tourne
  dans un processus à part, à la mémoire bornée ; rien ne s'écrit avant son accord. Au démarrage, une carte qu'il
  refuse se montre comme git l'écrit : une correction n'empêche jamais le serveur de démarrer.
- **Deux droits de plus**, `modifier` et `verifier`, que seul le propriétaire donne, à une personne nommée et jamais à
  un groupe. Le propriétaire corrige toujours, et se donne lui-même `verifier`. `modifier` demande
  aussi le droit d'apprendre, et un cours qui a une dérogation de diffusion : une carte corrigée redevient
  « à vérifier », et fermerait sinon le cours à ses groupes (invariant 9). Une correction de qui a `verifier` laisse la carte « vérifiée » à sa date.
- **Qui a corrigé** ne se dit qu'au propriétaire. Chacun retrouve les siennes, et les emporte dans son export.
  Un compte supprimé laisse le texte et détache le nom : le cours est à la classe.
- **Le report** : l'administration rend un fichier sans nom, et `contenus:reporter` l'écrit dans les fichiers du
  dépôt de données. Une PR de contenu ordinaire fait le reste.

## Conséquences

- La base porte du contenu, que les sauvegardes emportent. Ce contenu ne sort que par l'API, après contrôle
  (invariant 3).
- Tant qu'une correction n'est pas reportée, git et l'application diffèrent. L'administration dit combien
  attendent, et depuis quand.
- Un texte corrigé perd son son, jusqu'à ce qu'il soit refait après le report.
- Le contrôle voit la forme, pas le sens : il ne dit pas qu'un point de la réponse dit encore l'ancienne.
- Le conteneur passe de 384 à 512 Mo.
- L'image d'avant ignore la table : un retour arrière montre de nouveau le texte de git, et rien ne se perd.

## Confirmation

- `src/domaine/corrections/*.test.ts` : la superposition, l'écriture, les refus, tous provoqués.
- `corrections.test.ts` : le conflit, l'annulation, la panne du contrôle, le redémarrage.
- `acces.test.ts` et `routes-corrections.test.ts` : sans le droit, la réponse d'un cours inexistant.

## Révision

Après l'examen de l'été 2027 : si les corrections faites dans l'application dépassent celles de git, ou si le
report pèse, l'option 2 se rouvre avec ces faits.
