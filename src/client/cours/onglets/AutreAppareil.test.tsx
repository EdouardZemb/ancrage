// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import {
  AUJOURDHUI_DE_TEST,
  contexteDeTest,
  rendreDansLeCours,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours } from '../contexte-cours.js';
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
// Le même cours d'un affichage à l'autre, comme dans l'application.
const { cours: COURS } = contexteDeTest();

const ici = (n: number, unite: string, juste = true) =>
  reponseDeTest(n, unite, juste, AUJOURDHUI_DE_TEST);
const laBas = (n: number, unite: string, juste = true): Evenement => ({
  ...ici(n, unite, juste),
  appareil: LA_BAS,
});

/** Une série qui vit d'un affichage à l'autre, sans carte neuve : quatre cartes dues. */
function serie(cle: 'heute' | 'cartes', dues = DUES) {
  const hier = dues.map((unite, n) => reponseDeTest(n, unite, false, '2026-10-10'));
  const memoire = new Map<string, unknown>();
  const file = () =>
    (memoire.get(cle) as { seance: { file: { id: string }[] } }).seance.file.map(({ id }) => id);
  const contexte = (journal: Evenement[], autre: Partial<ContexteCours> = {}) => {
    const neuf = contexteDeTest({ evenements: [...hier, ...journal], memoire });
    const { cartes, rythme } = neuf.preferences;
    const preferences = {
      ...neuf.preferences,
      cartes: { ...cartes, sens: 'direct' as const, saisie: false },
      rythme: { ...rythme, temps: 0 },
    };
    return { ...neuf, cours: COURS, preferences, ...autre };
  };
  const onglet = cle === 'heute' ? <Heute /> : <Cartes />;
  let rendu: ReturnType<typeof rendreDansLeCours> | undefined;
  const afficher = (journal: Evenement[] = [], autre: Partial<ContexteCours> = {}) => {
    cleanup();
    rendu = rendreDansLeCours(onglet, contexte(journal, autre));
  };
  /** Le journal change sous l'écran, qui reste affiché. */
  const recevoir = (journal: Evenement[], autre: Partial<ContexteCours> = {}) =>
    rendu?.rerender(
      <ContexteDuCours.Provider value={contexte(journal, autre)}>
        {onglet}
      </ContexteDuCours.Provider>,
    );
  /** Les préférences où les cartes se tapent. */
  const enTapant = (): Partial<ContexteCours> => {
    const { preferences } = contexte([]);
    return { preferences: { ...preferences, cartes: { ...preferences.cartes, saisie: true } } };
  };
  return {
    memoire,
    file,
    afficher,
    recevoir,
    enTapant,
    etat: () => memoire.get('heute') as EtatDeHeute,
  };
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

  it('une_carte_sue_ailleurs_puis_manquee_ici_revient_dans_la_serie', () => {
    const { file, afficher, recevoir } = serie(cle);
    afficher();
    const premiere = file()[0] ?? '';
    savoir();
    const tete = file()[0] ?? '';
    const journal = [ici(10, premiere), laBas(20, tete)];
    recevoir(journal);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_pas_su);
    // La faute n'est pas encore rangée : le journal dit toujours la carte sue là-bas.
    recevoir(journal);
    expect(file().slice(1)).toContain(tete);
    recevoir([...journal, ici(30, tete, false)]);
    expect(file().slice(1)).toContain(tete);
  });

  it('garde_ce_que_l_autre_appareil_avait_fait_avant_la_serie', () => {
    const { file, afficher, memoire } = serie(cle);
    const faite = DUES[3] ?? '';
    afficher([laBas(20, faite)]);
    savoir();
    // La série la repose exprès (une révision pas encore due) : elle n'en sort pas.
    const etat = memoire.get(cle) as { seance: { file: { id: string }[] } };
    const avant = [...etat.seance.file, { ...etat.seance.file[0], id: faite }];
    memoire.set(cle, { ...etat, seance: { ...etat.seance, file: avant } });
    afficher([laBas(20, faite)]);
    expect(file()).toEqual(avant.map(({ id }) => id));
  });

  it('ne_suit_pas_une_reponse_du_meme_appareil', () => {
    const { file, afficher } = serie(cle);
    afficher();
    savoir();
    const avant = file();
    afficher([ici(10, avant[1] ?? '')]);
    expect(file()).toEqual(avant);
    // Même si l'autre appareil l'avait manquée plus tôt dans la journée.
    afficher([laBas(9, avant[1] ?? '', false), ici(10, avant[1] ?? '')]);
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

  it('un_texte_tape_reste_quand_l_autre_appareil_avance_meme_avant_la_premiere_reponse', () => {
    // Seul le sens inverse se tape.
    const inverses = DUES.map((id) => `${id}:inverse`);
    const { file, afficher, recevoir, enTapant } = serie('heute', inverses);
    const reglages = enTapant();
    const champ = () => screen.getByLabelText<HTMLInputElement>(t.cartes_saisie_etiquette);
    afficher([], reglages);
    fireEvent.input(champ(), { target: { value: 'Herz' } });
    const [premiere = '', deuxieme = ''] = file();
    recevoir([laBas(20, deuxieme)], reglages);
    expect(champ().value).toBe('Herz');
    expect(file()[0]).toBe(premiere);
    expect(file()).not.toContain(deuxieme);

    cliquer(t.cartes_verifier);
    cliquer(t.cartes_suivante);
    fireEvent.input(champ(), { target: { value: 'Magen' } });
    const [tete = '', suivante = ''] = file();
    const journal = [laBas(20, deuxieme), laBas(21, suivante), laBas(22, tete)];
    recevoir(journal, reglages);
    expect(champ().value).toBe('Magen');
    expect(file()[0]).toBe(tete);

    // Et un verdict affiché reste sous les yeux.
    cliquer(t.cartes_verifier);
    recevoir([...journal, ...inverses.map((unite, n) => laBas(30 + n, unite))], reglages);
    expect(screen.getByRole('button', { name: t.cartes_suivante })).toBeTruthy();
    expect(file()[0]).toBe(tete);
  });

  it('avant_la_premiere_reponse_la_carte_retournee_reste_en_tete', () => {
    // Chacune des trois autres, faite là-bas : aucune ne change la carte à l'écran.
    for (const rang of [1, 2, 3]) {
      const { file, afficher, recevoir, etat } = serie('heute');
      afficher();
      cliquer(t.cartes_retourner);
      const [tete = '', ...autres] = file();
      const { question } = etat();
      const faite = autres[rang - 1] ?? '';
      recevoir([laBas(20, faite)]);
      expect(etat().question).toBe(question);
      expect(file()[0]).toBe(tete);
      expect([...file()].sort()).toEqual(DUES.filter((id) => id !== faite));
      expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
    }
  });

  it('avant_la_premiere_reponse_une_carte_retournee_reste_quand_des_jours_passes_arrivent', () => {
    const { file, afficher, recevoir } = serie('heute');
    afficher();
    cliquer(t.cartes_retourner);
    const [tete = ''] = file();
    // Une seule des trois autres reste due : la séance est bien recomposée.
    const [due = '', ...sues] = DUES.filter((id) => id !== tete);
    recevoir(
      sues.map((unite, n) => ({
        ...reponseDeTest(40 + n, unite, true, '2026-10-16'),
        appareil: LA_BAS,
      })),
    );
    expect(file().slice(0, 2)).toEqual([tete, due]);
    expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
  });

  it('une_carte_neuve_pas_touchee_laisse_la_place_a_une_due', () => {
    // Le seul cas de la file : des cartes neuves, puis une faute d'ici, donnée dans un autre onglet.
    const { file, afficher, recevoir } = serie('heute', []);
    const { preferences } = contexteDeTest();
    afficher([], { preferences });
    const [tete] = file();
    const manquee = COURS.unites.map(({ id }) => id).find((id) => !file().includes(id)) ?? '';
    recevoir([ici(10, manquee, false)], { preferences });
    expect(file()[0]).toBe(manquee);
    expect(file()[0]).not.toBe(tete);
  });

  it('avant_la_premiere_reponse_une_carte_faite_ailleurs_laisse_la_place', () => {
    const { file, afficher, recevoir } = serie('heute');
    afficher();
    const [tete = ''] = file();
    recevoir([laBas(20, tete)]);
    expect([...file()].sort()).toEqual(DUES.filter((id) => id !== tete));
    expect(screen.getByRole('button', { name: t.cartes_retourner })).toBeTruthy();
  });

  it('une_carte_neuve_manquee_ici_ou_revue_en_descendant_reste_une_decouverte', () => {
    const { memoire, afficher, etat } = serie('heute');
    const { preferences } = contexteDeTest();
    afficher([], { preferences });
    const neuves = etat().neuves ?? [];
    const [manquee = '', revue = ''] = neuves.slice(-2);
    const { seance } = etat();
    memoire.set('heute', {
      ...etat(),
      revenue: true,
      seance: { ...seance, manques: [manquee], revenus: [manquee] },
      descente: { ouverte: null, revues: [revue], reponses: 1 },
    });
    afficher([laBas(20, manquee), laBas(21, revue)], { preferences });
    expect(etat().seance.file.map(({ id }) => id)).not.toContain(manquee);
    expect(etat().neuves).toEqual(neuves);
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
    // Une série commencée ne s'efface pas pour l'attendre.
    savoir();
    afficher([], { historiqueAttendu: true });
    expect(progression()).toContain(formater(t.heute_progression, { faites: 1, restantes: 3 }));
  });
});

it('de_nouvelles_cartes_demandees_apres_coup_ne_sortent_pas_de_l_onglet_des_cartes', () => {
  const { file, afficher } = serie('cartes');
  afficher();
  const journal = COURS.unites.map(({ id }, n) => laBas(100 + n, id));
  // Tout est su là-bas depuis le début de la série : elle finit, et « Weitere neue Karten » repose tout.
  savoir();
  afficher(journal);
  savoir();
  expect(file()).toEqual([]);
  cliquer(t.cartes_plus);
  const reposees = file();
  expect(reposees.length).toBeGreaterThan(1);
  afficher(journal);
  expect(file()).toEqual(reposees);
});

it('une_carte_manquee_a_l_ecoute_la_bas_quitte_la_serie_de_heute', () => {
  const { file, afficher } = serie('heute');
  afficher();
  const [premiere = '', deuxieme = '', troisieme = '', quatrieme = ''] = file();
  savoir();
  const manquee = (n: number, unite: string): Evenement =>
    ({ ...laBas(n, unite, false), resultat: { juste: false, mode: 'ecoutee' } }) as Evenement;
  // Celle qui est à l'écran reste ; manquée à l'écran là-bas, la dernière est encore à revoir.
  afficher([
    ici(10, premiere),
    manquee(20, deuxieme),
    manquee(21, troisieme),
    laBas(22, quatrieme, false),
  ]);
  expect(file().slice(0, 2)).toEqual([deuxieme, quatrieme]);
  expect(file()).not.toContain(troisieme);
  // Manquée encore ici, celle de l'écran revient dans la série.
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  expect(file()).toContain(deuxieme);
});
