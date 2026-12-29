# Lot U5 : les écrans peu vus disent juste et se rangent (ancrage#286)

Le lot U5 met au niveau du reste six écrans qu'on ouvre peu, d'après des tests exploratoires de tous
les écrans (EdouardZemb/ancrage-donnees#319, axes 1 à 6) : la correction d'un examen blanc, la
recherche, les messages hors ligne et de session expirée, la page du compte, une adresse fausse, la
notice de confidentialité.

Son plan a été supprimé à la clôture ; ce document en garde les décisions. **Le comportement est
fixé par le code et les tests.** L'implémentation, par tâche :

- la correction d'un examen blanc : ancrage#322 ;
- la recherche, et une entrée des nouveautés, la 11 : ancrage#326 ;
- hors ligne et session expirée : ancrage#329 ;
- la page du compte et les nouveautés relues : ancrage#330 ;
- une adresse fausse : ancrage#332 ;
- la notice : ancrage#333 ;
- le parcours de mesure de la revue finale : la PR de clôture.

Le plan est venu par ancrage#320. Le lot ne change ni le journal, ni l'API, ni le format des
contenus : il n'ajoute aucun seuil au retour arrière. Il s'est mené en même temps que le lot U3
(ancrage#271), qui a l'examen en cours ; de l'examen, ce lot ne touche que la correction.

## Les décisions

- **U5-D1. La correction d'un examen.** Les deux actions suivent la note, avant tout tableau. Les
  fautes se rangent par groupe (`groupeDeQuestion`), dans l'ordre du tableau « par chapitre »,
  chacun replié sous une ligne qui dit son nom et son nombre de fautes ; s'il n'y a qu'un groupe de
  fautes, il est ouvert d'emblée. Une faute garde son énoncé, la réponse attendue, la réponse donnée et le
  signalement. « Dans le premier écran » se mesure une fois l'encart des nouveautés refermé : tant
  qu'il est ouvert, il passe avant.
- **U5-D2. Signaler, dans la correction d'un examen,** était déjà un lien souligné et discret, de
  44 px de haut, depuis le lot U2 : rien n'a changé. Le critère est tenu par le pliage des fautes,
  qui ne laisse à l'écran que les liens du groupe ouvert.
- **U5-D3. Un résultat de recherche ouvre sa carte.** La recherche ne connaît que le sens direct :
  la série commence par l'unité directe de la carte trouvée, puis continue par la série ordinaire de
  son chapitre (`construireSeance` : les dues, puis des neuves), sans cette unité. Elle passe par la
  séance imposée, sans la marque « de l'examen ». Le chapitre des préférences devient celui de la
  carte, et l'état de l'onglet des cartes s'oublie avant que la série soit imposée, pas après. La
  réponse à cette carte entre au journal comme toute réponse des cartes, due ou non.
- **U5-D4. La suite des résultats.** Sous la liste, un bouton en montre trente de plus, et le focus
  va au premier résultat ajouté ; la phrase qui dit combien il en reste demeure. Le nombre montré se
  garde avec la saisie, dans l'état de l'onglet : au retour d'une carte, la liste est celle qu'on a
  quittée. Changer la saisie revient à trente.
- **U5-D5. Hors ligne, un écran qui veut le serveur le dit une fois.** Le contexte de l'application
  porte `horsLigne` : la session lue sans réseau (`hors_ligne`), ou le navigateur qui a dit perdre
  le réseau pendant que la page est ouverte (`offline`). Le bandeau le suit : il vient sans
  rechargement. Quand il est vrai, le compte et les appareils remplacent leur message d'échec du
  réseau par une ligne calme, sans alerte, et ce qui appelle le serveur est inactif : le nom, la
  langue, l'export (un lien, privé de son adresse et marqué `aria-disabled`), la suppression, un
  lien d'appareil, une passkey. Le mode clair ou sombre, propre à l'appareil, reste actif.

  L'état ne se lit pas dans `navigator.onLine` à l'ouverture, qui peut mentir, et il a toujours un
  chemin de retour : tant qu'il dure, la session se relit à l'événement `online`, quand la page
  redevient visible, et toutes les trente secondes ; une session lue remet tout en service. Les
  chargements qui avaient échoué repartent seuls au retour (`useRelanceAuRetour`).

  **Un écart au critère de l'issue, accepté le 28/12/2026 : la déconnexion reste active hors
  ligne.** Sur un téléphone partagé, elle doit rester à portée, avec l'abandon des réponses pas
  encore envoyées (1e-D11) ; hors ligne, son échec du réseau prend la ligne calme.
- **U5-D6. Session expirée.** L'état de l'en-tête du cours dit que les réponses attendent la
  connexion au compte, par deux textes à lui, quand la synchronisation est en `reconnexion`. Au
  chargement du compte et des appareils, l'échec `non_connecte` propose un lien vers la connexion à
  la place de « réessayer ». Les messages de la déconnexion et de la suppression, voulus (I2,
  1e-D11), ne changent pas ; l'accueil et l'administration sont hors périmètre.
- **U5-D7. La page du compte** a trois blocs titrés, dans cet ordre : la personne (le nom, les
  appareils, l'administration), l'apparence et la langue (dont les nouveautés), les données et la
  déconnexion, celle-ci en dernier. La liste des cours est devenue un seul lien vers l'accueil, en
  tête, de l'habillage des liens de retour. Il est là dès l'arrivée, et reste quand la liste ne se
  lit pas : aucun texte d'attente ne le précède, qui décalerait la page sous le doigt. Sans aucun
  cours, la phrase qui le dit reste, sans lien, puisque l'accueil renverrait au compte (P1-D1).
  L'appel qui liste les cours reste : il compte les cours, et c'est lui qui voit la session d'une
  autre personne (R36). Les liens vers un autre écran ont l'habillage du menu. Dans l'en-tête, le
  compte n'est plus un lien sur sa propre page : un texte, avec `aria-current="page"`.
- **U5-D8. Les nouveautés relues** se rangent de la plus récente à la plus ancienne, chacune sous
  le jour où elle a été écrite, la première ouverte, les autres repliées. `comptesAvant` est un
  seuil à venir, pas la date d'une version : le jour est une donnée à part. Le plan en faisait un
  champ de `Nouveaute` ; il est rangé dans une table du client, `ECRITE_LE`, par numéro, parce
  qu'une entrée déjà publiée ne change plus, pas même d'un champ (`scripts/nouveautes-publiees.ts`).
  Un test demande un jour par entrée, dans l'ordre des numéros, avant le seuil des comptes.
- **U5-D9. Une adresse fausse.** `route` dit quand le chemin n'était pas connu (`inconnu`) :
  l'accueil pour un chemin inconnu, l'aperçu pour un onglet au nom inconnu. `App` le retient dans un
  état à lui, hors de la route : l'écran montré porte une ligne « cette adresse n'existe pas »,
  au-dessus de lui, et l'adresse est remplacée par celle de l'écran. Une navigation qui remplace
  (les redirections de l'accueil vers le seul cours ou vers le compte) garde la ligne ; la première
  navigation voulue par la personne l'efface : un pas dans l'historique, ou une navigation dans la
  seconde qui suit un toucher ou une touche.

  La ligne passe un rechargement de mise à jour par une marque dans `sessionStorage`, qui ne vaut
  que si la page vient d'être rechargée : ouverte autrement, la page oublie la marque, et une
  adresse juste ne porte jamais la ligne d'une autre. Sans `sessionStorage`, la ligne s'affiche
  quand même. Un onglet au nom connu que le cours n'a pas, ou la recherche pendant un examen, mènent
  à l'aperçu sans ligne (M14). Un cours sans droit et un cours qui n'existe pas gardent le même
  écran (invariant 1) : la ligne ne dépend que du chemin.
- **U5-D10. La notice** ouvre par la liste de ses titres : chacun fait défiler jusqu'à sa section
  et y pose le focus, sans fragment dans l'adresse ni entrée d'historique. Les sections prennent un
  identifiant tiré de leur rang. Un lien de retour mène au dernier chemin de l'application montré
  avant la notice, que `App` retient (`chemin-d-avant.ts`), et à l'accueil s'il n'y en a pas (une
  notice ouverte directement, ou rechargée) : c'est une navigation ordinaire, pas un pas en arrière.
  Le texte de la notice et `notice-gabarit.ts` ne changent pas.
- **U5-D11. Les nouveautés** : l'entrée 9 étant promise à une version, le lot a ouvert la
  suivante, devenue la 11 avant toute étiquette, et y a mis une ligne par écran.

## La revue finale

Chaque tâche a été relue par une autre session avant sa fusion. Deux de ses constats étaient
bloquants, et sont corrigés dans la PR de leur tâche : un écran rendu inactif par le signal
« hors ligne » pouvait le rester sans chemin de retour (U5-D5), et la ligne d'une adresse fausse
pouvait revenir sur une adresse juste (U5-D9). La relecture de la clôture a trouvé un reste du
premier : le réseau dit perdu par le navigateur, page ouverte, n'avait que l'événement `online` pour
revenir. La PR de clôture lui donne la même relecture.

Un parcours de mesure, `e2e/mise-a-jour/ecrans-peu-vus.spec.ts`, passe le compte, une adresse
fausse et la notice par `pourChaqueEcran` : 360 et 320 px, les deux langues, clair et sombre, sans
défilement horizontal, des cibles de 44 px. La correction d'un examen a sa mesure dans le parcours
de l'examen. Le domaine ne reçoit aucune règle : la mutation n'a rien de neuf à éprouver. Les règles
d'écran ont été éprouvées par des mutants posés à la main, tâche par tâche.

## Ce qui reste

- Sur une adresse fausse, la ligne reste au-dessus d'une séance jusqu'à la première navigation.
- Les axes 7 à 11 des mêmes tests exploratoires restent des pistes
  (EdouardZemb/ancrage-donnees#319).

## L'essai

Au staging, sur un téléphone Android : la correction d'un examen blanc rendu ; une carte ouverte
depuis la recherche, et « en montrer trente de plus » ; le compte en mode avion, puis de retour en
ligne ; l'ordre de la page du compte et les nouveautés relues ; une adresse inventée ; la notice,
son sommaire et son retour.
