// @vitest-environment happy-dom
/*
 * « So funktioniert es » (lot N5) : le bouton une fois la réponse vue, l'écran à la place de la question,
 * et le retour à la carte, pas encore jugée. Les onglets sont les vrais, sur le cours de test.
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { coursAvecChampsDeCarte, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../../domaine/cours/prepare.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import {
  AllerRetour,
  contexteDeTest,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { Cartes } from '../onglets/Cartes.js';
import { Examen } from '../onglets/Examen.js';
import { Heute } from '../onglets/Heute.js';
import { CarteDeLHorizon } from '../onglets/Horizon.js';
import { cliquer, touche } from '../onglets/onglets.fixture.js';
import { Quiz } from '../onglets/Quiz.js';
import { Recherche } from '../onglets/Recherche.js';
import { cartesEnCours, heuteEnCours } from '../seances-en-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { EcranDeDescente } from './EcranDeDescente.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte } from './QuestionCarte.js';
import { QuestionHaute } from './QuestionHaute.js';

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const LEBER = 'c1000002';
const NIERE = 'c1000003';

const EXPLICATION = {
  idee: [
    {
      titre: 'Eine Pumpe',
      texte: 'Es zieht sich zusammen und drückt.',
      dessin: { viewbox: '0 0 40 20', dessin: '<rect class="o" width="9" height="9"/>' },
    },
  ],
  formule: [
    {
      texte: 'So viel fliesst.',
      formule: 'F = s × v',
      symboles: [
        { signe: 'F', nom: 'der Fluss' },
        { signe: 's', nom: 'die Schläge' },
        { signe: 'v', nom: 'das Volumen' },
      ],
      calcul: ['F = 60 × 7', 'F = 420'],
      tableau: { colonnes: ['Schläge', 'Fluss'], lignes: [['60', '420']] },
    },
  ],
  theorie: [{ texte: 'Der Druck treibt alles an.' }],
  retenir: [LEBER, 'zz000000', NIERE],
};

const coursExplique = (explication: unknown = EXPLICATION) =>
  coursAvecChampsDeCarte(coursServiDeTest(), HERZ, { explication });

const contexteExplique = (options: Parameters<typeof contexteDeTest>[0] = {}) =>
  contexteDeTest({ cours: coursExplique(), ...options });

/** L'onglet des cartes, dont la série commence par ces unités. */
function cartes(contexte: ContexteCours, ...ids: string[]) {
  const file = ids.map((id) => contexte.cours.unites.find((unite) => unite.id === id));
  return <Cartes seanceImposee={{ file, faites: 0, justes: 0 } as unknown as SeanceCartes} />;
}

const comment = () => screen.queryByRole('button', { name: t.mecanisme_ouvrir });
const ouvert = () => document.querySelector('.mecanisme');
const etage = (nom: string) => screen.getByRole('button', { name: nom });

/** Retourne la carte de tête, et ouvre son explication. */
function ouvrir(): void {
  touche(' ');
  cliquer(t.mecanisme_ouvrir);
}

const poser = (contexte: ContexteCours, onglet: ComponentChild) => {
  const rendu = rendreDansUnCoursVivant(onglet, contexte);
  return { ...rendu, contexte };
};

beforeEach(() => {
  history.replaceState(null, '', '/cours/cs000001/karten');
});
afterEach(cleanup);

it('le_bouton_ne_vient_qu_une_fois_la_reponse_vue_et_seulement_avec_une_explication', () => {
  const contexte = contexteExplique();
  poser(contexte, cartes(contexte, HERZ, LEBER));
  expect(comment()).toBeNull();
  touche(' ');
  expect(comment()).not.toBeNull();
  touche('2');
  touche(' ');
  expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
  expect(comment()).toBeNull();
});

it('l_ecran_prend_la_place_de_la_question_et_du_choix_des_cartes', () => {
  const contexte = contexteExplique();
  poser(contexte, cartes(contexte, HERZ, LEBER));
  expect(screen.getByLabelText(t.cartes_saisie)).toBeTruthy();
  ouvrir();
  const titre = screen.getByRole('heading', { level: 2 });
  expect(titre.textContent).toBe(`${t.mecanisme_ouvrir} Herz`);
  expect(document.activeElement).toBe(titre);
  expect(document.querySelector('.card')).toBeNull();
  expect(screen.queryByLabelText(t.cartes_saisie)).toBeNull();
  expect(document.body.dataset.coursSourd).toBe('');
  // La question est démontée : ses touches ne jugent plus.
  touche('2');
  expect(contexte.enregistrer).not.toHaveBeenCalled();
});

it.each([
  ['le quiz', () => <Quiz />, () => {}],
  ["l'examen", () => <Examen />, () => cliquer(t.examen_starten)],
])('%s_ne_l_ouvre_pas_meme_une_fois_la_reponse_donnee', (_nom, onglet, commencer) => {
  const contexte = contexteExplique();
  // Toutes les cartes en ont une : celle que le tirage pose aussi.
  for (const { id } of contexte.cours.unites) {
    contexte.cours.cours.modules = coursAvecChampsDeCarte(contexte.cours.cours, id, {
      explication: EXPLICATION,
    }).modules;
  }
  contexte.cours = preparerCours(contexte.cours.cours);
  expect(contexte.cours.unites.every((unite) => unite.explication !== undefined)).toBe(true);
  poser(contexte, onglet());
  commencer();
  expect(comment()).toBeNull();
  const option = document.querySelector<HTMLElement>('.options button');
  expect(option).not.toBeNull();
  fireEvent.click(option as HTMLElement);
  expect(comment()).toBeNull();
});

it('les_etages_se_choisissent_et_se_suivent', () => {
  const contexte = contexteExplique();
  poser(contexte, cartes(contexte, HERZ));
  ouvrir();
  expect(screen.getByRole('img', { name: 'Eine Pumpe' }).innerHTML).toContain('class="o"');
  expect(etage(t.mecanisme_idee).getAttribute('aria-pressed')).toBe('true');
  cliquer(formater(t.mecanisme_suite, { etage: t.mecanisme_formule }));
  expect(etage(t.mecanisme_idee).getAttribute('aria-pressed')).toBe('false');
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { level: 3, name: t.mecanisme_formule }),
  );
  expect(screen.getByText('F = s × v')).toBeTruthy();
  expect(screen.getAllByRole('term').map((signe) => signe.textContent)).toEqual(['F', 's', 'v']);
  expect(screen.getByText('F = 420')).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: 'Fluss' })).toBeTruthy();
  expect(screen.getByRole('cell', { name: '420' })).toBeTruthy();
  cliquer(t.mecanisme_theorie);
  expect(screen.getByText('Der Druck treibt alles an.')).toBeTruthy();
  expect(screen.queryByText('F = s × v')).toBeNull();
  // Le dernier étage n'a pas de suite.
  expect(screen.queryByRole('button', { name: /^Weiter: / })).toBeNull();
});

it('un_seul_etage_se_montre_sans_choix', () => {
  const contexte = contexteExplique({ cours: coursExplique({ idee: EXPLICATION.idee }) });
  poser(contexte, cartes(contexte, HERZ));
  ouvrir();
  expect(screen.queryByRole('button', { name: t.mecanisme_idee })).toBeNull();
  expect(document.querySelector('.a-retenir')).toBeNull();
});

it('les_cartes_a_retenir_se_deplient_avec_leur_boite_sans_les_liens_morts', () => {
  const contexte = contexteExplique({
    evenements: [reponseDeTest(1, LEBER, true, '2026-10-16')],
  });
  poser(contexte, cartes(contexte, HERZ));
  ouvrir();
  const lignes = [...document.querySelectorAll('.a-retenir details')];
  expect(lignes.map((ligne) => ligne.querySelector('summary')?.textContent)).toEqual([
    `Leber ${formater(t.cartes_boite, { n: 1 })}`,
    `Niere ${t.cartes_neuve}`,
  ]);
  const leber = contexte.cours.unites.find(({ id }) => id === LEBER);
  expect(lignes[0].querySelector('p')?.textContent).toBe(leber?.reponse);
});

it.each([
  ['le bouton', () => cliquer(t.mecanisme_retour)],
  ['Échap', () => touche('Escape')],
  ['« retour »', () => act(() => history.back())],
])('par_%s_la_carte_revient_retournee_et_pas_encore_jugee', async (_nom, fermer) => {
  const contexte = contexteExplique();
  poser(contexte, cartes(contexte, HERZ, LEBER));
  ouvrir();
  fermer();
  await waitFor(() => expect(ouvert()).toBeNull());
  expect(document.querySelector('.card .back')).not.toBeNull();
  expect(document.activeElement).toBe(comment());
  expect(contexte.enregistrer).not.toHaveBeenCalled();
  touche('2');
  expect(contexte.enregistrer).toHaveBeenCalledWith(HERZ, true, 'retournee');
  expect(document.querySelector('.card .front')?.textContent).toBe('Leber');
});

/** « Herz » à taper dans l'onglet des cartes. */
function poserASaisir(): void {
  const contexte = contexteExplique();
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...contexte.preferences.cartes, saisie: true },
  };
  poser(contexte, cartes(contexte, `${HERZ}:inverse`));
}

/** Tape un autre terme, et vérifie. */
function verifierUneFaute(): void {
  const champ = screen.getByLabelText(t.cartes_saisie_etiquette);
  fireEvent.input(champ, { target: { value: 'Leber' } });
  fireEvent.submit(champ.closest('form') as HTMLFormElement);
}

it('un_verdict_de_saisie_revient_tel_quel_sans_que_weiter_prenne_le_focus', () => {
  poserASaisir();
  expect(comment()).toBeNull();
  verifierUneFaute();
  expect(document.activeElement?.textContent).toBe(t.cartes_suivante);
  cliquer(t.mecanisme_ouvrir);
  // Le terme, quel que soit le sens posé.
  expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Herz');
  cliquer(t.mecanisme_retour);
  expect(document.querySelector('.verdict.ko s')?.textContent).toBe('Leber');
  expect(document.activeElement).toBe(comment());
});

it('les_points_coches_restent_coches', () => {
  const contexte = contexteExplique();
  const herz = contexte.cours.unites.find(({ id }) => id === HERZ);
  if (herz === undefined) throw new Error('Herz');
  let etat: EtatDeCarte = { ...ETAT_DE_CARTE_NEUF, retournee: true };
  const onReponse = vi.fn();
  const question = () => (
    <QuestionHaute
      unite={herz}
      question={{ id: 'q1', niveau: 'expliquer', question: 'Warum?', points: ['eins', 'zwei'] }}
      etat={etat}
      onEtat={(suite) => {
        etat = suite;
      }}
      onReponse={onReponse}
    />
  );
  const refaire = () => {
    cleanup();
    poser(contexte, question());
  };
  refaire();
  fireEvent.click(screen.getByRole('checkbox', { name: 'zwei' }));
  refaire();
  cliquer(t.mecanisme_ouvrir);
  refaire();
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Herz');
  cliquer(t.mecanisme_retour);
  refaire();
  expect((screen.getByRole('checkbox', { name: 'zwei' }) as HTMLInputElement).checked).toBe(true);
  expect(document.activeElement).toBe(comment());
  expect(onReponse).not.toHaveBeenCalled();
});

it('un_detour_la_retrouve_ouverte', () => {
  const contexte = contexteExplique();
  const onglet = cartes(contexte, HERZ);
  poser(contexte, <AllerRetour>{onglet}</AllerRetour>);
  ouvrir();
  fireEvent.click(screen.getByTestId('ailleurs'));
  expect(ouvert()).toBeNull();
  fireEvent.click(screen.getByTestId('retour'));
  expect(ouvert()).not.toBeNull();
});

it('ouverte_puis_lue_elle_retient_la_mise_a_jour_avant_toute_reponse', () => {
  const file = [{}];
  const seance = { faites: 0, file };
  const carte = (mecanisme?: string) => ({ retournee: true, mecanisme });
  expect(cartesEnCours({ seance, carte: carte('ouvert') })).toBe(true);
  expect(cartesEnCours({ seance, carte: carte('lu') })).toBe(true);
  expect(cartesEnCours({ seance, carte: carte() })).toBe(false);
  const question = (mecanisme?: string) => ({ genre: 'carte', etat: carte(mecanisme) });
  expect(heuteEnCours({ seance, repondue: null, question: question('ouvert') })).toBe(true);
  expect(heuteEnCours({ seance, repondue: null, question: question('lu') })).toBe(true);
  expect(heuteEnCours({ seance, repondue: null, question: question() })).toBe(false);
});

it('dans_heute_elle_est_seule_et_la_carte_lue_ne_se_recompose_pas', () => {
  const contexte = contexteExplique({
    memoire: new Map<string, unknown>(),
    evenements: [reponseDeTest(1, HERZ, true, '2026-10-10')],
  });
  contexte.cours.cours.leitner = { ...contexte.cours.cours.leitner, nouvellesParSeance: 0 };
  contexte.cours.cours.sons = true;
  const rendu = poser(contexte, <Heute />);
  expect(document.querySelector('.card .front')?.textContent).toBe('Herz');
  expect(document.querySelector('details.rythme')).not.toBeNull();
  expect(screen.getByRole('button', { name: t.ecoute_ouvrir })).toBeTruthy();
  ouvrir();
  expect(document.querySelector('details.rythme')).toBeNull();
  expect(screen.queryByRole('button', { name: t.ecoute_ouvrir })).toBeNull();
  expect(screen.queryByRole('button', { name: t.heute_arreter })).toBeNull();
  expect(document.querySelector('.progressline')).not.toBeNull();
  // La sourdine de l'ouverture levée, la fermeture pose la sienne.
  delete document.body.dataset.coursSourd;
  cliquer(t.mecanisme_retour);
  expect(document.body.dataset.coursSourd).toBe('');
  // Relue, la carte compte comme un geste : l'arrêt se propose, elle reste retournée.
  expect(screen.getByRole('button', { name: t.heute_arreter })).toBeTruthy();
  expect(document.querySelector('.card .back')).not.toBeNull();
  rendu.unmount();
});

it('la_recherche_l_ouvre_sur_un_resultat_et_y_revient', async () => {
  const contexte = contexteExplique({ memoire: new Map<string, unknown>([['recherche', 'Her']]) });
  const defiler = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  poser(contexte, <Recherche />);
  const bouton = () => screen.getByRole('button', { name: `${t.mecanisme_ouvrir} Herz` });
  expect(screen.getAllByRole('button', { name: new RegExp(t.mecanisme_ouvrir) })).toHaveLength(1);
  fireEvent.click(bouton());
  const ecran = ouvert() as HTMLElement;
  expect(within(ecran).getByRole('heading', { level: 2 }).textContent).toContain('Herz');
  expect(screen.queryByRole('searchbox')).toBeNull();
  // Elle ne mène pas à la carte.
  expect(contexte.aller).not.toHaveBeenCalled();
  expect(contexte.seanceSousCle('recherche')).toBe(true);
  cliquer(t.mecanisme_retour_recherche);
  await waitFor(() => expect(ouvert()).toBeNull());
  expect(document.activeElement).toBe(bouton());
  // Le retour, une navigation, n'applique pas la mise à jour : la recherche serait perdue.
  expect(contexte.seanceSousCle('recherche')).toBe(true);
  expect(defiler).toHaveBeenCalled();
  defiler.mockRestore();
  fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'Herz' } });
  expect(contexte.seanceSousCle('recherche')).toBe(false);
});

it('apres_un_detour_la_recherche_retrouve_son_defilement', async () => {
  const contexte = contexteExplique({ memoire: new Map<string, unknown>([['recherche', 'Her']]) });
  const defiler = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const hauteur = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(316);
  poser(
    contexte,
    <AllerRetour>
      <Recherche />
    </AllerRetour>,
  );
  cliquer(`${t.mecanisme_ouvrir} Herz`);
  hauteur.mockReturnValue(0);
  fireEvent.click(screen.getByTestId('ailleurs'));
  fireEvent.click(screen.getByTestId('retour'));
  cliquer(t.mecanisme_retour_recherche);
  await waitFor(() => expect(ouvert()).toBeNull());
  expect(defiler).toHaveBeenLastCalledWith(0, 316);
  defiler.mockRestore();
  hauteur.mockRestore();
});

it('une_touche_restee_enfoncee_ne_rouvre_pas_l_explication', () => {
  const contexte = contexteExplique();
  poser(contexte, cartes(contexte, HERZ));
  touche(' ');
  const bouton = comment() as HTMLElement;
  // `fireEvent` rend faux quand l'action du navigateur, ici le clic, est refusée.
  expect(fireEvent.keyDown(bouton, { key: 'Enter' })).toBe(true);
  expect(fireEvent.keyDown(bouton, { key: 'Enter', repeat: true })).toBe(false);
});

it('la_saisie_changee_oublie_que_l_explication_a_ete_lue', () => {
  poserASaisir();
  verifierUneFaute();
  cliquer(t.mecanisme_ouvrir);
  cliquer(t.mecanisme_retour);
  // Décochée, puis recochée : le champ revient, vide.
  fireEvent.click(screen.getByLabelText(t.cartes_saisie));
  fireEvent.click(screen.getByLabelText(t.cartes_saisie));
  verifierUneFaute();
  expect(document.activeElement?.textContent).toBe(t.cartes_suivante);
});

it('la_carte_d_une_descente_ou_de_l_horizon_se_lit_seule', () => {
  const contexte = contexteExplique();
  const herz = contexte.cours.unites.find(({ id }) => id === HERZ) as UniteDeCarte;
  const leber = contexte.cours.unites.find(({ id }) => id === LEBER) as UniteDeCarte;
  const poserLaCarte = (carte: EtatDeCarte) => {
    cleanup();
    const chemin = {
      haltes: [{ unite: leber, notions: [herz] }],
      question: herz,
      repondues: [],
    };
    const rendu = poser(
      contexte,
      <>
        <EcranDeDescente ouverte={{ chemin, carte }} onChemin={vi.fn()} onReponse={vi.fn()} />
        <CarteDeLHorizon
          posee={{ notion: herz, depuis: leber, carte }}
          onEtat={vi.fn()}
          onReponse={vi.fn()}
          revenir={vi.fn()}
        />
      </>,
    );
    return rendu.container.querySelectorAll('.cran, .retour').length;
  };
  expect(poserLaCarte({ ...ETAT_DE_CARTE_NEUF, retournee: true })).toBe(4);
  expect(poserLaCarte({ ...ETAT_DE_CARTE_NEUF, retournee: true, mecanisme: 'ouvert' })).toBe(0);
});
