import { expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../../domaine/cours/prepare.js';
import type { CarteAEcouter } from '../../../domaine/ecoute/seance.js';
import { posablesDuCours } from '../../../domaine/seances/heute.js';
import { bip } from './bip.js';
import { chargerLaSeance } from './charger.js';

const cartes = posablesDuCours(preparerCours(coursServiDeTest())).filter(
  (p): p is CarteAEcouter => p.genre === 'carte',
);
/** Un son de `secondes` secondes. */
const son = (secondes: number) => new Uint8Array(4000 * secondes);
const rien = () => undefined;
const duMemeChapitre = () => {
  const deux = cartes.filter(({ unite }) => unite.module === cartes[0].unite.module).slice(0, 2);
  expect(deux).toHaveLength(2);
  return deux;
};

it('la_seance_s_arrete_a_la_duree_voulue', async () => {
  // 10 s de question, 10 s de réponse et 9,936 s de silences : 11 cartes passent les 5 minutes.
  const beaucoup = Array.from({ length: 30 }, (_, rang) => cartes[rang % cartes.length]);
  const parts: number[] = [];
  const seance = await chargerLaSeance(
    beaucoup,
    5,
    async (_unite, cote) => (cote === 'theme' ? undefined : son(10)),
    (part) => parts.push(part),
  );
  expect(seance?.cartes).toEqual(beaucoup.slice(0, 11));
  expect(seance?.reperes).toHaveLength(11);
  expect(seance?.son.type).toBe('audio/mpeg');
  expect(seance?.son.size).toBeCloseTo(11 * 29.936 * 4000, 0);
  expect(parts.at(-1)).toBe(1);
  expect(parts[0]).toBeCloseTo((6 * 29.936) / 300);
});

it('une_carte_sans_l_un_de_ses_sons_est_sautee', async () => {
  const a = cartes[0];
  const b = cartes.find(({ unite }) => unite.carte !== a.unite.carte) as CarteAEcouter;
  const lire = vi.fn(async (unite: string, cote: string) =>
    unite === b.id && cote === 'reponse' ? undefined : son(1),
  );
  const seance = await chargerLaSeance([b, a], 5, lire, rien);
  expect(seance?.cartes).toEqual([a]);
  expect(await chargerLaSeance([a], 5, async () => undefined, rien)).toBeUndefined();
});

it('le_theme_d_un_chapitre_se_charge_une_fois_et_se_dit_a_chaque_carte', async () => {
  const duModule = duMemeChapitre();
  const lire = vi.fn(async (_unite: string, _cote: string) => son(1));
  const seance = await chargerLaSeance(duModule, 5, lire, rien);
  expect(lire.mock.calls.filter(([, cote]) => cote === 'theme')).toHaveLength(1);
  // 3 s de sons, 9,936 s de silences, et 0,48 s après le thème.
  expect(seance?.son.size).toBeCloseTo(2 * 13.416 * 4000, 0);
});

it('une_carte_sans_son_ne_prive_pas_son_chapitre_de_son_theme', async () => {
  const [muette, dite] = duMemeChapitre();
  const lire = async (unite: string) => (unite === muette.id ? undefined : son(1));
  const seance = await chargerLaSeance([muette, dite], 5, lire, rien);
  expect(seance?.cartes).toEqual([dite]);
  expect(seance?.son.size).toBeCloseTo(13.416 * 4000, 0);
});

it('un_bip_est_un_wav_complet', async () => {
  const contenu = new DataView(await bip([660, 990]).arrayBuffer());
  const texte = (debut: number) =>
    String.fromCharCode(...[0, 1, 2, 3].map((i) => contenu.getUint8(debut + i)));
  expect([texte(0), texte(8), texte(12), texte(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
  expect(contenu.getUint32(4, true)).toBe(contenu.byteLength - 8);
  expect(contenu.getUint32(40, true)).toBe(contenu.byteLength - 44);
  // Deux notes de 0,12 s à 16 000 échantillons par seconde, de deux octets.
  expect(contenu.byteLength - 44).toBe(2 * 1920 * 2);
});
