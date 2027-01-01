// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { ValeursDeCarte } from '../../../domaine/corrections/champs.js';
import { json } from '../../reponse.fixture.js';
import { ALICE } from '../../stockage/evenements.fixture.js';
import { useTouches } from '../clavier.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { cliquer } from '../onglets/onglets.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import type { CarteLue, SaCorrection } from './api-correction.js';
import { type Brouillon, CorrigerCarte } from './CorrigerCarte.js';

const t = TEXTES_COURS.de;
const contexte = contexteDeTest();
const trouvee = contexte.cours.unites.find(({ id }) => id === 'c1000001');
if (trouvee === undefined) throw new Error('fixture incomplète');
const unite: UniteDeCarte = trouvee;

const VALEURS: ValeursDeCarte = {
  recto: 'rüsten',
  verso: 'Gemüse vorbereiten',
  aide: null,
  reponses: null,
  definition: null,
  distracteurs: null,
};
const SIENNE: SaCorrection = {
  id: 'co-1',
  champs: [{ champ: 'verso', avant: 'Gemüse waschen', apres: 'Gemüse vorbereiten' }],
  creeLe: '2027-01-02T10:00:00.000Z',
  etat: 'active',
};
const lue = (valeurs: Partial<ValeursDeCarte> = {}, siennes: SaCorrection[] = []): CarteLue => ({
  valeurs: { ...VALEURS, ...valeurs },
  siennes,
});

const serveur = vi.fn<typeof fetch>();
beforeEach(() => vi.stubGlobal('fetch', serveur));
afterEach(() => {
  cleanup();
  serveur.mockReset();
  vi.unstubAllGlobals();
});

/** Ouvre la fenêtre ; le serveur rend d'abord `carte`, puis, dans l'ordre, les réponses suivantes. */
async function ouvrir(
  options: {
    carte?: CarteLue;
    unite?: Partial<UniteDeCarte>;
    brouillons?: Map<string, Brouillon>;
    suite?: (Response | Error)[];
  } = {},
) {
  for (const reponse of [json(options.carte ?? lue()), ...(options.suite ?? [])]) {
    if (reponse instanceof Error) serveur.mockRejectedValueOnce(reponse);
    else serveur.mockResolvedValueOnce(reponse);
  }
  const brouillons = options.brouillons ?? new Map<string, Brouillon>();
  const onFermer = vi.fn();
  const onChange = vi.fn();
  const rendu = rendreDansLeCours(
    <CorrigerCarte
      personne={ALICE}
      carte={{ ...unite, ...options.unite }}
      brouillons={brouillons}
      onFermer={onFermer}
      onChange={onChange}
    />,
    contexte,
  );
  await screen.findByLabelText(t.corriger_recto);
  return { ...rendu, brouillons, onFermer, onChange };
}

const taper = (libelle: string, texte: string) =>
  fireEvent.input(screen.getByLabelText(libelle), { target: { value: texte } });
const valeurDe = (libelle: string) => (screen.getByLabelText(libelle) as HTMLTextAreaElement).value;
const enregistrer = () => cliquer(t.corriger_enregistrer);
const envois = () =>
  serveur.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([chemin, init]) => [chemin, init?.body && JSON.parse(String(init.body))]);

describe('corriger une carte', () => {
  it('lit_la_carte_au_serveur_au_nom_de_la_personne', async () => {
    await ouvrir({ carte: lue({ aide: 'Mit dem Messer.' }) });

    const [chemin, init] = serveur.mock.calls[0];
    expect(chemin).toBe(`/api/cours/${contexte.cours.cours.id}/cartes/c1000001`);
    expect(init?.headers).toMatchObject({ 'x-ancrage-personne': ALICE });
    expect(valeurDe(t.corriger_verso)).toBe('Gemüse vorbereiten');
    expect(valeurDe(t.corriger_aide)).toBe('Mit dem Messer.');
  });

  it('envoie_ce_qui_change_avec_le_texte_montre_apres_la_question_de_sens', async () => {
    const neuve = lue({ verso: 'Gemüse schneiden' }, [
      { ...SIENNE, champs: [{ champ: 'verso', avant: VALEURS.verso, apres: 'Gemüse schneiden' }] },
    ]);
    const { onChange, brouillons } = await ouvrir({ suite: [json(neuve)] });
    taper(t.corriger_verso, 'Gemüse schneiden');
    expect(brouillons.size).toBe(1);

    enregistrer();
    expect((await screen.findByRole('alert')).textContent).toBe(t.corriger_dis_si_meme);
    expect(envois()).toEqual([]);

    fireEvent.click(screen.getByLabelText(t.corriger_oui));
    enregistrer();

    expect((await screen.findByRole('status')).textContent).toBe(t.corriger_enregistree);
    expect(envois()).toEqual([
      [
        `/api/cours/${contexte.cours.cours.id}/cartes/c1000001/corrections`,
        { champs: { verso: { avant: 'Gemüse vorbereiten', apres: 'Gemüse schneiden' } } },
      ],
    ]);
    expect(onChange).toHaveBeenCalledOnce();
    expect(brouillons.size).toBe(0);
    expect(screen.getByText('Gemüse schneiden', { selector: 'ins' })).toBeTruthy();
  });

  /** La réponse du serveur à l'envoi, que le test donne quand il veut. */
  function envoiEnRoute() {
    const { promise, resolve } = Promise.withResolvers<Response>();
    serveur.mockReturnValueOnce(promise);
    taper(t.corriger_aide, 'Hilfe');
    enregistrer();
    return () => resolve(json(lue({ aide: 'Hilfe' })));
  }

  it('rien_ne_se_tape_pendant_un_envoi', async () => {
    await ouvrir();
    const repondre = envoiEnRoute();
    const aide = screen.getByLabelText(t.corriger_aide) as HTMLTextAreaElement;
    await waitFor(() => expect(aide.readOnly).toBe(true));

    repondre();

    await screen.findByRole('status');
    expect(aide.readOnly).toBe(false);
  });

  it('un_brouillon_repris_pendant_l_envoi_reste', async () => {
    const { brouillons, unmount, onChange } = await ouvrir();
    const repondre = envoiEnRoute();
    unmount();
    // La fenêtre rouverte a repris la saisie, et la personne a continué.
    const repris = { ...(brouillons.get('c1000001') as Brouillon) };
    brouillons.set('c1000001', repris);

    repondre();

    await waitFor(() => expect(onChange).toHaveBeenCalledOnce());
    expect(brouillons.get('c1000001')).toBe(repris);
  });

  it('une_autre_question_ne_s_enregistre_pas_et_dit_pourquoi', async () => {
    await ouvrir();
    taper(t.corriger_recto, 'kochen');
    fireEvent.click(screen.getByLabelText(t.corriger_non));
    enregistrer();

    expect((await screen.findByRole('alert')).textContent).toBe(t.corriger_autre_question);
    expect(envois()).toEqual([]);
  });

  it('une_aide_seule_s_enregistre_sans_question', async () => {
    await ouvrir({ suite: [json(lue({ aide: 'neu' }))] });
    expect(screen.queryByText(t.corriger_meme_question)).toBeNull();
    taper(t.corriger_aide, 'neu');
    expect(screen.queryByText(t.corriger_meme_question)).toBeNull();
    enregistrer();

    await screen.findByRole('status');
    expect(envois()[0][1]).toEqual({ champs: { aide: { avant: null, apres: 'neu' } } });
  });

  it('demande_de_relire_ce_qui_suit_l_ancienne_reponse', async () => {
    const definition = { indispensables: ['waschen', 'schälen'] };
    await ouvrir({ carte: lue({ definition }), suite: [json(lue({ verso: 'x', definition }))] });
    taper(t.corriger_verso, 'x');
    fireEvent.click(screen.getByLabelText(t.corriger_oui));
    const replie = document.querySelector('details') as HTMLDetailsElement;
    expect(replie.open).toBe(false);
    cliquer(t.corriger_montrer);
    expect(replie.open).toBe(true);

    enregistrer();
    expect((await screen.findByRole('alert')).textContent).toBe(t.corriger_dis_si_relu);
    expect(envois()).toEqual([]);

    fireEvent.click(screen.getByLabelText(t.corriger_relu));
    enregistrer();
    await screen.findByRole('status');
    expect(envois()).toHaveLength(1);
  });

  it('les_questions_d_application_se_lisent_et_font_relire', async () => {
    await ouvrir({
      unite: {
        questions: [{ id: 'qn000001', niveau: 'discerner', question: 'Wann?', reponse: 'Zuerst.' }],
      },
    });
    expect(screen.getByText(/Wann\?/).textContent).toContain('Zuerst.');
    taper(t.corriger_verso, 'x');
    expect(screen.getByText(t.corriger_a_relire)).toBeTruthy();
  });

  it('ce_qui_manque_se_dit_sans_demander_au_serveur', async () => {
    await ouvrir();
    enregistrer();
    expect((await screen.findByRole('alert')).textContent).toBe(t.corriger_rien);

    taper(t.corriger_points, 'nur einer');
    enregistrer();

    const alerte = await screen.findByRole('alert');
    expect(alerte.textContent).toContain(t.corriger_raison_points);
    expect(alerte.textContent).toContain(t.corriger_champ_definition);
    expect(document.querySelector('details')?.open).toBe(true);
    expect(screen.getByLabelText(t.corriger_points).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText(t.corriger_aide).hasAttribute('aria-invalid')).toBe(false);
    expect(envois()).toEqual([]);
  });

  it('un_refus_du_serveur_se_dit_en_mots_simples_et_garde_le_texte', async () => {
    const refus = [
      { champ: 'distracteurs', raison: 'choix_juste' },
      { champ: null, raison: 'autre_carte' },
    ];
    const { onChange } = await ouvrir({
      suite: [json({ erreur: 'correction_refusee', refus }, 422)],
    });
    taper(t.corriger_fausses_reponses, 'Gemüse vorbereiten');
    enregistrer();

    const alerte = await screen.findByRole('alert');
    expect([...alerte.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      `${t.corriger_champ_distracteurs}: ${t.corriger_raison_choix_juste}`,
      t.corriger_raison_autre_carte,
    ]);
    expect(valeurDe(t.corriger_fausses_reponses)).toBe('Gemüse vorbereiten');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('une_carte_changee_entre_temps_montre_les_deux_textes_sans_rien_ecraser', async () => {
    const valeurs = { ...VALEURS, recto: 'neue Frage', aide: 'von anderen' };
    await ouvrir({
      suite: [json({ erreur: 'carte_changee', valeurs }, 409), json(lue(valeurs))],
    });
    taper(t.corriger_aide, 'von mir');
    enregistrer();

    expect((await screen.findByRole('alert')).textContent).toBe(t.corriger_changee);
    expect(screen.getByText('von anderen', { selector: '.conflit .lignes' })).toBeTruthy();
    expect(valeurDe(t.corriger_aide)).toBe('von mir');
    // Ce que la personne n'avait pas touché prend le texte d'aujourd'hui.
    expect(valeurDe(t.corriger_recto)).toBe('neue Frage');

    cliquer(t.corriger_prendre_l_autre);
    expect(valeurDe(t.corriger_aide)).toBe('von anderen');
    expect(screen.queryByText(t.corriger_conflit)).toBeNull();
  });

  it('enregistrer_de_nouveau_envoie_le_texte_neuf_comme_celui_montre', async () => {
    const valeurs = { ...VALEURS, aide: 'von anderen' };
    await ouvrir({
      suite: [json({ erreur: 'carte_changee', valeurs }, 409), json(lue({ aide: 'von mir' }))],
    });
    taper(t.corriger_aide, 'von mir');
    enregistrer();
    await screen.findByText(t.corriger_changee);
    enregistrer();
    await screen.findByRole('status');

    expect(envois()[1][1]).toEqual({
      champs: { aide: { avant: 'von anderen', apres: 'von mir' } },
    });
    expect(screen.queryByText(t.corriger_conflit)).toBeNull();
  });

  it('sans_reseau_le_dit_et_garde_le_texte_une_fois_rouverte', async () => {
    const { brouillons, unmount } = await ouvrir({ suite: [new TypeError('réseau')] });
    taper(t.corriger_aide, 'bleibt');
    enregistrer();
    expect((await screen.findByRole('alert')).textContent).toBe(t.corriger_hors_ligne);
    expect(valeurDe(t.corriger_aide)).toBe('bleibt');
    unmount();

    await ouvrir({ brouillons, carte: lue({ recto: 'inzwischen anders' }) });

    expect(valeurDe(t.corriger_aide)).toBe('bleibt');
    expect(valeurDe(t.corriger_recto)).toBe('inzwischen anders');
  });

  it('un_texte_remis_comme_avant_n_est_plus_un_brouillon', async () => {
    const { brouillons } = await ouvrir();
    taper(t.corriger_aide, 'x');
    taper(t.corriger_aide, '');
    expect(brouillons.size).toBe(0);
  });

  it('une_carte_qui_ne_se_lit_pas_se_redemande', async () => {
    serveur.mockRejectedValueOnce(new TypeError('réseau'));
    serveur.mockResolvedValueOnce(json({ erreur: 'introuvable' }, 404));
    serveur.mockResolvedValueOnce(json(lue()));
    rendreDansLeCours(
      <CorrigerCarte
        personne={ALICE}
        carte={unite}
        brouillons={new Map()}
        onFermer={vi.fn()}
        onChange={vi.fn()}
      />,
      contexte,
    );
    await screen.findByText(t.corriger_hors_ligne);
    cliquer(t.corriger_reessayer);
    await screen.findByText(t.corriger_introuvable);
    cliquer(t.corriger_reessayer);
    await screen.findByLabelText(t.corriger_recto);
  });

  it('annule_une_de_ses_corrections', async () => {
    const rendue = lue({ verso: 'Gemüse waschen' }, [{ ...SIENNE, etat: 'annulee' }]);
    const { onChange } = await ouvrir({ carte: lue({}, [SIENNE]), suite: [json(rendue)] });
    cliquer(t.corriger_annuler.replace('{jour}', '02.01.2027'));

    expect((await screen.findByRole('status')).textContent).toBe(t.corriger_annulee);
    expect(envois()).toEqual([
      [`/api/cours/${contexte.cours.cours.id}/corrections/co-1/annulation`, undefined],
    ]);
    expect(valeurDe(t.corriger_verso)).toBe('Gemüse waschen');
    expect(onChange).toHaveBeenCalledOnce();
    expect(screen.queryByText(/02\.01\.2027 zurücknehmen/)).toBeNull();
  });

  it('une_question_ne_propose_pas_ce_qui_sert_l_autre_sens', async () => {
    await ouvrir({ unite: { type: 'q' } });
    expect(screen.queryByLabelText(t.corriger_reponses)).toBeNull();
    expect(screen.queryByLabelText(t.corriger_faux_termes)).toBeNull();
    cleanup();
    await ouvrir({ unite: { type: 'k' } });
    expect(screen.getByLabelText(t.corriger_reponses)).toBeTruthy();
    expect(screen.getByLabelText(t.corriger_faux_termes)).toBeTruthy();
  });

  it('ferme_et_ne_laisse_aucune_touche_a_la_carte', async () => {
    const juger = vi.fn();
    function Carte() {
      useTouches({ '1': juger }, true);
      return null;
    }
    rendreDansLeCours(<Carte />, contexte);
    const { onFermer } = await ouvrir();
    const fermer = screen.getByRole('button', { name: t.corriger_fermer });
    fireEvent.keyDown(fermer, { key: '1' });
    expect(juger).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: '1' });
    expect(juger).toHaveBeenCalledOnce();
    fireEvent.click(fermer);
    await waitFor(() => expect(onFermer).toHaveBeenCalled());
  });
});
