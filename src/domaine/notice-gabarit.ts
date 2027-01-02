/*
 * Le gabarit de la notice de confidentialité (ADR-0007 §3, ADR-0009, 1e-D15, S1-D7) : ce qu'ancrage
 * garde sur une personne, pourquoi, où, combien de temps, et comment exercer ses droits. Le texte
 * français fait foi ; l'allemand en est la traduction fidèle, au tutoiement, en orthographe suisse.
 * Les écrans qu'elle cite portent les libellés réels de `textes.ts` (1e-R1).
 *
 * Ce qui est propre à une instance (son responsable, ses tiers, ses pays, ses autorités) n'est pas
 * écrit ici : ce sont des trous `{cle}` (`CLES_DE_NOTICE`), que les valeurs du `notice.yaml` de son
 * contenu remplissent. Les durées qui restent écrites sont des constantes du code ou de la chaîne
 * de déploiement, que l'instance ne règle pas.
 *
 * Le texte est versionné avec le code : `NOTICE_VERSION` est la date de fusion de la PR qui le
 * change (1e-D15), ou le jour qui suit la version d'avant quand celle-ci porte déjà cette date :
 * une version ne recule jamais, et deux textes n'ont jamais la même. Collecter une donnée de plus,
 * changer de tiers ou de pays, ou écrire une donnée personnelle dans le journal de l'application
 * oblige à modifier le gabarit ou les valeurs, et à prévenir les personnes (ADR-0007 et ADR-0009,
 * « Difficile à changer »).
 *
 * Le client et la CLI de contenu l'importent tous deux : il ne dépend jamais du client (S1-D7).
 */
import { composerNotice, dateAffichee, type Notice, type ValeursDeNotice } from './notice.js';

/**
 * La version du gabarit, `AAAA-MM-JJ` : la date de fusion de la PR qui l'a changé, ou le jour
 * d'après si la version d'avant la porte déjà.
 */
export const NOTICE_VERSION = '2027-01-05';

/** Les langues de la notice, celles de l'interface. */
export type LangueDeNotice = keyof ValeursDeNotice['valeurs'];

/** La phrase qui clôt l'introduction : `AAAA-MM-JJ` y devient `JJ/MM/AAAA` ou `JJ.MM.AAAA`. */
const PHRASE_DE_VERSION: Record<LangueDeNotice, (date: string) => string> = {
  fr: (date) => `Version du ${date.split('-').reverse().join('/')}.`,
  de: (date) => `Version vom ${date.split('-').reverse().join('.')}.`,
};

const fr: Notice = {
  titre: 'Confidentialité',
  introduction:
    'ancrage est une application de révision. Cette page dit quelles données elle garde sur toi, pourquoi, où, combien de temps, et comment exercer tes droits.',
  sections: [
    {
      titre: 'Qui est responsable ?',
      paragraphes: ['{responsable}'],
    },
    {
      titre: 'Pourquoi ?',
      paragraphes: [
        'Pour te faire réviser tes cours : te reconnaître quand tu te connectes, n’ouvrir que les cours auxquels tu as droit, garder ta progression sur tous tes appareils, et corriger les erreurs que tu signales dans un cours. Rien d’autre : ni publicité, ni outil de mesure d’audience, ni revente. La base légale est l’exécution du service que tu demandes en créant ton compte (art. 6, par. 1, let. b du RGPD).',
        'Tes réponses servent aussi à des statistiques d’ensemble, pour régler l’application (par exemple le moment où une carte revient) et pour améliorer les cours. Le responsable voit ainsi combien de personnes révisent, quelles questions sont le plus souvent ratées, où en est la classe, ce qui sert dans l’application, et comment ces chiffres changent d’un mois à l’autre ; un nombre de une à quatre personnes lui est masqué.',
        'Pour proposer son aide, il voit aussi, pour chaque compte, sa dernière activité et s’il n’a encore donné aucune réponse. L’application ne lui montre ni tes notes, ni tes fautes, ni ton temps. Il ne suit ta progression que si tu es d’accord.',
      ],
    },
    {
      titre: 'Quelles données ?',
      liste: [
        'ton nom affiché (un pseudonyme suffit), la langue de l’interface et la date de création de ton compte ;',
        'pour chaque passkey : sa clé publique, son compteur, ses modes de connexion, le type d’appareil et ses dates ;',
        'pour chaque session : une empreinte de son jeton, le type d’appareil, la version de l’application et ses dates ;',
        'tes groupes et tes droits sur les cours ;',
        'si tu as le droit de modifier un cours, chaque correction que tu y fais : la carte, le texte d’avant et le nouveau, l’heure, et qu’elle est de toi ; si tu l’annules, elle est gardée avec l’heure de l’annulation ;',
        'si tu les indiques, le jour libre de ta semaine et les dates d’une pause, et quand tu les as choisis : ils servent à répartir tes révisions, et l’application n’en demande jamais la raison ;',
        'si tu les choisis dans le programme d’un cours, les objectifs que tu coches et le décalage de tes dates, et quand tu les as choisis : ils ne servent qu’à toi ;',
        'ton journal de réponses : pour chaque réponse, l’élément du cours, le résultat (juste ou faux ; pour un examen, les points, le nombre de questions, la note, la durée, le nombre de chapitres et, s’il porte sur un palier du programme, ce palier), la manière dont tu as répondu (carte retournée, carte écoutée, texte tapé, texte tapé puis compté juste par toi, choix parmi des propositions, tuiles assemblées, point touché, éléments associés ou classés, réponse montrée, bilan d’un texte, réponse à un pré-test, donnée avant d’avoir appris l’élément, qui ne compte pas dans ta progression, réponse donnée sur une fiche avant sa correction, jugée quand la correction arrive, qui n’y compte pas non plus : jamais ce que tu as répondu), le genre de la question quand elle va plus loin que la définition (un cas, une explication ou une situation neuve), pour une série de notes à lire, ta vitesse en notes justes par minute, jamais les notes elles-mêmes, pour une phrase de grammaire que l’application compose, la règle et la sorte de faute, jamais la phrase, l’heure, et un code tiré au hasard sur ton appareil, qui distingue tes appareils sans rien dire d’eux ; une réponse que tu annules y reste, suivie de son annulation et de l’heure, et ne compte plus.',
      ],
      paragraphes: [
        'Jamais : ton adresse e-mail, ton numéro de téléphone, ton vrai nom, la signature de ton navigateur (User-Agent), dont seul le type d’appareil est tiré, ni le texte que tu tapes en révisant. Ton adresse IP n’est jamais enregistrée : le serveur la garde seulement en mémoire, pour limiter les tentatives de connexion, et l’oublie au plus tard une minute après ta dernière tentative.',
        'Les données de la liste ci-dessus sont nécessaires au service : sans nom affiché ni passkey, aucun compte ne peut être créé ; sans tes réponses, aucune progression ne peut être gardée. Le jour libre, la pause, les objectifs cochés et le décalage sont facultatifs.',
        'Tu peux aussi signaler une erreur dans un cours (« Fehler melden » ou « Signaler une erreur », selon la langue du cours) ; rien ne t’y oblige. Le serveur garde alors l’élément du cours, le motif que tu as choisi dans une liste, le jour, et un code tiré au hasard pour ce seul signalement : ni ton nom, ni ton identifiant, ni aucun texte. Seul le responsable lit les signalements ; dans une petite classe, il peut toutefois deviner de qui l’un d’eux vient.',
        'Une correction que tu fais dans un cours se montre à tous ceux qui l’apprennent, sans dire de qui elle vient. Seul le responsable voit qui l’a faite ; il peut l’annuler, ou la reprendre dans le texte du cours, sans ton nom.',
      ],
    },
    {
      titre: 'Où sont-elles, et qui les voit ?',
      liste: [
        '{lieu_du_serveur}',
        '{tiers_tunnel}',
        '{tiers_sauvegardes}',
        '{transferts}',
        '{qui_ne_voit_pas}',
      ],
    },
    {
      titre: 'Combien de temps ?',
      liste: [
        'ton compte, ta progression et tes passkeys : jusqu’à ce que tu supprimes ton compte, ou que le responsable le supprime ;',
        'une session : 180 jours après sa dernière utilisation, puis elle est effacée ;',
        'un lien d’invitation ou de connexion : effacé peu après avoir servi ou expiré (une invitation expire après 7 jours, un lien de connexion après 24 heures) ;',
        'une correction que tu as faite dans un cours : aussi longtemps que le cours ; si ton compte est supprimé, le texte reste et ton nom s’en détache ;',
        'un signalement d’erreur : jusqu’à ce que le responsable l’ait traité, 180 jours au plus ;',
        'les sauvegardes : 30 jours sur le serveur, 90 jours {sauvegarde_distante}, tant que la sauvegarde de chaque nuit réussit (si elle échoue, les plus anciennes ne sont effacées qu’à la suivante qui réussit). Un compte supprimé y reste donc 90 jours environ. Si une sauvegarde devait être restaurée, les comptes supprimés depuis seraient effacés de nouveau : pour cela, l’identifiant aléatoire d’un compte supprimé et la date de sa suppression sont gardés 100 jours ; ils servent aussi à faire vider tes autres appareils (voir « Sur ton téléphone »). Seule exception : si la base du serveur elle-même était perdue ou illisible, cette liste le serait aussi, et le responsable effacerait de nouveau à la main les comptes qu’il sait supprimés ;',
        'les journaux techniques : celui de l’application ne contient aucune donnée personnelle ; celui de la liaison avec {tunnel} peut garder l’adresse d’une page demandée qui n’a pas atteint l’application (pendant un redémarrage, par exemple), mais, à notre connaissance, pas ton adresse IP. Les deux sont plafonnés en taille, pas en durée : les lignes les plus anciennes s’effacent quand le plafond est atteint. {tunnel} garde ses propres journaux, selon ses règles.',
      ],
    },
    {
      titre: 'Sur ton téléphone',
      paragraphes: [
        'Pour fonctionner hors ligne, l’application garde dans ton navigateur une copie de tes cours, de ta progression et des réponses pas encore envoyées. Tout est effacé à la déconnexion, sauf les réponses qui n’ont pas pu partir et le code tiré au hasard sur ton appareil, qui ne dit rien de toi. Reste aussi la marque qui dit de ne plus te proposer d’installer l’application sur cet appareil : elle ne dit rien de toi.',
        'Ce que tu remplis sur une fiche, avant sa correction ou avant de la rendre, reste sur ce téléphone seul : le serveur ne le reçoit jamais. Une fois la fiche rendue et sa correction arrivée, l’application en tire, pour chaque élément, une réponse juste ou fausse, qui entre dans ton journal, et efface ce que tu avais rempli ; seule la réponse à une question ouverte reste, jusqu’à ce que tu l’aies jugée toi-même. La déconnexion l’efface aussi.',
        'Après une série de notes à lire, les notes que tu as manquées restent sur ce téléphone seul, pour revenir plus souvent à la série suivante : le serveur ne les reçoit jamais. La déconnexion les efface.',
        'Une erreur que tu signales sans réseau attend sur ce téléphone et part dès que ce cours est ouvert avec du réseau ; si tu te déconnectes avant, elle est effacée.',
        'Quand tu supprimes ton compte, cet appareil est vidé lui aussi, réponses en attente comprises : seuls ce code et cette marque restent. Tes autres appareils se vident de même la prochaine fois qu’ils joignent le serveur, s’ils le font dans les 100 jours ; au-delà, ils gardent leur copie jusqu’à ce que tu t’y déconnectes. Il en va de même quand c’est le responsable qui supprime ton compte.',
        'Ta passkey est gardée par ton téléphone (par exemple dans le gestionnaire de mots de passe de Google), avec ton nom affiché. Quand ton compte est supprimé, l’application demande au navigateur de la retirer, sur chaque appareil qu’elle vide, mais tous les navigateurs ne le font pas : si elle y est encore, supprime-la toi-même dans ce gestionnaire.',
      ],
    },
    {
      titre: 'Tes droits',
      liste: [
        'voir et emporter tes données : « Compte » (en haut de l’écran), puis « Télécharger mes données » (un fichier JSON). Trois choses n’y sont pas : l’empreinte du jeton de chaque session, qui ne sert qu’à la sécurité, les erreurs que tu as signalées, gardées sans ton nom ni ton identifiant, et la progression d’un cours qui ne t’est plus ouvert, avec les corrections que tu y as faites. Elles restent gardées : écris au responsable pour les obtenir ;',
        'corriger ton nom affiché : « Compte » ;',
        'effacer ton compte : « Compte », puis « Supprimer mon compte ». L’effacement est immédiat et définitif ; les corrections que tu as faites dans un cours y restent, sans ton nom ; les erreurs que tu as signalées restent jusqu’à leur terme, car elles sont gardées sans ton nom ni ton identifiant ; tes autres appareils se vident à leur prochain contact avec le serveur (voir « Sur ton téléphone ») ;',
        'pour toute autre demande (une question, une limitation, une opposition), écris au responsable : il répond dans les {delai_reponse}.',
      ],
      paragraphes: [
        'Si tu estimes que tes droits ne sont pas respectés, tu peux te plaindre {autorites}.',
      ],
    },
  ],
};

const de: Notice = {
  titre: 'Datenschutz',
  introduction:
    'ancrage ist eine App zum Wiederholen deiner Kurse. Diese Seite sagt dir, welche Daten sie über dich speichert, wozu, wo, wie lange und wie du deine Rechte ausüben kannst.',
  sections: [
    {
      titre: 'Wer ist verantwortlich?',
      paragraphes: ['{responsable}'],
    },
    {
      titre: 'Wozu?',
      paragraphes: [
        'Damit du deine Kurse wiederholen kannst: um dich bei der Anmeldung zu erkennen, dir nur die Kurse zu öffnen, für die du berechtigt bist, deinen Lernfortschritt auf allen deinen Geräten zu behalten und die Fehler zu korrigieren, die du in einem Kurs meldest. Für nichts anderes: keine Werbung, kein Werkzeug zur Reichweitenmessung, kein Weiterverkauf. Die Rechtsgrundlage ist die Erbringung des Dienstes, den du mit der Erstellung deines Kontos verlangst (Art. 6 Abs. 1 lit. b DSGVO).',
        'Deine Antworten dienen auch Gesamtstatistiken, um die App einzustellen (zum Beispiel, wann eine Karte wiederkommt) und um die Kurse zu verbessern. Der Verantwortliche sieht so, wie viele Personen lernen, welche Fragen am häufigsten falsch beantwortet werden, wo die Klasse steht, was in der App genutzt wird und wie sich diese Zahlen von einem Monat zum nächsten ändern; eine Zahl von einer bis vier Personen bleibt ihm verborgen.',
        'Um Hilfe anzubieten, sieht er für jedes Konto auch die letzte Aktivität und ob es noch keine Antwort gegeben hat. Die App zeigt ihm weder deine Noten noch deine Fehler noch deine Lernzeit. Deinen Lernfortschritt verfolgt er nur, wenn du einverstanden bist.',
      ],
    },
    {
      titre: 'Welche Daten?',
      liste: [
        'dein Anzeigename (ein Pseudonym genügt), die Sprache der Oberfläche und das Erstellungsdatum deines Kontos;',
        'für jeden Passkey: sein öffentlicher Schlüssel, sein Zähler, seine Verbindungsarten, der Gerätetyp und wann er erstellt und zuletzt benutzt wurde;',
        'für jede Sitzung: ein Fingerabdruck ihres Tokens, der Gerätetyp, die Version der App und wann sie begonnen hat, zuletzt benutzt wurde und abläuft;',
        'deine Gruppen und deine Berechtigungen für die Kurse;',
        'falls du einen Kurs bearbeiten darfst, jede Änderung, die du darin machst: die Karte, der Text davor und der neue, die Uhrzeit und dass sie von dir ist; nimmst du sie zurück, bleibt sie mit der Uhrzeit der Rücknahme gespeichert;',
        'falls du sie angibst, dein freier Wochentag und die Daten einer Pause und wann du sie gewählt hast: Sie dienen dazu, dein Lernen zu verteilen, und die App fragt nie nach dem Grund;',
        'falls du sie im Lernplan eines Kurses wählst, die Ziele, die du abhakst, und die Verschiebung deiner Daten und wann du sie gewählt hast: Sie dienen nur dir;',
        'das Protokoll deiner Antworten: für jede Antwort das Element des Kurses, das Ergebnis (richtig oder falsch; bei einer Probeprüfung die Punkte, die Zahl der Fragen, die Note, die Dauer, die Zahl der Kapitel und, wenn sie ein Niveau im Lernplan prüft, dieses Niveau), die Art, wie du geantwortet hast (Karte umgedreht, Karte angehört, Text getippt, Text getippt und von dir als richtig gewertet, Auswahl unter Vorschlägen, Kacheln zusammengesetzt, angetippter Punkt, Elemente zugeordnet oder eingeordnet, gezeigte Antwort, Auswertung eines Textes, Antwort in einem Vortest, die du gibst, bevor du das Element gelernt hast, und die nicht zu deinem Lernfortschritt zählt, Antwort auf einem Arbeitsblatt vor der Korrektur, die beim Eintreffen der Korrektur bewertet wird und ebenfalls nicht dazu zählt: nie, was du geantwortet hast), die Art der Frage, wenn sie über die Definition hinausgeht (ein Fall, eine Erklärung oder eine neue Situation), bei einem Durchgang Notenlesen dein Tempo in richtigen Noten pro Minute, nie die Noten selbst, bei einem Grammatiksatz, den die App zusammensetzt, die Regel und die Art des Fehlers, nie der Satz, die Uhrzeit und ein auf deinem Gerät zufällig erzeugter Code, der deine Geräte unterscheidet, ohne etwas über sie zu verraten; eine Antwort, die du rückgängig machst, bleibt darin, gefolgt von ihrer Rücknahme und der Uhrzeit, und zählt nicht mehr.',
      ],
      paragraphes: [
        'Niemals: deine E-Mail-Adresse, deine Telefonnummer, dein echter Name, die Signatur deines Browsers (User-Agent), aus der nur der Gerätetyp abgeleitet wird, oder der Text, den du beim Lernen eintippst. Deine IP-Adresse wird nirgends aufgezeichnet: Der Server hält sie nur im Arbeitsspeicher, um Anmeldeversuche zu begrenzen, und vergisst sie spätestens eine Minute nach deinem letzten Anmeldeversuch.',
        'Die Daten der Liste oben sind für den Dienst nötig: Ohne Anzeigenamen und Passkey kann kein Konto erstellt werden; ohne deine Antworten kann kein Lernfortschritt gespeichert werden. Der freie Tag, die Pause, die abgehakten Ziele und die Verschiebung sind freiwillig.',
        'Du kannst auch einen Fehler in einem Kurs melden («Fehler melden» oder «Signaler une erreur», je nach Sprache des Kurses); du musst es nicht. Der Server speichert dann das Element des Kurses, den Grund, den du aus einer Liste gewählt hast, den Tag und einen zufällig erzeugten Code nur für diese Meldung: weder deinen Namen noch deine Kennung noch irgendeinen Text. Nur der Verantwortliche liest die Meldungen; in einer kleinen Klasse kann er allerdings erraten, von wem eine stammt.',
        'Eine Änderung, die du in einem Kurs machst, sehen alle, die ihn lernen, ohne dass dabei steht, von wem sie ist. Nur der Verantwortliche sieht, wer sie gemacht hat; er kann sie zurücknehmen oder in den Text des Kurses übernehmen, ohne deinen Namen.',
      ],
    },
    {
      titre: 'Wo sind sie und wer sieht sie?',
      liste: [
        '{lieu_du_serveur}',
        '{tiers_tunnel}',
        '{tiers_sauvegardes}',
        '{transferts}',
        '{qui_ne_voit_pas}',
      ],
    },
    {
      titre: 'Wie lange?',
      liste: [
        'dein Konto, dein Lernfortschritt und deine Passkeys: bis du dein Konto löschst oder der Verantwortliche es löscht;',
        'eine Sitzung: 180 Tage nach ihrer letzten Nutzung, dann wird sie gelöscht;',
        'ein Einladungs- oder Anmeldelink: kurz nach seiner Verwendung oder seinem Ablauf gelöscht (eine Einladung läuft nach 7 Tagen ab, ein Anmeldelink nach 24 Stunden);',
        'eine Änderung, die du in einem Kurs gemacht hast: so lange wie der Kurs; wird dein Konto gelöscht, bleibt der Text, und dein Name wird davon getrennt;',
        'die Meldung eines Fehlers: bis der Verantwortliche sie erledigt hat, höchstens 180 Tage;',
        'die Sicherungskopien: 30 Tage auf dem Server, 90 Tage {sauvegarde_distante}, solange die nächtliche Sicherung gelingt (schlägt sie fehl, werden die ältesten erst bei der nächsten gelungenen gelöscht). Ein gelöschtes Konto bleibt darin also etwa 90 Tage. Müsste eine Sicherungskopie wiederhergestellt werden, würden die seither gelöschten Konten wieder gelöscht: Dafür werden die zufällige Kennung eines gelöschten Kontos und das Datum seiner Löschung 100 Tage aufbewahrt; sie dienen auch dazu, deine anderen Geräte leeren zu lassen (siehe «Auf deinem Handy»). Einzige Ausnahme: Wäre die Datenbank des Servers selbst verloren oder unlesbar, wäre auch diese Liste verloren, und der Verantwortliche würde die Konten, von denen er weiss, dass sie gelöscht wurden, von Hand wieder löschen;',
        'die technischen Protokolle: Das Protokoll der App enthält keine Personendaten; das Protokoll der Verbindung mit {tunnel} kann die Adresse einer aufgerufenen Seite speichern, die nicht bis zur App gelangt ist (zum Beispiel während eines Neustarts), aber unseres Wissens nicht deine IP-Adresse. Beide sind in der Grösse begrenzt, nicht in der Dauer: Die ältesten Einträge werden gelöscht, wenn die Grenze erreicht ist. {tunnel} bewahrt seine eigenen Protokolle nach seinen eigenen Regeln auf.',
      ],
    },
    {
      titre: 'Auf deinem Handy',
      paragraphes: [
        'Damit die App auch offline funktioniert, speichert sie in deinem Browser eine Kopie deiner Kurse, deines Lernfortschritts und der noch nicht gesendeten Antworten. Beim Abmelden wird alles gelöscht, ausser den Antworten, die nicht gesendet werden konnten, und dem zufällig erzeugten Code deines Geräts, der nichts über dich verrät. Ebenfalls bleibt die Markierung, dass dir die Installation der App auf diesem Gerät nicht mehr vorgeschlagen wird: Sie verrät nichts über dich.',
        'Was du auf einem Arbeitsblatt vor der Korrektur oder vor dem Abgeben ausfüllst, bleibt nur auf diesem Handy: Der Server erhält es nie. Sobald das Arbeitsblatt abgegeben und die Korrektur da ist, macht die App daraus für jedes Element eine richtige oder falsche Antwort, die in dein Protokoll kommt, und löscht, was du ausgefüllt hattest; nur die Antwort auf eine offene Frage bleibt, bis du sie selbst bewertet hast. Auch das Abmelden löscht es.',
        'Nach einem Durchgang Notenlesen bleiben die Noten, die du verfehlt hast, nur auf diesem Handy, damit sie im nächsten Durchgang öfter kommen: Der Server erhält sie nie. Beim Abmelden werden sie gelöscht.',
        'Ein Fehler, den du ohne Netz meldest, wartet auf diesem Handy und wird gesendet, sobald dieser Kurs mit Netz geöffnet ist; meldest du dich vorher ab, wird die Meldung gelöscht.',
        'Wenn du dein Konto löschst, wird auch dieses Gerät geleert, samt den wartenden Antworten: Nur dieser Code und diese Markierung bleiben. Deine anderen Geräte leeren sich ebenso, sobald sie das nächste Mal den Server erreichen, sofern das innert 100 Tagen geschieht. Erreichen sie ihn erst später, behalten sie ihre Kopie, bis du dich dort abmeldest. Dasselbe gilt, wenn der Verantwortliche dein Konto löscht.',
        'Dein Passkey wird von deinem Handy aufbewahrt (zum Beispiel im Passwortmanager von Google), zusammen mit deinem Anzeigenamen. Wenn dein Konto gelöscht wird, bittet die App den Browser auf jedem Gerät, das sie leert, den Passkey zu entfernen, aber nicht jeder Browser tut das: Ist er noch da, lösche ihn selbst in diesem Passwortmanager.',
      ],
    },
    {
      titre: 'Deine Rechte',
      liste: [
        'deine Daten einsehen und mitnehmen: «Konto» (oben auf dem Bildschirm), dann «Meine Daten herunterladen» (eine JSON-Datei). Drei Dinge sind nicht darin: der Fingerabdruck des Tokens jeder Sitzung, der nur der Sicherheit dient, die Fehler, die du gemeldet hast und die ohne deinen Namen und deine Kennung gespeichert sind, und der Lernfortschritt eines Kurses, der für dich nicht mehr freigegeben ist, samt den Änderungen, die du darin gemacht hast. Sie bleiben aber gespeichert: Schreib dem Verantwortlichen, um sie zu erhalten;',
        'deinen Anzeigenamen berichtigen: «Konto»;',
        'dein Konto löschen: «Konto», dann «Mein Konto löschen». Die Löschung erfolgt sofort und endgültig; die Änderungen, die du in einem Kurs gemacht hast, bleiben darin, ohne deinen Namen; die Fehler, die du gemeldet hast, bleiben bis zum Ablauf ihrer Frist, weil sie ohne deinen Namen und deine Kennung gespeichert sind; deine anderen Geräte leeren sich, sobald sie das nächste Mal den Server erreichen (siehe «Auf deinem Handy»);',
        'für jedes andere Anliegen (eine Frage, eine Einschränkung, ein Widerspruch) schreib dem Verantwortlichen: Er antwortet innert {delai_reponse}.',
      ],
      paragraphes: [
        'Wenn du findest, dass deine Rechte nicht eingehalten werden, kannst du dich {autorites} beschweren.',
      ],
    },
  ],
};

/** Le gabarit dans chaque langue de l'interface. */
export const GABARIT_DE_NOTICE: Record<LangueDeNotice, Notice> = { de, fr };

/**
 * La notice affichée dans `langue` : le gabarit, rempli des valeurs de l'instance
 * (`composerNotice`), et son introduction close par la date affichée, la plus récente de
 * `NOTICE_VERSION` et de la date des valeurs (S1-D7).
 */
export function noticeComposee(langue: LangueDeNotice, notice: ValeursDeNotice): Notice {
  const composee = composerNotice(GABARIT_DE_NOTICE[langue], notice.valeurs[langue]);
  const date = dateAffichee(NOTICE_VERSION, notice.date);
  return {
    ...composee,
    introduction: `${composee.introduction} ${PHRASE_DE_VERSION[langue](date)}`,
  };
}
