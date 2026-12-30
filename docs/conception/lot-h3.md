# Lot H3 : deux appareils qui se suivent (ancrage#432)

Le lot H3 vient de la même étude que les lots H1 et H2 (ancrage-donnees#378). Une personne qui passait du téléphone à
la tablette, restée ouverte, y refaisait ce qu'elle venait de faire : 5 cartes sur 20 dans l'essai. Rien ne change
au journal, à l'API ni au contenu.

Son plan, à tâches, a été supprimé à la clôture ; ce document en garde les décisions sous leurs libellés,
auxquels le code renvoie. **Le comportement est fixé par le code et les tests.** Le plan est ancrage#440 ;
l'implémentation, ancrage#441.

## Les décisions

- **H3-D1. Le retour au premier plan synchronise**, dans un cours et à l'accueil qui liste plusieurs cours. Un
  retour à moins de 30 s du précédent, ou de l'ouverture, ne redemande rien.
- **H3-D2. Une carte est « faite ailleurs »** quand sa dernière réponse du jour vient d'un autre appareil, et
  qu'elle n'est plus due aujourd'hui. Manquée ailleurs, elle est encore due, et reste. Une réponse de pré-test ou
  anticipée ne compte pas.
- **H3-D3. La série en cours retire les cartes faites ailleurs depuis son début**, dans « Heute » et dans les
  cartes. Elle retient celles qui l'étaient déjà quand elle s'est composée, et celle que la personne vient de
  manquer ici : cette dernière revient, même avant que le journal ait rangé la faute. Ce que la personne répond sur
  le même appareil, dans un autre onglet, ne la change pas (M2-P6).
- **H3-D4. La carte à l'écran ne se retire pas.** Une série qui n'a plus qu'elle finit par l'écran de fin habituel.
  « Heute », avant la première réponse, se recompose comme avant, mais garde en tête la carte à l'écran, telle
  qu'elle est, si elle est encore à poser et qu'elle est retournée, ou que l'autre appareil vient de répondre.
  Une carte pas touchée laisse sinon la place, à une carte devenue due par exemple.
- **H3-D5. Le bilan reste celui de la série** : une carte retirée n'y compte ni comme faite ni comme découverte ;
  manquée ici puis sue ailleurs, elle y compte une fois. La ligne du jour, elle, inclut les réponses des autres
  appareils, dès qu'elles arrivent.
- **H3-D6. Un examen, une fiche, un quiz et la descente ne changent pas.**
- **H3-D7. L'historique qui arrive.** Un appareil dont le journal du cours est vide, et qui n'a jamais lu celui du
  serveur, le dit dans « Heute » au lieu d'une journée. L'attente finit avec la première synchronisation, réussie
  ou non, et au plus tard après 5 s.

## Les limites

- Deux appareils ouverts en même temps, côte à côte, ne se suivent qu'au retour au premier plan.
- Avant la première réponse, la carte à l'écran laisse la place si c'est elle qu'on vient de faire ailleurs : un
  texte commencé sur cette carte est perdu.
- Un compte qui n'a encore aucune réponse attend un instant à chaque ouverture, le temps de la synchronisation.
