// @vitest-environment happy-dom
/*
 * L'inverse à portées (MU1-D9, MU1-D15) dans les écrans : du texte de la réponse, on choisit parmi des
 * portées. Au quiz et à l'examen blanc par choix, jamais dans les cartes à feuilleter, et nulle part
 * sa notation ne s'écrit. « Heute » a son test dans `Heute.test.tsx`.
 */
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { coursAvecChampsDeCarte, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import {
  contexteDeTest,
  ficheOuverteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
} from '../contexte-cours.fixture.js';
import { Cartes } from '../onglets/Cartes.js';
import { Examen } from '../onglets/Examen.js';
import { Quiz } from '../onglets/Quiz.js';
import { LigneDElement } from '../questions/LigneDElement.js';
import { ETAT_DE_CARTE_NEUF, QuestionCarte } from '../questions/QuestionCarte.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { PorteeOuTexte } from './Portee.js';
import { reduireLeQuizALInverse } from './quiz-d-une-carte.fixture.js';

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const INVERSE = `${HERZ}:inverse`;
const DO = { portee: 'sol', notes: 'C' };
const MUSIQUE = {
  reponse: DO,
  distracteurs: [
    { portee: 'sol', notes: 'D' },
    { portee: 'sol', notes: 'E F' },
  ],
};

beforeEach(() => history.replaceState(null, '', '/cours/cs000001/quiz'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const contexteAvec = (options: Parameters<typeof contexteDeTest>[0] = {}) =>
  contexteDeTest({
    cours: coursAvecChampsDeCarte(coursServiDeTest(), HERZ, { musique: MUSIQUE }),
    ...options,
  });

const options = () => [...document.querySelectorAll<HTMLButtonElement>('.options button')];
const enonce = () => document.querySelector('.card .front')?.textContent;
/** Le rang de l'option dont la portée a `n` notes, une fois dessinée ; ici, le do seul est la bonne. */
const notesDe = (bouton: Element) => bouton.querySelectorAll('.vf-stavenote').length;

it('l_unite_existe_et_pose_le_verso', () => {
  const inverse = contexteAvec().cours.unites.find((x) => x.id === INVERSE);
  expect(inverse).toMatchObject({ question: 'Organ im Brustkorb', reponse: 'sol : C' });
});

it('au_quiz_les_options_sont_des_portees_nommees_par_leur_rang', async () => {
  const contexte = contexteAvec();
  // Un chapitre réduit à cette carte : dans ce sens, sa seule question.
  reduireLeQuizALInverse(contexte, HERZ);
  rendreDansLeCours(<Quiz />, contexte);

  expect(enonce()).toBe('Organ im Brustkorb');
  expect(document.querySelector('.card .portee')).toBeNull();
  expect(document.querySelector('.options')?.className).toBe('options en-portees');
  expect(options().map((x) => x.getAttribute('aria-label'))).toEqual([
    'Notenbeispiel 1',
    'Notenbeispiel 2',
    'Notenbeispiel 3',
  ]);
  expect(options().every((x) => x.querySelector('.portee') !== null)).toBe(true);
  expect(document.querySelector('.options')?.textContent).not.toContain('sol');
  await vi.waitFor(() =>
    expect(document.querySelectorAll('.options [data-etat="dessinee"]')).toHaveLength(3),
  );
  expect(options().map(notesDe).toSorted()).toEqual([1, 1, 2]);

  // Un mauvais choix : la bonne portée se colore, le verdict dit son rang, jamais ses notes.
  const fausse = options().findIndex((x) => notesDe(x) === 2);
  fireEvent.click(options()[fausse]);
  expect(contexte.enregistrer).toHaveBeenCalledWith(INVERSE, false, 'choix');
  expect(options()[fausse].className).toBe('wrong');
  const bonne = options().findIndex((x) => x.className === 'right');
  expect(notesDe(options()[bonne])).toBe(1);
  expect(document.querySelector('.hors-ecran')?.textContent).toBe(
    `${t.verdict_fausse}. ${t.verdict_richtige_antwort} Notenbeispiel ${bonne + 1}`,
  );
});

it('une_question_de_texte_garde_ses_options_en_texte', () => {
  const contexte = contexteAvec();
  contexte.preferences = {
    ...contexte.preferences,
    quiz: { chapitre: contexte.cours.unites[0].module, sens: 'direct' },
  };
  rendreDansLeCours(<Quiz />, contexte);
  expect(document.querySelector('.options')?.className).toBe('options');
  expect(options().every((x) => x.getAttribute('aria-label') === null)).toBe(true);
  expect(document.querySelector('.options .portee')).toBeNull();
});

it('les_cartes_a_feuilleter_ne_la_montrent_pas', () => {
  history.replaceState(null, '', '/cours/cs000001/karten');
  const contexte = contexteAvec();
  contexte.cours = {
    ...contexte.cours,
    unites: contexte.cours.unites.filter((x) => x.carte === HERZ),
  };
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...contexte.preferences.cartes, chapitre: 'tous', sens: 'inverse' },
  };
  rendreDansUnCoursVivant(<Cartes />, contexte);
  // La seule inverse du choix est à portées : la série est vide.
  expect(document.querySelector('.card .front')).toBeNull();
});

it('posee_comme_une_carte_elle_se_retourne_sur_sa_portee_meme_la_saisie_cochee', () => {
  const contexte = contexteAvec();
  const unite = contexte.cours.unites.find((x) => x.id === INVERSE);
  if (unite === undefined) throw new Error('unité attendue');
  rendreDansLeCours(
    <QuestionCarte
      unite={unite}
      saisie
      etat={{ ...ETAT_DE_CARTE_NEUF, retournee: true }}
      onEtat={() => {}}
      onReponse={() => {}}
    />,
    contexte,
  );
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(document.querySelector('.back .portee')).not.toBeNull();
  expect(document.querySelector('.back')?.textContent).toBe('');
});

it('a_l_examen_blanc_elle_se_choisit_parmi_ses_portees_et_le_resultat_les_dessine', async () => {
  // Toutes les cartes ont de mauvais extraits : toute inverse tirée est à portées.
  const servi = coursServiDeTest();
  const cours = {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'cartes'
        ? { ...module, cartes: module.cartes.map((x) => ({ ...x, musique: MUSIQUE })) }
        : module,
    ),
  } as typeof servi;
  rendreDansUnCoursVivant(
    <Examen />,
    contexteDeTest({ cours, evenements: [ficheOuverteDeTest()] }),
  );
  fireEvent.click(screen.getByRole('button', { name: t.examen_starten }));
  const bouton = (nom: string) => screen.queryByRole('button', { name: nom });
  let vues = 0;
  for (let rang = 0; rang < 80 && bouton(t.examen_ueberspringen) !== null; rang++) {
    if (document.querySelector('.options.en-portees') === null) {
      fireEvent.click(bouton(t.examen_ueberspringen) as HTMLElement);
      continue;
    }
    vues++;
    expect(options().map((x) => x.getAttribute('aria-label'))).toEqual([
      'Notenbeispiel 1',
      'Notenbeispiel 2',
      'Notenbeispiel 3',
    ]);
    expect(document.querySelector('.options')?.textContent).not.toContain('sol');
    // Jamais de champ à taper pour elle : son énoncé est le verso, ses options des portées.
    expect(document.querySelector('form.typed')).toBeNull();
    expect(options().every((x) => x.querySelector('.portee') !== null)).toBe(true);
    // Avant le dessin, un toucher ne choisit rien : la question reste, sans option choisie.
    const posee = enonce();
    if (vues === 1) fireEvent.click(options()[0]);
    // Un choix ne compte qu'une fois les portées dessinées.
    await vi.waitFor(() =>
      expect(document.querySelector('.options .portee:not([data-etat="dessinee"])')).toBeNull(),
    );
    expect(options().some((x) => x.getAttribute('aria-pressed') === 'true')).toBe(false);
    expect(enonce()).toBe(posee);
    // La première fois, la première portée, fausse avec ce tirage : le résultat plus bas montre la faute.
    if (vues === 1) fireEvent.click(options()[0]);
    else fireEvent.click(bouton(t.examen_ueberspringen) as HTMLElement);
  }
  expect(vues).toBeGreaterThan(0);
  // Rendu, l'examen montre la faute : la bonne portée et la portée choisie, jamais leur notation.
  fireEvent.click(bouton(t.examen_zur_abgabe) as HTMLElement);
  fireEvent.click(bouton(t.examen_abgeben) as HTMLElement);
  for (const resume of document.querySelectorAll('details summary')) fireEvent.click(resume);
  const fautes = [...document.querySelectorAll('.table.fautes > div')].filter(
    (ligne) => ligne.querySelector('.portee') !== null,
  );
  expect(fautes.length).toBeGreaterThan(0);
  expect(fautes[0].querySelectorAll('span .portee')).toHaveLength(1);
  expect(fautes[0].querySelectorAll('em .portee')).toHaveLength(1);
  expect(document.querySelector('.table.fautes')?.textContent).not.toContain('sol :');
});

it('une_liste_d_elements_dessine_sa_reponse_sans_ecrire_la_notation', () => {
  const contexte = contexteAvec();
  const unite = contexte.cours.unites.find((x) => x.id === INVERSE);
  if (unite === undefined) throw new Error('inverse attendue');
  rendreDansLeCours(
    <ul>
      <LigneDElement posable={{ genre: 'carte', id: unite.id, unite }} />
    </ul>,
    contexte,
  );
  const ligne = document.querySelector('li .ligne');
  expect(ligne?.querySelector('b')?.textContent).toBe('Organ im Brustkorb');
  expect(ligne?.querySelector('span .portee')).not.toBeNull();
  expect(ligne?.textContent).not.toContain('sol');
});

it('un_extrait_qui_n_est_plus_celui_de_la_carte_ne_s_ecrit_pas_et_ne_se_choisit_pas', () => {
  const contexte = contexteAvec();
  const unite = contexte.cours.unites.find((x) => x.id === INVERSE);
  rendreDansLeCours(
    <div class="options en-portees">
      <PorteeOuTexte unite={unite} texte="sol : G" />
    </div>,
    contexte,
  );
  expect(document.body.textContent).toBe(t.musique_echec);
  expect(document.querySelector('.portee[data-etat="echec"]')).not.toBeNull();
});
