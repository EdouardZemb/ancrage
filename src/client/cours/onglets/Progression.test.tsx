// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import {
  coursAvecChampsDeCarte,
  coursAvecDeuxGroupesDeTextes,
  coursAvecReglages,
  coursSans,
  coursServiDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { APPAREIL_DE_TEST, idDeTest } from '../../stockage/evenements.fixture.js';
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from '../contexte-cours.fixture.js';
import { Progression } from './Progression.js';

afterEach(cleanup);

// Les 14 jours de l'écran : du 4 au 17 octobre 2026.
const PREMIER_JOUR = '2026-10-04';
const MODULES_ANNEXES = ['morphologie', 'schema', 'texte-annote', 'exercices'];

/** Une suite de réponses : le numéro de chacune (son identifiant, sa seconde) est donné par la suite. */
function reponses(
  depart: number,
  jour: string,
  ...unites: [unite: string, juste: boolean][]
): Evenement[] {
  return unites.map(([unite, juste], i) => reponseDeTest(depart + i, unite, juste, jour));
}

/** Un examen remis, avec ses chiffres. */
function examen(
  n: number,
  jour: string,
  resultat: {
    points?: number;
    questions?: number;
    note?: number;
    minutes?: number;
    chapitres?: number;
  } = {},
  unite = 'ey000001',
): Evenement {
  return {
    id: idDeTest(n),
    cours: 'cs000001',
    unite,
    type: 'examen',
    resultat: { points: 15, questions: 20, note: 4.5, minutes: 14, chapitres: 2, ...resultat },
    repondu_a: `${jour}T09:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}.000+02:00`,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** Un journal sur plusieurs jours, dont un hors de la fenêtre de 14 jours. */
const JOURNAL: Evenement[] = [
  // Aujourd'hui : un mot, un point de schéma, un exercice, tous réussis.
  ...reponses(0, '2026-10-17', ['w0000001', true], ['q0000001', true], ['e1000001', true]),
  // Hier : un autre point de schéma.
  ...reponses(10, '2026-10-16', ['q0000002', true]),
  // Le 14 : six réponses, dont un texte et un exercice réussis, un exercice raté.
  ...reponses(
    20,
    '2026-10-14',
    ['c1000001', true],
    ['c1000001', false],
    ['t1000001', true],
    ['e2000001', true],
    ['e2000002', false],
    ['c1000002', false],
  ),
  // Le premier jour de la fenêtre.
  ...reponses(30, PREMIER_JOUR, ['c1000002', true], ['e1000002', false]),
  // La veille de la fenêtre : compte dans le total, pas dans les barres.
  ...reponses(
    40,
    '2026-10-03',
    ['c1000003', true],
    ['c1000003', true],
    ['c1000003', true],
    ['c1000003', true],
    ['c1000003', true],
  ),
];

function barres(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('.days > div'));
}

function total(): string {
  const lignes = document.querySelectorAll('section > ul.totaux > li');
  return Array.from(lignes, (ligne) => ligne.textContent).join(' · ');
}

/** Les lignes `<b> <span> <em>` du tableau qui suit le titre. */
function lignes(titre: string): string[][] {
  const entete = screen.getByRole('heading', { name: titre });
  const table = entete.nextElementSibling as HTMLElement;
  expect(table.className).toBe('table');
  return Array.from(table.querySelectorAll<HTMLElement>(':scope > div')).map((ligne) => [
    ligne.querySelector('b')?.textContent ?? '',
    ligne.querySelector('span')?.textContent ?? '',
    ligne.querySelector('em')?.textContent ?? '',
  ]);
}

function couleurs(titre: string): string[] {
  const entete = screen.getByRole('heading', { name: titre });
  return Array.from((entete.nextElementSibling as HTMLElement).querySelectorAll('em')).map(
    (note) => note.style.color,
  );
}

describe('Progression', () => {
  it('quatorze_jours_et_totaux', () => {
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements: JOURNAL }));

    expect(screen.getByRole('heading', { name: 'Letzte 14 Tage' })).toBeTruthy();
    // Quatorze barres, du 4 au 17, avec le numéro du jour dessous.
    expect(barres()).toHaveLength(14);
    expect(
      Array.from(document.querySelectorAll('.dayl span')).map((jour) => jour.textContent),
    ).toEqual(['4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17']);
    const attendu: Record<string, number> = {
      '2026-10-04': 2,
      '2026-10-14': 6,
      '2026-10-16': 1,
      '2026-10-17': 3,
    };
    const jours = Array.from({ length: 14 }, (_, i) => `2026-10-${String(4 + i).padStart(2, '0')}`);
    expect(barres().map((barre) => barre.getAttribute('title'))).toEqual(
      jours.map((jour) => `${jour.slice(8)}.10.2026 – Antworten: ${attendu[jour] ?? 0}`),
    );
    // La barre la plus haute est celle du jour le plus chargé ; un jour sans réponse est un trait.
    const hauteurs = barres().map((barre) => Number.parseFloat(barre.style.height));
    expect(hauteurs[10]).toBe(100);
    expect(hauteurs[13]).toBeCloseTo(50);
    expect(hauteurs[0]).toBeCloseTo(100 / 3);
    // Une seule réponse sur six reste lisible : au moins 6 %.
    expect(hauteurs[12]).toBeCloseTo(100 / 6);
    expect(hauteurs[1]).toBe(2);
    expect(barres().map((barre) => barre.className)).toEqual(
      jours.map((jour) => (attendu[jour] === undefined ? 'zero' : '')),
    );
    // Les barres se lisent aussi sans les voir.
    expect(screen.getAllByRole('img', { name: '14.10.2026 – Antworten: 6' })).toHaveLength(1);

    // 17 réponses en tout (dont cinq avant la fenêtre), la série du 16 au 17, et les réussites
    // de chaque module.
    expect(total()).toBe(
      'Antworten insgesamt: 17 · 2 Tage in Folge · 1 von 3 Wörtern in «Baukasten» · ' +
        '2 von 5 Strukturen in den Schemata · Berichte: 1 von 2 · Grammatik: 2 von 5 Aufgaben',
    );
  });

  it('deux_groupes_de_textes_font_un_seul_total', () => {
    const evenements = reponses(0, '2026-10-16', ['t3000001', true]);
    const cours = coursAvecDeuxGroupesDeTextes();
    rendreDansLeCours(<Progression />, contexteDeTest({ cours, evenements }));
    expect(total()).toContain('Berichte: 1 von 3 ·');
  });

  it('un_jour_peu_charge_garde_une_barre_lisible', () => {
    // 1 réponse contre 40 ferait 2,5 % : la barre fait au moins 6 %.
    const evenements = [
      ...reponses(
        0,
        '2026-10-15',
        ...Array.from({ length: 40 }, (): [string, boolean] => ['c1000001', true]),
      ),
      ...reponses(50, '2026-10-16', ['c1000001', true]),
    ];
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));

    const hauteurs = barres().map((barre) => Number.parseFloat(barre.style.height));
    expect(hauteurs.slice(-4)).toEqual([2, 100, 6, 2]);
  });

  it('avant_la_premiere_reponse_une_phrase_tient_lieu_du_graphique_et_des_totaux', () => {
    const phrase = () => screen.queryByText(/^Noch keine Antworten\. .*«Heute»/);
    const neuve = rendreDansLeCours(<Progression />, contexteDeTest());

    expect(phrase()?.previousElementSibling?.textContent).toBe('Letzte 14 Tage');
    expect(document.querySelector('.days, .dayl, .totaux')).toBeNull();
    neuve.unmount();

    // Une réponse d'avant la fenêtre : le graphique est là, tout en traits, et les totaux comptent.
    const evenements = reponses(0, '2026-09-01', ['c1000001', false]);
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));
    expect(phrase()).toBeNull();
    expect(barres()).toHaveLength(14);
    expect(barres().every((barre) => barre.className === 'zero')).toBe(true);
    expect(barres().every((barre) => Number.parseFloat(barre.style.height) === 2)).toBe(true);
    expect(total()).toBe(
      'Antworten insgesamt: 1 · 0 Tage in Folge · 0 von 3 Wörtern in «Baukasten» · ' +
        '0 von 5 Strukturen in den Schemata · Berichte: 0 von 2 · Grammatik: 0 von 5 Aufgaben',
    );
  });

  it('un_module_absent_n_a_pas_de_total', () => {
    for (const [sans, absent] of [
      ['morphologie', 'Wörtern'],
      ['schema', 'Schemata'],
      ['texte-annote', 'Berichte'],
      ['exercices', 'Grammatik'],
    ]) {
      const rendu = rendreDansLeCours(
        <Progression />,
        contexteDeTest({ cours: coursSans(sans), evenements: JOURNAL }),
      );
      const ligne = total();
      expect(ligne, sans).toContain('Antworten insgesamt: 17 · 2 Tage in Folge');
      expect(ligne, sans).not.toContain(absent);
      expect(ligne, sans).not.toContain(' 0 von 0 ');
      // Les trois autres y sont, séparés comme avant.
      expect(ligne.split(' · '), sans).toHaveLength(5);
      rendu.unmount();
    }

    rendreDansLeCours(
      <Progression />,
      contexteDeTest({ cours: coursSans(...MODULES_ANNEXES), evenements: JOURNAL }),
    );
    expect(total()).toBe('Antworten insgesamt: 17 · 2 Tage in Folge');
  });

  it('le_titre_du_module_des_mots_vient_du_contenu', () => {
    const servi = coursServiDeTest();
    const cours: CoursServi = {
      ...servi,
      modules: servi.modules.map((module) =>
        module.type === 'morphologie' ? { ...module, titre: 'Wortbaukasten' } : module,
      ),
    };
    const evenements = reponses(0, '2026-10-17', ['c1000001', true]);
    rendreDansLeCours(<Progression />, contexteDeTest({ cours, evenements }));

    expect(total()).toContain(
      '0 von 3 Wörtern in «Wortbaukasten» · 0 von 5 Strukturen in den Schemata',
    );
  });

  it('la_serie_compte_depuis_hier_quand_aujourd_hui_est_vide', () => {
    const evenements = [
      ...reponses(0, '2026-10-16', ['c1000001', true]),
      ...reponses(10, '2026-10-15', ['c1000001', true]),
    ];
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements, aujourdhui: '2026-10-17' }));

    expect(total()).toContain('Antworten insgesamt: 2 · 2 Tage in Folge');
  });

  it('une_serie_d_un_jour_est_au_singulier', () => {
    const evenements = reponses(0, '2026-10-17', ['c1000001', true]);
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));

    expect(total()).toContain(' · 1 Tag in Folge · ');
  });

  it('les_jours_suivent_le_jour_local_de_l_appareil', () => {
    // 23 h 30 à +02:00 est le 16 ; en UTC, ce serait déjà le 17 à 21 h 30.
    const tard: Evenement = {
      ...reponseDeTest(0, 'c1000001', true, '2026-10-16'),
      repondu_a: '2026-10-16T23:30:00.000+02:00',
    };
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements: [tard] }));

    expect(
      barres()
        .map((barre) => barre.getAttribute('title'))
        .slice(-2),
    ).toEqual(['16.10.2026 – Antworten: 1', '17.10.2026 – Antworten: 0']);
  });

  it('dix_derniers_examens', () => {
    // Douze examens, un par jour, du 1er au 12 octobre ; les deux plus anciens ne se montrent pas.
    const evenements = Array.from({ length: 12 }, (_, i) =>
      examen(i, `2026-10-${String(i + 1).padStart(2, '0')}`, {
        points: 5 + i,
        // 3.5, 4.0, 4.5, 3.5 ... : une note sur trois est insuffisante.
        note: [3.5, 4, 4.5][i % 3],
        minutes: 10 + i,
        chapitres: 1 + (i % 4),
      }),
    );
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));

    expect(screen.getByRole('heading', { name: 'Probeprüfungen' })).toBeTruthy();
    const montres = lignes('Probeprüfungen');
    expect(montres).toHaveLength(10);
    // Le plus récent d'abord (le 12), jusqu'au troisième (le 3).
    expect(montres.map(([jour]) => jour)).toEqual(
      Array.from({ length: 10 }, (_, k) => `${String(12 - k).padStart(2, '0')}.10.2026`),
    );
    expect(montres[0]).toEqual(['12.10.2026', '16 / 20 Punkte · 4 Kapitel · 21 Min.', 'Note 4.5']);
    expect(montres[9]).toEqual(['03.10.2026', '7 / 20 Punkte · 3 Kapitel · 12 Min.', 'Note 4.5']);
    expect(screen.queryByText('02.10.2026')).toBeNull();
    expect(screen.queryByText('01.10.2026')).toBeNull();
    expect(screen.queryByText(/Noch keine Probeprüfung/)).toBeNull();
  });

  it('une_pruefung_ouvre_ses_fautes_avec_la_bonne_reponse', () => {
    // Une remise : trois réponses, une par milliseconde, puis l'examen. Une unité n'est plus au cours.
    const instant = (ms: number) => `2026-10-16T09:00:00.00${ms}+02:00`;
    const remise = [
      ['c1000001', false],
      ['c1000002', true],
      ['zz000000', false],
    ].map(([unite, juste], i) => ({
      ...reponseDeTest(i, unite as string, juste as boolean, '2026-10-16'),
      repondu_a: instant(i + 1),
    }));
    const evenements = [
      ...remise,
      { ...examen(9, '2026-10-16', { points: 1, questions: 4 }), repondu_a: instant(4) },
      examen(10, '2026-10-15', { points: 20, questions: 20 }),
    ];
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));

    // Une Prüfung sans faute n'a pas de bouton.
    const [bouton, ...reste] = screen.getAllByRole('button', { name: /^Fehler ansehen/ });
    expect(reste).toHaveLength(0);
    expect(bouton.textContent).toBe('Fehler ansehen (3)');
    expect(bouton.getAttribute('aria-expanded')).toBe('false');
    const zone = document.getElementById(bouton.getAttribute('aria-controls') ?? '');
    expect(zone?.hidden).toBe(true);

    fireEvent.click(bouton);

    expect(bouton.getAttribute('aria-expanded')).toBe('true');
    expect(zone?.hidden).toBe(false);
    expect(Array.from(zone?.querySelectorAll('li b') ?? []).map((b) => b.textContent)).toEqual([
      'Herz',
    ]);
    // La question sans réponse au journal et l'unité que le cours n'a plus se comptent.
    expect(zone?.textContent).toContain('Ohne Einzelheiten: 2');

    fireEvent.click(bouton);
    expect(zone?.hidden).toBe(true);
  });

  it('les_fautes_d_une_pruefung_montrent_aussi_les_phrases_a_trou_et_les_mots_a_corriger', () => {
    const instant = (ms: number) => `2026-10-16T09:00:00.00${ms}+02:00`;
    const evenements = [
      ...['fb000011', 'fb000012'].map((unite, i) => ({
        ...reponseDeTest(i, unite, false, '2026-10-16'),
        repondu_a: instant(i + 1),
      })),
      { ...examen(9, '2026-10-16', { points: 0, questions: 2 }), repondu_a: instant(3) },
    ];
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));

    fireEvent.click(screen.getByRole('button', { name: 'Fehler ansehen (2)' }));

    const lignes = Array.from(
      document.querySelectorAll('.rebelles li'),
      (ligne) => ligne.textContent,
    );
    expect(lignes[0]).toContain('Die Vorsilbe ___ bedeutet schnell.');
    expect(lignes[0]).toContain('tachy-');
    expect(lignes[1]).toContain('Tachykardi');
    expect(lignes[1]).toContain('Tachykardie');
    expect(screen.queryByText(/Ohne Einzelheiten/)).toBeNull();
  });

  it('cours_en_francais_libelles_dates_et_note_en_francais', () => {
    // Le même écran pour un cours en français (lot I1) : ses libellés, ses jours en JJ/MM/AAAA et
    // sa note avec une virgule.
    const cours: CoursServi = { ...coursServiDeTest(), langue: 'fr' };
    const evenements = [
      examen(0, '2026-10-12', { points: 16, note: 4.5, minutes: 21, chapitres: 4 }),
      ...reponses(10, '2026-10-16', ['w0000001', true]),
    ];
    rendreDansLeCours(<Progression />, contexteDeTest({ cours, evenements }));

    expect(screen.getByRole('heading', { name: '14 derniers jours' })).toBeTruthy();
    expect(
      barres()
        .map((barre) => barre.getAttribute('title'))
        .slice(-2),
    ).toEqual(['16/10/2026 – réponses : 1', '17/10/2026 – réponses : 0']);
    expect(lignes('Examens d’entraînement')).toEqual([
      ['12/10/2026', 'Points : 16 / 20 · chapitres : 4 · 21 min', 'Note 4,5'],
    ]);
    expect(total()).toMatch(
      /^Réponses au total : 1 · Jour d’affilée : 1 · Mots dans « Baukasten » : 1 sur 3/,
    );
  });

  it('examens_colores_selon_la_note_suffisante_du_contenu', () => {
    const evenements = [
      examen(0, '2026-10-10', { note: 3.5 }),
      examen(1, '2026-10-11', { note: 4 }),
      examen(2, '2026-10-12', { note: 4.5 }),
    ];
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));
    // Le plus récent d'abord : 4.5 et 4 suffisent (4 est atteint), 3.5 non.
    expect(couleurs('Probeprüfungen')).toEqual(['var(--good)', 'var(--good)', 'var(--bad)']);
    cleanup();

    rendreDansLeCours(
      <Progression />,
      contexteDeTest({ cours: coursAvecReglages({ noteSuffisante: 4.5 }), evenements }),
    );
    expect(couleurs('Probeprüfungen')).toEqual(['var(--good)', 'var(--bad)', 'var(--bad)']);
  });

  it('aucun_examen_renvoie_vers_l_onglet_du_module', () => {
    rendreDansLeCours(
      <Progression />,
      contexteDeTest({ cours: coursAvecReglages({ titre: 'Prüfung' }) }),
    );

    expect(screen.getByRole('heading', { name: 'Probeprüfungen' })).toBeTruthy();
    expect(screen.getByText('Noch keine Probeprüfung – im Tab «Prüfung» starten.')).toBeTruthy();
  });

  it('les_examens_ne_sont_filtres_par_aucune_unite', () => {
    // L'unité d'un examen est l'identifiant de son module : celle-ci n'est plus celle du cours.
    const evenements = [
      examen(0, '2026-10-10', { note: 5 }, 'ey000001'),
      examen(1, '2026-10-11', { note: 5.5 }, 'zz999999'),
    ];
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements }));

    expect(lignes('Probeprüfungen').map(([jour]) => jour)).toEqual(['11.10.2026', '10.10.2026']);
  });

  it('un_cours_sans_module_examen_montre_les_examens_deja_remis_sans_inviter_a_en_passer', () => {
    const sans = contexteDeTest({
      cours: coursSans('examen'),
      evenements: [examen(0, '2026-10-10')],
    });
    rendreDansLeCours(<Progression />, sans);

    expect(lignes('Probeprüfungen')).toHaveLength(1);
    cleanup();

    rendreDansLeCours(<Progression />, contexteDeTest({ cours: coursSans('examen') }));
    expect(screen.queryByRole('heading', { name: 'Probeprüfungen' })).toBeNull();
    expect(screen.queryByText(/Noch keine Probeprüfung/)).toBeNull();
  });

  describe('la_liste_des_rebelles', () => {
    const TITRE = 'Schwierige Begriffe – nochmal ansehen';
    const HERZ = 'c1000001';
    const LEBER = 'c1000002';
    const NIERE = 'c1000003';

    /** Juste le 1er, puis une faute chacun des jours suivants : `fautes` fautes au rejeu. */
    function rebelle(depart: number, unite: string, fautes: number): Evenement[] {
      return [
        reponseDeTest(depart, unite, true, '2026-10-01'),
        ...Array.from({ length: fautes }, (_, i) =>
          reponseDeTest(depart + 1 + i, unite, false, `2026-10-${String(i + 2).padStart(2, '0')}`),
        ),
      ];
    }

    function leCours(modules?: (tous: CoursServi['modules']) => CoursServi['modules']): CoursServi {
      const servi = coursServiDeTest();
      return {
        ...servi,
        rebelles: { fautes: 2 },
        modules: modules === undefined ? servi.modules : modules(servi.modules),
      };
    }

    /** Les groupes de la liste : le titre du module, puis ses lignes (question, réponse, fautes). */
    function groupes(): { titre: string; lignes: string[][] }[] {
      return Array.from(document.querySelectorAll<HTMLElement>('.rebelles-groupe')).map(
        (groupe) => ({
          titre: groupe.querySelector('h3')?.textContent ?? '',
          lignes: Array.from(groupe.querySelectorAll<HTMLElement>('li > .ligne')).map((ligne) => [
            ligne.querySelector('b')?.textContent ?? '',
            ligne.querySelector('span')?.textContent ?? '',
            ligne.querySelector('em')?.textContent ?? '',
          ]),
        }),
      );
    }

    function rendre(evenements: Evenement[], cours: CoursServi = leCours()) {
      rendreDansLeCours(<Progression />, contexteDeTest({ cours, evenements }));
    }

    it('un_groupe_par_module_dans_l_ordre_du_manifeste_avec_son_titre', () => {
      // Le schéma passe avant les cartes dans le manifeste : il est aussi le premier de la liste.
      const schemaDAbord = (tous: CoursServi['modules']) => [
        ...tous.filter((module) => module.type === 'schema'),
        ...tous.filter((module) => module.type !== 'schema'),
      ];
      rendre(
        [...rebelle(0, HERZ, 2), ...rebelle(10, 'q0000002', 2), ...rebelle(20, 'c2000001', 2)],
        leCours(schemaDAbord),
      );

      expect(screen.getByRole('heading', { name: TITRE })).toBeTruthy();
      expect(groupes().map(({ titre }) => titre)).toEqual([
        'Das Musterorgan',
        'Anfangskapitel',
        'Vorsilben',
      ]);
    });

    it('dans_un_module_par_fautes_decroissantes_puis_dans_l_ordre_du_cours', () => {
      rendre([...rebelle(0, NIERE, 2), ...rebelle(10, HERZ, 2), ...rebelle(20, LEBER, 4)]);

      expect(groupes()).toEqual([
        {
          titre: 'Anfangskapitel',
          lignes: [
            ['Leber', 'Grosse Drüse im Oberbauch', '4× falsch'],
            ['Herz', 'Organ im Brustkorb', '2× falsch'],
            ['Niere', 'Paariges Organ der Harnbildung', '2× falsch'],
          ],
        },
      ]);
    });

    it('chaque_genre_a_sa_question_et_sa_reponse_et_un_vrai_faux_son_libelle', () => {
      rendre([
        ...rebelle(0, HERZ, 2),
        ...rebelle(10, 'w0000001', 2),
        ...rebelle(20, 'q0000002', 2),
        ...rebelle(30, 'e1000001', 2),
        ...rebelle(40, 'fb000007', 2),
        ...rebelle(50, 'fb000009', 2),
      ]);

      const lignes = groupes().flatMap((groupe) => groupe.lignes);
      expect(lignes).toEqual(
        expect.arrayContaining([
          ['Herz', 'Organ im Brustkorb', '2× falsch'],
          ['Gastritis', 'Schmerz im Oberbauch', '2× falsch'],
          ['Zentrum des Organs', 'Mitte', '2× falsch'],
          ['___ Musterus', 'der Musterus', '2× falsch'],
          ['Was bedeutet hyper-?', 'über dem Mass', '2× falsch'],
          ['Der Magen ist ein paariges Organ.', 'Falsch', '2× falsch'],
        ]),
      );
      expect(lignes).toHaveLength(6);
      // Le point rappelle son schéma.
      expect(screen.getByText('Das Musterorgan', { selector: '.indication' })).toBeTruthy();
    });

    it('l_aide_de_chaque_element_figure_sans_champ_ni_bouton_de_reponse', () => {
      rendre(
        [...rebelle(0, HERZ, 2), ...rebelle(10, 'q0000002', 2), ...rebelle(20, 'fb000009', 2)],
        coursAvecChampsDeCarte(leCours(), HERZ, {
          aide: 'Herz pumpt, Leber filtert.',
          confonduAvec: LEBER,
        }),
      );

      expect(screen.getAllByText('Merkhilfe')).toHaveLength(3);
      expect(screen.getByText('Herz pumpt, Leber filtert.')).toBeTruthy();
      expect(screen.getByText(/Nicht verwechseln mit:/)).toBeTruthy();
      expect(screen.getByText('Übungsschema ohne Vorbild')).toBeTruthy();
      expect(screen.getByText('Der Magen ist ein Hohlorgan.')).toBeTruthy();
      // Lecture seule : on n'y répond pas.
      expect(screen.queryAllByRole('button')).toHaveLength(0);
      expect(document.querySelectorAll('input, textarea, select')).toHaveLength(0);
    });

    it('un_texte_de_cours_avec_des_signes_de_balisage_est_echappe', () => {
      const balisee = coursAvecChampsDeCarte(leCours(), HERZ, { aide: '<b>x</b> & y' });
      rendre(rebelle(0, HERZ, 2), balisee);

      expect(document.querySelector('.aide p')?.innerHTML).toBe('&lt;b&gt;x&lt;/b&gt; &amp; y');
    });

    it('les_fautes_sont_celles_du_rejeu_une_par_jour', () => {
      // Deux fautes le même jour n'en font qu'une : trois jours de faute, quatre réponses fausses.
      const evenements = [
        reponseDeTest(0, HERZ, true, '2026-10-01'),
        reponseDeTest(1, HERZ, false, '2026-10-02'),
        reponseDeTest(2, HERZ, false, '2026-10-02'),
        reponseDeTest(3, HERZ, false, '2026-10-03'),
        reponseDeTest(4, HERZ, false, '2026-10-04'),
      ];
      rendre(evenements);

      expect(groupes()[0].lignes).toEqual([['Herz', 'Organ im Brustkorb', '3× falsch']]);
    });

    it('un_element_sorti_par_trois_succes_n_y_est_plus_mais_pas_apres_deux', () => {
      const trois = [
        ...rebelle(0, HERZ, 2),
        reponseDeTest(10, HERZ, true, '2026-10-10'),
        reponseDeTest(11, HERZ, true, '2026-10-11'),
      ];
      rendre(trois);
      expect(groupes()).toHaveLength(1);
      cleanup();

      rendre([...trois, reponseDeTest(12, HERZ, true, '2026-10-12')]);
      expect(groupes()).toEqual([]);
      expect(screen.getByText('Noch keine schwierigen Begriffe.')).toBeTruthy();
    });

    it('sans_rebelle_la_section_le_dit_et_une_unite_retiree_n_y_figure_pas', () => {
      rendre([...rebelle(0, 'zz999999', 3), ...rebelle(10, HERZ, 1)]);

      expect(screen.getByRole('heading', { name: TITRE })).toBeTruthy();
      expect(groupes()).toEqual([]);
      expect(screen.getByText('Noch keine schwierigen Begriffe.')).toBeTruthy();
    });
  });

  it('pas_de_remise_a_zero', () => {
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements: JOURNAL }));

    // Le journal ne fait que grandir (invariant 5, décision 2) : ni bouton, ni confirmation.
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText(/Neu anfangen|Lernstand|zurücksetzen|löschen/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Neu anfangen' })).toBeNull();
  });

  it('les_titres_dans_l_ordre_du_prototype', () => {
    rendreDansLeCours(<Progression />, contexteDeTest({ evenements: JOURNAL }));

    expect(screen.getAllByRole('heading').map((titre) => titre.textContent)).toEqual([
      'Die nächsten 7 Tage',
      'Letzte 14 Tage',
      'Probeprüfungen',
      'Schwierige Begriffe – nochmal ansehen',
    ]);
  });
});
