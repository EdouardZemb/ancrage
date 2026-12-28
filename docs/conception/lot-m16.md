# Lot M16 : la fin de séance montre ce qui a été manqué (ancrage#208)

À la fin d'une séance de « Heute », finie ou arrêtée, la personne relit ce qu'elle a manqué.

Son plan a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est
ancrage#210, l'implémentation ancrage#211 puis ancrage#216, pour M16-D4 à M16-D6.

## Les décisions

- **M16-D1. La séance retient ses manqués**, en mémoire, dans l'ordre des premières fautes, une fois
  chacun. `revenus` ne suffit pas : un élément difficile manqué n'y entre pas, et l'arrêt en retire.
- **M16-D2. La liste vient sous l'écran de fin**, après ses boutons, avec la ligne des éléments
  difficiles de « Fortschritt » : question, réponse, aide.
- **M16-D3. Un élément juste à son retour y reste** : il a été manqué. Une séance neuve repart de rien.
- **M16-D4. Le bilan dit le premier coup.** Une carte manquée puis sue n'était pas sue : le compte dit les
  éléments justes d'emblée, puis à part ceux qui l'ont été à leur retour.
- **M16-D5. Les cartes découvertes se comptent**, en tête du bilan. Une carte neuve que l'arrêt laisse
  sans réponse n'en est pas.
- **M16-D6. La première séance rassure** : l'accueil dit qu'on ne doit encore rien savoir, et la journée
  finie donne rendez-vous au lendemain, sans envoyer à l'aperçu (amendée par U2-D31,
  `docs/conception/lot-u2.md` : la fin d'une séance propose la fiche de la semaine ou le plan).

## Les limites

- Essayé au téléphone avec la liste des essais du 25/12/2026, au staging ; en production depuis la
  `v0.27.0`.
- Le bilan, l'accueil et la conclusion de la journée (M16-D4 à M16-D6) dépassent l'issue : l'écart a
  été accepté le 24/12/2026 (ancrage#216).
