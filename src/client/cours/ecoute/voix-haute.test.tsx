// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { Entendu } from '../../voix/messages.js';
import { MicroRefuse, type Oreille, ouvrirLOreille } from '../../voix/oreille.js';
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from '../contexte-cours.fixture.js';
import { Heute } from '../onglets/Heute.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { lecturePlacee } from './lecture.fixture.js';

/* La séance à voix haute (lot E2), avec une oreille factice : le modèle et le micro ont leurs tests. */

const modele = vi.hoisted(() => ({ capable: true, garde: undefined as object | undefined }));
const DESCRIPTION = { taille: 131_652_945, empreinte: 'e1', jetons: '' };

vi.mock('../../voix/modele.js', () => ({
  appareilCapable: () => modele.capable,
  descriptionGardee: async () => modele.garde,
  effacerLeModele: vi.fn(async () => {
    modele.garde = undefined;
  }),
  prendreLeModele: vi.fn(async (description: object, surAvance: (part: number) => void) => {
    surAvance(0.5);
    modele.garde = description;
  }),
}));
vi.mock('../../voix/oreille.js', async (origine) => ({
  ...(await origine<object>()),
  ouvrirLOreille: vi.fn(),
}));

const t = TEXTES_COURS.de;
const LADEN = formater(t.voix_laden, { n: 132 });
/** Une carte dont la réponse se dit, et une dont la réponse est trop longue. */
const [COURTE, LONGUE] = ['c1000001:inverse', 'c1000002'];
/** Chaque son dure une seconde : on parle à 3,44 s, et la réponse vient 8,016 s plus tard. */
const PAROLE = 0.96 + 1 + 0.48 + 1;
const REPONSE = PAROLE + 8.016;

let proposee: Response;
let entendu: Entendu;
let oreille: Oreille;

beforeEach(() => {
  modele.capable = true;
  modele.garde = undefined;
  proposee = Response.json(DESCRIPTION);
  entendu = 'juste';
  oreille = {
    ecouter: vi.fn(() => ({ juger: async () => entendu, abandonner: vi.fn() })),
    fermer: vi.fn(),
  };
  vi.mocked(ouvrirLOreille).mockImplementation(async () => oreille);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => proposee.clone()),
  );
  vi.stubGlobal(
    'Audio',
    class {
      addEventListener() {}
      play = () => Promise.reject(new Error('refusé'));
    },
  );
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const presser = (nom: string) => fireEvent.click(screen.getByRole('button', { name: nom }));

function contexte(...unites: string[]) {
  return {
    ...contexteDeTest({
      cours: { ...coursServiDeTest(), sons: true },
      evenements: unites.map((unite, i) => reponseDeTest(i, unite, true, '2026-10-01')),
    }),
    lireSon: vi.fn(async () => new Uint8Array(4000)),
  };
}

/** La séance à voix haute commencée ; `aller` place le son. */
async function commencer(ctx: ReturnType<typeof contexte>) {
  modele.garde = DESCRIPTION;
  const { container } = rendreDansLeCours(<Heute />, ctx);
  presser(t.ecoute_ouvrir);
  fireEvent.click(await screen.findByLabelText(t.voix_an));
  presser('5 Minuten');
  await screen.findByText(t.voix_tasten);
  const audio = container.querySelector('audio') as HTMLAudioElement;
  // Le son a son adresse une fois les effets passés, dont celui qui commence les tours de parole.
  await waitFor(() => expect(audio.getAttribute('src')).toBeTruthy());
  return { audio, ...lecturePlacee(audio) };
}

it('la_voix_ne_se_propose_que_si_elle_est_possible', async () => {
  proposee = Response.json({ erreur: 'introuvable' }, { status: 404 });
  rendreDansLeCours(<Heute />, contexte(COURTE));
  presser(t.ecoute_ouvrir);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  await new Promise((suite) => setTimeout(suite));
  expect(screen.queryByText(t.voix_titre)).toBeNull();
  cleanup();

  modele.capable = false;
  proposee = Response.json(DESCRIPTION);
  rendreDansLeCours(<Heute />, contexte(COURTE));
  presser(t.ecoute_ouvrir);
  await new Promise((suite) => setTimeout(suite));
  expect(screen.queryByText(t.voix_titre)).toBeNull();
});

it('le_modele_se_charge_a_la_demande_puis_s_efface', async () => {
  rendreDansLeCours(<Heute />, contexte(COURTE));
  presser(t.ecoute_ouvrir);
  fireEvent.click(await screen.findByRole('button', { name: LADEN }));
  const choix = (await screen.findByLabelText(t.voix_an)) as HTMLInputElement;
  await waitFor(() => expect(choix.checked).toBe(true));
  presser(formater(t.voix_loeschen, { n: 132 }));
  expect(await screen.findByRole('button', { name: LADEN })).toBeTruthy();
});

it('un_modele_garde_qui_n_est_plus_celui_du_serveur_s_efface', async () => {
  modele.garde = { ...DESCRIPTION, empreinte: 'ancienne' };
  rendreDansLeCours(<Heute />, contexte(COURTE));
  presser(t.ecoute_ouvrir);
  expect(await screen.findByRole('button', { name: LADEN })).toBeTruthy();
  expect(modele.garde).toBeUndefined();
});

it('sans_reseau_le_modele_garde_sert', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Promise.reject(new Error('réseau'))),
  );
  modele.garde = DESCRIPTION;
  rendreDansLeCours(<Heute />, contexte(COURTE));
  presser(t.ecoute_ouvrir);
  expect(await screen.findByLabelText(t.voix_an)).toBeTruthy();
});

it('une_reponse_juste_se_range_sans_appui_a_la_fin', async () => {
  const ctx = contexte(COURTE);
  const { aller, position } = await commencer(ctx);
  aller(PAROLE + 0.1);
  await screen.findByText(t.voix_parle);
  aller(PAROLE + 4.7);
  await screen.findByText(t.voix_juste);
  expect(position()).toBeCloseTo(REPONSE - 0.5);
  aller(REPONSE + 0.1);
  await screen.findByRole('button', { name: t.cartes_su });
  expect(ctx.enregistrer).not.toHaveBeenCalled();
  presser(t.ecoute_beenden);
  await screen.findByText('1 gewusst · 0 nicht gewusst');
  expect(ctx.enregistrer).toHaveBeenCalledExactlyOnceWith(COURTE, true, 'ecoutee');
  expect(screen.getByText(/^Laut geantwortet: 1 bewertet, 0 unsicher, 0/)).toBeTruthy();
  expect(oreille.fermer).toHaveBeenCalled();
});

it('un_appui_corrige_le_verdict', async () => {
  entendu = 'autre';
  const ctx = contexte(COURTE);
  const { aller } = await commencer(ctx);
  aller(PAROLE + 0.1);
  await screen.findByText(t.voix_parle);
  aller(PAROLE + 4.7);
  await screen.findByText(t.voix_autre);
  aller(REPONSE + 0.1);
  await screen.findByRole('button', { name: t.cartes_su });
  presser(t.cartes_su);
  await screen.findByText('1 gewusst · 0 nicht gewusst');
  expect(ctx.enregistrer).toHaveBeenCalledExactlyOnceWith(COURTE, true, 'ecoutee');
});

it('une_carte_reentendue_ne_se_juge_pas_deux_fois', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller } = await commencer(ctx);
  const FIN = REPONSE + 1 + 3.984;
  for (let fois = 1; fois <= 2; fois++) {
    aller(PAROLE + 0.1);
    await screen.findByText(t.voix_parle);
    aller(PAROLE + 4.7);
    await screen.findByText(t.voix_juste);
    aller(FIN + 3.3);
    expect(ctx.enregistrer).toHaveBeenCalledTimes(1);
  }
});

/** Répond à voix haute à la carte qui commence à `debut`, et attend le verdict `texte`. */
async function repondre(aller: (valeur: number) => void, debut: number, texte: string) {
  aller(debut + PAROLE + 0.1);
  await screen.findByText(t.voix_parle);
  aller(debut + PAROLE + 4.7);
  await screen.findByText(texte);
}

const offre = () => screen.queryByRole('button', { name: t.annuler_nom });
const annuler = async () => {
  await act(async () => {
    fireEvent.click(offre() as HTMLElement);
  });
};
/** Le début de la deuxième carte, et l'instant où le verdict de la première est au journal. */
const DEUXIEME = REPONSE + 1 + 3.984;
const RANGEE = DEUXIEME + 3.3;

it('un_verdict_dit_a_voix_haute_se_retire_une_fois_range', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller, position } = await commencer(ctx);
  await repondre(aller, 0, t.voix_juste);
  aller(REPONSE + 0.1);
  // En attente, il se corrige par les boutons : rien n'est encore au journal.
  expect(offre()).toBeNull();
  aller(RANGEE);
  await waitFor(() => expect(offre()).toBeTruthy());

  await annuler();

  expect(ctx.annuler).toHaveBeenCalledTimes(1);
  expect(position()).toBeCloseTo(REPONSE);
  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  presser(t.cartes_pas_su);
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(
    vi.mocked(ctx.enregistrer).mock.calls[0][0],
    false,
    'ecoutee',
  );
});

it('une_reponse_dite_apres_un_verdict_en_retire_l_offre_jusqu_a_etre_rangee', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller } = await commencer(ctx);
  await repondre(aller, 0, t.voix_juste);
  aller(RANGEE);
  await waitFor(() => expect(offre()).toBeTruthy());

  await repondre(aller, DEUXIEME, t.voix_juste);
  expect(offre()).toBeNull();

  presser(t.ecoute_beenden);
  await screen.findByText('2 gewusst · 0 nicht gewusst');
  await annuler();
  // La dernière réponse est celle de la deuxième carte, rangée à la fin.
  expect(screen.getByText('Karte 2 von 2')).toBeTruthy();
});

it('une_carte_deja_jugee_redite_garde_l_offre', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller } = await commencer(ctx);
  await repondre(aller, 0, t.voix_juste);
  aller(RANGEE);
  await waitFor(() => expect(offre()).toBeTruthy());
  await repondre(aller, 0, t.voix_juste);
  expect(offre()).toBeTruthy();
});

/** Le jugement de la réponse suivante n'arrive que par la fonction rendue. */
function retenirLeJugement(): (entendu: Entendu) => Promise<void> {
  let rendre: (entendu: Entendu) => void = () => {};
  vi.mocked(oreille.ecouter).mockReturnValue({
    juger: () =>
      new Promise((resoudre) => {
        rendre = resoudre;
      }),
    abandonner: vi.fn(),
  });
  return (verdict) => act(async () => rendre(verdict));
}

/** L'annulation demandée, qui ne se range que par la fonction rendue. */
async function annulerSansRanger(ctx: ReturnType<typeof contexte>) {
  let ranger: (faite: boolean) => void = () => {};
  vi.mocked(ctx.annuler).mockReturnValueOnce(
    new Promise((resoudre) => {
      ranger = resoudre;
    }),
  );
  await annuler();
  return (faite: boolean) => act(async () => ranger(faite));
}

it('un_jugement_qui_tombe_pendant_une_annulation_ne_la_perd_pas', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller } = await commencer(ctx);
  await repondre(aller, 0, t.voix_juste);
  aller(RANGEE);
  await waitFor(() => expect(offre()).toBeTruthy());
  const juger = retenirLeJugement();
  await repondre(aller, DEUXIEME, t.voix_juge);
  const ranger = await annulerSansRanger(ctx);
  await juger('juste');
  await ranger(true);

  // La première carte revient ; la réponse à la deuxième, qui l'a suivie, est au journal.
  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  expect(ctx.enregistrer).toHaveBeenCalledTimes(2);
  presser(t.ecoute_beenden);
  await screen.findByText('1 gewusst · 0 nicht gewusst');
});

it('une_carte_redite_puis_annulee_ne_se_juge_pas_seule', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller } = await commencer(ctx);
  await repondre(aller, 0, t.voix_juste);
  aller(RANGEE);
  await waitFor(() => expect(offre()).toBeTruthy());
  await repondre(aller, 0, t.voix_juste);
  await annuler();
  aller(RANGEE);
  presser(t.ecoute_beenden);
  await screen.findByText(t.ecoute_nichts);
  expect(ctx.enregistrer).toHaveBeenCalledTimes(1);
});

it('beenden_ferme_le_micro_et_l_ecoute_qui_reprend_ne_dit_plus_l_avoir', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller } = await commencer(ctx);
  aller(REPONSE + 0.1);
  await screen.findByRole('button', { name: t.cartes_su });
  presser(t.cartes_su);
  await waitFor(() => expect(offre()).toBeTruthy());
  await act(async () => {
    presser(t.ecoute_beenden);
    fireEvent.click(offre() as HTMLElement);
  });
  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  expect(screen.getByText(t.ecoute_tasten)).toBeTruthy();
});

it('la_fin_du_son_pendant_une_annulation_garde_le_micro_a_l_ecoute_qui_reprend', async () => {
  const ctx = contexte(COURTE, 'c1000004:inverse');
  const { aller, audio } = await commencer(ctx);
  await repondre(aller, 0, t.voix_juste);
  aller(RANGEE);
  await waitFor(() => expect(offre()).toBeTruthy());
  const ranger = await annulerSansRanger(ctx);
  fireEvent(audio, new Event('ended'));
  await ranger(true);

  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  expect(oreille.fermer).not.toHaveBeenCalled();
});

it('rouverte_l_ecoute_n_a_plus_le_micro_et_garde_le_compte_de_la_voix', async () => {
  const ctx = contexte(COURTE);
  const { aller } = await commencer(ctx);
  await repondre(aller, 0, t.voix_juste);
  aller(REPONSE + 0.1);
  presser(t.ecoute_beenden);
  await screen.findByText('1 gewusst · 0 nicht gewusst');

  await annuler();

  expect(screen.getByText(t.ecoute_tasten)).toBeTruthy();
  presser(t.cartes_pas_su);
  await screen.findByText('0 gewusst · 1 nicht gewusst');
  expect(screen.getByText(/^Laut geantwortet: 1 bewertet/)).toBeTruthy();
  expect(oreille.fermer).toHaveBeenCalled();
});

it('seules_les_cartes_a_reponse_courte_se_posent', async () => {
  // Vue dans ses deux sens, une carte se pose dans celui qui se dit, même si l'autre est plus en retard.
  const ctx = contexte(LONGUE, 'c1000002:inverse', COURTE);
  await commencer(ctx);
  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  expect(ctx.lireSon).not.toHaveBeenCalledWith(LONGUE, 'question');
  expect(ctx.lireSon).toHaveBeenCalledWith('c1000002:inverse', 'question');
});

it('sans_reponse_courte_la_seance_ne_commence_pas_et_le_dit', async () => {
  modele.garde = DESCRIPTION;
  rendreDansLeCours(<Heute />, contexte(LONGUE));
  presser(t.ecoute_ouvrir);
  fireEvent.click(await screen.findByLabelText(t.voix_an));
  presser('5 Minuten');
  await screen.findByText(t.voix_keine);
  expect(oreille.fermer).toHaveBeenCalledTimes(1);
});

it('sans_micro_la_seance_ne_commence_pas_et_le_dit', async () => {
  modele.garde = DESCRIPTION;
  vi.mocked(ouvrirLOreille).mockRejectedValueOnce(new MicroRefuse());
  rendreDansLeCours(<Heute />, contexte(COURTE));
  presser(t.ecoute_ouvrir);
  fireEvent.click(await screen.findByLabelText(t.voix_an));
  presser('5 Minuten');
  expect((await screen.findByRole('alert')).textContent).toBe(t.voix_mikrofon);
  vi.mocked(ouvrirLOreille).mockRejectedValueOnce(new Error('mémoire'));
  presser('5 Minuten');
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(t.voix_start));
});

it('des_sons_qui_manquent_rendent_le_micro', async () => {
  modele.garde = DESCRIPTION;
  rendreDansLeCours(<Heute />, { ...contexte(COURTE), lireSon: vi.fn(async () => undefined) });
  presser(t.ecoute_ouvrir);
  fireEvent.click(await screen.findByLabelText(t.voix_an));
  presser('5 Minuten');
  await screen.findByText(t.voix_keine);
  expect(oreille.fermer).toHaveBeenCalledTimes(1);
});
