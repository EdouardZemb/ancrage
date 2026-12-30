// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import {
  AUJOURDHUI_DE_TEST,
  contexteDeTest,
  rendreDansLeCours,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Cartes } from './Cartes.js';
import { type EtatDeHeute, Heute } from './Heute.js';
import { cliquer, progression } from './onglets.fixture.js';

/*
 * Ce que la personne fait sur un autre appareil pendant une série (H3). Le journal qui change entre deux
 * affichages joue la synchronisation. Données factices, écrites à la main (invariant 7).
 */

afterEach(cleanup);

const t = TEXTES_COURS.de;
const LA_BAS = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const DUES = ['c1000001', 'c1000002', 'c1000003', 'c1000004'];
const HIER = DUES.map((unite, n) => reponseDeTest(n, unite, false, '2026-10-10'));

const ici = (n: number, unite: string, juste = true) =>
  reponseDeTest(n, unite, juste, AUJOURDHUI_DE_TEST);
const laBas = (n: number, unite: string, juste = true): Evenement => ({
  ...ici(n, unite, juste),
  appareil: LA_BAS,
});

/** Une série qui vit d'un affichage à l'autre, sans carte neuve : quatre cartes dues. */
function serie(cle: 'heute' | 'cartes') {
  const memoire = new Map<string, unknown>();
  const file = () =>
    (memoire.get(cle) as { seance: { file: { id: string }[] } }).seance.file.map(({ id }) => id);
  const contexte = (journal: Evenement[], autre: Partial<ContexteCours> = {}) => {
    const neuf = contexteDeTest({ evenements: [...HIER, ...journal], memoire });
    const { cartes, rythme } = neuf.preferences;
    const preferences = {
      ...neuf.preferences,
      cartes: { ...cartes, sens: 'direct' as const, saisie: false },
      rythme: { ...rythme, temps: 0 },
    };
    return { ...neuf, preferences, ...autre };
  };
  const afficher = (journal: Evenement[] = [], autre: Partial<ContexteCours> = {}) => {
    cleanup();
    rendreDansLeCours(cle === 'heute' ? <Heute /> : <Cartes />, contexte(journal, autre));
  };
  return { memoire, file, afficher, etat: () => memoire.get('heute') as EtatDeHeute };
}

const savoir = () => {
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
};

describe.each(['heute', 'cartes'] as const)('une_serie_de_%s', (cle) => {
  it('retire_les_suivantes_faites_ailleurs_et_garde_la_carte_a_l_ecran', () => {
    const { file, afficher } = serie(cle);
    afficher();
    const [premiere = '', deuxieme = '', troisieme = '', quatrieme = ''] = file();
    savoir();
    expect(file()).toEqual([deuxieme, troisieme, quatrieme, ...file().slice(3)]);
    cliquer(t.cartes_retourner);

    // La carte à l'écran et la suivante sont sues là-bas ; la dernière y est manquée, donc encore due.
    const arrivees = [laBas(20, deuxieme), laBas(21, troisieme), laBas(22, quatrieme, false)];
    afficher([ici(10, premiere), ...arrivees]);

    expect(file().slice(0, 2)).toEqual([deuxieme, quatrieme]);
    expect(file()).not.toContain(troisieme);
    // Elle est toujours retournée, prête à être jugée.
    cliquer(t.cartes_su);
    expect(file()[0]).toBe(quatrieme);
  });

  it('ne_suit_pas_une_reponse_du_meme_appareil', () => {
    const { file, afficher } = serie(cle);
    afficher();
    savoir();
    const avant = file();
    afficher([ici(10, avant[1] ?? '')]);
    expect(file()).toEqual(avant);
  });

  it('une_annulation_ne_ramene_pas_une_carte_faite_ailleurs', () => {
    const { file, afficher, memoire } = serie(cle);
    afficher();
    const [premiere = '', , troisieme = ''] = file();
    savoir();
    const { annulable } = memoire.get(cle) as { annulable: { avant: unknown } };
    // L'état d'avant la réponse revient, avec sa file entière.
    memoire.set(cle, { ...(annulable.avant as object), ...(cle === 'heute' && { revenue: true }) });
    afficher([laBas(20, troisieme)]);
    expect(file()[0]).toBe(premiere);
    expect(file()).not.toContain(troisieme);
  });
});

describe('heute', () => {
  it('le_compte_du_jour_inclut_l_autre_appareil_sans_compter_deux_fois_celui_ci', () => {
    const { file, afficher, etat } = serie('heute');
    afficher([laBas(15, 'w0000001')]);
    expect(progression()).toContain(formater(t.heute_progression, { faites: 1, restantes: 4 }));
    const [premiere = '', , troisieme = ''] = file();
    savoir();
    afficher([laBas(15, 'w0000001'), ici(10, premiere), laBas(20, troisieme)]);
    expect(progression()).toContain(formater(t.heute_progression, { faites: 3, restantes: 2 }));
    // Le bilan, lui, reste celui de la série.
    expect(etat().seance.faites).toBe(1);
  });

  it('une_serie_que_l_autre_appareil_a_videe_finit_par_l_ecran_de_fin', () => {
    const { file, afficher } = serie('heute');
    afficher();
    const [premiere = '', ...autres] = file();
    savoir();
    const arrivees = autres.map((unite, n) => laBas(20 + n, unite));
    afficher([ici(10, premiere), ...arrivees]);
    expect(file()).toEqual([autres[0]]);
    savoir();
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    expect(screen.getByText(/2 von 2 auf Anhieb richtig/)).toBeTruthy();
  });

  it('un_texte_tape_reste_quand_une_suivante_est_faite_ailleurs', () => {
    const { file, afficher, memoire } = serie('heute');
    afficher();
    savoir();
    const [tete = '', suivante = ''] = file();
    const question = (memoire.get('heute') as EtatDeHeute).question;
    afficher([laBas(20, suivante), laBas(21, tete)]);
    // La même question, le même objet : le champ de la carte n'est pas remonté.
    expect((memoire.get('heute') as EtatDeHeute).question).toBe(question);
  });

  it('une_carte_neuve_apprise_ailleurs_n_est_pas_une_decouverte_d_ici', () => {
    const { memoire, afficher, etat } = serie('heute');
    const { preferences } = contexteDeTest();
    afficher([], { preferences });
    const neuves = etat().neuves ?? [];
    expect(neuves.length).toBeGreaterThan(1);
    memoire.set('heute', { ...etat(), revenue: true });
    const apprise = neuves.at(-1) ?? '';
    afficher([laBas(20, apprise)], { preferences });
    expect(etat().neuves).toEqual(neuves.filter((id) => id !== apprise));
  });

  it('un_appareil_neuf_dit_que_l_historique_arrive_au_lieu_d_une_journee_fausse', () => {
    const { afficher } = serie('heute');
    afficher([], { historiqueAttendu: true });
    expect(screen.getByRole('status').textContent).toBe(t.heute_historique);
    expect(progression()).toBe('');
    expect(screen.queryByRole('button')).toBeNull();
    afficher();
    expect(progression()).toContain(formater(t.heute_progression, { faites: 0, restantes: 4 }));
  });
});
