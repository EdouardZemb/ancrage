// @vitest-environment happy-dom
import { cleanup } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2 } from '../../../domaine/cours/cours.fixture.js';
import { rendreDansLeCours, rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, type LangueDuCours, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu, finirLaSerie, repondreJuste, toutVuHier } from './onglets.fixture.js';
import { Progression } from './Progression.js';

/*
 * Une étape sans carte qu'une autre suit sert à rattraper, et l'écran le dit (M25-D1 à M25-D3). Le
 * cours de test a 25 unités de carte, 15 au chapitre 1 et 10 au chapitre 2, toutes ouvertes ; l'étape
 * en cours, ouverte le 16 octobre, ne cite que des exercices, et la suivante s'ouvre le 21. Le jour
 * est le samedi 17 octobre 2026 : quatre jours, aujourd'hui compris. Le cours n'admet que deux cartes
 * neuves par jour. Données factices, écrites à la main (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const page = () => document.body.textContent ?? '';
const compte = (dues: number, neues: number) => formater(t.heute_compte, { dues, neues });
const fois = (texte: string) => page().split(texte).length - 1;
/** Le panneau du jour libre et de la pause, sous celui du but et du temps. */
const panneauDAbsence = () =>
  Array.from(document.querySelectorAll('details.rythme')).find((panneau) =>
    panneau.querySelector('summary')?.textContent?.startsWith(t.absence_titre),
  );

const PLANNING = {
  etapes: [
    { titre: 'Woche 1', seance: '2026-10-07', genre: 'cours', modules: [CHAPITRE_1] },
    { titre: 'Woche 2', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_2] },
    { titre: 'Woche 3', seance: '2026-10-16', genre: 'revision', modules: ['ex000001'] },
    { titre: 'Woche 4', seance: '2026-10-21', genre: 'cours', modules: ['sc000001'] },
  ],
};
const DEUX_PAR_JOUR = { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 2 };
const AVEC_EXAMEN = {
  planning: PLANNING,
  leitner: DEUX_PAR_JOUR,
  memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-12-01' },
};

/** Le cours à l'étape sans carte, ses `vues` premières unités vues début octobre et dues. */
const aLEtape = (vues: number, champs: Record<string, unknown> = {}): ContexteCours =>
  contexteVu(vues, { ...AVEC_EXAMEN, ...champs });

const ligne = (parJour: number, reste: number, avant = '21.10.2026') =>
  `«Woche 3» hat keine eigenen Karten: Zeit, Früheres aufzuholen. Mit ${parJour} neuen Karten ` +
  `pro Tag hast du vor dem ${avant} alles Bisherige gesehen. Noch nicht gesehen: ${reste}.`;

it('heute_dit_avant_la_premiere_reponse_que_la_journee_sert_a_rattraper', () => {
  // Vingt cartes ouvertes pas encore vues, quatre jours : cinq par jour, au-delà des deux du cours.
  rendreDansLeCours(<Heute />, aLEtape(5));
  expect(page()).toContain(compte(5, 5));
  expect(fois(ligne(5, 20))).toBe(1);
  // Tout tient dans la journée habituelle : rien ne manquera à l'ouverture suivante.
  expect(page()).not.toContain('fehlen dir');
});

it('heute_dit_ce_qui_restera_a_l_ouverture_suivante', () => {
  // Sept places par jour, révisions comprises (M25-D5). Aujourd'hui, les cinq dues en laissent deux ;
  // demain, six cartes neuves ; puis les premières reviennent, à deux jours, et il en reste cinq
  // places, puis une. Quatorze des vingt passent.
  const contexte = aLEtape(5);
  contexte.preferences = { ...contexte.preferences, rythme: { but: 'cours', temps: 1 } };
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(compte(5, 2));
  expect(page()).toContain(
    `${ligne(5, 20)} Mit 1 Min. pro Tag fehlen dir dann voraussichtlich noch etwa 6.`,
  );
});

it('heute_dit_une_seule_carte_par_jour_au_singulier', () => {
  // Vingt unités vues, et le sens direct seul : deux cartes du chapitre 2 restent, une par jour.
  const contexte = aLEtape(20);
  const { cartes } = contexte.preferences;
  contexte.preferences = { ...contexte.preferences, cartes: { ...cartes, sens: 'direct' } };
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain('Mit 1 neuen Karte pro Tag hast du vor dem 21.10.2026 alles Bisherige');
  expect(page()).toContain('Noch nicht gesehen: 2.');
});

it('la_ligne_s_en_va_a_la_premiere_reponse_et_revient_a_la_fin_de_la_serie', () => {
  rendreDansUnCoursVivant(<Heute />, aLEtape(5));
  expect(page()).toContain(ligne(5, 20));
  repondreJuste();
  expect(page()).not.toContain('aufzuholen');
  // La série finie, les cinq cartes neuves vues : le rythme du matin reste, quinze sont à voir.
  finirLaSerie();
  expect(fois(ligne(5, 15))).toBe(1);
});

it('avant_une_serie_suivante_la_ligne_n_est_plus_en_tete', () => {
  // L'étape suivante s'ouvre demain : les vingt cartes sont pour aujourd'hui, en deux séries.
  const demain = { ...PLANNING.etapes[3], seance: '2026-10-18' };
  const planning = { etapes: [...PLANNING.etapes.slice(0, 3), demain] };
  // Une pause annoncée pour plus tard : son panneau porte la ligne de l'effort.
  const absence = { libre: null, pause: { du: '2026-10-19', au: '2026-10-20' } };
  const pause = (jour: string) => jour === '2026-10-19' || jour === '2026-10-20';
  const contexte = { ...aLEtape(5, { planning }), absence, joursLibres: pause };
  rendreDansUnCoursVivant(<Heute />, contexte);
  // La première série a vingt places : les cinq dues, et quinze des vingt cartes neuves du jour.
  expect(page()).toContain(compte(5, 15));
  expect(fois(ligne(20, 20, '18.10.2026'))).toBe(1);
  expect(panneauDAbsence()?.textContent).not.toContain('aufzuholen');
  // La première série finie, quinze cartes neuves vues : l'écran de fin le dit.
  finirLaSerie();
  expect(fois(ligne(20, 5, '18.10.2026'))).toBe(1);
  // La série suivante ne le redit pas en tête ; le panneau de la pause garde la ligne de l'effort.
  cliquer(t.heute_encore);
  expect(page()).toContain(compte(0, 5));
  expect(fois(ligne(20, 5, '18.10.2026'))).toBe(1);
  expect(panneauDAbsence()?.textContent).toContain('aufzuholen');
});

it('fortschritt_montre_la_meme_ligne', () => {
  rendreDansLeCours(<Progression />, aLEtape(5));
  expect(fois(ligne(5, 20))).toBe(1);
});

it('un_jour_qui_deborde_ne_dit_pas_le_rattrapage', () => {
  // Vingt-trois dues pour une portion de vingt : aucune carte neuve, et la ligne du retard seule.
  rendreDansLeCours(<Heute />, aLEtape(23));
  expect(page()).toContain(compte(20, 0));
  expect(page()).toContain('angestaut');
  expect(page()).not.toContain('aufzuholen');
});

it('un_jour_libre_la_ligne_n_est_que_sous_l_absence_annoncee', () => {
  const libre = (jour: string) => jour === '2026-10-17';
  const contexte = { ...aLEtape(5), absence: { libre: 6, pause: null }, joursLibres: libre };
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(t.heute_libre);
  expect(page()).toContain(compte(5, 0));
  // Trois jours restent, le jour libre ne comptant pas : sept par jour.
  expect(fois(ligne(7, 20))).toBe(1);
  expect(panneauDAbsence()?.textContent).toContain('aufzuholen');
});

it('en_pause_aucune_carte_neuve_et_la_ligne_compte_les_jours_qui_restent', () => {
  const pause = (jour: string) => jour === '2026-10-17' || jour === '2026-10-18';
  const absence = { libre: null, pause: { du: '2026-10-17', au: '2026-10-18' } };
  rendreDansLeCours(<Heute />, { ...aLEtape(5), absence, joursLibres: pause });
  expect(page()).toContain(formater(t.heute_pause, { datum: '18.10.2026' }));
  expect(page()).toContain(compte(5, 0));
  // Les 19 et 20 restent : dix par jour, dit sous la pause annoncée.
  expect(fois(ligne(10, 20))).toBe(1);
  expect(panneauDAbsence()?.textContent).toContain('aufzuholen');
});

it('une_absence_annoncee_un_autre_jour_ne_repete_pas_la_ligne', () => {
  // La pause des 18 et 19 laisse deux jours : dix par jour, dit une seule fois, en tête.
  const pause = (jour: string) => jour === '2026-10-18' || jour === '2026-10-19';
  const absence = { libre: null, pause: { du: '2026-10-18', au: '2026-10-19' } };
  rendreDansLeCours(<Heute />, { ...aLEtape(5), absence, joursLibres: pause });
  expect(fois(ligne(10, 20))).toBe(1);
  expect(panneauDAbsence()?.textContent).toContain(t.absence_pause);
  expect(panneauDAbsence()?.textContent).not.toContain('aufzuholen');
});

it('sans_rien_a_rattraper_l_ecran_ne_dit_rien', () => {
  rendreDansLeCours(<Heute />, toutVuHier(false, AVEC_EXAMEN));
  expect(page()).not.toContain('aufzuholen');
  cleanup();
  rendreDansLeCours(<Progression />, toutVuHier(false, AVEC_EXAMEN));
  expect(page()).not.toContain('aufzuholen');
});

it('sans_date_d_examen_le_plafond_du_cours_reste_et_rien_ne_se_dit', () => {
  rendreDansLeCours(<Heute />, aLEtape(5, { memoire: undefined }));
  expect(page()).toContain(compte(5, 2));
  expect(page()).not.toContain('aufzuholen');
});

it('une_derniere_etape_sans_carte_garde_le_plafond_et_ne_dit_rien', () => {
  const planning = { etapes: PLANNING.etapes.slice(0, 3) };
  rendreDansLeCours(<Heute />, aLEtape(5, { planning }));
  expect(page()).toContain(compte(5, 2));
  expect(page()).not.toContain('aufzuholen');
});

it.each<LangueDuCours>(['de', 'fr'])('la_ligne_dans_la_langue_du_cours_%s', (langue) => {
  rendreDansLeCours(<Heute />, aLEtape(5, { langue }));
  const textes = TEXTES_COURS[langue];
  const attendue = formater(textes.vient_rattrapage_n, {
    n: 5,
    etape: 'Woche 3',
    datum: langue === 'de' ? '21.10.2026' : '21/10/2026',
    reste: 20,
  });
  expect(page()).toContain(attendue);
  expect(attendue).toContain(langue === 'de' ? 'Zeit, Früheres aufzuholen' : 'rattraper');
});
