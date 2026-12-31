// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { Projection } from '../../../domaine/seances/projection.js';
import { projeter } from '../../../domaine/seances/projection.js';
import {
  contexteDeTest,
  rendreDansUnCoursNavigable,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { contexteVu, repondreJuste } from './onglets.fixture.js';
import { VoirVenir } from './VoirVenir.js';

/*
 * L'estimation du jour de l'examen et la charge par semaine, dans « Fortschritt » (M27). Le calcul a
 * ses tests dans le domaine : ici, ce qu'il rend est écrit à la main, sauf dans un test, qui mène le
 * vrai calcul. Le test se passe le samedi 17 octobre 2026.
 */

vi.mock('../../../domaine/seances/projection.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/seances/projection.js')>();
  return { ...reel, projeter: vi.fn(reel.projeter) };
});

const FSRS = { memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-11-20' } };

/** Cinquante éléments répondus : ceux du cours, puis des éléments retirés depuis, qui comptent aussi. */
function reponses(cours: CoursServi, n: number): Evenement[] {
  const ids = contexteDeTest({ cours }).cours.unites.map(({ id }) => id);
  return Array.from({ length: n }, (_, i) =>
    reponseDeTest(i, ids[i] ?? `zz${String(i).padStart(6, '0')}`, true, '2026-10-16'),
  );
}

function afficher(champs: Record<string, unknown> = FSRS, n = 50, temps: 15 | null = 15) {
  const cours = { ...coursServiDeTest(), ...champs } as CoursServi;
  const contexte = contexteDeTest({ cours, evenements: reponses(cours, n) });
  contexte.preferences.rythme.temps = temps;
  const jours = temps === null ? [] : JOURS;
  rendreDansUnCoursVivant(<VoirVenir jours={jours} neuves={0} dues={0} />, contexte);
}
// Trente secondes entre deux réponses, donc 29,4 par élément : 30 min en font 61.
const JOURS = [
  {
    reponses: Array.from({ length: 50 }, (_, i) => {
      const reponse = reponseDeTest(0, `zz${String(i).padStart(6, '0')}`, true, '2026-10-16');
      const heure = new Date(Date.UTC(2026, 9, 16, 6, 0, i * 30)).toISOString();
      return { ...reponse, repondu_a: heure };
    }),
    decouverts: 0,
  },
];

const PARTS = { aujourdhui: 0.459, examen: 0.899 };
function rendre(projection: Partial<Projection>) {
  vi.mocked(projeter).mockImplementation(function* () {
    yield;
    return { ...PARTS, paliers: [], pasVues: 0, semaines: [], ...projection };
  });
}
const semaine = (debut: string, fin: string, parJour: number) => ({ debut, fin, parJour });
const calculer = () => act(() => void vi.runAllTimers());
const texte = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(projeter).mockReset();
});

it('l_estimation_se_dit_en_une_phrase_arrondie_vers_le_bas_apres_un_mot_d_attente', () => {
  rendre({});
  afficher();
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    'Bis zur Prüfung am 20.11.2026',
  );
  expect(screen.getByRole('status').textContent).toBe(TEXTES_COURS.de.projection_calcul);
  calculer();
  expect(screen.queryByRole('status')).toBeNull();
  expect(texte()).toContain('ungefähr 85 % der Fragen auf den Karten. Heute sind es 45 %.');
  expect(texte()).toContain('Alle Karten: heute 45 %, an der Prüfung 85 %');
  expect(texte()).toContain(TEXTES_COURS.de.projection_reserve);
  expect(texte()).not.toContain('nicht mehr dran');
});

it.each<[string, Record<string, unknown>]>([
  ['sans date d’examen', { memoire: { algorithme: 'fsrs', retention: 0.9 } }],
  ['le jour de l’examen', { memoire: { ...FSRS.memoire, examen: '2026-10-17' } }],
  ['dans un cours pas tout en FSRS', { memoire: { ...FSRS.memoire, algorithme: 'leitner' } }],
])('rien_ne_paraît %s', (_nom, champs) => {
  afficher(champs);
  expect(texte()).toBe('');
});

it('avant_cinquante_elements_une_phrase_dit_combien_il_en_manque', () => {
  afficher(FSRS, 47);
  calculer();
  expect(texte()).toContain('Nach 50 beantworteten Fragen');
  expect(texte()).toContain('Noch 3.');
  expect(projeter).not.toHaveBeenCalled();
});

it('un_pre_test_ne_compte_pas_parmi_les_elements_repondus', () => {
  rendre({});
  const cours = { ...coursServiDeTest(), ...FSRS } as CoursServi;
  const premiere = contexteDeTest({ cours }).cours.unites[0].id;
  const pretest = reponseDeTest(0, premiere, true, '2026-10-16', 'pretest');
  const evenements = [pretest, ...reponses(cours, 50).slice(1)];
  const contexte = contexteDeTest({ cours, evenements });
  rendreDansUnCoursVivant(<VoirVenir jours={JOURS} neuves={0} dues={0} />, contexte);
  expect(texte()).toContain('Noch 1.');
});

it('un_temps_choisi_ici_laisse_la_serie_entamee_dans_heute_continuer', () => {
  rendre({});
  const contexte = contexteVu(12, FSRS);
  const retires = Array.from({ length: 40 }, (_, i) =>
    reponseDeTest(100 + i, `zz${String(i).padStart(6, '0')}`, true, '2026-10-16'),
  );
  const rendu = rendreDansUnCoursNavigable(
    {
      heute: () => <Heute />,
      progression: () => <VoirVenir jours={JOURS} neuves={0} dues={0} />,
    },
    'heute',
    { ...contexte, evenements: [...contexte.evenements, ...retires] },
  );
  repondreJuste();
  const serie = () =>
    ['.progressline', '.card'].map((ou) => document.querySelector(ou)?.textContent);
  const avant = serie();
  expect(avant).not.toContain(undefined);

  rendu.aller('progression');
  fireEvent.click(screen.getByRole('radio', { name: '15 Min.' }));
  expect(vi.mocked(contexte.changerPreferences)).toHaveBeenCalled();
  rendu.aller('heute');
  expect(serie()).toEqual(avant);
});

it('chaque_partie_du_programme_a_sa_ligne_et_ce_qui_ne_viendra_pas_se_compte', () => {
  rendre({
    pasVues: 12,
    paliers: [
      { id: 'pa000001', titre: 'Teil A', aujourdhui: 0.7, examen: 0.95 },
      { id: 'pa000002', titre: 'Teil B', aujourdhui: 0, examen: 0.61 },
    ],
  });
  afficher();
  calculer();
  expect([...document.querySelectorAll('.parts .hors-ecran')].map((e) => e.textContent)).toEqual([
    'Teil A: heute 70 %, an der Prüfung 95 %',
    'Teil B: heute 0 %, an der Prüfung 60 %',
  ]);
  expect(texte()).toContain('12 neue Karten kommen so bis zur Prüfung nicht mehr dran.');
});

const SEMAINES = [
  semaine('2026-10-12', '2026-10-18', 20),
  semaine('2026-10-19', '2026-10-25', 40),
  semaine('2026-10-26', '2026-11-01', 20),
  semaine('2026-11-02', '2026-11-08', 40),
];

it('les_semaines_qui_debordent_se_nomment_et_chacune_se_lit', () => {
  rendre({ semaines: SEMAINES });
  afficher();
  calculer();
  expect(texte()).toContain(
    'Deine Zeit: 15 Min. pro Tag. Eng wird es vom 19.10. bis 25.10. und ab dem 02.11.',
  );
  const lues = within(screen.getAllByRole('list').at(-1) as HTMLElement).getAllByRole('listitem');
  expect(lues.map((ligne) => ligne.textContent)).toEqual([
    'Woche ab 12.10.2026: etwa 10 Min. pro Tag',
    'Woche ab 19.10.2026: etwa 20 Min. pro Tag mehr als deine Zeit',
    'Woche ab 26.10.2026: etwa 10 Min. pro Tag',
    'Woche ab 02.11.2026: etwa 20 Min. pro Tag mehr als deine Zeit',
  ]);
});

it.each<[string, number[], string]>([
  ['tout tient', [20, 20], TEXTES_COURS.de.charge_place],
  ['rien ne tient', [40, 40], TEXTES_COURS.de.charge_toutes],
  ['trop de périodes', [40, 0, 40, 0, 40, 0, 40, 0, 40, 0], 'Eng wird es in 5 von 10 Wochen.'],
])('la_phrase_de_la_charge_quand %s', (_nom, charges, phrase) => {
  rendre({
    semaines: charges.map((n, i) => {
      const jour = String(i + 1).padStart(2, '0');
      return semaine(`2026-11-${jour}`, `2026-11-${jour}`, n);
    }),
  });
  afficher();
  calculer();
  expect(texte()).toContain(phrase);
});

it('sans_rythme_connu_la_charge_se_compte_en_cartes', () => {
  rendre({ semaines: SEMAINES.slice(0, 1) });
  afficher(FSRS, 50, null);
  calculer();
  expect(texte()).toMatch(/Dein Tag: etwa \d+ Karten\./);
  expect(texte()).toContain('Woche ab 12.10.2026: etwa 20 Karten pro Tag');
});

it('un_autre_temps_refait_l_estimation_sans_vider_l_ecran_ni_fermer_le_panneau', () => {
  rendre({ semaines: SEMAINES });
  afficher();
  calculer();
  const choix = screen.getByRole('radio', { name: '30 Min.' });
  rendre({ examen: 0.95 });
  fireEvent.click(choix);
  expect(texte()).toContain('ungefähr 85 %');
  expect(screen.getByRole('radio', { name: '30 Min.' })).toBe(choix);
  calculer();
  expect(texte()).toContain('ungefähr 95 %');
  expect(vi.mocked(projeter).mock.lastCall?.[0].rythme.capacite).toBe(61);
});

it('le_vrai_calcul_va_du_cours_a_l_ecran', () => {
  const planning = {
    paliers: [{ id: 'pa000001', titre: 'Teil A', but: 'Lesen' }],
    etapes: [
      {
        titre: 'Woche 1',
        seance: '2026-10-10',
        genre: 'cours',
        modules: [CHAPITRE_1, CHAPITRE_2],
        palier: 'pa000001',
      },
    ],
  };
  afficher({ ...FSRS, planning });
  calculer();
  expect(texte()).toMatch(/Teil A: heute \d+ %, an der Prüfung \d+ %/);
  expect(document.querySelectorAll('.barres > span:not(.limite)')).toHaveLength(6);
});
