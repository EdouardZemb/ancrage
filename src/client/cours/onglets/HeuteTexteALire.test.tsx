// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { texteALire } from '../../../domaine/seances/textes-a-lire.js';
import { examenDeTest, rendreDansUnCoursVivant, reponseDeTest } from '../contexte-cours.fixture.js';
import { CLE_TEXTES, type ContexteCours, etatDOngletSur } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu, finirLaSerie } from './onglets.fixture.js';

/*
 * Le texte proposé à la fin d'une série, à la place de cartes neuves (lot M32). Dix cartes vues début
 * octobre : la première série du 17 prend les dix, et dix cartes neuves sur quinze. Il en reste cinq,
 * et le second texte du cours demande deux réponses ; le premier n'a aucun terme en carte.
 */

vi.mock('../../../domaine/seances/textes-a-lire.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/seances/textes-a-lire.js')>();
  return { ...reel, texteALire: vi.fn(reel.texteALire) };
});

const t = TEXTES_COURS.de;
const TEXTE = formater(t.texte_propose, { n: 2, titre: 'Bericht 2', min: 1 });

const bouton = (nom: string) => screen.queryByRole('button', { name: nom });
const pleins = () =>
  [...document.querySelectorAll('.done button.primary')].map((plein) => plein.textContent);

/** Le contexte du test : les termes du second texte sont des cartes du cours. */
function contexteATexte(vues = 10, champs: Record<string, unknown> = {}): ContexteCours {
  const termes = ['Herz', 'Leber'].map((forme, i) => ({
    jeton: { id: `j900000${i}`, forme, sens: `Organ ${i}` },
  }));
  const modules = coursServiDeTest().modules.map((module) =>
    module.type === 'texte-annote'
      ? {
          ...module,
          textes: module.textes.map((texte, i) =>
            i === 1 ? { ...texte, segments: termes } : texte,
          ),
        }
      : module,
  );
  return contexteVu(vues, { modules, ...champs });
}

function finir(contexte: ContexteCours): ContexteCours {
  rendreDansUnCoursVivant(<Heute />, contexte);
  finirLaSerie(() => expect(bouton(t.texte_lire), 'pendant la série').toBeNull());
  return contexte;
}

afterEach(() => {
  cleanup();
  vi.mocked(texteALire).mockClear();
});

it('entre_deux_series_un_texte_se_propose_a_cote_de_la_suivante_et_s_ouvre', () => {
  const contexte = finir(contexteATexte());

  expect(screen.getByText(TEXTE)).toBeTruthy();
  // La série suivante garde le bouton plein ; la fiche attend son tour.
  expect(pleins()).toEqual([t.heute_encore]);
  expect(bouton(t.heute_vers_feuilles)).toBeNull();

  cliquer(t.texte_lire);
  expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('textes');
  expect(contexte.changerPreferences).toHaveBeenCalledExactlyOnceWith({
    ...contexte.preferences,
    textes: { indice: 1, propositionRefusee: null },
  });
});

it('pas_maintenant_retire_le_texte_et_la_fiche_reprend_sa_place', () => {
  const contexte = finir(contexteATexte());

  cliquer(t.invitation_pas_maintenant);

  expect(screen.queryByText(TEXTE)).toBeNull();
  expect(bouton(t.heute_vers_feuilles)).not.toBeNull();
  expect(contexte.aller).not.toHaveBeenCalled();
  expect(contexte.changerPreferences).toHaveBeenCalledExactlyOnceWith({
    ...contexte.preferences,
    textes: { indice: 0, propositionRefusee: '2026-10-17' },
  });
});

it('la_journee_finie_propose_le_texte_de_son_bouton_plein', () => {
  // Trois dues et quinze neuves tiennent dans une série : l'échange se fait avec les jours suivants.
  finir(contexteATexte(3));
  expect(screen.getByText(TEXTE)).toBeTruthy();
  expect(pleins()).toEqual([t.texte_lire]);
});

it('un_jour_sans_carte_neuve_ne_propose_pas_de_texte', () => {
  finir(contexteATexte(1000));
  expect(bouton(t.texte_lire)).toBeNull();
});

it('ni_un_jour_libre_ni_une_petite_journee_ne_proposent_de_texte', () => {
  finir({ ...contexteATexte(23), joursLibres: (jour) => jour === '2026-10-17' });
  expect(bouton(t.texte_lire)).toBeNull();
  cleanup();

  const memoire = new Map<string, unknown>([['heute/courte', '2026-10-17']]);
  finir({ ...contexteATexte(), useEtatDOnglet: etatDOngletSur(memoire) });
  expect(bouton(t.texte_lire)).toBeNull();
});

it('un_texte_commence_se_reprend_dans_son_onglet', () => {
  finir({ ...contexteATexte(), seanceSousCle: (cle) => cle === CLE_TEXTES });
  expect(bouton(t.texte_lire)).toBeNull();
});

it('l_examen_blanc_passe_avant_le_texte', () => {
  const contexte = contexteATexte();
  contexte.evenements = [examenDeTest(900, 5, '2026-09-10'), ...contexte.evenements];
  finir(contexte);
  expect(bouton(t.invitation_vers_examen)).not.toBeNull();
  expect(bouton(t.texte_lire)).toBeNull();
});

it('un_texte_lu_ce_matin_raccourcit_les_cartes_neuves_de_la_journee', () => {
  const contexte = contexteATexte();
  const lu = reponseDeTest(950, 't1000002', true, '2026-10-17');
  contexte.evenements = [...contexte.evenements, lu];
  finir(contexte);
  // Cinq cartes neuves de reste, moins la part du jour : une des deux réponses du texte.
  expect(screen.getByText(new RegExp(formater(t.heute_reste_neues, { n: 4 })))).toBeTruthy();
});

it('le_choix_du_texte_ne_se_calcule_que_la_serie_finie', () => {
  rendreDansUnCoursVivant(<Heute />, contexteATexte());
  finirLaSerie(() => expect(texteALire, 'pendant la série').not.toHaveBeenCalled());
  expect(texteALire).toHaveBeenCalled();
});

it('un_planning_ne_change_pas_la_regle', () => {
  const planning = {
    etapes: [{ titre: 'Woche 1', seance: '2026-10-10', modules: [CHAPITRE_1], genre: 'cours' }],
  };
  finir(contexteATexte(3, { planning }));
  expect(bouton(t.texte_lire)).not.toBeNull();
});
