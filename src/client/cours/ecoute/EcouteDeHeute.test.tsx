// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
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
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { Heute } from '../onglets/Heute.js';
import { TEXTES_COURS } from '../textes-cours.js';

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
  };
}

const presser = (nom: string) => fireEvent.click(screen.getByRole('button', { name: nom }));

/** L'écoute de cinq minutes commencée, et une lecture que le test place où il veut. */
async function ecouter(ctx: ContexteCours) {
  const rendu = rendreDansLeCours(<Heute />, ctx);
  presser(t.ecoute_ouvrir);
  presser('5 Minuten');
  await screen.findByText(t.ecoute_offline);
  const audio = rendu.container.querySelector('audio') as HTMLAudioElement;
  let position = 0;
  Object.defineProperty(audio, 'currentTime', {
    get: () => position,
    set: (valeur) => {
      position = valeur;
    },
  });
  fireEvent(audio, new Event('playing'));
  const aller = (valeur: number) => {
    position = valeur;
    fireEvent(audio, new Event('timeupdate'));
  };
  return { ...rendu, audio, aller, position: () => position };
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
  const deLangue = { ...coursServiDeTest(), sons: true, langueApprise: 'fr' as const };
  rendreDansLeCours(<Heute />, { ...ctx, cours: contexteDeTest({ cours: deLangue }).cours });
  presser(t.ecoute_ouvrir);
  expect(credit()?.closest('p')?.textContent).toContain('SIWIS');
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
  expect(document.querySelector('.done')).not.toBeNull();
  expect(screen.getByRole('button', { name: t.ecoute_ouvrir }).className).toBe('ghost');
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
