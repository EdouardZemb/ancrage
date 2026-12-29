// @vitest-environment happy-dom
/*
 * Annuler la dernière réponse (lot U4), dans l'onglet des cartes et dans « Heute » : ce que le bouton
 * rend, ce qui fait tomber l'offre, et l'écran pendant que l'annulation se range. Ce qu'une réponse
 * annulée ne compte plus est éprouvé au domaine et dans `useProgression.test.tsx`.
 */
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QuestionDeCarte } from '../../../domaine/contenu/modele.js';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  coursAvecChampsDeCarte,
} from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursNavigable,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours, useCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Cartes } from './Cartes.js';
import { type EtatDeHeute, Heute } from './Heute.js';
import {
  boutons,
  choisir,
  cliquer,
  coursALiens,
  progression,
  texteDe,
  touche,
} from './onglets.fixture.js';

afterEach(() => {
  cleanup();
  delete document.body.dataset.coursSourd;
});

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const LEBER = 'c1000002';
const NIERE = 'c1000003';
const TACHY = 'c2000001';
const TERME = 'c1000001:inverse';
const POINT = 'q0000002';

/** « Herz » suppose « Leber » et « Niere ». */
const LIENS = { [HERZ]: [LEBER, NIERE] };

const enonce = () => document.querySelector('.card .front')?.textContent ?? '';
const halte = () => document.querySelector('.card.halte');
const bouton = () => screen.queryByRole('button', { name: t.annuler_nom });
const repondre = (libelle: string) => {
  cliquer(t.cartes_retourner);
  cliquer(libelle);
};
/** Touche « Rückgängig », et laisse l'annulation se ranger. */
async function annuler(): Promise<void> {
  await act(async () => {
    fireEvent.click(bouton() as HTMLElement);
  });
}
const taper = (saisie: string) => {
  const champ = screen.getByLabelText(t.cartes_saisie_etiquette) as HTMLInputElement;
  fireEvent.input(champ, { target: { value: saisie } });
  fireEvent.submit(champ.form as HTMLFormElement);
};
const reponseRevenue = () => {
  // La carte est retournée, ses deux réponses offertes.
  expect(document.querySelector('.card .back')).not.toBeNull();
  expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
  expect(screen.getByRole('button', { name: t.cartes_pas_su })).toBeTruthy();
};

type Preparer = (contexte: ContexteCours) => void;
interface Options {
  saisie?: boolean;
  cours?: CoursServi;
  evenements?: Evenement[];
  changer?: Preparer;
}

function monter(onglet: 'heute' | 'cartes', ids: string[], options: Options) {
  const memoire = new Map<string, unknown>();
  const evenements =
    options.evenements ??
    // Manquées il y a une semaine, dans l'ordre de la file : dues aujourd'hui.
    (onglet === 'heute' ? ids.map((id, n) => reponseDeTest(n, id, false, '2026-10-10')) : []);
  const contexte = contexteDeTest({
    cours: options.cours ?? coursALiens(LIENS),
    evenements,
    memoire,
  });
  contexte.hasard = () => 0;
  contexte.cours.cours.leitner = { ...contexte.cours.cours.leitner, nouvellesParSeance: 0 };
  contexte.preferences = {
    ...contexte.preferences,
    cartes: {
      chapitre: CHAPITRE_1,
      sens: 'mix',
      saisie: options.saisie === true,
      saisieChoisie: true,
    },
  };
  options.changer?.(contexte);
  const file = ids.flatMap((id) => contexte.cours.unites.filter((u) => u.id === id));
  const seance: SeanceCartes = { file, faites: 0, justes: 0, deLExamen: false };
  const rendu = rendreDansUnCoursNavigable(
    {
      heute: () => <Heute />,
      cartes: () => <Cartes seanceImposee={seance} />,
      apercu: () => <Ailleurs />,
    },
    onglet,
    contexte,
  );
  return { contexte, memoire, ...rendu, etat: () => memoire.get('heute') as EtatDeHeute };
}

/** Un autre onglet, d'où l'on répond à « Niere ». */
function Ailleurs() {
  const { enregistrer } = useCours();
  return (
    <button type="button" onClick={() => void enregistrer(NIERE, true, 'choix')}>
      ailleurs
    </button>
  );
}

describe.each(['heute', 'cartes'] as const)('annuler dans %s', (onglet) => {
  const poser = (ids: string[], options: Options = {}) => monter(onglet, ids, options);

  it('la_carte_sue_revient_retournee_et_le_compte_avec_elle', async () => {
    const { contexte } = poser([LEBER, NIERE]);
    expect(bouton()).toBeNull();
    const [avant, premiere] = [progression(), enonce()];
    repondre(t.cartes_su);
    expect(enonce()).not.toBe(premiere);
    expect(bouton()?.textContent).toBe(t.annuler);

    await annuler();

    expect(enonce()).toBe(premiere);
    reponseRevenue();
    expect(progression()).toBe(avant);
    expect(bouton()).toBeNull();
    // C'est cette réponse que le journal annule, par la promesse de son rangement.
    const rangee = vi.mocked(contexte.enregistrer).mock.results[0]?.value;
    expect(contexte.annuler).toHaveBeenCalledExactlyOnceWith(rangee);

    // Et l'on répond de nouveau.
    cliquer(t.cartes_pas_su);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(expect.any(String), false, 'retournee');
  });

  it('la_faute_qui_ouvre_la_descente_s_annule_et_la_descente_se_referme', async () => {
    poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    expect(halte()).not.toBeNull();
    await annuler();
    expect(halte()).toBeNull();
    expect(enonce()).toBe('Herz');
    reponseRevenue();
  });

  it('une_notion_de_la_descente_revient_a_sa_place_dans_le_chemin', async () => {
    poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    // Descendre ne juge rien : la faute s'annule encore.
    cliquer('Leber');
    expect(bouton()).not.toBeNull();
    const repere = document.querySelector('.cran')?.textContent;
    repondre(t.cartes_su);
    expect(halte()).not.toBeNull();

    await annuler();

    expect(enonce()).toBe('Leber');
    expect(document.querySelector('.cran')?.textContent).toBe(repere);
    reponseRevenue();
    // La faute d'avant, elle, ne s'annule plus.
    expect(bouton()).toBeNull();
  });

  it('une_reponse_tapee_revient_avec_son_verdict_et_se_conteste_encore', async () => {
    const { contexte } = poser([TERME, TACHY], { saisie: true });
    taper('Unsinn');
    cliquer(t.cartes_suivante);
    await annuler();
    expect(document.querySelector('.verdict s')?.textContent).toBe('Unsinn');
    cliquer(t.cartes_aussi_juste);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(TERME, true, 'corrigee');

    // Contestée, puis annulée : le verdict de l'application revient, et le lien avec lui.
    await annuler();
    expect(document.querySelector('.verdict')?.className).toContain('ko');
    expect(screen.getByRole('button', { name: t.cartes_aussi_juste })).toBeTruthy();
  });

  it('la_derniere_reponse_s_annule_depuis_l_ecran_de_fin', async () => {
    poser([LEBER]);
    repondre(t.cartes_su);
    expect(document.querySelector('.done')?.contains(bouton())).toBe(true);
    await annuler();
    expect(document.querySelector('.done')).toBeNull();
    expect(enonce()).toBe('Leber');
    reponseRevenue();
  });

  it('l_ecran_de_fin_arrive_sourd_un_second_toucher_n_y_annule_rien', () => {
    poser([LEBER, NIERE]);
    repondre(t.cartes_su);
    // Une réponse au milieu de la série ne rend pas la page sourde.
    expect(document.body.dataset.coursSourd).toBeUndefined();
    repondre(t.cartes_su);
    expect(document.querySelector('.done')).not.toBeNull();
    expect(document.body.dataset.coursSourd).toBe('');
  });

  it('au_retour_le_focus_va_a_la_carte_et_la_page_n_ecoute_pas_le_doigt', async () => {
    const { contexte } = poser([TERME, TACHY], { saisie: true });
    taper('Unsinn');
    cliquer(t.cartes_suivante);
    delete document.body.dataset.coursSourd;
    await annuler();
    // Et non « Weiter », que la même touche actionnerait.
    expect(document.activeElement).toBe(document.querySelector('.card'));
    // Sans lui, un vrai navigateur ne donne pas le focus à la carte d'une réponse tapée.
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
    expect(document.body.dataset.coursSourd).toBe('');
    fireEvent.keyDown(document.activeElement as Element, { key: 'Enter' });
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
  });

  it('pendant_l_ecriture_rien_ne_juge_et_un_second_appui_ne_fait_rien', async () => {
    const { contexte } = poser([LEBER, NIERE, TACHY]);
    let ranger: (faite: boolean) => void = () => {};
    vi.mocked(contexte.annuler).mockImplementation(
      () =>
        new Promise<boolean>((resoudre) => {
          ranger = resoudre;
        }),
    );
    const premiere = enonce();
    repondre(t.cartes_su);
    const seconde = enonce();
    cliquer(t.cartes_retourner);
    await annuler();
    await annuler();
    cliquer(t.cartes_su);
    touche('2');
    expect(enonce()).toBe(seconde);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    expect(contexte.annuler).toHaveBeenCalledTimes(1);

    await act(async () => {
      ranger(true);
      await new Promise((suite) => setTimeout(suite));
    });
    expect(enonce()).toBe(premiere);
    // La retenue est levée.
    touche('2');
    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
  });

  it('refusee_par_l_appareil_la_carte_ne_revient_pas_et_l_offre_reste', async () => {
    const { contexte } = poser([LEBER, NIERE]);
    const premiere = enonce();
    repondre(t.cartes_su);
    const seconde = enonce();
    vi.mocked(contexte.annuler).mockResolvedValueOnce(false);
    await annuler();
    expect(enonce()).toBe(seconde);
    cliquer(t.cartes_retourner);
    await annuler();
    expect(enonce()).toBe(premiere);
  });

  it('l_onglet_quitte_pendant_l_ecriture_ne_revient_pas_en_arriere', async () => {
    const { contexte, aller } = poser([LEBER, NIERE, TACHY]);
    let ranger: (faite: boolean) => void = () => {};
    vi.mocked(contexte.annuler).mockImplementation(
      () =>
        new Promise<boolean>((resoudre) => {
          ranger = resoudre;
        }),
    );
    repondre(t.cartes_su);
    const seconde = enonce();
    await annuler();
    aller('apercu');
    // Ailleurs, le doigt répond.
    cliquer('ailleurs');
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(NIERE, true, 'choix');
    await act(async () => {
      ranger(true);
      await new Promise((suite) => setTimeout(suite));
    });
    aller(onglet);
    expect(enonce()).toBe(seconde);
  });

  it('une_explication_ouverte_cache_l_offre_et_la_rend_dans_la_file_et_en_descendant', async () => {
    const explication = { idee: [{ texte: 'Es filtert.' }] };
    const cours = [HERZ, LEBER].reduce(
      (servi, id) => coursAvecChampsDeCarte(servi, id, { explication }),
      coursALiens(LIENS),
    );
    // Dues à des jours différents, « Heute » les mêle à coup sûr dans cet ordre.
    const evenements =
      onglet === 'heute'
        ? [
            reponseDeTest(1, HERZ, false, '2026-10-08'),
            reponseDeTest(2, NIERE, false, '2026-10-10'),
          ]
        : undefined;
    poser([NIERE, HERZ], { cours, evenements });
    const lire = async () => {
      cliquer(t.cartes_retourner);
      expect(bouton()).not.toBeNull();
      cliquer(t.mecanisme_ouvrir);
      expect(document.querySelector('.mecanisme')).not.toBeNull();
      expect(bouton()).toBeNull();
      cliquer(t.mecanisme_retour);
      await waitFor(() => expect(document.querySelector('.mecanisme')).toBeNull());
      expect(bouton()).not.toBeNull();
    };
    expect(enonce()).toBe('Niere');
    repondre(t.cartes_su);
    await lire();
    cliquer(t.cartes_pas_su);
    cliquer('Leber');
    await lire();
  });

  it('les_points_d_une_definition_reviennent_coches_et_se_completent', async () => {
    const definition = {
      indispensables: ['es pumpt Blut', 'es ist ein Muskel'],
      enPlus: [],
      aNePasDire: [],
    };
    const cours = coursAvecChampsDeCarte(coursALiens({}), HERZ, { definition });
    const { contexte } = poser([HERZ, NIERE], { cours });
    const points = () =>
      definition.indispensables.map(
        (name) => screen.getByRole('checkbox', { name }) as HTMLInputElement,
      );
    cliquer(t.cartes_retourner);
    fireEvent.click(points()[1] as HTMLElement);
    cliquer(t.niveau_continuer);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, false, 'retournee');
    expect(enonce()).not.toBe('Herz');

    await annuler();

    expect(points().map(({ checked }) => checked)).toEqual([false, true]);
    expect(document.activeElement).toBe(document.querySelector('.card'));
    fireEvent.click(points()[0] as HTMLElement);
    cliquer(t.niveau_continuer);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, true, 'retournee');
  });

  it('la_reponse_suivante_et_un_detour_font_tomber_l_offre', () => {
    const { aller } = poser([LEBER, NIERE, TACHY]);
    repondre(t.cartes_su);
    cliquer(t.cartes_retourner);
    // Retourner la carte suivante ne répond pas : l'offre tient.
    expect(bouton()).not.toBeNull();
    aller('apercu');
    aller(onglet);
    expect(bouton()).toBeNull();
    cliquer(t.cartes_su);
    expect(bouton()).not.toBeNull();
  });
});

describe('dans l onglet des cartes', () => {
  it('la_case_de_la_saisie_et_un_autre_choix_font_tomber_l_offre', () => {
    monter('cartes', [LEBER, NIERE, TACHY], {});
    repondre(t.cartes_su);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(bouton()).toBeNull();
    repondre(t.cartes_su);
    expect(bouton()).not.toBeNull();
    const [chapitre] = screen.getAllByRole('combobox') as [HTMLSelectElement];
    fireEvent.change(chapitre, { target: { value: CHAPITRE_2 } });
    expect(bouton()).toBeNull();
  });

  it('plus_de_cartes_fait_tomber_l_offre', () => {
    monter('cartes', [LEBER], {});
    repondre(t.cartes_su);
    expect(bouton()).not.toBeNull();
    cliquer(t.cartes_plus);
    expect(bouton()).toBeNull();
  });
});

const POURQUOI: QuestionDeCarte = {
  id: 'qherz002',
  niveau: 'expliquer',
  question: 'Warum hat es Klappen?',
  points: ['Das Blut fliesst in eine Richtung', 'Es staut sich nicht', 'Der Druck bleibt'],
  emploie: [NIERE],
};

/** Le cours lié, dont « Herz » porte une question « expliquer ». */
function coursAQuestion(): CoursServi {
  const servi = coursALiens(LIENS);
  return {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'cartes'
        ? {
            ...module,
            cartes: module.cartes.map((carte) =>
              carte.id === HERZ ? { ...carte, questions: [POURQUOI] } : carte,
            ),
          }
        : module,
    ),
  };
}

describe('dans heute', () => {
  const poser = (ids: string[], options: Options = {}) => monter('heute', ids, options);

  it('la_premiere_reponse_du_jour_s_annule_et_la_journee_repart_de_zero', async () => {
    const { etat } = poser([LEBER, NIERE]);
    const avant = progression();
    expect(avant).toContain('0');
    repondre(t.cartes_su);
    await annuler();
    expect(progression()).toBe(avant);
    expect(etat().seance.faites).toBe(0);
  });

  it('une_reponse_venue_d_ailleurs_ne_recompose_pas_la_seance_sous_la_carte_revenue', async () => {
    const { etat, aller } = poser([LEBER, NIERE, TACHY]);
    repondre(t.cartes_su);
    await annuler();
    const { seance } = etat();
    aller('apercu');
    cliquer('ailleurs');
    aller('heute');
    expect(etat().seance).toBe(seance);
    reponseRevenue();
    // La réponse redonnée, la séance n'a plus de carte revenue.
    cliquer(t.cartes_su);
    expect(etat().revenue).toBeUndefined();
  });

  it('les_points_coches_reviennent_avec_la_question_d_un_niveau_haut', async () => {
    const solide = ['2026-08-20', '2026-08-21', '2026-08-23', '2026-08-27'].map((jour, n) =>
      reponseDeTest(n, HERZ, true, jour),
    );
    const { contexte } = poser([], { cours: coursAQuestion(), evenements: solide });
    expect(enonce()).toBe(POURQUOI.question);
    cliquer(t.cartes_retourner);
    fireEvent.click(screen.getAllByRole('checkbox')[1] as HTMLElement);
    cliquer(t.niveau_continuer);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, false, 'montree', 'expliquer');
    await annuler();
    const cases = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(cases.map(({ checked }) => checked)).toEqual([false, true, false]);
    expect(document.activeElement).toBe(document.querySelector('.card'));
  });

  it('la_pose_des_cartes_revient_avec_la_carte', async () => {
    poser([TERME, 'c1000002:inverse'], { saisie: true, cours: coursALiens({}) });
    taper('Unsinn');
    cliquer(t.cartes_suivante);
    cliquer(t.heute_retourner);
    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    await annuler();
    expect(document.querySelector('.verdict s')?.textContent).toBe('Unsinn');
  });

  it('un_rebelle_ecarte_pour_la_journee_y_revient', async () => {
    const evenements = [
      reponseDeTest(1, LEBER, true, '2026-10-10'),
      reponseDeTest(2, LEBER, false, '2026-10-11'),
      reponseDeTest(3, LEBER, false, '2026-10-12'),
    ];
    const { memoire } = poser([], {
      evenements,
      cours: { ...coursALiens(LIENS), rebelles: { fautes: 2 } },
    });
    const ecartes = () => JSON.stringify([...memoire].filter(([cle]) => cle.includes('rebelles')));
    const avant = ecartes();
    repondre(t.cartes_pas_su);
    expect(ecartes()).not.toBe(avant);
    await annuler();
    expect(ecartes()).toBe(avant);
    expect(enonce()).toBe('Leber');
  });

  it('une_question_qui_n_est_pas_une_carte_ne_s_annule_pas_et_fait_tomber_l_offre', () => {
    const { etat } = poser([LEBER, POINT]);
    // Dans l'ordre que la séance a tiré : la carte, puis le point.
    if (etat().seance.file[0]?.id !== LEBER) throw new Error('la carte devait venir la première');
    repondre(t.cartes_su);
    expect(bouton()).not.toBeNull();
    choisir(texteDe(boutons()[0] as HTMLButtonElement));
    expect(bouton()).toBeNull();
  });

  it('arreter_encore_et_l_ecoute_font_tomber_l_offre', () => {
    poser([LEBER, NIERE, TACHY], {
      changer: (contexte) => {
        contexte.cours.cours.sons = true;
      },
    });
    repondre(t.cartes_su);
    const ecoute = screen.queryByRole('button', { name: t.ecoute_ouvrir });
    expect(ecoute).not.toBeNull();
    fireEvent.click(ecoute as HTMLElement);
    cliquer(t.ecoute_zurueck);
    expect(bouton()).toBeNull();
    repondre(t.cartes_su);
    expect(bouton()).not.toBeNull();
    cliquer(t.heute_arreter);
    expect(bouton()).toBeNull();
  });

  it('une_notion_proposee_a_la_fin_s_annule_et_en_choisir_une_fait_tomber_l_offre', async () => {
    const solide = ['2026-08-20', '2026-08-21', '2026-08-23', '2026-08-27'].map((jour, n) =>
      reponseDeTest(n, HERZ, true, jour),
    );
    const { etat } = poser([], {
      cours: coursALiens({ [LEBER]: [HERZ], [NIERE]: [HERZ] }),
      evenements: solide,
      changer: (contexte) => {
        contexte.cours.cours.leitner.nouvellesParSeance = 15;
        contexte.preferences.cartes.chapitre = 'aucun';
      },
    });
    repondre(t.cartes_su);
    expect(bouton()).not.toBeNull();
    cliquer('Leber');
    expect(bouton()).toBeNull();
    const provenance = document.querySelector('.cran')?.textContent;
    repondre(t.cartes_su);
    expect(document.querySelector('.done')?.contains(bouton())).toBe(true);
    await annuler();
    expect(enonce()).toBe('Leber');
    expect(document.querySelector('.cran')?.textContent).toBe(provenance);
    expect(document.activeElement).toBe(document.querySelector('.card'));
    expect(etat().horizon?.reponses).toBe(0);
    reponseRevenue();
  });

  it('une_notion_proposee_apres_un_arret_s_annule_depuis_son_ecran', async () => {
    const solide = ['2026-08-20', '2026-08-21', '2026-08-23', '2026-08-27'].map((jour, n) =>
      reponseDeTest(n, HERZ, true, jour),
    );
    const manquee = reponseDeTest(9, TACHY, false, '2026-10-16');
    poser([], {
      cours: coursALiens({ [LEBER]: [HERZ], [NIERE]: [HERZ] }),
      evenements: [...solide, manquee],
      changer: (contexte) => {
        contexte.cours.cours.leitner.nouvellesParSeance = 15;
        contexte.preferences.cartes.chapitre = 'aucun';
        // « Herz » vient d'abord.
        contexte.hasard = () => 0.99;
      },
    });
    repondre(t.cartes_su);
    cliquer(t.heute_arreter);
    expect(bouton()).toBeNull();
    cliquer('Leber');
    repondre(t.cartes_su);
    expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
    expect(document.querySelector('.done')?.contains(bouton())).toBe(true);
    await annuler();
    expect(enonce()).toBe('Leber');
    reponseRevenue();
  });

  it('au_changement_de_jour_l_offre_tombe_avec_la_seance', () => {
    const { contexte, unmount } = poser([LEBER, NIERE]);
    unmount();
    const vue = rendreDansLeCours(<Heute />, contexte);
    repondre(t.cartes_su);
    expect(bouton()).not.toBeNull();
    vue.rerender(
      <ContexteDuCours.Provider value={{ ...contexte, aujourdhui: '2026-10-18' }}>
        <Heute />
      </ContexteDuCours.Provider>,
    );
    expect(progression()).toContain('0');
    expect(bouton()).toBeNull();
  });

  it('minuit_pendant_l_ecriture_garde_la_seance_du_nouveau_jour', async () => {
    const { contexte, unmount } = poser([LEBER, NIERE]);
    unmount();
    let ranger: (faite: boolean) => void = () => {};
    vi.mocked(contexte.annuler).mockReturnValue(
      new Promise((resoudre) => {
        ranger = resoudre;
      }),
    );
    const vue = rendreDansLeCours(<Heute />, contexte);
    repondre(t.cartes_su);
    await annuler();
    vue.rerender(
      <ContexteDuCours.Provider value={{ ...contexte, aujourdhui: '2026-10-18' }}>
        <Heute />
      </ContexteDuCours.Provider>,
    );
    const posee = enonce();
    await act(async () => ranger(true));
    // La carte posée au nouveau jour reste, à retourner : celle d'hier ne revient pas dessus.
    expect(enonce()).toBe(posee);
    expect(document.querySelector('.card .back')).toBeNull();
    expect(bouton()).toBeNull();
  });

  it('une_carte_annulee_n_est_plus_comptee_reussie_a_la_fin', async () => {
    const { etat } = poser([LEBER]);
    repondre(t.cartes_su);
    await annuler();
    // Arrêtée là, la séance laisse la carte due.
    expect(etat().seance.file).toHaveLength(1);
    cliquer(t.cartes_pas_su);
    expect(etat().seance.file).toHaveLength(1);
  });

  it('une_carte_annulee_reste_a_revoir_a_l_arret', async () => {
    const finDe = async (annulee: boolean) => {
      const { unmount } = poser([LEBER, NIERE, TACHY]);
      repondre(t.cartes_su);
      if (annulee) {
        repondre(t.cartes_su);
        await annuler();
      }
      cliquer(t.heute_arreter);
      // La prévision des jours à venir compte ce que l'arrêt laisse.
      const texte = document.querySelector('section')?.textContent;
      unmount();
      return texte;
    };
    expect(await finDe(true)).toBe(await finDe(false));
  });
});
