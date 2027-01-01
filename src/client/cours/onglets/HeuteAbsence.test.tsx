// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2 } from '../../../domaine/cours/cours.fixture.js';
import type { ReglageDAbsence } from '../../../domaine/journal/evenement.js';
import { rendreDansLeCours } from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Apercu } from './Apercu.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu } from './onglets.fixture.js';
import { Progression } from './Progression.js';

/*
 * Le jour libre et la pause, à l'écran (M24). Le cours de test a 25 unités de carte, 15 au chapitre 1
 * et 10 au chapitre 2 ; le jour est le samedi 17 octobre 2026. Données factices, écrites à la main
 * (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const page = () => document.body.textContent ?? '';
const libreLe =
  (...jours: string[]) =>
  (jour: string) =>
    jours.includes(jour);

/** Le chapitre 1 est à voir avant le 21, quatre jours, aujourd'hui compris. */
const PLANNING = {
  etapes: [
    { titre: 'Woche 1', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_1] },
    { titre: 'Woche 2', seance: '2026-10-21', genre: 'cours', modules: [CHAPITRE_2] },
  ],
};

/** Le contexte de `contexteVu`, avec les absences données. */
const vu = (
  vues: number,
  absences: Partial<Pick<ContexteCours, 'absence' | 'joursLibres'>> = {},
  planning?: typeof PLANNING,
): ContexteCours => ({
  ...contexteVu(vues, planning === undefined ? {} : { planning }),
  ...absences,
});

/** « Heute » dans ce réglage ; rend le réglage que chaque geste annonce. */
function heute(absence: ReglageDAbsence, vus = 5) {
  const contexte = vu(vus, { absence });
  contexte.changerAbsence = vi.fn(async () => true);
  rendreDansLeCours(<Heute />, contexte);
  return contexte.changerAbsence;
}

const jourLibre = () => screen.getByLabelText(t.absence_jour) as HTMLSelectElement;
const date = (nom: string) => screen.getByLabelText(nom) as HTMLInputElement;
const dater = (nom: string, value: string) => fireEvent.change(date(nom), { target: { value } });
const poser = () =>
  screen.getByRole('button', { name: t.absence_pause_poser, hidden: true }) as HTMLButtonElement;

it('le_jour_libre_se_choisit_et_se_retire', () => {
  const pause = { du: '2026-10-20', au: '2026-10-22' };
  const changer = heute({ libre: null, pause });
  expect(jourLibre().value).toBe('');
  expect([...jourLibre().options].map(({ text }) => text)).toEqual(
    `${t.absence_jour_aucun} Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag`.split(
      ' ',
    ),
  );
  fireEvent.change(jourLibre(), { target: { value: '7' } });
  // Le réglage part entier : la pause annoncée y reste.
  expect(changer).toHaveBeenLastCalledWith({ libre: 7, pause });
  cleanup();

  const retirer = heute({ libre: 7, pause: null });
  expect(jourLibre().value).toBe('7');
  expect(page()).toContain(`${t.absence_titre} (Sonntag)`);
  fireEvent.change(jourLibre(), { target: { value: '' } });
  expect(retirer).toHaveBeenLastCalledWith({ libre: null, pause: null });
});

it('une_pause_s_annonce_d_aujourd_hui_a_quatorze_jours_au_plus', () => {
  const changer = heute({ libre: 7, pause: null });
  // Une semaine est proposée.
  expect([date(t.absence_pause_du).value, date(t.absence_pause_au).value]).toEqual([
    '2026-10-17',
    '2026-10-23',
  ]);
  // Quatorze jours passent, quinze non.
  dater(t.absence_pause_au, '2026-10-31');
  expect(poser().disabled).toBe(true);
  dater(t.absence_pause_au, '2026-10-30');
  expect(poser().disabled).toBe(false);
  // Hier, une fin avant le début, une date effacée : non plus.
  dater(t.absence_pause_du, '2026-10-16');
  expect(poser().disabled).toBe(true);
  dater(t.absence_pause_du, '');
  expect(poser().disabled).toBe(true);
  dater(t.absence_pause_du, '2026-10-20');
  dater(t.absence_pause_au, '2026-10-19');
  expect(poser().disabled).toBe(true);
  dater(t.absence_pause_au, '2026-10-20');
  poser().click();
  expect(changer).toHaveBeenLastCalledWith({
    libre: 7,
    pause: { du: '2026-10-20', au: '2026-10-20' },
  });
});

it('un_debut_plus_tard_que_la_fin_propose_une_semaine', () => {
  heute({ libre: null, pause: null });
  dater(t.absence_pause_du, '2026-10-20');
  expect(date(t.absence_pause_au).value).toBe('2026-10-23');
  dater(t.absence_pause_du, '2026-12-01');
  expect(date(t.absence_pause_au).value).toBe('2026-12-07');
  // Un début qui met la fin à plus de quatorze jours aussi.
  dater(t.absence_pause_du, '2026-11-01');
  expect(date(t.absence_pause_au).value).toBe('2026-11-07');
});

it('une_pause_annoncee_s_annule_en_cours_elle_s_arrete_passee_elle_ne_se_dit_plus', () => {
  const avant = heute({ libre: null, pause: { du: '2026-10-20', au: '2026-10-22' } });
  expect(page()).toContain('Pause vom 20.10.2026 bis 22.10.2026.');
  expect(page()).not.toContain(t.heute_libre);
  cliquer(t.absence_pause_annuler);
  expect(avant).toHaveBeenLastCalledWith({ libre: null, pause: null });
  cleanup();

  const pendant = heute({ libre: 3, pause: { du: '2026-10-17', au: '2026-10-17' } });
  cliquer(t.absence_pause_arreter);
  expect(pendant).toHaveBeenLastCalledWith({ libre: 3, pause: null });
  cleanup();

  const apres = heute({ libre: 3, pause: { du: '2026-10-10', au: '2026-10-16' } });
  expect(page()).not.toContain('Pause vom');
  fireEvent.change(jourLibre(), { target: { value: '2' } });
  expect(apres).toHaveBeenLastCalledWith({ libre: 2, pause: null });
});

it('un_jour_libre_heute_le_dit_garde_les_revisions_et_ne_donne_rien_de_neuf', () => {
  const contexte = vu(5, { joursLibres: libreLe('2026-10-17') }, PLANNING);
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(t.heute_libre);
  expect(page()).toContain(formater(t.heute_compte, { dues: 5, neues: 0 }));
  expect(screen.getByRole('button', { name: t.cartes_retourner })).toBeTruthy();
  cleanup();

  // Deux heures au choix n'y changent rien : un jour libre ne se remplit pas.
  const long = {
    ...contexte,
    preferences: { ...contexte.preferences, rythme: { but: 'cours' as const, temps: 120 } },
  };
  rendreDansLeCours(<Heute />, long);
  expect(page()).toContain(formater(t.heute_compte, { dues: 5, neues: 0 }));
  cleanup();

  // Le même jour, sans absence.
  rendreDansLeCours(<Heute />, vu(5, {}, PLANNING));
  expect(page()).not.toContain(t.heute_libre);
  expect(page()).not.toContain(formater(t.heute_compte, { dues: 5, neues: 0 }));
});

it('en_pause_heute_dit_jusqu_a_quand_meme_sans_rien_a_revoir', () => {
  const absence = { libre: null, pause: { du: '2026-10-15', au: '2026-10-20' } };
  const contexte = vu(0, { absence, joursLibres: libreLe('2026-10-17') });
  rendreDansLeCours(<Heute />, contexte);
  expect(page()).toContain(formater(t.heute_pause, { datum: '20.10.2026' }));
  expect(page()).toContain(t.heute_rien);
});

it('l_effort_se_dit_sous_une_absence_annoncee_et_en_tient_compte', () => {
  const parJour = (n: number) => `Mit ${n} neuen Karten pro Tag`;
  rendreDansLeCours(<Heute />, vu(0, {}, PLANNING));
  expect(page()).not.toContain('neuen Karten pro Tag');
  cleanup();

  // Quinze cartes du 17 au 20, dont deux jours de pause : huit par jour, et non quatre.
  const absence = { libre: null, pause: { du: '2026-10-18', au: '2026-10-19' } };
  const joursLibres = libreLe('2026-10-18', '2026-10-19');
  rendreDansLeCours(<Heute />, vu(0, { absence, joursLibres }, PLANNING));
  expect(page()).toContain(parJour(8));
  cleanup();
  rendreDansLeCours(<Progression />, vu(0, {}, PLANNING));
  expect(page()).toContain(parJour(4));
});

it('les_sept_jours_montrent_le_jour_libre_vide', () => {
  const joursLibres = libreLe('2026-10-18');
  rendreDansLeCours(<Progression />, vu(5, { joursLibres }, PLANNING));
  expect(page()).toContain(t.vient_demain_libre);
  expect(page()).not.toContain('Morgen: etwa');
  const [demain, apres] = document.querySelectorAll('.semaine li');
  expect(demain?.querySelector('.hors-ecran')?.textContent).toBe('18.10.2026: frei');
  expect(demain?.querySelector('.nombres')?.textContent).toBe('–');
  expect(apres?.querySelector('.hors-ecran')?.textContent).toContain('19.10.2026: ');
  expect(apres?.querySelector('.hors-ecran')?.textContent).not.toContain('frei');
});

it('un_jour_libre_ce_qui_est_du_passe_au_lendemain', () => {
  const demain = (joursLibres: (jour: string) => boolean) => {
    rendreDansLeCours(<Progression />, vu(5, { joursLibres }));
    const texte = document.querySelector('.semaine li .nombres b')?.textContent;
    cleanup();
    return Number(texte);
  };
  // Aujourd'hui libre : les cinq dues passent à demain, et aucune carte neuve n'est donnée.
  expect(demain(libreLe('2026-10-17'))).toBe(5);
  // Sans jour libre, les dues se font aujourd'hui ; demain reviennent les quinze cartes neuves
  // d'aujourd'hui, à leur premier retour (U1-D6).
  expect(demain(libreLe())).toBe(15);
});

it('la_serie_saute_un_jour_libre_dans_les_deux_ecrans', () => {
  // `contexteVu` répond la veille ou avant : le 16 sans réponse, libre, ne coupe pas la série.
  for (const [Onglet, texte] of [
    [Progression, t.progression_serie_1],
    [Apercu, t.apercu_serie_1.split(' · ')[0] as string],
  ] as const) {
    const contexte = contexteVu(1);
    const jour = contexte.evenements[0]?.repondu_a.slice(0, 10) as string;
    const libre = (j: string) => j > jour;
    rendreDansLeCours(<Onglet />, { ...contexte, joursLibres: libre });
    expect(page()).toContain(texte);
    cleanup();
  }
});

it('le_panneau_ouvert_le_reste_quand_le_reglage_change_l_ecran', () => {
  // Choisir aujourd'hui pour jour libre remplace la séance par l'écran du jour libre : le panneau,
  // remonté, reste ouvert, pour vérifier ou défaire le choix (U1-D4).
  const contexte = vu(5);
  rendreDansLeCours(<Heute />, contexte);
  const panneau = () => jourLibre().closest('details') as HTMLDetailsElement;
  expect(panneau().open).toBe(false);
  // Le navigateur dit lui-même que le panneau a changé : le test n'envoie pas `toggle`.
  fireEvent.click(panneau().querySelector('summary') as HTMLElement);
  expect(panneau().open).toBe(true);
  cleanup();

  rendreDansLeCours(<Heute />, {
    ...contexte,
    absence: { libre: 6, pause: null },
    joursLibres: libreLe('2026-10-17'),
  });
  expect(page()).toContain(t.heute_libre);
  expect(panneau().open).toBe(true);
});
