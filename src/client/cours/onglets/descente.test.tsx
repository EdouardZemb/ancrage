// @vitest-environment happy-dom
/*
 * La descente (lot N2), dans « Heute » et dans l'onglet des cartes : la halte après une carte manquée,
 * les notions qu'elle propose, la remontée, la file et les comptes. Le chemin lui-même est éprouvé
 * dans `descente.test.ts`, au domaine.
 */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import { posablesDuCours, type SeanceDuJour } from '../../../domaine/seances/heute.js';
import { barres, boutonsDeLaBarre, placeGardee } from '../barre-de-reponse.fixture.js';
import { ecranOuToutDepasse, elementsDuBloc } from '../bloc-de-question.fixture.js';
import {
  AllerRetour,
  AUJOURDHUI_DE_TEST,
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
  sures,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { heuteEnCours } from '../seances-en-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Cartes } from './Cartes.js';
import { type EtatDeHeute, Heute, questionDe } from './Heute.js';
import { cliquer, contexteVu, progression, touche } from './onglets.fixture.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const LEBER = 'c1000002';
const NIERE = 'c1000003';
const MILZ = 'c1000004';
const MAGEN = 'c1000005';
const HYPER = 'c1000006';
const TACHY = 'c2000001';
const POLY = 'c2000005';
const MOT = 'w0000001';
const DEMAIN = '2026-10-18';

/** Herz suppose trois notions et un lien perdu ; Leber, au cran d'après, en suppose encore une. */
const LIENS: Record<string, string[]> = {
  [HERZ]: [LEBER, NIERE, MILZ, 'zz000000'],
  [LEBER]: [HERZ, MAGEN, MILZ],
  [MAGEN]: [HYPER],
};

function coursLie(liens = LIENS): CoursServi {
  const servi = coursServiDeTest();
  return {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'cartes'
        ? {
            ...module,
            cartes: module.cartes.map((carte) =>
              liens[carte.id] === undefined ? carte : { ...carte, emploie: liens[carte.id] },
            ),
          }
        : module,
    ),
  };
}

type Options = Parameters<typeof contexteDeTest>[0] & {
  saisie?: boolean;
  seance?: Partial<SeanceDuJour>;
  neuves?: string[];
};

/**
 * « Heute » sur une séance entamée, sa file écrite à la main. Une réponse déjà comptée la garde de se
 * recomposer. Le journal vit : une réponse y entre.
 */
function poserHeute(ids: string[], options: Options = {}) {
  const memoire = new Map<string, unknown>();
  const contexte = contexteDeTest({ cours: coursLie(), ...options, memoire });
  contexte.hasard = () => 0;
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...contexte.preferences.cartes, saisie: options.saisie === true },
  };
  const file = ids.map((id) => {
    const trouve = posablesDuCours(contexte.cours).find((p) => p.id === id);
    if (trouve === undefined) throw new Error(`Aucun posable ${id}`);
    return trouve;
  });
  memoire.set('heute', {
    cle: `${contexte.aujourdhui}|`,
    seance: { file, revenus: [], manques: [], faites: 1, justes: 1, ...options.seance },
    question: questionDe(file[0], contexte.cours, contexte.hasard, contexte.etats),
    repondue: null,
    ...(options.neuves === undefined ? {} : { neuves: options.neuves }),
  } satisfies EtatDeHeute);
  const etat = () => memoire.get('heute') as EtatDeHeute;
  rendreDansUnCoursVivant(<Heute />, contexte);
  return { contexte, memoire, etat, file: () => etat().seance.file.map(({ id }) => id) };
}

/** L'onglet des cartes, sur une série donnée, saisie décochée. */
function poserCartes(ids: string[], cours = coursLie()) {
  const contexte = contexteDeTest({ cours });
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { chapitre: CHAPITRE_1, sens: 'direct', saisie: false, saisieChoisie: false },
  };
  const file = ids.map((id) => {
    const unite = contexte.cours.unites.find((u) => u.id === id);
    if (unite === undefined) throw new Error(`Aucune unité ${id}`);
    return unite;
  });
  const seance: SeanceCartes = { file, faites: 0, justes: 0, deLExamen: false };
  rendreDansUnCoursVivant(<Cartes seanceImposee={seance} />, contexte);
  return contexte;
}

const enonce = () => document.querySelector('.card .front')?.textContent ?? '';
const halte = () => document.querySelector('.card.halte');
const repondre = (libelle: string) => {
  cliquer(t.cartes_retourner);
  cliquer(libelle);
};
/** Les notions proposées, dans l'ordre de l'écran ; vide sans liste. */
function notions(): string[] {
  const liste = screen.queryByRole('list', { name: t.descente_titre });
  return liste === null
    ? []
    : within(liste)
        .getAllByRole('button')
        .map((bouton) => bouton.textContent ?? '');
}
const retourA = (carte: string) => formater(t.descente_zurueck, { carte });

const ONGLETS: [string, (ids: string[]) => ContexteCours][] = [
  ['heute', (ids) => poserHeute(ids).contexte],
  ['cartes', (ids) => poserCartes(ids)],
];

describe.each(ONGLETS)('la descente dans %s', (_, poser) => {
  it('une_carte_manquee_montre_sa_reponse_et_trois_notions_puis_continue_d_un_geste', () => {
    const contexte = poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);

    expect(enonce()).toBe('Herz');
    expect(halte()?.textContent).toContain('Organ im Brustkorb');
    expect(screen.getByText(t.descente_depart)).toBeTruthy();
    expect(screen.getByRole('heading', { name: t.descente_titre })).toBeTruthy();
    expect(notions()).toEqual(['Leber', 'Niere', 'Milz']);
    // Rien à rejuger, et un seul bouton dans la barre.
    expect(screen.queryByRole('button', { name: t.cartes_su })).toBeNull();
    expect(boutonsDeLaBarre()).toEqual([t.descente_weiter]);
    expect(placeGardee()).not.toBe('');

    cliquer(t.descente_weiter);

    expect(halte()).toBeNull();
    expect(enonce()).toBe('tachy-');
    // La carte suivante n'a pas encore de barre : la place de celle de la halte est rendue.
    expect(placeGardee()).toBe('');
    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(HERZ, false, 'retournee');
  });

  it('le_bouton_principal_a_le_focus_et_dit_la_reponse_et_ce_que_la_carte_suppose', () => {
    poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);

    const bouton = screen.getByRole('button', { name: t.descente_weiter });
    expect(document.activeElement).toBe(bouton);
    const dit = (bouton.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(dit).toEqual(['Organ im Brustkorb', t.descente_titre]);
  });

  it('une_reponse_juste_ou_une_carte_sans_lien_ne_changent_rien', () => {
    poser([HERZ, TACHY, NIERE]);
    repondre(t.cartes_su);
    expect(enonce()).toBe('tachy-');
    repondre(t.cartes_pas_su);

    expect(halte()).toBeNull();
    expect(enonce()).toBe('Niere');
  });

  it('une_notion_sue_ramene_a_la_carte_de_depart_sans_elle', () => {
    const contexte = poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Niere');

    expect(enonce()).toBe('Niere');
    expect(screen.getByText(t.descente_cran_1)).toBeTruthy();
    expect(screen.queryByText('Paariges Organ der Harnbildung')).toBeNull();
    repondre(t.cartes_su);

    expect(contexte.enregistrer).toHaveBeenLastCalledWith(NIERE, true, 'retournee');
    expect(enonce()).toBe('Herz');
    expect(notions()).toEqual(['Leber', 'Milz']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t.descente_weiter }));
  });

  it('une_notion_manquee_propose_les_siennes_et_la_descente_s_arrete_a_deux_crans', () => {
    const contexte = poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Leber');
    repondre(t.cartes_pas_su);

    // Ni la carte de départ ni la notion ; le bouton nomme la carte où il ramène.
    expect(enonce()).toBe('Leber');
    expect(screen.getByText(t.descente_cran_1)).toBeTruthy();
    expect(notions()).toEqual(['Magen', 'Milz']);
    expect(boutonsDeLaBarre()).toEqual([retourA('Herz')]);

    cliquer('Magen');
    expect(screen.getByText(t.descente_cran_2)).toBeTruthy();
    repondre(t.cartes_pas_su);

    // Magen en suppose une autre, mais on est au plus bas : retour à Leber, sans Magen.
    expect(enonce()).toBe('Leber');
    expect(notions()).toEqual(['Milz']);

    cliquer(retourA('Herz'));
    expect(enonce()).toBe('Herz');
    expect(notions()).toEqual(['Niere', 'Milz']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t.descente_weiter }));
    expect(contexte.enregistrer).toHaveBeenCalledTimes(3);
  });

  it('le_lien_ramene_au_depart_pendant_la_question_sans_rien_ranger', () => {
    const contexte = poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Leber');
    repondre(t.cartes_pas_su);
    cliquer('Magen');
    cliquer(t.cartes_retourner);
    cliquer(retourA('Herz'));

    expect(enonce()).toBe('Herz');
    expect(notions()).toEqual(['Niere', 'Milz']);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);

    // La carte quittée retournée se repose de face.
    cliquer('Milz');
    expect(screen.queryByText('Organ der Blutfilterung')).toBeNull();
  });

  it('sans_notion_restante_le_titre_s_en_va', () => {
    poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    for (const notion of ['Leber', 'Niere', 'Milz']) {
      cliquer(notion);
      repondre(t.cartes_su);
    }

    expect(halte()).not.toBeNull();
    expect(screen.queryByText(t.descente_titre)).toBeNull();
    expect(notions()).toEqual([]);
    cliquer(t.descente_weiter);
    expect(enonce()).toBe('tachy-');
  });

  it('au_clavier_la_halte_n_ecoute_pas_les_chiffres_d_une_carte', () => {
    const contexte = poser([HERZ, TACHY]);
    touche(' ');
    touche('1');
    expect(halte()).not.toBeNull();
    touche('1');
    touche('2');

    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    cliquer('Niere');
    touche(' ');
    touche('2');
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(NIERE, true, 'retournee');
  });

  it('une_notion_sue_plus_tot_dans_la_seance_n_est_plus_proposee', () => {
    poser([HERZ, LEBER, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Milz');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);
    expect(enonce()).toBe('Leber');
    repondre(t.cartes_pas_su);

    // Herz, déjà manquée, reste une notion de Leber ; Milz, sue, n'en est plus.
    expect(notions()).toEqual(['Magen', 'Herz']);
  });

  it('une_notion_sue_plus_tot_ne_revient_pas_non_plus_au_cran_du_dessous', () => {
    poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Milz');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);
    repondre(t.cartes_su);
    expect(enonce()).toBe('Herz');
    repondre(t.cartes_pas_su);
    cliquer('Leber');
    repondre(t.cartes_pas_su);

    expect(notions()).toEqual(['Magen']);
  });

  it('la_barre_de_la_halte_ou_l_on_remonte_n_ecoute_pas_un_second_toucher', () => {
    poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Leber');
    repondre(t.cartes_pas_su);
    // Le délai de la barre du premier cran est passé.
    (barres()[0] as HTMLElement).removeAttribute('data-sourde');
    cliquer(retourA('Herz'));

    expect(boutonsDeLaBarre()).toEqual([t.descente_weiter]);
    expect(barres()[0]?.hasAttribute('data-sourde')).toBe(true);
  });

  it('la_halte_se_place_au_dessus_de_la_barre_avec_ses_notions', () => {
    const defiler = ecranOuToutDepasse();
    poser([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    // La carte à son arrivée, sa réponse, puis la halte.
    expect(defiler).toHaveBeenCalledTimes(3);
    expect(elementsDuBloc()).toEqual(['card halte', '', 'notions']);
  });

  it('une_notion_sue_qui_attendait_sort_de_la_file_meme_si_elle_etait_la_suivante', () => {
    poser([HERZ, NIERE, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);

    expect(enonce()).toBe('tachy-');
    repondre(t.cartes_su);
    expect(enonce()).toBe('Herz');
    repondre(t.cartes_su);
    expect(document.querySelector('.done')).not.toBeNull();
  });

  it('une_notion_manquee_ne_change_pas_la_file', () => {
    poser([HERZ, NIERE, TACHY]);
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_pas_su);
    cliquer(t.descente_weiter);

    expect(enonce()).toBe('Niere');
  });

  it('le_bilan_dit_les_notions_distinctes_a_part', () => {
    poser([HERZ]);
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);
    repondre(t.cartes_su);
    expect(screen.getByText(t.descente_bilan_1)).toBeTruthy();
    cleanup();

    poser([HERZ]);
    repondre(t.cartes_pas_su);
    cliquer('Milz');
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);
    // Herz, une seconde fois : Milz, manquée, est encore proposée ; elle ne compte qu'une fois.
    repondre(t.cartes_pas_su);
    expect(notions()).toContain('Milz');
    cliquer('Milz');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);
    if (document.querySelector('.done') === null) repondre(t.cartes_su);
    expect(screen.getByText(formater(t.descente_bilan_n, { n: 2 }))).toBeTruthy();
  });

  it('sans_descente_le_bilan_n_en_dit_rien', () => {
    poser([HERZ]);
    repondre(t.cartes_su);
    expect(document.querySelector('.done')?.textContent).not.toContain('vorausgesetzt');
  });
});

describe('la descente de « Heute »', () => {
  it('une_saisie_fausse_ouvre_la_halte_et_la_notion_se_retourne_sans_saisie', () => {
    const { contexte } = poserHeute([`${HERZ}:inverse`, TACHY], { saisie: true });
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), { target: { value: 'x' } });
    cliquer(t.cartes_verifier);
    cliquer(t.cartes_suivante);

    // Le lien vaut pour les deux sens ; la carte de départ garde le sien.
    expect(enonce()).toBe('Organ im Brustkorb');
    expect(notions()).toEqual(['Leber', 'Niere', 'Milz']);
    cliquer('Leber');
    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    // Le lien nomme la carte de départ par son terme, non par sa définition.
    expect(screen.getByRole('button', { name: retourA('Herz') })).toBeTruthy();
    repondre(t.cartes_su);

    expect(contexte.enregistrer).toHaveBeenLastCalledWith(LEBER, true, 'retournee');
    expect(contexte.changerPreferences).not.toHaveBeenCalled();
  });

  it('une_saisie_declaree_juste_n_ouvre_rien', () => {
    poserHeute([`${HERZ}:inverse`, TACHY], { saisie: true });
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), { target: { value: 'x' } });
    cliquer(t.cartes_verifier);
    cliquer(t.cartes_aussi_juste);

    expect(halte()).toBeNull();
    expect(enonce()).toBe('tachy-');
  });

  it('la_progression_ajoute_les_reponses_de_la_descente_et_le_bilan_de_la_file_ne_bouge_pas', () => {
    const { etat } = poserHeute([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    const barre = () => document.querySelector('progress') as HTMLProgressElement;
    expect(progression()).toContain(formater(t.heute_progression, { faites: 2, restantes: 2 }));
    expect([barre().value, barre().max]).toEqual([2, 4]);
    cliquer('Niere');
    repondre(t.cartes_su);
    cliquer('Milz');
    repondre(t.cartes_pas_su);
    expect(progression()).toContain(formater(t.heute_progression, { faites: 4, restantes: 2 }));
    expect([barre().value, barre().max]).toEqual([4, 6]);

    const { seance } = etat();
    expect([seance.faites, seance.justes, seance.manques]).toEqual([2, 1, [HERZ]]);
    cliquer(t.descente_weiter);
    expect(progression()).toContain(formater(t.heute_progression, { faites: 4, restantes: 2 }));
  });

  it('une_notion_jamais_vue_entre_dans_les_cartes_decouvertes_meme_a_l_arret', () => {
    // Niere a déjà été vue, et sue : elle n'est pas une découverte. Milz attendait dans la file.
    const { etat } = poserHeute([HERZ, TACHY, MILZ], { evenements: sures(1, [NIERE]) });
    repondre(t.cartes_pas_su);
    expect(notions()).toEqual(['Leber', 'Milz', 'Niere']);
    cliquer('Niere');
    repondre(t.cartes_su);
    expect(etat().neuves ?? []).toEqual([]);
    cliquer('Milz');
    repondre(t.cartes_pas_su);
    expect(etat().neuves).toEqual([MILZ]);
    cliquer(t.descente_weiter);
    cliquer(t.heute_arreter);

    expect(etat().neuves).toEqual([MILZ]);
    expect(screen.getByText(t.heute_neues_1)).toBeTruthy();
    expect(screen.getByText(formater(t.descente_bilan_n, { n: 2 }))).toBeTruthy();
  });

  it('une_carte_neuve_de_la_file_repondue_en_descendant_ne_se_decouvre_qu_une_fois', () => {
    const { etat } = poserHeute([HERZ, MILZ, TACHY], { neuves: [HERZ, MILZ, TACHY] });
    repondre(t.cartes_pas_su);
    cliquer('Milz');
    repondre(t.cartes_su);

    expect(etat().neuves).toEqual([HERZ, MILZ, TACHY]);
  });

  it('un_element_rebelle_ecarte_n_est_pas_propose_au_cran_du_dessous', () => {
    const evenements: Evenement[] = [4, 5, 6, 7, 8, 9].map((jour, n) =>
      reponseDeTest(n, MILZ, n === 0, `2026-10-0${jour}`),
    );
    poserHeute([MILZ, HERZ, TACHY], { evenements });
    repondre(t.cartes_su);
    repondre(t.cartes_pas_su);
    cliquer('Leber');
    repondre(t.cartes_pas_su);

    expect(notions()).toEqual(['Magen']);
  });

  it('un_element_rebelle_repondu_en_descendant_est_ecarte_pour_aujourd_hui', () => {
    // Sue une fois, puis retombée cinq jours de suite : un élément rebelle.
    const evenements: Evenement[] = [4, 5, 6, 7, 8, 9].map((jour, n) =>
      reponseDeTest(n, NIERE, n === 0, `2026-10-0${jour}`),
    );
    const { memoire, file } = poserHeute([HERZ, NIERE, TACHY], { evenements });
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    expect(document.querySelector('.rebelle')).not.toBeNull();
    repondre(t.cartes_pas_su);

    expect(memoire.get('heute/rebelles')).toEqual({ jour: AUJOURDHUI_DE_TEST, ids: [NIERE] });
    // Manquée, elle garde sa place : la file ne suit que la question de tête.
    expect(file()).toEqual([NIERE, TACHY, HERZ]);

    // Écartée, elle n'est plus proposée : ni ici, ni à une autre halte de la séance.
    expect(notions()).toEqual(['Leber', 'Milz']);
    cliquer(t.descente_weiter);
    while (enonce() !== 'Herz') repondre(t.cartes_su);
    repondre(t.cartes_pas_su);
    expect(notions()).toEqual(['Leber', 'Milz']);
  });

  it('la_file_vide_la_seance_finit_a_la_sortie_et_la_mise_a_jour_attend', async () => {
    // Herz est à sa seconde faute : elle sort, et la file se vide.
    const seance = { revenus: [HERZ], manques: [HERZ], faites: 1, justes: 0 };
    const { contexte, etat } = poserHeute([HERZ], { seance });
    repondre(t.cartes_pas_su);

    expect(halte()).not.toBeNull();
    expect(etat().seance.file).toEqual([]);
    expect(heuteEnCours(etat())).toBe(true);
    expect(contexte.finDeSeance).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: t.heute_arreter })).toBeNull();

    cliquer(t.descente_weiter);

    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    expect(heuteEnCours(etat())).toBe(false);
    await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
  });

  it.each([
    ['hors_de_la_file', [HERZ]],
    ['deja_sue_dans_la_file', [NIERE, HERZ]],
  ])('une_notion_manquee_%s_est_due_a_l_ecran_de_fin', (_, ids) => {
    poserHeute(ids);
    if (enonce() === 'Niere') repondre(t.cartes_su);
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_pas_su);
    cliquer(t.descente_weiter);
    repondre(t.cartes_su);

    expect(document.querySelector('.done')?.textContent).toContain(
      formater(t.heute_reste, { n: 1 }),
    );
    expect(screen.getByRole('button', { name: t.heute_encore })).toBeTruthy();
  });

  it('avec_une_portion_la_notion_manquee_hors_d_elle_s_ajoute_au_reste', () => {
    // Vingt-trois unités dues pour une portion de vingt ; « poly- », jamais vue, n'en est pas.
    const { evenements, preferences } = contexteVu(23);
    const cours = coursLie({ [HERZ]: [POLY] });
    const contexte = { ...contexteDeTest({ cours, evenements: [...evenements] }), preferences };
    rendreDansUnCoursVivant(<Heute />, contexte);
    let descendue = false;
    while (document.querySelector('.done') === null) {
      const manquer = enonce() === 'Herz' && !descendue;
      repondre(manquer ? t.cartes_pas_su : t.cartes_su);
      if (!manquer) continue;
      descendue = true;
      cliquer('poly-');
      repondre(t.cartes_pas_su);
      cliquer(t.descente_weiter);
    }

    expect(descendue).toBe(true);
    expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
    expect(screen.getByText(formater(t.heute_portion_rest, { n: 4 }))).toBeTruthy();
  });

  it('la_question_suivante_se_retire_quand_la_notion_sue_etait_la_suivante', () => {
    // Après elle vient un mot, qui n'a pas la question d'une carte.
    const { etat } = poserHeute([HERZ, NIERE, MOT]);
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);

    expect(etat().question?.genre).toBe('mot');
    expect(document.querySelector('.card .word')?.textContent).toBeTruthy();
  });

  it('la_notion_sue_etait_la_derniere_la_seance_finit_a_la_sortie', async () => {
    const seance = { revenus: [HERZ], manques: [HERZ], faites: 1, justes: 0 };
    const { contexte, file } = poserHeute([HERZ, NIERE], { seance });
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_su);
    expect(file()).toEqual([]);
    expect(halte()).not.toBeNull();
    expect(contexte.finDeSeance).not.toHaveBeenCalled();

    cliquer(t.descente_weiter);
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    expect(screen.getByText(t.descente_bilan_1)).toBeTruthy();
    await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
  });

  it('une_ronde_neuve_repart_sans_descente', () => {
    const { etat } = poserHeute([HERZ]);
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);
    repondre(t.cartes_su);
    cliquer(t.heute_encore);

    expect(etat().descente).toBeUndefined();
  });

  it('a_minuit_une_descente_ouverte_reste_jusqu_a_sa_sortie', () => {
    const { memoire, etat } = poserHeute([HERZ, TACHY]);
    repondre(t.cartes_pas_su);
    cleanup();

    const demain = contexteDeTest({ cours: coursLie(), memoire, aujourdhui: DEMAIN });
    rendreDansLeCours(<Heute />, demain);
    expect(notions()).toEqual(['Leber', 'Niere', 'Milz']);
    cliquer(t.descente_weiter);

    expect(etat().cle.startsWith(`${DEMAIN}|`)).toBe(true);
    expect(etat().seance.faites).toBe(0);
  });

  it('un_detour_par_un_autre_onglet_retrouve_la_carte_retournee', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDeTest({ cours: coursLie(), memoire });
    contexte.preferences.cartes = { ...contexte.preferences.cartes, saisie: false };
    const posables = posablesDuCours(contexte.cours);
    const file = posables.filter(({ id }) => id === HERZ || id === TACHY);
    memoire.set('heute', {
      cle: `${AUJOURDHUI_DE_TEST}|`,
      seance: { file, revenus: [], manques: [], faites: 1, justes: 1 },
      question: questionDe(file[0], contexte.cours, contexte.hasard, contexte.etats),
      repondue: null,
    } satisfies EtatDeHeute);
    rendreDansLeCours(
      <AllerRetour>
        <Heute />
      </AllerRetour>,
      contexte,
    );
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    cliquer(t.cartes_retourner);
    fireEvent.click(screen.getByTestId('ailleurs'));
    fireEvent.click(screen.getByTestId('retour'));

    expect(screen.getByText('Paariges Organ der Harnbildung')).toBeTruthy();
  });

  it('un_cours_garde_sans_les_liens_ou_aux_liens_illisibles_ne_change_pas', () => {
    for (const cours of [coursServiDeTest(), coursLie({ [HERZ]: 'x' as never })]) {
      const { etat } = poserHeute([HERZ, TACHY], { cours });
      repondre(t.cartes_pas_su);
      expect(enonce()).toBe('tachy-');
      expect(etat().descente).toBeUndefined();
      cleanup();
    }
  });
});

describe('la descente de l’onglet des cartes', () => {
  it('les_choix_de_la_serie_se_taisent_en_descendant', () => {
    poserCartes([HERZ, NIERE]);
    repondre(t.cartes_pas_su);
    expect(screen.queryByLabelText(t.choix_chapitre)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(progression()).toBe('1 beantwortet · 2 übrig');
    cliquer(t.descente_weiter);
    expect(screen.getByLabelText(t.choix_chapitre)).toBeTruthy();
  });

  it('un_autre_chapitre_choisi_ailleurs_ferme_la_descente_avec_la_serie', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDeTest({ cours: coursLie(), memoire });
    const cartes = { ...contexte.preferences.cartes, sens: 'direct' as const, saisie: false };
    contexte.preferences = { ...contexte.preferences, cartes: { ...cartes, chapitre: CHAPITRE_1 } };
    rendreDansUnCoursVivant(<Cartes />, contexte);
    for (let rang = 0; rang < 8 && enonce() !== 'Herz'; rang++) repondre(t.cartes_su);
    repondre(t.cartes_pas_su);
    expect(halte()).not.toBeNull();
    cleanup();

    // « Lernen », dans l'aperçu, change le chapitre et ouvre l'onglet.
    const ensuite = contexteDeTest({ cours: coursLie(), memoire });
    ensuite.preferences = { ...ensuite.preferences, cartes: { ...cartes, chapitre: CHAPITRE_2 } };
    rendreDansLeCours(<Cartes />, ensuite);

    expect(halte()).toBeNull();
    expect(screen.getByRole('button', { name: t.cartes_retourner })).toBeTruthy();
  });

  it('une_saisie_fausse_ouvre_la_halte', () => {
    const contexte = contexteDeTest({ cours: coursLie() });
    contexte.preferences.cartes = { ...contexte.preferences.cartes, saisie: true };
    const file = contexte.cours.unites.filter(({ carte }) => carte === HERZ).slice(1);
    const seance: SeanceCartes = { file, faites: 0, justes: 0, deLExamen: false };
    rendreDansUnCoursVivant(<Cartes seanceImposee={seance} />, contexte);
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), { target: { value: 'x' } });
    cliquer(t.cartes_verifier);
    cliquer(t.cartes_suivante);

    expect(notions()).toEqual(['Leber', 'Niere', 'Milz']);
    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(
      `${HERZ}:inverse`,
      false,
      'saisie',
    );
  });

  it('un_detour_garde_la_descente_et_une_autre_seance_imposee_la_ferme', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDeTest({ cours: coursLie(), memoire });
    contexte.preferences.cartes = { ...contexte.preferences.cartes, saisie: false };
    const imposee = (...ids: string[]): SeanceCartes => ({
      file: contexte.cours.unites.filter(({ id }) => ids.includes(id)),
      faites: 0,
      justes: 0,
      deLExamen: true,
    });
    const premiere = imposee(HERZ);
    rendreDansLeCours(<Cartes seanceImposee={premiere} />, contexte);
    repondre(t.cartes_pas_su);
    cleanup();
    rendreDansLeCours(<Cartes seanceImposee={premiere} />, contexte);
    expect(halte()).not.toBeNull();
    cleanup();

    rendreDansLeCours(<Cartes seanceImposee={imposee(TACHY)} />, contexte);
    expect(halte()).toBeNull();
    expect(enonce()).toBe('tachy-');
  });

  it('une_serie_neuve_repart_sans_notions_revues', () => {
    poserCartes([HERZ]);
    repondre(t.cartes_pas_su);
    cliquer('Niere');
    repondre(t.cartes_su);
    cliquer(t.descente_weiter);
    repondre(t.cartes_su);
    cliquer(t.cartes_plus);
    while (document.querySelector('.done') === null) repondre(t.cartes_su);

    expect(document.querySelector('.done')?.textContent).not.toContain('vorausgesetzt');
  });
});
