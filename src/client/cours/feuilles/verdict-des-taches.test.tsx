// @vitest-environment happy-dom
/* Ce qu'un lecteur d'écran entend d'une réponse dans une fiche (L1-D8), genre par genre. */
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { Tache } from '../../../domaine/contenu/modele.js';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import {
  contexteDeTest,
  FICHES_RENDUES,
  rendreDansUnCoursVivant,
} from '../contexte-cours.fixture.js';
import { Feuilles } from '../onglets/Feuilles.js';
import { choisirDans, cliquer, descriptionDe } from '../onglets/onglets.fixture.js';
import { idDuVerdict } from '../questions/Verdict.js';
import { TEXTES_COURS } from '../textes-cours.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;

/* Données factices, écrites à la main (invariant 7). */

/** Ouvre une fiche d'une seule tâche, la plus récente du cours. */
function ouvrir(tache: Tache): void {
  const fiche: ModuleServiDe<'feuille'> = {
    type: 'feuille',
    id: 'fe000009',
    numero: 9,
    titre: 'Unit 9 – Übungsblatt',
    parties: [{ titre: 'Teil A', taches: [tache] }],
  };
  const servi = coursServiDeTest();
  const cours = { ...servi, modules: [...servi.modules, fiche] };
  rendreDansUnCoursVivant(<Feuilles />, contexteDeTest({ cours, saisies: FICHES_RENDUES }));
  fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_bearbeiten })[0]);
}

const zone = (element: string) => document.getElementById(idDuVerdict(element));
const suite = () => descriptionDe(screen.getByRole('button', { name: t.suivante }));
const caches = (racine: string) =>
  Array.from(document.querySelectorAll(`${racine} .hors-ecran`), (x) => x.textContent?.trim());

describe('le verdict des tâches', () => {
  it('qcm_chaque_question_annonce_et_la_derniere_decrit_la_suite', () => {
    const question = (id: string, texte: string, reponse: string) => ({
      id,
      question: texte,
      reponse,
      distracteurs: ['ganz', 'klein', 'oben'],
      statut: 'source' as const,
    });
    ouvrir({
      id: 'fa000091',
      genre: 'qcm',
      consigne: 'Wählen Sie.',
      questions: [question('fb000091', 'hemi-?', 'halb'), question('fb000092', 'poly-?', 'viel')],
    });
    const premiere = zone('fb000091');
    expect(premiere?.getAttribute('role')).toBe('status');
    expect(premiere?.textContent).toBe('');
    choisirDans('hemi-?', 'klein');
    expect(zone('fb000091')).toBe(premiere);
    expect(premiere?.textContent).toBe('Leider falsch. Richtige Antwort: halb');
    expect(zone('fb000092')?.textContent).toBe('');
    // « Weiter » est offert sans être mis en avant : la tâche n'est pas finie.
    expect(screen.getByRole('button', { name: t.suivante }).className).toBe('ghost');
    choisirDans('poly-?', 'viel');
    expect(suite()).toBe('Richtig! 1 von 2 richtig');
  });

  it('vrai_faux_annonce_le_verdict_et_la_correction', () => {
    ouvrir({
      id: 'fa000092',
      genre: 'vrai-faux',
      consigne: 'Richtig oder falsch?',
      affirmations: [
        {
          id: 'fb000093',
          affirmation: 'Der Murmelkrat fliegt.',
          vrai: false,
          correction: 'Er brummt nur.',
          statut: 'source',
        },
      ],
    });
    expect(zone('fb000093')?.textContent).toBe('');
    choisirDans('Der Murmelkrat fliegt.', t.feuille_richtig);
    expect(suite()).toBe('Leider falsch. Richtige Antwort: Falsch Er brummt nur. 0 von 1 richtig');
    expect(document.querySelectorAll('.correction')).toHaveLength(1);
  });

  it('vrai_faux_un_falsch_a_raison_ne_se_contredit_pas', () => {
    ouvrir({
      id: 'fa000098',
      genre: 'vrai-faux',
      consigne: 'Richtig oder falsch?',
      affirmations: [
        {
          id: 'fb00009d',
          affirmation: 'Der Murmelkrat schwimmt.',
          vrai: false,
          statut: 'source',
        },
      ],
    });
    choisirDans('Der Murmelkrat schwimmt.', t.feuille_falsch);
    expect(suite()).toBe('Richtig! 1 von 1 richtig');
  });

  it('orthographe_annonce_les_deux_graphies', () => {
    ouvrir({
      id: 'fa000093',
      genre: 'orthographe',
      consigne: 'Verbessern Sie.',
      mots: [
        { id: 'fb000094', fautif: 'rueebli', reponse: 'Rüebli', statut: 'source' },
        { id: 'fb000095', fautif: 'gruenwurm', reponse: 'Grünwurm', statut: 'source' },
      ],
    });
    const premiere = zone('fb000094');
    expect(premiere?.getAttribute('role')).toBe('status');
    expect(premiere?.textContent).toBe('');
    const repondre = (fautif: string, saisie: string) => {
      const champ = screen.getByLabelText(fautif);
      fireEvent.input(champ, { target: { value: saisie } });
      fireEvent.submit(champ.closest('form') as HTMLFormElement);
    };
    repondre('rueebli', 'rüebli');
    expect(zone('fb000094')).toBe(premiere);
    expect(premiere?.textContent).toBe(
      'Leider falsch. Deine Antwort: rüebliRichtige Antwort: Rüebli',
    );
    repondre('gruenwurm', 'Grünwurm');
    expect(zone('fb000095')?.textContent).toBe('Richtig! Grünwurm');
  });

  it('trous_chaque_phrase_porte_son_verdict_et_la_suite_dit_le_compte', () => {
    const phrase = (id: string, texte: string, reponse: string) => ({
      id,
      texte,
      reponses: [reponse],
      statut: 'source' as const,
    });
    ouvrir({
      id: 'fa000094',
      genre: 'trous',
      consigne: 'Ergänzen Sie.',
      liste: ['Herz', 'Milz'],
      phrases: [
        phrase('fb000096', 'Das ___ pumpt.', 'Herz'),
        phrase('fb000097', 'Die ___ ruht.', 'Milz'),
      ],
    });
    cliquer('Herz');
    cliquer('Herz');
    expect(caches('.phrase')).toEqual([]);
    cliquer(t.pruefen);
    expect(caches('.phrase')).toEqual(['Richtig!', 'Leider falsch. Richtige Antwort:']);
    expect(document.querySelector('.phrase .correction')?.textContent).toBe('Milz');
    expect(suite()).toBe('1 von 2 richtig');
  });

  it('a_glisser_chaque_case_porte_son_verdict_et_la_suite_dit_le_compte', () => {
    ouvrir({
      id: 'fa000095',
      genre: 'classement',
      consigne: 'Ordnen Sie zu.',
      categories: ['Tier', 'Pflanze', 'Stein'],
      elements: [
        { id: 'fb000098', terme: 'Grunwurm', categorie: 'Tier', statut: 'source' },
        { id: 'fb000099', terme: 'Kresse', categorie: 'Pflanze', statut: 'source' },
        { id: 'fb00009a', terme: 'Moos', categorie: 'Pflanze', statut: 'source' },
      ],
    });
    for (const [terme, cible] of [
      ['Grunwurm', 'Tier'],
      ['Kresse', 'Pflanze'],
      ['Moos', 'Stein'],
    ]) {
      cliquer(terme);
      cliquer(cible);
    }
    cliquer(t.pruefen);
    // « Stein » n'attendait rien : il n'a pas de bonne réponse à nommer.
    expect(caches('.zone')).toEqual([
      'Richtig!',
      'Leider falsch. Richtige Antwort:',
      'Leider falsch.',
    ]);
    expect(suite()).toBe('2 von 3 richtig');
  });

  it('ouverte_la_reponse_modele_est_annoncee_quand_elle_parait', () => {
    ouvrir({
      id: 'fa000096',
      genre: 'ouverte',
      consigne: 'Antworten Sie.',
      questions: [
        { id: 'fb00009b', question: 'Was tut er?', reponse: 'Er brummt.', statut: 'source' },
      ],
    });
    const annonce = screen.getByRole('status');
    expect(annonce.textContent).toBe('');
    cliquer(t.feuilles_zeigen);
    expect(screen.getByRole('status')).toBe(annonce);
    expect(annonce.textContent).toBe('Er brummt.');
    cliquer(t.cartes_su);
    expect(suite()).toBe('1 von 1 richtig');
  });

  it('au_bilan_le_retour_est_decrit_par_le_compte', () => {
    ouvrir({
      id: 'fa000097',
      genre: 'ouverte',
      consigne: 'Antworten Sie.',
      questions: [
        { id: 'fb00009c', question: 'Was tut er?', reponse: 'Er brummt.', statut: 'source' },
      ],
    });
    cliquer(t.feuilles_zeigen);
    cliquer(t.cartes_pas_su);
    cliquer(t.suivante);
    const retour = screen.getByRole('button', { name: t.feuilles_zurueck });
    expect(descriptionDe(retour)).toBe('0 von 1 richtig');
  });
});
