// @vitest-environment happy-dom
/*
 * La portée et le bouton d'écoute d'une carte à extrait (lot MU1), dans les vrais onglets : ce qui se
 * montre avant et après la réponse, ce qui se joue, et ce qu'un lecteur d'écran en lit. La gravure est
 * la vraie : `gravure.test.ts` dit ce qu'elle dessine.
 */
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, beforeEach, expect, it, type MockInstance, vi } from 'vitest';
import { coursAvecChampsDeCarte, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import { boutonsDeLaBarre } from '../barre-de-reponse.fixture.js';
import {
  contexteDeTest,
  ficheOuverteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
} from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { Cartes } from '../onglets/Cartes.js';
import { Examen } from '../onglets/Examen.js';
import { boutons, cliquer, texteDe } from '../onglets/onglets.fixture.js';
import { Quiz } from '../onglets/Quiz.js';
import { ETAT_DE_CARTE_NEUF } from '../questions/QuestionCarte.js';
import { QuestionHaute } from '../questions/QuestionHaute.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { extraitAEntendre, Portee } from './Portee.js';

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const DO = { portee: 'sol', notes: 'C' } as const;
const ACCORD = { portee: 'fa', armure: '2b', notes: '[B,,D,F,]2' } as const;

let play: MockInstance;
let pause: MockInstance;

beforeEach(() => {
  history.replaceState(null, '', '/cours/cs000001/karten');
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const contexteAvec = (musique: unknown, options: Parameters<typeof contexteDeTest>[0] = {}) =>
  contexteDeTest({
    cours: coursAvecChampsDeCarte(coursServiDeTest(), HERZ, { musique }),
    ...options,
  });

/** L'onglet des cartes, dont la série commence par la carte à extrait. */
function poser(contexte: ContexteCours, saisie = false) {
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...contexte.preferences.cartes, saisie, saisieChoisie: true },
  };
  const file = [HERZ, 'c1000002'].map(
    (id) => contexte.cours.unites.find((u) => u.id === id) as ContexteCours['cours']['unites'][0],
  );
  rendreDansUnCoursVivant(
    <Cartes seanceImposee={{ file, faites: 0, justes: 0 } as unknown as SeanceCartes} />,
    contexte,
  );
  return contexte;
}

const portees = () => [...document.querySelectorAll<HTMLElement>('.portee')];
const dessinees = () =>
  waitFor(() => expect(portees().every((x) => x.dataset.etat === 'dessinee')).toBe(true));
const ecouter = () => screen.queryByRole('button', { name: t.musique_ecouter });

it('la_portee_se_dessine_sous_un_libelle_qui_ne_dit_aucune_note', async () => {
  rendreDansLeCours(<Portee extrait={DO} />, contexteDeTest());
  const [portee] = portees();
  expect(portee.getAttribute('role')).toBe('img');
  expect(portee.getAttribute('aria-label')).toBe('Notenbeispiel');
  expect(portee.dataset.etat).toBe('attente');
  await dessinees();
  expect(portee.querySelectorAll('svg .vf-stavenote')).toHaveLength(1);
  expect(portee.textContent).toBe('');
});

it('le_libelle_suit_la_langue_de_l_interface', () => {
  const contexte = contexteDeTest();
  rendreDansLeCours(<Portee extrait={DO} />, { ...contexte, t: TEXTES_COURS.fr });
  expect(portees()[0].getAttribute('aria-label')).toBe('Extrait de musique');
});

it('un_extrait_illisible_le_dit_sans_casser_la_carte', () => {
  rendreDansLeCours(<Portee extrait={{ portee: 'sol', notes: 'H' }} />, contexteDeTest());
  expect(portees()[0].dataset.etat).toBe('echec');
  expect(portees()[0].textContent).toBe(t.musique_echec);
  expect(portees()[0].querySelector('svg')).toBeNull();
});

it('un_autre_extrait_remplace_le_dessin', async () => {
  function Deux() {
    const [notes, setNotes] = useState('C');
    return (
      <>
        <Portee extrait={{ portee: 'sol', notes }} />
        <button type="button" onClick={() => setNotes('C D E')}>
          autre
        </button>
      </>
    );
  }
  rendreDansLeCours(<Deux />, contexteDeTest());
  await dessinees();
  cliquer('autre');
  await waitFor(() => expect(document.querySelectorAll('.vf-stavenote')).toHaveLength(3));
  expect(document.querySelectorAll('svg')).toHaveLength(1);
});

it('ce_que_le_bouton_joue_depend_du_mode_et_de_la_reponse_montree', () => {
  const unite = (musique: object) => ({ musique }) as Parameters<typeof extraitAEntendre>[0];
  const vue = { ...DO, mode: 'vue' } as const;
  const oreille = { ...DO, mode: 'oreille' } as const;
  const lesDeux = { ...DO, mode: 'les-deux' } as const;
  expect(extraitAEntendre(unite({ question: DO }), false)).toBeUndefined();
  expect(extraitAEntendre(unite({ question: vue }), false)).toBeUndefined();
  expect(extraitAEntendre(unite({ question: DO }), true)).toBe(DO);
  expect(extraitAEntendre(unite({ question: oreille }), false)).toBe(oreille);
  expect(extraitAEntendre(unite({ question: lesDeux }), false)).toBe(lesDeux);
  // Sans extrait de question, celui de la réponse s'entend une fois montré.
  expect(extraitAEntendre(unite({ reponse: ACCORD }), false)).toBeUndefined();
  expect(extraitAEntendre(unite({ reponse: ACCORD }), true)).toBe(ACCORD);
  expect(extraitAEntendre(unite({ question: DO, reponse: ACCORD }), true)).toBe(DO);
  expect(extraitAEntendre({} as Parameters<typeof extraitAEntendre>[0], true)).toBeUndefined();
});

it('une_carte_a_lire_montre_sa_portee_et_ne_s_entend_qu_une_fois_retournee', async () => {
  poser(contexteAvec({ question: DO, reponse: ACCORD }));
  expect(portees()).toHaveLength(1);
  await dessinees();
  // La portée est dans la carte, le bouton d'écoute n'y est pas : un bouton n'en contient pas un autre.
  expect(portees()[0].closest('.card.flip')).not.toBeNull();
  expect(ecouter()).toBeNull();
  expect(play).not.toHaveBeenCalled();

  cliquer(t.cartes_retourner);
  expect(portees()).toHaveLength(2);
  await dessinees();
  expect(portees()[1].querySelectorAll('.vf-notehead')).toHaveLength(3);
  expect(ecouter()?.closest('.card')).toBeNull();
  fireEvent.click(ecouter() as HTMLElement);
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(boutonsDeLaBarre()).toEqual([t.cartes_pas_su, t.cartes_su]);
});

it('une_carte_a_l_oreille_se_joue_a_son_arrivee_et_ne_montre_sa_portee_qu_avec_la_reponse', async () => {
  poser(contexteAvec({ question: { ...DO, mode: 'oreille' } }));
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(portees()).toHaveLength(0);
  expect(ecouter()).not.toBeNull();
  fireEvent.click(ecouter() as HTMLElement);
  await waitFor(() => expect(play).toHaveBeenCalledTimes(2));

  cliquer(t.cartes_retourner);
  expect(portees()).toHaveLength(1);
  expect(ecouter()).not.toBeNull();
});

it('le_navigateur_qui_refuse_la_lecture_laisse_le_bouton', async () => {
  play.mockRejectedValue(new DOMException('refusé', 'NotAllowedError'));
  poser(contexteAvec({ question: { ...DO, mode: 'oreille' } }));
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(ecouter()).not.toBeNull();
  expect(document.querySelector('.card')).not.toBeNull();
});

it('une_carte_a_voir_et_a_entendre_a_sa_portee_et_son_bouton_sans_jouer_seule', async () => {
  poser(contexteAvec({ question: { ...DO, mode: 'les-deux' } }));
  expect(portees()).toHaveLength(1);
  expect(ecouter()).not.toBeNull();
  expect(play).not.toHaveBeenCalled();
});

it('la_carte_qui_part_se_tait_et_la_suivante_n_a_ni_portee_ni_bouton', async () => {
  poser(contexteAvec({ question: { ...DO, mode: 'les-deux' } }));
  cliquer(t.cartes_retourner);
  pause.mockClear();
  cliquer(t.cartes_su);
  expect(pause).toHaveBeenCalled();
  expect(portees()).toHaveLength(0);
  expect(ecouter()).toBeNull();
});

it('avec_la_saisie_cochee_la_carte_a_extrait_se_tape_dans_le_sens_direct', async () => {
  const contexte = poser(contexteAvec({ question: DO, reponse: ACCORD }), true);
  const champ = screen.getByRole('textbox', {
    name: t.cartes_saisie_etiquette,
  }) as HTMLInputElement;
  expect(portees()).toHaveLength(1);
  expect(ecouter()).toBeNull();
  fireEvent.input(champ, { target: { value: 'organ im brustkorb' } });
  fireEvent.submit(champ.closest('form') as HTMLFormElement);
  expect(document.querySelector('.verdict.ok')).not.toBeNull();
  // La réponse montrée : sa portée paraît, et l'extrait s'entend.
  expect(portees()).toHaveLength(2);
  expect(ecouter()).not.toBeNull();
  cliquer(t.cartes_suivante);
  expect(contexte.enregistrer).toHaveBeenCalledWith(HERZ, true, 'saisie');
});

it('sans_extrait_une_carte_directe_ne_se_tape_toujours_pas', () => {
  poser(contexteDeTest(), true);
  expect(screen.queryByRole('textbox', { name: t.cartes_saisie_etiquette })).toBeNull();
  expect(portees()).toHaveLength(0);
});

it('au_quiz_la_portee_est_avec_la_question_et_le_bouton_sous_elle', async () => {
  quizSur({ question: { ...DO, mode: 'les-deux' }, reponse: ACCORD });
  expect(document.querySelector('.card .front')?.textContent).toBe('Herz');
  expect(portees()).toHaveLength(1);
  expect(portees()[0].closest('.card')).not.toBeNull();
  expect(ecouter()).not.toBeNull();
  const bonne = boutons().find((x) => texteDe(x) === 'Organ im Brustkorb') as HTMLElement;
  fireEvent.click(bonne);
  // Une fois répondu, la portée de la réponse paraît avec celle de la question.
  expect(portees()).toHaveLength(2);
});

/** Le quiz d'un chapitre réduit à la carte à extrait. */
function quizSur(musique: unknown) {
  const servi = coursServiDeTest();
  const cours = coursAvecChampsDeCarte(
    {
      ...servi,
      modules: servi.modules.map((module) =>
        module.type === 'cartes'
          ? { ...module, cartes: module.cartes.filter(({ id }) => id === HERZ) }
          : module,
      ),
    },
    HERZ,
    { musique },
  );
  const contexte = contexteDeTest({ cours });
  contexte.preferences = {
    ...contexte.preferences,
    quiz: { chapitre: contexte.cours.unites[0].module, sens: 'direct' },
  };
  rendreDansLeCours(<Quiz />, contexte);
}

it('au_quiz_une_carte_a_l_oreille_se_joue_et_cache_sa_portee_jusqu_au_choix', async () => {
  quizSur({ question: { ...DO, mode: 'oreille' } });
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(portees()).toHaveLength(0);
  expect(ecouter()).not.toBeNull();
  fireEvent.click(boutons().find((x) => texteDe(x) === 'Organ im Brustkorb') as HTMLElement);
  expect(portees()).toHaveLength(1);
});

it('en_saisie_une_carte_a_l_oreille_cache_sa_portee_jusqu_au_verdict', async () => {
  poser(contexteAvec({ question: { ...DO, mode: 'oreille' } }), true);
  const champ = screen.getByRole('textbox', { name: t.cartes_saisie_etiquette });
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(portees()).toHaveLength(0);
  fireEvent.submit(champ.closest('form') as HTMLFormElement);
  expect(portees()).toHaveLength(1);
});

const enonce = () => document.querySelector('.card .front')?.textContent;

/** Ouvre un examen blanc sur le cours dont « Herz » porte `musique`. */
function examenSur(musique: unknown) {
  rendreDansUnCoursVivant(
    <Examen />,
    contexteAvec(musique, { evenements: [ficheOuverteDeTest()] }),
  );
  cliquer(t.examen_starten);
}

it('a_l_examen_blanc_la_question_garde_sa_portee_et_son_bouton', async () => {
  examenSur({ question: { ...DO, mode: 'les-deux' }, reponse: ACCORD });
  for (let rang = 0; rang < 60 && enonce() !== 'Herz'; rang++) {
    // Une autre question n'a ni portée ni bouton.
    expect(portees()).toHaveLength(0);
    expect(ecouter()).toBeNull();
    cliquer(t.examen_ueberspringen);
  }
  expect(enonce()).toBe('Herz');
  // La portée de la question, jamais celle de la réponse : l'examen ne montre rien avant d'être rendu.
  expect(portees()).toHaveLength(1);
  await dessinees();
  expect(portees()[0].querySelectorAll('.vf-notehead')).toHaveLength(1);
  fireEvent.click(ecouter() as HTMLElement);
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
});

it('a_l_examen_blanc_une_carte_a_l_oreille_se_joue_sans_montrer_sa_portee', async () => {
  examenSur({ question: { ...DO, mode: 'oreille' } });
  while (enonce() !== 'Herz') cliquer(t.examen_ueberspringen);
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(portees()).toHaveLength(0);
  expect(ecouter()).not.toBeNull();
});

it('une_question_de_niveau_en_points_garde_la_portee_et_l_ecoute_une_fois_retournee', async () => {
  const contexte = contexteAvec({ question: { ...DO, mode: 'oreille' }, reponse: ACCORD });
  const unite = contexte.cours.unites.find((x) => x.id === HERZ);
  if (unite === undefined) throw new Error('carte attendue');
  rendreDansLeCours(
    <QuestionHaute
      unite={unite}
      question={{ id: 'q1000001', niveau: 'expliquer', question: 'Warum?', points: ['a', 'b'] }}
      etat={{ ...ETAT_DE_CARTE_NEUF, retournee: true }}
      onEtat={() => {}}
      onReponse={() => {}}
    />,
    contexte,
  );
  // À l'oreille, la portée ne se montre qu'avec la réponse : la voici, avec celle de la réponse et le bouton.
  expect(portees()).toHaveLength(2);
  expect(ecouter()).not.toBeNull();
  // Déjà entendue à son arrivée, la carte ne se rejoue pas seule en se retournant.
  expect(play).not.toHaveBeenCalled();
});
