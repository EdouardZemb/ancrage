# Lot F2 : le quiz calibré sur l'examen (ancrage-donnees#91)

Le Quiz et la Prüfung ne se résolvent plus par élimination : les mauvaises réponses ressemblent à la
question ou à la bonne réponse, et une carte peut écrire les siennes. La note suit un barème dont le
seuil se règle dans `examen.yaml`. Le retour d'usage est ancrage-donnees#244.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#136, l'implémentation ancrage#146.

## Écarts à l'issue

- Les questions de notions (point 2 de l'issue) et l'écriture des `distracteurs` du cours sont du
  contenu : elles se font au dépôt de données, par leurs propres PR. Ce lot n'en a livré que le code.
- `distracteurs` d'une carte est un objet à deux listes, et non une liste : une carte se demande
  dans les deux sens (F2-D3).
- L'issue ne demande que des distracteurs écrits ; son commentaire du 05/12/2026 laisse au cadrage le
  tirage par proximité : il est retenu (F2-C1).

## Les décisions

F2-C1 à F2-C4 sont les défauts du cadrage. Edouard a accepté les trois qui lui étaient posés (F2-C1,
F2-C2, F2-C3) le 23/12/2026 ; il demande lui-même le barème exact à l'enseignante. F2-D1 à F2-D8 sont
du plan.

- **F2-C1. Le tirage par proximité** vaut pour toutes les cartes, sans rien écrire dans les cours.
- **F2-C2. Partout où une carte se pose à choix** : le Quiz, la Prüfung et le pré-test, qui partagent
  `optionsQcm`.
- **F2-C3. Le barème** : deux droites, 0 % → 1, le seuil → 4, 100 % → 6. Sans la clé, le seuil reste
  60 %, soit exactement la note d'aujourd'hui. Le règlement de l'école le met à 55 % : la valeur
  s'écrit dans l'`examen.yaml` de l'instance. Le barème exact se demande à l'enseignante.
- **F2-C4. Les trois cases du Quiz** reprises dans l'issue le 28/10/2026 sont faites ici.

- **F2-D1. La proximité** (`src/domaine/seances/proximite.ts`). La tête d'un texte est ce qui
  précède « – », en forme canonique. La ressemblance de deux textes est le coefficient de Dice de
  leurs paires de lettres, les bords de chaque mot compris. Celle de deux unités est la plus grande
  des deux ressemblances, entre leurs questions et entre leurs réponses.
- **F2-D2. Le terme ou la définition en commun.** Une unité qui partage avec la question une glose de
  sa définition, ou une forme de son terme, n'est pas proposée, dans aucun des deux sens : elle serait
  juste. Les gloses sont les parties de la tête, sans les parenthèses, séparées par `,`, `;` ou `/` ;
  les formes d'un terme se découpent de même, parenthèses gardées (elles distinguent deux termes).
  Deux chapitres peuvent définir le même terme autrement : sans la seconde règle, la proximité
  proposerait d'abord cette réponse juste. Cela change le comportement repris du prototype, qui
  n'écartait pour le sens direct que le texte identique. Une question peut donc avoir moins de quatre
  options quand il reste trop peu de cartes. Si la règle écarte tout et que la carte n'a aucun
  distracteur écrit, le tirage revient à celle du prototype : une question à une seule option ne vaut
  rien. Les `reponses` d'une carte comptent parmi ses termes ; un terme avec une parenthèse recouvre
  le même terme sans parenthèse. Ni une virgule entre parenthèses, ni celle d'un nombre ne séparent.
- **F2-D3. La clé `distracteurs` d'une carte** : un objet strict, avec `recto` (les faux termes, pour
  le sens « définition vers terme »), `verso` (les fausses définitions), ou les deux. Chaque liste a
  au moins un texte ; chaque texte suit la règle du recto. Sont refusés, sans citer le texte : deux
  distracteurs de même forme canonique ; un `recto` que la carte accepte comme réponse ; un
  `verso` dont toutes les parties, parenthèse comprise, sont dans la vraie définition, où une partie
  se dit aussi sans sa parenthèse (sur une carte `q` ou `g`, une liste incomplète est admise) ; un `recto` sur une carte sans sens inverse, où il ne servirait jamais.
- **F2-D4. L'ordre des mauvaises réponses** : les écrites, mélangées ; la carte liée par
  `confondu_avec`, dans un sens ou dans l'autre, si elle est parmi les cartes du tirage (celle d'un
  autre chapitre est ignorée) ; trois tirées parmi les six plus proches du même
  type ; puis, s'il en manque, parmi les six plus proches des autres types. Trois au plus, sans
  répéter un texte : on dédoublonne avant de garder les six. Six, pour que la même question ne montre pas toujours les mêmes options.
- **F2-D5. La lecture sans rigueur.** Le client lit `distracteurs` et `seuilNote4` sans que la garde
  du cours servi les nomme : une valeur illisible est ignorée, le cours reste utilisable. Un
  distracteur écrit que la question accepte est écarté au tirage aussi.
- **F2-D6. `noteSuisse(points, questions, seuil)`** passe dans `bareme.ts`. `seuil_note_4` est un
  nombre strictement entre 0 et 1. L'arrondi au demi-point absorbe l'erreur des nombres à virgule.
- **F2-D7. Le Quiz.** Sous « Arbeitsblätter », le choix du sens est désactivé et ne relance plus la
  série. L'énoncé d'une question porte une étiquette, `type: 'carte' | 'texte'`. Seul un vrai/faux
  traduit ses codes : la question le dit (`vraiFaux`), et non le texte de l'option.
- **F2-D8. La version des clés.** Un cours monté ne reçoit `distracteurs` ni `seuil_note_4` qu'à
  partir de la version qui suit celle qui les connaît (invariant 8). Le cours d'exemple, dans
  l'image, les écrit dès ce lot.

## Les limites

- **Le contenu** est à part, dans ancrage-donnees#308 : les pièges écrits, les questions de notions
  et le seuil. Les questions chiffrées ont leurs mauvaises réponses (ancrage-donnees#307).
- **Le seuil reste à 60 %** (Edouard, 23/12/2026) tant que l'enseignante n'a pas dit le barème
  exact.
- **L'ADR-0005 n'est pas amendé.** Sa phrase sur la logique reprise « telle quelle » décrit la
  reprise du prototype, faite à l'étape 1. Les règles ont changé depuis, lot après lot, chacune dans
  son document.
- En production depuis la `v0.27.0`. L'essai au téléphone du 25/12/2026 a porté sur la Prüfung, qui
  partage le tirage ; l'onglet Quiz n'y était pas nommé.
