// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { ajouterJours } from '../../../domaine/journal/temps.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, type LangueDuCours, TEXTES_COURS } from '../textes-cours.js';
import { type EtatDeHeute, Heute } from './Heute.js';
import { cliquer, contexteVu, finirLaSerie } from './onglets.fixture.js';
import { Progression } from './Progression.js';

/*
 * La taille d'une journée et la part de l'étape en cours, à l'écran (M25-D4, M25-D5, M25-D7, M25-D10,
 * M25-D11). Le cours de test a 25 unités de carte, 15 au chapitre 1 et 10 au chapitre 2, l'étape en
 * cours : ouverte le 14 octobre, la suivante l'est le 21. Le jour est le samedi 17 octobre 2026 :
 * quatre jours, aujourd'hui compris. À huit secondes supposées, une minute a sept places. Données
 * factices, écrites à la main (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const page = () => document.body.textContent ?? '';
const compte = (dues: number, neues: number, textes = t) =>
  formater(textes.heute_compte, { dues, neues });

const PLANNING = {
  etapes: [
    { titre: 'Woche 1', seance: '2026-10-07', genre: 'cours', modules: [CHAPITRE_1] },
    { titre: 'Woche 2', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_2] },
    { titre: 'Woche 3', seance: '2026-10-21', genre: 'cours', modules: ['sc000001'] },
  ],
};
const AVEC_EXAMEN = {
  planning: PLANNING,
  memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-12-01' },
};

/** Les `vues` premières unités vues début octobre et dues, `temps` minutes choisies par jour. */
function enCours(
  vues: number,
  temps: number | null,
  champs: Record<string, unknown> = {},
): ContexteCours {
  const contexte = contexteVu(vues, { ...AVEC_EXAMEN, ...champs });
  contexte.preferences = { ...contexte.preferences, rythme: { but: 'cours', temps } };
  return contexte;
}

/** Le même cours et les mêmes réglages, `reponses` ajoutées au journal, le jour `aujourdhui`. */
function apres(
  contexte: ContexteCours,
  reponses: readonly Evenement[],
  aujourdhui = contexte.aujourdhui,
  champs: Record<string, unknown> = {},
): ContexteCours {
  const cours = { ...coursServiDeTest(), ...AVEC_EXAMEN, ...champs } as CoursServi;
  const evenements = [...contexte.evenements, ...reponses];
  const { preferences, hasard } = contexte;
  return { ...contexteDeTest({ cours, evenements, aujourdhui }), preferences, hasard };
}

/** Les cartes de l'étape en cours, dans l'ordre du cours. */
const deLEtape = ({ cours }: ContexteCours) =>
  cours.unites.filter(({ module }) => module === CHAPITRE_2).map(({ id }) => id);

const VOLL = 'Heute ist mehr dran als sonst.';
const TROTZDEM = 'Neue Karten aus «Woche 2» sind trotzdem dabei.';

it('un_jour_trop_court_garde_un_tiers_de_ses_places_a_l_etape_en_cours', () => {
  // Quinze dues pour sept places ; dix cartes de l'étape sur quatre jours, trois par jour.
  rendreDansLeCours(<Heute />, enCours(15, 1));
  expect(page()).toContain(compte(4, 3));
  expect(page()).toContain(
    `In 1 Min. hat heute nicht alles Platz. Diese Portion reicht, der Rest (11) kommt später. ${TROTZDEM}`,
  );
  expect(page()).not.toContain('angestaut');
  expect(page()).not.toContain(t.heute_portion_keine);
});

it('la_part_gardee_suit_le_sens_choisi', () => {
  // Cinq cartes de l'étape dans le sens direct, sur quatre jours : deux par jour, et non trois.
  const contexte = enCours(15, 1);
  const { cartes } = contexte.preferences;
  contexte.preferences = { ...contexte.preferences, cartes: { ...cartes, sens: 'direct' } };
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(compte(5, 2));
});

/** La file de la série que « Heute » compose pour ce contexte. */
function fileDe(contexte: ContexteCours): string[] {
  const memoire = new Map<string, unknown>();
  const { useEtatDOnglet } = contexteDeTest({ memoire });
  rendreDansLeCours(<Heute />, { ...contexte, useEtatDOnglet });
  return (memoire.get('heute') as EtatDeHeute).seance.file.map(({ id }) => id);
}

it('une_serie_mele_les_cartes_de_l_etape_aux_revisions_un_jour_ordinaire', () => {
  // Dix-neuf dues et deux cartes de l'étape : tout tient dans la journée, mais pas dans une série.
  // Les deux cartes y sont, une révision attend la suivante.
  const contexte = enCours(19, 15);
  const file = fileDe(contexte);
  expect(file).toHaveLength(20);
  const etape = deLEtape(contexte).slice(4);
  expect(file.filter((id) => etape.includes(id))).toHaveLength(2);
  expect(page()).not.toContain(') kommt später');
});

it('un_jour_ordinaire_pose_les_memes_elements_que_sans_part_gardee', () => {
  // Dix dues et trois cartes de l'étape : la journée a les mêmes éléments, mêlés seulement.
  const avec = fileDe(enCours(10, 15));
  const melees = page();
  cleanup();
  const sans = fileDe(enCours(10, 15, { memoire: { algorithme: 'fsrs', retention: 0.9 } }));
  expect(new Set(avec)).toEqual(new Set(sans));
  expect(melees).toContain(compte(10, 3));
  expect(page()).toContain(compte(10, 3));
});

/** L'étape en cours fait réviser le chapitre 1, su depuis peu, et amène les cartes du chapitre 2. */
function etapeDeRevision(temps: number, dues: number): ContexteCours {
  const [semaine1, semaine2, semaine3] = PLANNING.etapes;
  const planning = {
    etapes: [
      semaine1,
      { ...semaine2, genre: 'revision', modules: [CHAPITRE_1, CHAPITRE_2] },
      semaine3,
    ],
  };
  const contexte = enCours(0, temps, { planning });
  const premiers = contexte.cours.unites.filter(({ module }) => module === CHAPITRE_1);
  const reponses = premiers.flatMap(({ id }, i) =>
    i < dues
      ? [reponseDeTest(i, id, true, '2026-10-01')]
      : [reponseDeTest(i, id, true, '2026-10-01'), reponseDeTest(30 + i, id, true, '2026-10-05')],
  );
  return apres(contexte, reponses, contexte.aujourdhui, { planning });
}

it('les_revisions_d_une_etape_se_melent_aussi_a_ses_cartes_neuves', () => {
  const contexte = etapeDeRevision(15, 0);
  const file = fileDe(contexte);
  expect(page()).toContain('zum Auffrischen');
  const neuves = file.map((id) => deLEtape(contexte).includes(id));
  expect(neuves.filter(Boolean)).toHaveLength(3);
  // En fin de file, elles seraient les trois dernières.
  expect(neuves.slice(-3)).not.toEqual([true, true, true]);
});

it('un_jour_qui_deborde_n_a_aucune_revision_d_etape', () => {
  // Dix dues pour sept places, et cinq éléments de l'étape à rafraîchir.
  rendreDansLeCours(<Heute />, etapeDeRevision(1, 10));
  expect(page()).toContain('hat heute nicht alles Platz');
  expect(page()).not.toContain('zum Auffrischen');
  cleanup();
  // Avec le temps qu'il faut, ils viennent.
  rendreDansLeCours(<Heute />, etapeDeRevision(15, 10));
  expect(page()).toContain('zum Auffrischen');
});

it('fortschritt_compte_la_meme_part_que_heute', () => {
  // Vingt-trois dues : la journée garde une des deux cartes de l'étape, la dernière vient demain.
  const contexte = enCours(23, null);
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(compte(19, 1));
  cleanup();
  rendreDansLeCours(<Progression />, contexte);
  const neuves = Array.from(document.querySelectorAll('.semaine li .hors-ecran'), (jour) =>
    Number(/(\d+) neu/.exec(jour.textContent ?? '')?.[1]),
  );
  expect(neuves).toEqual([1, 0, 0, 0, 0, 0, 0]);
});

it('en_retard_la_duree_se_dit_et_les_cartes_de_l_etape_viennent_quand_meme', () => {
  // Vingt-trois dues, au-delà de l'habitude (vingt) ; les deux cartes de l'étape sur quatre jours.
  rendreDansLeCours(<Heute />, enCours(23, null));
  expect(page()).toContain(compte(19, 1));
  expect(page()).toContain(
    'Es hat sich etwas angestaut. Heute reicht diese Portion, der Rest (4) kommt später. ' +
      `Morgen ist voraussichtlich alles aufgeholt. ${TROTZDEM}`,
  );
  // Un jour qui déborde ne dit pas aussi qu'il est chargé, ni qu'un temps le borne.
  expect(page()).not.toContain(VOLL);
  expect(page()).not.toContain('hat heute nicht alles Platz');
});

it('en_retard_le_temps_choisi_ne_change_pas_la_raison', () => {
  rendreDansLeCours(<Heute />, enCours(23, 1));
  expect(page()).toContain(compte(6, 1));
  expect(page()).toContain('Es hat sich etwas angestaut.');
  expect(page()).toContain('In etwa 3 Tagen ist alles aufgeholt.');
  expect(page()).not.toContain('hat heute nicht alles Platz');
});

it('sans_retard_ni_temps_choisi_la_journee_chargee_le_dit', () => {
  // Seize éléments par jour du 10 au 16 octobre, un toutes les deux minutes : trente minutes en
  // tiennent moins de vingt, et la journée habituelle en a donc vingt. Les vingt dues y tiennent, mais
  // pas avec les deux cartes de l'étape.
  const lentes: Evenement[] = Array.from({ length: 112 }, (_, i) => {
    const jour = Math.floor(i / 16);
    const unite = `zz${String(i).padStart(6, '0')}`;
    return reponseDeTest(600 + jour + (i % 16) * 120, unite, true, `2026-10-${10 + jour}`);
  });
  rendreDansLeCours(<Heute />, apres(enCours(20, null), lentes));
  expect(page()).toContain(compte(18, 2));
  expect(page()).toContain(`${VOLL} Diese Portion reicht, der Rest (2) kommt später. ${TROTZDEM}`);
});

it('sans_carte_gardee_l_ecran_dit_que_rien_de_neuf_ne_vient', () => {
  // Tout le cours vu : l'étape n'a plus de carte neuve à garder.
  rendreDansLeCours(<Heute />, enCours(25, 1));
  expect(page()).toContain(compte(7, 0));
  // Aujourd'hui seulement : l'étape suivante peut s'ouvrir avant la fin du retard, avec ses cartes.
  expect(page()).toContain(t.heute_portion_keine);
  expect(page()).not.toContain(t.heute_portion_pause);
  expect(page()).not.toContain('trotzdem dabei');
});

/** Le même cours, son examen dans `jours` jours : le 17 octobre, plus ce nombre. */
const examenDans = (jours: number) => ({
  memoire: { ...AVEC_EXAMEN.memoire, examen: ajouterJours('2026-10-17', jours) },
});
const PREPARER = 'Jetzt wiederholst du für die Prüfung. Diese Portion reicht für heute.';

it.each([21, 2])('a_%i_jours_de_l_examen_un_jour_qui_deborde_dit_qu_il_le_prepare', (jours) => {
  // Au-delà de l'habitude, ou d'un temps choisi : la même raison, et aucun jour promis (M25-D10).
  rendreDansLeCours(<Heute />, enCours(23, null, examenDans(jours)));
  // Le reste en dernier : ce qui se dit des cartes neuves ne se lit pas de lui.
  expect(page()).toContain(`${PREPARER} ${TROTZDEM} Der Rest (`);
  expect(page()).toContain(') kommt in den nächsten Tagen.');
  expect(page()).not.toContain('angestaut');
  expect(page()).not.toContain('aufgeholt.');
  cleanup();
  rendreDansLeCours(<Heute />, enCours(15, 1, examenDans(jours)));
  expect(page()).toContain(PREPARER);
  expect(page()).not.toContain('hat heute nicht alles Platz');
});

it.each([1, 0])('a_%i_jour_de_l_examen_le_reste_peut_attendre', (jours) => {
  rendreDansUnCoursVivant(<Heute />, enCours(15, 1, examenDans(jours)));
  expect(page()).toContain(`${PREPARER} ${TROTZDEM} Der Rest (`);
  expect(page()).toMatch(/Der Rest \(\d+\) kann warten\./);
  expect(page()).not.toContain(') kommt in den nächsten Tagen');
  finirLaSerie();
  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(page()).toMatch(/Der Rest \(\d+\) kann warten\./);
  // Nulle part « les prochains jours », réglages compris : il n'y en a plus avant l'examen.
  expect(page()).not.toContain('in den nächsten Tagen');
});

it.each([
  [2, t.heute_courte_ja],
  [1, t.heute_courte_ja_warten],
  [0, t.heute_courte_ja_warten],
])('a_%i_jours_de_l_examen_une_petite_journee_dit_ce_que_devient_le_reste', (jours, attendu) => {
  const memoire = new Map<string, unknown>([['heute/courte', '2026-10-17']]);
  const { useEtatDOnglet } = contexteDeTest({ memoire });
  rendreDansLeCours(<Heute />, { ...enCours(23, null, examenDans(jours)), useEtatDOnglet });
  expect(page()).toContain(attendu);
});

it('avant_l_examen_l_ecran_dit_aussi_que_rien_de_neuf_ne_vient', () => {
  rendreDansLeCours(<Heute />, enCours(25, 1, examenDans(10)));
  expect(page()).toContain(`${PREPARER} ${t.heute_portion_keine} Der Rest (`);
});

it.each([22, -1])('a_%i_jours_de_l_examen_le_retard_se_dit', (jours) => {
  rendreDansLeCours(<Heute />, enCours(23, null, examenDans(jours)));
  expect(page()).toContain('Es hat sich etwas angestaut.');
  expect(page()).not.toContain(PREPARER);
});

it('sans_planning_le_message_ne_parle_pas_de_l_examen', () => {
  const sansPlanning = (jours: number) =>
    enCours(23, null, { ...examenDans(jours), planning: undefined });
  rendreDansLeCours(<Heute />, sansPlanning(10));
  expect(page()).toContain('Es hat sich etwas angestaut.');
  expect(page()).not.toContain(PREPARER);
  cleanup();
  // La veille non plus : la fin de la portion y garde sa phrase.
  rendreDansUnCoursVivant(<Heute />, sansPlanning(1));
  finirLaSerie();
  expect(page()).toMatch(/Der Rest \(\d+\) kommt in den nächsten Tagen\./);
});

it('les_cartes_gardees_deja_vues_aujourd_hui_l_ecran_n_en_dit_rien', () => {
  const contexte = enCours(15, 1);
  const vues = deLEtape(contexte)
    .slice(0, 3)
    .map((id, i) => reponseDeTest(700 + i, id, true, contexte.aujourdhui));
  rendreDansLeCours(<Heute />, apres(contexte, vues));
  expect(page()).toContain(compte(4, 0));
  expect(page()).toContain('hat heute nicht alles Platz');
  expect(page()).not.toContain('trotzdem dabei');
  expect(page()).not.toContain(t.heute_portion_keine);
});

it('la_journee_finie_dit_son_reste_et_continuer_le_rend', () => {
  rendreDansUnCoursVivant(<Heute />, enCours(15, 1));
  finirLaSerie();
  expect(page()).toContain('3 neue Karten kennengelernt.');
  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(page()).toContain('Der Rest (11) kommt in den nächsten Tagen.');
  cliquer(t.heute_portion_weiter);
  expect(page()).toContain(compte(11, 0));
});

it('une_carte_de_l_etape_manquee_revient_le_jour_meme', () => {
  const contexte = enCours(15, 1);
  const [neuve] = deLEtape(contexte);
  const manquee = reponseDeTest(700, neuve, false, contexte.aujourdhui);
  rendreDansLeCours(<Heute />, apres(contexte, [manquee]));
  // Les quatre révisions et la carte manquée sont dues ; deux cartes gardées restent à découvrir.
  expect(page()).toContain(compte(5, 2));
  expect(page()).toContain('der Rest (11) kommt später.');
});

it.each([
  ['loin de l_examen', AVEC_EXAMEN],
  ['dans les trois semaines qui le précèdent', examenDans(13)],
])('ce_que_l_ecran_annonce_pour_demain_est_ce_que_heute_donne_le_lendemain, %s', (_, champs) => {
  const contexte = enCours(15, 1, champs);
  rendreDansUnCoursVivant(<Heute />, contexte);
  finirLaSerie();
  const [demain] = Array.from(
    document.querySelectorAll('.semaine li .hors-ecran'),
    (jour) => jour.textContent,
  );
  // Onze révisions attendent, et sept cartes de l'étape sur trois jours : trois par jour.
  expect(demain).toBe('18.10.2026: 4 zum Wiederholen, 3 neu');
  cleanup();

  const duJour = vi
    .mocked(contexte.enregistrer)
    .mock.calls.map(([unite, juste], i) =>
      reponseDeTest(700 + i, unite, juste, contexte.aujourdhui),
    );
  expect(duJour).toHaveLength(7);
  rendreDansLeCours(<Heute />, apres(contexte, duJour, '2026-10-18', champs));
  expect(page()).toContain(compte(4, 3));
});

it('une_petite_journee_et_un_jour_libre_ne_gardent_aucune_carte', () => {
  const memoire = new Map<string, unknown>([['heute/courte', '2026-10-17']]);
  const courte = enCours(15, 1);
  const { useEtatDOnglet } = contexteDeTest({ memoire });
  // Sept places, dont trois gardées un jour ordinaire : sept révisions, et le reste attend.
  rendreDansLeCours(<Heute />, { ...courte, useEtatDOnglet });
  expect(page()).toContain(compte(7, 0));
  cleanup();
  // Vingt places, dont une gardée un jour ordinaire : vingt révisions.
  rendreDansLeCours(<Heute />, { ...enCours(23, null), useEtatDOnglet });
  expect(page()).toContain(compte(20, 0));
  cleanup();

  const libre = { ...enCours(15, 1), joursLibres: (jour: string) => jour === '2026-10-17' };
  rendreDansLeCours(<Heute />, libre);
  expect(page()).toContain(t.heute_libre);
  expect(page()).toContain(compte(15, 0));
  expect(page()).not.toContain('hat heute nicht alles Platz');
});

it('sans_date_d_examen_le_temps_ne_borne_que_les_cartes_neuves', () => {
  const memoire = { algorithme: 'fsrs', retention: 0.9 };
  rendreDansLeCours(<Heute />, enCours(15, 1, { memoire }));
  expect(page()).toContain(compte(15, 0));
  expect(page()).toContain(t.rythme_revisions);
  expect(page()).not.toContain(t.rythme_revisions_tout);
  expect(page()).not.toContain('hat heute nicht alles Platz');
});

it('les_reglages_disent_que_le_temps_vaut_pour_tout', () => {
  rendreDansLeCours(<Heute />, enCours(15, 1));
  expect(page()).toContain(t.rythme_revisions_tout);
  expect(page()).not.toContain(t.rythme_revisions);
  // Ce que le réglage annonce est ce que la séance donne.
  expect(page()).toContain('Mit dieser Wahl heute: 3 neu, 4 zum Wiederholen');
});

it.each<LangueDuCours>(['de', 'fr'])('dans_la_langue_du_cours_%s', (langue) => {
  const textes = TEXTES_COURS[langue];
  rendreDansLeCours(<Heute />, enCours(15, 1, { langue }));
  expect(page()).toContain(formater(textes.heute_portion_zeit, { min: 1, n: 11 }));
  expect(page()).toContain(formater(textes.heute_portion_neues, { etape: 'Woche 2' }));
  cleanup();
  rendreDansLeCours(<Heute />, enCours(15, 1, { langue, ...examenDans(10) }));
  expect(page()).toContain(textes.heute_portion_pruefung);
  expect(page()).toContain(formater(textes.heute_portion_rest, { n: 11 }));
  cleanup();
  rendreDansLeCours(<Heute />, enCours(15, 1, { langue, ...examenDans(1) }));
  expect(page()).toContain(textes.heute_portion_rest_warten.split('{n}')[1]);
});
