# Lot H2 : rester rapide après des mois de réponses (ancrage#431)

Le lot H2 vient de la même étude que le lot H1 (ancrage-donnees#378). L'ouverture d'un cours s'allongeait avec le
nombre de réponses : 3,3 s au bout d'une année scolaire, sur un téléphone simulé. Il ne change rien à l'écran, sauf
l'attente ; aucune échéance ne bouge, et rien ne change à l'API ni au contenu.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#437 ;
l'implémentation, ancrage#439.

## Les décisions

- **H2-D1. Le rejeu appelle le modèle de `ts-fsrs`, sans son ordonnanceur.** Mêmes formules, mêmes poids, mêmes
  arrondis (ADR-0012), une trentaine de fois plus vite. Aucune échéance n'est gardée : l'état se dérive du journal
  entier à chaque ouverture, donc ni un contenu neuf, ni un réglage de mémoire, ni une version ne le périment. La
  projection du rapport de suivi appelle le même modèle.
- **H2-D2. Une copie serrée du journal, sur l'appareil** (`CopieRangee`) : un enregistrement par personne et par
  cours, à côté du journal, qui reste seul à faire foi. À la lecture, la copie donne les réponses anciennes, et le
  journal celles qui viennent après sa borne. La borne est la dernière réponse de la personne, tous cours compris :
  sans cela, un cours resté calme relirait à chaque ouverture les réponses des autres. La copie ne sert que si les
  deux font le compte du journal ; sinon le journal se relit en entier.
- **H2-D3. La copie s'écrit après coup**, quand l'écran est au repos, et seulement si plus de 500 lignes ont été
  lues à côté d'elle. Elle ne s'écrit pas si le journal de la personne a été effacé entre-temps.
- **H2-D4. La copie disparaît avec le journal** : déconnexion, autre personne sur l'appareil, droit retiré.
- **H2-D5. Un journal déjà rangé ne se trie pas une seconde fois.**
- **H2-D6. Le calcul du matin se garde pour le cours ouvert**, non pour l'onglet affiché. Il se refait dès que ce
  qu'il lit change : le journal, le jour, le contenu, un choix.
- **H2-D7. Une synchronisation regarde avant de relire** : le nombre des réponses et la dernière d'entre elles sont
  ceux que l'écran connaît, rien n'est relu. L'écran ne les connaît qu'après un recalcul réussi : un recalcul qui
  échoue est retenté à la synchronisation suivante.
- **H2-D8. Sans examen au journal, « Fortschritt » n'en cherche pas les réponses.**

## Les mesures

Médianes au conteneur, sur un téléphone simulé (processeur ralenti quatre fois) et deux historiques inventés :

| | Avant | Après |
|---|---|---|
| Ouvrir, 33 155 réponses | 3 251 ms | 1 239 ms |
| « Heute », 33 155 réponses | 392 ms | 176 ms |
| « Fortschritt », 33 155 réponses | 568 ms | 176 ms |
| Ouvrir, 7 115 réponses | 1 210 ms | 728 ms |

Le modèle seul et l'ordonnanceur complet donnent les mêmes nombres sur 180 000 pas ; un test les compare sur des
suites tirées au hasard.

## Les limites

- Après un retour à la version précédente, celle-ci n'efface pas la copie d'un cours dont le droit est retiré.
  Rien n'en paraît à l'écran, et la déconnexion l'efface.
- La première ouverture après la mise à jour lit encore tout le journal : la copie se fait ensuite.
