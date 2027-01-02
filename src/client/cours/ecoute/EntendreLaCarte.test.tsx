// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type UniteDeCarte, unitesDeCartes } from '../../../domaine/cartes/unites.js';
import { Options } from '../composants-cours.js';
import { contexteDeTest } from '../contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { EntendreLaCarte } from './EntendreLaCarte.js';
import { ContexteDeLOreille, type Oreille } from './oreille-du-cours.js';

/* Entendre et redire une carte (LG3-D9 à LG3-D12). Le lecteur et le micro sont factices. */

const lecteur = vi.hoisted(() => ({
  jouer: vi.fn(async (_son: Uint8Array) => true),
  jouerLaVoix: vi.fn(async (_voix: Float32Array) => true),
  reveiller: vi.fn(),
  taire: vi.fn(),
}));
vi.mock('./lecteur.js', () => lecteur);
const { ouvrirLeMicro } = vi.hoisted(() => ({ ouvrirLeMicro: vi.fn() }));
vi.mock('../../voix/micro.js', () => ({ ouvrirLeMicro }));

const t = TEXTES_COURS.de;
const SON = new Uint8Array(4000);
const VOIX = Float32Array.of(0.1);
const [DIRECTE, INVERSE, AUTRE] = unitesDeCartes(
  [
    {
      id: 'md000001',
      numero: 1,
      cartes: [
        { id: 'c1000001', type: 'm', recto: 'der Topf', verso: 'la marmite', statut: 'source' },
        { id: 'c1000002', type: 'm', recto: 'der Löffel', verso: 'la cuillère', statut: 'source' },
      ],
    },
  ],
  'de',
);

const oreille: Oreille = {
  table: new Map(),
  direLeMot: vi.fn(async () => true),
  sonDe: vi.fn(async () => SON),
  uniteDuTexte: (texte) => [DIRECTE, AUTRE].find(({ question }) => question === texte),
  preparer: vi.fn(),
};

const ecran = (
  unite: UniteDeCarte,
  devoilee: boolean,
  options: { reponse?: boolean; sourde?: true } = {},
) => {
  const contexte: ContexteCours = contexteDeTest();
  const preferences = { ...contexte.preferences, voix: { reponse: options.reponse ?? true } };
  return (
    <ContexteDuCours.Provider value={{ ...contexte, preferences }}>
      <ContexteDeLOreille.Provider value={options.sourde ? undefined : oreille}>
        <EntendreLaCarte unite={unite} devoilee={devoilee} />
      </ContexteDeLOreille.Provider>
    </ContexteDuCours.Provider>
  );
};
const poser = async (...de: Parameters<typeof ecran>) => {
  const rendu = render(ecran(...de));
  await act(async () => {});
  return (...vers: Parameters<typeof ecran>) => act(async () => rendu.rerender(ecran(...vers)));
};
const bouton = (nom: string) => screen.queryByRole('button', { name: nom });
const toucher = (nom: string) => act(async () => void fireEvent.click(bouton(nom) as HTMLElement));

const prise = { finir: vi.fn(async () => VOIX), abandonner: vi.fn() };
const micro = { enregistrer: vi.fn(() => prise), fermer: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  ouvrirLeMicro.mockResolvedValue(micro);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('la_reponse_se_dit_une_fois_quand_elle_parait_dans_les_deux_sens', async () => {
  for (const unite of [DIRECTE, INVERSE]) {
    lecteur.jouer.mockClear();
    const puis = await poser(unite, false);
    expect(lecteur.jouer).not.toHaveBeenCalled();
    await puis(unite, true);
    await puis(unite, true);
    expect(lecteur.jouer).toHaveBeenCalledExactlyOnceWith(SON);
    cleanup();
  }
});

it('une_carte_retrouvee_retournee_se_tait_et_le_reglage_aussi', async () => {
  await poser(DIRECTE, true);
  cleanup();
  const puis = await poser(DIRECTE, false, { reponse: false });
  await puis(DIRECTE, true, { reponse: false });
  expect(lecteur.jouer).not.toHaveBeenCalled();
});

it('le_haut_parleur_ne_devance_pas_la_reponse', async () => {
  const puis = await poser(INVERSE, false);
  expect(bouton(t.entendre)).toBeNull();
  await puis(INVERSE, true);
  lecteur.jouer.mockClear();
  await toucher(t.entendre);
  expect(lecteur.jouer).toHaveBeenCalledWith(SON);
  // La question, dans la langue apprise, est affichée : elle s'entend avant la réponse.
  await puis(DIRECTE, false);
  await act(async () => {});
  expect(bouton(t.entendre)).not.toBeNull();
  expect(bouton(t.dire)).toBeNull();
});

it('hors_d_un_cours_de_langue_ou_pendant_un_examen_rien_ne_parait', async () => {
  const { container } = render(ecran(DIRECTE, true, { sourde: true }));
  await act(async () => {});
  expect(container.textContent).toBe('');
  expect(lecteur.jouer).not.toHaveBeenCalled();
});

it('dire_joue_la_voix_puis_le_modele_et_se_reecoute', async () => {
  await poser(DIRECTE, true);
  await toucher(t.dire);
  expect(screen.getByRole('status').textContent).toBe(t.dire_parle);
  await toucher(t.dire_fini);
  expect(micro.fermer).toHaveBeenCalledOnce();
  expect(lecteur.jouerLaVoix).toHaveBeenCalledWith(VOIX);
  expect(lecteur.jouer).toHaveBeenCalledWith(SON);
  await toucher(t.dire_reecouter);
  expect(lecteur.jouerLaVoix).toHaveBeenCalledTimes(2);
  expect(ouvrirLeMicro).toHaveBeenCalledOnce();
});

it('sans_second_toucher_la_prise_finit_seule', async () => {
  await poser(DIRECTE, true);
  vi.useFakeTimers();
  await toucher(t.dire);
  await act(async () => void (await vi.advanceTimersByTimeAsync(3900)));
  expect(prise.finir).not.toHaveBeenCalled();
  await act(async () => void (await vi.advanceTimersByTimeAsync(200)));
  expect(prise.finir).toHaveBeenCalledOnce();
});

it('un_micro_refuse_ou_une_prise_vide_se_disent', async () => {
  await poser(DIRECTE, true);
  ouvrirLeMicro.mockRejectedValueOnce(new Error('refusé'));
  await toucher(t.dire);
  expect(screen.getByRole('status').textContent).toBe(t.dire_micro);
  prise.finir.mockRejectedValueOnce(new Error('vide'));
  await toucher(t.dire);
  await toucher(t.dire_fini);
  expect(screen.getByRole('status').textContent).toBe(t.dire_rien);
  expect(micro.fermer).toHaveBeenCalledOnce();
  expect(bouton(t.dire)).not.toBeNull();
});

it('la_carte_suivante_ou_une_page_cachee_ferment_le_micro', async () => {
  const puis = await poser(DIRECTE, true);
  await toucher(t.dire);
  await puis(AUTRE, false);
  expect(prise.abandonner).toHaveBeenCalledOnce();
  expect(micro.fermer).toHaveBeenCalledOnce();

  await puis(AUTRE, true);
  await toucher(t.dire);
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
  expect(micro.fermer).toHaveBeenCalledTimes(2);
  expect(bouton(t.dire)).not.toBeNull();
  // La page cachée pendant que le navigateur demande le micro : il se referme sans enregistrer.
  await toucher(t.dire);
  expect(micro.enregistrer).toHaveBeenCalledTimes(2);
  expect(micro.fermer).toHaveBeenCalledTimes(3);
});

/** Un choix entre ces options, une fois leurs sons chargés. */
const choisirEntre = async (options: string[]) => {
  const choisir = vi.fn();
  render(
    <ContexteDuCours.Provider value={contexteDeTest()}>
      <ContexteDeLOreille.Provider value={oreille}>
        <Options options={options} choisir={choisir} />
      </ContexteDeLOreille.Provider>
    </ContexteDuCours.Provider>,
  );
  await act(async () => {});
  return choisir;
};

it('une_option_dans_la_langue_apprise_a_son_haut_parleur', async () => {
  const choisir = await choisirEntre(['der Löffel', 'der Topf']);
  expect(bouton(`${t.entendre} : der Löffel`)).not.toBeNull();
  await toucher(`${t.entendre} : der Topf`);
  expect(lecteur.jouer).toHaveBeenCalledWith(SON);
  expect(choisir).not.toHaveBeenCalled();
});

it('aucune_option_n_a_de_haut_parleur_si_une_seule_n_a_pas_de_son', async () => {
  // Une mauvaise réponse écrite pour la question, qui n'est le recto d'aucune carte.
  await choisirEntre(['der Topf', 'die Pfanne']);
  expect(bouton(`${t.entendre} : der Topf`)).toBeNull();
  cleanup();
  vi.mocked(oreille.sonDe).mockResolvedValueOnce(undefined);
  await choisirEntre(['der Löffel', 'der Topf']);
  expect(bouton(`${t.entendre} : der Topf`)).toBeNull();
});
