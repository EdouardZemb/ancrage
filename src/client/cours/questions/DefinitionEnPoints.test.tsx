// @vitest-environment happy-dom
/*
 * Une définition en points (lot N6), dans les vrais onglets : les trois sortes, le verdict et sa raison, ce
 * qui entre au journal, et ce qui retient la séance. La règle du verdict est éprouvée au domaine.
 */
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { DefinitionEnPoints } from '../../../domaine/contenu/modele.js';
import { coursAvecChampsDeCarte, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import { boutonsDeLaBarre } from '../barre-de-reponse.fixture.js';
import {
  contexteDeTest,
  rendreDansUnCoursNavigable,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { type ContexteCours, useCours } from '../contexte-cours.js';
import { Cartes } from '../onglets/Cartes.js';
import { type EtatDeHeute, Heute, verdictAffiche } from '../onglets/Heute.js';
import { CarteDeLHorizon } from '../onglets/Horizon.js';
import { cliquer, descriptionDe, touche } from '../onglets/onglets.fixture.js';
import { cartesEnCours, heuteEnCours } from '../seances-en-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { EcranDeDescente } from './EcranDeDescente.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte } from './QuestionCarte.js';

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const LEBER = 'c1000002';

const PUMPE = 'es pumpt Blut';
const MUSKEL = 'es ist ein Muskel';
const LINKS = 'es liegt eher links';
const FILTERT = 'es filtert das Blut';
const RUHT = 'es ruht nachts';
const POURQUOI = 'Das macht die Niere.';
const DEFINITION: DefinitionEnPoints = {
  indispensables: [PUMPE, MUSKEL],
  enPlus: [LINKS],
  aNePasDire: [{ texte: FILTERT, pourquoi: POURQUOI }, { texte: RUHT }],
};

const contexteEnPoints = (
  champs: Record<string, unknown> = {},
  options: Parameters<typeof contexteDeTest>[0] = {},
) =>
  contexteDeTest({
    cours: coursAvecChampsDeCarte(coursServiDeTest(), HERZ, { definition: DEFINITION, ...champs }),
    ...options,
  });

const uniteDe = (contexte: ContexteCours, id: string) => {
  const unite = contexte.cours.unites.find((u) => u.id === id);
  if (unite === undefined) throw new Error(`pas d'unité ${id}`);
  return unite;
};

/** L'onglet des cartes, dont la série commence par ces unités. */
function poser(contexte: ContexteCours, ...ids: string[]) {
  const file = ids.map((id) => uniteDe(contexte, id));
  rendreDansUnCoursVivant(
    <Cartes seanceImposee={{ file, faites: 0, justes: 0 } as unknown as SeanceCartes} />,
    contexte,
  );
  return contexte;
}

const caseDe = (texte: string) => screen.getByRole('checkbox', { name: texte }) as HTMLInputElement;
const cocher = (...textes: string[]) => {
  for (const texte of textes) fireEvent.click(caseDe(texte));
};
const verdict = () => document.querySelector('.compte')?.textContent;
const manquent = (n: number) => formater(t.definition_manque_n, { n });
const continuer = () => screen.getByRole('button', { name: t.niveau_continuer });

beforeEach(() => {
  history.replaceState(null, '', '/cours/cs000001/karten');
});
afterEach(cleanup);

it('la_carte_retournee_montre_ses_points_par_sorte_a_la_place_de_sa_phrase', () => {
  const contexte = poser(contexteEnPoints(), HERZ);
  // Avant, rien n'en paraît, et la ligne des touches ne promet pas « 1 » ni « 2 ».
  expect(screen.queryByRole('checkbox', { name: PUMPE })).toBeNull();
  expect(document.querySelector('.kbd')?.textContent).toBe(t.niveau_touches);
  cliquer(t.cartes_retourner);

  const sortes = within(screen.getByRole('group', { name: t.niveau_points })).getAllByRole('group');
  expect(
    sortes.map((groupe) => [
      groupe.querySelector('legend')?.textContent,
      within(groupe)
        .getAllByRole('checkbox')
        .map((c) => c.closest('label')?.textContent),
    ]),
  ).toEqual([
    [t.definition_indispensable, [PUMPE, MUSKEL]],
    [t.definition_en_plus, [LINKS]],
    [`✗ ${t.definition_a_ne_pas_dire}`, [FILTERT, RUHT]],
  ]);
  for (const c of screen.getAllByRole('checkbox', { checked: true })) {
    // Seule la case « Begriffe eintippen » des choix peut l'être.
    expect(c.closest('.points')).toBeNull();
  }
  expect(document.body.textContent).not.toContain(uniteDe(contexte, HERZ).reponse);
  expect(document.querySelector('.card')?.textContent).toContain('Herz');
  expect(document.querySelector('.card')?.textContent).toContain(t.cartes_neuve);
  expect(document.activeElement).toBe(caseDe(PUMPE));
  expect(boutonsDeLaBarre()).toEqual([t.niveau_continuer]);
  expect(document.querySelector('.kbd')?.textContent).toBe(t.niveau_touches_points);
});

it('une_sorte_absente_ne_se_montre_pas', () => {
  poser(contexteEnPoints({ definition: { indispensables: [PUMPE, MUSKEL] } }), HERZ);
  cliquer(t.cartes_retourner);
  expect(screen.queryByRole('group', { name: t.definition_en_plus })).toBeNull();
  expect(document.querySelectorAll('.points .sorte')).toHaveLength(1);
});

it('le_verdict_suit_chaque_case_et_dit_pourquoi', () => {
  poser(contexteEnPoints(), HERZ);
  cliquer(t.cartes_retourner);
  expect(verdict()).toBe(manquent(2));
  cocher(LINKS);
  expect(verdict()).toBe(manquent(2));
  cocher(PUMPE);
  expect(verdict()).toBe(t.definition_manque_1);
  cocher(RUHT);
  expect(verdict()).toBe(t.definition_manque_et_faux_1);
  cocher(PUMPE);
  expect(verdict()).toBe(formater(t.definition_manque_et_faux_n, { n: 2 }));
  cocher(PUMPE, MUSKEL);
  expect(verdict()).toBe(t.definition_faux);
  cocher(RUHT);
  expect(verdict()).toBe(t.definition_su);
  // Il est dans la barre, où il se lit quelle que soit la place de la page.
  expect(document.querySelector('.barre-reponse .compte')?.textContent).toBe(t.definition_su);
  expect(descriptionDe(continuer())).toBe(t.definition_su);
});

it('la_raison_d_un_point_faux_ne_vient_qu_une_fois_coche', () => {
  poser(contexteEnPoints(), HERZ);
  cliquer(t.cartes_retourner);
  expect(screen.queryByText(POURQUOI)).toBeNull();
  // La zone qui l'annoncera est déjà là, vide.
  expect(document.querySelectorAll('.pourquoi[role="status"]')).toHaveLength(1);
  expect(caseDe(FILTERT).getAttribute('aria-describedby')).toBeNull();
  cocher(FILTERT);
  expect(descriptionDe(caseDe(FILTERT))).toBe(POURQUOI);
  cocher(FILTERT);
  expect(screen.queryByText(POURQUOI)).toBeNull();
});

it.each([
  { quoi: 'sue', coches: [PUMPE, MUSKEL], juste: true },
  { quoi: 'incomplete', coches: [PUMPE, LINKS], juste: false },
  { quoi: 'fausse', coches: [PUMPE, MUSKEL, FILTERT], juste: false },
])('une_definition_$quoi_se_range_comme_une_carte_retournee', ({ coches, juste }) => {
  const contexte = poser(contexteEnPoints(), HERZ, LEBER);
  cliquer(t.cartes_retourner);
  cocher(...coches);
  expect(contexte.enregistrer).not.toHaveBeenCalled();
  fireEvent.click(continuer());
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(HERZ, juste, 'retournee');
  // La carte suivante arrive neuve, sans points.
  expect(document.querySelector('.card .front')?.textContent).toBe('Leber');
  expect(document.querySelector('.points')).toBeNull();
  touche(' ');
  expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
});

it('les_touches_qui_jugent_une_carte_ne_jugent_pas_des_points', () => {
  const contexte = poser(contexteEnPoints(), HERZ);
  touche(' ');
  touche('2');
  touche('1');
  expect(contexte.enregistrer).not.toHaveBeenCalled();
  // Encore tenues après le retournement, ni Espace ni Entrée n'ont d'effet ; une vraie frappe, si.
  for (const key of [' ', 'Enter']) {
    expect(fireEvent.keyDown(caseDe(PUMPE), { key, repeat: true })).toBe(false);
    expect(fireEvent.keyDown(caseDe(PUMPE), { key })).toBe(true);
  }
  expect(fireEvent.keyDown(caseDe(PUMPE), { key: 'Tab', repeat: true })).toBe(true);
});

it('l_ecran_n_ecoute_pas_le_second_toucher_du_retournement', () => {
  delete document.body.dataset.coursSourd;
  poser(contexteEnPoints(), HERZ);
  expect(document.body.dataset.coursSourd).toBeUndefined();
  cliquer(t.cartes_retourner);
  expect(document.body.dataset.coursSourd).toBe('');
});

it('la_reponse_rangee_l_ecran_n_ecoute_ni_un_second_toucher_ni_entree_encore_tenue', () => {
  poser(contexteEnPoints(), HERZ, `${LEBER}:inverse`);
  cliquer(t.cartes_retourner);
  delete document.body.dataset.coursSourd;
  fireEvent.click(continuer());
  expect(document.body.dataset.coursSourd).toBe('');
  // La carte d'après a le focus dans son champ : la touche tenue n'y juge pas une saisie vide.
  const champ = screen.getByLabelText(t.cartes_saisie_etiquette);
  const vues: boolean[] = [];
  champ.addEventListener('keydown', (e) => vues.push((e as KeyboardEvent).repeat));
  expect(fireEvent.keyDown(champ, { key: 'Enter', repeat: true })).toBe(false);
  expect(vues).toEqual([]);
  fireEvent.keyUp(champ, { key: 'Enter' });
  fireEvent.keyDown(champ, { key: 'x' });
  fireEvent.keyDown(champ, { key: 'x', repeat: true });
  expect(vues).toEqual([false, true]);
});

it('une_frappe_neuve_leve_la_retenue_sans_attendre_la_touche_relachee', () => {
  poser(contexteEnPoints(), HERZ, `${LEBER}:inverse`);
  cliquer(t.cartes_retourner);
  fireEvent.click(continuer());
  const champ = screen.getByLabelText(t.cartes_saisie_etiquette);
  expect(fireEvent.keyDown(champ, { key: 'x' })).toBe(true);
  expect(fireEvent.keyDown(champ, { key: 'x', repeat: true })).toBe(true);
});

it('l_autre_sens_garde_su_et_pas_su', () => {
  const contexte = poser(contexteEnPoints(), `${HERZ}:inverse`);
  const saisie = screen.getByLabelText(t.cartes_saisie) as HTMLInputElement;
  if (saisie.checked) fireEvent.click(saisie);
  cliquer(t.cartes_retourner);
  expect(boutonsDeLaBarre()).toEqual([t.cartes_pas_su, t.cartes_su]);
  touche('2');
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(
    `${HERZ}:inverse`,
    true,
    'retournee',
  );
});

it('l_aide_la_confusion_et_le_signalement_de_la_carte_restent', () => {
  const contexte = poser(contexteEnPoints({ aide: 'Bumm, bumm.', confonduAvec: LEBER }), HERZ);
  cliquer(t.cartes_retourner);
  const aide = document.querySelector('.aide')?.textContent;
  expect(aide).toContain('Bumm, bumm.');
  expect(aide).toContain('Leber');
  cliquer(t.signaler);
  cliquer(t.signaler_faute_de_frappe);
  expect(contexte.signalements.signaler).toHaveBeenCalledWith(HERZ, 'faute_de_frappe');
});

it('difficile_la_carte_se_lit_a_cote_de_sa_jumelle', () => {
  const evenements = Array.from({ length: 9 }, (_, n) =>
    reponseDeTest(n, HERZ, n === 0, `2026-09-0${n + 1}`),
  );
  poser(contexteEnPoints({ confonduAvec: LEBER }, { evenements }), HERZ);
  cliquer(t.cartes_retourner);
  expect([...document.querySelectorAll('.jumelles dt')].map((dt) => dt.textContent)).toEqual([
    'Herz',
    'Leber',
  ]);
});

it('le_mecanisme_s_ouvre_et_la_carte_revient_avec_ses_points_coches', () => {
  poser(contexteEnPoints({ explication: { idee: [{ texte: 'Es drückt.' }] } }), HERZ);
  cliquer(t.cartes_retourner);
  cocher(MUSKEL);
  cliquer(t.mecanisme_ouvrir);
  expect(document.querySelector('.points')).toBeNull();
  cliquer(t.mecanisme_retour);
  expect(caseDe(MUSKEL).checked).toBe(true);
  expect(caseDe(PUMPE).checked).toBe(false);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: t.mecanisme_ouvrir }));
  // Un réglage touché ensuite garde le focus : le premier point ne le prend pas.
  const saisie = screen.getByLabelText(t.cartes_saisie);
  saisie.focus();
  fireEvent.click(saisie);
  expect(document.activeElement).toBe(saisie);
});

it('la_descente_et_l_horizon_posent_les_memes_points', () => {
  const contexte = contexteEnPoints();
  const unite = uniteDe(contexte, HERZ);
  const carte: EtatDeCarte = { ...ETAT_DE_CARTE_NEUF, retournee: true, coches: [0, 1] };
  const jugees: [string, boolean][] = [];
  const onReponse = ({ id }: { id: string }, juste: boolean) => jugees.push([id, juste]);
  for (const ecran of [
    <EcranDeDescente
      key="descente"
      ouverte={{ chemin: { haltes: [], question: unite, repondues: [] }, carte }}
      onChemin={() => {}}
      onReponse={onReponse}
    />,
    <CarteDeLHorizon
      key="horizon"
      posee={{ notion: unite, depuis: unite, carte }}
      onEtat={() => {}}
      onReponse={onReponse}
      revenir={() => {}}
    />,
  ]) {
    rendreDansUnCoursVivant(ecran, contexte);
    expect(verdict()).toBe(t.definition_su);
    fireEvent.click(continuer());
    cleanup();
  }
  expect(jugees).toEqual([
    [HERZ, true],
    [HERZ, true],
  ]);
});

it('des_points_montres_retiennent_la_serie_des_cartes_avant_toute_case', () => {
  const seance = { faites: 0, file: [{}] };
  const retournee: EtatDeCarte = { ...ETAT_DE_CARTE_NEUF, retournee: true };
  expect(cartesEnCours({ seance, carte: retournee })).toBe(false);
  expect(cartesEnCours({ seance, carte: { ...retournee, coches: [] } })).toBe(true);
  expect(cartesEnCours({ seance: { faites: 0, file: [] }, carte: { coches: [] } })).toBe(false);
});

let numero = 0;
const reponse = (unite: string, jour: string): Evenement => {
  numero += 1;
  return reponseDeTest(numero, unite, true, jour);
};

/** Un autre onglet, où l'on répond à « Leber ». */
function Ailleurs() {
  const { enregistrer } = useCours();
  return (
    <button type="button" onClick={() => void enregistrer(LEBER, true, 'choix')}>
      savoir Leber
    </button>
  );
}

it('dans_heute_des_points_montres_tiennent_malgre_un_detour_et_une_reponse_d_ailleurs', () => {
  const memoire = new Map<string, unknown>();
  const contexte = contexteEnPoints(
    {},
    { memoire, evenements: [reponse(HERZ, '2026-08-01'), reponse(LEBER, '2026-08-01')] },
  );
  contexte.hasard = () => 0;
  contexte.cours.cours.leitner = { ...contexte.cours.cours.leitner, nouvellesParSeance: 0 };
  const { aller } = rendreDansUnCoursNavigable(
    { heute: () => <Heute />, apercu: () => <Ailleurs /> },
    'heute',
    contexte,
  );
  const etat = () => memoire.get('heute') as EtatDeHeute;
  for (let rang = 0; rang < 3; rang++) {
    if (document.querySelector('.card .front')?.textContent === 'Herz') break;
    aller('apercu');
    cliquer('savoir Leber');
    aller('heute');
  }
  expect(document.querySelector('.card .front')?.textContent).toBe('Herz');
  expect([heuteEnCours(etat()), verdictAffiche(etat())]).toEqual([false, false]);
  cliquer(t.cartes_retourner);
  // Avant toute case : ce qui entoure la carte ne bouge plus sous le doigt.
  expect([heuteEnCours(etat()), verdictAffiche(etat())]).toEqual([true, true]);
  cocher(MUSKEL);
  const { cle } = etat();
  aller('apercu');
  cliquer('savoir Leber');
  aller('heute');
  expect(etat().cle).toBe(cle);
  expect(caseDe(MUSKEL).checked).toBe(true);
  cocher(PUMPE);
  fireEvent.click(continuer());
  expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, true, 'retournee');
});
