// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { etapesDuJour } from '../../../domaine/seances/etapes-du-jour.js';
import {
  AUJOURDHUI_DE_TEST,
  rendreDansLeCours,
  rendreDansUnCoursNavigable,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import {
  boutons,
  choisir,
  cliquer,
  contexteVu,
  finirLaSerie,
  texteDe,
  toutVuHier,
} from './onglets.fixture.js';
import { Textes } from './Textes.js';

/*
 * Les étapes de la journée dans « Heute » (lot LG5) : les cartes faites, la règle de la semaine, le
 * dialogue, puis une chose à dire. Le cours de test, dit d'anglais, dont la semaine s'est ouverte le 12
 * octobre ; tout y a été vu la veille. Données factices, écrites à la main (invariant 7).
 */

vi.mock('../../../domaine/seances/etapes-du-jour.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/seances/etapes-du-jour.js')>();
  return { ...reel, etapesDuJour: vi.fn(reel.etapesDuJour) };
});

afterEach(() => {
  cleanup();
  vi.mocked(etapesDuJour).mockClear();
});

const t = TEXTES_COURS.de;
const EXPLICATION = 'Drei Artikel: der, die, das.';
const REGLE = formater(t.etape_regle_proposee, { n: 3, min: 1 });
const PARLER = formater(t.etape_parler_proposee, { min: 2 });
const QUESTION = 'Wozu dient die Leber?';

/** Le cours : une règle expliquée, deux dialogues, une question ouverte. */
function champs(langueApprise: string | undefined = 'en'): Record<string, unknown> {
  const servi = coursServiDeTest();
  const modules = servi.modules.map((module): ModuleServi => {
    if (module.type === 'exercices') {
      const [artikel, ...autres] = module.familles;
      return {
        ...module,
        familles: [{ ...artikel, etape: 'ex000001', regle: EXPLICATION }, ...autres],
      };
    }
    if (module.type !== 'texte-annote') return module;
    return { ...module, textes: module.textes.map((texte) => ({ ...texte, aEcouter: true })) };
  });
  const etape = {
    titre: 'Woche 1',
    seance: '2026-10-12',
    genre: 'cours',
    modules: ['ex000001', 'fe000001', 'te000001'],
  };
  return {
    modules,
    leitner: { intervalles: [0, 3, 6, 9, 12, 15], nouvellesParSeance: 15 },
    planning: { etapes: [etape] },
    ...(langueApprise === undefined ? {} : { langueApprise }),
  };
}

function journee(temps: number | null = null, evenements: Evenement[] = []): ContexteCours {
  const contexte = toutVuHier(false, champs());
  contexte.evenements = [...contexte.evenements, ...evenements];
  return avecTemps(contexte, temps);
}

function avecTemps(contexte: ContexteCours, temps: number | null): ContexteCours {
  const { preferences } = contexte;
  contexte.preferences = { ...preferences, rythme: { ...preferences.rythme, temps } };
  return contexte;
}

const bouton = (nom: string) => screen.queryByRole('button', { name: nom });
const pleins = () =>
  [...document.querySelectorAll('.done button.primary')].map((plein) => plein.textContent);
const dites = (contexte: ContexteCours) =>
  vi.mocked(contexte.enregistrer).mock.calls.map(([id, juste]) => [id, juste]);

/** Répond à la question d'articles posée, juste ou non, puis passe à la suite. */
function repondre(reponse: string) {
  choisir(reponse);
  cliquer(t.suivante);
}

it('sur_l_ecran_vide_la_regle_se_propose_s_explique_puis_s_exerce', () => {
  const contexte = journee();
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(screen.getByText(REGLE)).toBeTruthy();
  expect(pleins()).toEqual([t.etape_regle_ouvrir]);
  // La suite d'avant attend son tour.
  expect(bouton(t.heute_vers_apercu)).toBeNull();
  expect(screen.getByText(t.rythme_temps_a_remplir)).toBeTruthy();

  cliquer(t.etape_regle_ouvrir);
  expect(screen.getByText(EXPLICATION)).toBeTruthy();
  expect(boutons()).toEqual([]);
  cliquer(t.etape_regle_lue);
  expect(screen.queryByText(EXPLICATION)).toBeNull();

  // Une faute revient une fois, à la fin.
  repondre('die');
  repondre('die');
  repondre('das');
  expect(screen.getByText(/___ Musterus/)).toBeTruthy();
  repondre('das');

  expect(dites(contexte)).toEqual([
    ['e1000001', false],
    ['e1000002', true],
    ['e1000003', true],
    ['e1000001', false],
  ]);
  expect(contexte.finDeSeance).toHaveBeenCalledTimes(0);
});

it('la_regle_juste_laisse_la_place_au_dialogue_et_synchronise', async () => {
  const contexte = journee();
  rendreDansUnCoursVivant(<Heute />, contexte);
  cliquer(t.etape_regle_ouvrir);
  cliquer(t.etape_regle_lue);
  for (const article of ['der', 'die', 'das']) repondre(article);

  expect(screen.queryByText(REGLE)).toBeNull();
  expect(bouton(t.etape_dialogue_ouvrir)).toBeTruthy();
  await vi.waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledOnce());
});

it('quittee_au_milieu_la_regle_reprend_a_la_question_suivante', () => {
  const contexte = journee(null, [reponseDeTest(900, 'e1000001', true, AUJOURDHUI_DE_TEST)]);
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(screen.getByText(formater(t.etape_regle_proposee, { n: 2, min: 1 }))).toBeTruthy();
  cliquer(t.etape_regle_ouvrir);
  cliquer(t.etape_regle_lue);
  expect(screen.getByText(/___ Probela/)).toBeTruthy();
  repondre('die');
  cliquer(t.heute_pretest_zurueck);
  expect(screen.getByText(formater(t.etape_regle_proposee, { n: 1, min: 1 }))).toBeTruthy();
});

it('passer_mene_a_la_suivante_et_arreter_finit_la_journee', () => {
  const contexte = journee();
  rendreDansUnCoursVivant(<Heute />, contexte);
  cliquer(t.etape_passer);
  expect(bouton(t.etape_dialogue_ouvrir)).toBeTruthy();
  cliquer(t.etape_passer);
  expect(screen.getByText(PARLER)).toBeTruthy();
  expect(contexte.changerPreferences).toHaveBeenLastCalledWith(
    expect.objectContaining({
      journee: { jour: AUJOURDHUI_DE_TEST, passees: ['regle', 'dialogue'], arretee: false },
    }),
  );
  cliquer(t.heute_arreter);
  expect(screen.queryByText(PARLER)).toBeNull();
  expect(bouton(t.heute_vers_apercu)).toBeTruthy();
});

it('un_arret_d_hier_ne_vaut_plus', () => {
  const contexte = journee();
  contexte.preferences = {
    ...contexte.preferences,
    journee: { jour: '2026-10-16', passees: ['regle'], arretee: true },
  };
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(screen.getByText(REGLE)).toBeTruthy();
});

it('le_dialogue_s_ouvre_dans_son_onglet_et_son_bilan_ramene_a_la_journee', () => {
  const contexte = journee();
  contexte.preferences = {
    ...contexte.preferences,
    textes: { indice: 1, propositionRefusee: null },
    journee: { jour: AUJOURDHUI_DE_TEST, passees: ['regle'], arretee: false },
  };
  rendreDansUnCoursNavigable(
    { heute: () => <Heute />, textes: () => <Textes /> },
    'heute',
    contexte,
  );
  cliquer(t.etape_dialogue_ouvrir);
  expect(screen.getByRole('heading', { name: 'Bericht 1' })).toBeTruthy();
  for (let i = 0; i < 9 && boutons().length > 0; i++) choisir(texteDe(boutons()[0]));
  expect(bouton(t.textes_naechster)).toBeNull();
  cliquer(t.heute_pretest_zurueck);
  // Lu aujourd'hui, réussi ou non, il ne se propose plus.
  expect(screen.getByText(PARLER)).toBeTruthy();
});

it('un_texte_commence_se_reprend_au_lieu_d_etre_efface', () => {
  const contexte = journee();
  contexte.preferences = {
    ...contexte.preferences,
    textes: { indice: 1, propositionRefusee: null },
    journee: { jour: AUJOURDHUI_DE_TEST, passees: ['regle'], arretee: false },
  };
  const { aller } = rendreDansUnCoursNavigable(
    { heute: () => <Heute />, textes: () => <Textes /> },
    'textes',
    contexte,
  );
  choisir(texteDe(boutons()[0]));
  aller('heute');
  cliquer(t.etape_dialogue_ouvrir);
  expect(screen.getByRole('heading', { name: 'Bericht 2' })).toBeTruthy();
  choisir(texteDe(boutons()[0]));
  expect(bouton(t.heute_pretest_zurueck)).toBeTruthy();
});

it('la_chose_a_dire_montre_le_modele_et_la_personne_se_juge', () => {
  const contexte = journee();
  contexte.preferences = {
    ...contexte.preferences,
    journee: { jour: AUJOURDHUI_DE_TEST, passees: ['regle', 'dialogue'], arretee: false },
  };
  rendreDansUnCoursVivant(<Heute />, contexte);
  cliquer(t.etape_parler_ouvrir);
  expect(screen.getByText(QUESTION)).toBeTruthy();
  expect(bouton(t.etape_parler_dire)).toBeTruthy();
  expect(bouton(t.cartes_su)).toBeNull();
  cliquer(t.feuilles_zeigen);
  expect(screen.getByText('Sie verarbeitet Nährstoffe.')).toBeTruthy();
  cliquer(t.cartes_su);
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('fb000013', true, 'montree');
  expect(screen.queryByText(PARLER)).toBeNull();
  // Les étapes faites, la suite d'une fin de séance a son tour : ici le plan, sans fiche à remplir.
  expect(screen.getByText(t.heute_fertig)).toBeTruthy();
  expect(pleins()).toEqual([t.heute_vers_plan]);
});

it('le_temps_choisi_borne_les_etapes_et_dit_quand_il_reste_du_temps_sans_rien', () => {
  const faites = ['e1000001', 'e1000002', 'e1000003', 'fb000013', 't1000001'].map((id, i) =>
    reponseDeTest(900 + i, id, true, AUJOURDHUI_DE_TEST),
  );
  rendreDansUnCoursVivant(<Heute />, journee(30, faites));
  expect(document.body.textContent).toMatch(/Du hast noch etwa 2\d Min\./);
  cleanup();
  // Sans temps choisi, rien ne se promet.
  rendreDansUnCoursVivant(<Heute />, journee(null, faites));
  expect(document.body.textContent).not.toContain('Du hast noch');
  cleanup();
  // Cent vingt réponses de huit secondes dépassent quinze minutes : aucune étape n'y tient plus.
  const passees = Array.from({ length: 120 }, (_, i) =>
    reponseDeTest(900 + i, `x${i}`, true, AUJOURDHUI_DE_TEST),
  );
  rendreDansUnCoursVivant(<Heute />, journee(15, passees));
  expect(bouton(t.etape_regle_ouvrir)).toBeNull();
  cleanup();
  rendreDansUnCoursVivant(<Heute />, journee(30, passees));
  expect(bouton(t.etape_regle_ouvrir)).toBeTruthy();
});

it('avant_la_premiere_reponse_l_ecran_annonce_la_suite_et_la_duree', () => {
  const noms = [t.etape_regle, t.etape_dialogue, t.etape_parler].join(', ');
  const neuve = (temps: number | null) =>
    avecTemps(contexteVu(0, { ...champs(), leitner: coursServiDeTest().leitner }), temps);
  rendreDansUnCoursVivant(<Heute />, neuve(30));
  expect(document.body.textContent).toContain(formater(t.etapes_annonce, { etapes: noms }));
  expect(document.body.textContent).toMatch(/Alles zusammen etwa \d+ Min\./);
  cleanup();
  rendreDansUnCoursVivant(<Heute />, neuve(null));
  expect(document.body.textContent).toContain(formater(t.etapes_annonce, { etapes: noms }));
  expect(document.body.textContent).not.toContain('Alles zusammen');
});

it('aucune_etape_ne_se_calcule_pendant_une_serie_ni_dans_un_autre_cours', () => {
  const contexte = contexteVu(3, champs());
  rendreDansUnCoursVivant(<Heute />, contexte);
  const avant = vi.mocked(etapesDuJour).mock.calls.length;
  let premiere = true;
  finirLaSerie(() => {
    if (!premiere) {
      expect(etapesDuJour, 'pendant la série').toHaveBeenCalledTimes(avant);
    }
    premiere = false;
  });
  cleanup();
  vi.mocked(etapesDuJour).mockClear();

  const { langueApprise: _langue, ...autre } = champs();
  rendreDansUnCoursVivant(<Heute />, toutVuHier(false, autre));
  expect(etapesDuJour).not.toHaveBeenCalled();
  expect(screen.getByText(t.rythme_temps)).toBeTruthy();
  expect(bouton(t.heute_vers_apercu)).toBeTruthy();
});

it('un_jour_libre_et_une_petite_journee_n_en_proposent_pas', () => {
  const libre = journee();
  libre.joursLibres = (jour) => jour === AUJOURDHUI_DE_TEST;
  rendreDansUnCoursVivant(<Heute />, libre);
  expect(bouton(t.etape_regle_ouvrir)).toBeNull();
  cleanup();
  rendreDansUnCoursVivant(<Heute />, toutVuHier(true, champs()));
  expect(bouton(t.etape_regle_ouvrir)).toBeNull();
});

it('une_etape_restee_ouverte_la_nuit_se_ferme_une_fois_son_verdict_lu', () => {
  const contexte = journee();
  const DEMAIN = '2026-10-18';
  const vue = rendreDansLeCours(<Heute />, contexte);
  const demain = () =>
    vue.rerender(
      <ContexteDuCours.Provider value={{ ...contexte, aujourdhui: DEMAIN }}>
        <Heute />
      </ContexteDuCours.Provider>,
    );
  cliquer(t.etape_regle_ouvrir);
  cliquer(t.etape_regle_lue);
  choisir('der');
  demain();
  expect(screen.getByText(t.verdict_juste)).toBeTruthy();
  cliquer(t.suivante);
  expect(screen.queryByText(/___ Probela/)).toBeNull();
  expect(document.body.textContent).not.toContain('Regel der Woche ·');
});
