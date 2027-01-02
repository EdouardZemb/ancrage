# Journal des lots

Ce que chaque lot d'ancrage a livré, une entrée par lot, la plus récente d'abord. L'« État » de
[`CLAUDE.md`](CLAUDE.md) ne dit que le présent : à la clôture d'un lot, ce qui en sort vient ici,
tel quel. La date d'une entrée est celle de la fusion de la PR de clôture du lot ; pour le lot 1a,
celle de sa mise en ligne ; pour le lot S3, dont l'issue reste ouverte, celle de la naissance de ce
dépôt. Les entrées du lot 1a au lot M10 sont le texte que portait l'« État » le 28/11/2026.

Les entrées d'avant le lot S3 racontent des lots passés dans le dépôt d'origine, devenu le dépôt de
données : leurs renvois `ancrage-donnees#NNN` désignent ses issues, qui y restent, et leurs chemins
`instance/…` sont ceux d'alors.

## Lot M33 — 2027-01-02

Le lot M33 invite à dire la réponse à voix haute avant de retourner une définition manquée (ancrage#502). Ses décisions
et ses limites sont dans `docs/conception/lot-m33.md` :
- l'invitation remplace l'indice sous la question, quand la dernière réponse à la définition était fausse ; elle
  n'ajoute ni geste, ni champ, ni micro, et rien ne va au journal ;
- elle ne paraît ni dans un cours de langue, qui a « Dire » après la réponse, ni sur une question d'un niveau haut ;
- elle s'enlèvera si la réussite le lendemain d'une faute ne monte pas en quatre semaines.

## Lot « liens » — 2027-01-02

Le lot « liens » ouvre une page extérieure depuis une fiche (ancrage#495). Ses décisions et ses limites sont dans
`docs/conception/lot-liens.md` :
- une tâche de fiche porte un `lien`, un texte et une adresse en `https://` ; il s'affiche sous la consigne, avec
  le nom du site, au premier passage, à la reprise et dans la correction ;
- il s'ouvre hors de l'application, qui garde la tâche en cours ; rien ne part vers le site avant le geste ;
- un cours monté n'écrit la clé qu'à la version qui suit la première étiquette posée après la `v0.40.0`.

## Lot LG3 — 2027-01-02

Le lot LG3 fait entendre tout mot affiché d'un cours de langue, et redire la réponse (ancrage#485). Ses décisions, son
essai et ses limites sont dans `docs/conception/lot-lg3.md`, et l'ADR-0017 est amendé :
- toucher un mot le dit ; un haut-parleur ou « Écouter les mots » sert là où toucher a déjà un sens ; rien ne
  s'entend pendant un examen ;
- la réponse se dit dès qu'elle paraît, un réglage la coupe ; « Dire » rend à la personne sa voix, puis le modèle,
  sans rien garder ni envoyer ;
- les sons se gardent sur le téléphone ; un dialogue anglais se dit à deux voix, et `contenus:sons --verifier` refuse
  un mot sans son dans la CI des données.

De l'« État » sort : « Les derniers lots faits sont AD5, M32 et MU2 (ancrage#476), sur le staging : « Heute » pose une
lecture de notes chronométrée ».

## Lot MU2 — 2027-01-02

Le lot MU2 fait lire des notes contre la montre (ancrage#476). Ses décisions, son essai et ses limites sont dans
`docs/conception/lot-mu2.md`, et la vitesse au journal dans l'ADR-0026 :
- une carte écrit une étendue de notes, une durée et un but (`musique.tirage`) ; « Heute » la pose en série, une
  note à la fois, sept noms à toucher, et dit la vitesse en notes justes par minute ;
- la vitesse va au journal, rien des notes ; manquée, la série revient le lendemain ; la vue d'ensemble dit la
  dernière vitesse et la meilleure ;
- un cours monté n'écrit la clé qu'à la version qui suit la première étiquette posée après la `v0.40.0`.

De l'« État » sort : « Les derniers lots faits sont AD5 et M32 (ancrage#478), sur le staging : « Heute » propose un
texte à lire, à la place de cartes neuves ».

## Lot M32 — 2027-01-01

Le lot M32 mène aux textes d'un cours sans allonger la semaine (ancrage#478). Ses décisions et ses limites sont dans
`docs/conception/lot-m32.md` :
- entre deux séries de « Heute », une fois par semaine au plus, un texte dont les mots sont connus se propose, et
  « Pas maintenant » le retire pour sept jours ;
- un texte lu prend la place d'autant de cartes neuves qu'il demande de réponses, réparties sur sept jours
  (M32-D6, le 02/01) ; les révisions ne bougent pas.

De l'« État » sort : « Le dernier lot fait est AD5 (ancrage#474), sur le staging : l'administration compare l'usage
de la classe d'un mois à l'autre ».

## Lot AD5 — 2027-01-01

Le lot AD5 compare l'usage de la classe d'un mois à l'autre (ancrage#474). Ses décisions, ses mesures et ses limites
sont dans `docs/conception/lot-ad5.md` :
- dans « Utilisation », chaque cours montre deux périodes de quatre semaines : jours de révision, réponses, réussite,
  questions difficiles, part vue du programme, et personnes par fonction ;
- une moyenne demande cinq personnes, les mêmes dans les deux périodes : rien ne se dit d'une personne seule ;
- la notice dit que ces chiffres d'ensemble se comparent d'un mois à l'autre.

## Lot MU1 — 2027-01-01

Le lot MU1 fait porter de la musique à une carte (ancrage#466, ADR-0025). Ses décisions et ses limites sont dans
`docs/conception/lot-mu1.md` :
- une carte écrit quelques notes dans une notation courte (`musique`), pour une portée en clé de sol, de fa, de
  guitare ou de piano ; le contrôle refuse une notation fausse en disant l'endroit ;
- l'application dessine la portée et joue les notes, sans fichier son et hors ligne ; une carte peut se lire, se
  reconnaître à l'oreille, ou les deux ;
- avec de mauvais extraits écrits, la carte se demande aussi du texte vers les portées : on choisit parmi deux à
  quatre portées, au quiz, à l'examen blanc et dans la séance du jour ;
- le cours d'exemple a un chapitre de cinq cartes à extrait ; aucun cours monté n'emploie encore la clé.

## Lot ED1 — 2027-01-01

Le lot ED1 permet de corriger une carte dans l'application (ancrage#460, ADR-0024). Ses décisions et ses limites
sont dans `docs/conception/lot-ed1.md` :
- le propriétaire, ou une personne à qui il en donne le droit, corrige une carte après y avoir répondu ; git reste
  la base, et la correction se pose par-dessus, sans étiquette ;
- le cours corrigé passe le contrôle des fichiers dans un processus à part, et un refus se dit en mots simples ;
- l'administration donne les droits, montre et annule les corrections, et rend le relevé que
  `contenus:reporter` écrit dans git ;
- la limite de mémoire du conteneur passe à 512 Mo.

## Lot M30 — 2027-01-01

Le lot M30 montre côte à côte une carte difficile et celle qu'on confond avec elle (ancrage#456). Ses décisions,
et pourquoi le nombre de cartes difficiles par jour n'est pas limité, sont dans `docs/conception/lot-m30.md`.

## Lot M31 — 2027-01-01

Le lot M31 fait compter les schémas et l'écoute dans la journée (ancrage#457). Ses décisions sont dans
`docs/conception/lot-m31.md` :
- dix points de schéma neufs au plus entrent chaque jour dans les révisions, les suivants les jours d'après, et
  l'écran des schémas le dit (M31-D1 à D3) ;
- l'écoute prend d'abord les cartes de la journée, et une carte qu'on y a jugée ne revient pas à l'écran le
  même jour (M31-D4, D5).

## Lot M29 — 2027-01-01

Le lot M29 ne compte plus un examen rendu sans une seule réponse (ancrage#455). Ses décisions sont dans
`docs/conception/lot-m29.md` :
- ni note, ni faute, ni examen au journal, que la personne le rende ou que son temps finisse (M29-D1) ;
- l'onglet le dit, et propose aussitôt d'en commencer un autre, le même palier compris (M29-D2).

## Lot M28 — 2027-01-01

Le lot M28 laisse choisir jusqu'à deux heures par jour (ancrage#454). Ses décisions sont dans
`docs/conception/lot-m28.md` :
- 60, 75, 90 et 120 minutes s'ajoutent à 15, 30 et 45, dans tous les cours (M28-D1) ;
- c'est un maximum : rien ne s'ajoute pour remplir la journée, et un jour libre reste libre (M28-D2).

## Lot M27 — 2026-12-31

Le lot M27 fait voir venir l'examen (ancrage#449). Ses décisions et son essai à rebours sont dans
`docs/conception/lot-m27.md` :
- « Fortschritt » estime la part sue le jour de l'examen, par partie du programme s'il en a (M27-D1 à M27-D4, D6) ;
- il montre ce que chaque semaine demande, contre le temps de la personne, qui s'y règle aussi (M27-D5, D7) ;
- la fin d'une série invite de temps en temps à un examen blanc (M27-D9, D10).

De l'« État » sort : « Les derniers lots faits sont H1 à H3 ; ils sont en prod depuis la `v0.38.0` ».

## Lot H3 — 2026-12-30

Le lot H3 fait se suivre deux appareils de la même personne (ancrage#432). Ses décisions sont dans
`docs/conception/lot-h3.md` :
- l'application qui revient au premier plan se synchronise (H3-D1) ;
- la série en cours ne repose plus ce que l'autre appareil a fait, sans changer la carte à l'écran, et la ligne du
  jour le compte (H3-D2 à H3-D5) ;
- un appareil neuf dit que l'historique arrive, au lieu d'une journée fausse (H3-D7).

De l'« État » sort, sur le lot H1 : « le cours s'ouvre sans attendre le réseau, et un contenu neuf ne remplace
plus une carte commencée. Il est sur le staging ; la prod est à la `v0.37.0`, sans lui ».

## Lot H2 — 2026-12-30

Le lot H2 garde l'application rapide après des mois de réponses (ancrage#431). Ses décisions et ses mesures sont dans
`docs/conception/lot-h2.md` :
- le rejeu appelle le modèle de `ts-fsrs` sans son ordonnanceur, pour les mêmes échéances (H2-D1) ;
- une copie serrée du journal, sur l'appareil, évite de le relire ligne par ligne ; le journal reste seul à faire
  foi (H2-D2 à H2-D4) ;
- le calcul du matin se garde d'un onglet à l'autre, et une synchronisation qui n'a rien apporté ne relit rien
  (H2-D6, H2-D7).

## Lot V2 — 2026-12-30

Le lot V2 juge les trous d'une fiche sans refuser ni accepter à tort (ancrage#433). Ses décisions sont dans
`docs/conception/lot-v2.md` :
- la clé `ordre_libre` admet les réponses d'une phrase dans tous les ordres, chacune une fois (V2-D1) ;
- la clé `exacte` compare un trou tapé à la lettre près, comme un mot d'orthographe (V2-D2) ;
- l'instantané de référence et la liste à relire disent les deux clés (V2-D3).

Aucun cours en service ne porte encore ces clés : rien ne change à l'écran, et l'encart des nouveautés n'en dit rien.

## Lot H1 — 2026-12-30

Le lot H1 ouvre le cours sans attendre le réseau (ancrage#412). Ses décisions sont dans
`docs/conception/lot-h1.md` :
- l'appareil qui connaît la personne affiche son cours tout de suite ; la session se vérifie ensuite, et rien ne
  part ni ne se range avant la réponse du serveur (H1-D2 à H1-D4) ;
- une requête qui ne reçoit plus rien est abandonnée, et vaut une absence de réseau (H1-D1) ; son retour envoie ce
  qui attend, même si le navigateur ne le dit pas (H1-D8) ;
- un contenu neuf attend la fin de ce qui est commencé, et un champ de saisie ne passe plus d'une carte à l'autre
  (H1-D5 à H1-D7).

De l'« État » sort, sur le lot LG2 : « un cours peut apprendre l'anglais. Il est sur le staging, sans cours qui le
montre ».

## Lot LG2 — 2026-12-30

Le lot LG2 ajoute l'anglais aux langues qu'un cours peut apprendre (ancrage#397). Ses décisions sont dans
`docs/conception/lot-lg2.md` :
- la clé `langue_apprise` admet `en`, l'interface restant en allemand ou en français (LG2-D1, LG2-D2) ;
- une phrase tapée se compare par ses formes longues, et l'apostrophe se juge (LG2-D3 à LG2-D5) ;
- une voix américaine du domaine public dit l'anglais, et les libellés nomment la langue apprise (LG2-D6,
  LG2-D7).

Aucun cours en service ne porte encore cette valeur : rien ne change à l'écran, et l'encart des nouveautés n'en dit
rien. De l'« État » sort, sur le lot U4 : « la dernière réponse à une carte s'annule ».

## Lot U4 — 2026-12-29

Le lot U4 annule la dernière réponse à une carte (ancrage#272). Ses décisions sont dans
`docs/conception/lot-u4.md` :
- l'annulation est un événement de plus au journal, qui n'efface rien ; la réponse annulée ne compte plus
  nulle part (ADR-0021, U4-D1 à U4-D4) ;
- « Rückgängig », dans « Heute » et l'onglet des cartes, rend l'écran d'avant le geste : la carte retournée, sa
  saisie, ses points cochés, le compte du jour (U4-D5 à U4-D10) ;
- à l'écoute, le dernier verdict se reprend aussi, dit à voix haute ou donné par un bouton, jusque sur l'écran
  de fin (U4-D11).

Il a pris deux versions : la `v0.35.0` comprend une annulation, la suivante l'émet. Le retour arrière ne
redescend alors plus sous la `v0.35.0`. De l'« État » sort, sur le lot N6 : « une définition se juge point par
point ».

## Lot N6 — 2026-12-29

Le lot N6 juge une définition point par point (ancrage#383). Ses décisions sont dans
`docs/conception/lot-n6.md` :
- une carte peut découper sa définition en points indispensables, en plus, et à ne pas dire, sans changer sa
  phrase, dont le quiz, l'écoute et l'autre sens se servent (N6-D1 à N6-D5) ;
- elle n'est sue que si tout l'indispensable est coché, et rien de faux (N6-D6) ;
- les points se cochent à l'écran une fois la carte retournée, et le verdict, avec sa raison, se lit à mesure
  au-dessus du bouton (N6-D7, N6-D8) ;
- des points montrés retiennent la séance (N6-D10).

Le lot ne change ni le journal, ni l'API en écriture. De l'« État » sort, sur le lot M26 : « des paliers, des
objectifs et leurs examens dans le programme ».

## Lot M26 — 2026-12-29

Le lot M26 donne au programme des objectifs, des paliers et leurs examens (ancrage#355). Ses décisions sont
dans `docs/conception/lot-m26.md` :
- une étape porte des objectifs à cocher, et les étapes se rangent sous des paliers repliables (M26-D1 à
  M26-D3, M26-D11, M26-D12) ;
- un palier peut avoir son examen, annoncé et offert dans « Heute », qui se repasse et dit quoi revoir
  (M26-D4, M26-D13 à M26-D17) ;
- un programme qui le permet se décale d'une à quatre semaines, et revient en arrière (M26-D5, M26-D18 à
  M26-D22) ;
- les coches et les décalages vont au journal, sans être une progression (ADR-0022, M26-D6 à M26-D10).

La liste ouverte par défaut dans les cartes, le quiz et les schémas suit désormais le vrai départ de la
personne, dans tout cours qui a un programme en semaines, tant qu'elle n'a gardé aucun réglage. De
l'« État » sort, sur le lot LG1 : « un cours peut enseigner une langue, avec deux voix ».

## Lot LG1 — 2026-12-28

Le lot LG1 sert un cours de langue (ancrage#354). Ses décisions sont dans `docs/conception/lot-lg1.md` :
- la clé `langue_apprise` du manifeste dit la langue des rectos ; sans elle, rien ne change (LG1-D1, LG1-D2) ;
- une carte se demande dans les deux sens, même si son recto finit par « ? », et une phrase se compare sans
  sa ponctuation (LG1-D3, LG1-D4) ;
- une faute de terminaison ou d'article est comptée fausse, et l'écran nomme le mot en cause (LG1-D5,
  LG1-D6) ;
- chaque côté se dit par une voix de sa langue, et l'écoute fait dire la langue apprise (LG1-D7 à LG1-D9) ;
- les libellés nomment les langues, et un dialogue s'affiche réplique par réplique (LG1-D10, LG1-D11).

Le lot ne change ni le journal, ni l'API en écriture. De l'« État » sort, sur le lot N5 : « « Comment ça
marche ? » explique une notion sous sa carte ».

## Lot N5 — 2026-12-28

Le lot N5 ouvre, au verso d'une carte, le mécanisme de sa notion (ancrage#356). Ses décisions sont dans
`docs/conception/lot-n5.md` :
- une carte peut porter une `explication`, en trois étages au plus, l'idée, la formule et la théorie, avec un
  dessin, un calcul ou un petit tableau ; chaque signe d'une formule y a son nom (N5-D1 à N5-D4) ;
- « Comment ça marche ? » l'ouvre une fois la réponse vue, dans « Heute », les cartes et la recherche, et
  rend la carte retournée, pas encore jugée (N5-D9 à N5-D11) ;
- `retenir` nomme les cartes qui en naissent, et qui portent la révision (N5-D5, N5-D12) ;
- `contenus:verifier` signale une explication dont rien ne part en révision, et une notion très employée qui
  n'en a pas (N5-D6).

Le lot ne change ni le journal, ni l'API en écriture. De l'« État » sort, sur le lot N4 : « la fin d'une
séance propose les notions voisines d'une notion solide ».

## Lot N4 — 2026-12-28

Le lot N4 élargit depuis ce qu'on sait, dans un cours sans planning dont les cartes ont des liens
(ancrage#338). Ses décisions sont dans `docs/conception/lot-n4.md` :
- la fin d'une séance propose jusqu'à trois notions jamais vues, voisines d'une notion solide sue dans la
  journée, d'où qu'elles viennent dans le cours (N4-D1 à N4-D3, N4-D5) ;
- toucher l'une pose sa carte ; la réponse est ordinaire, et la notion compte dans les cartes neuves du
  jour, dont le plafond borne aussi les propositions (N4-D4, N4-D6, N4-D7) ;
- les cartes neuves dont les notions employées sont déjà vues passent d'abord, sans en bloquer aucune
  (N4-D8) ;
- rien n'est gardé au-delà de la séance, ni proposition, ni refus (N4-D10).

Le lot ne change ni le journal, ni l'API, ni le format des contenus. De l'« État » sort, sur le
lot U3 : « un examen et une fiche ouverts n'ont rien autour d'eux ».

## Lot U3 — 2026-12-28

Le lot U3 ne laisse à l'écran, pendant un examen blanc ou une fiche, que ce qui sert à répondre
(ancrage#271, d'après EdouardZemb/ancrage-donnees#313). Ses décisions sont dans
`docs/conception/lot-u3.md` :
- un examen ouvert et une fiche ouverte sur ses étapes n'ont ni en-tête, ni barre d'onglets, ni
  encart ; leur haut tient en une ligne (U3-D1, U3-D2) ;
- un examen se quitte et se reprend, par le bouton ou par le « retour » du téléphone, sans rien
  perdre (U3-D3, U3-D4) ;
- avant de rendre un examen, ses questions se voient dans une liste, répondues ou à faire (U3-D5) ;
- une fiche montre sa tâche d'abord, ses étapes dessous ; quittée en route, elle se rouvre à son
  étape, tâche entamée comprise (U3-D6 à U3-D8) ;
- un second toucher rapide ne répond pas à l'écran qui vient de s'ouvrir, et ne rend rien (U3-D12).

Le lot ne change ni le journal, ni l'API, ni le format des contenus. De l'« État » sort, sur le
lot M25 : « tenir le rythme jusqu'à l'examen : un jour chargé garde une part aux cartes neuves de
l'étape en cours (`docs/conception/lot-m25.md`). Il est sur le staging, comme le lot U5
(ancrage#286), pour la prochaine étiquette ».

## Lot M25 — 2026-12-28

Le lot M25 fait tenir le rythme jusqu'à l'examen (ancrage#327, d'après EdouardZemb/ancrage-donnees#335), dans
un cours qui a un planning et une date d'examen. Ses décisions sont dans `docs/conception/lot-m25.md` :
- une étape sans carte, qu'une autre suit, sert à rattraper : les cartes neuves de tout ce qui est ouvert se
  répartissent jusqu'à l'ouverture suivante, et l'écran dit combien par jour (M25-D1 à M25-D3) ;
- un jour chargé garde un tiers de ses places au plus aux cartes neuves de l'étape en cours, mêlées aux
  révisions ; le temps choisi borne toute la journée, et rien n'est retiré (M25-D4, M25-D5, M25-D7, M25-D8) ;
- dans un cours tout en FSRS, les révisions les plus fragiles passent d'abord (M25-D6) ;
- la dernière révision d'avant l'examen ne vise que ce que FSRS prévoit su à moins de 95 % ce jour-là, dans
  tout cours qui a une date d'examen, et la vague des trois dernières semaines n'est plus dite un retard
  (M25-D9, M25-D10) ;
- ce que l'écran annonce pour demain est ce que « Heute » donne le lendemain (M25-D11).

En simulation, à 45 minutes par jour, 85 % des questions de cartes sont sues le jour de l'examen, contre 73 %
avant le lot. Le lot ne change ni le journal, ni l'API, ni le format des contenus. De l'« État » sort, sur les
lots U5 et N3 : « six écrans peu vus disent juste et se rangent » ; « la carte qui grandit (ADR-0020), dont la
seconde version est aussi sur le staging, pour la `v0.34.0` ». La `v0.34.0`, elle, est en prod depuis le
28/12/2026.

## Lot U5 — 2026-12-28

Le lot U5 met au niveau du reste six écrans qu'on ouvre peu (ancrage#286, d'après
EdouardZemb/ancrage-donnees#319). Ses décisions sont dans `docs/conception/lot-u5.md` :
- la correction d'un examen blanc montre ses deux actions sous la note, et range les fautes par groupe,
  repliées (U5-D1, U5-D2) ;
- un résultat de recherche ouvre sa carte, et la liste en montre trente de plus à la demande (U5-D3,
  U5-D4) ;
- hors ligne, le compte et les appareils le disent une fois, calmement, et ce qui veut le serveur est
  inactif, sauf la déconnexion ; une session expirée propose de se reconnecter (U5-D5, U5-D6) ;
- la page du compte a trois blocs, la déconnexion en dernier, et les nouveautés se relisent par jour, la
  plus récente d'abord (U5-D7, U5-D8) ;
- une adresse fausse se dit, sur l'écran le plus proche (U5-D9) ;
- la notice ouvre par son sommaire et ramène à l'écran d'avant (U5-D10).

Le lot ne change ni le journal, ni l'API, ni le format des contenus. De l'« État » sort, sur le lot N3 :
« une notion solide change de question, d'un cas à trancher à une situation neuve. La `v0.33.0`, en prod,
en porte la première version, qui ne montre rien ».

## Lot N3 — 2026-12-28

Le lot N3 fait grandir la question d'une notion que la mémoire tient (ancrage#302, ADR-0020). Ses
décisions sont dans `docs/conception/lot-n3.md` :
- une carte peut porter des `questions` d'un niveau, « discerner », « expliquer » ou « transférer » ; la
  notion garde une seule carte et une seule échéance (N3-D1 à N3-D3) ;
- tenue huit jours et sue à son échéance, elle monte d'un cran, la question suivante venant dans trois
  semaines au plus ; une faute à un niveau haut la descend d'un cran et la ramène le lendemain, sans
  toucher à sa mémoire (N3-D4 à N3-D9) ;
- « Heute » pose la question du cran et dit son niveau ; une explication et une situation se jugent en
  cochant des points, juste à partir de deux tiers ; manquée, elle ouvre la descente du lot N2 ; l'écran de
  fin compte les notions montées (N3-D10 à N3-D13) ;
- le rapport de mémoire, l'ajustement et l'administration mettent ces réponses à part (N3-D14).

La `v0.33.0` porte la première version, qui accepte et calcule sans rien montrer ; la seconde vient avec
la version d'après.

## Lot U2 — 2026-12-28

Le lot U2 met l'interface aux repères des plateformes, d'après deux passes d'un audit (ancrage#267). Ses
décisions sont dans `docs/conception/lot-u2.md` :
- dans un cours, l'en-tête tient en une ligne et la barre d'onglets ne change plus de place ; l'encart des
  nouveautés passe sous elle, montre une nouveauté et laisse voir le début de l'onglet (U2-D1 à U2-D3) ;
- dans l'aperçu, le plan, les fiches et la recherche, toute la ligne ouvre, et l'écran garde au plus un
  bouton plein ; l'aperçu range les chapitres par étape (U2-D4 à U2-D12) ;
- sous un doigt, les boutons d'une question sont dans une barre au bas de l'écran, et la question, schéma
  compris, se tient au-dessus (U2-D13 à U2-D18) ;
- ce qui se touche fait 44 px, le texte d'un champ 16 px, un compteur 14 px ; le clavier ne corrige plus
  une réponse, et le bord de la barre d'onglets dit qu'elle continue (U2-D19 à U2-D24) ;
- la confirmation d'un examen compte ce qui manque, l'encart nomme un bouton comme l'écran qui le porte, et
  la fin d'une séance dit les jours de suite, propose la suite et, dans le navigateur, invite à installer
  (U2-D25 à U2-D31) ;
- une mesure de mise en page se fait sur trois écrans, à 360 et à 320 px, en allemand et en français
  (U2-D32).

Dix écarts à la lettre de l'issue ont été acceptés ; le document les liste, avec leur date. La `v0.32.0`
porte les quatre premières tranches du lot, la `v0.33.0` la cinquième et les corrections de sa revue ;
ancrage#315, qui ne touche que les parcours, vient après elle.

## Lot AD4 — 2026-12-28

Le lot AD4 dit au propriétaire, dans l'administration, si l'application sert (ancrage#269). Ses décisions
sont dans `docs/conception/lot-ad4.md` :
- « Utilisation » montre l'activité de la classe, les questions les plus ratées, l'avancement par chapitre,
  les fonctions employées et les versions installées ; un nombre de une à quatre personnes reste masqué,
  dès le serveur (AD4-D1 à AD4-D3) ;
- une courte liste nomme les personnes à relancer, pour une seule raison (AD4-D4) ;
- une carte écoutée a son mode au journal, `ecoutee`, accepté par la `v0.32.0` et émis par la version
  suivante (ADR-0019) ;
- la notice et l'encart des nouveautés le disent, et la CI refuse une nouveauté publiée qui change.

## Lot N2 — 2026-12-27

Après une carte manquée, le lot N2 propose de descendre vers les notions qu'elle suppose (ancrage#287).
Ses décisions sont dans `docs/conception/lot-n2.md` :
- le cours servi porte `emploie`, les liens du lot N1 (N2-D1) ;
- une halte montre la réponse de la carte manquée et trois notions au plus, sur deux crans, dans
  « Heute » et dans l'onglet des cartes (N2-D2 à N2-D5) ;
- une notion répondue en descendant compte comme toute réponse ; le bilan la dit à part (N2-D6 à N2-D8) ;
- au retour, la carte de départ se relit et revient en fin de séance, sans être reposée aussitôt ;
- un cours sans lien ne voit rien changer (N2-D10).

## Lot U1 — 2026-12-26

Le lot U1 reprend dix gênes relevées en essayant l'application à la taille d'un téléphone (ancrage#257).
Ses décisions sont dans `docs/conception/lot-u1.md` :
- un trou de fiche à banque de mots se remplit par une liste, et les réglages du jour disent ce que le
  choix donne (U1-D1 à U1-D4) ;
- une question à l'écran réduit l'en-tête du cours à une ligne (U1-D5) ;
- la correction d'une fiche dit les fautes par étape, peut ne montrer qu'elles, et propose de les refaire
  dès le haut de la page ;
- la prévision compte le premier retour des cartes neuves, l'examen blanc se lance en tête d'écran, les
  listes se rangent par étape et marquent ce qui est su, la ligne de « Heute » compte les réponses du
  jour (U1-D6, U1-D8, U1-D9) ;
- chaque écran a son titre de page (U1-D10).

## Lot M24 — 2026-12-26

Le lot M24 laisse une personne annoncer un jour libre par semaine, ou une pause de 14 jours au plus
(ancrage#251). Ses décisions sont dans `docs/conception/lot-m24.md` :
- le réglage est un événement du journal, qui suit la personne d'un appareil à l'autre (M24-D1, ADR-0018) ;
- le rythme ne compte que les jours où elle révise, et un jour libre reste vide dans la prévision
  (M24-D5) ;
- « Heute » le dit et garde ses révisions, et la série de jours ne se casse pas (M24-D6, M24-D7).

Hors lot, le même jour, le temps par jour du lot M22 part de l'habitude de la personne, et non plus de 30
minutes (M22-D9, ancrage#254).

## Lot M22 — 2026-12-26

Le lot M22 fait suivre à « Heute » l'effort qu'il faut pour être à jour à chaque cours, dans la limite
du temps que la personne se donne (ancrage#242). Ses décisions sont dans `docs/conception/lot-m22.md` :
- les cartes neuves du jour viennent de l'étape en cours, au rythme qui la finit avant la suivante ; un
  réglage y ajoute le retard, un autre fixe le temps au plus (M22-D1 à M22-D4) ;
- l'écran dit ce qui manquera si ce temps ne suffit pas (M22-D5) ;
- « Heute wenig Zeit » borne la journée à 20 éléments (M22-D6).

## Lot M23 — 2026-12-26

Le lot M23 fait remplir une fiche en entier avant d'en montrer la correction (ancrage#241). Ses
décisions sont dans `docs/conception/lot-m23.md` :
- une fiche corrigée jamais commencée se remplit comme une fiche à venir ; « Weiss ich nicht » remplit
  un élément, et « Abgeben » juge tout d'un coup (M23-D1 à M23-D4) ;
- une fiche à venir pas rendue n'est plus jugée d'office à l'arrivée de sa correction (M23-D5) ;
- le Quiz et la Prüfung ne posent plus les questions d'une fiche encore fermée (M23-D6).

## Lot AD3 — 2026-12-26

Treize lots, d'AD3 à F2, ferment le même jour : ils étaient en production depuis la `v0.27.0`, et
leur clôture attendait l'essai au téléphone.

Le lot AD3 suit les invitations et tient les groupes (ancrage#201). Ses décisions sont dans
`docs/conception/lot-ad3.md` :
- une invitation en attente se voit et s'annule, et une invitation sans cours prévient avant de se
  créer (AD3-D1, AD3-D2) ;
- un groupe se renomme, et se supprime quand il ne sert plus ; deux groupes n'ont pas le même nom
  (AD3-D3, AD3-D4).

Le passage « le quiz calibré (F2, ancrage-donnees#91), le bouton « signaler » (ancrage-donnees#92) »
sort de l'« État » : les deux sont faits.

## Lot AD2 — 2026-12-26

Le lot AD2 rend l'administration courte, et lui fait dire ce qui se passe (ancrage#200). Ses
décisions sont dans `docs/conception/lot-ad2.md` :
- une ligne par personne, un sommaire, et les erreurs signalées en tête, avec la réponse attendue
  (AD2-D1 à AD2-D5) ;
- chaque geste réussi se dit près de ses boutons (AD2-D6).

## Lot AD1 — 2026-12-26

Le lot AD1 protège les gestes graves de l'administration (ancrage#199). Ses décisions sont dans
`docs/conception/lot-ad1.md` :
- supprimer, ou retirer un droit, un membre ou une passkey, se confirme dans un panneau qui dit ce
  qui est perdu et pour qui (AD1-D1 à AD1-D4) ;
- la dernière passkey d'un propriétaire ne se retire plus (AD1-D5).

## Lot M18 — 2026-12-26

Le lot M18 fait arriver une nouvelle personne sans impasse (ancrage#218). Ses décisions sont dans
`docs/conception/lot-m18.md` :
- un lien d'invitation périmé se dit à l'ouverture, et rouvert, il ramène au compte déjà créé
  (M18-D1, M18-D2) ;
- la passkey s'explique avant la fenêtre du téléphone ; un téléphone en français parle français, les
  autres allemand (M18-D3, M18-D5).

## Lot M17 — 2026-12-26

Le lot M17 retire sept petites gênes (ancrage#209). Ses décisions sont dans
`docs/conception/lot-m17.md` :
- le bouton « retour » du téléphone ferme une fiche, l'en-tête ne dit plus attendre le réseau sans
  raison, les fiches se rangent par le planning (M17-D2, M17-D3, M17-D6).

## Lot M16 — 2026-12-26

Le lot M16 montre à la fin d'une séance ce qui a été manqué (ancrage#208). Ses décisions sont dans
`docs/conception/lot-m16.md` :
- la liste vient sous l'écran de fin, avec la réponse et l'aide (M16-D1 à M16-D3) ;
- le bilan compte les cartes justes du premier coup et les cartes découvertes (M16-D4, M16-D5).

## Lot M15 — 2026-12-26

Le lot M15 fait survivre une Prüfung à un rechargement (ancrage#207). Ses décisions sont dans
`docs/conception/lot-m15.md` :
- l'épreuve en cours et sa correction reviennent, tant que l'application n'est pas fermée (M15-D1 à
  M15-D5) ;
- les fautes d'une Prüfung passée se relisent dans « Fortschritt » (M15-D6).

## Lot M14 — 2026-12-26

Le lot M14 permet de chercher un terme (ancrage#194). Ses décisions sont dans
`docs/conception/lot-m14.md` :
- « Suchen », dans l'en-tête du cours, cherche dans les termes et les définitions, sans tenir compte
  des accents ni des umlauts, et sans réseau (M14-D1 à M14-D4).

## Lot M13 — 2026-12-26

Le lot M13 fait suivre la classe à l'application (ancrage#188). Ses décisions sont dans
`docs/conception/lot-m13.md` :
- « Heute » sert d'abord les cartes de l'étape la plus récente (M13-D1) ;
- le Lernplan s'ouvre sur l'étape en cours, et « Lernen » y mène ; la Prüfung part de ce qui est
  ouvert (M13-D2, M13-D4, M13-D5).

## Lot V1 — 2026-12-26

Le lot V1 compte juste une réponse juste (ancrage#191). Ses décisions sont dans
`docs/conception/lot-v1.md` :
- un trou tapé admet « ß » pour « ss » et une espace pour un trait d'union, et une phrase peut
  écrire d'autres réponses, `variantes` (V1-D1, V1-D2) ;
- la Prüfung montre la phrase d'avant quand la question y renvoie (V1-D4, V1-D5).

## Lot signaler — 2026-12-26

Le lot « signaler » permet de signaler une erreur de contenu depuis une question (ancrage#36). Ses
décisions sont dans `docs/conception/lot-signaler.md` :
- « Fehler melden », une fois la question répondue, puis un motif ; le signalement part sans auteur
  (ADR-0016, SIG-D1, SIG-D7) ;
- le propriétaire les lit par élément et les marque traités ; ils s'effacent après 180 jours
  (SIG-D4, SIG-D10).

## Lot L1 — 2026-12-26

Le lot L1 rend les couleurs lisibles et fait annoncer les réponses (ancrage#179). Ses décisions sont
dans `docs/conception/lot-l1.md` :
- cinq couleurs du mode clair foncent : liens, pastilles, verdicts et texte discret passent au
  contraste de 4,5:1 ; un test lit `styles.css` et refuse une couleur trop pâle, dans les deux modes
  (L1-D1 à L1-D3) ;
- après une réponse, un lecteur d'écran dit si elle est juste et donne la bonne, dans les cartes, le
  quiz, les exercices, les mots, les schémas, les textes et les fiches ; une carte à retourner dit sa
  question, puis sa réponse, et le pré-test reste neutre (L1-D4 à L1-D8).

À l'écran, rien ne change hors des couleurs.

## Lot F2 — 2026-12-26

Le lot F2 calibre le quiz sur l'examen (ancrage-donnees#91). Ses décisions sont dans
`docs/conception/lot-f2.md` :
- les mauvaises réponses se tirent parmi les plus proches, et une carte peut écrire les siennes,
  `distracteurs` (F2-D1 à F2-D4) ;
- le seuil de la note 4 se règle par `seuil_note_4` ; sans lui, il reste à 60 % (F2-C3, F2-D6).

## Lot M20 — 2026-12-26

Le lot M20 donne à « Heute » une portion qui a une fin, et montre ce qui vient (ancrage#234). Ses
décisions sont dans `docs/conception/lot-m20.md` :
- quand ce qui est dû dépasse l'habitude de la personne de plus d'un quart, « Heute » n'en propose
  qu'une portion, sans carte neuve, et dit en combien de jours le reste sera rattrapé ; continuer reste
  possible (M20-D1 à M20-D5) ;
- l'écran de fin et « Fortschritt » montrent les sept jours à venir, et demain en cartes et en minutes
  (M20-D6, M20-D7) ;
- ils disent aussi les cartes neuves par jour qu'il faut pour avoir vu l'étape en cours avant la
  suivante (M20-D8).

Le passage « Avant encore, le lot A1 (ancrage#186) : la première ouverture après une mise à jour montre
ce qui est nouveau, et dit si la notice a changé. » sort de l'« État ».

## Lot E1 — 2026-12-26

Le lot E1 permet de réviser à l'oral, téléphone en poche (ancrage#226). Ses décisions sont dans
`docs/conception/lot-e1.md`, et l'ADR-0017 dit où vivent les sons :
- depuis « Heute », « Anhören » enchaîne des cartes déjà vues, les dues d'abord, pendant 5, 10 ou 20
  minutes : la question, le temps de répondre, la réponse (E1-D6) ;
- la séance continue écran verrouillé, et sans réseau une fois chargée (E1-D3, E1-D5) ;
- « suivant » et « précédent », sur l'écran verrouillé, le casque ou la page, disent « je savais » ou « à
  revoir », et la carte compte comme une carte retournée (E1-D7, E1-D8) ;
- les sons, faits à l'avance par une voix libre, sont du contenu, et ne sortent que par l'API (E1-D1,
  E1-D4) ; `contenus:sons` dit ce qui reste à fabriquer.

Le passage « Avant encore, le lot F4 (EdouardZemb/ancrage-donnees#176) : l'apprenante remplit la fiche
de la semaine suivante avant sa correction, ses saisies restent sur le téléphone, et l'application les
juge quand la fiche corrigée arrive. » sort de l'« État », et la phrase sur le lot P1 s'y réduit à
l'essai qui reste à faire.

## Lot M21 — 2026-12-26

Le lot M21 laisse naviguer librement dans une fiche ouverte, avant comme après sa correction
(ancrage#224). Ses décisions sont dans `docs/conception/lot-m21.md` :
- une barre mène à chaque étape et dit lesquelles sont finies, « Zurück » et « Weiter » sont au pied
  de chacune (M21-D1, M21-D2) ;
- ce qui est saisi reste jusqu'à la sortie de la fiche, et retient la mise à jour (M21-D3, M21-D5) ;
- le dernier écran nomme les étapes encore ouvertes, et « Weiter ausfüllen » rouvre la première
  (M21-D4).

Le passage « La `v0.26.0`, en prod, accepte le type et le mode ; la version qui les montre est sur le
staging. Avant son étiquette : l'essai de l'arrivée d'une correction (`docs/conception/lot-f4.md`),
et la dernière entrée des nouveautés relue. La classe n'a pas à être prévenue à part : l'encart le
fait. » sort de l'« État » : la `v0.27.0` a mis le lot F4 en prod.

## Lot M19 — 2026-12-25

Le lot M19 supprime le mur de révisions de la veille de l'examen (ancrage#230). Ses décisions sont
dans `docs/conception/lot-m19.md` :
- une carte en FSRS qui ne reviendrait que le jour de l'examen ou après repasse une dernière fois dans
  les trois semaines d'avant (M19-D1) ; cela remplace le plafond à la moitié des jours restants (M3-P5) ;
- le jour se tire de l'identifiant de la carte : les révisions se répartissent, et deux appareils
  s'accordent (M19-D2).

Le passage « Avant lui, le lot Q1 (ancrage#164) : `contenus:verifier` avertit d'une question trop
pauvre en choix, et la Prüfung passe par la mutation. » sort de l'« État ».

## Lot A1 — 2026-12-25

Le lot A1 fait dire à l'application ce qui est nouveau après une mise à jour (ancrage#186). Ses
décisions sont dans `docs/conception/lot-a1.md` :
- à la première ouverture d'un cours, ou de la liste des cours, « Was ist neu » dit ce qui a changé, trois
  lignes d'abord et le reste replié, puis « Verstanden » le ferme pour de bon sur cet appareil (A1-D2,
  A1-D4, A1-D6, A1-D9) ;
- si la notice a changé, l'encart le dit à part, avec un lien ; un test refuse une notice changée
  qu'aucune nouveauté n'annonce (A1-D8) ;
- une personne qui vient de créer son compte ne voit rien (A1-D3), et « Compte » garde tout (A1-D7) ;
- `/api/moi` rend la date de création du compte, un champ de plus (A1-D5).

L'ouverture à la classe est faite : l'« État » le dit, et « Reste l'ouverture, par les gestes
d'ancrage-donnees#9 » en sort. La piste « iOS » sort de `docs/pistes.md` : l'application sert sur
iPhone. Le passage « Avant encore, le lot N1 (ancrage#150) : un cours relie ses cartes par `emploie`,
et `contenus:verifier` contrôle ces liens. Un cours monté ne les écrit qu'à partir de la version qui
suit celle qui les connaît. La suite de sa piste est le lot « ordre et aide »
(`docs/conception/piste-comprendre.md`). » sort aussi de l'« État ».

## Lot Q1 — 2026-12-23

Le lot Q1 signale une question trop pauvre en choix, et garde la composition de la Prüfung
(ancrage#164). Ses décisions sont dans `docs/conception/lot-q1.md` :
- `contenus:verifier` avertit, sans échouer, de chaque question à choix qui montre moins de trois
  options ; il compte par les fonctions qui tirent les options, et ne cite aucun texte du cours ;
- `examen.ts` et ce qu'il appelle entrent dans la mutation ; les 27 mutants qui vivaient dans
  `examen.ts` sont tués, rendus impossibles par un code plus simple, ou annotés.

Rien ne change pour l'apprenante.

## Lot P1 — 2026-12-23

Le lot P1 a permis à une personne de suivre plusieurs cours (ancrage#35). Ses décisions sont dans
`docs/conception/lot-p1.md` :
- l'accueil liste les cours dès qu'il y en a deux, et dit de chacun ce qui est dû aujourd'hui, avec ou
  sans réseau ; un seul cours mène toujours droit à sa séance du jour (P1-D1 à P1-D3) ;
- au-dessus d'un cours, « ← Meine Kurse » ramène à la liste, si elle en a plusieurs (P1-D4) ;
- les textes d'un cours ne nomment que ses modules : la case et la consigne de l'examen,
  « Ergebnis », les progrès (P1-D5) ;
- un cours voisin inventé, `e2e/voisin/`, et un parcours Pixel 7 à deux cours, en partie hors ligne,
  `plusieurs-cours.spec.ts` (P1-D6). Ni l'API, ni le format, ni la base ne changent (P1-D7).

La phrase « Avant lui, le lot G1 (ancrage#113) : la CI refuse un survivant de Stryker sans raison
écrite. » sort de l'« État ».

## Lot N1 — 2026-12-23

Le lot N1 relie les notions d'un cours (ancrage#150), première étape de la piste « comprendre une
notion ». Ses décisions sont dans `docs/conception/lot-n1.md` :
- une carte nomme les cartes qu'elle emploie (`emploie`), et `cours.yaml` dit à qui le cours
  s'adresse (`public`) et ce que ce public sait déjà (`acquis`) ; un lien faux et un cycle sont
  refusés ;
- `contenus:verifier` avertit, sans échouer, d'une carte posée avant celle qu'elle emploie et, si le
  cours déclare son `public`, d'une définition qui cite une autre carte sans lien ;
- `contenus:notions` écrit le graphe : les notions les plus employées, la plus longue chaîne, les
  cartes sans lien ;
- l'application ne reçoit rien de neuf, et un cours sans ces clés ne change pas.

## Lot G1 — 2026-12-23

Le lot G1 a posé la porte des survivants (ancrage#113), au 3e constat du motif « valeur gardée sans
test ni mutant ». Ses décisions sont dans `docs/conception/lot-g1.md` :
- `scripts/survivants.ts` lit le rapport JSON de Stryker après chaque groupe de `mutation.yml` et
  refuse tout mutant qui survit, ou qu'aucun test n'atteint, sans raison écrite sur sa ligne ; une
  annotation trop large et un rapport illisible refusent aussi ;
- les 34 mutants que laissait `main` sont tués, rendus impossibles par un code plus simple, ou
  annotés, sans qu'aucun résultat de l'application change ;
- une promesse « ne fait que… » ou de coût se garde par un test qui observe le travail (`CLAUDE.md`,
  « Méthode »).

La ligne « la porte qui refuse un survivant de Stryker sans raison écrite (ancrage#113) » est sortie
des suites de l'« État ».

## Lot du garde-fou de l'envoi — 2026-12-23

Le lot a mis dans git le contrôle qui précède un envoi (ancrage#134) : un lot de code peut désormais
se mener dans une session cloud, où les hooks Claude du dépôt ne se chargent pas.
- le hook `pre-push` du modèle (`v0.17.1`, ancrage#138) lance `scripts/avant-envoi.sh`
  (ancrage#135), qui refuse un texte du cours dans tout commit publié, même retiré ensuite, et un
  envoi sans dépôt de données ou sans dépendances ; dans le cloud, il refuse aussi une étiquette, et
  un envoi sans la liste privée des noms ;
- le script `prepare` pose `core.hooksPath` à l'installation des dépendances ;
- l'envoi fautif, vers un dépôt local, a été refusé dans un clone neuf du conteneur.

Il ne garde ni `--no-verify`, ni une écriture par l'API de GitHub, ni la fusion.

## Lot F4 — 2026-12-23

Le lot F4 a permis de remplir dans l'application la fiche de la semaine suivante avant sa correction
en classe (EdouardZemb/ancrage-donnees#176), sans qu'aucune réponse soit servie avant cette
correction. Ses décisions sont dans `docs/conception/lot-f4.md`, et l'ADR-0015 :
- un module `feuille-a-venir`, sans aucune réponse, servi sous un type à lui, que la version
  précédente ignore (F4-S1, F4-S2) ; un mode `anticipee`, qu'aucune dérivation ne compte, sauf la
  fiche (F4-S8) ; c'est la `v0.26.0`, en prod depuis le 05/12/2026 ;
- dans « Arbeitsblätter », la fiche à venir se remplit sans rien juger, chaque saisie rangée sur le
  téléphone (`etat`, sans changer la version de la base), puis « Abgeben » la fige (F4-S5, F4-S6) ;
- à l'arrivée de la fiche corrigée, `jugerLesSaisies` (muté) juge les saisies, qui entrent au
  journal et quittent le téléphone d'une seule transaction ; la question ouverte garde la sienne
  jusqu'à l'auto-jugement (F4-S7, F4-C3) ;
- la notice dit ce qui reste sur le téléphone ; le retour arrière ne redescendra plus sous la
  `v0.26.0` ; un parcours Pixel 7, `fiche-avant-la-correction.spec.ts`.

La phrase « La dernière chose faite est le lot M12 (ancrage#110) : dans « Heute », un lien arrête la
séance du jour sans répondre au reste, qui revient à la séance suivante. Il est porté par la première
`vX.Y.Z` posée après ancrage#118. » sort de l'« État ».

## Lot M12 — 2026-12-04

Le lot M12 a permis d'arrêter la séance du jour sans répondre aux éléments restants (ancrage#110),
après un retour d'usage : fatiguée, l'apprenante répondait « Gewusst » sans savoir pour finir plus
vite. Ses décisions sont dans `docs/conception/lot-m12.md` :
- dans « Heute », dès la première réponse, un lien sous la question (« Für heute aufhören »,
  « Arrêter pour aujourd'hui » en français) et sa phrase, « Der Rest kommt beim nächsten Mal
  wieder. » ; l'arrêt, d'un seul geste, ne juge ni n'écrit les éléments restants, qui restent dus ;
- `arreterLaSeance` (`src/domaine/seances/heute.ts`, muté), pour un bilan qui compte une fois un
  élément manqué et pas repris ; l'écran « Für heute beendet. » dit le nombre laissé, et « Nächste
  Runde » les reprend le jour même ; une séance arrêtée ne retient plus la mise à jour ;
- une séance d'un autre jour, finie ou non, se recompose, sauf sous un verdict affiché
  (`verdictAffiche`, une carte à saisir vérifiée comprise) ; le retour sur la page un autre jour
  redessine l'écran (`src/client/retour-du-jour.ts`, appelé par `useProgression`) ;
- un parcours Pixel 7, `arreter-la-seance.spec.ts` (`pnpm e2e:mise-a-jour`).

La phrase « La dernière chose faite est le lot I1 (ancrage#111) : l'interface d'un cours en `fr` est
en français, celle d'un cours en `de` inchangée. Il est porté par la `v0.24.0`. » sort de l'« État ».
Ni le journal, ni l'API, ni le format, ni la base ne changent. La version qui porte le lot est la
première `vX.Y.Z` posée après ancrage#118, à Edouard, sans étiquette de données ni règle de version.

## Lot I1 — 2026-12-04

Le lot I1 a donné une version française à l'interface d'un cours (ancrage#111) : un cours dont le
manifeste dit `langue: "fr"` a ses onglets, ses boutons, sa séance du jour, ses cartes, son examen et
ses progrès en français. Ses décisions sont dans `docs/conception/lot-i1.md` :
- une table `fr` dans `TEXTES_COURS` (`src/client/cours/textes-cours.ts`), aux mêmes clés et aux
  mêmes repères que `de`, gardée par deux tests ; une langue inconnue prend toujours l'allemand ;
- `formatsDuCours` : les dates et la note suivent la langue du cours, l'allemand garde exactement
  ses formats d'avant ;
- les tests d'onglet lisent les libellés de la langue du cours servi ; un parcours Pixel 7
  (`cours-en-francais.spec.ts`, `pnpm e2e:mise-a-jour`) lit une variante française du cours
  d'exemple, servie par `ANCRAGE_EXEMPLE_CONTENU` ;
- `docs/format-des-contenus.md` dit ce que `langue` vaut pour l'interface.

Ni le journal, ni l'API, ni le manifeste, ni la notice, ni le stockage de l'appareil ne changent : un
cours en `de` s'affiche comme avant. La version qui porte le lot est la `v0.24.0`, à Edouard, sans
étiquette de données ni règle de version.

## Lot M11 — 2026-12-04

Le lot M11 a fait qu'une réponse ne rejoue que son unité (ancrage#31), au lieu de tout le journal du
cours. L'état de chaque unité reste ce que le rejeu complet du journal donne : la copie que l'écran
garde en mémoire en est un cache dérivé, refait au lancement et à tout changement de cours, de
personne ou de réglages (invariant 5) :
- un journal rangé (`rangerLeJournal`, `placerDansLeJournal`, `src/domaine/journal/evenement.ts`) :
  sans doublon, dans l'ordre, une nouvelle réponse insérée à sa place, et lu tel quel par
  `journalSansDoublon` (`src/domaine/progression/etat.ts`) : ce qui lit le journal partagé ne le
  trie plus ;
- `rejeuDe` (`src/domaine/progression/ordonnanceur.ts`), l'ordonnanceur d'un cours et la part de
  chaque unité dans l'ordre des clés ;
- une copie tenue de l'état (`src/domaine/progression/etat-tenu.ts`, dans la mutation, groupe
  `domaine`) : `etatTenu` la refait en entier, `apresNouveaux` ne rejoue que les unités qui
  reçoivent une réponse nouvelle, et rend toute autre unité telle quelle ; un test d'égalité au
  rejeu complet sur des journaux tirés à graine (`etat-tenu-tirage.test.ts`) ;
- le client (`src/client/cours/useProgression.ts`, `rebelles-du-cours.ts`,
  `ordonnanceur-du-cours.ts`) tient cette copie ; une synchronisation sans nouveauté ne recalcule
  rien, et une erreur du recalcul ne se prend plus pour une panne du stockage ;
- `/mesure` chronomètre le coût d'une réponse de plus, tout le recalcul du domaine compris, sur un
  cours inventé (`cours-invente.ts`, `mesure-rejeu.ts`, `src/client/ecrans/Mesure.tsx`) : trois
  tableaux, et un seuil de 300 ms à 30 000 réponses en FSRS, carte neuve comme carte déjà vue
  (`docs/exploitation.md`).

Ni le journal, ni l'API, ni le manifeste, ni la notice, ni le stockage de l'appareil ne changent :
rien ne change pour l'apprenante, sauf la vitesse. La version qui porte le lot est la `v0.23.0`, à
Edouard, sans étiquette de données ni règle de version.

Ses décisions et ses arbitrages (« M11-C<n> », « M11-D<n> »), ses relevés et ses limites sont dans
`docs/conception/lot-m11.md`.

Avant lui, les explications du cours de l'instance s'écrivent au dépôt de données depuis la
`v0.22.1`, la version qui suit la `v0.22.0`, en prod le 03/12/2026 (sans changement du code).

## Lot M10 — 2026-11-28

Le lot M10 a fait lire, après une faute, pourquoi la réponse est fausse (ancrage#34) :
- trois clés facultatives sur les éléments d'une fiche : `explication` pour la bonne réponse d'une
  question `qcm`, d'une phrase à trous et d'une paire d'appariement ; `explications_distracteurs`
  pour les distracteurs d'une question `qcm`, partiel admis. Elles suivent la règle de l'`aide`
  d'une carte, et leurs clés sont refusées ailleurs (`schemas.ts` et `analyse.ts`, dans
  `src/domaine/contenu/`) ;
- un bloc « Erklärung » (`src/client/cours/questions/Explication.tsx`) : l'explication du
  distracteur choisi juste après le choix, celle de la bonne réponse après une faute ou à un rebelle
  (la règle `montrerLAide` du lot M9), dans Arbeitsblätter et dans « Heute » pour un QCM ;
  « Ergebnis » montre toujours celle de la bonne réponse, et celles des distracteurs après une
  dernière réponse fausse ; le Quiz, la Prüfung et le pré-test n'en montrent aucune. Dans la liste
  « Schwierige Begriffe », l'explication d'un QCM rebelle sert d'aide ;
- une règle pure, `src/domaine/feuilles/explications.ts`, qui décide ce que l'écran montre et lit le
  contenu sans rigueur ; elle est dans la mutation (groupe `domaine`) ;
- `contenus:a-verifier` imprime les explications avec leur élément, et `contenus:client` les cherche
  dans le client construit.

Un cours monté ne reçoit ces clés qu'à partir de la version qui suit la `v0.22.0`, qui porte le
lot : les schémas sont stricts, et l'image précédente, que le retour arrière remet en
service, les refuserait (invariant 8). Le cours d'exemple, qui est dans l'image, les écrit. Ni le
journal, ni l'API, ni le manifeste, ni la notice ne changent : rien de neuf n'est gardé.

La version qui porte le lot est la `v0.22.0`, à Edouard, sans étiquette de données. Les explications
du cours de l'instance s'écriront au dépôt de données, après la règle de version. Au staging, rien
ne s'y voit tant que ce cours n'en porte pas ; le test de bout en bout au Pixel 7, dans
Arbeitsblätter, est la preuve du lot.

Ses décisions et ses arbitrages (« M10-C<n> », « M10-D<n> », un écart E1 et six écarts I1 à I6
accordés les 27 et 28/11/2026) sont dans `docs/conception/lot-m10.md`.

## Lot M9 — 2026-11-21

Le lot M9 a fait montrer l'aide d'un élément dès la faute (ancrage#74). Sa mesure (le rapport de suivi
avec `--depuis`) a écarté la première forme de l'issue, qui retirait la montée d'une boîte après une
reprise du jour : le point faible est ce qui est retenu au moment de la faute. Seul le client change ;
ni le journal, ni l'API, ni le manifeste, ni l'ordonnanceur, ni la notice :
- `montrerLAide(rebelle, juste)` (`src/client/cours/questions/montrer-l-aide.ts`) rend `rebelle ||
  !juste` : après une réponse fausse, l'aide se montre à tous ; une réponse juste ne la montre
  qu'à un rebelle, comme avant. La carte saisie, la question à choix et le point de schéma la lisent ;
- une carte retournée montre son aide au verso, à tous, avant le geste qui juge. Une saisie tolérée
  (faute de frappe, tréma) est juste, donc sans aide ; « Fast » est une faute, donc avec ;
- dans « Heute », la `correction` d'une affirmation et la `note` d'un schéma suivent la règle ;
  Karteikarten suit celle d'une carte. L'onglet des schémas, Arbeitsblätter, Wortbaukasten et les
  exercices montrent déjà la leur à tous ; le Quiz, la Prüfung et le pré-test n'en montrent aucune ;
  la marque, la liste de Fortschritt et le calcul des rebelles ne changent pas ;
- `AideDuRebelle` devient `AideDeLElement` (`AideEtMarque.tsx`), la classe `aide-rebelle` devient `aide` ;
- un test de bout en bout, dans la suite des deux versions, voit l'aide de deux cartes de l'exemple
  après une faute (`e2e/mise-a-jour/aide-apres-faute.spec.ts`). Le client est hors de Stryker : les
  promesses sont tenues par des mutants posés à la main.

La version qui porte le lot est la prochaine `vX.Y.Z`, à Edouard, sans étiquette de données. Au
staging, Edouard voit la correction et la note dans « Heute » ; il ne voit pas l'aide d'une carte,
dont le cours de l'instance n'a pas encore l'écriture (une PR de données), et le test de bout en bout
en est la preuve. Une nouvelle mesure, `memoire:rapport --depuis` le jour de la mise en ligne, est
prévue deux semaines plus tard.

Ses décisions et ses arbitrages (« M9-C<n> », « M9-D<n> », cinq écarts accordés le 21/11/2026) sont
dans `docs/conception/lot-m9.md`.

## Lot M8 — 2026-11-20

Le lot M8 a donné au rapport de suivi une fenêtre de jours (ancrage#73). C'est un outil du poste,
hors de l'image : rien ne change pour l'apprenante, et aucune étiquette n'est à poser :
- `--depuis <AAAA-MM-JJ>` : les moments, les modes et les reprises du jour ne comptent que les
  réponses de ce jour local et des suivants, la borne ne coupant jamais un jour ; la réussite que
  lit la projection est celle de la fenêtre (`src/outillage/memoire/`, `mesures.ts`,
  `reprises.ts`, `cellules.ts`) ;
- ce que la fenêtre ne borne pas : le moment d'une réponse, les boîtes, les parts vue et sûre, les
  éléments rebelles, l'état d'où part la projection, l'espacement d'une reprise (toutes les
  réponses du journal), la charge passée, les minutes et les personnes actives ;
- la page dit la fenêtre, et sans `--depuis` elle est identique à l'octet près, ce que garde un test
  d'empreinte de quatre pages (`rapport-fenetre.test.ts`) ; une date mal formée ou future rend 64 ;
- deux limites : le jour du rapport est le jour UTC du poste, et deux rapports d'ensemble à deux
  fenêtres, ou avec et sans fenêtre, peuvent se comparer.

Ses décisions et ses arbitrages (« M8-D<n> ») sont dans `docs/conception/lot-m8.md`.

## Lot M7 — 2026-11-20

Le lot M7 a donné au rapport de suivi la mesure des reprises du jour (ancrage#64). C'est un outil
du poste, hors de l'image : rien ne change pour l'apprenante, et aucune étiquette n'est à poser :
- une reprise est une réponse à un élément déjà répondu le même jour local, celle que « Redonnée
  le jour même » compte ; la section « Les reprises du jour » suit celle des moments et des modes
  (`src/outillage/memoire/reprises.ts`, `rapport.ts`) ;
- quatre tableaux de réussite ou de répartition (le rang de la reprise, les autres réponses entre
  les deux, le mode, le nombre de reprises par élément et par jour) et l'effet au lendemain, la
  réussite à la première réponse d'un autre jour selon les reprises faites depuis la
  première faute ;
- chaque tableau, sauf le dernier, a deux moitiés, « après une faute » et « après une réponse
  juste » ; un rapport d'ensemble les donne en pourcentages entiers, deux moitiés ou réunies, ou
  omis, et nomme une ligne refusée par une plage (« de la 2e à la 3e reprise ») ;
- la porte de croisement, dans ses deux sens, garde le mode des reprises et l'effet au lendemain
  contre la section des moments et des modes, par réunions de lignes. Sa promesse est fermée : tout
  autre croisement n'est pas gardé, et la porte générale de LE-26 reste à écrire.

Ses décisions et ses arbitrages (« M7-C<n> », « M7-D<n> ») sont dans `docs/conception/lot-m7.md`.

## Lot M6 — 2026-11-18

Le lot M6 a livré les éléments rebelles (ancrage#32). Un élément rebelle est un élément qu'une
personne rate encore et encore ; le lot ne garde rien de nouveau :
- le calcul se dérive du journal seul (`src/domaine/progression/rebelles.ts`, muté). La règle :
  après un premier succès, chaque faute compte, une par jour au plus ; l'unité est rebelle quand
  ses fautes atteignent le seuil, et trois succès de suite les remettent à zéro (pré-test exclu) ;
- le manifeste gagne la clé facultative `rebelles.fautes` (5 par défaut, de 2 à 20), et une carte
  gagne `aide` et `confondu_avec`. Un cours monté ne les reçoit qu'à partir de la version qui suit
  la première étiquette posée après la `v0.19.0` ;
- « Heute » ne repose un rebelle qu'une fois par jour : un rebelle manqué ne revient pas en fin de
  file, et revient le lendemain. Übersicht retire ces éléments de son compte du jour. L'ordonnanceur
  ne change pas, et les autres onglets posent un rebelle comme avant ;
- la question d'un rebelle porte la marque « schwierig », et montre une aide après la réponse (celle
  de la carte, ou ce que le genre porte déjà ; depuis le lot M9, toute réponse fausse la montre
  aussi) ; le Quiz et la Prüfung n'ont ni l'une ni l'autre ;
- la liste « Schwierige Begriffe – nochmal ansehen » de Fortschritt remplace « Schwierige Karten » :
  tous les rebelles, par module, avec leur réponse et leur aide, en lecture seule ;
- le rapport de suivi compte les rebelles par chapitre, et donne, pour une personne, un tableau
  selon le seuil.

Ses décisions (« M6-C<n> », « T1-D<n> », « T2-D<n> ») sont dans `docs/conception/lot-m6.md`.

## Lot M5 — 2026-11-18

Le lot M5 a fini la réponse écrite sur une carte (ancrage#33), qui existait depuis le prototype. Le
lot n'ajoute aucun mode au journal :
- une faute de frappe (une lettre, sur une réponse de six caractères ou plus) et un tréma oublié ou
  écrit « ue » sont comptés justes et signalés sur une carte saisie ; la Prüfung reste stricte
  (`src/domaine/cartes/saisie.ts`) ;
- la clé facultative `pose_des_cartes` du manifeste (`ecrite` ou `retournee`) donne la valeur de la
  case « Begriffe eintippen » tant que la personne ne l'a pas touchée ; ensuite son choix l'emporte
  (`src/client/cours/preferences.ts`, `poseDuCours` de `src/domaine/cours/servi.ts`). Un cours monté
  ne la reçoit qu'une version après celle qui porte le lot ;
- « Heute » offre, sous une carte à saisir, un lien vers les cartes retournées, et un autre pour
  revenir (`src/client/cours/onglets/Heute.tsx`).

Ses décisions (« M5-D<n> ») sont dans `docs/conception/lot-m5.md`.

## Lot M4 — 2026-11-17

Le lot M4 a donné à un cours son planning (ancrage#30). Le cours de l'instance a le sien au staging
depuis le 17/11/2026, par une PR du dépôt de données, et pas encore de manuels. La prod est en
`v0.18.0` depuis le même jour, avec le planning, par l'étiquette de données `donnees-2026.11.17.1` :
- la clé facultative `planning` du manifeste : des étapes, datées ou relatives (« en semaine 3 »),
  chacune avec ses modules et son genre, `cours` ou `revision`. Un module qu'aucune étape ne nomme
  reste ouvert. Un cours monté ne la reçoit qu'une version après la `v0.16.0`
  (`src/domaine/seances/planning.ts`) ;
- la clé facultative `manuels` : chaque module de cartes dit son manuel, son chapitre et sa Unit, et
  « Übersicht », le choix du chapitre et la Prüfung se rangent par manuel. Un cours monté la reçoit
  une version après la `v0.17.0` (`src/domaine/cours/manuels.ts`, `analyse-manuels.ts`) ;
- « Heute » dit les jours avant l'examen (avec `memoire.examen`), tire ses cartes neuves des étapes
  ouvertes à un rythme d'après l'étape (`rythme.ts`), et propose, de un à trois jours avant une
  étape de cours, un pré-test de cinq questions au plus (`pretest.ts`). Le pré-test s'écrit au
  journal sous un dixième mode, `pretest`, que rien de ce qui s'en dérive ne compte (ADR-0014). Il
  s'émet depuis la `v0.18.0` : on ne redescend plus sous la `v0.17.0`, et la notice le dit ;
- un onglet « Lernplan », à `/cours/<id>/planning`, seulement avec un planning : les étapes dans
  l'ordre, leur état et leur retard (`semestre.ts`, `Planning.tsx`). Pendant une étape `revision`,
  « Heute » mêle des révisions anticipées d'éléments déjà vus (`revisions.ts`). Rien de nouveau
  n'est gardé : tout se dérive du journal, du manifeste et du jour.

Ses décisions et ses arbitrages (« M4-C<n> », « A1-D<n> », « A2-D<n> », « B-D<n> », « C-D<n> »)
sont dans `docs/conception/lot-m4.md`.

## Lot M3 — 2026-11-14

Le lot M3 a donné ce qu'il faut pour passer un cours monté à FSRS, ajusté et suivi (ancrage#21). Le
cours de l'instance reste en Leitner jusqu'à son passage, qui est une PR du dépôt de données :
- chaque réponse du journal note son mode, le geste qui l'a donnée, dans `resultat` (ADR-0013). Le
  serveur l'accepte depuis la `v0.14.0`, le client l'émet depuis la version suivante, et la notice
  le dit. Une fois cette version en ligne, on ne redescend plus sous la `v0.14.0` ;
- `memoire` porte `parametres` (les 21 poids de FSRS-6), `examen` (un intervalle vaut au plus
  la moitié des jours qui restent, et un jour au moins ; M3-P5) et l'algorithme `par-chapitre`,
  avec ses `chapitres` en FSRS et le reste en Leitner
  (`src/domaine/progression/ordonnanceur.ts`, `fsrs.ts`, `reglages.ts`) ;
- l'écran `/mesure` chronomètre le rejeu du journal sur l'appareil. Le seuil de 300 ms pour 10 000
  réponses est tenu ; un cours entier en FSRS attend ancrage#31 ;
- deux outils du poste, hors de l'image, lisent une copie de la base : `memoire:ajuster` ajuste les
  poids, `memoire:rapport` écrit le rapport de suivi. Le rapport d'une personne demande la date de
  son accord ; le rapport d'ensemble n'affiche une case que si elle passe une règle unique
  (`caseAdmise`), avec des limites déclarées (`docs/exploitation.md`, « Le rapport de suivi »).

Ses décisions et ses arbitrages (« M3-P<n> », « M3-R<n> ») sont dans `docs/conception/lot-m3.md`.

## Lot M2 — 2026-11-12

Le lot M2 a donné au cours sa séance du jour, « Heute » (ancrage#14) :
- « Heute » est le premier onglet, à `/cours/<id>/heute`, et l'écran sur lequel l'accueil et le
  compte ouvrent le cours (`src/client/cours/onglets/Heute.tsx`). L'adresse nue du cours reste
  l'aperçu ;
- la séance mêle, en 20 éléments au plus, tout ce qui est dû aujourd'hui d'après `ordonnanceurDe`
  (cartes, mots, points de schéma, exercices, questions fermées de fiche), les plus en retard
  d'abord, puis des cartes neuves (`src/domaine/seances/heute.ts`). Une faute revient une fois (sauf un élément rebelle, qui ne revient pas, lot M6) ;
- les cartes neuves viennent du chapitre choisi dans Karteikarten, et `nouvelles_par_seance` y est
  un plafond par jour (sans planning ; avec un planning, elles suivent le rythme du lot M4) ;
- la question de chaque onglet est un composant commun (`src/client/cours/questions/`), que l'onglet
  et « Heute » posent tous deux. Ni l'API, ni le manifeste, ni le journal n'ont changé.

Ses décisions et ses arbitrages (« M2-P<n> », « M2-R<n> ») sont dans `docs/conception/lot-m2.md`.

## Lot M1 — 2026-11-12

Le lot M1 a donné à chaque cours son ordonnanceur de révisions (ancrage#5, milestone « Le parcours et
la mémoire »). Rien ne change pour l'apprenante, dont le cours reste en Leitner :
- `ordonnanceurDe` (`src/domaine/progression/ordonnanceur.ts`) choisit Leitner ou FSRS d'après la clé
  facultative `memoire` du manifeste, et le client l'appelle. Sans la clé, c'est Leitner ;
- FSRS-6 rejoue le journal par `ts-fsrs`, sans hasard et en note binaire
  (`src/domaine/progression/fsrs.ts`, ADR-0012). Les six « Fächer » se dérivent de la stabilité ;
- le cours d'exemple est en `par-chapitre` : son premier module de cartes suit FSRS, avec un examen
  lointain et inventé, et le reste suit Leitner (M3). Un cours monté ne reçoit `memoire` qu'une
  version après celle qui connaît la clé (invariant 8, `docs/format-des-contenus.md`).

Ses décisions et ses arbitrages (« M1-D<n> », « M1-R<n> ») sont dans `docs/conception/lot-m1.md`.

## Le déploiement, aligné sur le modèle — 2026-11-12

Le déploiement est aligné sur la cible `serveur` de `modele-projet` (l'alignement date du lot 2 du
modèle, en v0.3.0 ; mis à jour en v0.10.0 le 12/11/2026) : `deploiement/` et `tests/deploiement/`
sont gérés par le modèle (voir « Exploitation »). Ce dépôt est de nature `code` (M-0006) : la porte
de confidentialité y refuse tout constat, au hook comme en CI. L'ancien dépôt, devenu le dépôt de
données, est de nature `donnees` (il reste le dépôt de données), et la scission s'est faite en trois lots (S1, S2, S3). La migration du tunnel s'est faite en trois versions (N, N+1, N+2),
jusqu'à la v0.7.2 du 27/10/2026 : `docs/exploitation.md`, « Le tunnel commun ». Les deux anciens
tunnels sont supprimés dans Cloudflare depuis le même jour.

## Lot S3 — 2026-11-07

Ce dépôt est né de la scission d'`ancrage-donnees` (lot S3, ancrage-donnees#186) : un seul commit,
d'après le modèle `modele-projet` en v0.8.1, de nature `code`. La scission est en cours jusqu'à la mise
en prod depuis ce dépôt. Les paragraphes qui suivent racontent les lots d'avant, tels qu'ils se sont
passés dans le dépôt d'origine : leurs renvois `ancrage-donnees#NNN` désignent les issues, qui y restent,
et leurs chemins `instance/…` sont ceux d'alors.

Le lot S3 a séparé le code et les données (ancrage-donnees#186). C'est le troisième lot de la
scission, et rien n'y change pour l'apprenante :
- ce dépôt, public, naît d'un seul commit, d'après le modèle en v0.8.1, de nature `code`, en mode
  `fusion: session`. Il porte le code, le cours d'exemple, `deploiement/` et les docs en rôles. Il n'a
  ni cours réel, ni nom d'instance, ni secret chiffré, ni licence d'usage : tous droits réservés (S3-D2), ce que dit `LICENSE` depuis la mise à jour du
  modèle en v0.10.0 ;
- le dépôt de données, `ancrage-donnees`, reste privé, de nature `donnees`. Il garde l'historique, les
  issues, le cours (`contenu/`), ses instantanés (`references/`), la part de l'instance de
  `CLAUDE.md`, le brief, le cadrage, `/feuille`, les secrets chiffrés et l'env de chaque
  environnement ;
- la chaîne passe à deux dépôts : la prod suit la plus haute étiquette `vX.Y.Z` d'ici et la plus haute
  `donnees-AAAA.MM.JJ.n` des données (« Exploitation ») ;
- la CLI de contenu lit `exemple-contenu` par défaut, et `reference` exige `--references` (S3-D4) ;
- la recherche du cours dans le code est un hook de `.claude/settings.json`, `scripts/cours-absent.ts`,
  et la CI du dépôt de données (S3-D5, S3-D6).

## Lot S2 — 2026-11-05

Le lot S2 a rendu publiable l'arbre qui entrera au dépôt public (ancrage-donnees#185). C'est le
deuxième lot de la scission, et rien n'y change pour l'apprenante :
- ce qui nomme l'instance était sous `instance/` : la part de `CLAUDE.md` propre à l'instance, le
  brief, le cadrage et les valeurs du runbook ;
- `scripts/naissance/inclure.txt` disait ce qui entre dans l'arbre, et `naissance:verifier` le
  construisait depuis `HEAD`, puis le passait à la porte en régime code. Ils ont servi à la
  naissance de ce dépôt, et n'y sont pas ;
- les docs de l'arbre disent des rôles (S2-D6), et leurs renvois s'écrivent `ancrage-donnees#NNN`
  ou `modele-projet#NNN` (S2-D8) ;
- le job `arbre-publiable` de `ci.yml` refusait, à chaque PR, un nom, un renvoi nu ou un texte du
  cours dans l'arbre (S2-R9). Il est parti avec la naissance : au public, la porte du socle, en
  régime code, prend le relais, et la recherche du cours revient au hook `scripts/cours-absent.ts` et
  à la CI du dépôt de données (S3-D5, S3-D6).

Ses décisions et ses arbitrages (« S2-D<n> », « S2-R<n> ») sont dans `docs/conception/lot-s2.md`,
avec ce qui restait pour S3 (ancrage-donnees#186), la scission.

## Lot S1 — 2026-11-05

Le lot S1 a sorti le cours de l'image (ancrage-donnees#184, milestone « La scission »). C'est le premier des trois
lots de la scission ; rien n'y change pour l'apprenante :
- le cours vit dans `instance/contenu/` et ses instantanés dans `instance/references/` (depuis S3,
  `contenu/` et `references/` du dépôt de données). La chaîne du modèle le monte sur `/contenu`, après `VERIFIER_CONTENU` (`verifier-contenu`), et l'image
  n'embarque plus qu'un cours d'exemple écrit à la main, `exemple-contenu/kueche/` (ADR-0011) ;
- hors de la prod, sans contenu monté, le serveur sert l'exemple et le dit ; la prod refuse de
  démarrer ;
- la notice garde son texte dans le code (`src/domaine/notice-gabarit.ts`) ; ses valeurs d'instance
  sont dans `notice.yaml`, servies par `GET /api/notice` et gardées sur le téléphone ;
- les tests passent sur l'exemple, sans nom réel, et un garde-fou tient les chemins de données
  (`src/outillage/garde-fou-donnees.test.ts`). L'instantané de référence porte la diffusion du
  cours : son état « à vérifier », sa dérogation et les statuts par module.

Ses décisions et ses arbitrages (« S1-D<n> », « S1-R<n> ») sont dans `docs/conception/lot-s1.md`.

## Lot F3 — 2026-11-04

Le lot F3 a livré la vue « Ergebnis » d'une fiche (ancrage-donnees#175) :
- sur toute fiche entamée ou faite, un bouton ouvre une vue en lecture seule. Elle montre, dans
  l'ordre du papier, chaque élément, sa « Lösung », et le verdict de sa dernière réponse avec sa
  date (`src/client/cours/feuilles/ErgebnisDeFeuille.tsx`) ;
- elle se dérive du journal du téléphone (`dernieresReponsesDatees` et `resultatsDeFeuille`, dans
  `src/domaine/feuilles/deroulement.ts`). Rien de nouveau n'est gardé, et la vue n'est jamais une
  séance ;
- le job de mutation se fait en deux groupes parallèles, `domaine` et `serveur` (ancrage-donnees#156).

Ses décisions et ses arbitrages (« F3-D<n> », « F3-R<n> ») sont dans `docs/conception/lot-f3.md`.
La milestone continue : la fiche à venir, faite avant sa correction (F4, ancrage-donnees#176), le quiz calibré
(F2, ancrage-donnees#91), le bouton « signaler » (ancrage-donnees#92), les Units 7 à 22 (ancrage-donnees#93).

## Lot 2d — 2026-11-03

Le lot 2d a fait la seule mise à jour de la notice avant l'ouverture à la classe (ancrage-donnees#85). Après la
suppression d'un compte, ses autres appareils se vident :
- sans session, le module `acces` répond `401 {"erreur":"compte_supprime"}` quand l'en-tête
  `x-ancrage-personne` nomme un compte du registre des suppressions (100 jours). Une session valide
  l'emporte toujours ;
- le client garde le code `non_connecte` et y ajoute un drapeau, `ErreurApi.compteSupprime`. À
  l'expiration de la session, l'application demande si le compte est supprimé
  (`verifierLaSuppression`, `src/client/session-locale.ts`). Si oui, elle vide l'appareil et
  recharge la page sur la connexion, qui le dit ;
- la notice le dit, en français et en allemand, avec `NOTICE_VERSION` au 03/11/2026. La phrase sur
  l'adresse IP suit le magasin de 1f-D9.

Ses décisions et ses arbitrages (« 2d-D<n> », « 2d-R<n> ») sont dans `docs/conception/lot-2d.md`.

## Lot 2c — 2026-11-02

Le lot 2c a soldé ancrage-donnees#79 avant l'ouverture à la classe. Rien ne change pour l'apprenante. Le lot a livré :
- `src/serveur/acces/index.ts`, la moitié serveur du module `acces`, est muté (ADR-0001). Stryker
  reste en 10.0.x : Dependabot écarte les 10.1, deux à trois fois plus lentes ;
- `contenus:client` décode les échappements JavaScript du client construit
  (`desechapperJs`, `src/serveur/contenus/client.ts`) avant d'y chercher les textes de cours, et
  cherche toujours les octets bruts.

Ses décisions et ses arbitrages (« 2c-D<n> », « 2c-R<n> ») sont dans `docs/conception/lot-2c.md`.

## Lot 2b — 2026-10-28

Le lot 2b a soldé ancrage-donnees#81, « Au prochain passage » (ancrage-donnees#122). Pour l'apprenante, seule la mise à jour change.
Le lot a livré :
- une PR de documentation pure ne construit plus l'image et ne lance plus le bout en bout
  (`src/outillage/documentation-seule.ts`) ;
- la note des envois fait repartir les réponses qu'une restauration aurait perdues (R17) ;
- le rechargement attend les envois, et un compte occupé ou une fiche entamée retiennent la
  version ;
- `analyse.ts`, `depot.ts`, `Admin.tsx`, `Examen.tsx` et `synchro.test.ts` sont découpés ;
- un dessin n'admet plus qu'une liste blanche d'éléments SVG, et rien qui charge hors du dessin
  (`src/domaine/contenu/dessin.ts`).

Ses décisions et ses arbitrages (« 2b-D<n> », « 2b-R<n> ») sont dans `docs/conception/lot-2b.md`.

## Lot 2a — 2026-10-27

Le lot 2a a livré la dernière version sans vider le cache (ancrage-donnees#115) :
- l'application passe d'elle-même à une nouvelle version, au lancement, au retour ou à une
  navigation, jamais en pleine séance (`src/client/mise-a-jour.ts`) ;
- le service worker prend la main sur demande, ce qui remplace la décision 16 du lot 1d ;
- le pied de page dit la révision du téléphone quand elle diffère de celle du serveur ;
- la preuve, `corepack pnpm e2e:mise-a-jour`, tourne en CI.

Ses décisions et ses arbitrages (« 2a-D<n> », « 2a-R<n> ») sont dans `docs/conception/lot-2a.md`.

## Lot F1 — 2026-10-23

Le lot F1 a livré les « Arbeitsblätter », les fiches d'exercices de chaque Unit (ancrage-donnees#90, milestone
« Les fiches de la semaine ») :
- un type de module `feuille`, en sept genres de tâche, et l'onglet « Arbeitsblätter » ;
- l'appariement et le classement par glisser-déposer au doigt ;
- la Unit 1 en feuille, et des questions de fiche dans le Quiz et la Prüfung ;
- deux points de ancrage-donnees#79 : le contenu servi en liste blanche, et la garde de `resoudreModule` ;
- la compétence `/feuille`, pour transcrire la fiche de chaque semaine.

Ses décisions et ses arbitrages (« F1-D<n> », « F1-R<n> ») sont dans `docs/conception/lot-f1.md`.

## Lot 1g — 2026-10-22

Le lot 1g a clos l'étape 1 (ancrage-donnees#76), sans changer l'application.
- Dependabot surveille aussi npm, chaque lundi.
- Les suites des lots 1b à 1e sont triées, et le cadrage de ancrage-donnees#76 garde le tri.

L'étape suivante est la 2, la classe (milestone « Étape 2 — La classe ») :
- l'accord de l'enseignante est donné, à l'oral, le 19/10/2026 (ancrage-donnees#7). Reste l'ouverture (ancrage-donnees#9) ;
- le cours s'ouvre à la classe sans relecture préalable, par décision d'Edouard du 02/11/2026 : la
  dérogation de diffusion est écrite dans `contenu/terminologie/cours.yaml` du dépôt de données (invariant 9).
  Les relectures de l'enseignante (ancrage-donnees#8) et de l'allemand (ancrage-donnees#80) ne précèdent plus l'ouverture : les
  corrections suivront les remontées ;
- la mise à jour de la notice pour la classe (ancrage-donnees#85) est faite par le lot 2d ; le lot 2c a soldé
  ancrage-donnees#79. Restent, avant l'ouverture, la `v0.9.0` et les gestes de ancrage-donnees#9.

## Lot 1f — 2026-10-21

Le lot 1f a soldé les suites du lot 1e (ancrage-donnees#65), sans rien changer pour l'apprenante :
- l'additivité des migrations, dérivée de la base d'avant (`verifierAdditivite`), et le démarrage
  du serveur testable (`demarrerServeur`) ;
- une porte de duplication en CI (`duplication`), et la mutation étendue à l'export, à la purge et
  à la suppression ;
- un magasin de limitation de débit qui oublie l'adresse à la fin de sa fenêtre, et de petites
  corrections de l'administration, du filet et des textes.

Ses décisions et ses arbitrages (« 1f-D<n> », « 1f-R<n> ») sont dans `docs/conception/lot-1f.md`.

## Lot 1e — 2026-10-18

Le lot 1e a livré les droits des personnes et l'ouverture à l'apprenante :
- l'export, le changement du nom affiché et la suppression du compte, par la personne ou par le
  propriétaire ;
- le registre des suppressions, rejoué à chaque restauration (`rejouer-suppressions`) ;
- la notice de confidentialité, en allemand et en français (`/confidentialite`) ;
- la purge, et des journaux sans donnée personnelle (ADR-0009).

Ses décisions et ses arbitrages (« 1e-D<n> », « 1e-R<n> ») sont dans `docs/conception/lot-1e.md`.

## Lot 1d — 2026-10-18

Le lot 1d a livré l'application du prototype :
- les 9 onglets du cours, en Preact, dans la langue du cours ;
- la progression, en journal synchronisé depuis le téléphone (ADR-0004) ;
- l'installation et le hors-ligne : service worker, contenu dans IndexedDB (ADR-0008).

Ses décisions et ses arbitrages numérotés, auxquels le code renvoie (« décision N », « R<n> »,
« H:<ligne> »), sont dans `docs/conception/lot-1d.md`.

## Lot 1c — 2026-10-16

Le lot 1c a livré la connexion et les droits :
- connexion par passkey, sur invitation ;
- groupes et droits par cours ;
- une administration minimale, en français.

Le compte propriétaire se crée par une commande sur le serveur (voir « Exploitation »).

## Lot 1b — 2026-10-16

Le lot 1b est fait. Le contenu du premier cours est dans `contenu/terminologie/` du dépôt de données
(`instance/contenu/terminologie/` avant S3) depuis le lot S1 ; le serveur le valide au démarrage et la CI le contrôle.

## Lot 1a — 2026-10-16

La phase 0 (cadrage) est terminée : le cadrage, propre à l'instance (`instance/docs/cadrage.md` d'alors,
`docs/cadrage.md` du dépôt de données), est un document figé. Le lot 1a est en
ligne depuis le 16/10/2026. C'est le squelette livré de bout en bout : serveur, base, image, CI,
déploiement et sauvegardes.
- La prod suit la plus haute étiquette `vX.Y.Z` sur `https://ancrage.<domaine>` ; la version en ligne se lit sur `/api/sante`.
- Le staging suit `main` sur `https://ancrage-staging.<domaine>`.
