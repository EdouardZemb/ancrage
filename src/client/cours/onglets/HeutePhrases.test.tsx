// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { phrasesDansLOrdre } from '../../../domaine/phrases/composer.js';
import {
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { boutons, choisir, cliquer, toutVuHier } from './onglets.fixture.js';

/*
 * Les phrases d'une règle composée dans « Heute » (lot LG6) : une révision, puis le bilan d'une faute qui
 * revient. Le cours de test, dit d'allemand ; tout y a été vu la veille. Données factices (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const REGLE = 'Nach «mit» steht der Dativ.';
const EXPLICATION = 'Spaten ist männlich: dem.';
const HIER = '2026-10-16';
const COMPOSE = {
  id: 'gr000001',
  invite: 'Ich grabe mit ___ Spaten {n}.',
  reponse: 'dem',
  options: ['dem', 'der', 'den'],
  places: [
    { nom: 'n', mots: Array.from({ length: 30 }, (_, n) => ({ champs: { texte: `${n}` } })) },
  ],
  fautes: [
    { code: 'genre', nom: 'das falsche Geschlecht', reponses: ['der'], explication: EXPLICATION },
  ],
};
/** Composées dans les tests, pas au chargement : leurs mutants en deviendraient statiques. */
const ordre = () => phrasesDansLOrdre(COMPOSE).map(({ invite }) => invite);

function journee(evenements: Evenement[] = [], aTaper = false): ContexteCours {
  const servi = coursServiDeTest();
  const { options: _options, ...tapee } = COMPOSE;
  const modules = servi.modules.map((module): ModuleServi => {
    if (module.type !== 'exercices') return module;
    const [artikel, ...autres] = module.familles;
    const famille = { ...artikel, regle: REGLE, compose: aTaper ? tapee : COMPOSE };
    return { ...module, familles: [famille, ...autres] };
  });
  const etape = { titre: 'Woche 1', seance: '2026-10-12', genre: 'cours', modules: ['ex000001'] };
  const contexte = toutVuHier(false, {
    modules,
    leitner: { intervalles: [0, 3, 6, 9, 12, 15], nouvellesParSeance: 15 },
    planning: { etapes: [etape] },
    langueApprise: 'de',
  });
  const exercices = ['e1000001', 'e1000002', 'e1000003'].map((id, n) =>
    reponseDeTest(800 + n, id, true, HIER),
  );
  contexte.evenements = [...contexte.evenements, ...exercices, ...evenements];
  return contexte;
}

const ratees = (jour: string, combien: number) =>
  Array.from({ length: combien }, (_, n) => ({
    ...reponseDeTest(900 + n, COMPOSE.id, false, jour),
    resultat: { juste: false, mode: 'choix', faute: 'genre' },
  })) as Evenement[];
const reste = (faites: number, restantes: number) =>
  formater(t.etape_phrases_reste, { regle: 'Artikel', faites, restantes });

it('une_regle_apprise_revient_avec_cinq_phrases_neuves_et_nomme_la_faute', async () => {
  const contexte = journee();
  rendreDansUnCoursVivant(<Heute />, contexte);
  expect(
    screen.getByText(formater(t.etape_revision_proposee, { regle: 'Artikel', n: 5, min: 1 })),
  ).toBeTruthy();
  cliquer(t.etape_revision_ouvrir);
  expect(screen.getByText(ordre()[0])).toBeTruthy();
  expect(screen.getByText(reste(0, 5))).toBeTruthy();
  // La règle ne se lit qu'avec le verdict.
  expect(screen.queryByText(REGLE)).toBeNull();
  choisir('der');
  expect(screen.getByText(EXPLICATION)).toBeTruthy();
  expect(screen.queryByText(REGLE)).toBeNull();
  cliquer(t.suivante);
  // Une faute imprévue montre la règle, comme une bonne réponse.
  choisir('den');
  expect(screen.getByText(REGLE)).toBeTruthy();
  cliquer(t.suivante);
  for (const invite of ordre().slice(2, 5)) {
    expect(screen.getByText(invite)).toBeTruthy();
    choisir('dem');
    expect(screen.getByText(REGLE)).toBeTruthy();
    cliquer(t.suivante);
  }
  expect(vi.mocked(contexte.enregistrer).mock.calls).toEqual([
    ['gr000001', false, 'choix', undefined, undefined, 'genre'],
    ['gr000001', false, 'choix'],
    ['gr000001', true, 'choix'],
    ['gr000001', true, 'choix'],
    ['gr000001', true, 'choix'],
  ]);
  expect(screen.queryByRole('button', { name: t.etape_revision_ouvrir })).toBeNull();
  await vi.waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledOnce());
});

it('quittee_au_milieu_la_revision_reprend_a_la_phrase_suivante', () => {
  rendreDansUnCoursVivant(<Heute />, journee());
  cliquer(t.etape_revision_ouvrir);
  choisir('dem');
  cliquer(t.heute_pretest_zurueck);
  cliquer(t.etape_revision_ouvrir);
  expect(screen.getByText(ordre()[1])).toBeTruthy();
  expect(screen.getByText(reste(0, 4))).toBeTruthy();
});

it('sans_options_la_reponse_se_tape', () => {
  const contexte = journee([], true);
  rendreDansUnCoursVivant(<Heute />, contexte);
  cliquer(t.etape_revision_ouvrir);
  expect(boutons()).toEqual([]);
  const champ = screen.getByRole('textbox');
  fireEvent.input(champ, { target: { value: 'der' } });
  cliquer(t.cartes_verifier);
  expect(screen.getByText(EXPLICATION)).toBeTruthy();
  expect(vi.mocked(contexte.enregistrer).mock.calls[0]?.slice(0, 3)).toEqual([
    'gr000001',
    false,
    'saisie',
  ]);
});

it('une_faute_qui_revient_se_nomme_puis_se_travaille_en_dix_phrases', () => {
  rendreDansUnCoursVivant(<Heute />, journee(ratees(HIER, 5)));
  expect(
    screen.getByText(
      formater(t.etape_bilan_proposee, { faute: 'das falsche Geschlecht', n: 10, min: 1 }),
    ),
  ).toBeTruthy();
  cliquer(t.etape_bilan_ouvrir);
  expect(screen.getByText('das falsche Geschlecht')).toBeTruthy();
  expect(screen.getByText(REGLE)).toBeTruthy();
  expect(boutons()).toEqual([]);
  cliquer(t.etape_regle_lue);
  expect(screen.getByText(ordre()[5])).toBeTruthy();
  expect(screen.getByText(reste(0, 10))).toBeTruthy();
});

it('passer_laisse_les_regles_a_reviser_pour_la_journee', () => {
  rendreDansUnCoursVivant(<Heute />, journee());
  cliquer(t.etape_passer);
  expect(screen.queryByRole('button', { name: t.etape_revision_ouvrir })).toBeNull();
});

it('une_revision_restee_ouverte_la_nuit_se_ferme_une_fois_son_verdict_lu', () => {
  const contexte = journee();
  const vue = rendreDansLeCours(<Heute />, contexte);
  cliquer(t.etape_revision_ouvrir);
  choisir('dem');
  vue.rerender(
    <ContexteDuCours.Provider value={{ ...contexte, aujourdhui: '2026-10-18' }}>
      <Heute />
    </ContexteDuCours.Provider>,
  );
  expect(screen.getByText(t.verdict_juste)).toBeTruthy();
  cliquer(t.suivante);
  expect(screen.queryByText(ordre()[1])).toBeNull();
});
