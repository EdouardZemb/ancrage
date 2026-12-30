// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, type Mock } from 'vitest';
import { ID_MANUEL_ALPHA, ID_MANUEL_BETA } from '../../../domaine/contenu/exemple.fixture.js';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  carte,
  coursAvecDeuxGroupesDeTextes,
  coursAvecManuels,
  coursSans,
  coursServiDeTest,
  SCHEMA_2,
} from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import {
  AUJOURDHUI_DE_TEST,
  contexteDeTest,
  examenDeTest,
  rendreDansLeCours,
  rendreDansUnCoursNavigable,
  reponseDeTest,
  sures,
  unitesDe,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Apercu } from './Apercu.js';
import { Cartes } from './Cartes.js';

afterEach(cleanup);

/** Le nombre d'un des quatre chiffres, repéré par son libellé. */
function chiffre(libelle: string): string {
  // Dans les tuiles seulement : l'en-tête d'un groupe redit ce libellé hors de l'écran.
  const carte = screen.getByText(libelle, { selector: '.stat span' }).closest('.stat');
  return carte?.querySelector('b')?.textContent ?? '';
}

function lignes(titre: string): HTMLElement[] {
  return within(screen.getByRole('list', { name: titre })).getAllByRole('listitem');
}

/**
 * Un journal varié : une carte sûre (quatre réponses justes), une carte due (une faute il y a deux
 * jours), une carte répondue aujourd'hui, trois mots, une unité que le cours n'a plus, et deux
 * examens. Des réponses le 15, le 16 et le 17 : trois jours de suite.
 */
const JOURNAL = [
  reponseDeTest(1, 'c1000001', true, '2026-10-10'),
  reponseDeTest(2, 'c1000001', true, '2026-10-10'),
  reponseDeTest(3, 'c1000001', true, '2026-10-10'),
  reponseDeTest(4, 'c1000001', true, '2026-10-10'),
  reponseDeTest(5, 'c2000001', false, '2026-10-15'),
  examenDeTest(6, 4.5, '2026-10-15'),
  reponseDeTest(7, 'w0000003', false, '2026-10-16'),
  examenDeTest(8, 5, '2026-10-16'),
  reponseDeTest(9, 'c1000002', true, AUJOURDHUI_DE_TEST),
  reponseDeTest(10, 'w0000001', true, AUJOURDHUI_DE_TEST),
  reponseDeTest(11, 'w0000002', false, AUJOURDHUI_DE_TEST),
  reponseDeTest(12, 'zz000001', true, AUJOURDHUI_DE_TEST),
];

describe('Apercu', () => {
  it('apercu_affiche_les_chiffres_du_journal', () => {
    const contexte = contexteDeTest({ evenements: JOURNAL });
    rendreDansLeCours(<Apercu />, contexte);

    const total = contexte.cours.unites.length;
    expect(chiffre('Fragen sicher gewusst')).toBe(`1 / ${total}`);
    // La carte fausse le 15 et les deux mots faux (le 16 et aujourd'hui, la boîte 1 revient le
    // jour même) sont dus : le chiffre est celui de « Heute » (M2-P5).
    expect(chiffre('heute zu wiederholen')).toBe('3');
    expect(chiffre('Wörter zerlegt / gebildet')).toBe('1 / 3');
    // Le dernier examen remis, pas le meilleur.
    expect(chiffre('letzte Prüfungsnote')).toBe('5.0');
    expect(screen.queryByText('noch keine Probeprüfung')).toBeNull();
    expect(screen.getByText(/Tage in Folge gelernt/).textContent).toBe(
      'Jede Karte wird in beide Richtungen abgefragt: Begriff → Bedeutung und Bedeutung → ' +
        'Begriff. 3 Tage in Folge gelernt · 4 Antworten heute.',
    );
  });

  it('apercu_un_mot_du_compte_dans_les_a_revoir_aujourd_hui_pas_dans_son_chapitre', () => {
    // M2-P5 : le chiffre est celui de « Heute », tous types confondus ; la ligne d'un chapitre
    // ne compte que ses cartes.
    const contexte = contexteDeTest({
      evenements: [reponseDeTest(1, 'w0000001', false, '2026-10-10')],
    });
    rendreDansLeCours(<Apercu />, contexte);

    expect(chiffre('heute zu wiederholen')).toBe('1');
    for (const chapitre of lignes('Kapitel')) {
      expect(chapitre.textContent).toContain(' 0 fällig · ');
    }
  });

  it('apercu_sans_journal_aucune_note', () => {
    const contexte = contexteDeTest();
    rendreDansLeCours(<Apercu />, contexte);

    expect(chiffre('Fragen sicher gewusst')).toBe(`0 / ${contexte.cours.unites.length}`);
    expect(chiffre('heute zu wiederholen')).toBe('0');
    expect(chiffre('Wörter zerlegt / gebildet')).toBe('0 / 3');
    expect(chiffre('noch keine Probeprüfung')).toBe('–');
    expect(screen.queryByText('letzte Prüfungsnote')).toBeNull();
    expect(screen.getByText(/Tage in Folge gelernt/).textContent).toContain(
      '0 Tage in Folge gelernt · 0 Antworten heute.',
    );
  });

  it('apercu_un_chapitre_par_module_de_cartes', () => {
    const contexte = contexteDeTest({ evenements: JOURNAL });
    rendreDansLeCours(<Apercu />, contexte);

    const chapitres = lignes('Kapitel');
    expect(chapitres).toHaveLength(2);
    const dans = (module: string) =>
      contexte.cours.unites.filter((unite) => unite.module === module).length;
    // Chapitre 1 : une sûre (c1000001), une en boîte 1 (c1000002), aucune due.
    expect(chapitres[0].querySelector('.num')?.textContent).toBe('1');
    expect(chapitres[0].textContent).toContain('Anfangskapitel');
    expect(chapitres[0].textContent).toContain(
      `1/${dans(CHAPITRE_1)} sicher · 0 fällig · ${dans(CHAPITRE_1) - 2} neu`,
    );
    // Chapitre 2 : une due (c2000001).
    expect(chapitres[1].querySelector('.num')?.textContent).toBe('2');
    expect(chapitres[1].textContent).toContain('Vorsilben');
    expect(chapitres[1].textContent).toContain(
      `0/${dans(CHAPITRE_2)} sicher · 1 fällig · ${dans(CHAPITRE_2) - 1} neu`,
    );
    // U2-D4 : la ligne s'ouvre par un signe, au nom que portait le bouton plein.
    for (const chapitre of chapitres) {
      const bouton = within(chapitre).getByRole('button', { name: 'Lernen' });
      expect(bouton.textContent).toBe('›');
    }
    // U2-D5 : chaque ligne a son bouton d'ouverture, et l'aperçu ne porte aucun bouton plein.
    const boutons = screen.getAllByRole('button');
    expect(boutons.length).toBeGreaterThan(2);
    expect(new Set(boutons.map((bouton) => bouton.className))).toEqual(new Set(['ouvre']));
    expect(screen.getByText('neu / Fach 1')).toBeTruthy();
    expect(screen.getByText('Fach 4 · sicher')).toBeTruthy();
  });

  it('lernen_choisit_le_chapitre_et_ouvre_les_cartes', () => {
    const contexte = contexteDeTest();
    rendreDansLeCours(<Apercu />, contexte);

    fireEvent.click(within(lignes('Kapitel')[1]).getByRole('button', { name: 'Lernen' }));

    expect(contexte.changerPreferences).toHaveBeenCalledWith({
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, chapitre: CHAPITRE_2 },
    });
    expect(contexte.aller).toHaveBeenCalledWith('cartes');
    // Le chapitre est choisi avant d'ouvrir les cartes, qui le lisent.
    const [preferences] = (contexte.changerPreferences as Mock).mock.invocationCallOrder;
    const [aller] = (contexte.aller as Mock).mock.invocationCallOrder;
    expect(preferences).toBeLessThan(aller);
  });

  it('une_serie_d_un_jour_est_au_singulier', () => {
    const evenements = [reponseDeTest(1, 'c1000001', true, AUJOURDHUI_DE_TEST)];
    rendreDansLeCours(<Apercu />, contexteDeTest({ evenements }));

    expect(screen.getByText(/in Folge gelernt/).textContent).toContain(
      '1 Tag in Folge gelernt · 1 Antworten heute.',
    );
  });

  it('un_chapitre_au_titre_deja_numerote_n_a_pas_de_second_numero', () => {
    const servi = coursServiDeTest();
    const cours = {
      ...servi,
      modules: servi.modules.map((module) =>
        module.id === CHAPITRE_1 ? { ...module, titre: '1.2 Anfang' } : module,
      ),
    } as typeof servi;
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours }));

    const ligne = screen.getByText(/1\.2 Anfang/).closest('.chap');
    expect(ligne?.querySelector('.num')?.textContent).toBe('');
  });

  it('lernen_repart_d_une_serie_neuve', () => {
    const contexte = contexteDeTest();
    contexte.preferences = {
      ...contexte.preferences,
      cartes: { chapitre: CHAPITRE_1, sens: 'direct', saisie: true, saisieChoisie: false },
    };
    const { aller } = rendreDansUnCoursNavigable(
      { apercu: () => <Apercu />, cartes: () => <Cartes /> },
      'cartes',
      contexte,
    );
    const progression = () => document.querySelector('.progressline')?.textContent;
    // Une série en cours sur le chapitre 1, une carte déjà répondue.
    fireEvent.click(screen.getByRole('button', { name: 'Karte umdrehen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gewusst' }));
    expect(progression()).toBe('1 beantwortet · 7 übrig');

    aller('apercu');
    fireEvent.click(within(lignes('Kapitel')[0]).getByRole('button', { name: 'Lernen' }));

    // Le même chapitre, mais une série neuve, comme « session = null » du prototype (H:1738).
    expect(progression()).toBe('0 beantwortet · 7 übrig');
    expect(contexte.oublierEtatDOnglet).toHaveBeenCalledWith('cartes');
  });

  it('lernen_oublie_la_serie_avant_d_ouvrir_les_cartes', () => {
    const contexte = contexteDeTest();
    rendreDansLeCours(<Apercu />, contexte);

    fireEvent.click(within(lignes('Kapitel')[1]).getByRole('button', { name: 'Lernen' }));

    // L'onglet des cartes se monte après l'oubli, sinon il retrouverait l'ancienne série.
    expect(contexte.oublierEtatDOnglet).toHaveBeenCalledExactlyOnceWith('cartes');
    const [oubli] = (contexte.oublierEtatDOnglet as Mock).mock.invocationCallOrder;
    const [aller] = (contexte.aller as Mock).mock.invocationCallOrder;
    expect(oubli).toBeLessThan(aller);
  });

  it('deux_groupes_de_textes_tiennent_sur_une_ligne_qui_les_nomme', () => {
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours: coursAvecDeuxGroupesDeTextes() }));
    const autres = lignes('Weitere Übungen');
    expect(autres).toHaveLength(5);
    expect(autres[2].textContent).toContain('Berichte · Menüs · 0/3');
  });

  it('weitere_uebungen_sous_titres_et_onglets', () => {
    const contexte = contexteDeTest({ evenements: JOURNAL });
    rendreDansLeCours(<Apercu />, contexte);

    const autres = lignes('Weitere Übungen');
    expect(autres).toHaveLength(5);
    // Le titre du module et sa description (décision 19).
    expect(autres[0].textContent).toContain('Baukasten');
    expect(autres[0].textContent).toContain('Rezeptwörter in Teile zerlegen und neu bilden · 1/3');
    // « Schemata » est un texte d'interface ; le sous-titre joint les titres des schémas.
    expect(autres[1].textContent).toContain('Schemata');
    expect(autres[1].textContent).toContain('Das Musterorgan · 0/5');
    expect(autres[2].textContent).toContain('Berichte');
    expect(autres[2].textContent).toContain('Kochbegriffe und Zutaten in Rezepten · 0/2');
    expect(autres[3].textContent).toContain('Grammatik');
    expect(autres[3].textContent).toContain('Artikel und Plural zum Üben · 0/5');
    expect(autres[4].textContent).toContain('Arbeitsblätter');

    const onglets = ['mots', 'schemas', 'textes', 'exercices', 'feuilles'];
    autres.forEach((ligne, i) => {
      fireEvent.click(within(ligne).getByRole('button', { name: 'Üben' }));
      expect(contexte.aller).toHaveBeenLastCalledWith(onglets[i]);
    });
  });

  it('ligne_arbeitsblaetter_dans_l_apercu', () => {
    // Deux éléments de la fiche réussis, l'un après une faute ; un troisième raté (F1-D12).
    const contexte = contexteDeTest({
      evenements: [
        reponseDeTest(1, 'fb000007', false, AUJOURDHUI_DE_TEST),
        reponseDeTest(2, 'fb000007', true, AUJOURDHUI_DE_TEST),
        reponseDeTest(3, 'fb000012', true, AUJOURDHUI_DE_TEST),
        reponseDeTest(4, 'fb000013', false, AUJOURDHUI_DE_TEST),
      ],
    });
    rendreDansLeCours(<Apercu />, contexte);

    // « Arbeitsblätter » est un texte d'interface, après la Grammatik, comme son onglet. Une seule
    // fiche : le singulier.
    const ligne = lignes('Weitere Übungen').at(-1) as HTMLElement;
    expect(ligne.querySelector('.title')?.firstChild?.textContent).toBe('Arbeitsblätter');
    expect(ligne.querySelector('.meta')?.textContent).toBe('1 Arbeitsblatt · 2/13');
    fireEvent.click(within(ligne).getByRole('button', { name: 'Üben' }));
    expect(contexte.aller).toHaveBeenLastCalledWith('feuilles');
    cleanup();

    // Deux fiches, dont une sans tâche : le pluriel, et le même total.
    const servi = coursServiDeTest();
    const vide: CoursServi['modules'][number] = {
      type: 'feuille',
      id: 'fe000002',
      numero: 2,
      titre: 'Unit 2 – Übungsblatt',
      parties: [],
    };
    rendreDansLeCours(
      <Apercu />,
      contexteDeTest({ cours: { ...servi, modules: [...servi.modules, vide] } }),
    );
    expect(lignes('Weitere Übungen').at(-1)?.querySelector('.meta')?.textContent).toBe(
      '2 Arbeitsblätter · 0/13',
    );
    cleanup();

    // Sans fiche, pas de ligne.
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours: coursSans('feuille') }));
    expect(lignes('Weitere Übungen').map((x) => x.textContent)).not.toContainEqual(
      expect.stringContaining('Arbeitsblätter'),
    );
  });

  it('ligne_arbeitsblaetter_compte_la_derniere_reponse', () => {
    // Le score de l'onglet (F1-D3, R15) : un élément juste puis faux ne compte plus.
    const meta = (...reponses: [string, boolean][]) => {
      const evenements = reponses.map(([unite, juste], n) =>
        reponseDeTest(n + 1, unite, juste, AUJOURDHUI_DE_TEST),
      );
      rendreDansLeCours(<Apercu />, contexteDeTest({ evenements }));
      const texte = lignes('Weitere Übungen').at(-1)?.querySelector('.meta')?.textContent;
      cleanup();
      return texte;
    };

    expect(meta(['fb000007', true], ['fb000012', true])).toBe('1 Arbeitsblatt · 2/13');
    expect(meta(['fb000007', true], ['fb000012', true], ['fb000007', false])).toBe(
      '1 Arbeitsblatt · 1/13',
    );
  });

  it('apercu_d_un_cours_de_cartes_seulement', () => {
    const servi = coursServiDeTest();
    const cours: CoursServi = {
      ...servi,
      modules: servi.modules.filter((module) => module.type === 'cartes'),
    };
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours }));

    expect(lignes('Kapitel')).toHaveLength(2);
    // Ni mots, ni examen : leurs chiffres n'ont pas de sens ; ni « Weitere Übungen ».
    expect(screen.queryByText('Wörter zerlegt / gebildet')).toBeNull();
    expect(screen.queryByText('noch keine Probeprüfung')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Weitere Übungen' })).toBeNull();
  });
});

/** Un intertitre de division, lu par son `id`. */
function intertitre(id: string): HTMLElement | null {
  return document.getElementById(id);
}

/** Les lignes de la liste qu'un intertitre nomme. */
function ligneDe(id: string): HTMLElement[] {
  return lignes(intertitre(id)?.textContent ?? '');
}

/** Les intertitres de division de la page, `id|titre`, dans l'ordre. */
function intertitresDeLaPage(): string[] {
  return [...document.querySelectorAll('section h2')]
    .filter((h) => h.id.startsWith('apercu-manuel-') || h.id === 'apercu-uebungen')
    .map((h) => `${h.id}|${h.textContent}`);
}

function pointsDuSchema(servi: CoursServi, id: string): string[] {
  const module = servi.modules.find((m) => m.id === id);
  return module?.type === 'schema' ? module.points.map((p) => p.id) : [];
}

describe('Apercu par manuel', () => {
  it('apercu_manuels_divisions_dans_l_ordre_sans_division_vide', () => {
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours: coursAvecManuels() }));

    expect(intertitresDeLaPage()).toStrictEqual([
      `apercu-manuel-${ID_MANUEL_ALPHA}|Lehrbuch Alpha`,
      `apercu-manuel-${ID_MANUEL_BETA}|Lehrbuch Beta`,
      'apercu-uebungen|Übungen',
    ]);
    expect(screen.queryByText('Lehrbuch Gamma')).toBeNull();
    expect(screen.queryByText('Kapitel')).toBeNull();
    expect(screen.queryByText('Weitere Übungen')).toBeNull();
  });

  it('apercu_manuels_sans_plan_chapitres_dans_l_ordre_du_livre_avec_leur_unit', () => {
    // Sans plan seulement : avec un plan, l'ordre des étapes remplace celui du livre (U2-D6), ce
    // que garde `apercu_manuels_avec_un_plan_l_ordre_des_etapes_remplace_celui_du_livre`.
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours: coursAvecManuels() }));

    const beta = ligneDe(`apercu-manuel-${ID_MANUEL_BETA}`);
    expect(beta).toHaveLength(2);
    expect(beta.map((l) => l.querySelector('.num')?.textContent)).toStrictEqual(['1', '2']);
    expect(beta[0].textContent).toContain('Vorsilben');
    expect(beta[1].textContent).toContain('Anfangskapitel');
    // Une espace sépare le titre de l'étiquette : le texte lu n'est pas « …titreUnit 2 ».
    expect(beta[0].querySelector('.title')?.textContent).toContain('Vorsilben Unit 2');
    expect(beta.map((l) => l.querySelector('.pill.unit')?.textContent)).toStrictEqual([
      'Unit 2',
      'Unit 1',
    ]);
  });

  it('apercu_manuels_schemas_et_exercices_par_division', () => {
    const servi = coursAvecManuels();
    const [premier] = pointsDuSchema(servi, 'sc000001');
    const contexte = contexteDeTest({
      cours: servi,
      evenements: [reponseDeTest(1, premier, true, AUJOURDHUI_DE_TEST)],
    });
    rendreDansLeCours(<Apercu />, contexte);

    const alpha = ligneDe(`apercu-manuel-${ID_MANUEL_ALPHA}`);
    expect(alpha).toHaveLength(1);
    expect(alpha[0].textContent).toContain('Schemata');
    expect(alpha[0].textContent).toContain('Das Musterorgan · 1/5');
    expect(alpha[0].textContent).not.toContain('Das zweite Muster');

    const autres = ligneDe('apercu-uebungen');
    expect(autres.map((l) => l.querySelector('.title')?.firstChild?.textContent)).toStrictEqual([
      'Baukasten',
      'Schemata',
      'Berichte',
      'Grammatik',
      'Arbeitsblätter',
    ]);
    expect(autres[1].textContent).toContain('Das zweite Muster · 0/3');
  });

  it('apercu_manuels_la_legende_vient_une_fois_avant_les_uebungen', () => {
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours: coursAvecManuels() }));

    expect(document.querySelectorAll('.legend')).toHaveLength(1);
    const legende = document.querySelector('.legend') as HTMLElement;
    expect(legende.nextElementSibling?.id).toBe('apercu-uebungen');
  });

  it('apercu_manuels_lernen_choisit_le_chapitre_et_ouvre_les_cartes', () => {
    const contexte = contexteDeTest({ cours: coursAvecManuels() });
    rendreDansLeCours(<Apercu />, contexte);

    const beta = ligneDe(`apercu-manuel-${ID_MANUEL_BETA}`);
    fireEvent.click(within(beta[1]).getByRole('button', { name: 'Lernen' }));

    expect(contexte.changerPreferences).toHaveBeenCalledWith({
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, chapitre: CHAPITRE_1 },
    });
    expect(contexte.aller).toHaveBeenCalledWith('cartes');
  });

  it('apercu_manuels_ueben_choisit_un_schema_de_la_ligne', () => {
    const contexte = contexteDeTest({ cours: coursAvecManuels() });
    rendreDansLeCours(<Apercu />, contexte);

    // Le schéma choisi par défaut est celui d'Alpha : sa ligne le laisse, et ouvre l'onglet.
    const alpha = ligneDe(`apercu-manuel-${ID_MANUEL_ALPHA}`);
    fireEvent.click(within(alpha[0]).getByRole('button', { name: 'Üben' }));
    expect(contexte.changerPreferences).not.toHaveBeenCalled();
    expect(contexte.aller).toHaveBeenLastCalledWith('schemas');

    // La ligne d'« Übungen » n'a pas ce schéma : le sien devient le choix, avant d'ouvrir l'onglet.
    const ligne = ligneDe('apercu-uebungen')[1];
    fireEvent.click(within(ligne).getByRole('button', { name: 'Üben' }));
    expect(contexte.changerPreferences).toHaveBeenCalledWith({
      ...contexte.preferences,
      schemas: { ...contexte.preferences.schemas, schema: SCHEMA_2 },
    });
    // Le choix précède l'ouverture : la dernière ouverture vient après le seul choix.
    const [preferences] = (contexte.changerPreferences as Mock).mock.invocationCallOrder;
    const aller = (contexte.aller as Mock).mock.invocationCallOrder.at(-1) as number;
    expect(preferences).toBeLessThan(aller);
    expect(contexte.aller).toHaveBeenLastCalledWith('schemas');
  });

  it('apercu_manuels_ueben_choisit_le_premier_schema_de_la_ligne', () => {
    const servi = coursAvecManuels();
    const cours: CoursServi = {
      ...servi,
      modules: servi.modules.flatMap((module) =>
        module.id === SCHEMA_2 && module.type === 'schema'
          ? [
              module,
              {
                ...module,
                id: 'sc000003',
                titre: 'Das dritte Muster',
                points: module.points.map((p) => ({ ...p, id: p.id.replace('r', 't') })),
              },
            ]
          : [module],
      ),
    };
    const contexte = contexteDeTest({ cours });
    rendreDansLeCours(<Apercu />, contexte);

    // Deux schémas sans manuel, sur la même ligne : le choix gardé (celui d'Alpha) n'en est pas.
    const ligne = ligneDe('apercu-uebungen')[1];
    expect(ligne.textContent).toContain('Das zweite Muster · Das dritte Muster');
    fireEvent.click(within(ligne).getByRole('button', { name: 'Üben' }));

    expect(contexte.changerPreferences).toHaveBeenCalledWith({
      ...contexte.preferences,
      schemas: { ...contexte.preferences.schemas, schema: SCHEMA_2 },
    });
  });

  it('apercu_manuels_un_manuel_inconnu_range_le_chapitre_dans_les_uebungen', () => {
    const servi = coursAvecManuels();
    const cours: CoursServi = {
      ...servi,
      modules: servi.modules.map((module) =>
        module.id === CHAPITRE_2 ? { ...module, manuel: 'zzzzzzzz' } : module,
      ),
    };
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours }));

    const autres = ligneDe('apercu-uebungen');
    expect(autres[0].querySelector('.num')?.textContent).toBe('2');
    expect(autres[0].textContent).toContain('Vorsilben');
    expect(autres[1].textContent).toContain('Baukasten');
    expect(ligneDe(`apercu-manuel-${ID_MANUEL_BETA}`)).toHaveLength(1);
  });

  it('apercu_sans_manuel_l_ecran_est_celui_d_aujourd_hui', () => {
    rendreDansLeCours(<Apercu />, contexteDeTest());

    expect(intertitresDeLaPage()).toStrictEqual([]);
    expect(lignes('Kapitel')).toHaveLength(2);
    expect(lignes('Weitere Übungen')).toHaveLength(5);
    expect(document.querySelector('.pill.unit')).toBeNull();
    const legende = document.querySelector('.legend') as HTMLElement;
    expect(legende.nextElementSibling?.id).toBe('apercu-weitere');
  });

  it('apercu_manuels_illisibles_gardent_le_mode_plat_sans_unit', () => {
    const cours = { ...coursAvecManuels(), manuels: 42 } as CoursServi;
    rendreDansLeCours(<Apercu />, contexteDeTest({ cours }));

    expect(lignes('Kapitel')).toHaveLength(2);
    expect(lignes('Weitere Übungen')).toHaveLength(5);
    expect(document.querySelector('.pill.unit')).toBeNull();
    expect(intertitresDeLaPage()).toStrictEqual([]);
  });
});

/* L'aperçu par étape (U2-D5 à U2-D7). Données factices, écrites à la main (invariant 7). */

const t = TEXTES_COURS.de;

const chapitre = (n: number): string => `ch${String(n).padStart(6, '0')}`;

/**
 * Un cours de `n` chapitres, « Thema 1 » à « Thema n », de deux cartes inventées chacun : quatre
 * questions par chapitre, les deux sens comptés. `champs` porte le planning et les manuels ;
 * `rangement` range un chapitre dans un manuel.
 */
function coursDeChapitres(
  n: number,
  champs: { planning?: unknown; manuels?: unknown } = {},
  rangement: (numero: number) => object = () => ({}),
): CoursServi {
  const numeros = Array.from({ length: n }, (_, i) => i + 1);
  return {
    ...coursServiDeTest(),
    ...champs,
    modules: numeros.map((numero) => ({
      type: 'cartes',
      id: chapitre(numero),
      numero,
      titre: `Thema ${numero}`,
      ...rangement(numero),
      cartes: ['a', 'b'].map((lettre) =>
        carte(
          `k${String(numero).padStart(6, '0')}${lettre}`,
          'b',
          `Wort ${numero}${lettre}`,
          `Sinn ${numero}${lettre}`,
        ),
      ),
    })),
  } as CoursServi;
}

const etape = (titre: string, seance: string, numeros: number[], genre = 'cours') => ({
  titre,
  seance,
  genre,
  modules: numeros.map(chapitre),
});

/**
 * Neuf chapitres, cinq étapes : deux à trois chapitres par étape de cours, une révision qui cite un
 * chapitre, une qui n'en cite pas ; le chapitre 9 n'est cité par aucune. Le jour de test, le
 * 17/10/2026, l'étape en cours est « Etappe 3 ».
 */
const PLAN = {
  etapes: [
    etape('Etappe 1', '2026-10-01', [1, 2]),
    etape('Etappe 2', '2026-10-08', [3, 4, 5]),
    etape('Wiederholung A', '2026-10-12', [6], 'revision'),
    etape('Etappe 3', '2026-10-15', [7, 8]),
    etape('Wiederholung B', '2026-10-22', [], 'revision'),
  ],
};

function rendreParEtape(
  options: { cours?: CoursServi; evenements?: Evenement[]; aujourdhui?: string } = {},
): ContexteCours {
  const contexte = contexteDeTest({
    cours: coursDeChapitres(9, { planning: PLAN }),
    ...options,
  });
  rendreDansLeCours(<Apercu />, contexte);
  return contexte;
}

/** Les en-têtes de groupe de la page, dans l'ordre. */
function entetes(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.groupe .entete')];
}

function entete(titre: string): HTMLElement {
  return entetes().find((bouton) => titreDe(bouton) === titre) as HTMLElement;
}

const titreDe = (bouton: HTMLElement) => bouton.querySelector('.title')?.textContent;

/** Les titres des groupes ouverts. */
function ouverts(): (string | null | undefined)[] {
  return entetes()
    .filter((bouton) => bouton.getAttribute('aria-expanded') === 'true')
    .map(titreDe);
}

/** Les titres des lignes rendues, dans l'ordre de la page ; `dans` les prend dans les groupes. */
function chapitresRendus(dans = 'li.chap'): (string | undefined)[] {
  return [...document.querySelectorAll(`${dans} .title`)].map((titre) =>
    titre.firstChild?.textContent?.trim(),
  );
}

/** Les « sûres / total » d'un texte « 1/4 sicher », ou « 1/4 ». */
function compte(texte: string | null | undefined): [number, number] {
  const [, sures, total] = /(\d+)\/(\d+)/.exec(texte ?? '') ?? [];
  return [Number(sures), Number(total)];
}

describe('Apercu par étape', () => {
  it('un_groupe_par_etape_qui_cite_un_chapitre_dans_l_ordre_du_plan', () => {
    rendreParEtape();

    // La révision qui cite un chapitre a son groupe, celle qui n'en cite pas n'en a pas ; ce
    // qu'aucune étape ne cite vient à la fin, sous « Weitere ».
    expect(entetes().map(titreDe)).toStrictEqual([
      'Etappe 1',
      'Etappe 2',
      'Wiederholung A',
      'Etappe 3',
      t.liste_autres,
    ]);
    // Les en-têtes sont des boutons, sous un titre d'un niveau plus bas que celui de la section,
    // qui reste seul au sien.
    for (const bouton of entetes()) {
      expect(bouton.tagName).toBe('BUTTON');
      expect(bouton.parentElement?.tagName).toBe('H3');
    }
    expect([...document.querySelectorAll('h2')].map((h) => h.textContent)).toStrictEqual([
      'Kapitel',
    ]);
  });

  it('le_groupe_de_l_etape_en_cours_est_ouvert_les_autres_sont_replies_et_sans_lignes', () => {
    rendreParEtape();

    expect(ouverts()).toStrictEqual(['Etappe 3']);
    expect(entetes().map((bouton) => bouton.getAttribute('aria-expanded'))).toStrictEqual([
      'false',
      'false',
      'false',
      'true',
      'false',
    ]);
    // Un groupe replié ne rend pas ses lignes : seules celles de l'étape en cours sont là.
    expect(chapitresRendus()).toStrictEqual(['Thema 7', 'Thema 8']);
    // Le bouton d'un groupe ouvert nomme sa liste, que les lecteurs d'écran annoncent à son titre.
    const liste = screen.getByRole('list', { name: 'Etappe 3' });
    expect(entete('Etappe 3').getAttribute('aria-controls')).toBe(liste.id);
    expect(entete('Etappe 1').hasAttribute('aria-controls')).toBe(false);
    // Ce cours n'a que des chapitres : aucune liste vide ne suit les groupes.
    expect(document.querySelectorAll('ul.chapters')).toHaveLength(1);
    // Les groupes d'une section se suivent dans un seul bloc, sans l'écart des blocs de l'écran.
    const bloc = entete('Etappe 1').closest('.groupe')?.parentElement;
    expect(bloc?.className).toBe('par-etape');
    expect(bloc?.children).toHaveLength(5);
    // Le nom de l'en-tête dit ce que compte son chiffre, sans l'écrire à l'écran.
    expect(screen.getByRole('button', { name: `Etappe 3 0/8 ${t.apercu_sures}` })).toBe(
      entete('Etappe 3'),
    );
  });

  it('une_etape_en_cours_qui_ne_cite_rien_laisse_ouvert_le_dernier_groupe_ouvert', () => {
    // Le 23/10, l'étape en cours est « Wiederholung B », qui ne cite aucun chapitre.
    rendreParEtape({ aujourdhui: '2026-10-23' });
    expect(ouverts()).toStrictEqual(['Etappe 3']);
    cleanup();

    // Le 13/10, c'est « Wiederholung A », une révision qui cite un chapitre : son groupe.
    rendreParEtape({ aujourdhui: '2026-10-13' });
    expect(ouverts()).toStrictEqual(['Wiederholung A']);
    expect(chapitresRendus()).toStrictEqual(['Thema 6']);
  });

  it('apres_la_fin_du_plan_le_groupe_de_la_derniere_etape_reste_ouvert', () => {
    // Des mois après la dernière ouverture, le plan n'a plus d'étape en cours ; l'aperçu, comme les
    // listes déroulantes, reste sur la dernière étape ouverte qui cite un chapitre (U2-D6).
    rendreParEtape({ aujourdhui: '2027-03-01' });

    expect(ouverts()).toStrictEqual(['Etappe 3']);
    expect(document.querySelector('.stat.etape')?.firstChild?.textContent).toBe('Etappe 3');
    expect(document.querySelectorAll('.small-btn')).toHaveLength(1);
  });

  it('deux_etapes_au_meme_titre_s_ouvrent_chacune_pour_elle', () => {
    const planning = {
      etapes: [
        etape('Etappe', '2026-10-01', [1]),
        etape('Etappe', '2026-10-02', [2]),
        etape('Etappe 3', '2026-10-15', [3]),
      ],
    };
    rendreParEtape({ cours: coursDeChapitres(3, { planning }) });

    fireEvent.click(entetes()[1]);
    expect(entetes().map((bouton) => bouton.getAttribute('aria-expanded'))).toStrictEqual([
      'false',
      'true',
      'true',
    ]);
    expect(chapitresRendus()).toStrictEqual(['Thema 2', 'Thema 3']);
  });

  it('avant_la_premiere_etape_aucun_groupe_ouvert_ni_tuile_ni_bouton_plein', () => {
    rendreParEtape({ aujourdhui: '2026-09-30' });

    expect(entetes()).toHaveLength(5);
    expect(ouverts()).toStrictEqual([]);
    expect(chapitresRendus()).toStrictEqual([]);
    expect(document.querySelector('.stat.etape')).toBeNull();
    expect(document.querySelector('.small-btn')).toBeNull();
  });

  it('l_en_tete_d_un_groupe_est_la_somme_de_ses_lignes', () => {
    const contexte = contexteDeTest({ cours: coursDeChapitres(9, { planning: PLAN }) });
    // Une question sûre au chapitre 7, deux au chapitre 8, une au chapitre 3.
    const evenements = sures(1, [
      unitesDe(contexte, chapitre(7))[0],
      ...unitesDe(contexte, chapitre(8)).slice(0, 2),
      unitesDe(contexte, chapitre(3))[0],
    ]);
    rendreParEtape({ evenements });

    const lignes = [...document.querySelectorAll('li.chap .meta')].map((m) =>
      compte(m.textContent),
    );
    expect(lignes).toStrictEqual([
      [1, 4],
      [2, 4],
    ]);
    expect(entete('Etappe 3').querySelector('.meta')?.textContent).toBe('3/8');
    // Un groupe replié compte aussi ses chapitres, sans les rendre.
    expect(entete('Etappe 2').querySelector('.meta')?.textContent).toBe('1/12');
    expect(entete('Etappe 1').querySelector('.meta')?.textContent).toBe('0/8');
    expect(entete(t.liste_autres).querySelector('.meta')?.textContent).toBe('0/4');
  });

  it('ouvrir_un_groupe_rend_ses_lignes_et_ce_choix_revient_avec_l_onglet', () => {
    const contexte = contexteDeTest({ cours: coursDeChapitres(9, { planning: PLAN }) });
    const { aller } = rendreDansUnCoursNavigable(
      { apercu: () => <Apercu />, cartes: () => <Cartes /> },
      'apercu',
      contexte,
    );

    fireEvent.click(entete('Etappe 1'));
    expect(ouverts()).toStrictEqual(['Etappe 1', 'Etappe 3']);
    expect(chapitresRendus()).toStrictEqual(['Thema 1', 'Thema 2', 'Thema 7', 'Thema 8']);
    // Le groupe de l'étape en cours se replie aussi, et ses lignes s'en vont.
    fireEvent.click(entete('Etappe 3'));
    expect(ouverts()).toStrictEqual(['Etappe 1']);
    expect(chapitresRendus()).toStrictEqual(['Thema 1', 'Thema 2']);

    aller('cartes');
    expect(entetes()).toHaveLength(0);
    aller('apercu');
    expect(ouverts()).toStrictEqual(['Etappe 1']);

    // Un second toucher referme le groupe ouvert à la main.
    fireEvent.click(entete('Etappe 1'));
    expect(ouverts()).toStrictEqual([]);
  });

  it('le_bouton_plein_est_sur_le_chapitre_que_le_plan_ouvrirait', () => {
    const contexte = rendreParEtape();

    // Sans journal, le premier chapitre de l'étape en cours a du neuf : c'est lui (M13-D2).
    const pleins = () => [...document.querySelectorAll<HTMLElement>('.small-btn')];
    expect(pleins()).toHaveLength(1);
    expect(pleins()[0].textContent).toBe('Lernen');
    expect(pleins()[0].className).toBe('small-btn ouvre');
    expect(pleins()[0].closest('li')?.textContent).toContain('Thema 7');
    // La ligne du bouton plein n'a pas de second bouton, et sa voisine garde son signe.
    expect(within(pleins()[0].closest('li') as HTMLElement).getAllByRole('button')).toHaveLength(1);
    const voisine = screen.getByText('Thema 8').closest('li') as HTMLElement;
    expect(within(voisine).getByRole('button', { name: 'Lernen' }).textContent).toBe('›');

    // Il ouvre les cartes de son chapitre.
    fireEvent.click(pleins()[0]);
    expect(contexte.changerPreferences).toHaveBeenCalledWith({
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, chapitre: chapitre(7) },
    });
    expect(contexte.aller).toHaveBeenCalledWith('cartes');

    // Un autre groupe ouvert à la main n'en ajoute pas : un seul bouton plein à l'écran (U2-D5).
    fireEvent.click(entete('Etappe 1'));
    expect(chapitresRendus()).toHaveLength(4);
    expect(pleins()).toHaveLength(1);
    cleanup();

    // Le chapitre 7 n'a plus de carte neuve : le plan ouvrirait le chapitre 8.
    const vues = unitesDe(contexte, chapitre(7)).map((id, n) =>
      reponseDeTest(n + 1, id, true, '2026-10-16'),
    );
    rendreParEtape({ evenements: vues });
    expect(pleins()).toHaveLength(1);
    expect(pleins()[0].closest('li')?.textContent).toContain('Thema 8');
    cleanup();

    // Au sens choisi dans les cartes, comme le plan : seules les questions directes du chapitre 7
    // sont vues, et il lui en reste de neuves dans l'autre sens.
    const directes = contexte.cours.unites
      .filter((unite) => unite.module === chapitre(7) && unite.sens === 'direct')
      .map(({ id }, n) => reponseDeTest(n + 1, id, true, '2026-10-16'));
    const suite = (sens: 'direct' | 'mix') => {
      const choisi = contexteDeTest({
        cours: coursDeChapitres(9, { planning: PLAN }),
        evenements: directes,
      });
      choisi.preferences = {
        ...choisi.preferences,
        cartes: { ...choisi.preferences.cartes, sens },
      };
      rendreDansLeCours(<Apercu />, choisi);
      const ligne = pleins()[0].closest('li')?.querySelector('.title')?.firstChild?.textContent;
      cleanup();
      return ligne?.trim();
    };
    expect(suite('direct')).toBe('Thema 8');
    expect(suite('mix')).toBe('Thema 7');
  });

  it('la_tuile_de_l_etape_precede_le_total_du_cours', () => {
    const contexte = contexteDeTest({ cours: coursDeChapitres(9, { planning: PLAN }) });
    const evenements = sures(1, [
      unitesDe(contexte, chapitre(7))[0],
      ...unitesDe(contexte, chapitre(8)).slice(0, 2),
    ]);
    rendreParEtape({ evenements });

    const tuiles = [...document.querySelectorAll('.stat')];
    expect(tuiles[0].className).toBe('stat etape');
    // Elle précède la grille des chiffres du cours, sur toute la largeur de l'écran.
    expect(tuiles[0].nextElementSibling?.className).toBe('stats');
    expect(tuiles[1].parentElement?.className).toBe('stats');
    expect([...tuiles[0].children].map((enfant) => enfant.textContent)).toStrictEqual([
      'Etappe 3',
      '3 / 8',
      t.apercu_sures_etape,
    ]);
    // Le même compte que l'en-tête de son groupe (U2-D7), et le total du cours la suit.
    expect(compte(entete('Etappe 3').querySelector('.meta')?.textContent)).toStrictEqual([3, 8]);
    expect(tuiles[1].textContent).toBe(`3 / 36${t.apercu_sures}`);
    expect(chiffre(t.apercu_sures)).toBe('3 / 36');
    // Replier le groupe à la main ne retire pas la tuile : elle dit l'étape, pas l'état de la liste.
    fireEvent.click(entete('Etappe 3'));
    expect(document.querySelector('.stat.etape')).not.toBeNull();
  });

  it('une_etape_sans_question_n_a_pas_de_tuile', () => {
    const servi = coursDeChapitres(9, { planning: PLAN });
    const cours = {
      ...servi,
      modules: servi.modules.map((module) =>
        [chapitre(7), chapitre(8)].includes(module.id) ? { ...module, cartes: [] } : module,
      ),
    } as CoursServi;
    rendreParEtape({ cours });

    expect(ouverts()).toStrictEqual(['Etappe 3']);
    expect(document.querySelector('.stat.etape')).toBeNull();
    expect(document.querySelector('.stat')?.textContent).toContain(t.apercu_sures);
  });

  it('apercu_manuels_avec_un_plan_l_ordre_des_etapes_remplace_celui_du_livre', () => {
    // Beta porte `CHAPITRE_2` (chapitre 1 du livre) puis `CHAPITRE_1` ; le plan les cite à l'envers.
    const planning = {
      etapes: [
        { titre: 'Woche 1', seance: '2026-10-05', genre: 'cours', modules: [CHAPITRE_1] },
        { titre: 'Woche 2', seance: '2026-10-12', genre: 'cours', modules: [CHAPITRE_2] },
      ],
    };
    rendreDansLeCours(
      <Apercu />,
      contexteDeTest({ cours: { ...coursAvecManuels(), planning } as CoursServi }),
    );

    expect(entetes().map(titreDe)).toStrictEqual(['Woche 1', 'Woche 2']);
    expect(ouverts()).toStrictEqual(['Woche 2']);
    fireEvent.click(entete('Woche 1'));
    expect(chapitresRendus('.groupe li.chap')).toStrictEqual(['Anfangskapitel', 'Vorsilben']);
    // Les lignes gardent leur étiquette de Unit, et les sections leurs titres, seuls à leur niveau.
    expect(
      [...document.querySelectorAll('li.chap .pill.unit')].map((pastille) => pastille.textContent),
    ).toStrictEqual(['Unit 1', 'Unit 2']);
    expect(intertitresDeLaPage()).toHaveLength(3);
    // Les groupes sont dans la section de leur manuel, avant sa ligne de schémas et la suivante.
    const beta = intertitre(`apercu-manuel-${ID_MANUEL_BETA}`) as HTMLElement;
    expect(beta.nextElementSibling?.className).toBe('par-etape');
    expect(beta.nextElementSibling?.firstElementChild?.className).toBe('groupe');
    expect(beta.compareDocumentPosition(entete('Woche 1'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const suivante = intertitre('apercu-uebungen') as HTMLElement;
    expect(suivante.compareDocumentPosition(entete('Woche 2'))).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  it('une_etape_a_cheval_a_un_groupe_par_section_et_une_section_sans_chapitre_cite_reste_a_plat', () => {
    // Alpha : chapitres 1 à 3 ; Beta : 4 et 5 ; Gamma : 6, qu'aucune étape ne cite.
    const manuels = [
      { id: ID_MANUEL_ALPHA, titre: 'Lehrbuch Alpha' },
      { id: ID_MANUEL_BETA, titre: 'Lehrbuch Beta' },
      { id: 'd9p4q6sv', titre: 'Lehrbuch Gamma' },
    ];
    const manuelDe = (numero: number) =>
      numero <= 3 ? ID_MANUEL_ALPHA : numero <= 5 ? ID_MANUEL_BETA : 'd9p4q6sv';
    const planning = {
      etapes: [
        etape('Etappe 1', '2026-10-01', [1, 2]),
        // À cheval : le chapitre 3 est dans Alpha, le 4 et le 5 dans Beta.
        etape('Etappe 2', '2026-10-15', [3, 4, 5]),
      ],
    };
    const cours = coursDeChapitres(6, { planning, manuels }, (numero) => ({
      manuel: manuelDe(numero),
      chapitre: numero,
    }));
    const contexte = rendreParEtape({ cours });

    expect(entetes().map(titreDe)).toStrictEqual(['Etappe 1', 'Etappe 2', 'Etappe 2']);
    // L'étape en cours est ouverte dans ses deux sections, et chaque en-tête compte ses lignes.
    expect(ouverts()).toStrictEqual(['Etappe 2', 'Etappe 2']);
    expect(chapitresRendus()).toStrictEqual(['Thema 3', 'Thema 4', 'Thema 5', 'Thema 6']);
    expect(entetes().map((bouton) => bouton.querySelector('.meta')?.textContent)).toStrictEqual([
      '0/8',
      '0/4',
      '0/8',
    ]);
    // Deux listes au même titre, chacune commandée par son en-tête.
    const listes = screen.getAllByRole('list', { name: 'Etappe 2' });
    expect(listes).toHaveLength(2);
    expect(new Set(listes.map((liste) => liste.id)).size).toBe(2);
    // Tous les groupes ouverts, aucun `id` ne sert deux fois, d'une section à l'autre non plus, et
    // chaque en-tête commande la liste de son propre groupe.
    fireEvent.click(entete('Etappe 1'));
    const groupes = [...document.querySelectorAll('.groupe')];
    expect(groupes).toHaveLength(3);
    expect(new Set(groupes.map((groupe) => groupe.querySelector('ul')?.id)).size).toBe(3);
    for (const groupe of groupes) {
      expect(groupe.querySelector('.entete')?.getAttribute('aria-controls')).toBe(
        groupe.querySelector('ul')?.id,
      );
    }
    fireEvent.click(entete('Etappe 1'));
    // La tuile compte l'étape entière, et un seul bouton plein : le chapitre que le plan ouvrirait.
    expect(document.querySelector('.stat.etape b')?.textContent).toBe('0 / 12');
    const pleins = [...document.querySelectorAll('.small-btn')];
    expect(pleins).toHaveLength(1);
    expect(pleins[0].closest('li')?.textContent).toContain('Thema 3');
    // Une étape à cheval se replie d'un seul geste dans ses deux sections.
    fireEvent.click(entetes()[1]);
    expect(ouverts()).toStrictEqual([]);
    // Gamma, dont aucun chapitre n'est cité, reste à plat : sa liste porte le titre de la section.
    expect(lignes('Lehrbuch Gamma').map((ligne) => ligne.textContent)).toStrictEqual([
      expect.stringContaining('Thema 6'),
    ]);
    expect(contexte.cours.chapitres).toHaveLength(6);
  });

  it('le_reste_d_une_section_s_ouvre_sans_ouvrir_celui_d_une_autre', () => {
    // Alpha : chapitres 1 et 2 ; Beta : 3 et 4. Le plan ne cite que le 1 et le 3.
    const manuels = [
      { id: ID_MANUEL_ALPHA, titre: 'Lehrbuch Alpha' },
      { id: ID_MANUEL_BETA, titre: 'Lehrbuch Beta' },
    ];
    const planning = { etapes: [etape('Etappe 1', '2026-10-01', [1, 3])] };
    const cours = coursDeChapitres(4, { planning, manuels }, (numero) => ({
      manuel: numero <= 2 ? ID_MANUEL_ALPHA : ID_MANUEL_BETA,
      chapitre: numero,
    }));
    rendreParEtape({ cours });
    expect(entetes().map(titreDe)).toStrictEqual([
      'Etappe 1',
      t.liste_autres,
      'Etappe 1',
      t.liste_autres,
    ]);

    fireEvent.click(entetes()[1]);
    expect(entetes().map((bouton) => bouton.getAttribute('aria-expanded'))).toStrictEqual([
      'true',
      'true',
      'true',
      'false',
    ]);
  });

  it('un_cours_de_cinquante_chapitres_et_vingt_etapes_ne_rend_que_les_lignes_du_groupe_ouvert', () => {
    // Vingt étapes d'un jour, du 1er au 20/10 : deux ou trois chapitres chacune, cinquante en tout.
    let suivant = 1;
    const etapes = Array.from({ length: 20 }, (_, i) => {
      const numeros = Array.from({ length: i % 2 === 0 ? 3 : 2 }, () => suivant++);
      return etape(`Etappe ${i + 1}`, `2026-10-${String(i + 1).padStart(2, '0')}`, numeros);
    });
    rendreParEtape({ cours: coursDeChapitres(50, { planning: { etapes } }) });

    expect(suivant).toBe(51);
    expect(entetes()).toHaveLength(20);
    // Le 17/10, l'étape en cours est la dix-septième, de trois chapitres.
    expect(ouverts()).toStrictEqual(['Etappe 17']);
    expect(document.querySelectorAll('li.chap')).toHaveLength(3);
    expect(chapitresRendus()).toStrictEqual(['Thema 41', 'Thema 42', 'Thema 43']);
  });

  it('un_chapitre_cite_par_deux_etapes_parait_une_fois', () => {
    // L'analyse du contenu refuse déjà ce cas : en défense, le chapitre va à la première étape.
    const planning = {
      etapes: [etape('Etappe 1', '2026-10-01', [1, 2]), etape('Etappe 2', '2026-10-08', [2, 3])],
    };
    rendreParEtape({ cours: coursDeChapitres(3, { planning }) });

    fireEvent.click(entete('Etappe 1'));
    expect(chapitresRendus()).toStrictEqual(['Thema 1', 'Thema 2', 'Thema 3']);
    expect(entetes().map((bouton) => bouton.querySelector('.meta')?.textContent)).toStrictEqual([
      '0/8',
      '0/4',
    ]);
  });

  it('sans_plan_ou_sans_chapitre_cite_l_ecran_d_aujourd_hui', () => {
    rendreParEtape({ cours: coursDeChapitres(3) });
    const aPlat = () => {
      expect(entetes()).toHaveLength(0);
      expect(document.querySelector('.stat.etape')).toBeNull();
      expect(document.querySelector('.small-btn')).toBeNull();
      expect(lignes('Kapitel')).toHaveLength(3);
      expect(chapitresRendus()).toStrictEqual(['Thema 1', 'Thema 2', 'Thema 3']);
    };
    aPlat();
    cleanup();

    // Un plan dont aucune étape ne cite un chapitre du cours : la liste garde son rangement.
    const planning = { etapes: [etape('Etappe 1', '2026-10-01', [77])] };
    rendreParEtape({ cours: coursDeChapitres(3, { planning }) });
    aPlat();
  });
});
