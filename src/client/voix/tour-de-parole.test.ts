import { expect, it, vi } from 'vitest';
import type { Entendu } from './messages.js';
import { commencerLesTours, type Moment, POUR_LE_BIP_S, POUR_PARLER_S } from './tour-de-parole.js';

/** Trois cartes de 20 s ; on parle de la 5e à la 13e seconde. La dernière s'écoute seulement. */
const REPERES = [0, 20, 40].map((debut) => ({
  debut,
  reponse: debut + 13,
  fin: debut + 20,
  ...(debut < 40 && { parole: debut + 5 }),
}));
const A_DIRE = { attendues: ['Gabel'], voisines: [] };

/** Une séance dont le test place le son et rend les jugements. */
function seance({ sansMicro = false } = {}) {
  let ici = 0;
  let heure = 0;
  const moments: Moment[] = [];
  const conclus: (number | undefined)[] = [];
  const ranger = vi.fn();
  const abandonner = vi.fn();
  const rendus: { resoudre(entendu: Entendu): void; rejeter(): void }[] = [];
  const ecouter = vi.fn(() => {
    if (sansMicro) throw new Error('micro parti');
    return {
      juger: () =>
        new Promise<Entendu>((resoudre, rejeter) => {
          rendus.push({ resoudre, rejeter: () => rejeter(new Error('worker parti')) });
        }),
      abandonner,
    };
  });
  const tours = commencerLesTours({
    reperes: REPERES,
    aDire: [A_DIRE, A_DIRE, undefined],
    oreille: { ecouter },
    position: () => ici,
    donnerLaParole: async () => undefined,
    allerA: (position) => {
      ici = position;
    },
    montrer: (moment, rang) => {
      moments.push(moment);
      conclus.push(rang);
    },
    ranger,
    maintenant: () => heure,
  });
  /** Avance le son, et laisse passer les promesses. */
  const aller = async (position: number) => {
    ici = position;
    const ou = tours.avancer(position);
    await Promise.resolve();
    await Promise.resolve();
    return ou;
  };
  return {
    tours,
    moments,
    conclus,
    ranger,
    abandonner,
    ecouter,
    aller,
    position: () => ici,
    /** Rend le jugement en cours, `ms` plus tard. */
    async rendre(entendu: Entendu | 'panne', ms = 0) {
      heure += ms;
      const rendu = rendus.shift();
      if (entendu === 'panne') rendu?.rejeter();
      else rendu?.resoudre(entendu);
      await new Promise((suite) => setTimeout(suite));
    },
    /** Jusqu'au jugement de la première carte. */
    async parler() {
      await aller(5.1);
      await aller(5.1 + POUR_PARLER_S);
    },
  };
}

it('le_micro_s_ouvre_apres_la_question_et_le_verdict_mene_a_la_reponse', async () => {
  const s = seance();
  await s.aller(4.9);
  expect(s.ecouter).not.toHaveBeenCalled();
  await s.aller(5.1);
  await s.aller(9);
  expect(s.moments).toEqual(['parle']);
  await s.aller(9.6);
  await s.rendre('juste', 700);
  expect(s.moments).toEqual(['parle', 'juge', 'juste']);
  expect(s.position()).toBe(13 - POUR_LE_BIP_S);
  expect(s.ecouter).toHaveBeenCalledTimes(1);
  // Le verdict attend la fin de la carte.
  await s.aller(19);
  await s.aller(21);
  expect(s.ranger).not.toHaveBeenCalled();
  await s.aller(22);
  await s.aller(23);
  expect(s.ranger.mock.calls).toEqual([[0, true]]);
  expect(s.tours.finir()).toEqual({
    entendus: { juste: 1, autre: 0, doute: 0, silence: 0 },
    durees: [700],
  });
});

it('un_appui_remplace_le_verdict', async () => {
  const s = seance();
  await s.parler();
  await s.rendre('autre');
  s.tours.corriger(1);
  s.tours.corriger(0);
  await s.aller(24);
  s.tours.finir();
  expect(s.ranger).not.toHaveBeenCalled();
});

it('un_appui_pendant_le_jugement_l_emporte_sur_lui', async () => {
  const s = seance();
  await s.parler();
  s.tours.corriger(1);
  expect(s.moments.at(-1)).toBe('juge');
  s.tours.corriger(0);
  expect(s.moments.at(-1)).toBe('question');
  await s.rendre('autre');
  s.tours.finir();
  expect(s.ranger).not.toHaveBeenCalled();
});

it('quitter_range_le_verdict_en_attente', async () => {
  const s = seance();
  await s.parler();
  await s.rendre('autre');
  s.tours.finir();
  expect(s.ranger.mock.calls).toEqual([[0, false]]);
});

it('un_doute_ou_un_silence_ne_range_rien', async () => {
  for (const entendu of ['doute', 'silence'] as const) {
    const s = seance();
    await s.parler();
    await s.rendre(entendu);
    expect(s.moments.at(-1)).toBe(entendu);
    expect(s.conclus.at(-1)).toBe(0);
    expect(s.tours.finir().entendus[entendu]).toBe(1);
    expect(s.ranger).not.toHaveBeenCalled();
  }
});

it('un_jugement_qui_tarde_fait_reculer_le_son_sans_le_mettre_en_pause', async () => {
  const s = seance();
  await s.parler();
  expect(await s.aller(11)).toBeUndefined();
  expect(await s.aller(12)).toBe(10.5);
  // Un son qui aurait tout de même atteint la réponse : le verdict compte encore, sans la reprendre.
  await s.aller(13.5);
  await s.rendre('juste');
  expect(s.position()).toBe(13.5);
  s.tours.finir();
  expect(s.ranger.mock.calls).toEqual([[0, true]]);
});

it('un_jugement_qui_n_arrive_pas_ne_retient_pas_la_seance', async () => {
  const s = seance();
  await s.parler();
  const reculs = [];
  for (let i = 0; i < 6; i++) reculs.push(await s.aller(12));
  expect(reculs).toEqual(Array(6).fill(10.5));
  expect(await s.aller(12)).toBeUndefined();
  expect(s.position()).toBe(13 - POUR_LE_BIP_S);
  // Arrivé quand même, bien après : il ne compte pas, et le son ne bouge plus.
  await s.aller(14);
  await s.rendre('juste');
  expect(s.position()).toBe(14);
  expect(s.tours.finir().durees).toEqual([]);
  expect(s.ranger).not.toHaveBeenCalled();
});

it('repeter_ou_passer_abandonne_l_enregistrement', async () => {
  const s = seance();
  await s.aller(5.1);
  // « Répéter la question », puis à nouveau le temps de répondre.
  await s.aller(0);
  expect(s.abandonner).toHaveBeenCalledTimes(1);
  await s.aller(5.1);
  expect(s.ecouter).toHaveBeenCalledTimes(2);
  // « Entendre la réponse ».
  await s.aller(13);
  expect(s.abandonner).toHaveBeenCalledTimes(2);
  expect(s.moments.at(-1)).toBe('question');
  await s.aller(25.1);
  s.tours.finir();
  expect(s.abandonner).toHaveBeenCalledTimes(3);
  expect(s.ranger).not.toHaveBeenCalled();
});

it('un_verdict_arrive_apres_la_carte_est_oublie', async () => {
  const s = seance();
  await s.parler();
  await s.aller(21);
  await s.rendre('juste');
  expect(s.position()).toBe(21);
  s.tours.finir();
  expect(s.ranger).not.toHaveBeenCalled();
});

it('un_micro_ou_un_juge_en_panne_laisse_l_ecoute_continuer', async () => {
  const sansMicro = seance({ sansMicro: true });
  await sansMicro.aller(5.1);
  expect(sansMicro.position()).toBe(13 - POUR_LE_BIP_S);
  const s = seance();
  await s.parler();
  await s.rendre('panne');
  expect(s.position()).toBe(13 - POUR_LE_BIP_S);
  expect(s.moments.at(-1)).toBe('question');
  expect(s.tours.finir()).toEqual({
    entendus: { juste: 0, autre: 0, doute: 0, silence: 0 },
    durees: [],
  });
});

it('une_carte_a_ecouter_n_ouvre_pas_le_micro', async () => {
  const s = seance();
  await s.aller(46);
  await s.aller(50);
  expect(s.ecouter).not.toHaveBeenCalled();
});
