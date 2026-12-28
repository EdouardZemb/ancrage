// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Decalage } from '../../../domaine/journal/evenement.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Planning } from './Planning.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;

/* Données factices, écrites à la main (invariant 7). Le jour de test est le 17/10/2026. */
function rendre(
  decalages: Decalage[] = [],
  {
    seance = '2026-10-19',
    examen = '2026-11-12',
    decalage = true,
  }: { seance?: string; examen?: string | null; decalage?: boolean } = {},
) {
  const cours = {
    ...coursServiDeTest(),
    memoire: { algorithme: 'fsrs', retention: 0.9, ...(examen === null ? {} : { examen }) },
    planning: {
      decalage,
      etapes: [
        { titre: 'Tag 1', seance: '2026-10-05', modules: [CHAPITRE_1] },
        { titre: 'Tag 2', seance, modules: [CHAPITRE_2] },
      ],
    },
  } as CoursServi;
  const contexte = { ...contexteDeTest({ cours }), decalages };
  rendreDansLeCours(<Planning />, contexte);
  return contexte.decalerLeProgramme;
}

const choisir = (semaines: string) =>
  fireEvent.change(screen.getByRole('combobox', { hidden: true }), {
    target: { value: semaines },
  });
const bouton = (nom: string) => screen.queryByRole('button', { name: nom, hidden: true });
const cliquer = (nom: string) => fireEvent.click(bouton(nom) as HTMLElement);
const panneau = () => document.querySelector('section > details')?.textContent ?? '';

describe('DecalerLeProgramme', () => {
  it('dit_la_nouvelle_date_puis_decale_du_nombre_de_semaines_choisi', () => {
    const decaler = rendre();
    expect(document.querySelector('section > details')?.hasAttribute('open')).toBe(false);
    expect(panneau()).toContain(t.decalage_examen_fixe);
    // Rien n'est choisi : ni effet, ni bouton.
    expect(panneau()).not.toContain('Letzte Etappe');
    expect(bouton(t.decalage_decaler)).toBeNull();
    choisir('1');
    expect(panneau()).toContain('Letzte Etappe: ab 26.10.2026 statt ab 19.10.2026');
    const choix = screen.getByRole('combobox', { hidden: true });
    expect([...choix.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      t.decalage_choisir,
      '1 Woche',
      '2 Wochen',
      '3 Wochen',
      '4 Wochen',
    ]);
    choisir('3');
    expect(panneau()).toContain('ab 09.11.2026 statt');
    expect(panneau()).not.toContain('Achtung');
    cliquer(t.decalage_decaler);
    expect(decaler).toHaveBeenCalledExactlyOnceWith([{ depuis: '2026-10-17', semaines: 3 }]);
  });

  it('avertit_quand_le_programme_passe_l_examen_final', () => {
    rendre();
    choisir('4');
    expect(panneau()).toContain('nach der Abschlussprüfung am 12.11.2026');
  });

  it('le_geste_fait_se_dit_et_le_nombre_est_de_nouveau_a_choisir', async () => {
    rendre();
    const etat = () => screen.getByRole('status', { hidden: true }).textContent;
    expect(etat()).toBe('');
    choisir('2');
    cliquer(t.decalage_decaler);
    await vi.waitFor(() => expect(etat()).toBe(t.decalage_fait));
    expect(bouton(t.decalage_decaler)).toBeNull();
    expect(document.activeElement?.textContent).toBe(t.decalage_titre);
    choisir('2');
    expect(etat()).toBe('');
  });

  it('un_geste_que_l_appareil_refuse_ne_se_dit_pas_fait', async () => {
    const decaler = rendre();
    vi.mocked(decaler).mockResolvedValue(false);
    choisir('2');
    cliquer(t.decalage_decaler);
    await new Promise((suite) => setTimeout(suite));
    expect(screen.getByRole('status', { hidden: true }).textContent).toBe('');
    expect(bouton(t.decalage_decaler)).not.toBeNull();
  });

  it('un_second_decalage_s_ajoute_au_premier', () => {
    const premier = { depuis: '2026-10-10', semaines: 2 };
    const decaler = rendre([premier]);
    choisir('1');
    cliquer(t.decalage_decaler);
    expect(decaler).toHaveBeenCalledExactlyOnceWith([
      premier,
      { depuis: '2026-10-17', semaines: 1 },
    ]);
  });

  it('revenir_dit_la_date_retrouvee_et_les_etapes_qui_s_ouvrent', async () => {
    const [premier, second] = [
      { depuis: '2026-10-06', semaines: 1 },
      { depuis: '2026-10-07', semaines: 2 },
    ];
    // Du 9 au 16 par le premier geste, puis au 30 par le second.
    const decaler = rendre([premier, second], { seance: '2026-10-09' });
    expect(panneau()).toContain('Verschoben am 07.10.2026: 2 Wochen');
    expect(panneau()).toContain('ab 16.10.2026 statt ab 30.10.2026');
    expect(panneau()).toContain(t.decalage_ouverte_1);
    cliquer(t.decalage_revenir);
    expect(decaler).toHaveBeenCalledExactlyOnceWith([premier]);
    await vi.waitFor(() => expect(panneau()).toContain(t.decalage_fait));
  });

  it('plus_rien_a_venir_seul_le_retour_est_offert', () => {
    rendre([{ depuis: '2026-10-01', semaines: 1 }], { seance: '2026-10-08' });
    expect(screen.queryByRole('combobox', { hidden: true })).toBeNull();
    expect(bouton(t.decalage_revenir)).not.toBeNull();
    cleanup();

    rendre([], { seance: '2026-10-08' });
    expect(document.querySelector('details')).toBeNull();
  });

  it('apres_douze_decalages_seul_le_retour_est_offert', () => {
    const pose = { depuis: '2026-10-01', semaines: 1 };
    rendre(Array.from({ length: 11 }, () => pose));
    expect(screen.queryByRole('combobox', { hidden: true })).not.toBeNull();
    cleanup();
    rendre(Array.from({ length: 12 }, () => pose));
    expect(screen.queryByRole('combobox', { hidden: true })).toBeNull();
    expect(bouton(t.decalage_revenir)).not.toBeNull();
  });

  it('sans_examen_final_le_panneau_n_en_parle_pas', () => {
    rendre([], { examen: null });
    choisir('4');
    expect(panneau()).toContain(t.decalage_effet);
    expect(panneau()).not.toContain('Abschlussprüfung');
  });

  it('un_cours_aux_dates_fixes_n_offre_rien', () => {
    rendre([{ depuis: '2026-10-01', semaines: 1 }], { decalage: false });
    expect(document.querySelector('details')).toBeNull();
  });
});
