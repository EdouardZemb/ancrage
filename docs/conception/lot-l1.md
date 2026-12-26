# Lot L1 : des couleurs lisibles et des réponses annoncées (ancrage#179)

Le lot L1 rend l'application lisible en mode clair, et dit à un lecteur d'écran si une réponse est
juste, et quelle était la bonne. Son plan, à tâches et sans tranches, a été supprimé à la clôture ; ce
document en garde les décisions sous leurs libellés, auxquels le code renvoie. **Le comportement est
fixé par le code et les tests.** Le plan est ancrage#163, l'implémentation et sa revue finale
ancrage#170. Le lot vient de trois cases d'ancrage#11.

**Le constat.** Mesuré le 23/12/2026 sur les jetons de `styles.css`, mode clair, pour un seuil AA de
4,5:1 : `--accent` donne 4,39 sur le fond de page et 4,05 sur son fond pâle ; `--good` 3,79 sur le
sien ; `--bad` 4,28 ; `--warn` 4,17 ; `--muted` 4,13 sur `--line` (la pastille `unit`). Tout le mode
sombre passe. Au lecteur d'écran, le verdict d'une question n'est dit nulle part au moment où il
tombe, une option juste ou fausse n'est dite que par sa couleur, et le nom d'une carte à retourner
cache la question et la réponse.

## Les décisions

- **L1-D1. Les jetons, pas les règles.** Cinq jetons du mode clair foncent à teinte presque égale :
  `--accent` `#0a7280`, `--good` `#1a7a42`, `--bad` `#b33a27`, `--warn` `#875c00`, `--muted`
  `#54646d`. Le mode sombre ne change pas. L'icône et la barre du téléphone gardent `#0b7f8f` : le
  blanc y passe, et changer le manifeste referait installer l'application.
- **L1-D2. Un test lit `styles.css`** (`src/client/contrastes.test.ts`). Une règle qui pose un texte
  et un fond en jetons se mesure sur sa paire ; une règle qui ne pose que le texte se mesure sur le
  fond de page et sur la surface ; une règle qui ne pose que le fond doit être dans une liste écrite,
  avec les textes qu'elle porte. Les couleurs en ligne (`Examen.tsx`, `Progression.tsx`) sont dans la
  même liste. Seuil 4,5 dans les deux modes. Un contrôle désactivé (`opacity`) en est exempt, comme
  dans WCAG 1.4.3.
- **L1-D3. Le texte d'invite d'un champ** prend `--muted`, avec `opacity: 1` : la couleur par défaut
  du navigateur est sous le seuil sur le fond de page, et Firefox la pâlit encore.
- **L1-D4. Deux façons d'annoncer, selon le focus.**
  - Quand un bouton de suite prend le focus, il est décrit par le verdict (`aria-describedby`) : le
    lecteur le dit avec le bouton, là où un message en file serait coupé par le changement de focus.
    C'est le cas des questions, du bilan d'un texte, et du « Weiter » d'une fiche.
  - Sinon, une zone `role="status"`, présente et vide avant la réponse, reçoit le verdict : une zone
    insérée déjà pleine n'est pas toujours lue. C'est le cas d'un élément d'une fiche, d'une partie
    d'un mot, d'un terme d'un texte et d'une carte retournée. Son contenu porte une clé d'étape :
    deux verdicts identiques de suite s'annoncent tous deux. Au retour d'un autre onglet, elle
    renaît pleine : accepté.
  - L'explication et l'aide gardent leur propre `status`, à côté du verdict, jamais dedans : elles
    disent autre chose que lui. La correction d'une affirmation, elle, n'avait pas d'annonce : elle
    entre dans la zone du verdict.
- **L1-D5. Un texte caché** (`.hors-ecran`) porte ce que l'écran dit par la couleur ou par un mot
  barré : « Deine Antwort: » devant la réponse barrée, « Richtige Antwort: » devant la bonne, le
  verdict d'une phrase ou d'une case jugée, devant sa correction. Une réponse juste ne se redit pas :
  au vrai/faux, « Richtig! Falsch » se contredirait. C'est toujours un élément à part, frère du
  texte qu'il présente. La description d'une carte saisie laisse dehors « Meine Antwort war auch
  richtig ».
- **L1-D6. Le pré-test reste neutre** (B-D14) : sa suite est décrite par la bonne option, qui a déjà
  son nom ; aucun texte n'est ajouté.
- **L1-D7. Une carte à retourner** garde son nom, « Karte umdrehen », et sa question la décrit. La
  réponse est annoncée quand la carte se retourne, par une zone hors de la carte : les enfants d'un
  `role="button"` ne sont pas lus.
- **L1-D8. Les fiches.** Chaque élément annonce son verdict. Le « Weiter » d'une tâche est décrit par
  le verdict du dernier élément, puis par le compte de justes (`feuilles_bilan`), seul après un
  détour par un autre onglet. Dans une tâche jugée d'un coup, chaque phrase ou case porte son verdict
  en texte caché, et une case fausse nomme ses bons termes. « Antwort zeigen » annonce la réponse
  modèle.
- **L1-D9. Rien ne change à l'écran** hors des couleurs. Restent dehors : des signes visibles en plus
  des couleurs ; les bordures des champs (WCAG 1.4.11) ; le focus, qui se perd quand le bouton pressé
  disparaît (d'une question, d'une partie de mot ou d'un terme au suivant, et au champ d'orthographe) ;
  l'écran du résultat d'une Prüfung, dont les fautes portent déjà ✓ et ✗ ; le verdict de chaque terme
  relu après coup dans un mot ou un texte. Une question d'un texte reste sans verdict avant le bilan,
  à l'écran comme au lecteur.

## Ce qui n'est pas vérifié

- Aucun essai avec un vrai lecteur d'écran : les annonces sont lues dans l'arbre d'accessibilité de
  Chromium et par les tests, pas écoutées.
- L'essai au téléphone du 25/12/2026, au staging, a porté sur le clair et le sombre. En production
  depuis la `v0.27.0`.
