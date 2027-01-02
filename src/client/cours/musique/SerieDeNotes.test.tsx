// @vitest-environment happy-dom
/*
 * La série de notes tirées à l'écran (lot MU2, MU2-D3 à D5, MU2-D10). L'horloge est factice : le temps
 * n'avance que quand le test le dit. happy-dom ne mesure pas un dessin : on regarde la note demandée à
 * la gravure. Données inventées.
 */
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { serieDeTest } from '../../../domaine/evenements.fixture.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { ExtraitLu } from '../../../domaine/musique/extrait.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { ContexteDuCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { type BilanGarde, SerieDeNotes } from './SerieDeNotes.js';

const gravees = vi.hoisted(() => ({ notes: [] as string[], casse: false }));
vi.mock('./gravure.js', () => ({
  graver: (_cible: HTMLElement, extrait: ExtraitLu) => {
    if (gravees.casse) throw new Error('gravure cassée');
    const [note] = extrait.portees[0].voix[0][0][0].notes;
    gravees.notes.push(`${note.lettre}${note.octave}`);
  },
}));

const t = TEXTES_COURS.de;
const NOMS = t.serie_noms.split('|');
const LETTRES = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
const TIRAGE = { portee: 'sol', de: 'C', a: 'g', secondes: 30, seuil: 20 } as const;

let maintenant = 0;
const horloge = () => maintenant;

beforeEach(() => {
  vi.useFakeTimers();
  maintenant = 5000;
  gravees.notes = [];
  gravees.casse = false;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
});

interface Options {
  tirage?: Record<string, unknown>;
  bilan?: BilanGarde | null;
  evenements?: Evenement[];
  hasard?: () => number;
  notesManquees?: readonly string[];
}

function monter(options: Options = {}) {
  const contexte = {
    ...contexteDeTest({ evenements: options.evenements, notesManquees: options.notesManquees }),
    ...(options.hasard === undefined ? {} : { hasard: options.hasard }),
  };
  const unite = {
    ...contexte.cours.unites[0],
    musique: { tirage: options.tirage ?? TIRAGE },
  } as UniteDeCarte;
  const onFinie = vi.fn();
  const onSuivante = vi.fn();
  const rendu = rendreDansLeCours(
    <SerieDeNotes
      unite={unite}
      bilan={options.bilan ?? null}
      onFinie={onFinie}
      onSuivante={onSuivante}
      horloge={horloge}
    />,
    contexte,
  );
  /** La séance se recompose pendant la série : le même écran, rendu avec une autre suite. */
  const recomposer = (suite: (bilan: BilanGarde) => void, evenements = contexte.evenements) =>
    rendu.rerender(
      <ContexteDuCours.Provider value={{ ...contexte, evenements }}>
        <SerieDeNotes
          unite={unite}
          bilan={null}
          onFinie={suite}
          onSuivante={onSuivante}
          horloge={horloge}
        />
      </ContexteDuCours.Provider>,
    );
  return { contexte, unite, onFinie, onSuivante, recomposer };
}

/** Laisse passer les promesses et l'import de la gravure. */
const souffler = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
/** Le temps avance de `ms` à l'horloge, puis l'écran bat. */
const avancer = async (ms: number) => {
  maintenant += ms;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200);
  });
};
const commencer = async () => {
  await souffler();
  fireEvent.click(screen.getByRole('button', { name: t.serie_commencer }));
  await souffler();
};
/** La note à l'écran : la dernière demandée à la gravure. */
const aLEcran = () => gravees.notes[gravees.notes.length - 1];
const toucher = async (lettre: string) => {
  fireEvent.click(screen.getByRole('button', { name: NOMS[LETTRES.indexOf(lettre)] }));
  await souffler();
};
const repondreJuste = () => toucher(aLEcran()[0]);
const repondreFaux = () => toucher(aLEcran()[0] === 'c' ? 'd' : 'c');

it('avant_de_commencer_l_ecran_dit_le_but_et_ne_montre_aucune_note', async () => {
  monter();
  await souffler();
  expect(
    screen.getByText('30 Sekunden lang Noten benennen. Ziel: 20 richtige pro Minute.'),
  ).toBeTruthy();
  expect(gravees.notes).toEqual([]);
  expect(screen.queryByRole('button', { name: 'C' })).toBeNull();
});

it('chaque_reponse_tire_une_autre_note_et_dit_le_nom_de_la_precedente', async () => {
  monter();
  await commencer();
  expect(screen.getByText('Noch 30 s')).toBeTruthy();
  expect(screen.getByRole('img', { name: t.serie_note })).toBeTruthy();
  const vues: string[] = [aLEcran()];
  for (let i = 0; i < 12; i++) {
    const avant = aLEcran();
    const nom = NOMS[LETTRES.indexOf(avant[0])];
    if (i % 3 === 0) {
      await repondreFaux();
      expect(screen.getByText(`Das war ${nom}`)).toBeTruthy();
    } else {
      await repondreJuste();
      expect(screen.getByText(`Richtig: ${nom}`)).toBeTruthy();
    }
    expect(aLEcran()).not.toBe(avant);
    vues.push(aLEcran());
  }
  // Toutes dans l'étendue écrite, du do du milieu au sol d'au-dessus.
  const etendue = ['c4', 'd4', 'e4', 'f4', 'g4', 'a4', 'b4', 'c5', 'd5', 'e5', 'f5', 'g5'];
  expect(vues.every((note) => etendue.includes(note))).toBe(true);
});

it('l_armure_change_le_nom_dit_pas_le_nom_a_toucher', async () => {
  // Deux dièses : fa et do. Le hasard nul tire la note la plus basse qui n'est pas celle d'avant.
  monter({ tirage: { ...TIRAGE, de: 'F', a: 'c', armure: '2#' }, hasard: () => 0 });
  await commencer();
  expect(aLEcran()).toBe('f4');
  await toucher('f');
  expect(screen.getByText('Richtig: Fis')).toBeTruthy();
  expect(aLEcran()).toBe('g4');
  await toucher('g');
  expect(screen.getByText('Richtig: G')).toBeTruthy();
});

it('a_l_heure_la_serie_rend_sa_vitesse_son_taux_et_garde_les_notes_manquees', async () => {
  const { contexte, unite, onFinie } = monter();
  await commencer();
  const manquees: string[] = [];
  for (let i = 0; i < 12; i++) {
    if (i < 2) {
      manquees.push(aLEcran());
      await repondreFaux();
    } else await repondreJuste();
  }
  // Des à-coups inégaux : le temps restant suit l'horloge, pas le nombre de battements.
  await avancer(1300);
  expect(screen.getByText('Noch 29 s')).toBeTruthy();
  await avancer(17_450);
  expect(screen.getByText('Noch 12 s')).toBeTruthy();
  expect(onFinie).not.toHaveBeenCalled();
  await avancer(11_249);
  expect(onFinie).not.toHaveBeenCalled();
  await avancer(1);
  // Dix justes en trente secondes : vingt par minute ; dix sur douze, 83 %, sous les 90 %.
  expect(onFinie).toHaveBeenCalledExactlyOnceWith({ vitesse: 20, taux: 83, juste: false });
  expect(contexte.notesManquees.garder).toHaveBeenCalledExactlyOnceWith(unite.id, manquees);
  // Finie, elle ne bat plus et ne répond plus.
  await avancer(5000);
  expect(onFinie).toHaveBeenCalledTimes(1);
});

it('la_note_encore_a_l_ecran_quand_le_temps_s_arrete_ne_compte_pas', async () => {
  const { onFinie } = monter();
  await commencer();
  for (let i = 0; i < 10; i++) await repondreJuste();
  // Le temps passe sans que l'écran ait battu : la réponse arrive après l'heure.
  maintenant += 30_000;
  await repondreJuste();
  expect(onFinie).toHaveBeenCalledExactlyOnceWith({ vitesse: 20, taux: 100, juste: true });
});

it('une_horloge_qui_recule_ne_rend_pas_de_temps', async () => {
  const { onFinie } = monter();
  await commencer();
  await avancer(20_000);
  expect(screen.getByText('Noch 10 s')).toBeTruthy();
  await avancer(-15_000);
  expect(screen.getByText('Noch 10 s')).toBeTruthy();
  // Revenue à l'instant le plus loin qu'elle ait lu, elle reprend de là.
  await avancer(15_000 + 9_999);
  expect(onFinie).not.toHaveBeenCalled();
  await avancer(1);
  expect(onFinie).toHaveBeenCalledTimes(1);
});

it.each([
  [
    'la page cachée',
    () => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    },
  ],
  ['pagehide', () => window.dispatchEvent(new Event('pagehide'))],
])('une_serie_quittee_n_ecrit_rien_%s', async (_nom, quitter) => {
  const { contexte, onFinie } = monter();
  await commencer();
  await repondreJuste();
  await repondreFaux();
  act(quitter);
  await souffler();
  expect(screen.getByText(t.serie_quittee)).toBeTruthy();
  expect(screen.getByRole('button', { name: t.serie_commencer })).toBeTruthy();
  await avancer(60_000);
  expect(onFinie).not.toHaveBeenCalled();
  expect(contexte.notesManquees.garder).not.toHaveBeenCalled();
  // Reprise, elle repart de zéro, et le message s'en va.
  await commencer();
  expect(screen.queryByText(t.serie_quittee)).toBeNull();
  expect(screen.getByText('Noch 30 s')).toBeTruthy();
  for (let i = 0; i < 10; i++) await repondreJuste();
  await avancer(30_000);
  expect(onFinie).toHaveBeenCalledExactlyOnceWith({ vitesse: 20, taux: 100, juste: true });
});

it('une_page_qui_redevient_visible_ne_quitte_pas_la_serie', async () => {
  monter();
  await commencer();
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await souffler();
  expect(screen.queryByText(t.serie_quittee)).toBeNull();
  expect(screen.getByRole('button', { name: 'C' })).toBeTruthy();
});

it('une_note_manquee_a_la_serie_d_avant_revient_plus_souvent', async () => {
  // Cinq degrés ; sans poids, un hasard de 0,6 tombe sur le fa ; le sol manqué pèse trois fois, et le
  // même hasard tombe alors sur lui.
  const tirage = { ...TIRAGE, de: 'C', a: 'G' };
  monter({ tirage, hasard: () => 0.6 });
  await commencer();
  const sansPoids = aLEcran();
  cleanup();
  gravees.notes = [];
  monter({ tirage, hasard: () => 0.6, notesManquees: ['g4'] });
  await commencer();
  expect(sansPoids).toBe('f4');
  expect(aLEcran()).toBe('g4');
});

it('la_vitesse_d_avant_vient_du_journal', async () => {
  const a = '2026-10-16T12:00:00.000+02:00';
  const avant = contexteDeTest().cours.unites[0].id;
  const { onFinie } = monter({
    evenements: [serieDeTest(1, avant, false, 14, a), serieDeTest(2, avant, false, 17, a)],
  });
  await commencer();
  await avancer(30_000);
  expect(onFinie).toHaveBeenCalledExactlyOnceWith({ vitesse: 0, taux: 0, juste: false, avant: 17 });
});

it.each([
  [{ vitesse: 24, taux: 96, juste: true }, [t.serie_reussie.replace('{seuil}', '20')], null],
  [
    { vitesse: 24, taux: 96, juste: true, avant: 19 },
    ['24 richtige Noten pro Minute', '96 % richtig', '5 mehr als beim letzten Mal'],
    null,
  ],
  [
    { vitesse: 12, taux: 80, juste: false, avant: 19 },
    [t.serie_manquee.replace('{seuil}', '20'), '7 weniger als beim letzten Mal'],
    t.serie_reussie.replace('{seuil}', '20'),
  ],
  [{ vitesse: 12, taux: 80, juste: false, avant: 12 }, [t.serie_ecart_egal], null],
] as [BilanGarde, string[], string | null][])(
  'le_bilan_dit_la_vitesse_le_taux_le_but_et_l_ecart_%#',
  async (bilan, attendus, absent) => {
    const { onSuivante } = monter({ bilan });
    await souffler();
    for (const texte of attendus) expect(screen.getByText(texte)).toBeTruthy();
    if (absent !== null) expect(screen.queryByText(absent)).toBeNull();
    if (bilan.avant === undefined) expect(screen.queryByText(/letzten Mal/)).toBeNull();
    expect(screen.queryByRole('button', { name: t.serie_commencer })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.suivante }));
    expect(onSuivante).toHaveBeenCalledTimes(1);
  },
);

it('un_tirage_illisible_le_dit_sans_rien_poser', async () => {
  monter({ tirage: { ...TIRAGE, de: 'g', a: 'C' } });
  await souffler();
  expect(screen.getByText(t.musique_echec)).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.serie_commencer })).toBeNull();
});

it('le_taux_s_arrondit_vers_le_bas_sous_un_verdict_qui_en_demande_90', async () => {
  const { onFinie } = monter();
  await commencer();
  await repondreFaux();
  for (let i = 0; i < 8; i++) await repondreJuste();
  await avancer(30_000);
  // Huit sur neuf : 88,9 %, qui ne se dit pas 89.
  expect(onFinie).toHaveBeenCalledExactlyOnceWith({ vitesse: 16, taux: 88, juste: false });
});

it('le_temps_ne_part_qu_a_la_premiere_note_dessinee', async () => {
  const { onFinie } = monter();
  await souffler();
  fireEvent.click(screen.getByRole('button', { name: t.serie_commencer }));
  // La gravure tarde quatre secondes : elles ne sont pas prises à la série.
  maintenant += 4000;
  await souffler();
  expect(screen.getByText('Noch 30 s')).toBeTruthy();
  await avancer(29_999);
  expect(onFinie).not.toHaveBeenCalled();
  await avancer(1);
  expect(onFinie).toHaveBeenCalledTimes(1);
});

it('une_portee_qui_ne_se_dessine_pas_arrete_la_serie_sans_rien_ecrire', async () => {
  gravees.casse = true;
  const { contexte, onFinie } = monter();
  await commencer();
  expect(screen.getByText(t.musique_echec)).toBeTruthy();
  expect(screen.getByRole('button', { name: t.serie_commencer })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'C' })).toBeNull();
  await avancer(40_000);
  expect(onFinie).not.toHaveBeenCalled();
  expect(contexte.notesManquees.garder).not.toHaveBeenCalled();
});

it('chaque_langue_a_sept_noms_dans_ses_trois_listes', () => {
  for (const textes of Object.values(TEXTES_COURS)) {
    for (const liste of [textes.serie_noms, textes.serie_noms_diese, textes.serie_noms_bemol]) {
      const noms = liste.split('|');
      expect(noms).toHaveLength(7);
      expect(noms.every((nom) => nom.trim() !== '')).toBe(true);
    }
  }
});

it('le_taux_se_calcule_en_entiers', async () => {
  const { onFinie } = monter({ tirage: { ...TIRAGE, secondes: 120, seuil: 5 } });
  await commencer();
  for (let i = 0; i < 50; i++) {
    if (i < 21) await repondreFaux();
    else await repondreJuste();
  }
  await avancer(120_000);
  // 29 sur 50 : 58 %, que la division en virgule flottante rendait 57.
  expect(onFinie).toHaveBeenCalledExactlyOnceWith({ vitesse: 15, taux: 58, juste: false });
});

it('a_l_heure_la_serie_previent_la_seance_du_moment_pas_celle_de_son_depart', async () => {
  const { unite, onFinie, recomposer } = monter();
  await commencer();
  await repondreJuste();
  const duMoment = vi.fn();
  // Pendant la série, une série d'un autre appareil arrive au journal : l'écart se mesure contre elle.
  recomposer(duMoment, [serieDeTest(1, unite.id, false, 14, '2026-10-16T12:00:00.000+02:00')]);
  await souffler();
  await avancer(30_000);
  expect(duMoment).toHaveBeenCalledExactlyOnceWith({
    vitesse: 2,
    taux: 100,
    juste: false,
    avant: 14,
  });
  expect(onFinie).not.toHaveBeenCalled();
});
