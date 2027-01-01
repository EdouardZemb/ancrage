/*
 * Les libellés de l'interface, en allemand et en français, avec exactement les mêmes clés (le test
 * `textes_memes_cles_en_de_et_fr` le vérifie). Aucun texte de cours ici : les titres des cours
 * viennent de l'API à l'exécution (invariant 3). Seule l'administration est en français
 * seulement : ses libellés sont dans `textesAdmin`.
 */
import { NOM_AFFICHE_MAX, NOM_GROUPE_MAX } from '../domaine/nom-affiche.js';

export type Langue = 'de' | 'fr';

/** Les langues de l'interface, dans l'ordre des boutons qui les choisissent. */
export const LANGUES: readonly Langue[] = ['de', 'fr'];

const fr = {
  // Commun
  chargement: 'Chargement…',
  serveur_injoignable: 'Serveur injoignable',
  version_appareil: 'Appareil : {revision}',
  reessayer: 'Réessayer',
  retour_accueil: '← Accueil',
  retour: '← Retour',

  // Les nouveautés après une mise à jour (lot A1)
  nouveautes_titre: 'Quoi de neuf',
  nouveautes_suite: 'Autres nouveautés ({n})',
  nouveautes_notice: 'La page « Confidentialité » a changé elle aussi.',
  nouveautes_lire_la_notice: 'La lire',
  nouveautes_compris: 'Compris',

  // L'écran dont l'affichage a échoué, sous le filet de `MiseEnPage` (1e-D13)
  ecran_en_erreur: 'Cet écran n’a pas pu s’afficher.',
  recharger: 'Recharger',

  // Erreurs de l'API et de la passkey : `erreur_<code>` pour chaque code de `api.ts`
  erreur_inconnue: 'Une erreur est survenue. Réessaie dans un instant.',
  erreur_reseau: 'Le serveur ne répond pas. Vérifie ta connexion, puis réessaie.',
  erreur_trop_de_requetes: 'Trop de tentatives. Attends une minute, puis réessaie.',
  erreur_lien_invalide:
    'Ce lien n’est plus valable : il a expiré ou il a déjà servi. Demande-en un nouveau.',
  erreur_connexion_impossible:
    'Connexion impossible avec cette passkey. Réessaie, ou demande un lien de secours.',
  erreur_requete: 'La demande a été refusée. Vérifie les informations saisies.',
  erreur_introuvable: 'Cet élément n’existe plus. Recharge la page.',
  erreur_non_connecte: 'Ta session a pris fin. Reconnecte-toi.',
  erreur_autre_personne: 'Une autre personne est connectée sur cet appareil. Reconnecte-toi.',
  erreur_derniere_passkey:
    'C’est ta dernière passkey : elle ne peut pas être supprimée, sinon tu perdrais l’accès. Ajoute d’abord une passkey sur un autre appareil.',
  erreur_proprietaire: 'Le compte du propriétaire ne se supprime pas depuis l’application.',
  erreur_interne: 'Erreur du serveur. Réessaie plus tard.',
  passkey_annulee: 'Opération annulée. Appuie de nouveau sur le bouton pour réessayer.',
  passkey_deja_enregistree: 'Une passkey d’ancrage existe déjà sur cet appareil.',
  passkey_echec:
    'La passkey n’a pas pu être utilisée sur cet appareil. Vérifie que le verrouillage de l’écran est activé, puis réessaie.',

  // Connexion
  connexion_titre: 'Connexion',
  connexion_aide: 'Utilise la passkey enregistrée sur cet appareil.',
  connexion_bouton: 'Se connecter avec une passkey',
  connexion_en_cours: 'Connexion…',
  connexion_sans_passkey:
    'Pas encore de passkey sur cet appareil ? Ouvre le lien d’invitation que tu as reçu. S’il a déjà servi, demande un lien de secours à la personne qui t’a invité.',
  connexion_sans_reponse:
    'Aucune passkey n’a été utilisée. Réessaie, ou suis l’indication ci-dessous si cet appareil n’en a pas.',
  // Affiché sur l'écran de connexion après la suppression du compte (`/connexion?compte=supprime`).
  compte_supprime: 'Ton compte a été supprimé.',
  // Le compte a été supprimé depuis un autre appareil, et celui-ci s'est vidé (2d-D6).
  compte_supprime_appareil_vide: 'Ton compte a été supprimé. Cet appareil a été vidé.',
  // Le compte est supprimé, mais l'appareil n'a pas pu effacer ses données (1e-R14). « cet
  // appareil », comme ailleurs dans ce fichier (1f-D13).
  compte_supprime_appareil_non_efface:
    'Ton compte a été supprimé, mais les données de cet appareil n’ont pas pu être effacées : efface les données du site dans les réglages du navigateur.',

  // Invitation et lien de secours
  invitation_titre: 'Bienvenue',
  invitation_intro:
    'Choisis le nom affiché dans ancrage, puis crée ta passkey : elle remplace le mot de passe et se déverrouille avec ton téléphone.',
  invitation_deja_un_compte: 'Le compte de « {nom} » est déjà sur cet appareil.',
  invitation_mes_cours: 'Aller à mes cours',
  invitation_autre_compte_aide:
    'Un autre compte repart de zéro : la progression de celui-ci n’y est pas reprise.',
  invitation_autre_compte: 'Créer un autre compte',
  // Avant la fenêtre du téléphone, sur l'invitation comme sur un lien (M18-D3).
  passkey_explication:
    'L’appareil va te demander ton empreinte, ton visage ou ton code. Ils ne le quittent pas : ancrage ne les reçoit jamais.',
  // Le lien ne peut pas servir (`lien-recu.tsx`).
  lien_deja_un_compte: 'Tu as déjà créé ton compte ? Connecte-toi avec ta passkey.',
  lien_sans_passkey:
    'Ce navigateur ne sait pas créer de passkey. Ouvre ce lien dans Safari ou Chrome.',
  lien_titre: 'Nouvel appareil',
  lien_intro: 'Crée une passkey sur cet appareil pour retrouver ton compte.',
  nom_affiche: 'Nom affiché',
  nom_requis: `Écris un nom de ${NOM_AFFICHE_MAX} caractères au plus, sans caractère invisible.`,
  nom_trop_long: 'Ce nom a {n} caractères : {k} de trop.',
  langue_choix: 'Langue',
  langue_de: 'Deutsch',
  langue_fr: 'Français',
  creer_passkey: 'Créer ma passkey',
  creation_en_cours: 'Création…',

  // En-tête : le lien vers le compte
  compte_lien: 'Compte',
  // Pied de page : le lien vers la notice de confidentialité, sur tous les écrans (1e-D15)
  notice_lien: 'Confidentialité',
  // La notice sans réseau, et sans copie sur l'appareil (S1-D8, S1-D9)
  notice_hors_ligne: 'Cette page s’affiche quand l’appareil est en ligne.',
  notice_sommaire: 'Sommaire',

  // La session vue de l'appareil (décisions 14 et 15) : le bandeau au-dessus de chaque écran, et
  // le démarrage sans réseau d'un appareil qui ne connaît personne.
  session_hors_ligne: 'Hors ligne – tes réponses seront synchronisées plus tard',
  adresse_fausse: 'Cette adresse n’existe pas. Voici la page la plus proche.',
  session_expiree: 'Session expirée – reconnecte-toi',
  seulement_en_ligne:
    'Sans connexion, une partie de cette page attend. Dès que le réseau revient, tout reprend.',
  deconnexion_hors_ligne: 'La déconnexion attend le retour de la connexion.',
  se_reconnecter: 'Se reconnecter',
  sans_connexion: 'Pas de connexion',
  // L'appareil n'a pas pu être réservé à la personne qui se connecte (R35).
  stockage_en_echec:
    'Cet appareil n’a pas pu effacer les données de la personne précédente. Recharge la page pour réessayer.',

  // Compte
  bonjour: 'Bonjour',
  cours_titre: 'Mes cours',
  cours_aucun: 'Aucun cours pour le moment.',
  // L'accueil, avec plusieurs cours (P1-D2) : ce que dit chacun. `{n}` est mis par `formater`.
  accueil_dues: 'Aujourd’hui : {n} à revoir',
  accueil_rien: 'Aujourd’hui : rien à revoir',
  accueil_pas_commence: 'Pas encore commencé',
  accueil_non_synchronise: 'Pas encore synchronisé',
  accueil_absent: 'Pas encore sur cet appareil',
  appareils_titre: 'Mes appareils',
  admin_lien: 'Administration',
  // Le nombre d'éléments signalés, à côté du lien vers l'administration (AD2-D3).
  admin_signalements: '{n} erreurs signalées',
  admin_signalements_un: '1 erreur signalée',
  deconnexion: 'Se déconnecter',
  // La déconnexion n'efface rien tant que des réponses n'ont pas pu partir pour une cause
  // passagère ; le message dit laquelle, et quoi faire (R31b).
  deconnexion_attente_reseau:
    'Des réponses n’ont pas encore été envoyées, rien n’a été effacé. Vérifie ta connexion, puis réessaie.',
  deconnexion_attente_session:
    'Des réponses n’ont pas encore été envoyées, rien n’a été effacé. Reconnecte-toi pour les envoyer, puis déconnecte-toi.',
  deconnexion_attente_serveur:
    'Des réponses n’ont pas encore été envoyées, rien n’a été effacé. Le serveur ne les a pas reçues : réessaie dans un instant.',
  // Le bouton qui suit un de ces messages : se déconnecter quand même, en perdant les réponses en
  // attente (1e-D11). `{n}` : leur nombre, mis par `formater`. Une seule réponse a ses formes
  // (`_une`, 1e-R10), comme `synchro_une_en_attente` des textes du cours.
  deconnexion_abandonner: 'Se déconnecter et abandonner {n} réponses',
  deconnexion_abandonner_une: 'Se déconnecter et abandonner 1 réponse',
  deconnexion_abandonner_confirmer: 'Confirmer : {n} réponses seront perdues',
  deconnexion_abandonner_confirmer_une: 'Confirmer : 1 réponse sera perdue',
  langue_interface: 'Langue de l’interface',
  langue_des_cours: 'Un cours garde sa propre langue.',
  // L'invitation à poser l'application sur l'écran d'accueil, à la fin d'une séance (U2-D29). Les
  // noms entre guillemets sont ceux des systèmes : « Partager » est sous « … » depuis iOS 26. En
  // allemand, l'entrée a changé de nom d'une version à l'autre : la phrase n'en cite que le mot sûr.
  installer_phrase:
    'Pose l’application sur ton écran d’accueil : elle s’ouvre alors d’un seul geste.',
  installer_bouton: 'Installer',
  installer_partage:
    'Ouvre « Partager » dans ton navigateur (parfois sous « … »), puis choisis « Sur l’écran d’accueil ».',
  installer_menu:
    'Le menu de ton navigateur le propose peut-être : « Ajouter à l’écran d’accueil » ou « Installer ».',
  installer_fermer: 'Ne plus proposer',
  // Le mode clair ou sombre de cet appareil (`apparence.ts`).
  apparence: 'Apparence',
  apparence_light: 'Clair',
  apparence_dark: 'Sombre',
  apparence_telephone: 'Comme le téléphone',
  enregistrer: 'Enregistrer',
  // Les données de la personne (1e-D4, 1e-D5) : leur export, et la suppression du compte. La
  // suppression vide le serveur et cet appareil ; les autres appareils se vident à leur prochain
  // contact avec le serveur, dans les 100 jours de la session, sinon ils gardent leur copie
  // jusqu'à la déconnexion (2d-D5).
  compte_bloc_personne: 'Ton nom et tes appareils',
  compte_bloc_apparence: 'Apparence et langue',
  compte_bloc_donnees: 'Tes données et la déconnexion',
  export_lien: 'Télécharger mes données',
  suppression_bouton: 'Supprimer mon compte',
  suppression_question: 'Supprimer ton compte, {nom} ?',
  suppression_perte: 'Ta progression et tes passkeys sont effacées, sans retour possible.',
  suppression_confirmer: 'Confirmer la suppression',
  suppression_explication:
    'Ton compte, ta progression et tes passkeys sont effacés du serveur tout de suite et définitivement, et cet appareil est vidé. Tes autres appareils se vident à leur prochain contact avec le serveur, s’ils le font dans les 100 jours ; au-delà, ils gardent leur copie jusqu’à ce que tu t’y déconnectes. Les sauvegardes gardent tes données encore 90 jours environ.',
  // La suppression a échoué faute de réponse, ou trouve la session partie : le serveur a pu
  // supprimer le compte sans que le téléphone le sache, et rien n'est effacé ici. La déconnexion,
  // au besoin en abandonnant la file, efface l'appareil (I2).
  suppression_erreur_reseau:
    'Le serveur ne répond pas : ton compte a peut-être déjà été supprimé. Réessaie quand tu as du réseau. Si c’est le cas, touche « Se déconnecter » pour effacer cet appareil, au besoin en abandonnant les réponses en attente.',
  suppression_erreur_non_connecte:
    'Ta session a pris fin : ton compte a peut-être déjà été supprimé. Touche « Se déconnecter » pour effacer cet appareil, au besoin en abandonnant les réponses en attente.',

  // Un cours que le serveur ne connaît pas, ou plus pour cette personne : la langue du cours
  // n'étant pas connue, le message est dans celle de la personne.
  cours_introuvable: 'Cours introuvable.',
  // Le serveur a servi le cours sous une forme que cette version de l'application ne sait pas
  // afficher (un retour arrière), et l'appareil n'en a pas de copie.
  cours_indisponible: 'Cours indisponible pour le moment.',

  // Appareils
  sessions_titre: 'Appareils connectés',
  passkeys_titre: 'Passkeys',
  passkeys_aide: 'Une passkey ouvre ton compte sur chaque appareil qui la connaît.',
  passkey_seule:
    'C’est ta seule passkey. Tu pourras la supprimer quand un autre appareil aura la sienne.',
  cet_appareil: 'Cet appareil',
  appareil_autre: 'Autre appareil',
  depuis: 'Depuis le',
  derniere_activite: 'Dernière activité',
  derniere_reconnexion: 'Dernière reconnexion',
  aucune_reconnexion: 'Aucune reconnexion depuis',
  deconnecter: 'Déconnecter',
  supprimer: 'Supprimer',
  // Le second temps d'une action à confirmer (`BoutonConfirme`).
  confirmer: 'Confirmer ?',
  // Le bouton qui referme le panneau d'un geste grave (`ActionProtegee`).
  annuler: 'Annuler',
  lien_autre_appareil: 'Lien pour un autre appareil',
  lien_autre_appareil_aide:
    'Essaie d’abord « Se connecter avec une passkey » sur l’autre appareil : s’il utilise le même compte Google ou Apple, cela suffit. Sinon, ouvre-y ce lien pour créer une passkey. Il est valable 24 heures et ne sert qu’une fois.',
  lien_code_qr: 'Ou scanne ce code avec l’appareil photo de l’autre appareil.',
  // Le lien actif, que la personne peut annuler : un seul à la fois (1e-D7). `{date}` : son échéance.
  lien_actif: 'Un lien est actif jusqu’au {date}.',
  lien_annuler: 'Annuler le lien',
  lien_remplace: 'Créer un lien annule le précédent.',

  // Partage d'un lien
  lien_secret: 'Ce lien donne accès à un compte : ne le montre à personne d’autre.',
  partager: 'Partager',
  copier: 'Copier le lien',
  lien_copie: 'Lien copié.',
  copie_impossible: 'Copie impossible. Sélectionne le lien et copie-le à la main.',
} as const;

export type CleTexte = keyof typeof fr;

const de: Record<CleTexte, string> = {
  chargement: 'Wird geladen …',
  serveur_injoignable: 'Server nicht erreichbar',
  version_appareil: 'Gerät: {revision}',
  reessayer: 'Erneut versuchen',
  retour_accueil: '← Startseite',
  retour: '← Zurück',

  nouveautes_titre: 'Was ist neu',
  nouveautes_suite: 'Weitere Neuerungen ({n})',
  nouveautes_notice: 'Auch die Seite «Datenschutz» hat sich geändert.',
  nouveautes_lire_la_notice: 'Jetzt lesen',
  nouveautes_compris: 'Verstanden',

  ecran_en_erreur: 'Diese Seite konnte nicht angezeigt werden.',
  recharger: 'Neu laden',

  erreur_inconnue: 'Es ist ein Fehler aufgetreten. Versuche es gleich noch einmal.',
  erreur_reseau: 'Der Server antwortet nicht. Prüfe deine Verbindung und versuche es erneut.',
  erreur_trop_de_requetes: 'Zu viele Versuche. Warte eine Minute und versuche es dann erneut.',
  erreur_lien_invalide:
    'Dieser Link ist nicht mehr gültig: Er ist abgelaufen oder wurde schon benutzt. Fordere einen neuen an.',
  erreur_connexion_impossible:
    'Anmeldung mit diesem Passkey nicht möglich. Versuche es erneut oder fordere einen Notfall-Link an.',
  erreur_requete: 'Die Anfrage wurde abgelehnt. Prüfe deine Eingaben.',
  erreur_introuvable: 'Dieses Element gibt es nicht mehr. Lade die Seite neu.',
  erreur_non_connecte: 'Deine Sitzung ist beendet. Melde dich erneut an.',
  erreur_autre_personne:
    'Auf diesem Gerät ist eine andere Person angemeldet. Melde dich erneut an.',
  erreur_derniere_passkey:
    'Das ist dein letzter Passkey. Er kann nicht gelöscht werden, sonst verlierst du den Zugang. Füge zuerst auf einem anderen Gerät einen Passkey hinzu.',
  erreur_proprietaire: 'Das Konto des Eigentümers kann nicht in der App gelöscht werden.',
  erreur_interne: 'Serverfehler. Versuche es später noch einmal.',
  passkey_annulee:
    'Abgebrochen. Tippe erneut auf die Schaltfläche, um es noch einmal zu versuchen.',
  passkey_deja_enregistree: 'Auf diesem Gerät gibt es schon einen ancrage-Passkey.',
  passkey_echec:
    'Der Passkey konnte auf diesem Gerät nicht verwendet werden. Prüfe, ob die Bildschirmsperre aktiviert ist, und versuche es erneut.',

  connexion_titre: 'Anmelden',
  connexion_aide: 'Verwende den Passkey, der auf diesem Gerät gespeichert ist.',
  connexion_bouton: 'Mit Passkey anmelden',
  connexion_en_cours: 'Anmeldung …',
  connexion_sans_passkey:
    'Noch kein Passkey auf diesem Gerät? Öffne den Einladungslink, den du bekommen hast. Wurde er schon benutzt, bitte die Person, die dich eingeladen hat, um einen Notfall-Link.',
  connexion_sans_reponse:
    'Es wurde kein Passkey benutzt. Versuche es noch einmal. Hat dieses Gerät keinen, folge dem Hinweis unten.',
  compte_supprime: 'Dein Konto wurde gelöscht.',
  compte_supprime_appareil_vide: 'Dein Konto wurde gelöscht. Dieses Gerät wurde geleert.',
  compte_supprime_appareil_non_efface:
    'Dein Konto wurde gelöscht, aber die Daten auf diesem Gerät konnten nicht gelöscht werden: Lösche die Websitedaten in den Einstellungen des Browsers.',

  invitation_titre: 'Willkommen',
  invitation_intro:
    'Wähle den Namen, der in ancrage angezeigt wird, und erstelle dann deinen Passkey. Er ersetzt das Passwort und wird mit deinem Handy entsperrt.',
  invitation_deja_un_compte: 'Das Konto von «{nom}» ist schon auf diesem Gerät.',
  invitation_mes_cours: 'Zu meinen Kursen',
  invitation_autre_compte_aide:
    'Ein anderes Konto beginnt bei null: Der Lernfortschritt von diesem wird nicht übernommen.',
  invitation_autre_compte: 'Anderes Konto erstellen',
  passkey_explication:
    'Das Gerät fragt gleich nach Fingerabdruck, Gesicht oder Code. Sie bleiben auf dem Gerät: ancrage bekommt sie nie.',
  lien_deja_un_compte: 'Hast du dein Konto schon erstellt? Melde dich mit deinem Passkey an.',
  lien_sans_passkey:
    'Dieser Browser kann keinen Passkey erstellen. Öffne diesen Link in Safari oder Chrome.',
  lien_titre: 'Neues Gerät',
  lien_intro: 'Erstelle auf diesem Gerät einen Passkey, um dein Konto wiederzufinden.',
  nom_affiche: 'Anzeigename',
  nom_requis: `Gib einen Namen mit höchstens ${NOM_AFFICHE_MAX} Zeichen ein, ohne unsichtbare Zeichen.`,
  nom_trop_long: 'Dieser Name hat {n} Zeichen: {k} zu viel.',
  langue_choix: 'Sprache',
  langue_de: 'Deutsch',
  langue_fr: 'Français',
  creer_passkey: 'Meinen Passkey erstellen',
  creation_en_cours: 'Wird erstellt …',

  compte_lien: 'Konto',
  notice_lien: 'Datenschutz',
  notice_hors_ligne: 'Diese Seite erscheint, wenn das Gerät online ist.',
  notice_sommaire: 'Inhalt',

  session_hors_ligne: 'Offline – deine Antworten werden später synchronisiert',
  adresse_fausse: 'Diese Adresse gibt es nicht. Du siehst die nächstliegende Seite.',
  session_expiree: 'Sitzung abgelaufen – bitte neu anmelden',
  seulement_en_ligne:
    'Ohne Verbindung wartet ein Teil dieser Seite. Sobald du wieder online bist, geht es weiter.',
  deconnexion_hors_ligne: 'Abmelden geht erst wieder mit Verbindung.',
  se_reconnecter: 'Neu anmelden',
  sans_connexion: 'Keine Verbindung',
  stockage_en_echec:
    'Dieses Gerät konnte die Daten der vorherigen Person nicht löschen. Lade die Seite neu, um es erneut zu versuchen.',

  bonjour: 'Hallo',
  cours_titre: 'Meine Kurse',
  cours_aucun: 'Im Moment keine Kurse.',
  accueil_dues: 'Heute {n} fällig',
  accueil_rien: 'Heute nichts fällig',
  accueil_pas_commence: 'Noch nicht begonnen',
  accueil_non_synchronise: 'Noch nicht abgeglichen',
  accueil_absent: 'Noch nicht auf diesem Gerät',
  appareils_titre: 'Meine Geräte',
  admin_lien: 'Administration',
  admin_signalements: '{n} gemeldete Fehler',
  admin_signalements_un: '1 gemeldeter Fehler',
  deconnexion: 'Abmelden',
  deconnexion_attente_reseau:
    'Einige Antworten wurden noch nicht gesendet, es wurde nichts gelöscht. Prüfe deine Verbindung und versuche es erneut.',
  deconnexion_attente_session:
    'Einige Antworten wurden noch nicht gesendet, es wurde nichts gelöscht. Melde dich erneut an, damit sie gesendet werden, und melde dich dann ab.',
  deconnexion_attente_serveur:
    'Einige Antworten wurden noch nicht gesendet, es wurde nichts gelöscht. Der Server hat sie nicht erhalten: Versuche es gleich noch einmal.',
  deconnexion_abandonner: 'Abmelden und {n} Antworten verwerfen',
  deconnexion_abandonner_une: 'Abmelden und 1 Antwort verwerfen',
  deconnexion_abandonner_confirmer: 'Bestätigen: {n} Antworten gehen verloren',
  deconnexion_abandonner_confirmer_une: 'Bestätigen: 1 Antwort geht verloren',
  langue_interface: 'Sprache der Oberfläche',
  langue_des_cours: 'Ein Kurs bleibt in seiner eigenen Sprache.',
  installer_phrase:
    'Lege die App auf deinen Startbildschirm: Dann öffnest du sie mit einem Tippen.',
  installer_bouton: 'Installieren',
  installer_partage:
    'Öffne in deinem Browser «Teilen» (manchmal unter «…») und wähle dort den Eintrag mit «Home-Bildschirm».',
  installer_menu:
    'Vielleicht bietet es das Menü deines Browsers an: «Zum Startbildschirm hinzufügen» oder «Installieren».',
  installer_fermer: 'Nicht mehr anzeigen',
  apparence: 'Darstellung',
  apparence_light: 'Hell',
  apparence_dark: 'Dunkel',
  apparence_telephone: 'Wie das Gerät',
  enregistrer: 'Speichern',
  compte_bloc_personne: 'Dein Name und deine Geräte',
  compte_bloc_apparence: 'Darstellung und Sprache',
  compte_bloc_donnees: 'Deine Daten und Abmelden',
  export_lien: 'Meine Daten herunterladen',
  suppression_bouton: 'Mein Konto löschen',
  suppression_question: 'Dein Konto löschen, {nom}?',
  suppression_perte: 'Dein Lernfortschritt und deine Passkeys werden unwiderruflich gelöscht.',
  suppression_confirmer: 'Löschen bestätigen',
  suppression_explication:
    'Dein Konto, dein Lernfortschritt und deine Passkeys werden sofort und endgültig vom Server gelöscht, und dieses Gerät wird geleert. Deine anderen Geräte leeren sich, sobald sie das nächste Mal den Server erreichen, sofern das innert 100 Tagen geschieht. Erreichen sie ihn erst später, behalten sie ihre Kopie, bis du dich dort abmeldest. Die Sicherungskopien enthalten deine Daten noch etwa 90 Tage.',
  suppression_erreur_reseau:
    'Der Server antwortet nicht: Dein Konto wurde vielleicht schon gelöscht. Versuche es erneut, sobald du eine Verbindung hast. Wenn es gelöscht ist, tippe auf «Abmelden», um dieses Gerät zu leeren, und verwirf falls nötig die wartenden Antworten.',
  suppression_erreur_non_connecte:
    'Deine Sitzung ist beendet: Dein Konto wurde vielleicht schon gelöscht. Tippe auf «Abmelden», um dieses Gerät zu leeren, und verwirf falls nötig die wartenden Antworten.',

  cours_introuvable: 'Kurs nicht gefunden.',
  cours_indisponible: 'Kurs zurzeit nicht verfügbar.',

  sessions_titre: 'Angemeldete Geräte',
  passkeys_titre: 'Passkeys',
  passkeys_aide: 'Ein Passkey öffnet dein Konto auf jedem Gerät, das ihn kennt.',
  passkey_seule:
    'Das ist dein einziger Passkey. Du kannst ihn löschen, sobald ein anderes Gerät einen eigenen hat.',
  cet_appareil: 'Dieses Gerät',
  appareil_autre: 'Anderes Gerät',
  depuis: 'Seit dem',
  derniere_activite: 'Zuletzt aktiv',
  derniere_reconnexion: 'Zuletzt zum Anmelden benutzt',
  aucune_reconnexion: 'Seither keine neue Anmeldung',
  deconnecter: 'Abmelden',
  supprimer: 'Löschen',
  confirmer: 'Bestätigen?',
  annuler: 'Abbrechen',
  lien_autre_appareil: 'Link für ein anderes Gerät',
  lien_autre_appareil_aide:
    'Versuche auf dem anderen Gerät zuerst «Mit Passkey anmelden»: Benutzt es dasselbe Google- oder Apple-Konto, reicht das. Sonst öffne dort diesen Link, um einen Passkey zu erstellen. Er ist 24 Stunden gültig und kann nur einmal benutzt werden.',
  lien_code_qr: 'Oder scanne diesen Code mit der Kamera des anderen Geräts.',
  lien_actif: 'Ein Link ist gültig bis {date}.',
  lien_annuler: 'Link widerrufen',
  lien_remplace: 'Ein neuer Link ersetzt den vorherigen.',

  lien_secret: 'Dieser Link gibt Zugang zu einem Konto. Zeige ihn niemandem sonst.',
  partager: 'Teilen',
  copier: 'Link kopieren',
  lien_copie: 'Link kopiert.',
  copie_impossible: 'Kopieren nicht möglich. Markiere den Link und kopiere ihn von Hand.',
};

export const textes: Record<Langue, Record<CleTexte, string>> = { de, fr };

/** Les libellés de l'administration, en français seulement (décision 2). */
export const textesAdmin = {
  admin_titre: 'Administration',
  admin_sommaire: 'Sections',
  erreur_nom_deja_pris: 'Un groupe porte déjà ce nom, aux majuscules près.',
  erreur_groupe_utilise:
    'Ce groupe a encore un membre ou un droit : retire-les d’abord. La liste n’était pas à jour.',
  erreur_cours_a_verifier_sans_derogation:
    'Ce cours contient des éléments « à vérifier » : il ne peut pas être ouvert à un groupe tant que son manifeste ne porte pas de dérogation de diffusion écrite. Il peut être ouvert à des personnes nommément.',

  personnes_titre: 'Personnes',
  proprietaire: 'propriétaire',
  groupes_de: 'Groupes',
  cours_de: 'Cours',
  par_un_groupe: 'par un groupe',
  par_un_groupe_suspendu: 'par un groupe, suspendu',
  appareils_connectes: 'Appareils connectés',
  un_appareil: '1 appareil',
  n_appareils: '{n} appareils',
  activite_inconnue: 'inconnue, aucun appareil connecté',
  aucun: 'aucun',
  // La phrase d'un geste réussi (AD2-D6).
  fait_appareils: 'Les appareils de {nom} sont déconnectés.',
  fait_passkey: 'La passkey de {nom} est retirée.',
  fait_compte: 'Le compte de {nom} est supprimé.',
  fait_invitation_annulee: 'L’invitation est annulée : son lien ne s’ouvre plus.',
  fait_groupe_renomme: 'Le groupe s’appelle maintenant « {groupe} ».',
  fait_groupe_supprime: 'Le groupe « {groupe} » est supprimé.',
  fait_groupe: 'Le groupe « {groupe} » est créé.',
  fait_membre_ajoute: '{nom} est dans le groupe « {groupe} ».',
  fait_membre_retire: '{nom} n’est plus dans le groupe « {groupe} ».',
  fait_droit_ouvert: '« {cours} » est ouvert à « {sujet} ».',
  fait_droit_retire: 'Le droit de « {sujet} » sur « {cours} » est retiré.',
  fait_signalements: 'Les signalements de « {nom} » sont effacés.',
  lien_secours: 'Lien de secours',
  lien_secours_aide: 'Un nouveau lien de secours annule le précédent.',
  // Deux personnes du même nom (AD3-D5) : la date de leur compte les distingue.
  homonyme: '{nom} (compte du {date})',
  tous_les_cours: 'tous les cours',
  lien_secours_pret:
    'Lien de secours pour cette personne : valable 24 heures, une seule utilisation. Il lui ajoute une passkey et ouvre sa session.',
  deconnecter_appareils: 'Déconnecter ses appareils',
  passkeys_titre: 'Passkeys',
  aucune_passkey: 'Aucune passkey',
  retirer_passkey: 'Retirer la passkey',
  supprimer_compte: 'Supprimer le compte',
  // Les panneaux des gestes graves (AD1-D3) : la question, ce qui est perdu, puis le bouton.
  retirer_passkey_question: 'Retirer cette passkey de {nom} ?',
  retirer_passkey_perte: 'Elle n’ouvrira plus ce compte.',
  retirer_passkey_derniere: 'C’est sa dernière passkey : il lui faudra un lien de secours.',
  retirer_passkey_un_appareil:
    'Son appareil connecté le reste : touche « Déconnecter ses appareils » pour le fermer aussi.',
  retirer_passkey_appareils:
    'Ses {n} appareils connectés le restent : touche « Déconnecter ses appareils » pour les fermer aussi.',
  retirer_passkey_confirmer: 'Retirer',
  passkey_derniere_proprietaire:
    'Ta dernière passkey ne se retire pas : tu ne pourrais plus te connecter.',
  supprimer_compte_question: 'Supprimer le compte de {nom} ?',
  supprimer_compte_perte:
    'Sa progression, ses passkeys et ses droits sont effacés tout de suite, sans retour possible.',
  supprimer_compte_confirmer: 'Supprimer définitivement',

  inviter_titre: 'Inviter quelqu’un',
  inviter_aide:
    'Le lien est valable 7 jours et ne sert qu’une fois. Les groupes et les cours cochés sont appliqués à la création du compte ; les cours sont ouverts à la personne elle-même, pas à un groupe.',
  inviter_groupes: 'Entrer dans les groupes',
  inviter_cours: 'Ouvrir les cours',
  inviter_creer: 'Créer une invitation',
  inviter_prete: 'Invitation prête. Le lien n’est affiché qu’une fois : envoie-le maintenant.',

  inviter_sans_cours_question: 'Créer une invitation sans aucun cours ?',
  inviter_sans_cours_perte:
    'La personne arriverait sur un compte vide. Coche plutôt un cours, ou un groupe qui en a un.',
  inviter_sans_cours_confirmer: 'Créer quand même',
  invitations_titre: 'Invitations en attente',
  invitations_aide: 'Le lien ne se réaffiche pas : annule l’invitation, puis crées-en une autre.',
  invitations_aucune: 'Aucune invitation en attente.',
  invitation_expire: 'Valable jusqu’au {date}',
  invitation_annuler: 'Annuler l’invitation',

  groupes_titre: 'Groupes',
  groupes_aide: 'Un groupe se supprime quand il n’a plus ni membre ni droit.',
  groupe_nom_trop_long: `Un nom de groupe a ${NOM_GROUPE_MAX} caractères au plus, et rien d’invisible.`,
  groupe_renommer: 'Renommer',
  groupe_nouveau_nom: 'Nouveau nom',
  groupe_supprimer: 'Supprimer le groupe',
  groupe_nom: 'Nom du groupe',
  groupe_creer: 'Créer le groupe',
  groupe_aucun: 'Aucun groupe.',
  groupe_sans_membre: 'Aucun membre.',
  membre_choisir: 'Ajouter une personne…',
  membre_ajouter: 'Ajouter',
  retirer: 'Retirer',
  retirer_membre_question: 'Retirer {nom} du groupe « {groupe} » ?',
  retirer_membre_perte: 'Cette personne perd : {cours}.',
  retirer_membre_sans_perte: 'Cette personne ne perd aucun cours.',
  retirer_membre_confirmer: 'Retirer du groupe',
  progression_gardee: 'La progression est gardée, et revient si le cours est rouvert.',

  droits_titre: 'Droits sur les cours',
  droits_aide:
    'Un droit ouvre un cours à une personne ou à un groupe ; toi, tu les as déjà tous. Un cours aux éléments « à vérifier » ne s’ouvre à un groupe qu’avec la dérogation écrite dans son cours.yaml.',
  droit_cours: 'Cours',
  droit_sujet: 'Ouvrir à',
  droit_choisir: 'Choisir…',
  droit_personnes: 'Personnes',
  droit_groupes: 'Groupes',
  droit_ouvrir: 'Ouvrir le cours',
  droit_aucun: 'Aucun droit accordé.',
  retirer_droit_question: 'Fermer « {cours} » à « {sujet} » ?',
  retirer_droit_perte_une: '1 personne perd ce cours : {noms}.',
  retirer_droit_perte: '{n} personnes perdent ce cours : {noms}.',
  retirer_droit_sans_perte: 'Personne ne perd ce cours.',
  retirer_droit_confirmer: 'Retirer le droit',
  cours_retire: 'cours retiré',
  sujet_inconnu: 'inconnu',
  sujet_personne: 'personne',
  sujet_groupe: 'groupe',

  utilisation_titre: 'Utilisation',
  utilisation_aide:
    'Des chiffres de toute la classe, sans toi. Un nombre de une à quatre personnes s’affiche « moins de 5 ».',
  moins_de_cinq: 'moins de 5',
  relance_titre: 'À relancer',
  relance_personne: 'Personne à relancer.',
  relance_sans_reponse: 'n’a encore rien révisé (compte du {date})',
  relance_sans_activite: 'pas d’activité depuis le {date}',
  relance_sans_appareil: 'plus aucun appareil connecté',
  relance_invitations:
    'Invitations pas encore ouvertes : {n}. Elles ne portent pas de nom : leur liste est dans « Inviter quelqu’un ».',
  utilisation_trop_peu: 'Moins de 5 personnes ont ce cours : ses chiffres restent masqués.',
  activite_titre: 'Personnes qui ont révisé',
  activite_total: 'Sur {n} personnes qui ont ce cours.',
  activite_0: '7 derniers jours',
  activite_1: 'il y a 1 semaine',
  activite_2: 'il y a 2 semaines',
  activite_3: 'il y a 3 semaines',
  compare_titre: 'D’un mois à l’autre',
  compare_periodes:
    'Avant : du {avant}. Après : du {maintenant}. Des semaines entières, sans celle en cours.',
  compare_periode: '{debut} au {fin}',
  compare_moyenne:
    'La moyenne des personnes qui ont révisé dans les deux périodes ({n}). Chacune compte autant.',
  compare_trop_peu:
    'Moins de 5 personnes ont révisé dans les deux périodes : leurs moyennes restent masquées.',
  compare_mesure: 'Mesure',
  compare_fonction: 'Fonction',
  compare_avant: 'Avant',
  compare_maintenant: 'Après',
  compare_sans: '–',
  compare_pourcent: '{n} %',
  compare_jours: 'Jours de révision par semaine',
  compare_reponses: 'Réponses par jour de révision',
  compare_reussite: 'Réussite des questions déjà vues',
  compare_difficiles: 'Réponses prises par les questions manquées 3 fois ou plus',
  compare_programme: 'Part vue du programme ouvert',
  compare_fonctions: 'Personnes par fonction',
  ratees_titre: 'Questions les plus ratées ({n})',
  ratees_aide:
    'Celles qu’au moins 5 personnes ont vues. Chacune compte autant, quel que soit son nombre de réponses.',
  ratees_aucune: 'Aucune question n’a encore été vue par 5 personnes et ratée.',
  ratee_detail: '{erreur} % de réponses fausses, {n} personnes',
  etapes_titre: 'Avancement par étape',
  etapes_avant: 'Les autres étapes ({n})',
  etape_en_cours: 'en cours',
  etape_commencee: 'commencée par {n}',
  etape_reussite: '{n} % de réponses justes',
  fonctions_titre: 'Ce qui sert, sur 28 jours',
  fonctions_aide:
    'Le nombre de personnes par sorte de question. Une question de fiche posée dans la séance du jour ou à l’examen compte pour les fiches.',
  fonction_cartes: 'Cartes et quiz',
  fonction_ecoute: 'Écoute',
  fonction_feuille: 'Fiches',
  fonction_schema: 'Schémas',
  'fonction_texte-annote': 'Textes',
  fonction_exercices: 'Exercices',
  fonction_morphologie: 'Construction des mots',
  fonction_examen: 'Examen d’essai',
  versions_titre: 'Versions de l’application',
  versions_aide:
    'D’après la dernière ouverture de chaque appareil sur 28 jours. Une personne compte pour son appareil le plus en retard.',
  versions_aJour: 'À jour',
  versions_ancienne: 'Version d’avant',
  versions_inconnue: 'Version inconnue, trop ancienne pour la dire',

  editeurs_titre: 'Qui corrige les cartes',
  editeurs_aide:
    'Ces personnes corrigent le texte d’une carte depuis l’application, et toute la classe le voit sans que tu le relises. Ce droit s’ajoute à celui d’apprendre le cours ; il n’ouvre ni l’administration, ni la progression de quelqu’un. Toi, tu l’as toujours ; celui de vérifier, tu peux te le donner ici.',
  editeurs_aucun: 'Personne d’autre que toi, et personne ne vérifie.',
  editeurs_fermes:
    'Ne se corrigent pas encore dans l’application : {cours}. Il faut une dérogation de diffusion écrite dans le cours.yaml, et pas un cours de langue.',
  editeur_personne: 'Personne',
  editeur_case: 'Ses corrections restent « vérifiées »',
  editeur_donner: 'Donner le droit de corriger',
  editeur_badge: 'vérifie',
  editeur_verifie: 'Donner le droit de vérifier',
  editeur_ne_verifie_plus: 'Retirer le droit de vérifier',
  editeur_sans_le_cours:
    'N’a plus le droit d’apprendre ce cours : rien ne se corrige tant qu’il n’est pas rouvert.',
  retirer_editeur_question: 'Retirer à « {nom} » le droit de corriger « {cours} » ?',
  retirer_editeur_reste: 'Ses corrections restent ; elles s’annulent dans « Corrections ».',
  fait_editeur: '« {nom} » peut corriger les cartes de « {cours} ».',
  fait_editeur_verifie: '« {nom} » peut corriger et vérifier les cartes de « {cours} ».',
  fait_editeur_retire: '« {nom} » ne corrige plus les cartes de « {cours} ».',
  erreur_cours_non_modifiable: 'Les cartes de ce cours ne se corrigent pas dans l’application.',

  corrections_titre: 'Corrections',
  corrections_aide:
    'Ce qui a été corrigé dans l’application, par-dessus le texte du dépôt. Une correction annulée reste dans cette liste.',
  corrections_aucune: 'Aucune correction.',
  corrections_une_attente: '1 correction attend d’être reportée dans le dépôt, depuis le {date}.',
  corrections_attente:
    '{n} corrections attendent d’être reportées dans le dépôt, la plus ancienne depuis le {date}.',
  corrections_telecharger: 'Télécharger les corrections à reporter',
  correction_sans_auteur: 'compte supprimé',
  correction_annuler: 'Annuler',
  corrections_tout_annuler: 'Annuler les {n} corrections de {nom}',
  corrections_tout_annuler_confirmer: 'Annuler ces corrections',
  corrections_tout_annuler_question: 'Annuler les {n} corrections de « {nom} » ?',
  corrections_tout_annuler_reste:
    'Chaque carte reprend le texte d’avant. Ce qui est déjà dans le dépôt n’en bouge pas.',
  fait_correction_annulee: 'La correction de « {nom} » est annulée.',
  fait_corrections_annulees: 'Les {n} corrections de « {nom} » sont annulées.',
  ecarts_titre: 'Le dépôt dit autre chose',
  ecarts_aide:
    'Le dépôt a changé un texte que l’application avait corrigé. La correction se montre toujours : annule-la pour prendre le texte du dépôt.',
  ecart_git: 'Dépôt : {texte}',
  ecart_montre: 'Application : {texte}',

  signalements_titre: 'Erreurs signalées',
  signalements_aide:
    'Le nombre de signalements par élément, sans dire de qui ils viennent. « Traité » les efface.',
  signalements_aucun: 'Aucune erreur signalée.',
  signalement_traite: 'Traité',
  signalement_reponse: 'Réponse attendue : {reponse}',
  erreur_signalements_changes:
    'D’autres signalements sont arrivés entre-temps. La liste est à jour : relis-la, puis recommence.',
  signalement_retire: 'Élément retiré du cours',
  signalement_cours_absent: 'Cours absent',
  signalement_reponse_fausse: 'La réponse est fausse',
  signalement_reponse_refusee: 'Ma réponse devrait aussi être juste',
  signalement_question_confuse: 'La question n’est pas claire',
  signalement_faute_de_frappe: 'Une faute de frappe',
  signalement_autre: 'Autre chose',
} as const;

export type CleTexteAdmin = keyof typeof textesAdmin;

/**
 * La langue d'un téléphone (`navigator.language`) parmi celles de l'interface : le français s'il
 * commence par `fr`, l'allemand sinon, la langue de l'école (M18-D5). Sans argument, celle du navigateur courant.
 */
export function langueDuNavigateur(
  langueDuTelephone: string | undefined = globalThis.navigator?.language,
): Langue {
  return /^fr(?:[-_]|$)/i.test(langueDuTelephone ?? '') ? 'fr' : 'de';
}
