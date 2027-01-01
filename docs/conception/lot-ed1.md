# Lot ED1 : corriger une carte dans l'application (ancrage#460)

Une personne à qui le propriétaire en donne le droit corrige une carte depuis son téléphone. La correction paraît
sans étiquette, se pose par-dessus git, s'annule, et se reporte ensuite dans git. Études :
EdouardZemb/ancrage-donnees#408 et EdouardZemb/ancrage-donnees#409.

**Le comportement est fixé par le code et les tests** ; la décision de fond est l'ADR-0024.

## Les décisions

- **ED1-D1. Une correction est un geste** : une ligne de la table `correction`, avec chaque champ changé, son texte
  dans git ce jour-là, son texte d'avant et son texte d'après. Rien ne s'y efface. Annulée ou reportée, la ligne
  prend une date, une seule fois.
- **ED1-D2. Le texte montré est celui de la dernière correction active du champ.** En annuler une l'ôte de la suite :
  le texte d'avant revient, ou celui de la correction suivante s'il y en a une.
- **ED1-D3. Git se compare par champ.** Git porte le texte d'une correction : elle et celles d'avant sont reportées.
  Git porte le texte d'où une correction active est partie : elle s'applique. Un troisième texte : elle s'applique,
  et l'écart se signale. La carte n'est plus au cours : la correction s'écarte, et se signale.
- **ED1-D4. Le cours corrigé passe par le contrôle des fichiers**, sur le texte YAML corrigé, et non par un second
  contrôle. La même fonction écrit ce texte au serveur et dans la commande du report.
- **ED1-D5. Le contrôle se fait dans un processus à part**, qui lit lui-même les fichiers, avec une mémoire bornée. La
  limite du conteneur passe à 512 Mo. Les écritures se suivent une à une.
- **ED1-D6. Au démarrage, une carte corrigée que le contrôle refuse perd ses corrections**, le temps de ce contenu ;
  en dernier recours, git seul. Ce qui est écarté se voit dans l'administration. Rien n'empêche le serveur de démarrer.
- **ED1-D7. Deux permissions de plus, `modifier` et `verifier`**, dans la table des droits, pour une personne
  nommée. `modifier` demande aussi le droit d'apprendre, et un cours qui porte une dérogation, hors cours de langue.
- **ED1-D8. Le propriétaire modifie toujours, mais ne vérifie pas d'office** : sa correction repasse la carte
  « à vérifier », comme toute autre. Seul le droit `verifier`, donné par lui, la garde « vérifiée » ;
  il peut se le donner.
- **ED1-D9. Les routes des droits d'aujourd'hui ne disent que `apprendre`** : l'administration précachée de la
  version d'avant compte ce qu'un retrait fait perdre, et lirait un droit de trop.
- **ED1-D10. L'écran lit la carte au serveur avant de l'ouvrir**, et envoie le texte qu'il a montré. Si ce texte a
  changé, rien ne s'écrit, et les deux versions se montrent.
- **ED1-D11. Le refus dit le champ et une raison d'une liste fermée**, que l'écran traduit. Le message du contrôle,
  en français, ne sert qu'au journal.
- **ED1-D12. Le nom de qui a corrigé ne se montre qu'au propriétaire.** Les autres voient les leurs, et rien d'autre.
- **ED1-D13. « Est-ce la même question, mieux dite ? » se demande à l'écran.** Le serveur ne peut pas en juger.

## Ce que l'essai a montré

- Enregistrer une correction dans un contenu de quelque 5 000 questions prend 1,3 s au conteneur, contrôle compris.
  Pendant ce temps, le serveur répond aux autres : le contrôle est dans un autre processus.
- Le relevé téléchargé, écrit par `contenus:reporter` dans une copie des fichiers, n'y change que la ligne corrigée
  et le statut de la carte.
- Au staging, sur le cours de l'instance : enregistrer prend 3,3 s ; le cours rouvert sert le texte corrigé,
  l'administration le montre à côté de l'ancien, et l'annulation rend le texte de git.
- La `v0.39.0` démarre sur la base migrée et sert le texte de git ; la correction revient avec la version neuve.

## Les limites

- Ne se corrigent pas : un cours sans dérogation de diffusion, un cours de langue, une carte à explication.
- Le contrôle voit la forme, pas le sens : une réponse changée passe même si ses points disent encore l'ancienne.
  L'écran demande de les relire, et c'est tout.
- Une correction reste une dette tant qu'elle n'est pas reportée dans git : l'administration dit combien attendent.
- Git reste la base jusqu'à l'examen du cours de l'instance ; le choix se revoit ensuite, sur les faits.
- L'essai sur un téléphone Android reste à faire.
