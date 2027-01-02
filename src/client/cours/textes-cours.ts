/*
 * Les libellés de l'interface d'un cours, dans la langue du cours (décision 3) : les phrases
 * allemandes du prototype, mot pour mot, avec des repères `{nom}` pour les valeurs (`formater`), et
 * leur version française (lot I1, ancrage#111), avec les mêmes clés et les mêmes repères. Une
 * phrase française qui compte sans forme au singulier est tournée pour tenir à 0 comme à 1.
 *
 * Aucun texte de cours ici (invariant 3) : les titres, les descriptions et tout ce qui cite le
 * contenu viennent de l'API à l'exécution. C'est pourquoi les onglets des modules `morphologie`,
 * `texte-annote`, `exercices` et `examen` n'ont pas de libellé ici : ils prennent le titre de leur
 * module (décision 19).
 */
import { morceauxDePhrase } from '../../domaine/contenu/feuille.js';
import type { LangueApprise } from '../../domaine/contenu/modele.js';
import { jourAffiche } from '../../domaine/seances/semestre.js';

const de = {
  // Les onglets dont le libellé n'est pas le titre d'un module (H:199-208).
  onglet_heute: 'Heute',
  onglet_planning: 'Lernplan',
  onglet_apercu: 'Übersicht',
  onglet_cartes: 'Karteikarten',
  onglet_quiz: 'Quiz',
  onglet_schemas: 'Schemata',
  // Les fiches d'exercices des Units : un onglet pour toutes, pas un par module (F1-D1).
  onglet_feuilles: 'Arbeitsblätter',
  onglet_progression: 'Fortschritt',

  // Chercher un terme (M14), depuis l'en-tête du cours.
  recherche_ouvrir: 'Suchen',
  recherche_titre: 'Begriff suchen',
  recherche_champ: 'Begriff oder Bedeutung',
  recherche_consigne: 'Gib mindestens {n} Buchstaben ein. Gesucht wird in allen Karteikarten.',
  recherche_aucun: 'Keine Karte gefunden.',
  recherche_une: '1 Karte gefunden.',
  recherche_n: '{n} Karten gefunden.',
  recherche_reste: 'Noch {n} weitere. Tippe mehr Buchstaben, um die Suche einzugrenzen.',
  recherche_plus: '{n} weitere zeigen',

  // Un extrait de musique sur une carte (MU1). Le libellé de la portée ne dit aucune note.
  musique_portee: 'Notenbeispiel',
  musique_echec: 'Die Noten lassen sich nicht anzeigen.',
  musique_ecouter: 'Noten anhören',
  musique_option: 'Notenbeispiel {n}',
  serie_noms: 'C|D|E|F|G|A|H',
  serie_noms_diese: 'Cis|Dis|Eis|Fis|Gis|Ais|His',
  serie_noms_bemol: 'Ces|Des|Es|Fes|Ges|As|B',
  serie_consigne: '{secondes} Sekunden lang Noten benennen. Ziel: {seuil} richtige pro Minute.',
  serie_commencer: 'Starten',
  serie_note: 'Eine Note',
  serie_reste: 'Noch {n} s',
  serie_noms_titre: 'Wie heisst die Note?',
  serie_dite_juste: 'Richtig: {nom}',
  serie_dite_fausse: 'Das war {nom}',
  serie_quittee:
    'Der Durchgang wurde abgebrochen, weil die Seite verlassen wurde. Nichts wurde gezählt.',
  serie_vitesse: '{vitesse} richtige Noten pro Minute',
  serie_taux: '{taux} % richtig',
  serie_reussie: 'Ziel erreicht ({seuil} pro Minute).',
  serie_manquee:
    'Ziel noch nicht erreicht: {seuil} pro Minute, 90 % richtig. Die Karte kommt morgen wieder.',
  serie_ecart_plus: '{n} mehr als beim letzten Mal',
  serie_ecart_moins: '{n} weniger als beim letzten Mal',
  serie_ecart_egal: 'Wie beim letzten Mal',
  apercu_vitesses: 'Notenlesen',
  apercu_vitesse: 'zuletzt {derniere} pro Minute · Bestwert {meilleure}',

  // La séance à écouter (E1).
  // Entendre les mots et la réponse, et redire (LG3).
  mots_ouvrir: 'Wörter anhören',
  mots_titre: 'Wörter auf dieser Seite',
  mots_fermer: 'Schliessen',
  mots_indice: 'Tippe auf ein Wort, um es zu hören.',
  mots_aucun: 'Auf dieser Seite steht kein Wort mit einer Aufnahme.',
  entendre: 'Anhören',
  entendre_reglage: 'Antwort automatisch vorlesen',
  dire: 'Nachsprechen',
  dire_fini: 'Fertig',
  dire_parle: 'Jetzt sprechen …',
  dire_reecouter: 'Mich nochmals hören',
  dire_micro: 'Ohne Mikrofon geht es nicht. Erlaube es im Browser.',
  dire_rien: 'Die Aufnahme hat nicht geklappt. Versuche es nochmals.',
  ecoute_ouvrir: 'Anhören',
  ecoute_titre: 'Karten anhören',
  ecoute_erklaerung:
    'Du hörst Karten, die du schon gesehen hast: zuerst die fälligen. Nach jeder Frage bleibt Zeit zum Nachdenken, dann kommt die Antwort. Das geht auch mit gesperrtem Bildschirm.',
  ecoute_wie_lange: 'Wie lange?',
  ecoute_minuten: '{n} Minuten',
  ecoute_laden: 'Wird geladen … {n} %',
  ecoute_offline: 'Fertig geladen: Du brauchst kein Internet mehr.',
  ecoute_fehler: 'Das Laden hat nicht geklappt. Prüfe deine Internetverbindung.',
  ecoute_keine: 'Zu diesen Karten gibt es noch keine Aufnahmen.',
  ecoute_karte: 'Karte {i} von {n}',
  ecoute_tasten:
    'Die Tasten «weiter» und «zurück» gehen auch auf dem Sperrbildschirm und am Kopfhörer. Bei der Frage: weiter = Antwort hören, zurück = Frage nochmals. Nach der Antwort: weiter = gewusst, zurück = nicht gewusst. Drückst du nichts, zählt die Karte nicht.',
  ecoute_repeter: 'Frage nochmals',
  ecoute_reponse: 'Antwort hören',
  ecoute_beenden: 'Beenden',
  ecoute_zurueck: 'Zurück zu «Heute»',
  ecoute_fin: 'Fertig gehört!',
  ecoute_bilan: '{su} gewusst · {revoir} nicht gewusst',
  ecoute_nichts: 'Du hast keine Karte bewertet: Dein Fortschritt bleibt gleich.',
  ecoute_revoir: 'Diese Karten kommen wieder',
  // Répondre à voix haute (E2).
  voix_titre: 'Laut antworten',
  voix_erklaerung:
    'Nach dem Ton sagst du die Antwort laut. Die App hört zu, sagt dir mit einem Ton, ob es stimmt, und spielt die richtige Antwort. Deine Stimme bleibt auf diesem Gerät. Es kommen nur Karten mit einer kurzen Antwort auf Deutsch.',
  voix_laden: 'Spracherkennung laden ({n} MB)',
  voix_laedt: 'Spracherkennung wird geladen … {n} %',
  voix_fehler_laden:
    'Die Spracherkennung konnte nicht geladen werden. Versuche es im WLAN nochmals.',
  voix_an: 'Laut antworten (Test)',
  voix_loeschen: 'Spracherkennung löschen ({n} MB)',
  voix_quelle: 'Spracherkennung: FastConformer von NVIDIA,',
  voix_mikrofon: 'Ohne Mikrofon geht es nicht. Erlaube es im Browser, oder höre die Karten nur an.',
  voix_start: 'Die Spracherkennung startet nicht. Höre die Karten ohne sie an.',
  voix_keine:
    'Unter den Karten, die du schon gesehen hast, hat noch keine eine kurze Antwort zum Sagen.',
  voix_tasten:
    'Du musst nichts drücken: Nach der Antwort zählt, was die App verstanden hat. Mit «weiter» (gewusst) und «zurück» (nicht gewusst) korrigierst du sie, auch auf dem Sperrbildschirm und am Kopfhörer. Eine unsichere Antwort zählt nur, wenn du drückst.',
  voix_parle: 'Jetzt sprechen …',
  voix_juge: 'Einen Moment …',
  voix_juste: 'Verstanden: richtig. Stimmt das nicht? Tippe auf «Nicht gewusst».',
  voix_autre: 'Verstanden: nicht richtig. Stimmt das nicht? Tippe auf «Gewusst».',
  voix_doute: 'Nicht sicher verstanden: Hast du es gewusst?',
  voix_silence: 'Nichts gehört.',
  voix_bilan:
    'Laut geantwortet: {juges} bewertet, {doute} unsicher, {silence} nichts gehört. Eine Bewertung dauerte {s} s.',
  // Le crédit que demande la licence de la voix française (LG1-D7).
  ecoute_voix:
    'Französische Stimme: synthetisch, nach SIWIS (Honnet, Lazaridis, Garner, Yamagishi) und Hi-Fi TTS (Bakhturina, Lavrukhin, Ginsburg, Zhang),',

  // La séance du jour (M2) : ce qui est dû aujourd'hui, de tous les types, puis des cartes neuves.
  // L'accueil, tant que la personne n'a encore rien répondu dans ce cours (M13-D6).
  heute_willkommen:
    'Willkommen! Hier wartet jeden Tag eine kurze Runde: zuerst, was du wiederholen sollst, dann ein paar neue Karten. Du musst noch nichts wissen: Was du nicht weisst, kommt wieder.',
  heute_willkommen_plan:
    'Neue Karten kommen zuerst aus der aktuellen Etappe. Den ganzen Plan findest du unter «{plan}».',
  heute_compte: '{dues} fällig · {neues} neu',
  heute_progression: 'Heute: {faites} gemacht, noch {restantes}',
  heute_fin: 'Runde geschafft!',
  // Le premier coup, et non le retour : une carte manquée puis sue n'était pas sue (M16-D4).
  heute_resultat: '{justes} von {faites} auf Anhieb richtig.',
  heute_repris: '{n} beim zweiten Mal.',
  heute_neues_n: '{n} neue Karten kennengelernt.',
  heute_neues_1: '1 neue Karte kennengelernt.',
  heute_reste: 'Noch {n} fällig.',
  heute_reste_neues: 'Noch {n} neu für heute.',
  heute_manques: 'Das war noch nicht richtig',
  heute_encore: 'Nächste Runde',
  heute_historique:
    'Deine bisherigen Antworten werden geladen. Gleich siehst du, was heute dran ist.',
  heute_rien: 'Heute ist nichts fällig.',
  heute_fertig: 'Für heute ist alles erledigt. Bis morgen!',
  heute_programme_a_venir: 'Der «{plan}» beginnt am {datum}.',
  heute_chapitre_fini: 'Alle Karten aus «{fini}» sind entdeckt. Als Nächstes: «{suivant}».',
  heute_chapitre_suivant: 'Weiter mit diesem Kapitel',
  heute_rien_suite: 'In den anderen Bereichen kannst du frei üben.',
  heute_vers_apercu: 'Zur Übersicht',
  heute_suite_fiche: 'Noch auszufüllen: {titre}',
  heute_vers_feuilles: 'Zu den Arbeitsblättern',
  heute_suite_plan: 'Im «{plan}» steht, was als Nächstes kommt.',
  heute_vers_plan: 'Zum Lernplan',
  invitation_etape:
    '«{etape}»: ein guter Moment für eine Probeprüfung über alles, was bisher dran war.',
  invitation_examen: 'Ein guter Moment für eine Probeprüfung über alles, was bisher dran war.',
  invitation_vers_examen: 'Zur Probeprüfung',
  invitation_pas_maintenant: 'Jetzt nicht',
  texte_propose:
    'Ein Text zum Lesen: «{titre}», etwa {min} Min. Dafür warten {n} neue Karten etwas länger.',
  texte_lire: 'Text lesen',
  // Les étapes de la journée, dans un cours de langue (LG5).
  etapes_annonce: 'Danach: {etapes}.',
  etapes_annonce_min: 'Alles zusammen etwa {min} Min.',
  etape_regle: 'die Regel der Woche',
  etape_dialogue: 'ein Dialog',
  etape_parler: 'etwas zum Sprechen',
  etape_regle_proposee: 'Die Regel der Woche (Fragen: {n}, etwa {min} Min.)',
  etape_regle_ouvrir: 'Regel üben',
  etape_regle_reste: 'Regel der Woche · {faites} gemacht · noch {restantes}',
  etape_regle_lue: 'Zu den Fragen',
  etape_dialogue_propose: 'Ein Dialog zum Hören: «{titre}» (etwa {min} Min.)',
  etape_dialogue_ouvrir: 'Dialog hören',
  etape_revision: 'eine Regel zum Wiederholen',
  etape_revision_proposee: 'Zum Wiederholen: {regle} (neue Sätze: {n}, etwa {min} Min.)',
  etape_revision_ouvrir: 'Regel wiederholen',
  etape_phrases_reste: '{regle} · {faites} gemacht · noch {restantes}',
  etape_bilan: 'ein Fehler, der wiederkommt',
  etape_bilan_proposee:
    'Diese Woche kommt ein Fehler wieder: {faute} (neue Sätze: {n}, etwa {min} Min.)',
  etape_bilan_ouvrir: 'Daran üben',
  etape_parler_proposee: 'Etwas laut sagen (etwa {min} Min.)',
  etape_parler_ouvrir: 'Sprechen',
  etape_parler_titre: 'Laut sprechen',
  etape_parler_consigne: 'Sag deine Antwort laut. Vergleiche sie dann mit dem Beispiel.',
  etape_parler_dire: 'Mich aufnehmen',
  etape_passer: 'Überspringen',
  etapes_finies: 'Du hast noch etwa {min} Min., aber diese Woche bringt heute nichts Neues mehr.',
  heute_arreter: 'Für heute aufhören',
  heute_arreter_suite: 'Der Rest kommt beim nächsten Mal wieder.',
  heute_arretee: 'Für heute beendet.',
  heute_laisses_n: 'Die übrigen {n} kommen beim nächsten Mal wieder.',
  heute_laisses_1: 'Eine ist noch offen, sie kommt beim nächsten Mal wieder.',
  heute_rebelles: 'Schwierige Begriffe ansehen ({n})',
  rebelle_marque: 'schwierig',
  aide_titre: 'Merkhilfe',
  aide_confusion: 'Nicht verwechseln mit:',
  aide_jumelles: 'Zwei Karten, die man leicht verwechselt:',
  explication_titre: 'Erklärung',
  heute_retourner: 'Lieber umdrehen',
  heute_saisir: 'Lieber eintippen',
  heute_revisions: '{n} zum Auffrischen',
  heute_revision:
    '«{etape}»: Dazu kommen Fragen aus allen bisherigen Etappen, gemischt. ' +
    'So behältst du das Gelernte länger.',
  heute_examen_n: 'Noch {n} Tage bis zur Prüfung',
  heute_examen_1: 'Noch 1 Tag bis zur Prüfung',
  heute_examen_0: 'Heute ist die Prüfung',

  // La portion du jour et ce qui vient (M20).
  heute_portion:
    'Es hat sich etwas angestaut. Heute reicht diese Portion, der Rest ({n}) kommt später.',
  heute_portion_tage_1: 'Morgen ist voraussichtlich alles aufgeholt.',
  heute_portion_tage_n: 'In etwa {n} Tagen ist alles aufgeholt.',
  heute_portion_pause: 'Bis dahin kommen keine neuen Karten.',
  heute_portion_keine: 'Heute kommen keine neuen Karten dazu.',
  // Un jour chargé sans retard : le temps choisi, ou les cartes de l'étape, prennent la place (M25).
  heute_portion_zeit:
    'In {min} Min. hat heute nicht alles Platz. Diese Portion reicht, der Rest ({n}) kommt später.',
  heute_portion_voll:
    'Heute ist mehr dran als sonst. Diese Portion reicht, der Rest ({n}) kommt später.',
  // Dans les trois semaines d'avant l'examen, une raison à elle, puis le reste (M25-D10).
  heute_portion_pruefung: 'Jetzt wiederholst du für die Prüfung. Diese Portion reicht für heute.',
  heute_portion_neues: 'Neue Karten aus «{etape}» sind trotzdem dabei.',
  heute_portion_fertig: 'Deine Portion für heute ist geschafft. Bis morgen!',
  heute_portion_rest: 'Der Rest ({n}) kommt in den nächsten Tagen.',
  heute_portion_rest_warten: 'Der Rest ({n}) kann warten.',
  heute_portion_weiter: 'Trotzdem weitermachen',

  // La petite journée, le but et le temps par jour (M22).
  heute_courte: 'Heute wenig Zeit: nur {n} Karten',
  heute_courte_ja: 'Heute reicht eine kurze Runde. Der Rest verteilt sich auf die nächsten Tage.',
  // La veille et le jour de l'examen, il n'y a plus de jours suivants (M25-D10).
  heute_courte_ja_warten: 'Heute reicht eine kurze Runde. Der Rest kann warten.',
  heute_courte_non: 'Doch alles für heute',
  rythme_titre: 'Ziel und Zeit pro Tag',
  rythme_titre_temps: 'Zeit pro Tag',
  rythme_but: 'Dein Ziel',
  rythme_but_cours: 'Bei jedem Kurstag auf dem Stand sein',
  rythme_but_rattrapage: 'Auch Früheres aufholen',
  rythme_temps: 'Höchstens pro Tag',
  rythme_temps_a_remplir: 'Deine Zeit pro Tag',
  rythme_habitude: 'Wie gewohnt',
  rythme_minutes: '{n} Min.',
  rythme_jour: 'Mit dieser Wahl heute: {neues} neu, {dues} zum Wiederholen, etwa {min} Min.',
  rythme_jour_rien: 'Mit dieser Wahl kommt heute nichts mehr dazu.',
  rythme_plafond: 'In {min} Min. haben etwa {n} Karten Platz: Mehr Neues kommt heute nicht.',
  rythme_estimation: 'Geschätzt mit {s} Sekunden pro Antwort, bis dein Tempo bekannt ist.',
  rythme_revisions: 'Was fällig ist, kommt immer. Die Zeit begrenzt nur die neuen Karten.',
  // Là où le temps choisi borne toute la journée (M25-D5).
  rythme_revisions_tout:
    'Die Zeit gilt für alles zusammen. Was heute keinen Platz hat, bleibt fällig und kommt später.',
  rythme_a_cote: 'Noch neu aus anderen Themen: {n}. Mit dem Ziel «{but}» kommen sie dazu.',
  vient_titre: 'Die nächsten 7 Tage',
  vient_demain: 'Morgen: etwa {dues} zum Wiederholen und {neues} neu.',
  vient_demain_rien: 'Morgen ist noch nichts geplant.',
  vient_minutes: 'Das dauert etwa {n} Min.',
  vient_jour: '{jour}: {dues} zum Wiederholen, {neues} neu',
  vient_dues: 'zum Wiederholen',
  vient_neuves: 'neu',
  vient_bouge: 'Das ist eine Vorschau: Sie ändert sich mit deinen Antworten.',
  vient_effort_n:
    'Mit {n} neuen Karten pro Tag hast du «{etape}» vor dem {datum} ganz gesehen. Noch nicht gesehen: {reste}.',
  vient_effort_1:
    'Mit 1 neuen Karte pro Tag hast du «{etape}» vor dem {datum} ganz gesehen. Noch nicht gesehen: {reste}.',
  vient_effort_fait: 'Du hast alle Karten von «{etape}» gesehen.',
  vient_rattrapage_n:
    '«{etape}» hat keine eigenen Karten: Zeit, Früheres aufzuholen. Mit {n} neuen Karten pro Tag hast du vor dem {datum} alles Bisherige gesehen. Noch nicht gesehen: {reste}.',
  vient_rattrapage_1:
    '«{etape}» hat keine eigenen Karten: Zeit, Früheres aufzuholen. Mit 1 neuen Karte pro Tag hast du vor dem {datum} alles Bisherige gesehen. Noch nicht gesehen: {reste}.',
  vient_manquent: 'Mit {min} Min. pro Tag fehlen dir dann voraussichtlich noch etwa {n}.',
  vient_manquent_habitude:
    'Wenn du wie gewohnt lernst, fehlen dir dann voraussichtlich noch etwa {n}.',

  // Le jour libre et la pause (M24).
  absence_titre: 'Freier Tag und Pause',
  absence_jour: 'Fester freier Tag',
  absence_jour_aucun: 'Keiner',
  absence_pause: 'Pause',
  absence_pause_du: 'Erster Tag',
  absence_pause_au: 'Letzter Tag',
  absence_pause_poser: 'Pause eintragen',
  absence_pause_max: 'Eine Pause dauert höchstens {n} Tage.',
  absence_pause_dite: 'Pause vom {du} bis {au}.',
  absence_pause_arreter: 'Pause beenden',
  absence_pause_annuler: 'Pause streichen',
  absence_effet:
    'An diesen Tagen kommt nichts Neues, und deine Tage in Folge bleiben erhalten. Die neuen Karten verteilen sich auf die anderen Tage.',
  heute_libre: 'Heute hast du frei. Wiederholen kannst du trotzdem.',
  heute_pause: 'Du hast Pause bis {datum}. Wiederholen kannst du trotzdem.',
  vient_demain_libre: 'Morgen hast du frei.',
  vient_jour_libre: '{jour}: frei',

  // Voir venir l'examen (M27), dans « Fortschritt ».
  projection_titre: 'Bis zur Prüfung am {datum}',
  projection_trop_tot:
    'Nach {n} beantworteten Fragen siehst du hier, was du an der Prüfung wissen wirst. Noch {reste}.',
  projection_calcul: 'Die Schätzung wird berechnet …',
  projection_phrase:
    'Wenn du so weitermachst, weisst du an der Prüfung ungefähr {n} % der Fragen auf den Karten. Heute sind es {heute} %.',
  projection_toutes: 'Alle Karten',
  projection_part: '{titre}: heute {heute} %, an der Prüfung {n} %',
  projection_heute: 'heute gewusst',
  projection_examen: 'an der Prüfung',
  projection_pas_vues_1: '1 neue Karte kommt so bis zur Prüfung nicht mehr dran.',
  projection_pas_vues_n: '{n} neue Karten kommen so bis zur Prüfung nicht mehr dran.',
  projection_reserve:
    'Das ist eine Schätzung, keine Note. Schemata und Aufgaben zählen hier nicht mit.',
  charge_titre: 'Was die Wochen verlangen',
  charge_temps: 'Deine Zeit: {n} Min. pro Tag.',
  charge_habitude: 'Deine gewohnte Zeit: etwa {n} Min. pro Tag.',
  charge_elements: 'Dein Tag: etwa {n} Karten.',
  charge_place: 'Jede Woche hat darin Platz.',
  charge_toutes: 'Jede Woche verlangt mehr.',
  charge_nombre: 'Eng wird es in {n} von {total} Wochen.',
  // Sans point : chaque date finit par le sien.
  charge_eng: 'Eng wird es {zeiten}',
  charge_du_au: 'vom {du} bis {au}',
  charge_des: 'ab dem {du}',
  charge_semaine: 'Woche ab {datum}: etwa {n} Min. pro Tag',
  charge_semaine_elements: 'Woche ab {datum}: etwa {n} Karten pro Tag',
  charge_tient: 'hat Platz',
  charge_en_plus: 'mehr als deine Zeit',

  // Le Lernplan (M4, C-D7) : l'état de chaque étape, son jour, son avancement et son retard.
  planning_a_venir: 'Kommt noch',
  planning_ouverte: 'Freigeschaltet',
  planning_sure: 'Sicher',
  planning_jetzt: 'Jetzt',
  planning_revision: 'Wiederholung',
  planning_ab: 'ab {datum}',
  planning_sicher: '{sures}/{total} sicher',
  planning_retard_1: '1 neue Karte zum Nachholen',
  planning_retard_n: '{n} neue Karten zum Nachholen',
  planning_avant: 'Vor deinem Start: kommt nach und nach in «{heute}»',
  planning_avant_cours: 'Vor deinem Start: kommt in «{heute}», sobald du auch Früheres aufholst',
  planning_lernen: 'Lernen: {etape}',
  // Les paliers et les objectifs (M26) : l'avancement d'un palier, et le nom de ses cases.
  planning_palier_etapes: 'Etappen offen: {n}/{total}',
  planning_palier_ziele: 'Ziele erreicht: {n}/{total}',
  planning_ziele: 'Das kann ich: {etape}',
  // L'examen d'un palier (M26-D13 à M26-D17).
  palier_annonce_1: 'Morgen: Prüfung «{palier}»',
  palier_annonce_n: 'In {n} Tagen: Prüfung «{palier}»',
  palier_zur_pruefung: 'Zur Prüfung «{palier}»',
  palier_examen_ab: 'Prüfung ab {datum}',
  palier_examen_ouvert: 'Prüfung offen',
  palier_examen_a_repasser: 'Prüfung noch nicht geschafft',
  palier_examen_valide: 'Prüfung geschafft',
  palier_reglages: 'Fragen: {n} · {minutes} Min. · geschafft ab {pourcent} %',
  palier_freie: 'Lieber eine freie Probeprüfung',
  palier_valide: 'geschafft',
  palier_deja_valide: 'schon einmal geschafft',
  palier_pas_valide: 'noch nicht geschafft',
  palier_a_revoir: 'Nochmal ansehen: {chapitres}',
  palier_nochmal: 'Prüfung wiederholen',
  // Le retour en haut de la page, sur l'étape en cours d'un plan ouvert défilé (U2-D9).
  planning_nach_oben: 'Nach oben',
  // Décaler le programme (M26) : le geste, ce qu'il change, et le retour.
  decalage_titre: 'Plan verschieben',
  decalage_effet: 'Was noch kommt, rückt nach hinten. Was schon offen ist, bleibt offen.',
  decalage_examen_fixe: 'Der Tag deiner Abschlussprüfung ändert sich nicht.',
  decalage_choisir: '– wählen –',
  decalage_fait: 'Dein Plan ist geändert.',
  decalage_combien: 'Verschieben um',
  decalage_semaine_1: '1 Woche',
  decalage_semaines_n: '{n} Wochen',
  decalage_etape: 'Letzte Etappe: ab {neu} statt ab {alt}',
  decalage_examen: 'Letzte Prüfung eines Niveaus: ab {neu} statt ab {alt}',
  decalage_apres_examen:
    'Achtung: Ein Teil des Plans kommt dann erst nach der Abschlussprüfung am {datum}.',
  decalage_ouverte_1: '1 Etappe öffnet sich dann sofort.',
  decalage_ouvertes_n: '{n} Etappen öffnen sich dann sofort.',
  decalage_decaler: 'Verschieben',
  decalage_dernier: 'Verschoben am {datum}: {wochen}',
  decalage_revenir: 'Rückgängig machen',

  // Le pré-test d'une étape, de un à trois jours avant son ouverture (M4, B-D15). Une erreur n'y
  // est pas une faute : aucun compte de justes.
  heute_pretest_angebot: 'Bald beginnt «{etape}». Ein kurzer Vortest, bevor du die Karten lernst?',
  heute_pretest_warum:
    'Wer vor dem Lernen rät, merkt sich danach mehr – auch falsch geratene Antworten helfen dabei und zählen nicht als Fehler.',
  heute_pretest_starten: 'Vortest starten',
  heute_pretest_frage: 'Vortest · Frage {i} von {n}',
  heute_pretest_danach: 'Jetzt kennst du die Antwort.',
  heute_pretest_fin: 'Vortest geschafft!',
  heute_pretest_fertig: 'Die Karten lernst du, sobald «{etape}» beginnt.',
  heute_pretest_zurueck: 'Zur Tagesrunde',
  heute_pretest_richtig: 'richtige Antwort',

  // L'état de la synchronisation, en tête du cours (H:197, H:1595-1605).
  synchro_en_cours: 'Speichere …',
  synchro_a_jour: 'Gespeichert in deinem Konto',
  synchro_une_en_attente: '1 Antwort wartet auf Verbindung',
  synchro_une_a_reconnecter: '1 Antwort wartet auf deine Anmeldung',
  synchro_a_reconnecter: '{n} Antworten warten auf deine Anmeldung',
  synchro_en_attente: '{n} Antworten warten auf Verbindung',
  // Le stockage de l'appareil (IndexedDB) ne s'ouvre pas : rien n'est gardé ici (pas dans le
  // prototype, dont le stockage ne pouvait pas manquer ainsi).
  synchro_stockage_indisponible: 'Speicher nicht verfügbar',

  // Le stockage de l'appareil a refusé une réponse (pas dans le prototype : son enregistrement ne
  // pouvait pas échouer ainsi).
  erreur_enregistrement: 'Antwort konnte nicht gespeichert werden.',

  // L'onglet dont l'affichage a échoué, sous le filet de `CoursOuvert` (1e-D13) : pas dans le
  // prototype, qui n'avait pas ce filet.
  onglet_en_erreur: 'Dieser Bereich konnte nicht angezeigt werden.',
  recharger: 'Neu laden',

  // Les deux sens d'une carte (H:1701).
  sens_direct: 'Begriff → Bedeutung',
  sens_inverse: 'Bedeutung → Begriff',

  // Übersicht (H:1712-1739).
  apercu_sures: 'Fragen sicher gewusst',
  // La tuile de l'étape en cours, sous son titre : le compte de ses chapitres (U2-D7).
  apercu_sures_etape: 'Fragen dieser Etappe sicher gewusst',
  apercu_dues: 'heute zu wiederholen',
  apercu_mots: 'Wörter zerlegt / gebildet',
  apercu_derniere_note: 'letzte Prüfungsnote',
  apercu_aucun_examen: 'noch keine Probeprüfung',
  apercu_deux_sens: 'Jede Karte wird in beide Richtungen abgefragt: {direct} und {inverse}.',
  apercu_serie: '{serie} Tage in Folge gelernt · {aujourdhui} Antworten heute.',
  apercu_serie_1: '1 Tag in Folge gelernt · {aujourdhui} Antworten heute.',
  apercu_chapitres: 'Kapitel',
  apercu_chapitre: '{sures}/{total} sicher · {dues} fällig · {neues} neu',
  apercu_lernen: 'Lernen',
  apercu_legende_neu: 'neu / Fach 1',
  apercu_legende_fach: 'Fach {n}',
  apercu_legende_sicher: 'Fach {n} · sicher',
  apercu_weitere: 'Weitere Übungen',
  division_uebungen: 'Übungen',
  liste_autres: 'Weitere',
  apercu_unit: 'Unit {n}',
  apercu_ueben: 'Üben',
  // La ligne des fiches (F1-D12), pas dans le prototype : le singulier pour une seule.
  apercu_feuille_une: '1 Arbeitsblatt',
  apercu_feuilles: '{n} Arbeitsblätter',

  // Les choix communs aux cartes et au quiz (H:1701-1705).
  choix_chapitre: 'Kapitel',
  choix_sens: 'Richtung',
  choix_tous_chapitres: 'Alle Kapitel',
  choix_sens_mixte: 'Gemischt',
  carte_chapitre: 'Kap. {n}',

  // Karteikarten (H:1742-1818).
  cartes_saisie: 'Begriffe eintippen',
  cartes_progression: '{faites} beantwortet · {restantes} übrig',
  annuler: 'Rückgängig',
  annuler_nom: 'Letzte Antwort rückgängig machen',
  cartes_de_l_examen: 'Fehler aus der Prüfung',
  cartes_retourner: 'Karte umdrehen',
  cartes_indice: 'Antwort überlegen, dann tippen zum Umdrehen',
  // Une définition manquée la dernière fois (M33) : la première partie ressort.
  cartes_dire_d_abord: 'Sag die Antwort zuerst laut',
  cartes_dire_d_abord_suite: ', dann tippen zum Umdrehen',
  cartes_pas_su: 'Nicht gewusst',
  cartes_su: 'Gewusst',
  cartes_touches: 'Leertaste = umdrehen · 1 = nicht gewusst · 2 = gewusst',
  cartes_boite: 'Fach {n}',
  cartes_neuve: 'neue Karte',
  cartes_saisie_etiquette: 'Fachbegriff eintippen',
  cartes_saisie_modele: 'Fachbegriff …',
  cartes_verifier: 'Prüfen',
  cartes_saisie_indice: 'Weisst du es nicht? Leer lassen und «Prüfen».',
  cartes_juste: 'Richtig!',
  cartes_presque: 'Fast – achte auf die Schreibweise',
  cartes_frappe: 'Richtig – achte auf die Schreibweise',
  cartes_fausse: 'Leider falsch',
  cartes_autre: 'Leider falsch – das ist die Antwort einer anderen Karte',
  // Le mot en cause d'une phrase tapée (LG1-D6).
  cartes_mot_attendu: 'Achte auf dieses Wort: {mot}',
  cartes_mot_en_trop: 'Ein Wort zu viel: {mot}',
  cartes_aussi_juste: 'Meine Antwort war auch richtig',
  cartes_suivante: 'Weiter',
  cartes_touches_saisie: 'Enter = prüfen / weiter',
  cartes_serie_finie: 'Runde geschafft',
  cartes_rien_a_reviser: 'Für heute ist hier alles wiederholt',
  cartes_resultat: '{justes} von {faites} richtig.',
  cartes_retour_des_dues: 'Fällige Karten kommen an den nächsten Tagen automatisch wieder.',
  cartes_plus: 'Weitere neue Karten',
  cartes_vers_quiz: 'Zum Quiz',

  // Quiz (H:1836-1851).
  quiz_resultat: '{justes} / {faites} richtig',
  quiz_suivante: 'Nächste Frage',
  quiz_touches: 'Tastatur: 1–4 wählen · Enter = weiter',
  // Le prototype n'a pas cet état : un choix sans carte y faisait planter le quiz.
  quiz_vide: 'Keine Fragen in dieser Auswahl',
  quiz_feuilles_zu:
    'Fülle zuerst ein Arbeitsblatt aus und gib es ab. Danach kommen seine Fragen auch hier.',

  // Ce que se partagent les exercices annexes (H:1873-2197).
  choix_exercice: 'Übung',
  choix_melange: 'Gemischt',
  serie_resultat: '{justes} / {faites} richtig',
  verdict_juste: 'Richtig!',
  verdict_fausse: 'Leider falsch',
  // Dits aux seuls lecteurs d'écran (L1-D5) : l'écran le montre par une couleur ou un mot barré.
  verdict_deine_antwort: 'Deine Antwort:',
  verdict_richtige_antwort: 'Richtige Antwort:',
  suivante: 'Weiter',
  pruefen: 'Prüfen',
  // Le prototype n'a pas cet état : un tirage sans élément y faisait planter l'onglet.
  onglet_vide: 'Keine Aufgaben in dieser Auswahl',

  // Wortbaukasten (H:1862-1928).
  mots_choix_zerlegen: 'Wörter zerlegen',
  mots_choix_bilden: 'Wörter bilden',
  mots_geschafft: '{n} von {total} Wörtern geschafft',
  mots_zerlegen_partie: 'Wort zerlegen · Teil {n} von {total}',
  mots_was_bedeutet: 'Was bedeutet {forme} ({categorie})?',
  mots_prefixe: 'Präfix',
  mots_radical: 'Wortstamm',
  mots_suffixe: 'Suffix',
  mots_naechstes: 'Nächstes Wort',
  mots_bilden: 'Wort bilden',
  mots_indice_tuiles: 'Bausteine in der richtigen Reihenfolge antippen',
  mots_nicht_ganz: 'Nicht ganz',
  mots_retirer: 'Letzten entfernen',
  mots_touches: 'Zerlegen: 1–4 wählen · Enter = weiter',

  // Schemata (H:2072-2110).
  schemas_choix: 'Schema',
  schemas_benennen: 'Benennen',
  schemas_zeigen: 'Zeigen',
  schemas_lernansicht: 'Lernansicht',
  schemas_gekonnt: '{n} von {total} Strukturen gekonnt',
  // Les points neufs du jour, puis ceux qui attendent leur tour (M31-D3).
  schemas_heute_neu: 'Heute neu in deinen Wiederholungen: {n} von höchstens {max} Strukturen.',
  schemas_spaeter: '{n} weitere kommen in den nächsten Tagen dazu.',
  schemas_spaeter_1: 'Eine weitere kommt in den nächsten Tagen dazu.',
  schemas_nummer: 'Nummer {n}',
  schemas_wie_heisst: 'Wie heisst {nummer}?',
  schemas_tippe_auf: 'Tippe auf: {terme}',

  // Les textes annotés (H:2113-2170) : le nom du module vient du contenu (P1-D5).
  textes_geschafft: '{module}: {n} von {total} geschafft',
  textes_anleitung: 'Erst die markierten Begriffe übersetzen, dann Fragen zum Inhalt beantworten.',
  textes_anleitung_son:
    'Hör zuerst zu und beantworte die Fragen, ohne den Text zu sehen. Danach übersetzt du die markierten Wörter.',
  textes_ecouter: 'Text anhören',
  textes_son: 'Der Text zum Anhören',
  textes_montrer: 'Text anzeigen',
  textes_voix:
    'Zweite deutsche Stimme: synthetisch, nach Kerstin und Hi-Fi TTS (Bakhturina, Lavrukhin, Ginsburg, Zhang),',
  textes_begriff: 'Begriff {n} von {total}: Was bedeutet {forme}?',
  textes_frage: 'Frage {n} von {total}: {frage}',
  textes_alles_richtig: 'Alles richtig!',
  textes_abgeschlossen: 'Text abgeschlossen',
  textes_bilan:
    '{termes_justes} von {termes} Begriffen richtig übersetzt · {questions_justes} von {questions} Inhaltsfragen richtig.',
  textes_naechster: 'Nächster Text',
  textes_nochmals: 'Nochmals',

  // Grammatik (H:2173-2197).
  exercices_gekonnt: '{n} von {total} Aufgaben gekonnt',
  exercices_antwort: 'Antwort',
  exercices_antwort_modele: 'Antwort …',
  exercices_hinweis: 'Hier zählt die genaue Schreibweise.',

  // Arbeitsblätter (F1, ancrage-donnees#90), pas dans le prototype.
  feuilles_score: '{justes}/{total} richtig',
  feuilles_bearbeiten: 'Bearbeiten',
  feuilles_fehler: 'Fehler wiederholen',
  // Une fiche entamée se reprend aux éléments jamais répondus, ou se refait en entier (F1-R20).
  feuilles_weitermachen: 'Weitermachen',
  feuilles_neu_beginnen: 'Neu beginnen',
  // « Schritt », pas « Aufgabe » : le compteur des écrans ne doit pas passer pour le numéro d'une
  // tâche du papier, que la consigne porte (« Aufgabe 1: … »).
  feuilles_aufgabe: 'Schritt {n} von {total}',
  feuilles_lien_hors_ligne: 'Offline: Dieser Link braucht eine Verbindung.',
  feuilles_bilan: '{justes} von {total} richtig',
  feuilles_zurueck: 'Zurück zu den Arbeitsblättern',
  feuilles_verlassen: 'Arbeitsblatt verlassen',
  // La navigation d'une fiche ouverte : ses étapes, dans l'ordre que l'on veut.
  feuilles_etapes: 'Schritte',
  feuilles_etape_faite: 'fertig',
  feuilles_etape_entamee: 'angefangen',
  feuilles_etape_ouverte: 'offen',
  feuilles_ende: 'Ende',
  feuilles_vorherige: 'Zurück',
  feuilles_noch_offen: 'Schritte noch offen: {etapes}',
  feuilles_noch_offen_nom: 'Offene Schritte',
  feuille_richtig: 'Richtig',
  feuille_falsch: 'Falsch',
  feuilles_zeigen: 'Antwort zeigen',
  feuilles_luecke: 'Lücke {n}',
  // Le nom d'une case pleine : le lecteur d'écran dit aussi le mot posé.
  feuilles_luecke_mit: 'Lücke {n}: {mot}',
  feuilles_hinweis_ziehen: 'Begriff ziehen oder antippen, dann das Feld antippen.',
  // La Prüfung pose un mot à corriger : on y tape la forme correcte.
  feuilles_korrigieren: 'Richtig schreiben: {fautif}',

  // La vue Ergebnis (F3, ancrage-donnees#175).
  feuilles_ergebnis: 'Ergebnis',
  feuilles_ergebnis_hinweis:
    'Es zählt jeweils deine letzte Antwort, auch die aus dem Quiz und der Prüfung.',
  // Un cours dont l'examen ne pose aucune fiche, puis un cours sans chapitre, donc sans Quiz (P1-D5).
  feuilles_ergebnis_hinweis_quiz: 'Es zählt jeweils deine letzte Antwort, auch die aus dem Quiz.',
  feuilles_ergebnis_hinweis_allein: 'Es zählt jeweils deine letzte Antwort.',
  feuilles_ergebnis_selbst: 'Hier hast du selbst eingeschätzt, ob du die Antwort wusstest.',
  feuilles_ergebnis_loesung: 'Lösung: {loesung}',
  feuilles_ergebnis_richtig: 'Richtig · {datum}',
  feuilles_ergebnis_falsch: 'Falsch · {datum}',
  feuilles_ergebnis_offen: 'Noch nicht beantwortet',
  feuilles_ergebnis_weiss_nicht: 'Weiss ich nicht · {datum}',
  feuilles_ergebnis_fehler: '{n} Fehler',
  feuilles_ergebnis_nur_fehler: 'Nur Fehler zeigen',
  feuilles_ergebnis_keine_fehler: 'Keine Fehler: Alles Beantwortete ist richtig.',
  // La fiche à venir, remplie avant sa correction (F4-C5) : tels quels, à relire avec la classe.
  feuilles_vor_der_korrektur: 'vor der Korrektur',
  feuilles_ausfuellen: 'Ausfüllen',
  feuilles_weiter_ausfuellen: 'Weiter ausfüllen',
  feuilles_ansehen: 'Ansehen',
  feuilles_antwort_vor_der_korrektur: 'Deine Antwort vor der Korrektur',
  feuilles_waehlen: 'Bitte wählen',
  feuilles_abgeben: 'Abgeben',
  feuilles_abgeben_hinweis:
    'Deine Antworten bleiben auf diesem Handy. Mit der Korrektur siehst du, was richtig war.',
  feuilles_abgeben_frage: 'Abgeben? Danach kannst du nichts mehr ändern.',
  feuilles_abgeben_ja: 'Ja, abgeben',
  feuilles_abgeben_nein: 'Abbrechen',
  feuilles_abgegeben: 'Abgegeben. Mit der Korrektur siehst du, was richtig war.',
  // Le premier passage d'une fiche corrigée (ancrage#241).
  feuilles_nicht_abgegeben: 'noch nicht abgegeben',
  // L'état d'une fiche à remplir, après sa marque, dans la liste (U2-D4).
  feuilles_marque_angefangen: 'angefangen',
  feuilles_marque_abgegeben: 'abgegeben',
  feuilles_weiss_nicht: 'Weiss ich nicht',
  feuilles_erst_ausfuellen:
    'Abgeben kannst du, sobald alles ausgefüllt ist. Was du nicht weisst, markierst du mit «Weiss ich nicht».',
  feuilles_abgeben_korrektur:
    'Nach dem Abgeben siehst du sofort, was richtig war. Falsche Auswahlfragen kommen in «Heute» wieder.',
  feuilles_deine_antwort: 'Deine Antwort: {antwort}',
  feuilles_offene_bewerten: 'Offene Fragen bewerten',

  // Prüfung (H:2004-2069). La note suffisante de l'anleitung (« ab 4 bestanden ») et la durée par
  // question viennent du module `examen` du cours, pas du texte.
  examen_titre: 'Probeprüfung',
  examen_anleitung:
    'Gemischte Fragen aus den gewählten Kapiteln: Multiple Choice in beide Richtungen, Fachbegriffe eintippen und Wörter zerlegen. Die Lösungen siehst du erst am Ende. Note nach Schweizer Skala: 6 = beste Note, ab {note} bestanden.',
  // La même, pour un cours qui n'a pas de mot à décomposer (P1-D5).
  examen_anleitung_ohne_woerter:
    'Gemischte Fragen aus den gewählten Kapiteln: Multiple Choice in beide Richtungen und Fachbegriffe eintippen. Die Lösungen siehst du erst am Ende. Note nach Schweizer Skala: 6 = beste Note, ab {note} bestanden.',
  examen_fragen: 'Fragen',
  examen_chrono: 'mit Zeitlimit ({secondes} s pro Frage)',
  examen_avec_modules: 'auch Fragen aus: {modules}',
  examen_kapitel_waehlen: 'Kapitel wählen ({n} von {total})',
  examen_alle: 'Alle',
  examen_keine: 'Keine',
  examen_bisher: 'Bisher behandelt',
  examen_starten: 'Prüfung starten',
  examen_frage: 'Frage {n} / {total}',
  examen_beantwortet: '{n} / {total} beantwortet',
  examen_alle_fragen: 'Alle Fragen',
  examen_zur_frage: 'Frage {n}',
  examen_frage_beantwortet: 'beantwortet',
  examen_frage_offen: 'offen',
  examen_abgeben: 'Abgeben',
  examen_jetzt_abgeben: 'Jetzt abgeben? Was falsch ist, kommt in «Heute» wieder.',
  examen_ohne_antwort_n:
    'Jetzt abgeben? {n} Fragen sind ohne Antwort und zählen als falsch. Was falsch ist, kommt in «Heute» wieder.',
  examen_ohne_antwort_1:
    'Jetzt abgeben? 1 Frage ist ohne Antwort und zählt als falsch. Was falsch ist, kommt in «Heute» wieder.',
  // Rendre sans une seule réponse, avant puis après (M29-D2).
  examen_ohne_jede_antwort:
    'Jetzt abgeben? Du hast noch keine Frage beantwortet: So zählt die Prüfung nicht.',
  examen_leer:
    'Die letzte Prüfung war ohne eine einzige Antwort. Sie zählt nicht, und nichts davon kommt in «Heute».',
  // Le bouton de la proposition de reprise d'un examen quitté (U3-D3).
  examen_weiter_beantworten: 'Prüfung fortsetzen',
  examen_laeuft: 'Eine Prüfung läuft',
  examen_verlassen: 'Prüfung verlassen',
  examen_zurueck: 'Zurück',
  examen_ueberspringen: 'Überspringen',
  examen_zur_abgabe: 'Zur Abgabe',
  examen_antwort: 'Antwort',
  examen_antwort_modele: 'Fachbegriff …',
  examen_eintippen: 'eintippen',
  examen_wort_zerlegen: 'Wort zerlegen',
  examen_schema: 'Schema',
  examen_was_bedeutet: 'Was bedeutet «{forme}»?',
  examen_resultat: 'Resultat',
  examen_bestanden: 'bestanden',
  examen_nicht_bestanden: 'nicht bestanden',
  examen_punkte: '{points} von {questions} Punkten ({pourcent} %) · {minutes} Min.',
  examen_nach_kapitel: 'Nach Kapitel',
  examen_richtig: '{justes} / {total} richtig',
  examen_fehler: 'Fehler ({n})',
  examen_fehler_im_kapitel: '{groupe} · {n} Fehler',
  examen_keine_fehler: 'Keine Fehler – ausgezeichnet!',
  examen_fehler_ueben: 'Fehler als Karteikarten üben',
  examen_neue: 'Neue Prüfung',

  // Le signalement d'une erreur de contenu (ADR-0016), une fois la question répondue.
  signaler: 'Fehler melden',
  signaler_quoi: 'Fehler melden: {quoi}',
  signaler_question: 'Was stimmt nicht?',
  signaler_reponse_fausse: 'Die Antwort ist falsch',
  signaler_reponse_refusee: 'Meine Antwort müsste auch gelten',
  signaler_question_confuse: 'Die Frage ist unklar',
  signaler_faute_de_frappe: 'Ein Tippfehler',
  signaler_autre: 'Etwas anderes',
  signaler_annuler: 'Abbrechen',
  signaler_merci: 'Danke, gemeldet.',
  signaler_echec: 'Das konnte nicht gespeichert werden. Versuch es nochmals.',
  signaler_termes: 'Fehler bei einem Begriff melden',

  // Corriger une carte (ADR-0024)
  corriger: 'Bearbeiten',
  corriger_quoi: 'Bearbeiten: {quoi}',
  corriger_titre: 'Karte bearbeiten',
  corriger_fermer: 'Schliessen',
  corriger_chargement: 'Die Karte wird geladen …',
  corriger_reessayer: 'Nochmals versuchen',
  corriger_pour_tous:
    'Deine Änderung sehen alle, die diesen Kurs lernen. Du kannst sie zurücknehmen.',
  corriger_hors_ligne:
    'Ohne Internet lässt sich die Karte nicht bearbeiten. Dein Text bleibt hier, solange der Kurs offen ist.',
  corriger_introuvable: 'Diese Karte lässt sich nicht mehr bearbeiten.',
  corriger_recto: 'Vorderseite (Frage)',
  corriger_verso: 'Rückseite (Antwort)',
  corriger_autres_textes: 'Weitere Texte dieser Karte',
  corriger_une_par_ligne: 'Ein Text pro Zeile.',
  corriger_aide: 'Hilfe',
  corriger_reponses: 'Auch richtig beim Tippen',
  corriger_reponses_aide: 'Andere Schreibweisen der Vorderseite, eine pro Zeile.',
  corriger_points: 'Das gehört in die Antwort',
  corriger_points_aide: 'Zwei bis vier Punkte, einer pro Zeile.',
  corriger_en_plus: 'Schön, wenn es auch kommt',
  corriger_en_plus_aide: 'Höchstens drei Punkte, einer pro Zeile.',
  corriger_a_ne_pas_dire: 'Das wäre falsch',
  corriger_faux: 'Falscher Punkt {n}',
  corriger_pourquoi: 'Warum ist Punkt {n} falsch?',
  corriger_fausses_reponses: 'Falsche Antworten zur Auswahl',
  corriger_faux_termes: 'Falsche Vorderseiten zur Auswahl',
  corriger_questions: 'Aufgaben zu dieser Karte',
  corriger_questions_aide: 'Sie lassen sich hier noch nicht bearbeiten.',
  corriger_apercu: 'So sieht die Karte aus',
  corriger_meme_question: 'Ist es noch dieselbe Frage, nur besser gesagt?',
  corriger_oui: 'Ja, dieselbe',
  corriger_non: 'Nein, eine andere',
  corriger_dis_si_meme: 'Sag noch, ob es dieselbe Frage ist.',
  corriger_autre_question:
    'Dann braucht es eine neue Karte: Wer diese hier schon kann, bekäme sonst eine fremde Frage als gelernt. Neue Karten gehen hier noch nicht.',
  corriger_a_relire:
    'Passen die Punkte, die falschen Antworten und die Aufgaben noch zum neuen Text?',
  corriger_montrer: 'Diese Texte zeigen',
  corriger_relu: 'Ja, ich habe sie gelesen.',
  corriger_dis_si_relu: 'Lies zuerst die weiteren Texte dieser Karte und bestätige es.',
  corriger_son: 'Beim Zuhören fehlt diese Karte, bis ihr Ton neu aufgenommen ist.',
  corriger_enregistrer: 'Speichern',
  corriger_enregistree:
    'Gespeichert. Die laufende Serie zeigt noch den alten Text, die nächste den neuen.',
  corriger_rien: 'Du hast noch nichts geändert.',
  corriger_changee:
    'Nicht gespeichert: Jemand hat diese Karte inzwischen geändert. Schau dir beide Texte an und speichere dann nochmals.',
  corriger_conflit: 'Jemand hat diesen Text inzwischen geändert. Jetzt steht dort:',
  corriger_prendre_l_autre: 'Diesen Text nehmen',
  corriger_vide: '(leer)',
  corriger_refusee: 'Nicht gespeichert. Das passt noch nicht:',
  corriger_les_miennes: 'Deine Änderungen an dieser Karte',
  corriger_annuler: 'Änderung vom {jour} zurücknehmen',
  corriger_annulee: 'Zurückgenommen.',
  corriger_etat_active: 'wird gezeigt',
  corriger_etat_reportee: 'fest im Kurs',
  corriger_etat_annulee: 'zurückgenommen',
  corriger_etat_ecartee: 'passt nicht mehr zum Kurs, wird nicht gezeigt',
  corriger_etat_absente: 'die Karte gibt es nicht mehr',
  corriger_un_refus: '{champ}: {raison}',
  corriger_champ_recto: 'Vorderseite',
  corriger_champ_verso: 'Rückseite',
  corriger_champ_aide: 'Hilfstext',
  corriger_champ_reponses: 'Auch richtig',
  corriger_champ_definition: 'Punkte der Antwort',
  corriger_champ_distracteurs: 'Falsche Auswahl',
  corriger_raison_vide: 'Hier fehlt der Text.',
  corriger_raison_trop_long: 'Der Text ist zu lang.',
  corriger_raison_trop_de_lignes: 'Das sind zu viele Zeilen.',
  corriger_raison_points:
    'Es braucht zwei bis vier Punkte, höchstens drei zusätzliche, und zu jedem Warum einen falschen Punkt.',
  corriger_raison_question_en_double:
    'Diese Frage steht schon auf einer anderen Karte des Kapitels.',
  corriger_raison_doublon: 'Zwei Zeilen sagen dasselbe.',
  corriger_raison_choix_juste: 'Eine der falschen Antworten ist richtig.',
  corriger_raison_point_repete: 'Ein Punkt wiederholt einen anderen Text der Karte.',
  corriger_raison_sens_absent: 'Diese Karte wird nur in einer Richtung gefragt.',
  corriger_raison_autre_carte: 'Mit diesem Text stimmt eine andere Karte nicht mehr.',
  corriger_raison_ecartee:
    'Eine frühere Änderung dieser Karte passt nicht mehr. Die Kursleitung muss sie zurücknehmen.',
  corriger_raison_autre: 'Dieser Text geht so nicht.',

  // La descente (N2) : après une carte manquée, les notions qu'elle suppose.
  descente_depart: 'Deine Ausgangskarte',
  descente_cran_1: 'Eine Stufe tiefer',
  descente_cran_2: 'Zwei Stufen tiefer',
  descente_titre: 'Diese Karte setzt voraus',
  descente_weiter: 'Weiter',
  descente_zurueck: 'Zurück zu «{carte}»',
  descente_bilan_1: 'Unterwegs 1 vorausgesetzten Begriff wiederholt.',
  descente_bilan_n: 'Unterwegs {n} vorausgesetzte Begriffe wiederholt.',

  // Les niveaux d'une notion (ADR-0020) : sa définition, puis ce qu'on sait en faire.
  niveau_retenir: 'Definition',
  niveau_discerner: 'Ein Fall',
  niveau_expliquer: 'Erklären',
  niveau_transferer: 'Neue Situation',
  niveau_points: 'Was davon hattest du?',
  niveau_compte_su: '{n} von {total} Punkten: gewusst',
  niveau_compte_pas_su: '{n} von {total} Punkten: noch nicht gewusst',
  niveau_continuer: 'Weiter',
  niveau_touches: 'Leertaste = umdrehen',
  niveau_touches_points: 'Leertaste = ankreuzen · Enter = weiter',
  // Une définition en points (lot N6) : les trois sortes, puis le verdict et sa raison.
  definition_indispensable: 'Das muss dabei sein',
  definition_en_plus: 'Gut, wenn auch dabei',
  definition_a_ne_pas_dire: 'Das gehört nicht dazu',
  definition_su: 'Gewusst: Alles Nötige ist dabei.',
  definition_manque_1: 'Noch nicht gewusst: 1 nötiger Punkt fehlt.',
  definition_manque_n: 'Noch nicht gewusst: {n} nötige Punkte fehlen.',
  definition_faux: 'Noch nicht gewusst: Etwas gehört nicht dazu.',
  definition_manque_et_faux_1:
    'Noch nicht gewusst: 1 nötiger Punkt fehlt, und etwas gehört nicht dazu.',
  definition_manque_et_faux_n:
    'Noch nicht gewusst: {n} nötige Punkte fehlen, und etwas gehört nicht dazu.',
  // L'horizon (lot N4) : les notions voisines que propose la fin d'une séance.
  horizon_titre: 'Verwandte neue Begriffe',
  horizon_depuis: 'neben «{carte}» · {chapitre}',
  horizon_retour: 'Zurück zum Ende der Runde',
  niveau_montee_1: '1 Begriff ist eine Stufe gestiegen.',
  niveau_montee_n: '{n} Begriffe sind eine Stufe gestiegen.',
  mecanisme_ouvrir: 'So funktioniert es',
  mecanisme_etages: 'Stufen der Erklärung',
  mecanisme_idee: 'Die Idee',
  mecanisme_formule: 'Die Formel',
  mecanisme_theorie: 'Die Theorie',
  mecanisme_suite: 'Weiter: {etage}',
  mecanisme_retenir: 'Das bleibt hängen',
  mecanisme_retour: 'Zurück zur Karte',
  mecanisme_retour_recherche: 'Zurück zu den Treffern',

  // Fortschritt (H:2200-2216), sans « Neu anfangen » (décision 2). Les totaux d'un module que le
  // cours n'a pas manquent, ils ne valent pas zéro. Le titre d'un module est un texte du
  // cours : il vient de l'API, et la phrase le cite sans l'accorder (P1-D5).
  progression_dues: 'Heute insgesamt fällig: {n}.',
  progression_jours: 'Letzte 14 Tage',
  progression_jour: '{jour} – Antworten: {n}',
  progression_aucune_reponse:
    'Noch keine Antworten. Nach deiner ersten Runde in «{onglet}» siehst du hier, was du schon geschafft hast.',
  progression_antworten: 'Antworten insgesamt: {n}',
  progression_serie: '{n} Tage in Folge',
  progression_serie_1: '1 Tag in Folge',
  progression_mots: '{n} von {total} Wörtern in «{module}»',
  progression_schemas: '{n} von {total} Strukturen in den Schemata',
  progression_textes: '{module}: {n} von {total}',
  progression_exercices: '{module}: {n} von {total} Aufgaben',
  progression_examens: 'Probeprüfungen',
  progression_examen: '{points} / {questions} Punkte · {chapitres} Kapitel · {minutes} Min.',
  progression_note: 'Note {note}',
  progression_aucun_examen: 'Noch keine Probeprüfung – im Tab «{onglet}» starten.',
  progression_fehler: 'Fehler ansehen ({n})',
  progression_fehler_ohne: 'Ohne Einzelheiten: {n}',
  progression_rebelles: 'Schwierige Begriffe – nochmal ansehen',
  progression_fausses: '{n}× falsch',
  progression_aucun_rebelle: 'Noch keine schwierigen Begriffe.',
} as const;

/*
 * Les mêmes libellés en français (lot I1). Les noms des écrans du prototype (« Heute »,
 * « Lernplan », « Übersicht »…) y deviennent des noms français ; « Fach » (une boîte de Leitner)
 * devient « boîte », « Unit » devient « Unité ». L'échelle des notes reste celle que dit l'examen
 * du cours (`examen_anleitung`), traduite telle quelle.
 */
const fr: Record<CleTexteCours, string> = {
  onglet_heute: 'Aujourd’hui',
  onglet_planning: 'Programme',
  onglet_apercu: 'Vue d’ensemble',
  onglet_cartes: 'Cartes',
  onglet_quiz: 'Quiz',
  onglet_schemas: 'Schémas',
  onglet_feuilles: 'Fiches',
  onglet_progression: 'Progrès',

  recherche_ouvrir: 'Chercher',
  recherche_titre: 'Chercher un terme',
  recherche_champ: 'Terme ou définition',
  recherche_consigne: 'Tape au moins {n} lettres. La recherche porte sur toutes les cartes.',
  recherche_aucun: 'Aucune carte trouvée.',
  recherche_une: '1 carte trouvée.',
  recherche_n: '{n} cartes trouvées.',
  recherche_reste: 'Encore {n}. Tape plus de lettres pour préciser.',
  recherche_plus: 'En montrer {n} de plus',

  musique_portee: 'Extrait de musique',
  musique_echec: 'Les notes ne s’affichent pas.',
  musique_ecouter: 'Écouter les notes',
  musique_option: 'Extrait {n}',
  serie_noms: 'do|ré|mi|fa|sol|la|si',
  serie_noms_diese: 'do dièse|ré dièse|mi dièse|fa dièse|sol dièse|la dièse|si dièse',
  serie_noms_bemol: 'do bémol|ré bémol|mi bémol|fa bémol|sol bémol|la bémol|si bémol',
  serie_consigne: 'Nomme des notes pendant {secondes} secondes. But : {seuil} justes par minute.',
  serie_commencer: 'Commencer',
  serie_note: 'Une note',
  serie_reste: 'Encore {n} s',
  serie_noms_titre: 'Le nom de la note',
  serie_dite_juste: 'Juste : {nom}',
  serie_dite_fausse: 'C’était {nom}',
  serie_quittee: 'La série s’est arrêtée parce que la page a été quittée. Rien n’a été compté.',
  serie_vitesse: '{vitesse} notes justes par minute',
  serie_taux: '{taux} % de justes',
  serie_reussie: 'But atteint ({seuil} par minute).',
  serie_manquee:
    'But pas encore atteint : {seuil} par minute, 90 % de justes. La carte revient demain.',
  serie_ecart_plus: '{n} de plus que la dernière fois',
  serie_ecart_moins: '{n} de moins que la dernière fois',
  serie_ecart_egal: 'Comme la dernière fois',
  apercu_vitesses: 'Lecture de notes',
  apercu_vitesse: 'dernière série : {derniere} par minute · meilleure : {meilleure}',

  // Entendre les mots et la réponse, et redire (LG3).
  mots_ouvrir: 'Écouter les mots',
  mots_titre: 'Les mots de cette page',
  mots_fermer: 'Fermer',
  mots_indice: 'Touche un mot pour l’entendre.',
  mots_aucun: 'Aucun mot de cette page n’a d’enregistrement.',
  entendre: 'Écouter',
  entendre_reglage: 'Entendre la réponse dès qu’elle paraît',
  dire: 'Dire',
  dire_fini: 'J’ai fini',
  dire_parle: 'Parle…',
  dire_reecouter: 'Me réécouter',
  dire_micro: 'Il faut le micro pour cela. Autorise-le dans le navigateur.',
  dire_rien: 'L’enregistrement n’a pas marché. Réessaie.',
  ecoute_ouvrir: 'Écouter',
  ecoute_titre: 'Écouter des cartes',
  ecoute_erklaerung:
    'Tu entends des cartes que tu as déjà vues, celles à revoir d’abord. Après chaque question, un temps pour réfléchir, puis la réponse. Cela marche aussi écran verrouillé.',
  ecoute_wie_lange: 'Combien de temps ?',
  ecoute_minuten: '{n} minutes',
  ecoute_laden: 'Chargement… {n} %',
  ecoute_offline: 'Tout est chargé : tu n’as plus besoin d’internet.',
  ecoute_fehler: 'Le chargement n’a pas marché. Vérifie ta connexion à internet.',
  ecoute_keine: 'Ces cartes n’ont pas encore d’enregistrement.',
  ecoute_karte: 'Carte {i} sur {n}',
  ecoute_tasten:
    'Les boutons « suivant » et « précédent » marchent aussi sur l’écran verrouillé et sur un casque. Pendant la question : suivant = entendre la réponse, précédent = répéter la question. Après la réponse : suivant = su, précédent = pas su. Si tu n’appuies sur rien, la carte ne compte pas.',
  ecoute_repeter: 'Répéter la question',
  ecoute_reponse: 'Entendre la réponse',
  ecoute_beenden: 'Terminer',
  ecoute_zurueck: 'Retour à « Aujourd’hui »',
  ecoute_fin: 'Écoute terminée !',
  ecoute_bilan: '{su} sues · {revoir} pas sues',
  ecoute_nichts: 'Tu n’as jugé aucune carte : ta progression ne change pas.',
  ecoute_revoir: 'Ces cartes vont revenir',
  voix_titre: 'Répondre à voix haute',
  voix_erklaerung:
    'Après le son, tu dis la réponse à voix haute. L’application écoute, te dit par un son si c’est juste, puis donne la bonne réponse. Ta voix reste sur cet appareil. Seules viennent les cartes à réponse courte, en allemand.',
  voix_laden: 'Charger la reconnaissance vocale ({n} Mo)',
  voix_laedt: 'Chargement de la reconnaissance vocale… {n} %',
  voix_fehler_laden: 'La reconnaissance vocale n’a pas pu se charger. Réessaie en Wi-Fi.',
  voix_an: 'Répondre à voix haute (essai)',
  voix_loeschen: 'Effacer la reconnaissance vocale ({n} Mo)',
  voix_quelle: 'Reconnaissance vocale : FastConformer de NVIDIA,',
  voix_mikrofon:
    'Il faut le micro. Autorise-le dans le navigateur, ou écoute simplement les cartes.',
  voix_start: 'La reconnaissance vocale ne démarre pas. Écoute les cartes sans elle.',
  voix_keine: 'Parmi les cartes déjà vues, aucune n’a encore de réponse courte à dire.',
  voix_tasten:
    'Tu n’as rien à toucher : après la réponse, c’est ce que l’application a compris qui compte. « Suivant » (su) et « précédent » (pas su) la corrigent, aussi sur l’écran verrouillé et sur un casque. Une réponse incertaine ne compte que si tu appuies.',
  voix_parle: 'Parle…',
  voix_juge: 'Un instant…',
  voix_juste: 'Compris : juste. Ce n’est pas ça ? Touche « Pas su ».',
  voix_autre: 'Compris : pas juste. Ce n’est pas ça ? Touche « Su ».',
  voix_doute: 'Pas sûr d’avoir compris : tu savais ?',
  voix_silence: 'Rien entendu.',
  voix_bilan:
    'À voix haute : {juges} jugées, {doute} incertaines, {silence} sans rien entendre. Un jugement a pris {s} s.',
  ecoute_voix:
    'Voix française : synthétique, d’après SIWIS (Honnet, Lazaridis, Garner, Yamagishi) et Hi-Fi TTS (Bakhturina, Lavrukhin, Ginsburg, Zhang),',

  heute_willkommen:
    'Bienvenue ! Une courte séance t’attend ici chaque jour : d’abord ce que tu dois revoir, puis quelques nouvelles cartes. Tu n’as rien besoin de savoir d’avance : ce que tu ne sais pas revient.',
  heute_willkommen_plan:
    'Les nouvelles cartes viennent d’abord de l’étape en cours. Tout le programme est sous « {plan} ».',
  heute_compte: '{dues} à revoir · {neues} nouvelles',
  heute_progression: 'Aujourd’hui : {faites} faites, encore {restantes}',
  heute_fin: 'Séance terminée !',
  heute_resultat: 'Justes du premier coup : {justes} sur {faites}.',
  heute_repris: 'Au deuxième essai : {n}.',
  heute_neues_n: '{n} nouvelles cartes découvertes.',
  heute_neues_1: '1 nouvelle carte découverte.',
  heute_reste: 'Encore {n} à revoir.',
  heute_reste_neues: 'Nouvelles pour aujourd’hui : encore {n}.',
  heute_manques: 'Ce n’était pas encore juste',
  heute_encore: 'Séance suivante',
  heute_historique:
    'Tes réponses précédentes arrivent. Tu verras dans un instant ce qu’il y a à faire aujourd’hui.',
  heute_rien: 'Rien à revoir aujourd’hui.',
  heute_fertig: 'Tout est fait pour aujourd’hui. À demain !',
  heute_programme_a_venir: 'Le « {plan} » commence le {datum}.',
  heute_chapitre_fini: 'Toutes les cartes de « {fini} » sont découvertes. Ensuite : « {suivant} ».',
  heute_chapitre_suivant: 'Continuer avec ce chapitre',
  heute_rien_suite: 'Dans les autres onglets, tu peux t’exercer librement.',
  heute_vers_apercu: 'Vers la vue d’ensemble',
  heute_suite_fiche: 'Encore à remplir : {titre}',
  heute_vers_feuilles: 'Vers les fiches',
  heute_suite_plan: 'Le « {plan} » dit ce qui vient ensuite.',
  heute_vers_plan: 'Vers le programme',
  invitation_etape:
    '« {etape} » : un bon moment pour un examen d’entraînement sur tout ce qui a été vu.',
  invitation_examen: 'Un bon moment pour un examen d’entraînement sur tout ce qui a été vu.',
  invitation_vers_examen: 'Vers l’examen d’entraînement',
  invitation_pas_maintenant: 'Pas maintenant',
  texte_propose:
    'Un texte à lire : « {titre} », environ {min} min. En échange, {n} cartes neuves attendent un peu.',
  texte_lire: 'Lire le texte',
  etapes_annonce: 'Ensuite : {etapes}.',
  etapes_annonce_min: 'Environ {min} min en tout.',
  etape_regle: 'la règle de la semaine',
  etape_dialogue: 'un dialogue',
  etape_parler: 'une chose à dire',
  etape_regle_proposee: 'La règle de la semaine (questions : {n}, environ {min} min)',
  etape_regle_ouvrir: 'Travailler la règle',
  etape_regle_reste: 'Règle de la semaine · faites : {faites} · reste : {restantes}',
  etape_regle_lue: 'Passer aux questions',
  etape_dialogue_propose: 'Un dialogue à écouter : « {titre} » (environ {min} min)',
  etape_dialogue_ouvrir: 'Écouter le dialogue',
  etape_revision: 'une règle à réviser',
  etape_revision_proposee: 'À réviser : {regle} (phrases neuves : {n}, environ {min} min)',
  etape_revision_ouvrir: 'Réviser la règle',
  etape_phrases_reste: '{regle} · faites : {faites} · reste : {restantes}',
  etape_bilan: 'une faute qui revient',
  etape_bilan_proposee:
    'Une faute revient cette semaine : {faute} (phrases neuves : {n}, environ {min} min)',
  etape_bilan_ouvrir: 'Travailler cette faute',
  etape_parler_proposee: 'Une chose à dire à voix haute (environ {min} min)',
  etape_parler_ouvrir: 'Parler',
  etape_parler_titre: 'À voix haute',
  etape_parler_consigne: 'Dis ta réponse à voix haute, puis compare-la à l’exemple.',
  etape_parler_dire: 'M’enregistrer',
  etape_passer: 'Passer',
  etapes_finies:
    'Il te reste environ {min} min, mais la semaine n’a plus rien de neuf pour aujourd’hui.',
  heute_arreter: 'Arrêter pour aujourd’hui',
  heute_arreter_suite: 'Le reste reviendra la prochaine fois.',
  heute_arretee: 'Séance arrêtée pour aujourd’hui.',
  heute_laisses_n: 'Les {n} autres reviendront la prochaine fois.',
  heute_laisses_1: 'Il en reste une : elle reviendra la prochaine fois.',
  heute_rebelles: 'Voir les notions difficiles ({n})',
  rebelle_marque: 'difficile',
  aide_titre: 'Pour retenir',
  aide_confusion: 'À ne pas confondre avec :',
  aide_jumelles: 'Deux cartes qu’on confond facilement :',
  explication_titre: 'Explication',
  heute_retourner: 'Plutôt retourner',
  heute_saisir: 'Plutôt écrire',
  heute_revisions: '{n} à rafraîchir',
  heute_revision:
    '« {etape} » : s’y ajoutent des questions de toutes les étapes précédentes, mélangées. ' +
    'Tu retiens ainsi plus longtemps.',
  heute_examen_n: 'Encore {n} jours avant l’examen',
  heute_examen_1: 'Encore 1 jour avant l’examen',
  heute_examen_0: 'L’examen, c’est aujourd’hui',

  heute_portion:
    'Du retard s’est accumulé. Aujourd’hui, cette portion suffit, le reste ({n}) viendra plus tard.',
  heute_portion_tage_1: 'Demain, tout devrait être rattrapé.',
  heute_portion_tage_n: 'Dans {n} jours environ, tout sera rattrapé.',
  heute_portion_pause: 'D’ici là, aucune nouvelle carte.',
  heute_portion_keine: 'Aucune nouvelle carte aujourd’hui.',
  heute_portion_zeit:
    'En {min} min, tout ne tient pas aujourd’hui. Cette portion suffit, le reste ({n}) viendra plus tard.',
  heute_portion_voll:
    'La journée est plus chargée que d’habitude. Cette portion suffit, le reste ({n}) viendra plus tard.',
  heute_portion_pruefung:
    'Tes révisions préparent maintenant l’examen. Cette portion suffit pour aujourd’hui.',
  heute_portion_neues: 'De nouvelles cartes de « {etape} » en font quand même partie.',
  heute_portion_fertig: 'Ta portion du jour est faite. À demain !',
  heute_portion_rest: 'Le reste ({n}) viendra les prochains jours.',
  heute_portion_rest_warten: 'Le reste ({n}) peut attendre.',
  heute_portion_weiter: 'Continuer quand même',
  heute_courte: 'Peu de temps aujourd’hui : {n} cartes seulement',
  heute_courte_ja:
    'Aujourd’hui, une petite séance suffit. Le reste s’étale sur les jours suivants.',
  heute_courte_ja_warten: 'Aujourd’hui, une petite séance suffit. Le reste peut attendre.',
  heute_courte_non: 'Finalement, toute la journée',
  rythme_titre: 'But et temps par jour',
  rythme_titre_temps: 'Temps par jour',
  rythme_but: 'Ton but',
  rythme_but_cours: 'Être à jour à chaque cours',
  rythme_but_rattrapage: 'Rattraper aussi ce qui précède',
  rythme_temps: 'Au plus, par jour',
  rythme_temps_a_remplir: 'Ton temps par jour',
  rythme_habitude: 'Comme d’habitude',
  rythme_minutes: '{n} min',
  rythme_jour:
    'Avec ce choix, aujourd’hui : {neues} nouvelles, {dues} à revoir, environ {min} min.',
  rythme_jour_rien: 'Avec ce choix, rien ne s’ajoute aujourd’hui.',
  rythme_plafond:
    'En {min} min tiennent environ {n} cartes : pas d’autre nouvelle carte aujourd’hui.',
  rythme_estimation: 'Estimé à {s} secondes par réponse, tant que ton rythme n’est pas connu.',
  rythme_revisions:
    'Ce qui est à revoir vient toujours. Le temps ne limite que les nouvelles cartes.',
  rythme_revisions_tout:
    'Le temps vaut pour tout, révisions et nouvelles cartes. Ce qui n’a pas de place aujourd’hui reste à revoir et viendra plus tard.',
  rythme_a_cote:
    'Encore nouvelles dans d’autres thèmes : {n}. Avec le but « {but} », elles s’y ajoutent.',
  vient_titre: 'Les 7 prochains jours',
  vient_demain: 'Demain – environ {dues} à revoir, nouvelles : {neues}.',
  vient_demain_rien: 'Rien de prévu demain pour l’instant.',
  vient_minutes: 'Compte environ {n} min.',
  vient_jour: '{jour} – à revoir : {dues}, nouvelles : {neues}',
  vient_dues: 'à revoir',
  vient_neuves: 'nouvelles',
  vient_bouge: 'C’est une prévision : elle change avec tes réponses.',
  vient_effort_n:
    'Avec {n} nouvelles cartes par jour, tu auras vu tout « {etape} » avant le {datum}. Pas encore vues : {reste}.',
  vient_effort_1:
    'Avec 1 nouvelle carte par jour, tu auras vu tout « {etape} » avant le {datum}. Pas encore vues : {reste}.',
  vient_effort_fait: 'Tu as vu toutes les cartes de « {etape} ».',
  vient_rattrapage_n:
    '« {etape} » n’a pas de cartes à elle : c’est le moment de rattraper ce qui précède. Avec {n} nouvelles cartes par jour, tu auras tout vu avant le {datum}. Pas encore vues : {reste}.',
  vient_rattrapage_1:
    '« {etape} » n’a pas de cartes à elle : c’est le moment de rattraper ce qui précède. Avec 1 nouvelle carte par jour, tu auras tout vu avant le {datum}. Pas encore vues : {reste}.',
  vient_manquent: 'Avec {min} min par jour, il t’en manquera sans doute environ {n}.',
  vient_manquent_habitude:
    'Si tu révises comme d’habitude, il t’en manquera sans doute environ {n}.',

  absence_titre: 'Jour libre et pause',
  absence_jour: 'Jour libre chaque semaine',
  absence_jour_aucun: 'Aucun',
  absence_pause: 'Pause',
  absence_pause_du: 'Premier jour',
  absence_pause_au: 'Dernier jour',
  absence_pause_poser: 'Noter la pause',
  absence_pause_max: 'Une pause dure {n} jours au plus.',
  absence_pause_dite: 'Pause du {du} au {au}.',
  absence_pause_arreter: 'Arrêter la pause',
  absence_pause_annuler: 'Annuler la pause',
  absence_effet:
    'Ces jours-là, rien de nouveau ne vient, et tes jours d’affilée sont gardés. Les nouvelles cartes se répartissent sur les autres jours.',
  heute_libre: 'Aujourd’hui, c’est ton jour libre. Tu peux quand même réviser.',
  heute_pause: 'Tu es en pause jusqu’au {datum}. Tu peux quand même réviser.',
  vient_demain_libre: 'Demain, c’est libre.',
  vient_jour_libre: '{jour} – libre',

  // Voir venir l'examen (M27), dans « Progrès ».
  projection_titre: 'Jusqu’à l’examen du {datum}',
  projection_trop_tot:
    'Après {n} questions répondues, tu verras ici ce que tu sauras à l’examen. Encore {reste}.',
  projection_calcul: 'Estimation en cours…',
  projection_phrase:
    'Si tu continues ainsi, tu sauras à l’examen environ {n} % des questions des cartes. Aujourd’hui : {heute} %.',
  projection_toutes: 'Toutes les cartes',
  projection_part: '{titre} – aujourd’hui : {heute} %, à l’examen : {n} %',
  projection_heute: 'su aujourd’hui',
  projection_examen: 'à l’examen',
  projection_pas_vues_1: 'À ce rythme, 1 carte neuve ne viendra pas avant l’examen.',
  projection_pas_vues_n: 'À ce rythme, {n} cartes neuves ne viendront pas avant l’examen.',
  projection_reserve:
    'C’est une estimation, pas une note. Les schémas et les exercices n’y comptent pas.',
  charge_titre: 'Ce que demandent les semaines',
  charge_temps: 'Ton temps : {n} min par jour.',
  charge_habitude: 'Ton temps habituel : environ {n} min par jour.',
  charge_elements: 'Ta journée : environ {n} cartes.',
  charge_place: 'Chaque semaine y tient.',
  charge_toutes: 'Chaque semaine demande plus.',
  charge_nombre: 'Ce sera serré {n} semaines sur {total}.',
  charge_eng: 'Ce sera serré {zeiten}.',
  charge_du_au: 'du {du} au {au}',
  charge_des: 'à partir du {du}',
  charge_semaine: 'Semaine du {datum} – environ {n} min par jour',
  charge_semaine_elements: 'Semaine du {datum} – environ {n} cartes par jour',
  charge_tient: 'tient dans ton temps',
  charge_en_plus: 'plus que ton temps',

  planning_a_venir: 'À venir',
  planning_ouverte: 'Ouverte',
  planning_sure: 'Acquise',
  planning_jetzt: 'Maintenant',
  planning_revision: 'Révision',
  planning_ab: 'dès le {datum}',
  planning_sicher: 'acquises : {sures}/{total}',
  planning_retard_1: '1 nouvelle carte à rattraper',
  planning_retard_n: '{n} nouvelles cartes à rattraper',
  planning_avant: 'Avant ton arrivée : vient peu à peu dans « {heute} »',
  planning_avant_cours:
    'Avant ton arrivée : vient dans « {heute} » dès que tu rattrapes aussi ce qui précède',
  planning_lernen: 'Apprendre : {etape}',
  planning_palier_etapes: 'étapes ouvertes : {n}/{total}',
  planning_palier_ziele: 'objectifs atteints : {n}/{total}',
  planning_ziele: 'Ce que je sais faire : {etape}',
  palier_annonce_1: 'Demain : examen « {palier} »',
  palier_annonce_n: 'Dans {n} jours : examen « {palier} »',
  palier_zur_pruefung: 'Passer l’examen « {palier} »',
  palier_examen_ab: 'examen dès le {datum}',
  palier_examen_ouvert: 'examen ouvert',
  palier_examen_a_repasser: 'examen à repasser',
  palier_examen_valide: 'examen validé',
  palier_reglages: 'Questions : {n} · {minutes} min · validé dès {pourcent} %',
  palier_freie: 'Plutôt un examen d’entraînement libre',
  palier_valide: 'validé',
  palier_deja_valide: 'déjà validé',
  palier_pas_valide: 'pas encore validé',
  palier_a_revoir: 'À revoir : {chapitres}',
  palier_nochmal: 'Repasser l’examen',
  planning_nach_oben: 'Haut de la page',
  decalage_titre: 'Décaler le programme',
  decalage_effet: 'Ce qui vient recule. Ce qui est déjà ouvert le reste.',
  decalage_examen_fixe: 'La date de ton examen final ne change pas.',
  decalage_choisir: '– choisir –',
  decalage_fait: 'Ton programme est modifié.',
  decalage_combien: 'Décaler de',
  decalage_semaine_1: '1 semaine',
  decalage_semaines_n: '{n} semaines',
  decalage_etape: 'Dernière étape : le {neu} au lieu du {alt}',
  decalage_examen: 'Dernier examen de palier : le {neu} au lieu du {alt}',
  decalage_apres_examen:
    'Attention : une partie du programme viendra après l’examen final du {datum}.',
  decalage_ouverte_1: '1 étape s’ouvrira aussitôt.',
  decalage_ouvertes_n: '{n} étapes s’ouvriront aussitôt.',
  decalage_decaler: 'Décaler',
  decalage_dernier: 'Décalé le {datum} : {wochen}',
  decalage_revenir: 'Revenir en arrière',

  heute_pretest_angebot:
    '« {etape} » commence bientôt. Un petit test préalable, avant d’apprendre les cartes ?',
  heute_pretest_warum:
    'Deviner avant d’apprendre aide à mieux retenir ensuite – même une réponse fausse y aide, et elle ne compte pas comme une faute.',
  heute_pretest_starten: 'Commencer le test préalable',
  heute_pretest_frage: 'Test préalable · question {i} sur {n}',
  heute_pretest_danach: 'Maintenant, tu connais la réponse.',
  heute_pretest_fin: 'Test préalable terminé !',
  heute_pretest_fertig: 'Tu apprendras les cartes quand « {etape} » commencera.',
  heute_pretest_zurueck: 'Vers la séance du jour',
  heute_pretest_richtig: 'bonne réponse',

  synchro_en_cours: 'Enregistrement …',
  synchro_a_jour: 'Enregistré dans ton compte',
  synchro_une_en_attente: '1 réponse attend la connexion',
  synchro_une_a_reconnecter: '1 réponse attend que tu te reconnectes',
  synchro_a_reconnecter: '{n} réponses attendent que tu te reconnectes',
  synchro_en_attente: '{n} réponses attendent la connexion',
  synchro_stockage_indisponible: 'Stockage indisponible',

  erreur_enregistrement: 'La réponse n’a pas pu être enregistrée.',

  onglet_en_erreur: 'Cet onglet n’a pas pu s’afficher.',
  recharger: 'Recharger',

  sens_direct: 'Notion → définition',
  sens_inverse: 'Définition → notion',

  apercu_sures: 'questions acquises',
  apercu_sures_etape: 'questions acquises de cette étape',
  apercu_dues: 'à revoir aujourd’hui',
  apercu_mots: 'mots décomposés / formés',
  apercu_derniere_note: 'dernière note d’examen',
  apercu_aucun_examen: 'pas encore d’examen d’entraînement',
  apercu_deux_sens: 'Chaque carte est posée dans les deux sens : {direct} et {inverse}.',
  apercu_serie: 'Jours d’affilée : {serie} · réponses aujourd’hui : {aujourdhui}.',
  apercu_serie_1: 'Jour d’affilée : 1 · réponses aujourd’hui : {aujourdhui}.',
  apercu_chapitres: 'Chapitres',
  apercu_chapitre: 'acquises : {sures}/{total} · à revoir : {dues} · nouvelles : {neues}',
  apercu_lernen: 'Apprendre',
  apercu_legende_neu: 'nouvelle / boîte 1',
  apercu_legende_fach: 'Boîte {n}',
  apercu_legende_sicher: 'Boîte {n} · acquise',
  apercu_weitere: 'Autres exercices',
  division_uebungen: 'Exercices',
  liste_autres: 'Autres',
  apercu_unit: 'Unité {n}',
  apercu_ueben: 'S’exercer',
  apercu_feuille_une: '1 fiche',
  apercu_feuilles: '{n} fiches',

  choix_chapitre: 'Chapitre',
  choix_sens: 'Sens',
  choix_tous_chapitres: 'Tous les chapitres',
  choix_sens_mixte: 'Mélangé',
  carte_chapitre: 'Chap. {n}',

  cartes_saisie: 'Écrire les notions',
  cartes_progression: '{faites} répondues · {restantes} restantes',
  annuler: 'Annuler',
  annuler_nom: 'Annuler la dernière réponse',
  cartes_de_l_examen: 'Fautes de l’examen',
  cartes_retourner: 'Retourner la carte',
  cartes_indice: 'Pense à la réponse, puis touche la carte pour la retourner',
  cartes_dire_d_abord: 'Dis d’abord la réponse à voix haute',
  cartes_dire_d_abord_suite: ', puis touche la carte',
  cartes_pas_su: 'Pas su',
  cartes_su: 'Su',
  cartes_touches: 'Espace = retourner · 1 = pas su · 2 = su',
  cartes_boite: 'Boîte {n}',
  cartes_neuve: 'nouvelle carte',
  cartes_saisie_etiquette: 'Écrire la notion',
  cartes_saisie_modele: 'Notion …',
  cartes_verifier: 'Vérifier',
  cartes_saisie_indice: 'Tu ne sais pas ? Laisse vide et touche « Vérifier ».',
  cartes_juste: 'Juste !',
  cartes_presque: 'Presque – attention à l’orthographe',
  cartes_frappe: 'Juste – attention à l’orthographe',
  cartes_fausse: 'Malheureusement faux',
  cartes_autre: 'Malheureusement faux – c’est la réponse d’une autre carte',
  cartes_mot_attendu: 'Le mot à revoir : {mot}',
  cartes_mot_en_trop: 'Un mot de trop : {mot}',
  cartes_aussi_juste: 'Ma réponse était juste aussi',
  cartes_suivante: 'Suivante',
  cartes_touches_saisie: 'Entrée = vérifier / suivante',
  cartes_serie_finie: 'Série terminée',
  cartes_rien_a_reviser: 'Tout est revu ici pour aujourd’hui',
  cartes_resultat: 'Justes : {justes} sur {faites}.',
  cartes_retour_des_dues: 'Les cartes à revoir reviennent d’elles-mêmes les jours suivants.',
  cartes_plus: 'D’autres nouvelles cartes',
  cartes_vers_quiz: 'Vers le quiz',

  quiz_resultat: 'Justes : {justes} / {faites}',
  quiz_suivante: 'Question suivante',
  quiz_touches: 'Clavier : 1–4 pour choisir · Entrée = suivante',
  quiz_vide: 'Aucune question dans cette sélection',
  quiz_feuilles_zu:
    'Remplis d’abord une fiche et rends-la. Ses questions viendront ensuite ici aussi.',

  choix_exercice: 'Exercice',
  choix_melange: 'Mélangé',
  serie_resultat: 'Justes : {justes} / {faites}',
  verdict_juste: 'Juste !',
  verdict_fausse: 'Malheureusement faux',
  verdict_deine_antwort: 'Ta réponse :',
  verdict_richtige_antwort: 'La bonne réponse :',
  suivante: 'Suivant',
  pruefen: 'Vérifier',
  onglet_vide: 'Aucun exercice dans cette sélection',

  mots_choix_zerlegen: 'Décomposer des mots',
  mots_choix_bilden: 'Former des mots',
  mots_geschafft: 'Mots réussis : {n} sur {total}',
  mots_zerlegen_partie: 'Décomposer le mot · partie {n} sur {total}',
  mots_was_bedeutet: 'Que signifie {forme} ({categorie}) ?',
  mots_prefixe: 'Préfixe',
  mots_radical: 'Radical',
  mots_suffixe: 'Suffixe',
  mots_naechstes: 'Mot suivant',
  mots_bilden: 'Former le mot',
  mots_indice_tuiles: 'Touche les éléments dans le bon ordre',
  mots_nicht_ganz: 'Pas tout à fait',
  mots_retirer: 'Retirer le dernier',
  mots_touches: 'Décomposer : 1–4 pour choisir · Entrée = suivant',

  schemas_choix: 'Schéma',
  schemas_benennen: 'Nommer',
  schemas_zeigen: 'Montrer',
  schemas_lernansicht: 'Vue d’étude',
  schemas_gekonnt: 'Structures sues : {n} sur {total}',
  schemas_heute_neu: 'Nouvelles dans tes révisions aujourd’hui : {n} structures sur {max} au plus.',
  schemas_spaeter: '{n} autres viendront les jours suivants.',
  schemas_spaeter_1: 'Une autre viendra les jours suivants.',
  schemas_nummer: 'Numéro {n}',
  schemas_wie_heisst: 'Comment s’appelle le {nummer} ?',
  schemas_tippe_auf: 'Touche : {terme}',

  textes_geschafft: '{module} – réussis : {n} sur {total}',
  textes_anleitung:
    'Traduis d’abord les notions en surbrillance, puis réponds aux questions sur le contenu.',
  textes_anleitung_son:
    'Écoute d’abord, et réponds aux questions sans voir le texte. Tu traduiras ensuite les mots en surbrillance.',
  textes_ecouter: 'Écouter le texte',
  textes_son: 'Le texte à écouter',
  textes_montrer: 'Montrer le texte',
  textes_voix:
    'Seconde voix allemande : synthétique, d’après Kerstin et Hi-Fi TTS (Bakhturina, Lavrukhin, Ginsburg, Zhang),',
  textes_begriff: 'Notion {n} sur {total} : que signifie {forme} ?',
  textes_frage: 'Question {n} sur {total} : {frage}',
  textes_alles_richtig: 'Tout est juste !',
  textes_abgeschlossen: 'Texte terminé',
  textes_bilan:
    'Notions bien traduites : {termes_justes} sur {termes} · questions sur le contenu justes : {questions_justes} sur {questions}.',
  textes_naechster: 'Texte suivant',
  textes_nochmals: 'Encore une fois',

  exercices_gekonnt: 'Exercices sus : {n} sur {total}',
  exercices_antwort: 'Réponse',
  exercices_antwort_modele: 'Réponse …',
  exercices_hinweis: 'Ici, l’orthographe exacte compte.',

  feuilles_score: 'justes : {justes}/{total}',
  feuilles_bearbeiten: 'Faire',
  feuilles_fehler: 'Revoir les fautes',
  feuilles_weitermachen: 'Continuer',
  feuilles_neu_beginnen: 'Recommencer',
  feuilles_aufgabe: 'Étape {n} sur {total}',
  feuilles_lien_hors_ligne: 'Hors ligne : ce lien demande une connexion.',
  feuilles_bilan: 'Justes : {justes} sur {total}',
  feuilles_zurueck: 'Retour aux fiches',
  feuilles_verlassen: 'Quitter la fiche',
  feuilles_etapes: 'Étapes',
  feuilles_etape_faite: 'finie',
  feuilles_etape_entamee: 'commencée',
  feuilles_etape_ouverte: 'à faire',
  feuilles_ende: 'Fin',
  feuilles_vorherige: 'Précédent',
  feuilles_noch_offen: 'Étapes encore ouvertes : {etapes}',
  feuilles_noch_offen_nom: 'Étapes ouvertes',
  feuille_richtig: 'Vrai',
  feuille_falsch: 'Faux',
  feuilles_zeigen: 'Voir la réponse',
  feuilles_luecke: 'Trou {n}',
  feuilles_luecke_mit: 'Trou {n} : {mot}',
  feuilles_hinweis_ziehen: 'Fais glisser ou touche une notion, puis touche la case.',
  feuilles_korrigieren: 'Écris correctement : {fautif}',

  feuilles_ergebnis: 'Résultat',
  feuilles_ergebnis_hinweis:
    'C’est ta dernière réponse qui compte, y compris celles du quiz et de l’examen.',
  feuilles_ergebnis_hinweis_quiz: 'C’est ta dernière réponse qui compte, y compris celles du quiz.',
  feuilles_ergebnis_hinweis_allein: 'C’est ta dernière réponse qui compte.',
  feuilles_ergebnis_selbst: 'Ici, tu as estimé toi-même si tu savais la réponse.',
  feuilles_ergebnis_loesung: 'Solution : {loesung}',
  feuilles_ergebnis_richtig: 'Juste · {datum}',
  feuilles_ergebnis_falsch: 'Faux · {datum}',
  feuilles_ergebnis_offen: 'Pas encore répondu',
  feuilles_ergebnis_weiss_nicht: 'Je ne sais pas · {datum}',
  feuilles_ergebnis_fehler: 'fautes : {n}',
  feuilles_ergebnis_nur_fehler: 'Ne montrer que les fautes',
  feuilles_ergebnis_keine_fehler: 'Aucune faute : tout ce qui est répondu est juste.',
  feuilles_vor_der_korrektur: 'avant la correction',
  feuilles_ausfuellen: 'Remplir',
  feuilles_weiter_ausfuellen: 'Continuer à remplir',
  feuilles_ansehen: 'Voir',
  feuilles_antwort_vor_der_korrektur: 'Ta réponse avant la correction',
  feuilles_waehlen: 'Choisir',
  feuilles_abgeben: 'Rendre',
  feuilles_abgeben_hinweis:
    'Tes réponses restent sur ce téléphone. Avec la correction, tu verras ce qui était juste.',
  feuilles_abgeben_frage: 'Rendre la fiche ? Tu ne pourras plus rien changer.',
  feuilles_abgeben_ja: 'Oui, rendre',
  feuilles_abgeben_nein: 'Annuler',
  feuilles_abgegeben: 'Rendue. Avec la correction, tu verras ce qui était juste.',
  feuilles_nicht_abgegeben: 'pas encore rendue',
  feuilles_marque_angefangen: 'commencée',
  feuilles_marque_abgegeben: 'rendue',
  feuilles_weiss_nicht: 'Je ne sais pas',
  feuilles_erst_ausfuellen:
    'Tu pourras rendre la fiche une fois tout rempli. Ce que tu ne sais pas, marque-le par « Je ne sais pas ».',
  feuilles_abgeben_korrektur:
    'Une fois la fiche rendue, tu vois tout de suite ce qui était juste. Les questions à choix fausses reviennent dans « Aujourd’hui ».',
  feuilles_deine_antwort: 'Ta réponse : {antwort}',
  feuilles_offene_bewerten: 'Évaluer les questions ouvertes',

  examen_titre: 'Examen d’entraînement',
  examen_anleitung:
    'Des questions mélangées des chapitres choisis : choix multiples dans les deux sens, notions à écrire et mots à décomposer. Tu ne vois les solutions qu’à la fin. Note sur l’échelle suisse : 6 = meilleure note, réussi dès {note}.',
  examen_anleitung_ohne_woerter:
    'Des questions mélangées des chapitres choisis : choix multiples dans les deux sens et notions à écrire. Tu ne vois les solutions qu’à la fin. Note sur l’échelle suisse : 6 = meilleure note, réussi dès {note}.',
  examen_fragen: 'Questions',
  examen_chrono: 'avec limite de temps ({secondes} s par question)',
  examen_avec_modules: 'aussi des questions de : {modules}',
  examen_kapitel_waehlen: 'Choisir les chapitres ({n} sur {total})',
  examen_alle: 'Tous',
  examen_keine: 'Aucun',
  examen_bisher: 'Déjà abordés',
  examen_starten: 'Commencer l’examen',
  examen_frage: 'Question {n} / {total}',
  examen_beantwortet: 'répondues : {n} / {total}',
  examen_alle_fragen: 'Toutes les questions',
  examen_zur_frage: 'Question {n}',
  examen_frage_beantwortet: 'répondue',
  examen_frage_offen: 'à faire',
  examen_abgeben: 'Rendre',
  examen_jetzt_abgeben: 'Rendre maintenant ? Ce qui est faux revient dans « Aujourd’hui ».',
  examen_ohne_antwort_n:
    'Rendre maintenant ? {n} questions sont sans réponse et comptent comme fausses. Ce qui est faux revient dans « Aujourd’hui ».',
  examen_ohne_antwort_1:
    'Rendre maintenant ? 1 question est sans réponse et compte comme fausse. Ce qui est faux revient dans « Aujourd’hui ».',
  examen_ohne_jede_antwort:
    'Rendre maintenant ? Tu n’as encore répondu à aucune question : l’examen ne comptera pas.',
  examen_leer:
    'Le dernier examen n’avait pas une seule réponse. Il ne compte pas, et rien n’en revient dans « Aujourd’hui ».',
  examen_weiter_beantworten: 'Continuer l’examen',
  examen_laeuft: 'Un examen est en cours',
  examen_verlassen: 'Quitter l’examen',
  examen_zurueck: 'Retour',
  examen_ueberspringen: 'Passer',
  examen_zur_abgabe: 'Vers la remise',
  examen_antwort: 'Réponse',
  examen_antwort_modele: 'Notion …',
  examen_eintippen: 'écrire',
  examen_wort_zerlegen: 'Décomposer le mot',
  examen_schema: 'Schéma',
  examen_was_bedeutet: 'Que signifie « {forme} » ?',
  examen_resultat: 'Résultat',
  examen_bestanden: 'réussi',
  examen_nicht_bestanden: 'échoué',
  examen_punkte: 'Points : {points} sur {questions} ({pourcent} %) · {minutes} min',
  examen_nach_kapitel: 'Par chapitre',
  examen_richtig: 'Justes : {justes} / {total}',
  examen_fehler: 'Fautes ({n})',
  examen_fehler_im_kapitel: '{groupe} · fautes : {n}',
  examen_keine_fehler: 'Aucune faute – excellent !',
  examen_fehler_ueben: 'Revoir les fautes en cartes',
  examen_neue: 'Nouvel examen',

  // Le signalement d'une erreur de contenu (ADR-0016), une fois la question répondue.
  signaler: 'Signaler une erreur',
  signaler_quoi: 'Signaler une erreur : {quoi}',
  signaler_question: 'Qu’est-ce qui ne va pas ?',
  signaler_reponse_fausse: 'La réponse est fausse',
  signaler_reponse_refusee: 'Ma réponse devrait aussi être juste',
  signaler_question_confuse: 'La question n’est pas claire',
  signaler_faute_de_frappe: 'Une faute de frappe',
  signaler_autre: 'Autre chose',
  signaler_annuler: 'Annuler',
  signaler_merci: 'Merci, c’est signalé.',
  signaler_echec: 'Impossible de l’enregistrer. Réessaie.',
  signaler_termes: 'Signaler une erreur sur un terme',

  // Corriger une carte (ADR-0024)
  corriger: 'Modifier',
  corriger_quoi: 'Modifier : {quoi}',
  corriger_titre: 'Modifier la carte',
  corriger_fermer: 'Fermer',
  corriger_chargement: 'La carte se charge…',
  corriger_reessayer: 'Réessayer',
  corriger_pour_tous:
    'Ta modification se montre à tous ceux qui apprennent ce cours. Tu peux l’annuler.',
  corriger_hors_ligne:
    'Sans réseau, la carte ne se modifie pas. Ton texte reste ici tant que le cours est ouvert.',
  corriger_introuvable: 'Cette carte ne se modifie plus.',
  corriger_recto: 'Recto (question)',
  corriger_verso: 'Verso (réponse)',
  corriger_autres_textes: 'Les autres textes de cette carte',
  corriger_une_par_ligne: 'Un texte par ligne.',
  corriger_aide: 'Aide',
  corriger_reponses: 'Aussi juste quand on tape',
  corriger_reponses_aide: 'D’autres écritures du recto, une par ligne.',
  corriger_points: 'Ce que la réponse doit dire',
  corriger_points_aide: 'Deux à quatre points, un par ligne.',
  corriger_en_plus: 'Bien si c’est dit aussi',
  corriger_en_plus_aide: 'Trois points au plus, un par ligne.',
  corriger_a_ne_pas_dire: 'Ce qui serait faux',
  corriger_faux: 'Point faux {n}',
  corriger_pourquoi: 'Pourquoi le point {n} est-il faux ?',
  corriger_fausses_reponses: 'Fausses réponses au choix',
  corriger_faux_termes: 'Faux rectos au choix',
  corriger_questions: 'Les questions d’application de cette carte',
  corriger_questions_aide: 'Elles ne se modifient pas encore ici.',
  corriger_apercu: 'La carte telle qu’elle se verra',
  corriger_meme_question: 'Est-ce la même question, mieux dite ?',
  corriger_oui: 'Oui, la même',
  corriger_non: 'Non, une autre',
  corriger_dis_si_meme: 'Dis encore si c’est la même question.',
  corriger_autre_question:
    'Il faut alors une nouvelle carte : sinon, qui sait déjà celle-ci aurait une autre question comptée comme sue. Les nouvelles cartes ne se font pas encore ici.',
  corriger_a_relire:
    'Les points, les fausses réponses et les questions d’application vont-ils encore avec le nouveau texte ?',
  corriger_montrer: 'Montrer ces textes',
  corriger_relu: 'Oui, je les ai relus.',
  corriger_dis_si_relu: 'Relis d’abord les autres textes de cette carte, et confirme-le.',
  corriger_son: 'Cette carte manquera à l’écoute jusqu’à ce que son enregistrement soit refait.',
  corriger_enregistrer: 'Enregistrer',
  corriger_enregistree:
    'Enregistré. La série en cours montre encore l’ancien texte, la suivante le nouveau.',
  corriger_rien: 'Tu n’as encore rien changé.',
  corriger_changee:
    'Pas enregistré : quelqu’un a modifié cette carte entre-temps. Regarde les deux textes, puis enregistre de nouveau.',
  corriger_conflit: 'Quelqu’un a modifié ce texte entre-temps. Il dit maintenant :',
  corriger_prendre_l_autre: 'Prendre ce texte',
  corriger_vide: '(vide)',
  corriger_refusee: 'Pas enregistré. Ceci ne va pas encore :',
  corriger_les_miennes: 'Tes modifications de cette carte',
  corriger_annuler: 'Annuler la modification du {jour}',
  corriger_annulee: 'Annulée.',
  corriger_etat_active: 'affichée',
  corriger_etat_reportee: 'reprise dans le cours',
  corriger_etat_annulee: 'annulée',
  corriger_etat_ecartee: 'ne va plus avec le cours, n’est pas affichée',
  corriger_etat_absente: 'la carte n’existe plus',
  corriger_un_refus: '{champ} : {raison}',
  corriger_champ_recto: 'Recto',
  corriger_champ_verso: 'Verso',
  corriger_champ_aide: 'Aide',
  corriger_champ_reponses: 'Aussi juste',
  corriger_champ_definition: 'Points de la réponse',
  corriger_champ_distracteurs: 'Mauvais choix',
  corriger_raison_vide: 'Il manque le texte.',
  corriger_raison_trop_long: 'Le texte est trop long.',
  corriger_raison_trop_de_lignes: 'Il y a trop de lignes.',
  corriger_raison_points:
    'Il faut deux à quatre points, trois de plus au maximum, et un point faux devant chaque pourquoi.',
  corriger_raison_question_en_double: 'Une autre carte du chapitre pose déjà cette question.',
  corriger_raison_doublon: 'Deux lignes disent la même chose.',
  corriger_raison_choix_juste: 'Un des mauvais choix est juste.',
  corriger_raison_point_repete: 'Un point répète un autre texte de la carte.',
  corriger_raison_sens_absent: 'Cette carte ne se demande que dans un sens.',
  corriger_raison_autre_carte: 'Avec ce texte, une autre carte ne va plus.',
  corriger_raison_ecartee:
    'Une modification passée de cette carte ne va plus. Le responsable doit l’annuler.',
  corriger_raison_autre: 'Ce texte ne va pas.',

  descente_depart: 'Ta carte de départ',
  descente_cran_1: 'Un cran plus bas',
  descente_cran_2: 'Deux crans plus bas',
  descente_titre: 'Cette carte suppose',
  descente_weiter: 'Continuer',
  descente_zurueck: 'Revenir à « {carte} »',
  descente_bilan_1: 'En chemin, tu as revu 1 notion.',
  descente_bilan_n: 'En chemin, tu as revu {n} notions.',

  niveau_retenir: 'Définition',
  niveau_discerner: 'Un cas',
  niveau_expliquer: 'Expliquer',
  niveau_transferer: 'Situation neuve',
  niveau_points: 'Lesquels avais-tu ?',
  niveau_compte_su: '{n} sur {total} : su',
  niveau_compte_pas_su: '{n} sur {total} : pas encore su',
  niveau_continuer: 'Continuer',
  niveau_touches: 'Espace = retourner',
  niveau_touches_points: 'Espace = cocher · Entrée = continuer',
  definition_indispensable: 'Indispensable',
  definition_en_plus: 'En plus',
  definition_a_ne_pas_dire: 'À ne pas dire',
  definition_su: 'Su : tout l’indispensable y est.',
  definition_manque_1: 'Pas encore su : il manque 1 indispensable.',
  definition_manque_n: 'Pas encore su : il manque {n} indispensables.',
  definition_faux: 'Pas encore su : un point était à ne pas dire.',
  definition_manque_et_faux_1:
    'Pas encore su : il manque 1 indispensable, et un point était à ne pas dire.',
  definition_manque_et_faux_n:
    'Pas encore su : il manque {n} indispensables, et un point était à ne pas dire.',
  horizon_titre: 'Des notions voisines à découvrir',
  horizon_depuis: 'à côté de « {carte} » · {chapitre}',
  horizon_retour: 'Revenir à la fin de la séance',
  niveau_montee_1: '1 notion est montée d’un cran.',
  niveau_montee_n: '{n} notions sont montées d’un cran.',
  mecanisme_ouvrir: 'Comment ça marche ?',
  mecanisme_etages: 'Étages de l’explication',
  mecanisme_idee: 'L’idée',
  mecanisme_formule: 'La formule',
  mecanisme_theorie: 'La théorie',
  mecanisme_suite: 'Suite : {etage}',
  mecanisme_retenir: 'À retenir',
  mecanisme_retour: 'Revenir à la carte',
  mecanisme_retour_recherche: 'Revenir aux résultats',

  progression_dues: 'À revoir aujourd’hui, en tout : {n}.',
  progression_jours: '14 derniers jours',
  progression_jour: '{jour} – réponses : {n}',
  progression_aucune_reponse:
    'Pas encore de réponse. Après ta première séance dans « {onglet} », tu verras ici ce que tu as déjà fait.',
  progression_antworten: 'Réponses au total : {n}',
  progression_serie: 'Jours d’affilée : {n}',
  progression_serie_1: 'Jour d’affilée : 1',
  progression_mots: 'Mots dans « {module} » : {n} sur {total}',
  progression_schemas: 'Structures des schémas : {n} sur {total}',
  progression_textes: '{module} : {n} sur {total}',
  progression_exercices: '{module} – exercices : {n} sur {total}',
  progression_examens: 'Examens d’entraînement',
  progression_examen: 'Points : {points} / {questions} · chapitres : {chapitres} · {minutes} min',
  progression_note: 'Note {note}',
  progression_aucun_examen:
    'Pas encore d’examen d’entraînement – commence-le dans l’onglet « {onglet} ».',
  progression_fehler: 'Voir les fautes ({n})',
  progression_fehler_ohne: 'Sans détail : {n}',
  progression_rebelles: 'Notions difficiles – à revoir',
  progression_fausses: '{n}× faux',
  progression_aucun_rebelle: 'Pas encore de notion difficile.',
};

export type CleTexteCours = keyof typeof de;

/** Les langues de l'interface d'un cours ; tout autre `langue` de manifeste prend l'allemand. */
export type LangueDuCours = 'de' | 'fr';

export const TEXTES_COURS: Record<LangueDuCours, Record<CleTexteCours, string>> = { de, fr };

/** La langue d'interface d'un cours : la sienne si l'interface l'a, l'allemand sinon. */
export function langueDuCours(langue: string): LangueDuCours {
  return langue === 'fr' ? 'fr' : 'de';
}

/** Le nom de chaque langue apprise, dans la langue de l'interface. */
const NOMS: Record<LangueDuCours, Record<LangueApprise, string>> = {
  de: { de: 'Deutsch', en: 'Englisch', fr: 'Französisch' },
  fr: { de: 'allemand', en: 'anglais', fr: 'français' },
};

const enTete = (nom: string) => `${nom[0].toUpperCase()}${nom.slice(1)}`;

/**
 * Ce qu'un cours de langue dit autrement (LG1-D10) : il n'a ni notions ni définitions, mais des cartes
 * et deux langues, que ses libellés nomment. La langue apprise y entre par son nom (LG2-D7) ; l'autre
 * est celle de l'interface.
 */
const TEXTES_DE_LANGUE: Record<
  LangueDuCours,
  (apprise: LangueApprise) => Partial<Record<CleTexteCours, string>>
> = {
  de: (apprise) => ({
    recherche_titre: 'Karte suchen',
    recherche_champ: `${NOMS.de[apprise]} oder Deutsch`,
    heute_rebelles: 'Schwierige Karten ansehen ({n})',
    sens_direct: `${NOMS.de[apprise]} → Deutsch`,
    sens_inverse: `Deutsch → ${NOMS.de[apprise]}`,
    cartes_saisie: `Auf ${NOMS.de[apprise]} eintippen`,
    cartes_saisie_etiquette: `Deine Antwort auf ${NOMS.de[apprise]}`,
    cartes_saisie_modele: `Auf ${NOMS.de[apprise]} …`,
    textes_anleitung: 'Erst die markierten Wörter übersetzen, dann Fragen zum Inhalt beantworten.',
    textes_begriff: 'Wort {n} von {total}: Was bedeutet {forme}?',
    feuilles_hinweis_ziehen: 'Karte ziehen oder antippen, dann das Feld antippen.',
    examen_anleitung: `Gemischte Fragen aus den gewählten Kapiteln: Multiple Choice in beide Richtungen, auf ${NOMS.de[apprise]} eintippen und Wörter zerlegen. Die Lösungen siehst du erst am Ende. Note nach Schweizer Skala: 6 = beste Note, ab {note} bestanden.`,
    examen_anleitung_ohne_woerter: `Gemischte Fragen aus den gewählten Kapiteln: Multiple Choice in beide Richtungen und auf ${NOMS.de[apprise]} eintippen. Die Lösungen siehst du erst am Ende. Note nach Schweizer Skala: 6 = beste Note, ab {note} bestanden.`,
    textes_bilan:
      '{termes_justes} von {termes} Wörtern richtig übersetzt · {questions_justes} von {questions} Inhaltsfragen richtig.',
    examen_antwort_modele: `Auf ${NOMS.de[apprise]} …`,
    signaler_termes: 'Fehler bei einer Karte melden',
    descente_bilan_1: 'Unterwegs 1 vorausgesetzte Karte wiederholt.',
    descente_bilan_n: 'Unterwegs {n} vorausgesetzte Karten wiederholt.',
    niveau_retenir: 'Übersetzung',
    horizon_titre: 'Verwandte neue Karten',
    niveau_montee_1: '1 Karte ist eine Stufe gestiegen.',
    niveau_montee_n: '{n} Karten sind eine Stufe gestiegen.',
    progression_rebelles: 'Schwierige Karten – nochmal ansehen',
    progression_aucun_rebelle: 'Noch keine schwierigen Karten.',
  }),
  fr: (apprise) => ({
    recherche_titre: 'Chercher une carte',
    recherche_champ: `${enTete(NOMS.fr[apprise])} ou français`,
    heute_rebelles: 'Voir les cartes difficiles ({n})',
    sens_direct: `${enTete(NOMS.fr[apprise])} → français`,
    sens_inverse: `Français → ${NOMS.fr[apprise]}`,
    cartes_saisie: `Écrire en ${NOMS.fr[apprise]}`,
    cartes_saisie_etiquette: `Ta réponse en ${NOMS.fr[apprise]}`,
    cartes_saisie_modele: `En ${NOMS.fr[apprise]} …`,
    textes_anleitung:
      'Traduis d’abord les mots en surbrillance, puis réponds aux questions sur le contenu.',
    textes_begriff: 'Mot {n} sur {total} : que signifie {forme} ?',
    feuilles_hinweis_ziehen: 'Fais glisser ou touche une étiquette, puis touche la case.',
    examen_anleitung: `Des questions mélangées des chapitres choisis : choix multiples dans les deux sens, phrases à écrire en ${NOMS.fr[apprise]} et mots à décomposer. Tu ne vois les solutions qu’à la fin. Note sur l’échelle suisse : 6 = meilleure note, réussi dès {note}.`,
    examen_anleitung_ohne_woerter: `Des questions mélangées des chapitres choisis : choix multiples dans les deux sens et phrases à écrire en ${NOMS.fr[apprise]}. Tu ne vois les solutions qu’à la fin. Note sur l’échelle suisse : 6 = meilleure note, réussi dès {note}.`,
    textes_bilan:
      'Mots bien traduits : {termes_justes} sur {termes} · questions sur le contenu justes : {questions_justes} sur {questions}.',
    examen_antwort_modele: `En ${NOMS.fr[apprise]} …`,
    signaler_termes: 'Signaler une erreur sur une carte',
    descente_bilan_1: 'En chemin, tu as revu 1 carte.',
    descente_bilan_n: 'En chemin, tu as revu {n} cartes.',
    niveau_retenir: 'Traduction',
    horizon_titre: 'Des cartes voisines à découvrir',
    niveau_montee_1: '1 carte est montée d’un cran.',
    niveau_montee_n: '{n} cartes sont montées d’un cran.',
    progression_rebelles: 'Cartes difficiles – à revoir',
    progression_aucun_rebelle: 'Pas encore de carte difficile.',
  }),
};

/** Les libellés d'un cours, dans sa langue ; l'allemand pour une langue qui n'en a pas. */
export function textesDuCours(
  langue: string,
  langueApprise: LangueApprise | undefined,
): Record<CleTexteCours, string> {
  const langueDuTexte = langueDuCours(langue);
  const textes = TEXTES_COURS[langueDuTexte];
  return langueApprise === undefined
    ? textes
    : { ...textes, ...TEXTES_DE_LANGUE[langueDuTexte](langueApprise) };
}

/**
 * Les formats d'un cours qui dépendent de sa langue. En allemand, une date en `JJ.MM.AAAA` et la note
 * avec un point. En français, une date en `JJ/MM/AAAA` et la note avec une virgule.
 */
export interface FormatsDuCours {
  /** Un jour `AAAA-MM-JJ` : une étape du Lernplan, une réponse, un examen. */
  date(jour: string): string;
  /** Le nom d'un jour de la semaine, de 1 (lundi) à 7. */
  jourDeSemaine(n: number): string;
  /** Le même jour sans son année, dans une phrase où elle va de soi. */
  jourEtMois(jour: string): string;
  /** Le nom court du mois d'un jour `AAAA-MM-JJ`. */
  mois(jour: string): string;
  /** Une énumération : « a, b et c ». */
  liste(elements: readonly string[]): string;
  /** Une note d'examen, à une décimale. */
  note(note: number): string;
}

function jourEnFrancais(jour: string): string {
  const [annee, mois, jourDuMois] = jour.split('-');
  return `${jourDuMois}/${mois}/${annee}`;
}

/** Les noms de lundi à dimanche dans une langue, celle du cours et non celle de l'appareil. */
function nomDuJour(langue: LangueDuCours): (n: number) => string {
  const format = new Intl.DateTimeFormat(langue, { weekday: 'long', timeZone: 'UTC' });
  // Le 5 janvier 2026 est un lundi.
  return (n) => format.format(Date.UTC(2026, 0, 4 + n));
}

/** Le nom court du mois d'un jour, dans la langue du cours. */
function nomDuMois(langue: LangueDuCours): (jour: string) => string {
  const format = new Intl.DateTimeFormat(langue, { month: 'short', timeZone: 'UTC' });
  return (jour) => format.format(Date.parse(jour));
}

function enumeration(langue: LangueDuCours): (elements: readonly string[]) => string {
  const format = new Intl.ListFormat(langue);
  return (elements) => format.format(elements);
}

const FORMATS: Record<LangueDuCours, FormatsDuCours> = {
  de: {
    date: jourAffiche,
    jourDeSemaine: nomDuJour('de'),
    jourEtMois: (jour) => jourAffiche(jour).slice(0, 6),
    mois: nomDuMois('de'),
    liste: enumeration('de'),
    note: (note) => note.toFixed(1),
  },
  fr: {
    date: jourEnFrancais,
    jourDeSemaine: nomDuJour('fr'),
    jourEtMois: (jour) => jourEnFrancais(jour).slice(0, 5),
    mois: nomDuMois('fr'),
    liste: enumeration('fr'),
    note: (note) => note.toFixed(1).replace('.', ','),
  },
};

/** Les formats dans la langue d'un cours ; ceux de l'allemand pour une langue qui n'en a pas. */
export function formatsDuCours(langue: string): FormatsDuCours {
  return FORMATS[langueDuCours(langue)];
}

/**
 * Le modèle avec chaque repère `{nom}` remplacé par sa valeur. Un repère sans valeur reste tel
 * quel, et une valeur n'est jamais relue comme un modèle.
 */
export function formater(modele: string, valeurs: Record<string, string | number>): string {
  return modele.replace(/\{([a-z_]+)\}/g, (repere, nom: string) =>
    Object.hasOwn(valeurs, nom) ? String(valeurs[nom]) : repere,
  );
}

/** Une phrase telle qu'un nom accessible la dit : chaque « ___ » y devient « Lücke n ». */
export function phraseLue(texte: string, t: Record<CleTexteCours, string>): string {
  return morceauxDePhrase(texte).reduce(
    (lue, morceau, n) => lue + formater(t.feuilles_luecke, { n }) + morceau,
  );
}
