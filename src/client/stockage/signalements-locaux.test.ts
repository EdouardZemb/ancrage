import { afterEach, expect, it, vi } from 'vitest';
import type { Signalement } from '../../domaine/signalements.js';
import { ErreurApi } from '../api.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from './base-locale.fixture.js';
import { type BaseLocale, cleDesSignalements } from './base-locale.js';
import { ALICE, AUTRE_COURS_DE_TEST, BERTHE, COURS_DE_TEST } from './evenements.fixture.js';
import { erreurReseau } from './serveur-factice.fixture.js';
import {
  ajouterSignalement,
  envoyerLesSignalements,
  signalementsEnAttente,
} from './signalements-locaux.js';

/* L'attente des signalements sur l'appareil (ADR-0016). Données inventées. */

afterEach(fermerLesBasesDeTest);

function signalement(n: number): Signalement {
  return {
    id: `3f0c1b52-6a1e-4c55-9d5e-${String(n).padStart(12, '0')}`,
    element: 'c1000001',
    motif: 'autre',
  };
}

const enAttente = (base: BaseLocale, personne = ALICE) =>
  signalementsEnAttente(base, personne, COURS_DE_TEST);

async function baseAvec(...numeros: number[]): Promise<BaseLocale> {
  const base = await ouvrirBaseDeTest();
  for (const n of numeros) await ajouterSignalement(base, ALICE, COURS_DE_TEST, signalement(n));
  return base;
}

it('un_signalement_attend_chez_sa_personne_et_dans_son_cours', async () => {
  const base = await baseAvec(1, 2);
  await ajouterSignalement(base, BERTHE, COURS_DE_TEST, signalement(3));

  expect(await enAttente(base)).toEqual([signalement(1), signalement(2)]);
  expect(await enAttente(base, BERTHE)).toEqual([signalement(3)]);
  expect(await signalementsEnAttente(base, ALICE, AUTRE_COURS_DE_TEST)).toEqual([]);
});

it('deux_signalements_donnes_ensemble_sont_gardes_tous_les_deux', async () => {
  const base = await ouvrirBaseDeTest();

  await Promise.all(
    [1, 2].map((n) => ajouterSignalement(base, ALICE, COURS_DE_TEST, signalement(n))),
  );

  expect(await enAttente(base)).toHaveLength(2);
});

it('l_envoi_va_un_par_un_et_efface_la_cle_a_la_fin', async () => {
  const base = await baseAvec(1, 2);
  const envoyer = vi.fn(async () => {});

  await envoyerLesSignalements(base, ALICE, COURS_DE_TEST, envoyer);

  expect(envoyer.mock.calls).toEqual([[signalement(1)], [signalement(2)]]);
  expect(await base.getAllKeys('etat')).toEqual([]);
});

it('un_echec_arrete_l_envoi_et_garde_tout', async () => {
  // Sans réseau, sous une autre session, et devant un serveur d'avant, qui n'a pas la route.
  for (const erreur of [
    erreurReseau(),
    new ErreurApi(409, 'autre_personne'),
    new ErreurApi(404, 'introuvable'),
  ]) {
    const base = await baseAvec(1, 2);
    const envoyer = vi.fn().mockRejectedValue(erreur);

    await envoyerLesSignalements(base, ALICE, COURS_DE_TEST, envoyer);

    expect(envoyer, erreur.code).toHaveBeenCalledTimes(1);
    expect(await enAttente(base), erreur.code).toHaveLength(2);
  }
});

it('un_signalement_mal_forme_pour_le_serveur_ne_bloque_pas_les_suivants', async () => {
  const base = await baseAvec(1, 2);
  const envoyer = vi
    .fn()
    .mockRejectedValueOnce(new ErreurApi(400, 'requete'))
    .mockResolvedValue(undefined);

  await envoyerLesSignalements(base, ALICE, COURS_DE_TEST, envoyer);

  expect(envoyer).toHaveBeenCalledTimes(2);
  expect(await enAttente(base)).toEqual([]);
});

it('un_signalement_donne_pendant_l_envoi_n_est_pas_perdu', async () => {
  const base = await baseAvec(1);
  const envoyer = vi.fn(async ({ id }: Signalement) => {
    if (id === signalement(1).id) {
      await ajouterSignalement(base, ALICE, COURS_DE_TEST, signalement(2));
    }
  });

  await envoyerLesSignalements(base, ALICE, COURS_DE_TEST, envoyer);

  expect(envoyer.mock.calls).toEqual([[signalement(1)], [signalement(2)]]);
});

it('une_valeur_illisible_est_ignoree', async () => {
  const base = await ouvrirBaseDeTest();
  const cle = cleDesSignalements(ALICE, COURS_DE_TEST);
  await base.put('etat', { cle, valeur: [{ element: 'c1000001' }, signalement(1)] });
  expect(await enAttente(base)).toEqual([signalement(1)]);

  await base.put('etat', { cle, valeur: 'autre chose' });
  expect(await enAttente(base)).toEqual([]);
});
