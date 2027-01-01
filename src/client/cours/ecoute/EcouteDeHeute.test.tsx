// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { APRES_LE_THEME_S, AVANT_S, POUR_REPONDRE_S } from '../../../domaine/ecoute/montage.js';
import { seanceEnCours } from '../../seance.js';
import {
  barres,
  boutonsDeLaBarre,
  garderUnePlace,
  placeGardee,
} from '../barre-de-reponse.fixture.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { Heute } from '../onglets/Heute.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { lecturePlacee } from './lecture.fixture.js';

/* L'écoute dans « Heute » (lot E1). Données factices, écrites à la main (invariant 7). */

const t = TEXTES_COURS.de;
const [A, B] = ['c1000001', 'c1000002'];
/** Chaque son factice dure une seconde. */
const REPONSE = AVANT_S + 1 + APRES_LE_THEME_S + 1 + POUR_REPONDRE_S;

const commandes = new Map<string, (() => void) | null>();
let bipsJoues: string[];

beforeEach(() => {
  commandes.clear();
  bipsJoues = [];
  let adresses = 0;
  vi.stubGlobal('MediaMetadata', class {});
  vi.stubGlobal(
    'Audio',
    class {
      constructor(readonly src: string) {}
      play() {
        bipsJoues.push(this.src);
        return Promise.reject(new Error('refusé'));
      }
    },
  );
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${adresses++}`);
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined);
  Object.defineProperty(navigator, 'mediaSession', {
    configurable: true,
    value: {
      metadata: null,
      setActionHandler: (nom: string, suite: (() => void) | null) => commandes.set(nom, suite),
    },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'mediaSession');
  delete document.body.dataset.coursSourd;
});

/** Un contexte où `A` puis `B` sont dues, et où tout son existe. */
function contexte(sons = true): ContexteCours {
  const servi = coursServiDeTest();
  return {
    ...contexteDeTest({
      cours: sons ? { ...servi, sons: true } : servi,
      evenements: [
        reponseDeTest(0, A, false, '2026-10-08'),
        // La veille du jour de test : la suite de jours n'est pas à zéro.
        reponseDeTest(1, B, false, '2026-10-16'),
      ],
    }),
    lireSon: vi.fn(async () => new Uint8Array(4000)),
    // Un mélange qui ne bouge rien : la série, donc l'écoute, pose `A` avant `B`.
    hasard: () => 0.999,
  };
}

const presser = (nom: string) => fireEvent.click(screen.getByRole('button', { name: nom }));

/** L'écoute de cinq minutes commencée, et une lecture que le test place où il veut. */
async function ecouter(
  ctx: ContexteCours,
  rendu: ReturnType<typeof rendreDansLeCours> = rendreDansLeCours(<Heute />, ctx),
) {
  presser(t.ecoute_ouvrir);
  presser('5 Minuten');
  await screen.findByText(t.ecoute_offline);
  const audio = rendu.container.querySelector('audio') as HTMLAudioElement;
  const lecture = lecturePlacee(audio);
  fireEvent(audio, new Event('playing'));
  return { ...rendu, audio, ...lecture };
}

it('l_ecoute_n_est_offerte_qu_avec_des_sons_et_une_carte_vue', () => {
  rendreDansLeCours(<Heute />, contexte(false));
  expect(screen.queryByRole('button', { name: t.ecoute_ouvrir })).toBeNull();
  cleanup();
  rendreDansLeCours(<Heute />, contexteDeTest({ cours: { ...coursServiDeTest(), sons: true } }));
  expect(screen.queryByRole('button', { name: t.ecoute_ouvrir })).toBeNull();
});

it('un_cours_de_langue_credite_sa_voix_francaise', () => {
  const credit = () => screen.queryByRole('link', { name: 'CC BY 4.0' });
  rendreDansLeCours(<Heute />, contexte());
  presser(t.ecoute_ouvrir);
  expect(credit()).toBeNull();
  cleanup();
  const ctx = contexte();
  const ouvrir = (langueApprise: 'en' | 'fr') => {
    const deLangue = { ...coursServiDeTest(), sons: true, langueApprise };
    rendreDansLeCours(<Heute />, { ...ctx, cours: contexteDeTest({ cours: deLangue }).cours });
    presser(t.ecoute_ouvrir);
  };
  ouvrir('fr');
  expect(credit()?.closest('p')?.textContent).toContain('SIWIS');
  cleanup();
  // L'anglais et l'allemand : aucun des deux côtés n'est en français (LG2-D7).
  ouvrir('en');
  expect(credit()).toBeNull();
});

it('le_bouton_de_l_ecoute_est_discret_pendant_la_seance_et_a_sa_fin', () => {
  // U2-D10 : le bouton le plus visible d'une séance est celui de la réponse, pas celui de l'écoute.
  rendreDansLeCours(<Heute />, contexte());
  expect(screen.getByRole('button', { name: t.ecoute_ouvrir }).className).toBe('ghost');

  // Une carte reçoit sa réponse, puis la séance s'arrête pour aujourd'hui : l'écran de fin rend le
  // même bouton.
  presser(t.cartes_retourner);
  presser(t.cartes_su);
  presser(t.heute_arreter);
  const fin = document.querySelector('.done');
  const ecouter = screen.getByRole('button', { name: t.ecoute_ouvrir });
  expect(ecouter.className).toBe('ghost');
  // Dans la carte de fin, après son bouton plein : une suite possible, pas l'action attendue.
  expect(fin?.contains(ecouter)).toBe(true);
  const plein = fin?.querySelector('button.primary') as HTMLElement;
  expect(plein.compareDocumentPosition(ecouter)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
});

it('les_boutons_du_casque_jugent_les_cartes_et_la_fin_montre_celles_a_revoir', async () => {
  const ctx = contexte();
  const { aller, position, container } = await ecouter(ctx);
  await waitFor(() => expect(container.querySelector('audio')?.getAttribute('src')).toBe('blob:0'));
  expect(seanceEnCours()).toBe('retenue');
  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.cartes_su })).toBeNull();

  // La question : « suivant » mène à la réponse, sans rien juger.
  commandes.get('nexttrack')?.();
  expect(position()).toBeCloseTo(REPONSE);
  await screen.findByRole('button', { name: t.cartes_su });
  expect(ctx.enregistrer).not.toHaveBeenCalled();

  // La réponse : « précédent » la range à revoir, et la carte suivante commence.
  commandes.get('previoustrack')?.();
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(A, false, 'ecoutee');
  await screen.findByText('Karte 2 von 2');
  aller(position() + REPONSE);
  commandes.get('nexttrack')?.();
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(B, true, 'ecoutee');
  expect(ctx.enregistrer).toHaveBeenCalledTimes(2);
  expect(bipsJoues).toEqual(['blob:2', 'blob:1']);

  await screen.findByText('1 gewusst · 1 nicht gewusst');
  expect(ctx.finDeSeance).toHaveBeenCalledTimes(1);
  expect(container.querySelectorAll('.rebelles li')).toHaveLength(1);
  await waitFor(() => expect(commandes.get('nexttrack')).toBeNull());
  expect(commandes.get('previoustrack')).toBeNull();
  expect(seanceEnCours()).toBeNull();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:0');
});

it('sans_appui_rien_n_est_ecrit', async () => {
  const ctx = contexte();
  const { audio, aller } = await ecouter(ctx);
  aller(REPONSE + 1);
  fireEvent(audio, new Event('ended'));
  await screen.findByText(t.ecoute_nichts);
  expect(ctx.enregistrer).not.toHaveBeenCalled();
  expect(ctx.finDeSeance).not.toHaveBeenCalled();
  presser(t.ecoute_zurueck);
  expect(await screen.findByRole('button', { name: t.ecoute_ouvrir })).toBeTruthy();
});

it('la_page_porte_les_memes_gestes_et_s_arrete_quand_on_veut', async () => {
  const ctx = contexte();
  const { aller, position } = await ecouter(ctx);
  aller(4);
  // Avant la réponse, les deux boutons ne jugent rien : ils n'ont pas les couleurs du faux et du
  // juste (U1, partie C). Après elle, ils les prennent.
  const classe = (nom: string) => screen.getByRole('button', { name: nom }).className;
  expect([classe(t.ecoute_repeter), classe(t.ecoute_reponse)]).toEqual(['neutre', 'neutre']);
  // Les deux boutons sont dans la barre de réponse (U2-D13) ; « Beenden » n'y est pas.
  const [barre] = barres();
  expect(barres()).toHaveLength(1);
  expect(boutonsDeLaBarre()).toEqual([t.ecoute_repeter, t.ecoute_reponse]);
  expect(barre.firstElementChild?.className).toBe('answer');
  // Le délai de son arrivée passé, la barre écoute le doigt.
  barre.removeAttribute('data-sourde');
  presser(t.ecoute_repeter);
  expect(position()).toBe(0);
  // Les mêmes boutons, sans changer de nom : elle ne redevient pas sourde.
  expect(barre.hasAttribute('data-sourde')).toBe(false);
  presser(t.ecoute_reponse);
  // La même barre, dont les boutons changent de nom : elle n'écoute pas le doigt un instant (U2-D15).
  expect(barres()).toEqual([barre]);
  expect(boutonsDeLaBarre()).toEqual([t.cartes_pas_su, t.cartes_su]);
  expect(barre.hasAttribute('data-sourde')).toBe(true);
  await screen.findByRole('button', { name: t.cartes_su });
  expect([classe(t.cartes_pas_su), classe(t.cartes_su)]).toEqual(['no', 'yes']);
  fireEvent.click(screen.getByRole('button', { name: t.cartes_su }));
  expect(ctx.enregistrer).toHaveBeenCalledWith(A, true, 'ecoutee');
  garderUnePlace();
  presser(t.ecoute_beenden);
  await screen.findByText('1 gewusst · 0 nicht gewusst');
  // La fin de l'écoute n'est pas une question : ni barre, ni place gardée (U2-D14).
  expect(barres()).toHaveLength(0);
  expect(placeGardee()).toBe('');
  // Ni les jours de suite, que disent les écrans de fin de la séance du jour (U2-D28) : la suite
  // en compte pourtant deux, hier et aujourd'hui.
  expect(document.querySelector('.serie')).toBeNull();
  // Ni l'invitation à installer, qui suit une séance du jour (U2-D29).
  expect(document.querySelector('.installer')).toBeNull();
  expect(ctx.finDeSeance).toHaveBeenCalledTimes(1);
});

/** « Rückgängig », et l'annulation rangée. */
const annuler = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: t.annuler_nom }));
  });
/** L'annulation de `ctx` ne se range que par la fonction rendue. */
function retenirLAnnulation(ctx: ContexteCours): (faite: boolean) => void {
  let ranger: (faite: boolean) => void = () => {};
  vi.mocked(ctx.annuler).mockImplementation(
    () =>
      new Promise<boolean>((resoudre) => {
        ranger = resoudre;
      }),
  );
  return (faite) => ranger(faite);
}
const offre = () => screen.queryByRole('button', { name: t.annuler_nom });
/** La promesse de rangement du `n`-ième verdict, que nomme une annulation. */
const rangeeDe = (ctx: ContexteCours, n: number) =>
  vi.mocked(ctx.enregistrer).mock.results[n]?.value;

it('le_dernier_verdict_se_retire_et_le_son_revient_a_la_reponse', async () => {
  const ctx = contexte();
  const { aller, position } = await ecouter(ctx);
  // Rien à annuler avant le premier verdict.
  aller(REPONSE);
  await screen.findByRole('button', { name: t.cartes_su });
  expect(offre()).toBeNull();
  presser(t.cartes_pas_su);
  await screen.findByText('Karte 2 von 2');
  // La question suivante écoutée, l'offre tient encore.
  aller(position() + 1);
  expect(offre()?.closest('.compteurs')).not.toBeNull();

  delete document.body.dataset.coursSourd;
  await annuler();

  expect(ctx.annuler).toHaveBeenCalledExactlyOnceWith(rangeeDe(ctx, 0));
  expect(position()).toBeCloseTo(REPONSE);
  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  expect(offre()).toBeNull();
  expect(document.activeElement).toBe(document.querySelector('.card'));
  expect(document.body.dataset.coursSourd).toBe('');

  // La même carte se juge de nouveau, par le casque comme par la page.
  commandes.get('nexttrack')?.();
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(A, true, 'ecoutee');
  presser(t.ecoute_beenden);
  await screen.findByText('1 gewusst · 0 nicht gewusst');
});

it('un_verdict_retire_et_pas_redonne_ne_s_annule_plus_a_la_fin', async () => {
  const ctx = contexte();
  const { aller } = await ecouter(ctx);
  aller(REPONSE);
  commandes.get('nexttrack')?.();
  await screen.findByText('Karte 2 von 2');
  await annuler();
  presser(t.ecoute_beenden);
  await screen.findByText(t.ecoute_nichts);
  expect(offre()).toBeNull();
});

it('pendant_que_l_annulation_se_range_le_casque_ne_juge_rien', async () => {
  const ctx = contexte();
  const ranger = retenirLAnnulation(ctx);
  const { audio, aller, position } = await ecouter(ctx);
  aller(REPONSE);
  commandes.get('nexttrack')?.();
  const suite = position();
  aller(suite + REPONSE);
  await annuler();
  commandes.get('nexttrack')?.();
  fireEvent(audio, new Event('ended'));
  expect(position()).toBe(suite + REPONSE);
  expect(ctx.enregistrer).toHaveBeenCalledTimes(1);

  await act(async () => {
    ranger(true);
    await new Promise((apres) => setTimeout(apres));
  });
  expect(document.querySelector('.done')).toBeNull();
  expect(position()).toBeCloseTo(REPONSE);
  commandes.get('previoustrack')?.();
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(A, false, 'ecoutee');

  // La fin retenue est oubliée : une autre annulation, refusée, ne finit pas l'écoute.
  await screen.findByText('Karte 2 von 2');
  await annuler();
  await act(async () => {
    ranger(false);
    await new Promise((apres) => setTimeout(apres));
  });
  expect(document.querySelector('.done')).toBeNull();
  expect(offre()).not.toBeNull();
});

it('une_annulation_refusee_laisse_finir_l_ecoute_que_le_son_a_finie', async () => {
  const ctx = contexte();
  const ranger = retenirLAnnulation(ctx);
  const { audio, aller } = await ecouter(ctx);
  aller(REPONSE);
  commandes.get('nexttrack')?.();
  await screen.findByText('Karte 2 von 2');
  await annuler();
  await act(async () => {
    fireEvent(audio, new Event('ended'));
  });
  expect(document.querySelector('.done')).toBeNull();
  await act(async () => ranger(false));
  await screen.findByText('1 gewusst · 0 nicht gewusst');
  expect(offre()).not.toBeNull();
});

it('annuler_apres_beenden_avant_que_le_verdict_soit_range_rend_la_carte', async () => {
  const ctx = contexte();
  let ranger: (faite: boolean) => void = () => {};
  const verdict = new Promise<boolean>((resoudre) => {
    ranger = resoudre;
  });
  vi.mocked(ctx.enregistrer).mockReturnValueOnce(verdict);
  // Comme `useProgression` : l'annulation attend sa réponse.
  vi.mocked(ctx.annuler).mockImplementation(async (rangee) => {
    await rangee;
    await new Promise((apres) => setTimeout(apres));
    return true;
  });
  const { aller, position } = await ecouter(ctx);
  aller(REPONSE);
  commandes.get('nexttrack')?.();
  await screen.findByText('Karte 2 von 2');
  presser(t.ecoute_beenden);
  await annuler();
  await act(async () => {
    ranger(true);
    await new Promise((apres) => setTimeout(apres, 5));
  });
  expect(document.querySelector('.done')).toBeNull();
  expect(screen.getByText('Karte 1 von 2')).toBeTruthy();
  expect(position()).toBeCloseTo(REPONSE);
  // Et l'écoute finit encore.
  presser(t.ecoute_beenden);
  await screen.findByText(t.ecoute_nichts);
});

it('l_ecran_de_fin_rouvre_l_ecoute_en_pause_a_la_reponse_de_la_carte', async () => {
  const ctx = contexte();
  const { aller, position, container } = await ecouter(ctx);
  aller(REPONSE);
  commandes.get('nexttrack')?.();
  const deuxieme = position() + REPONSE;
  aller(deuxieme);
  commandes.get('previoustrack')?.();
  await screen.findByText('1 gewusst · 1 nicht gewusst');
  expect(document.body.dataset.coursSourd).toBe('');
  expect(document.querySelector('.done')?.contains(offre())).toBe(true);

  await annuler();

  expect(ctx.annuler).toHaveBeenCalledExactlyOnceWith(rangeeDe(ctx, 1));
  expect(screen.getByText('Karte 2 von 2')).toBeTruthy();
  expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
  expect(offre()).toBeNull();
  const son = container.querySelector('audio') as HTMLAudioElement;
  expect(son.autoplay).toBe(false);
  // Rechargé, le son se place à la réponse.
  const { position: endroitDuSon } = lecturePlacee(son);
  fireEvent(son, new Event('loadedmetadata'));
  expect(endroitDuSon()).toBeCloseTo(deuxieme);

  presser(t.cartes_su);
  await screen.findByText('2 gewusst · 0 nicht gewusst');
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(B, true, 'ecoutee');
});

it('rouverte_l_ecoute_obeit_avant_que_le_son_soit_recharge', async () => {
  const ctx = contexte();
  const { aller, container } = await ecouter(ctx);
  aller(REPONSE);
  presser(t.cartes_su);
  presser(t.ecoute_beenden);
  await screen.findByText('1 gewusst · 0 nicht gewusst');
  await annuler();
  // Le son n'a pas encore d'endroit : la page tient celui de la réponse, puis de la suite.
  presser(t.cartes_pas_su);
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(A, false, 'ecoutee');
  const son = container.querySelector('audio') as HTMLAudioElement;
  const { position: endroitDuSon } = lecturePlacee(son);
  fireEvent(son, new Event('loadedmetadata'));
  const suite = endroitDuSon();
  expect(suite).toBeGreaterThan(REPONSE);
  expect(screen.getByText('Karte 2 von 2')).toBeTruthy();
  // Chargé, c'est le son lui-même que les boutons placent.
  presser(t.ecoute_reponse);
  expect(endroitDuSon()).toBeCloseTo(suite + REPONSE);
});

it('un_chargement_qui_echoue_le_dit', async () => {
  const ctx = contexte();
  ctx.lireSon = vi.fn(async () => Promise.reject(new Error('réseau')));
  rendreDansLeCours(<Heute />, ctx);
  presser(t.ecoute_ouvrir);
  presser('5 Minuten');
  expect((await screen.findByRole('alert')).textContent).toBe(t.ecoute_fehler);

  ctx.lireSon = vi.fn(async () => undefined);
  cleanup();
  rendreDansLeCours(<Heute />, ctx);
  presser(t.ecoute_ouvrir);
  presser('20 Minuten');
  expect((await screen.findByRole('alert')).textContent).toBe(t.ecoute_keine);
});

/** Un cours vivant où quatre cartes sont dues, dans l'ordre de la série. */
function quatreDues(): ContexteCours {
  const [C, D] = ['c1000003', 'c1000004'];
  const evenements = [A, B, C, D].map((unite, n) =>
    reponseDeTest(n, unite, false, `2026-10-0${n + 1}`),
  );
  return {
    ...contexte(),
    ...contexteDeTest({ cours: { ...coursServiDeTest(), sons: true }, evenements }),
    lireSon: vi.fn(async () => new Uint8Array(4000)),
    hasard: () => 0.999,
  };
}
const ligne = () => document.querySelector('.progressline')?.textContent ?? '';

it('jugee_a_l_ecoute_une_carte_quitte_la_serie_commencee_et_la_ligne_du_jour_la_compte', async () => {
  const ctx = quatreDues();
  const rendu = rendreDansUnCoursVivant(<Heute />, ctx);
  // Une réponse à l'écran : la série est commencée.
  presser(t.cartes_retourner);
  presser(t.cartes_su);
  expect(ligne()).toContain('3 fällig');

  const { aller, position } = await ecouter(ctx, rendu);
  // La série d'abord, dans son ordre : la tête, sue, puis la suivante, manquée.
  aller(REPONSE);
  commandes.get('nexttrack')?.();
  expect(ctx.enregistrer).toHaveBeenLastCalledWith(B, true, 'ecoutee');
  aller(position() + REPONSE);
  commandes.get('previoustrack')?.();
  expect(ctx.enregistrer).toHaveBeenLastCalledWith('c1000003', false, 'ecoutee');
  presser(t.ecoute_beenden);
  await screen.findByText('1 gewusst · 1 nicht gewusst');
  presser(t.ecoute_zurueck);

  // Ni l'une ni l'autre ne revient à l'écran : il en reste une, et trois sont faites.
  expect(ligne()).toContain('1 fällig');
  expect(ligne()).toContain('3 ');
  presser(t.cartes_retourner);
  presser(t.cartes_su);
  expect(ctx.enregistrer).toHaveBeenLastCalledWith('c1000004', true, 'retournee');
});

it('une_ecoute_sans_verdict_laisse_la_serie_telle_quelle', async () => {
  const ctx = quatreDues();
  const rendu = rendreDansUnCoursVivant(<Heute />, ctx);
  presser(t.cartes_retourner);
  presser(t.cartes_su);
  presser(t.cartes_retourner);
  const { audio } = await ecouter(ctx, rendu);
  fireEvent(audio, new Event('ended'));
  await screen.findByText(t.ecoute_nichts);
  presser(t.ecoute_zurueck);
  // La carte retournée l'est encore.
  expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
});
