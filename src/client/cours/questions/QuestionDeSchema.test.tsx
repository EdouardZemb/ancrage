// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import {
  barres,
  boutonsDeLaBarre,
  garderUnePlace,
  placeGardee,
} from '../barre-de-reponse.fixture.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { boutons, texteDe, touche } from '../onglets/onglets.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { QuestionDeSchema, type TacheDeSchema } from './QuestionDeSchema.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const schema = contexteDeTest().cours.schemas[0] as ModuleServiDe<'schema'>;

const AIDE = 'Eine Notiz zum Testen.';

const TACHE: TacheDeSchema = { cible: 1, options: [3, 1, 0, 2], choisi: null };

function poser(
  mode: 'benennen' | 'zeigen',
  tache: TacheDeSchema = TACHE,
  extra: { aide?: string; rebelle?: boolean } = {},
) {
  const repondre = vi.fn();
  const suivante = vi.fn();
  rendreDansLeCours(
    <QuestionDeSchema
      schema={schema}
      mode={mode}
      tache={tache}
      aide={extra.aide}
      rebelle={extra.rebelle}
      repondre={repondre}
      suivante={suivante}
    />,
    contexteDeTest(),
  );
  return { repondre, suivante };
}

describe('QuestionDeSchema', () => {
  it('benennen_propose_les_noms_et_un_point_bien_nomme_appelle_repondre_avec_son_rang', () => {
    const { repondre } = poser('benennen');
    expect(boutons().map(texteDe)).toEqual(['Rand', 'Mitte', 'Oberpol', 'Unterpol']);
    fireEvent.click(boutons()[1]);
    expect(repondre).toHaveBeenCalledTimes(1);
    expect(repondre).toHaveBeenCalledWith(1, 'choix');
  });

  it('benennen_les_touches_choisissent_le_nom_de_meme_rang', () => {
    const { repondre } = poser('benennen');
    touche('1');
    expect(repondre).toHaveBeenLastCalledWith(3, 'choix');
    touche('3');
    expect(repondre).toHaveBeenLastCalledWith(0, 'choix');
  });

  it('benennen_repondu_montre_le_verdict_la_suite_et_ne_repond_plus', () => {
    const { repondre, suivante } = poser('benennen', { ...TACHE, choisi: 3 });
    expect(boutons()).toHaveLength(0);
    expect(screen.getByText(t.verdict_fausse)).toBeTruthy();
    expect(screen.getByText('2 = Mitte')).toBeTruthy();
    touche('1');
    expect(repondre).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.suivante }));
    expect(suivante).toHaveBeenCalledTimes(1);
  });

  it('zeigen_nomme_le_terme_et_n_a_pas_de_touches', () => {
    const { repondre } = poser('zeigen');
    expect(document.querySelector('.card p b')?.textContent).toBe('Mitte');
    touche('1');
    expect(repondre).not.toHaveBeenCalled();
    expect(boutons()).toHaveLength(0);
  });
  it('un_point_manque_montre_l_aide_sans_etre_rebelle', () => {
    poser('benennen', { ...TACHE, choisi: 3 }, { aide: AIDE });
    expect(screen.getByText(t.verdict_fausse)).toBeTruthy();
    expect(screen.getByText(t.aide_titre)).toBeTruthy();
    expect(screen.getByText(AIDE)).toBeTruthy();
  });

  it('un_point_bien_nomme_ne_montre_pas_l_aide_sauf_a_un_rebelle', () => {
    poser('benennen', { ...TACHE, choisi: 1 }, { aide: AIDE });
    expect(screen.getByText(t.verdict_juste)).toBeTruthy();
    expect(document.querySelector('.aide')).toBeNull();
    cleanup();
    poser('benennen', { ...TACHE, choisi: 1 }, { aide: AIDE, rebelle: true });
    expect(screen.getByText(t.verdict_juste)).toBeTruthy();
    expect(screen.getByText(AIDE)).toBeTruthy();
  });

  it('l_aide_d_un_point_attend_la_reponse', () => {
    for (const rebelle of [false, true]) {
      cleanup();
      poser('benennen', TACHE, { aide: AIDE, rebelle });
      expect(boutons()).toHaveLength(4);
      expect(document.querySelector('.aide')).toBeNull();
    }
  });

  it('les_noms_d_un_schema_ne_sont_pas_dans_la_barre_de_reponse', () => {
    poser('benennen');

    expect(boutons()).toHaveLength(4);
    expect(barres()).toHaveLength(0);
  });

  it('la_suite_d_un_schema_est_dans_la_barre_et_elle_seule_dans_les_deux_modes', () => {
    for (const mode of ['benennen', 'zeigen'] as const) {
      poser(mode, { ...TACHE, choisi: 3 }, { aide: AIDE });

      expect(barres()).toHaveLength(1);
      expect(boutonsDeLaBarre()).toEqual([t.suivante]);
      // Après le verdict et l'aide, avant le signalement : l'ordre d'aujourd'hui.
      expect(barres()[0].previousElementSibling?.className).toContain('aide');
      const suite = screen.getByRole('button', { name: t.suivante });
      expect(suite.className).toBe('primary');
      expect(document.getElementById(suite.getAttribute('aria-describedby') ?? '')).not.toBeNull();
      expect(document.activeElement).toBe(suite);
      cleanup();
    }
  });

  it('la_place_gardee_a_la_barre_s_en_va_avec_le_schema', () => {
    garderUnePlace();
    poser('zeigen');
    expect(placeGardee()).not.toBe('');

    cleanup();

    expect(placeGardee()).toBe('');
  });
});
