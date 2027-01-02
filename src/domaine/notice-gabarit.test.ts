/*
 * Le gabarit de la notice (1e-D15, S1-D7) : sa structure, ses libellés et son orthographe, sur le
 * gabarit composé avec les valeurs factices de l'exemple. Les valeurs de l'instance réelle sont
 * tenues par l'instantané `notice.json` (S1-D10), pas ici.
 */
import { describe, expect, it } from 'vitest';
import { TEXTES_COURS } from '../client/cours/textes-cours.js';
import { LANGUES, type Langue, textes } from '../client/textes.js';
import { valeursDeNoticeDExemple } from './contenu/exemple.fixture.js';
import { CLES_DE_NOTICE, type Notice } from './notice.js';
import { GABARIT_DE_NOTICE, NOTICE_VERSION, noticeComposee } from './notice-gabarit.js';

const VALEURS = valeursDeNoticeDExemple();

/** Chaque texte d'une notice, titres compris, dans l'ordre. */
function morceauxDe(notice: Notice): string[] {
  const { titre, introduction, sections } = notice;
  return [
    titre,
    introduction,
    ...sections.flatMap((section) => [
      section.titre,
      ...(section.paragraphes ?? []),
      ...(section.liste ?? []),
    ]),
  ];
}

/** Chaque texte de la notice composée avec les valeurs de l'exemple. */
function morceaux(langue: Langue): string[] {
  return morceauxDe(noticeComposee(langue, VALEURS));
}

/** Tout le texte de la notice composée dans une langue, d'un seul tenant. */
function texteEntier(langue: Langue): string {
  return morceaux(langue).join('\n');
}

/** Chaque texte attendu est dans la notice de sa langue. */
function attendreDansLaNotice(attendus: Readonly<Record<Langue, readonly string[]>>): void {
  for (const langue of LANGUES) {
    for (const attendu of attendus[langue]) {
      expect(texteEntier(langue), `${langue} : ${attendu}`).toContain(attendu);
    }
  }
}

describe('notice', () => {
  it('gabarit_porte_exactement_les_cles', () => {
    // Chaque clé de l'instance a son trou dans chaque langue, et il n'y en a pas d'autre.
    for (const langue of LANGUES) {
      const trous = new Set(
        morceauxDe(GABARIT_DE_NOTICE[langue]).flatMap((texte) =>
          [...texte.matchAll(/\{([^{}]+)\}/g)].map(([, cle]) => cle),
        ),
      );
      expect([...trous].sort(), langue).toEqual([...CLES_DE_NOTICE].sort());
    }
  });

  it('notice_memes_sections_dans_les_deux_langues', () => {
    // L'allemand est la traduction fidèle du français (1e-D15) : même découpage, rien de vide.
    const de = noticeComposee('de', VALEURS);
    const fr = noticeComposee('fr', VALEURS);
    expect(de.sections).toHaveLength(fr.sections.length);
    fr.sections.forEach((section, i) => {
      const traduite = de.sections[i];
      expect(traduite?.paragraphes?.length, section.titre).toBe(section.paragraphes?.length);
      expect(traduite?.liste?.length, section.titre).toBe(section.liste?.length);
    });
    for (const langue of LANGUES) {
      for (const texte of morceaux(langue)) {
        expect(texte.trim(), langue).not.toBe('');
      }
      // Une section a au moins un paragraphe ou une liste, et aucun tableau vide.
      for (const section of noticeComposee(langue, VALEURS).sections) {
        const paragraphes = section.paragraphes?.length;
        const elements = section.liste?.length;
        expect((paragraphes ?? 0) + (elements ?? 0), section.titre).toBeGreaterThan(0);
        expect(paragraphes, section.titre).not.toBe(0);
        expect(elements, section.titre).not.toBe(0);
      }
    }
  });

  it('notice_nomme_les_tiers_et_le_pays', () => {
    // Les tiers, le pays et les autorités viennent des valeurs de l'instance ; les durées, que le
    // code ou la chaîne fixent, restent dans le gabarit.
    for (const langue of LANGUES) {
      const texte = texteEntier(langue);
      for (const cle of CLES_DE_NOTICE) {
        expect(texte, `${langue} : ${cle}`).toContain(VALEURS.valeurs[langue][cle]);
      }
    }
    for (const mot of ['Exemplie', 'Passerelle', 'Coffre', '90 jours', '180 jours', '100 jours']) {
      expect(texteEntier('fr'), mot).toContain(mot);
    }
    for (const mot of ['Exemplien', 'Passerelle', 'Coffre', '90 Tage', '180 Tage', '100 Tage']) {
      expect(texteEntier('de'), mot).toContain(mot);
    }
    // Le fragment d'un trou prend place dans sa phrase.
    expect(texteEntier('fr')).toContain('90 jours chez Coffre, tant que');
    expect(texteEntier('fr')).toContain('il répond dans les 15 jours.');
    expect(texteEntier('de')).toContain('Er antwortet innert 15 Tagen.');
    expect(texteEntier('de')).toContain('mit Passerelle kann die Adresse');
  });

  it('notice_cite_les_libelles_reels_de_l_interface', () => {
    // La notice nomme ce que la personne voit (1e-R1) : le lien « Compte » de l'en-tête, l'export
    // et la suppression, avec les guillemets de chaque langue.
    const cites: Record<Langue, (libelle: string) => string> = {
      fr: (libelle) => `« ${libelle} »`,
      de: (libelle) => `«${libelle}»`,
    };
    for (const langue of LANGUES) {
      const texte = texteEntier(langue);
      const t = textes[langue];
      for (const libelle of [t.compte_lien, t.export_lien, t.suppression_bouton]) {
        expect(texte, `${langue} : ${libelle}`).toContain(cites[langue](libelle));
      }
    }
    expect(texteEntier('fr')).not.toContain('Mon compte »');
  });

  it('notice_dit_exactement_ce_qui_est_garde', () => {
    // 1e-R16, 1e-R17 : tout le résultat d'un examen, le code de l'appareil qui reste après la
    // déconnexion, le User-Agent dont seul le type d'appareil est tiré, et ce qui est nécessaire
    // au service (RGPD, art. 13, par. 2, let. e).
    const attendus: Record<Langue, string[]> = {
      fr: [
        'le nombre de questions',
        'le nombre de chapitres',
        's’il porte sur un palier du programme, ce palier',
        'User-Agent',
        'le code tiré au hasard sur ton appareil, qui ne dit rien de toi',
        // U2-D30 : la marque de l'invitation à installer, qui reste elle aussi.
        'Reste aussi la marque qui dit de ne plus te proposer d’installer l’application sur cet appareil : elle ne dit rien de toi.',
        'nécessaires au service',
        // ADR-0013 : le mode de chaque réponse, les statistiques d'ensemble, le suivi avec accord.
        'la manière dont tu as répondu',
        'jamais ce que tu as répondu',
        'éléments associés ou classés',
        'texte tapé puis compté juste par toi',
        // ADR-0014 : la réponse de pré-test, donnée avant d’avoir appris, hors de la progression.
        'réponse à un pré-test, donnée avant d’avoir appris l’élément, qui ne compte pas dans ta progression',
        // ADR-0015 : la réponse anticipée, et les saisies gardées sur le téléphone seul.
        'réponse donnée sur une fiche avant sa correction, jugée quand la correction arrive, qui n’y compte pas non plus',
        'Ce que tu remplis sur une fiche, avant sa correction ou avant de la rendre, reste sur ce téléphone seul : le serveur ne le reçoit jamais.',
        'seule la réponse à une question ouverte reste, jusqu’à ce que tu l’aies jugée toi-même',
        'statistiques d’ensemble',
        'un nombre de une à quatre personnes lui est masqué',
        'sa dernière activité et s’il n’a encore donné aucune réponse',
        'L’application ne lui montre ni tes notes, ni tes fautes, ni ton temps',
        'Il ne suit ta progression que si tu es d’accord',
        'le type d’appareil, la version de l’application et ses dates',
      ],
      de: [
        'die Zahl der Fragen',
        'die Zahl der Kapitel',
        'wenn sie ein Niveau im Lernplan prüft, dieses Niveau',
        'User-Agent',
        'dem zufällig erzeugten Code deines Geräts, der nichts über dich verrät',
        'Ebenfalls bleibt die Markierung, dass dir die Installation der App auf diesem Gerät nicht mehr vorgeschlagen wird: Sie verrät nichts über dich.',
        'für den Dienst nötig',
        'die Art, wie du geantwortet hast',
        'nie, was du geantwortet hast',
        // Le mode `association` (appariement, classement) : la notice dit chaque geste que le client note.
        'Elemente zugeordnet oder eingeordnet',
        'Text getippt und von dir als richtig gewertet',
        'Antwort in einem Vortest, die du gibst, bevor du das Element gelernt hast, und die nicht zu deinem Lernfortschritt zählt',
        'Antwort auf einem Arbeitsblatt vor der Korrektur, die beim Eintreffen der Korrektur bewertet wird und ebenfalls nicht dazu zählt',
        'Was du auf einem Arbeitsblatt vor der Korrektur oder vor dem Abgeben ausfüllst, bleibt nur auf diesem Handy: Der Server erhält es nie.',
        'nur die Antwort auf eine offene Frage bleibt, bis du sie selbst bewertet hast',
        'Gesamtstatistiken',
        'eine Zahl von einer bis vier Personen bleibt ihm verborgen',
        'die letzte Aktivität und ob es noch keine Antwort gegeben hat',
        'weder deine Noten noch deine Fehler noch deine Lernzeit',
        'Deinen Lernfortschritt verfolgt er nur, wenn du einverstanden bist',
        'der Gerätetyp, die Version der App und wann sie',
      ],
    };
    attendreDansLaNotice(attendus);
    // L'ancienne formule laissait croire qu'aucun identifiant ne venait de l'appareil.
    expect(texteEntier('fr')).not.toContain('l’identifiant de ton navigateur');
    expect(texteEntier('de')).not.toContain('Kennung deines Browsers');
  });

  it('notice_porte_la_version_de_son_dernier_changement', () => {
    // Le texte change avec ADR-0013 (le suivi avec accord), puis d'un geste oublié, l'association :
    // le pré-test (ADR-0014), la fiche remplie avant sa correction (ADR-0015), le signalement d'une
    // erreur (ADR-0016), la fiche corrigée remplie avant d'être rendue, le jour libre et la pause
    // (ADR-0018), ce que voit le responsable, la carte écoutée (lot AD4, ADR-0019), la marque de
    // l'invitation à installer, qui reste sur l'appareil (lot U2), le genre d'une question au-dessus de
    // la définition (ADR-0020), les réglages du programme (ADR-0022), puis la réponse annulée (lot U4,
    // ADR-0021), la carte corrigée dans l'application (lot ED1), et les chiffres d'ensemble comparés
    // d'un mois à l'autre (lot AD5), puis la vitesse d'une série de notes et les notes manquées, qui
    // restent sur l'appareil (lot MU2, ADR-0026), et la sorte de faute d'une phrase composée (lot LG6,
    // ADR-0027) : la version est celle de ce dernier changement.
    expect(NOTICE_VERSION).toBe('2027-01-05');
  });

  it('notice_dit_la_vitesse_d_une_serie_et_les_notes_manquees_gardees_sur_l_appareil', () => {
    attendreDansLaNotice({
      fr: [
        'pour une série de notes à lire, ta vitesse en notes justes par minute, jamais les notes elles-mêmes',
        'les notes que tu as manquées restent sur ce téléphone seul',
      ],
      de: [
        'bei einem Durchgang Notenlesen dein Tempo in richtigen Noten pro Minute, nie die Noten selbst',
        'bleiben die Noten, die du verfehlt hast, nur auf diesem Handy',
      ],
    });
  });

  it('notice_dit_la_sorte_de_faute_d_une_phrase_composee_jamais_la_phrase', () => {
    attendreDansLaNotice({
      fr: [
        'pour une phrase de grammaire que l’application compose, la règle et la sorte de faute, jamais la phrase',
      ],
      de: [
        'bei einem Grammatiksatz, den die App zusammensetzt, die Regel und die Art des Fehlers, nie der Satz',
      ],
    });
  });

  it('notice_dit_la_comparaison_d_un_mois_a_l_autre', () => {
    attendreDansLaNotice({
      fr: ['comment ces chiffres changent d’un mois à l’autre'],
      de: ['wie sich diese Zahlen von einem Monat zum nächsten ändern'],
    });
  });

  it('notice_dit_la_reponse_annulee', () => {
    attendreDansLaNotice({
      fr: ['une réponse que tu annules y reste, suivie de son annulation'],
      de: ['eine Antwort, die du rückgängig machst, bleibt darin, gefolgt von ihrer Rücknahme'],
    });
  });

  it('notice_dit_le_genre_d_une_question_au_dessus_de_la_definition', () => {
    attendreDansLaNotice({
      fr: ['un cas, une explication ou une situation neuve'],
      de: ['ein Fall, eine Erklärung oder eine neue Situation'],
    });
  });

  it('notice_dit_la_carte_ecoutee', () => {
    attendreDansLaNotice({
      fr: ['carte retournée, carte écoutée, texte tapé'],
      de: ['Karte umgedreht, Karte angehört, Text getippt'],
    });
  });

  it('notice_dit_les_objectifs_coches_et_le_decalage', () => {
    attendreDansLaNotice({
      fr: ['les objectifs que tu coches et le décalage de tes dates', 'ils ne servent qu’à toi'],
      de: ['die Ziele, die du abhakst, und die Verschiebung deiner Daten', 'Sie dienen nur dir'],
    });
  });

  it('notice_dit_le_jour_libre_et_la_pause', () => {
    attendreDansLaNotice({
      fr: [
        'le jour libre de ta semaine et les dates d’une pause',
        'n’en demande jamais la raison',
        'Le jour libre, la pause, les objectifs cochés et le décalage sont facultatifs',
      ],
      de: [
        'dein freier Wochentag und die Daten einer Pause',
        'fragt nie nach dem Grund',
        'Der freie Tag, die Pause, die abgehakten Ziele und die Verschiebung sind freiwillig',
      ],
    });
  });

  it('notice_dit_le_signalement_sans_auteur_et_ses_limites', () => {
    const attendus: Record<Langue, string[]> = {
      fr: [
        'corriger les erreurs que tu signales',
        `« ${TEXTES_COURS.de.signaler} » ou « ${TEXTES_COURS.fr.signaler} »`,
        'ni ton nom, ni ton identifiant, ni aucun texte',
        'il peut toutefois deviner',
        'un signalement d’erreur : jusqu’à ce que le responsable l’ait traité, 180 jours au plus',
        'part dès que ce cours est ouvert avec du réseau',
        'si tu te déconnectes avant, elle est effacée',
        'les erreurs que tu as signalées, gardées sans ton nom ni ton identifiant',
      ],
      de: [
        'die Fehler zu korrigieren, die du in einem Kurs meldest',
        `«${TEXTES_COURS.de.signaler}» oder «${TEXTES_COURS.fr.signaler}»`,
        'weder deinen Namen noch deine Kennung noch irgendeinen Text',
        'kann er allerdings erraten',
        'die Meldung eines Fehlers: bis der Verantwortliche sie erledigt hat, höchstens 180 Tage',
        'wird gesendet, sobald dieser Kurs mit Netz geöffnet ist',
        'meldest du dich vorher ab, wird die Meldung gelöscht',
        'die Fehler, die du gemeldet hast und die ohne deinen Namen und deine Kennung gespeichert sind',
      ],
    };
    attendreDansLaNotice(attendus);
  });

  it('notice_dit_les_limites_de_ce_qu_elle_promet', () => {
    // Revue finale du lot 1e (I2, I3) : l'adresse IP, gardée en mémoire par la limite de débit. Depuis
    // 1f-D9, le magasin d'ancrage l'oublie à la fin de sa fenêtre (`magasin-debit.ts`) ; 1f-D2
    // reportait la phrase ici, qui le dit maintenant ; les sauvegardes, dont la rétention suppose
    // qu'elles réussissent ; le rejeu du registre, son exception, et son second usage (lot 2d : il
    // sert à vider les autres appareils) ; les autres appareils, vidés à leur prochain contact avec
    // le serveur, dans les 100 jours ; la passkey qui peut rester sur le téléphone, et le code de
    // l'appareil qui reste après la suppression ; ce que l'export ne contient pas.
    const attendus: Record<Langue, string[]> = {
      fr: [
        'Ton adresse IP n’est jamais enregistrée',
        'en mémoire, pour limiter les tentatives de connexion, et l’oublie au plus tard une minute après ta dernière tentative',
        'tant que la sauvegarde de chaque nuit réussit',
        'ils servent aussi à faire vider tes autres appareils',
        'Seule exception',
        'à la main',
        'se vident de même la prochaine fois qu’ils joignent le serveur, s’ils le font dans les 100 jours',
        'seuls ce code et cette marque restent',
        'sur chaque appareil qu’elle vide',
        'Un compte supprimé y reste donc 90 jours environ',
        'Trois choses n’y sont pas : l’empreinte du jeton de chaque session',
      ],
      de: [
        'Deine IP-Adresse wird nirgends aufgezeichnet',
        'nur im Arbeitsspeicher, um Anmeldeversuche zu begrenzen, und vergisst sie spätestens eine Minute nach deinem letzten Anmeldeversuch',
        'solange die nächtliche Sicherung gelingt',
        'sie dienen auch dazu, deine anderen Geräte leeren zu lassen',
        'Einzige Ausnahme',
        'von Hand',
        'leeren sich ebenso, sobald sie das nächste Mal den Server erreichen',
        'Nur dieser Code und diese Markierung bleiben',
        'auf jedem Gerät, das sie leert',
        'Ein gelöschtes Konto bleibt darin also etwa 90 Tage',
        'Drei Dinge sind nicht darin: der Fingerabdruck des Tokens jeder Sitzung',
      ],
    };
    attendreDansLaNotice(attendus);
    // Les anciennes formules : l'adresse IP gardée jusqu'au redémarrage, les autres appareils qui
    // gardent leur copie jusqu'à une déconnexion à la main ; l'adresse IP parmi ce qui n'est « jamais »
    // gardé ; le rejeu promis sans exception.
    expect(texteEntier('fr')).not.toContain('au plus tard à son redémarrage');
    expect(texteEntier('de')).not.toContain('bei seinem Neustart');
    expect(texteEntier('fr')).not.toContain('déconnecte-toi d’abord sur chacun d’eux');
    expect(texteEntier('de')).not.toContain('Melde dich zuerst auf jedem von ihnen ab');
    expect(texteEntier('fr')).not.toContain('ton vrai nom, ton adresse IP');
    expect(texteEntier('de')).not.toContain('dein echter Name, deine IP-Adresse');
    expect(texteEntier('fr')).not.toContain('aussitôt effacés de nouveau');
    expect(texteEntier('de')).not.toContain('sofort wieder gelöscht');
  });

  it('notice_version_est_une_date_affichee_dans_l_introduction', () => {
    expect(NOTICE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(`${NOTICE_VERSION}T00:00:00Z`).toISOString().slice(0, 10)).toBe(NOTICE_VERSION);
    // La date des valeurs de l'exemple est celle du gabarit : c'est elle qui s'affiche.
    const [annee, mois, jour] = NOTICE_VERSION.split('-');
    expect(noticeComposee('fr', VALEURS).introduction).toMatch(
      new RegExp(` Version du ${jour}/${mois}/${annee}\\.$`),
    );
    expect(noticeComposee('de', VALEURS).introduction).toMatch(
      new RegExp(` Version vom ${jour}\\.${mois}\\.${annee}\\.$`),
    );
    // Des valeurs changées plus tard que le gabarit : leur date s'affiche.
    const plusTard = { ...VALEURS, date: '2099-12-31' };
    expect(noticeComposee('fr', plusTard).introduction).toMatch(/ Version du 31\/12\/2099\.$/);
    expect(noticeComposee('de', plusTard).introduction).toMatch(/ Version vom 31\.12\.2099\.$/);
  });

  it('notice_liens_presents_dans_les_deux_langues', () => {
    // Chaque adresse rendue cliquable figure dans les deux textes ; les sites sont en https.
    expect(VALEURS.liens.length).toBeGreaterThan(0);
    for (const { texte, cible } of VALEURS.liens) {
      for (const langue of LANGUES) {
        expect(texteEntier(langue), `${langue} : ${texte}`).toContain(texte);
      }
      expect(cible).toMatch(/^(?:https:\/\/|mailto:)/);
    }
  });

  it('notice_allemand_en_orthographe_suisse_et_francais_au_tutoiement', () => {
    expect(morceauxDe(GABARIT_DE_NOTICE.de).join('\n')).not.toContain('ß');
    expect(morceauxDe(GABARIT_DE_NOTICE.fr).join('\n')).not.toMatch(/\b(?:vous|votre|vos)\b/i);
    expect(texteEntier('de')).not.toContain('ß');
    expect(texteEntier('fr')).not.toMatch(/\b(?:vous|votre|vos)\b/i);
  });
});
