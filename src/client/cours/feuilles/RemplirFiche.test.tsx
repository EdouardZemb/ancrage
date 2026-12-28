// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { useMemo } from 'preact/hooks';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  coursAvecFicheAVenirDeTest,
  coursServiDeTest,
  ficheAVenirDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from '../../stockage/base-locale.fixture.js';
import type { BaseLocale } from '../../stockage/base-locale.js';
import { ALICE } from '../../stockage/evenements.fixture.js';
import { lireLesSaisies } from '../../stockage/saisies-locales.js';
import { contexteDeTest } from '../contexte-cours.fixture.js';
import {
  ContexteDuCours,
  etatDOngletSur,
  type PredicatsDeSeance,
  seanceDansLaMemoire,
} from '../contexte-cours.js';
import { Feuilles } from '../onglets/Feuilles.js';
import { avecLaProprieteAutocorrect, correctionDe } from '../sans-correction.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { useSaisies } from '../useSaisies.js';

avecLaProprieteAutocorrect();

/*
 * Le remplissage d'une fiche à venir (F4-E10), dans l'onglet des fiches, avec les vraies saisies de
 * l'appareil (`useSaisies`, sur la base du test). La fiche est celle du cours de test, avant sa
 * correction.
 */

const page = vi.hoisted(() => ({ base: undefined as BaseLocale | undefined }));
vi.mock('../../stockage/base-de-la-page.js', () => ({
  baseDeLaPage: async () => {
    if (page.base === undefined) throw new Error('base de test absente');
    return page.base;
  },
}));

const t = TEXTES_COURS.de;
const COURS = 'cs000001';
const FICHE = 'fe000001';

let memoire = new Map<string, unknown>();
let predicats: PredicatsDeSeance = new Map();

/** « Abgeben » d'une fiche corrigée : le vrai juge et range dans `useProgression`. */
const rendreLaFiche = vi.fn(async () => true);

/** Ce qui défait « sans rien autour », et la déclaration elle-même (U3-D1). */
const avecToutAutour = vi.fn();
const sansRienAutour = vi.fn(() => avecToutAutour);

function Cours(props: { servi: CoursServi }) {
  const saisies = useSaisies(ALICE, COURS, 0);
  const contexte = useMemo(
    () => ({
      ...contexteDeTest({ cours: props.servi, memoire }),
      useEtatDOnglet: etatDOngletSur(memoire, predicats),
      saisies,
      rendreLaFiche,
      sansRienAutour,
    }),
    [saisies, props.servi],
  );
  return (
    <ContexteDuCours.Provider value={contexte}>
      <Feuilles />
    </ContexteDuCours.Provider>
  );
}

/** L'onglet des fiches, la mémoire des onglets remise à zéro : un nouveau montage. */
async function afficher(
  servi: CoursServi = coursAvecFicheAVenirDeTest(),
  marque: string = t.feuilles_vor_der_korrektur,
): Promise<void> {
  memoire = new Map();
  predicats = new Map();
  render(<Cours servi={servi} />);
  await screen.findByText(marque);
  // La fiche ne s'ouvre qu'une fois ses saisies lues de l'appareil.
  const libelles = [t.feuilles_ausfuellen, t.feuilles_weiter_ausfuellen, t.feuilles_ansehen];
  await waitFor(() => {
    const bouton = screen.getByRole('button', { name: new RegExp(`^(${libelles.join('|')})$`) });
    expect((bouton as HTMLButtonElement).disabled).toBe(false);
  });
}

async function saisies() {
  return lireLesSaisies(page.base as BaseLocale, ALICE, COURS, FICHE);
}

/** La valeur rangée de l'élément, une fois rangée. */
async function rangee(element: string, valeur: unknown): Promise<void> {
  await waitFor(async () => expect((await saisies()).elements[element]?.valeur).toEqual(valeur));
}

function weiter(): void {
  fireEvent.click(screen.getByRole('button', { name: t.suivante }));
}

function bouton(nom: string, dans: HTMLElement = document.body): HTMLButtonElement {
  return within(dans).getByRole('button', { name: new RegExp(nom) }) as HTMLButtonElement;
}

function liste(terme: string): HTMLSelectElement {
  return screen.getByRole('combobox', { name: terme }) as HTMLSelectElement;
}

function champ(nom: string): HTMLInputElement {
  return screen.getByRole('textbox', { name: nom }) as HTMLInputElement;
}

beforeEach(async () => {
  rendreLaFiche.mockReset().mockResolvedValue(true);
  avecToutAutour.mockClear();
  sansRienAutour.mockClear();
  page.base = await ouvrirBaseDeTest();
});

afterEach(() => {
  cleanup();
  fermerLesBasesDeTest();
});

it('chaque_genre_se_saisit_se_range_aussitot_et_se_retrouve_apres_un_nouveau_montage', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));

  // Appariement : une liste déroulante par terme, les cibles dans l'ordre du papier.
  expect(screen.getByText('Schritt 1 von 8')).toBeTruthy();
  fireEvent.change(liste('Herz'), { target: { value: 'Organ im Brustkorb' } });
  await rangee('fb000001', 'Organ im Brustkorb');
  weiter();
  // Classement : une liste déroulante par élément.
  fireEvent.change(liste('brady-'), { target: { value: 'Tempo' } });
  await rangee('fb000005', 'Tempo');
  weiter();
  // QCM : des boutons d'option, sans « Prüfen » ni couleur de correction.
  fireEvent.click(bouton('schnell'));
  await rangee('fb000007', 'schnell');
  expect(bouton('schnell').getAttribute('aria-pressed')).toBe('true');
  expect(bouton('schnell').className).toBe('sel');
  weiter();
  // Vrai/faux : deux boutons par affirmation.
  fireEvent.click(bouton(t.feuille_falsch, groupeDe('Der Magen ist ein paariges Organ.')));
  await rangee('fb000009', false);
  fireEvent.click(bouton(t.feuille_richtig, groupeDe('Die Milz filtert das Blut.')));
  await rangee('fb000008', true);
  weiter();
  // Trous avec liste : une liste déroulante par trou, et non un bouton par mot (U1-D1) ; un trou
  // vide reste vide. La phrase a deux trous : chacun dit son rang.
  expect(screen.queryByRole('button', { name: /Niere/ })).toBeNull();
  expect(screen.getByText('Lücke 2')).toBeTruthy();
  fireEvent.change(liste('Lücke 2'), { target: { value: 'Niere' } });
  await rangee('fb000010', ['', 'Niere']);
  weiter();
  // Trous sans liste : un champ par trou. La phrase n'a qu'un trou : son rang n'apprend rien, et
  // ne se lit que dans le nom accessible du champ (U1-D2).
  expect(screen.queryByText('Lücke 1')).toBeNull();
  // Le clavier ne corrige pas une réponse, courte ou longue (U2-D21) ; ses majuscules restent.
  expect(correctionDe(champ('Lücke 1'))).toBe('off');
  expect(champ('Lücke 1').getAttribute('autocapitalize')).toBeNull();
  fireEvent.input(champ('Lücke 1'), { target: { value: 'tachy-' } });
  await rangee('fb000011', ['tachy-']);
  weiter();
  // Orthographe : un champ.
  fireEvent.input(champ('Richtig schreiben: Tachykardi'), { target: { value: 'Tachykardie' } });
  await rangee('fb000012', 'Tachykardie');
  weiter();
  // Question ouverte : un champ long.
  expect(correctionDe(champ('Wozu dient die Leber?'))).toBe('off');
  fireEvent.input(champ('Wozu dient die Leber?'), { target: { value: 'Sie entgiftet.' } });
  await rangee('fb000013', 'Sie entgiftet.');
  weiter();
  expect(screen.getByRole('button', { name: t.feuilles_abgeben })).toBeTruthy();
  // Nulle part une réponse, un « Prüfen », une correction.
  expect(screen.queryByText(/Grosse Drüse|Sie verarbeitet/)).toBeNull();

  cleanup();
  await afficher();
  fireEvent.click(await screen.findByRole('button', { name: t.feuilles_weiter_ausfuellen }));
  expect(liste('Herz').value).toBe('Organ im Brustkorb');
  weiter();
  expect(liste('brady-').value).toBe('Tempo');
  weiter();
  expect(bouton('schnell').getAttribute('aria-pressed')).toBe('true');
  weiter();
  weiter();
  expect(liste('Lücke 2').value).toBe('Niere');
  expect(liste('Lücke 1').value).toBe('');
  weiter();
  expect(champ('Lücke 1').value).toBe('tachy-');
  weiter();
  expect(champ('Richtig schreiben: Tachykardi').value).toBe('Tachykardie');
  weiter();
  expect(champ('Wozu dient die Leber?').value).toBe('Sie entgiftet.');
});

/** Le groupe de boutons sous la légende `legende`. */
function groupeDe(legende: string): HTMLElement {
  return screen.getByText(legende).closest('fieldset') as HTMLElement;
}

it('revenir_au_choix_vide_retire_la_saisie', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  fireEvent.change(liste('Herz'), { target: { value: 'Organ im Brustkorb' } });
  await rangee('fb000001', 'Organ im Brustkorb');
  // Le premier choix de la liste est vide : il retire la saisie.
  expect([liste('Herz').options[0].value, liste('Herz').options[0].text]).toEqual([
    '',
    t.feuilles_waehlen,
  ]);
  fireEvent.change(liste('Herz'), { target: { value: '' } });
  await waitFor(async () => expect(await saisies()).toStrictEqual({ rendue: false, elements: {} }));

  weiter();
  weiter();
  fireEvent.click(bouton('schnell'));
  await rangee('fb000007', 'schnell');
  // Toucher à nouveau l'option choisie la retire.
  fireEvent.click(bouton('schnell'));
  await rangee('fb000007', undefined);
  expect(bouton('schnell').getAttribute('aria-pressed')).toBe('false');
});

it('abgeben_demande_confirmation_fige_la_fiche_et_la_rouvre_en_lecture_seule', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  fireEvent.change(liste('Herz'), { target: { value: 'Organ im Brustkorb' } });
  await rangee('fb000001', 'Organ im Brustkorb');
  for (let i = 0; i < 8; i += 1) weiter();

  // « Ja, abgeben » paraît à la place d'« Abgeben » : un second toucher ne rend pas la fiche.
  const sourd = () => document.body.hasAttribute('data-cours-sourd');
  await waitFor(() => expect(sourd()).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben }));
  expect(sourd()).toBe(true);
  expect(screen.getByText(t.feuilles_abgeben_frage)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben_nein }));
  expect((await saisies()).rendue).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben }));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben_ja }));

  await waitFor(async () => expect((await saisies()).rendue).toBe(true));
  expect(await screen.findByText(t.feuilles_abgegeben)).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.feuilles_abgeben })).toBeNull();

  // Rouverte, elle se lit sans rien changer.
  quitterLaFiche();
  fireEvent.click(await screen.findByRole('button', { name: t.feuilles_ansehen }));
  expect(liste('Herz').value).toBe('Organ im Brustkorb');
  expect(liste('Herz').disabled).toBe(true);
});

function etape(n: number): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^Schritt ${n} von`) });
}

it('on_revient_a_une_etape_deja_commencee_et_la_saisie_y_est', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  expect(screen.queryByRole('button', { name: t.feuilles_vorherige })).toBeNull();
  fireEvent.change(liste('Herz'), { target: { value: 'Organ im Brustkorb' } });
  await rangee('fb000001', 'Organ im Brustkorb');
  weiter();
  await waitFor(() =>
    expect(etape(1).getAttribute('aria-label')).toBe('Schritt 1 von 8, angefangen'),
  );

  fireEvent.click(screen.getByRole('button', { name: t.feuilles_vorherige }));
  expect(liste('Herz').value).toBe('Organ im Brustkorb');
  expect(document.activeElement?.className).toBe('consigne');

  // N'importe quelle étape, dans n'importe quel ordre, jusqu'au dernier écran.
  fireEvent.click(etape(7));
  expect(champ('Richtig schreiben: Tachykardi')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ende }));
  // Les étapes encore ouvertes sont des boutons, qui y mènent (U1, partie C).
  const ouvertes = () => [...document.querySelectorAll<HTMLElement>('.done .etapes button')];
  expect(document.querySelector('.done')?.textContent).toContain('Schritte noch offen:');
  expect(ouvertes().map((b) => b.textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  fireEvent.click(ouvertes()[6]);
  expect(champ('Richtig schreiben: Tachykardi')).toBeTruthy();
  fireEvent.click(etape(1));
  expect(liste('Herz').value).toBe('Organ im Brustkorb');
});

it('weiter_ausfuellen_rouvre_la_premiere_etape_pas_finie', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  const termes = screen.getAllByRole('combobox') as HTMLSelectElement[];
  for (const terme of termes) {
    fireEvent.change(terme, { target: { value: terme.options[1].value } });
  }
  await waitFor(() => expect(etape(1).getAttribute('aria-label')).toBe('Schritt 1 von 8, fertig'));

  quitterLaFiche();
  fireEvent.click(await screen.findByRole('button', { name: t.feuilles_weiter_ausfuellen }));
  expect(screen.getByText('Schritt 2 von 8')).toBeTruthy();
});

it('un_genre_inconnu_est_saute', async () => {
  const fiche = ficheAVenirDeTest();
  const inconnue = { id: 'fa000099', genre: 'dessin', consigne: 'Zeichnen Sie.', traits: [] };
  fiche.parties[0].taches.unshift(inconnue as never);
  const servi = coursAvecFicheAVenirDeTest();
  servi.modules = servi.modules.map((module) =>
    module.type === 'feuille-a-venir' ? fiche : module,
  );
  await afficher(servi);
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  expect(screen.getByText('Schritt 1 von 8')).toBeTruthy();
  expect(screen.queryByText('Zeichnen Sie.')).toBeNull();
});

it('le_remplissage_n_est_pas_une_seance', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  fireEvent.change(liste('Herz'), { target: { value: 'Organ im Brustkorb' } });
  await rangee('fb000001', 'Organ im Brustkorb');
  weiter();
  expect(seanceDansLaMemoire(memoire, predicats)).toBeNull();
});

// --- Le premier passage d'une fiche corrigée (ancrage#241) ---

const WEISS_NICHT = t.feuilles_weiss_nicht;

/** « Weiss ich nicht » partout où l'étape affichée l'offre et où rien n'est rempli. */
function toutIgnorer(): void {
  for (const x of screen.queryAllByRole('combobox') as HTMLSelectElement[]) {
    if (x.value !== '') continue;
    const choix = Array.from(x.options).find(({ text }) => text === WEISS_NICHT);
    fireEvent.change(x, { target: { value: choix?.value } });
  }
  for (const x of screen.queryAllByRole('button', { name: WEISS_NICHT }) as HTMLButtonElement[]) {
    if (!x.disabled && x.getAttribute('aria-pressed') === 'false') fireEvent.click(x);
  }
}

async function ouvrirLaCorrigee(): Promise<void> {
  await afficher(coursServiDeTest(), t.feuilles_nicht_abgegeben);
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
}

it('une_fiche_corrigee_neuve_se_remplit_sans_rien_montrer_de_sa_correction', async () => {
  await ouvrirLaCorrigee();
  for (let i = 0; i < 8; i += 1) {
    expect(screen.queryByRole('button', { name: t.pruefen })).toBeNull();
    expect(screen.queryByRole('button', { name: t.feuilles_zeigen })).toBeNull();
    expect(screen.queryByText(/Sie verarbeitet/)).toBeNull();
    expect(document.querySelector('.verdict, .right, .wrong, .correction')).toBeNull();
    weiter();
  }
  // Rien n'est rempli : la fiche ne se rend pas encore.
  expect(screen.getByText(t.feuilles_erst_ausfuellen)).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.feuilles_abgeben })).toBeNull();
});

it('weiss_ich_nicht_remplit_un_element_et_se_retire', async () => {
  await ouvrirLaCorrigee();
  // Une liste déroulante l'offre parmi ses choix.
  toutIgnorer();
  await rangee('fb000001', null);
  expect(liste('Herz').selectedOptions[0].text).toBe(WEISS_NICHT);
  await waitFor(() => expect(etape(1).getAttribute('aria-label')).toBe('Schritt 1 von 8, fertig'));
  fireEvent.change(liste('Herz'), { target: { value: 'Organ im Brustkorb' } });
  await rangee('fb000001', 'Organ im Brustkorb');

  // Un QCM : le bouton se retire au second toucher, et une option choisie l'emporte.
  fireEvent.click(etape(3));
  fireEvent.click(bouton(WEISS_NICHT));
  await rangee('fb000007', null);
  expect(bouton(WEISS_NICHT).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(bouton(WEISS_NICHT));
  await rangee('fb000007', undefined);
  fireEvent.click(bouton(WEISS_NICHT));
  await rangee('fb000007', null);
  fireEvent.click(bouton('schnell'));
  await rangee('fb000007', 'schnell');
  // Rempli, l'élément ne se perd pas d'un geste de travers.
  await waitFor(() => expect(bouton(WEISS_NICHT).disabled).toBe(true));
  expect(bouton(WEISS_NICHT).getAttribute('aria-pressed')).toBe('false');

  // Des trous : retiré, il rend ce qui était commencé.
  fireEvent.click(etape(5));
  fireEvent.change(liste('Lücke 2'), { target: { value: 'Niere' } });
  await rangee('fb000010', ['', 'Niere']);
  fireEvent.click(bouton(WEISS_NICHT));
  await rangee('fb000010', null);
  fireEvent.click(bouton(WEISS_NICHT));
  await rangee('fb000010', ['', 'Niere']);
});

it('une_fiche_a_venir_n_offre_pas_weiss_ich_nicht', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  expect(Array.from(liste('Herz').options, ({ text }) => text)).not.toContain(WEISS_NICHT);
  fireEvent.click(etape(3));
  expect(screen.queryByRole('button', { name: WEISS_NICHT })).toBeNull();
});

it('toute_remplie_elle_se_rend_une_fois_et_ouvre_son_ergebnis', async () => {
  await ouvrirLaCorrigee();
  fireEvent.change(liste('Herz'), { target: { value: 'Organ der Harnbildung' } });
  await rangee('fb000001', 'Organ der Harnbildung');
  for (let i = 0; i < 8; i += 1) {
    toutIgnorer();
    weiter();
  }
  expect(await screen.findByText(t.feuilles_abgeben_korrektur)).toBeTruthy();
  let finir: (rangee: boolean) => void = () => {};
  rendreLaFiche.mockImplementation(
    () =>
      new Promise<boolean>((resoudre) => {
        finir = resoudre;
      }),
  );
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben }));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben_ja }));

  // Un second geste pendant l'enregistrement ne la rend pas deux fois.
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben }));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben_ja }));
  expect(rendreLaFiche).toHaveBeenCalledTimes(1);
  expect(document.querySelector('.resultats')).toBeNull();
  finir(true);

  // « Ergebnis » s'ouvre, avec ce qui vient d'être rendu sous la bonne réponse.
  await waitFor(() => expect(document.querySelector('.resultats')).toBeTruthy());
  expect(screen.getByText('Deine Antwort: Organ der Harnbildung')).toBeTruthy();
  expect(screen.getAllByText(`Deine Antwort: ${WEISS_NICHT}`)).toHaveLength(12);
});

it('un_abgeben_qui_echoue_laisse_la_fiche_ouverte_et_le_dit', async () => {
  await ouvrirLaCorrigee();
  for (let i = 0; i < 8; i += 1) {
    toutIgnorer();
    weiter();
  }
  rendreLaFiche.mockResolvedValue(false);
  fireEvent.click(await screen.findByRole('button', { name: t.feuilles_abgeben }));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben_ja }));

  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(document.querySelector('.resultats')).toBeNull();
  expect(screen.getByRole('button', { name: t.feuilles_abgeben })).toBeTruthy();
  expect(Object.keys((await saisies()).elements)).toHaveLength(13);
});

/** « ← », en haut d'une étape et du dernier écran, sous son nom (U3-D2). */
function quitterLaFiche(): void {
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_verlassen }));
}

/** Les classes des blocs de l'écran d'une fiche ouverte, dans l'ordre de la page. */
function blocs(): string[] {
  return [...(document.querySelector('section')?.children ?? [])].map((bloc) => bloc.className);
}

it('une_fiche_a_remplir_n_a_rien_autour_de_sa_premiere_etape_a_son_dernier_ecran_relue_aussi', async () => {
  await afficher();
  expect(sansRienAutour).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  expect(sansRienAutour).toHaveBeenCalledTimes(1);
  fireEvent.change(liste('Herz'), { target: { value: 'Organ im Brustkorb' } });
  await rangee('fb000001', 'Organ im Brustkorb');
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ende }));
  expect(document.querySelector('.done')).toBeTruthy();
  expect(avecToutAutour).not.toHaveBeenCalled();

  // Quitter rend la liste, avec tout autour, et la saisie est gardée.
  quitterLaFiche();
  expect(await screen.findByRole('button', { name: t.feuilles_weiter_ausfuellen })).toBeTruthy();
  expect(avecToutAutour).toHaveBeenCalledTimes(1);
  expect((await saisies()).elements.fb000001?.valeur).toBe('Organ im Brustkorb');

  // Rendue, elle se relit par le même écran : sans rien autour non plus.
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_weiter_ausfuellen }));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ende }));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben }));
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_abgeben_ja }));
  await waitFor(async () => expect((await saisies()).rendue).toBe(true));
  quitterLaFiche();
  expect(sansRienAutour).toHaveBeenCalledTimes(2);
  fireEvent.click(await screen.findByRole('button', { name: t.feuilles_ansehen }));
  expect(liste('Herz').disabled).toBe(true);
  expect(sansRienAutour).toHaveBeenCalledTimes(3);
  expect(avecToutAutour).toHaveBeenCalledTimes(2);
});

it('le_haut_d_une_fiche_a_remplir_tient_en_une_ligne_et_la_barre_des_etapes_suit_la_tache', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));

  // Quitter, sous son nom, puis l'étape sur le nombre d'étapes : ni le titre ni son état.
  const haut = document.querySelector('.haut-de-fiche') as HTMLElement;
  expect([...haut.children].map((e) => e.tagName)).toEqual(['BUTTON', 'SPAN']);
  expect(within(haut).getByRole('button').getAttribute('aria-label')).toBe(t.feuilles_verlassen);
  expect(within(haut).getByRole('button').textContent).toBe('←');
  expect([...document.querySelectorAll('.progressline')].map((e) => e.textContent)).toEqual([
    'Schritt 1 von 8',
  ]);
  const ecran = document.querySelector('section')?.textContent ?? '';
  expect(ecran).not.toContain(ficheAVenirDeTest().titre);
  expect(ecran).not.toContain(t.feuilles_vor_der_korrektur);
  expect(blocs()).toEqual(['controls haut-de-fiche', 'tache', 'etapes', 'controls pied']);

  // Le dernier écran : la même ligne, le titre dans son cadre, la barre sous lui.
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ende }));
  expect(document.querySelector('.haut-de-fiche .progressline')?.textContent).toBe(t.feuilles_ende);
  expect(blocs()).toEqual(['controls haut-de-fiche', 'done', 'etapes']);
  expect(
    within(document.querySelector('.done') as HTMLElement).getByRole('heading').textContent,
  ).toBe(ficheAVenirDeTest().titre);
});

/** La fiche à remplir dont la tâche d'orthographe est la première, avec deux mots à corriger. */
function ficheADeuxMots(): CoursServi {
  const fiche = ficheAVenirDeTest();
  for (const partie of fiche.parties) {
    partie.taches = partie.taches.filter(({ genre }) => genre === 'orthographe');
    for (const tache of partie.taches) {
      if (tache.genre === 'orthographe') tache.mots.push({ id: 'fb000098', fautif: 'Leeber' });
    }
  }
  fiche.parties = fiche.parties.filter(({ taches }) => taches.length > 0);
  const servi = coursAvecFicheAVenirDeTest();
  servi.modules = servi.modules.map((module) =>
    module.type === 'feuille-a-venir' ? fiche : module,
  );
  return servi;
}

it('la_touche_de_validation_passe_au_champ_suivant_puis_a_l_etape_suivante', async () => {
  await afficher(ficheADeuxMots());
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  const [premier, second] = screen.getAllByRole('textbox') as HTMLInputElement[];
  // Le clavier d'un téléphone nomme sa touche (U2-D16).
  expect(premier.getAttribute('enterkeyhint')).toBe('next');
  premier.focus();
  fireEvent.input(premier, { target: { value: 'Tachykardie' } });
  fireEvent.keyDown(premier, { key: 'a' });
  expect(document.activeElement).toBe(premier);

  // Un clavier de téléphone peut tenir encore le mot tapé en composition : la touche répond.
  fireEvent.keyDown(premier, { key: 'Enter', isComposing: true });
  expect(document.activeElement).toBe(second);
  // Une touche tenue ne passe pas plus loin.
  fireEvent.keyDown(second, { key: 'Enter', repeat: true });
  expect(screen.getAllByRole('textbox')).toHaveLength(2);
  const suivante = screen.getByRole('button', { name: t.suivante });
  expect(fireEvent.keyDown(suivante, { key: 'Enter', repeat: true })).toBe(false);

  fireEvent.keyDown(second, { key: 'Enter' });
  expect(screen.queryByRole('textbox')).toBeNull();
  // Encore tenue sur le dernier écran, elle ne rend pas la fiche.
  const abgeben = screen.getByRole('button', { name: t.feuilles_abgeben });
  expect(fireEvent.keyDown(abgeben, { key: 'Enter', repeat: true })).toBe(false);
  expect(fireEvent.keyDown(abgeben, { key: 'Enter' })).toBe(true);
  fireEvent.click(abgeben);
  const confirmer = screen.getByRole('button', { name: t.feuilles_abgeben_ja });
  expect(fireEvent.keyDown(confirmer, { key: 'Enter', repeat: true })).toBe(false);
  await rangee('fb000012', 'Tachykardie');
});

it('dans_une_reponse_longue_la_touche_va_a_la_ligne', async () => {
  await afficher();
  fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
  fireEvent.click(etape(8));
  const longue = champ('Wozu dient die Leber?');
  expect(longue.getAttribute('enterkeyhint')).toBeNull();
  expect(fireEvent.keyDown(longue, { key: 'Enter' })).toBe(true);
  expect(screen.getByText('Schritt 8 von 8')).toBeTruthy();
});
