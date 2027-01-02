/*
 * Ce que chaque version apporte de visible, de la plus ancienne à la plus récente (A1-D1), et la
 * marque de ce que l'appareil a déjà montré (A1-D4).
 *
 * **Ajouter une nouveauté** : une version sans changement visible n'ajoute rien. Tant que la dernière
 * entrée n'est dans aucune étiquette `vX.Y.Z`, un autre lot la complète ; une fois en production, elle
 * ne change plus : on en ajoute une, au numéro suivant. Toutes les nouveautés visibles y sont, douze
 * lignes au plus, les trois plus utiles en tête : l'encart replie les autres (A1-D9). Dans un cours,
 * il n'en montre qu'une (U2-D2) : la première ligne est la plus utile de toutes, en 160 caractères
 * au plus. De deux entrées qui partent ensemble, la dernière est celle qui sert au plus de monde :
 * elle seule se montre. `comptesAvant` se choisit une à deux semaines après la mise en ligne prévue.
 * Un nom entre guillemets est le texte exact d'un bouton ou d'un onglet : l'encart le rend dans la
 * langue de l'écran qui le porte (U2-D26). Un nom qu'aucun écran ne porte, ou que plusieurs clés
 * portent avec des traductions différentes, se déclare dans `noms-cites.ts` (`AUTRES_NOMS`,
 * `CLES_CHOISIES`) : un test le demande. Un `NOTICE_VERSION` neuf s'annonce par `notice` : un test le
 * demande (A1-D8). Aucun texte d'un cours ici (invariant 3).
 *
 * La marque est rangée par personne dans `localStorage`, comme les préférences d'un cours : elle se
 * lit sans attendre, et l'encart paraît avec l'écran. Le serveur n'en sait rien.
 */
import type { Nouveaute } from '../domaine/nouveautes.js';
import { effacerClesDe } from './stockage/cles-locales.js';

export const NOUVEAUTES: readonly Nouveaute[] = [
  {
    numero: 1,
    comptesAvant: '2027-01-11',
    notice: '2026-12-23',
    lignes: {
      de: [
        'Der Kurs hat viele neue Karten und Schemata, auch zu dem, was ihr schon behandelt habt.',
        'Das Arbeitsblatt der nächsten Woche kannst du schon vor der Korrektur ausfüllen. Ist die Korrektur da, bewertet die App deine Antworten.',
        'Neue Karten in «Heute» kommen jetzt zuerst aus dem, was deine Klasse gerade lernt, und der «Lernplan» öffnet jede Etappe. Mit «Suchen» findest du jeden Begriff.',
        'Am Ende von «Heute» siehst du, was noch nicht richtig war, mit der Lösung.',
        'Prüfung: Am Anfang sind nur die Kapitel gewählt, die ihr schon behandelt habt. Lädt die Seite neu, geht deine Prüfung weiter.',
        'Unter «Fortschritt» kannst du die Fehler deiner früheren Prüfungen ansehen.',
        'Im Quiz und in der Prüfung sind sich die Antworten ähnlicher: Raten hilft weniger.',
        'Mehr richtige Antworten zählen als richtig, auch Synonyme und andere Schreibweisen.',
        'Du findest einen Fehler im Kurs? Tippe nach deiner Antwort auf «Fehler melden».',
        'Unter «Konto» wählst du die Darstellung: «Hell», «Dunkel» oder «Wie das Gerät». Die helle ist jetzt besser lesbar.',
        'Hast du mehrere Kurse? Die App zeigt sie dir am Anfang alle, mit dem, was heute fällig ist.',
        'Die App braucht weniger mobile Daten: Ein Kurs lädt nur neu, wenn er sich geändert hat.',
      ],
      fr: [
        'Certains cours ont beaucoup de nouvelles cartes et de nouveaux schémas, y compris sur ce que vous avez déjà vu.',
        'Tu peux remplir la fiche de la semaine suivante avant sa correction. Quand la correction arrive, l’application juge tes réponses.',
        'Dans « Aujourd’hui », les cartes neuves viennent d’abord de ce que ta classe étudie, et le « Programme » ouvre chaque étape. « Chercher » retrouve n’importe quel terme.',
        'À la fin d’« Aujourd’hui », tu vois ce qui n’était pas encore juste, avec la réponse.',
        'Examen : au départ, seuls les chapitres déjà abordés sont choisis. Si la page se recharge, ton examen continue.',
        'Dans « Progrès », tu peux revoir les fautes de tes examens passés.',
        'Au quiz et à l’examen, les réponses proposées se ressemblent davantage : deviner aide moins.',
        'Plus de bonnes réponses sont comptées justes, y compris des synonymes et d’autres façons de les écrire.',
        'Tu trouves une erreur dans le cours ? Après ta réponse, touche « Signaler une erreur ».',
        'Dans « Compte », tu choisis l’apparence : « Clair », « Sombre » ou « Comme le téléphone ». Le mode clair se lit mieux.',
        'Tu as plusieurs cours ? L’application te les montre tous au départ, avec ce qui est à revoir aujourd’hui.',
        'L’application consomme moins de données : un cours ne se recharge que s’il a changé.',
      ],
    },
  },
  {
    numero: 2,
    comptesAvant: '2027-01-18',
    lignes: {
      de: [
        'In den Arbeitsblättern springst du frei zwischen den Schritten, vor und zurück. Was du eingetragen hast, bleibt stehen.',
      ],
      fr: [
        'Dans les fiches, tu passes librement d’une étape à l’autre, en avant comme en arrière. Ce que tu as saisi reste en place.',
      ],
    },
  },
  {
    numero: 3,
    comptesAvant: '2027-01-25',
    lignes: {
      de: [
        'Karten anhören statt lesen: Tippe in «Heute» auf «Anhören», zum Beispiel beim Spazieren. Das geht auch mit gesperrtem Bildschirm und ohne Internet, sobald alles geladen ist.',
        'Beim Anhören sagst du mit den Tasten «weiter» und «zurück», ob du die Antwort gewusst hast. Das zählt wie in «Heute».',
        'Nach einer Pause bekommst du in «Heute» eine Portion statt alles auf einmal. Der Rest kommt in den nächsten Tagen.',
        'Am Ende der Runde und in «Fortschritt» siehst du, was in den nächsten 7 Tagen kommt.',
      ],
      fr: [
        'Écouter les cartes au lieu de les lire, dans les cours qui ont des sons : dans « Aujourd’hui », touche « Écouter », par exemple en marchant. Cela marche aussi écran verrouillé, et sans internet une fois tout chargé.',
        'Pendant l’écoute, les boutons « suivant » et « précédent » disent si tu savais la réponse. Cela compte comme dans « Aujourd’hui ».',
        'Après une pause, « Aujourd’hui » te donne une portion au lieu de tout d’un coup. Le reste vient les jours suivants.',
        'À la fin de la séance et dans « Progrès », tu vois ce qui vient dans les 7 prochains jours.',
      ],
    },
  },
  {
    numero: 4,
    comptesAvant: '2027-02-01',
    notice: '2026-12-26',
    lignes: {
      de: [
        '«Heute» bringt jetzt so viele neue Karten, dass du bei jedem Kurstag auf dem Stand bist. Unter «Ziel und Zeit pro Tag» kannst du auch Früheres aufholen und festlegen, wie lange du höchstens lernst.',
        'Wenig Zeit? Mit einem Tipp werden es heute nur 20 Karten.',
        'Ein neues Arbeitsblatt füllst du zuerst ganz aus. Nach dem Abgeben siehst du die Korrektur. Was du nicht weisst, markierst du mit «Weiss ich nicht».',
      ],
      fr: [
        '« Aujourd’hui » donne maintenant assez de nouvelles cartes pour être à jour à chaque cours. Dans « But et temps par jour », tu peux aussi rattraper ce qui précède, et choisir ton temps maximum.',
        'Peu de temps ? Un geste, et la journée ne compte que 20 cartes.',
        'Une nouvelle fiche se remplit d’abord en entier. Une fois rendue, tu vois sa correction. Ce que tu ne sais pas, marque-le par « Je ne sais pas ».',
      ],
    },
  },
  {
    numero: 5,
    comptesAvant: '2027-02-01',
    lignes: {
      de: [
        'Neue Karten kommen in «Heute» wieder jeden Tag, auch wenn viel fällig ist: Dein Tag bleibt so lang wie gewohnt. Unter «Ziel und Zeit pro Tag» kannst du weiterhin 15, 30 oder 45 Minuten wählen.',
      ],
      fr: [
        'Les nouvelles cartes reviennent dans « Aujourd’hui » même quand il y a beaucoup à revoir : ta journée garde sa longueur habituelle. Dans « But et temps par jour », tu peux toujours choisir 15, 30 ou 45 minutes.',
      ],
    },
  },
  {
    // Elle redit la 4, que la 5, posée le jour même, a cachée à qui n'avait pas ouvert l'application entre elles.
    numero: 6,
    comptesAvant: '2027-02-01',
    notice: '2026-12-27',
    lignes: {
      de: [
        'Du lernst an einem Wochentag nie, oder du fährst weg? Unter «Freier Tag und Pause» in «Heute» trägst du es ein: Die neuen Karten verteilen sich auf die anderen Tage, und deine Tage in Folge bleiben erhalten.',
        '«Heute» bringt so viele neue Karten, dass du bei jedem Kurstag auf dem Stand bist. Unter «Ziel und Zeit pro Tag» kannst du auch Früheres aufholen und festlegen, wie lange du höchstens lernst.',
        'Ein neues Arbeitsblatt füllst du zuerst ganz aus. Nach dem Abgeben siehst du die Korrektur. Was du nicht weisst, markierst du mit «Weiss ich nicht».',
      ],
      fr: [
        'Tu ne révises jamais un certain jour, ou tu pars quelque temps ? Note-le dans « Jour libre et pause », dans « Aujourd’hui » : les nouvelles cartes se répartissent sur les autres jours, et tes jours d’affilée sont gardés.',
        '« Aujourd’hui » donne assez de nouvelles cartes pour être à jour à chaque cours. Dans « But et temps par jour », tu peux aussi rattraper ce qui précède, et choisir ton temps maximum.',
        'Une nouvelle fiche se remplit d’abord en entier. Une fois rendue, tu vois sa correction. Ce que tu ne sais pas, marque-le par « Je ne sais pas ».',
      ],
    },
  },
  {
    // Elle reprend les lignes du lot U1, entrées dans la 6 après le commit que porte la v0.31.0.
    numero: 7,
    comptesAvant: '2027-02-08',
    notice: '2026-12-28',
    lignes: {
      de: [
        'In den Arbeitsblättern wählst du das Wort für eine Lücke aus einer Liste: Die Seite ist viel kürzer. Unter «Ziel und Zeit pro Tag» siehst du, was deine Wahl heute bringt.',
        'Im Kurs ist die Kopfzeile überall nur noch eine Zeile: Die Reiter stehen immer an derselben Stelle, und der Inhalt hat mehr Platz. «Konto» steht oben rechts, neben der Suche.',
        'Auf dem Handy stehen die Knöpfe, mit denen du eine Antwort prüfst, eine Karte bewertest und weitergehst, jetzt unten am Bildschirm, unter dem Daumen: an derselben Stelle, egal wie lang die Karte ist. Bei einem Schema stehen die Zeichnung und die Namen zur Auswahl zusammen auf dem Bildschirm.',
        'Eine Karte sitzt nicht? Setzt sie andere Begriffe voraus, zeigt dir die App bis zu drei davon: Wiederhole einen, oder geh mit «Weiter» zur nächsten Karte. Das gibt es nur in Kursen, deren Karten verknüpft sind.',
        'In «Lernplan», «Übersicht», «Arbeitsblätter» und in der Suche kannst du die ganze Zeile antippen, nicht nur den Knopf. Pro Liste gibt es höchstens noch einen farbigen Knopf: den für den nächsten Schritt. Reiter, Auswahllisten und Kästchen sind jetzt grösser: Der Daumen trifft sie leichter. Tippst du eine Antwort ein, korrigiert die Tastatur nichts mehr. Am Rand verblassen die Reiter, wenn dort noch weitere folgen: Wische zur Seite. Die Zähler einer Runde und die Zahlen pro Kapitel sind grösser, die Nummern in einem Schema auch.',
        'Beim «Anhören» sagt die Stimme vor jeder Frage das Thema. Endungen wie «-heit» und Angaben wie «im 5. Jh.» klingen jetzt richtig.',
        'Die «Übersicht» ordnet die Kapitel nach den Etappen des Lernplans: Die aktuelle ist aufgeklappt, die anderen öffnest du mit einem Tipp. Ganz oben steht, wie weit du in der aktuellen Etappe bist.',
        'Die Korrektur eines Arbeitsblatts zeigt bei jedem Schritt die Zahl der Fehler, auf Wunsch nur die Fehler, und «Fehler wiederholen» steht gleich oben.',
        'Die Listen der Kapitel und Schemata sind nach Kurstagen geordnet, und ein Häkchen zeigt, was du schon kannst. Die Prüfung startet gleich oben, und «Heute» zeigt mit einem Balken, wie weit du bist.',
        'Wer die App betreut, sieht neu Zahlen zur ganzen Klasse, zum Beispiel die schwierigsten Fragen, und welche Konten schon länger nicht lernen. Deine Noten und Fehler zeigt die App nicht. Mehr dazu unter «Datenschutz».',
      ],
      fr: [
        'Dans les fiches, le mot d’un trou se choisit dans une liste : la page est bien plus courte. Dans « But et temps par jour », tu vois ce que ton choix donne aujourd’hui.',
        'Dans un cours, l’en-tête tient partout en une ligne : les onglets restent toujours au même endroit, et le contenu a plus de place. « Compte » est en haut à droite, à côté de la recherche.',
        'Sur le téléphone, les boutons pour vérifier une réponse, noter une carte et passer à la suite sont maintenant en bas de l’écran, sous le pouce : au même endroit, quelle que soit la longueur de la carte. Pour un schéma, le dessin et les noms à choisir tiennent ensemble à l’écran.',
        'Une carte ne passe pas ? Si elle suppose d’autres notions, l’application t’en montre jusqu’à trois : revois-en une, ou passe à la carte suivante par « Continuer ». Cela n’existe que dans les cours dont les cartes sont liées.',
        'Dans « Programme », « Vue d’ensemble », « Fiches » et la recherche, toute la ligne se touche, pas seulement le bouton. Une liste garde au plus un bouton coloré, celui de la suite. Les onglets, les listes déroulantes et les cases à cocher sont plus grands : le pouce les atteint mieux. Quand tu tapes une réponse, le clavier ne corrige plus rien. Quand il reste des onglets d’un côté, leur ligne s’y estompe : fais-la glisser. Les compteurs d’une séance ou d’une série et les nombres par chapitre sont plus grands, les numéros d’un schéma aussi.',
        'À l’écoute, la voix annonce le thème avant chaque question. Les suffixes comme « -heit » et les dates comme « im 5. Jh. » se disent maintenant correctement.',
        'La « Vue d’ensemble » range les chapitres par étape du programme : celle en cours est ouverte, les autres s’ouvrent d’un toucher. Tout en haut, tu vois où tu en es dans l’étape en cours.',
        'La correction d’une fiche dit les fautes de chaque étape, peut ne montrer qu’elles, et « Revoir les fautes » est tout en haut.',
        'Les listes des chapitres et des schémas sont rangées par jour de cours, et une coche marque ce que tu sais déjà. L’examen blanc se lance tout en haut, et « Aujourd’hui » montre ton avancée par une barre.',
        'La personne qui s’occupe de l’application voit maintenant des chiffres de toute la classe, par exemple les questions les plus difficiles, et les comptes qui ne révisent plus depuis un moment. L’application ne lui montre ni tes notes ni tes fautes. Le détail est dans « Confidentialité ».',
      ],
    },
  },
  {
    // La 7 part telle quelle avec la version qui suit la v0.31.0 : la tranche 5 du lot U2 écrit ici.
    numero: 8,
    comptesAvant: '2027-02-15',
    notice: '2026-12-29',
    lignes: {
      de: [
        'Am Ende von «Heute» siehst du, wie viele Tage in Folge du schon gelernt hast.',
        'Nach einer Runde schlägt dir «Heute» vor, wie es weitergeht: mit dem Arbeitsblatt der Woche, wenn es noch auszufüllen ist, sonst mit dem «Lernplan».',
        'Im Browser erscheint am Ende einer Runde der Vorschlag, die App auf deinen Startbildschirm zu legen. Einmal geschlossen, kommt er auf diesem Gerät nicht wieder.',
        'Vor dem Abgeben einer Prüfung siehst du, wie viele Fragen noch ohne Antwort sind.',
        'Unter «Konto» steht bei der Sprache neu, dass ein Kurs in seiner eigenen Sprache bleibt.',
        'Wer die App betreut, sieht neu auch, wie viele Personen ihre Karten anhören. Mehr dazu unter «Datenschutz».',
      ],
      fr: [
        'Dans « Aujourd’hui », la fin de la séance dit depuis combien de jours d’affilée tu révises.',
        'Après une séance, « Aujourd’hui » te propose la suite : la fiche de la semaine, si elle reste à remplir, sinon le « Programme ».',
        'Dans le navigateur, à la fin d’une séance, l’application te propose de la poser sur ton écran d’accueil. Une fois refermée, la proposition ne revient pas sur cet appareil.',
        'Avant de rendre un examen blanc, tu vois combien de questions restent sans réponse.',
        'Dans « Compte », le choix de la langue dit maintenant qu’un cours garde la sienne.',
        'La personne qui s’occupe de l’application voit maintenant aussi combien de personnes écoutent leurs cartes. Le détail est dans « Confidentialité ».',
      ],
    },
  },
  {
    numero: 9,
    comptesAvant: '2027-02-22',
    notice: '2026-12-30',
    lignes: {
      de: [
        'Bei Begriffen, die du sicher kennst, fragt «Heute» in einigen Kursen mehr als die Definition.',
        'Das ist ein Fall, eine Erklärung oder eine neue Situation. Bei längeren Antworten hakst du ab, was du gewusst hast.',
        'Am Ende der Runde siehst du, wie viele Begriffe eine Stufe gestiegen sind.',
      ],
      fr: [
        'Dans certains cours, « Aujourd’hui » demande plus que la définition des notions que tu connais bien.',
        'C’est un cas à trancher, une explication ou une situation neuve. Pour les réponses longues, tu coches ce que tu avais dit.',
        'À la fin de la séance, tu vois combien de notions sont montées d’un cran.',
      ],
    },
  },
  {
    // Avant la 11, qui part avec la même version : seule la dernière entrée se montre, et aucun cours en
    // production ne porte encore ce que celle-ci annonce.
    numero: 10,
    comptesAvant: '2027-03-01',
    notice: '2026-12-31',
    lignes: {
      de: [
        'Ein Kurs kann jetzt eine Sprache lehren: Du übst ganze Sätze in beide Richtungen, und nach einem Fehler nennt dir die App das Wort, auf das es ankommt.',
        'Im «Lernplan» mancher Kurse sind die Etappen jetzt nach Niveaus geordnet, und du kannst abhaken, was du schon kannst. Eine Prüfung am Ende zeigt, ob du ein Niveau geschafft hast. Manchmal lässt sich der Plan auch um ein paar Wochen verschieben.',
        'In einem Sprachkurs kannst du dir auch die Karten anhören: Jede Seite wird in ihrer Sprache gesprochen.',
        'In manchen Kursen steht unter der Antwort einer Karte «So funktioniert es»: erst die Idee, dann oft die Formel und die Theorie. Die Suche öffnet es auch. Danach bist du wieder auf deiner Karte und antwortest wie immer.',
        'In manchen Kursen steht eine Definition jetzt in Punkten da: Du kreuzt an, was du gesagt hattest. Gewusst ist die Karte, wenn alles Nötige dabei ist und nichts Falsches.',
      ],
      fr: [
        'Un cours peut maintenant enseigner une langue : tu travailles des phrases entières dans les deux sens et, après une faute, l’application te nomme le mot à revoir.',
        'Dans le « Programme » de certains cours, les étapes sont maintenant rangées par paliers, et tu peux cocher ce que tu sais déjà faire. Un examen, à la fin, dit si tu as validé un palier. Parfois, tu peux aussi décaler le programme de quelques semaines.',
        'Dans un cours de langue, tu peux aussi écouter tes cartes : chaque côté est dit dans sa langue.',
        'Dans certains cours, sous la réponse d’une carte, « Comment ça marche ? » explique la notion : l’idée d’abord, puis souvent la formule et la théorie. La recherche l’ouvre aussi. Tu retrouves ensuite ta carte, et tu réponds comme d’habitude.',
        'Dans certains cours, une définition se présente maintenant en points : tu coches ce que tu avais dit. La carte est sue si tout l’indispensable y est, et rien de faux.',
      ],
    },
  },
  {
    numero: 11,
    comptesAvant: '2027-03-08',
    lignes: {
      de: [
        'In manchen Kursen mischt «Heute» neue Karten der Woche unter die Wiederholungen, selbst an vollen Tagen.',
        'Die Zeit, die du wählst, gilt in diesen Kursen für den ganzen Tag: Was keinen Platz hat, kommt später, und «Trotzdem weitermachen» gibt es dir sofort.',
        'Nach einer Probeprüfung stehen «Fehler als Karteikarten üben» und «Neue Prüfung» gleich unter der Note, und die Fehler sind nach Kapitel geordnet.',
        'Während einer Probeprüfung und auf einem Arbeitsblatt siehst du nur noch die Frage, ohne Reiter; auf dem Arbeitsblatt stehen die Schritte 1, 2, 3 … jetzt darunter. Oben stehen in einer Zeile der Pfeil zum Verlassen, der Stand und, in einer Prüfung mit Zeitlimit, die Zeit. Deine Antworten bleiben erhalten: «Prüfung fortsetzen» oder die Zeile des Arbeitsblatts bringt dich zurück. Die Zeit einer Prüfung läuft dabei weiter.',
        'In der Suche öffnet ein Treffer genau seine Karte, und ein Knopf zeigt weitere Treffer.',
        'Eine Etappe ohne eigene Karten, etwa eine Woche zum Wiederholen, dient jetzt zum Aufholen: «Heute» verteilt die neuen Karten aus früheren Themen bis zur nächsten Etappe und sagt dir, wie viele es pro Tag sind.',
        'In Kursen mit Lernplan und Prüfungsdatum kommen in den drei Wochen vor der Prüfung vor allem die Karten wieder, die du bis dahin vergessen könntest. Ein voller Tag gilt dann nicht mehr als Rückstand.',
        'Ohne Verbindung sagt das Konto ruhig, was gerade nicht geht, statt Fehler zu melden.',
        '«Konto» ist neu geordnet: dein Name und deine Geräte, Darstellung und Sprache, zuletzt deine Daten und das Abmelden.',
        'Eine falsche Adresse sagt jetzt, dass es sie nicht gibt, und zeigt die nächstliegende Seite. Die Datenschutzseite beginnt mit ihrem Inhalt und führt mit einem Tippen zurück.',
        'Vor dem Abgeben einer Probeprüfung siehst du alle Fragen in einer Liste, beantwortet oder offen: Tippe eine an, um zu ihr zurückzukehren.',
        'In manchen Kursen ohne Lernplan schlägt dir das Ende einer Runde neue Begriffe vor, die an einen Begriff anknüpfen, den du schon sicher kannst: Tippe einen an, um ihn gleich zu lernen.',
      ],
      fr: [
        'Dans certains cours, « Aujourd’hui » mêle aux révisions quelques nouvelles cartes de la semaine, même un jour chargé.',
        'Le temps que tu choisis vaut, dans ces cours, pour toute la journée : ce qui n’a pas de place vient plus tard, et « Continuer quand même » le donne tout de suite.',
        'Après un examen blanc, « Revoir les fautes en cartes » et « Nouvel examen » sont juste sous la note, et les fautes sont rangées par chapitre.',
        'Pendant un examen blanc et sur une fiche, tu ne vois plus que la question, sans les onglets ; sur la fiche, les étapes 1, 2, 3… sont maintenant en dessous. En haut, sur une ligne : la flèche pour quitter, l’avancement et, dans un examen à temps limité, le temps qui reste. Tes réponses sont gardées : « Continuer l’examen » ou la ligne de la fiche t’y ramène. Le temps d’un examen, lui, continue.',
        'Dans la recherche, un résultat ouvre sa carte, et un bouton montre les résultats suivants.',
        'Une étape sans cartes à elle, une semaine de révision par exemple, sert maintenant à rattraper : « Aujourd’hui » répartit les nouvelles cartes des thèmes précédents jusqu’à l’étape suivante, et te dit combien il en faut par jour.',
        'Dans un cours qui a un programme et une date d’examen, les trois semaines d’avant l’examen font surtout revenir les cartes que tu risques d’oublier. Une journée chargée n’y compte plus comme un retard.',
        'Sans connexion, le compte dit calmement ce qui attend, au lieu d’afficher des erreurs.',
        '« Compte » est rangé autrement : ton nom et tes appareils, l’apparence et la langue, puis tes données et la déconnexion.',
        'Une adresse fausse le dit maintenant, et montre la page la plus proche. La page de confidentialité commence par son sommaire, et ramène d’un toucher à l’écran d’avant.',
        'Avant de rendre un examen blanc, tu vois toutes ses questions dans une liste, répondues ou à faire : touche une ligne pour y revenir.',
        'Dans certains cours sans programme, la fin d’une séance te propose des notions nouvelles, liées à une notion que tu tiens déjà bien : touche l’une d’elles pour l’apprendre tout de suite.',
      ],
    },
  },
  {
    numero: 12,
    comptesAvant: '2027-03-15',
    notice: '2027-01-01',
    lignes: {
      de: [
        'Vertippt? In «Heute», beim Anhören und bei den Karteikarten nimmt «Rückgängig» deine letzte Antwort zurück: Die Karte kommt wieder, die Antwort zählt nicht.',
      ],
      fr: [
        'Touché à côté ? Dans « Aujourd’hui », les cartes et l’écoute, « Annuler » reprend ta dernière réponse : la carte revient, et la réponse ne compte plus.',
      ],
    },
  },
  {
    numero: 13,
    comptesAvant: '2027-03-22',
    lignes: {
      de: [
        'Prüfung: Was du gerade tippst, geht nicht mehr verloren, wenn die Zeit abläuft oder die Seite neu lädt.',
        'Sind alle Karten deines Kapitels entdeckt, sagt es dir «Heute» und bietet das nächste an.',
        'Auf einem grossen Bildschirm siehst du alle Bereiche eines Kurses auf einmal.',
        'Der Link für ein anderes Gerät kommt auch als QR-Code, den du mit dessen Kamera scannst.',
        'Bei schlechtem Netz öffnet sich dein Kurs jetzt sofort, statt zu warten: Du lernst weiter, und deine Antworten gehen später raus.',
        'Auch nach vielen Monaten öffnet sich dein Kurs rasch, und du wechselst schneller von einem Bereich zum anderen.',
        'Lernst du auf zwei Geräten? Kommst du auf eines zurück, holt es deine Antworten vom anderen und fragt nicht noch einmal, was du dort schon gemacht hast.',
      ],
      fr: [
        'Examen : ce que tu es en train de taper ne se perd plus quand le temps finit ou que la page se recharge.',
        'Quand toutes les cartes de ton chapitre sont découvertes, « Aujourd’hui » le dit et te propose le suivant.',
        'Sur un grand écran, tu vois tous les onglets d’un cours d’un coup.',
        'Le lien pour un autre appareil vient aussi en code QR, à scanner avec son appareil photo.',
        'Avec un mauvais réseau, ton cours s’ouvre maintenant tout de suite, au lieu d’attendre : tu révises, et tes réponses partent plus tard.',
        'Même après des mois de révisions, ton cours s’ouvre vite, et tu passes plus vite d’un onglet à l’autre.',
        'Tu révises sur deux appareils ? Quand tu reviens sur l’un, il reprend tes réponses de l’autre et ne te repose plus ce que tu y as déjà fait.',
      ],
    },
  },
  {
    numero: 14,
    comptesAvant: '2027-03-23',
    lignes: {
      de: [
        '«Fortschritt» zeigt dir, wie viel du an der Prüfung ungefähr weisst, wenn du so weitermachst.',
        'Darunter siehst du, in welchen Wochen es eng wird, und kannst deine Zeit pro Tag gleich dort ändern.',
        'Ab und zu schlägt dir «Heute» am Ende einer Serie eine Probeprüfung vor.',
      ],
      fr: [
        '« Progrès » te montre à peu près ce que tu sauras à l’examen si tu continues ainsi.',
        'Juste dessous, tu vois les semaines où ce sera serré, et tu peux y changer ton temps par jour.',
        'De temps en temps, « Aujourd’hui » te propose un examen d’entraînement à la fin d’une série.',
      ],
    },
  },
  {
    numero: 15,
    comptesAvant: '2027-03-24',
    notice: '2027-01-02',
    lignes: {
      de: [
        'Für «Zeit pro Tag» kannst du jetzt auch 60, 75, 90 oder 120 Minuten wählen. Das ist ein Höchstwert: Ist weniger fällig, bist du früher fertig.',
        'Eine Prüfung ohne eine einzige Antwort zählt nicht mehr.',
        'Aus den Schemata kommen höchstens zehn neue Strukturen pro Tag in deine Wiederholungen.',
        '«Anhören» beginnt mit den Karten von heute; was du dort beurteilst, ist für heute erledigt.',
        'Eine schwierige Karte zeigt dir bei der Lösung die Karte daneben, mit der man sie leicht verwechselt.',
        'Wer dafür das Recht hat, ändert den Text einer Karte jetzt direkt in der App, für alle im Kurs. Mehr dazu unter «Datenschutz».',
      ],
      fr: [
        'Pour « Temps par jour », tu peux maintenant choisir aussi 60, 75, 90 ou 120 minutes. C’est un maximum : s’il y a moins à faire, tu finis plus tôt.',
        'Un examen rendu sans une seule réponse ne compte plus.',
        'Dix structures neuves au plus passent chaque jour des schémas à tes révisions.',
        '« Écouter » commence par les cartes du jour ; ce que tu y juges est fait pour aujourd’hui.',
        'Une carte difficile te montre, avec la réponse, celle qu’on confond avec elle, côte à côte.',
        'Les personnes qui en ont le droit modifient maintenant le texte d’une carte dans l’application, pour tout le cours. Le détail est dans « Confidentialité ».',
      ],
    },
  },
  {
    numero: 16,
    comptesAvant: '2027-03-25',
    notice: '2027-01-05',
    lignes: {
      de: [
        'Jede Woche schlägt dir «Heute» einmal einen Text mit bekannten Wörtern vor, statt neuer Karten. Mit «Jetzt nicht» lässt du ihn weg.',
        'Um die App zu verbessern, vergleichen wir von Monat zu Monat die Zahlen der ganzen Klasse, nie die einer einzelnen Person.',
        'In einem Sprachkurs hörst du jedes Wort, das du antippst, und die Antwort, sobald sie erscheint. Mit «Nachsprechen» hörst du dich selbst; deine Stimme bleibt auf dem Gerät.',
        'In einem Sprachkurs füllt «Heute» deine Zeit pro Tag: nach den Karten eine Regel, ein Dialog und eine Frage zum Sprechen, solange Zeit bleibt. Ist eine Regel gelernt, kommt sie mit neuen Sätzen wieder.',
        '«Datenschutz» sagt neu, was eine Übung auf Zeit und ein Grammatiksatz speichern.',
      ],
      fr: [
        '« Aujourd’hui » propose chaque semaine un texte aux mots connus, à la place de cartes neuves. « Pas maintenant » le retire.',
        'Pour améliorer l’application, nous comparons d’un mois à l’autre les chiffres de toute la classe, jamais ceux d’une seule personne.',
        'Dans un cours de langue, touche un mot pour l’entendre ; la réponse se dit dès qu’elle paraît. Avec « Dire », tu t’entends toi-même, et ta voix reste sur l’appareil.',
        'Dans un cours de langue, « Aujourd’hui » remplit ton temps par jour : après les cartes, une règle, un dialogue et une question à voix haute, tant qu’il reste du temps. Une règle apprise revient avec des phrases neuves.',
        '« Confidentialité » dit maintenant ce que gardent un exercice chronométré et une phrase de grammaire.',
      ],
    },
  },
  {
    numero: 17,
    comptesAvant: '2027-03-26',
    lignes: {
      de: [
        'Hast du eine Definition das letzte Mal nicht gewusst, schlägt dir die Karte vor, die Antwort zuerst laut zu sagen.',
      ],
      fr: [
        'Si tu as manqué une définition la dernière fois, sa carte te propose de dire d’abord la réponse à voix haute.',
      ],
    },
  },
];

/**
 * Le jour où chaque entrée a été écrite, par numéro (`AAAA-MM-JJ`) : celui sous lequel elle se relit
 * dans le compte (U5-D8). `comptesAvant` est un seuil à venir, pas la date d'une version. Les jours
 * sont rangés ici, hors de la liste : une entrée déjà publiée ne change plus, pas même d'un champ.
 * Une entrée neuve y ajoute le sien, ce qu'un test demande.
 */
export const ECRITE_LE: Readonly<Record<number, string>> = {
  1: '2026-12-24',
  2: '2026-12-25',
  3: '2026-12-26',
  4: '2026-12-26',
  5: '2026-12-26',
  6: '2026-12-26',
  7: '2026-12-27',
  8: '2026-12-27',
  9: '2026-12-28',
  10: '2026-12-28',
  11: '2026-12-28',
  12: '2026-12-28',
  13: '2026-12-30',
  14: '2026-12-31',
  15: '2027-01-01',
  16: '2027-01-01',
  17: '2027-01-02',
};

const PREFIXE = 'ancrage.nouveautes.';

/** Le plus grand numéro que l'appareil a montré à `personne` ; 0 sans marque lisible ni stockage. */
export function nouveauteVue(personne: string): number {
  try {
    const marque = Number(localStorage.getItem(`${PREFIXE}${personne}`));
    return Number.isInteger(marque) ? marque : 0;
  } catch {
    return 0;
  }
}

/** Marque toutes les nouveautés de cette version comme vues par `personne`, sur cet appareil. */
export function marquerLesNouveautesVues(personne: string): void {
  try {
    localStorage.setItem(`${PREFIXE}${personne}`, String(NOUVEAUTES.at(-1)?.numero ?? 0));
  } catch {
    // Pas de stockage : l'encart reviendra à la prochaine ouverture.
  }
}

/** Efface les marques de toutes les personnes ; avec `garder`, sauf celle de cette personne. */
export function effacerLesNouveautesVues(garder?: string): void {
  effacerClesDe(PREFIXE, (nom) => garder !== undefined && nom === `${PREFIXE}${garder}`);
}
