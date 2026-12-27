// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Exercice, FamilleExercices } from '../../../domaine/contenu/modele.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import {
  barres,
  boutonsDeLaBarre,
  garderUnePlace,
  placeGardee,
} from '../barre-de-reponse.fixture.js';
import {
  blocs,
  ecranOuToutDepasse,
  elementsDuBloc,
  poserPuisRemplacer,
} from '../bloc-de-question.fixture.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { boutons, texteDe, touche } from '../onglets/onglets.fixture.js';
import { avecLaProprieteAutocorrect, correctionDe } from '../sans-correction.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { QuestionDExercice, type ReponseDExercice } from './QuestionDExercice.js';

avecLaProprieteAutocorrect();

afterEach(cleanup);

const t = TEXTES_COURS.de;
const module = contexteDeTest().cours.exercices as ModuleServiDe<'exercices'>;
const ARTICLES = module.familles[0];
const PLURAL = module.familles[1];
const A_OPTIONS = ARTICLES.exercices[0];
const A_SAISIE = PLURAL.exercices[0];

function poser(
  famille: FamilleExercices,
  exercice: Exercice,
  reponse: ReponseDExercice | null = null,
) {
  const onReponse = vi.fn();
  const onSuivante = vi.fn();
  rendreDansLeCours(
    <QuestionDExercice
      famille={famille}
      exercice={exercice}
      reponse={reponse}
      onReponse={onReponse}
      onSuivante={onSuivante}
    />,
    contexteDeTest(),
  );
  return { onReponse, onSuivante };
}

function repondreParSaisie(valeur: string) {
  const champ = screen.getByRole('textbox');
  fireEvent.input(champ, { target: { value: valeur } });
  fireEvent.submit(champ.closest('form') as HTMLFormElement);
}

describe('QuestionDExercice', () => {
  it('un_exercice_a_options_appelle_onReponse_avec_le_verdict_et_la_reponse_donnee', () => {
    const { onReponse } = poser(ARTICLES, A_OPTIONS);
    // Des options ne s'écrivent pas : la consigne sur l'orthographe exacte n'y est pas (U1).
    expect(screen.queryByText(t.exercices_hinweis)).toBeNull();
    fireEvent.click(boutons().find((b) => texteDe(b) === 'der') as HTMLButtonElement);
    expect(onReponse).toHaveBeenCalledTimes(1);
    expect(onReponse).toHaveBeenCalledWith({ juste: true, donnee: 'der' }, 'choix');
    fireEvent.click(boutons().find((b) => texteDe(b) === 'das') as HTMLButtonElement);
    expect(onReponse).toHaveBeenLastCalledWith({ juste: false, donnee: 'das' }, 'choix');
  });

  it('une_saisie_dit_qu_un_champ_vide_vaut_je_ne_sais_pas', () => {
    // Une saisie vide se juge fausse : l'écran le dit, comme sous une carte à saisir (U1-D7).
    const { onReponse } = poser(PLURAL, A_SAISIE);
    expect(screen.getByText(t.cartes_saisie_indice)).toBeTruthy();
    repondreParSaisie('');
    expect(onReponse).toHaveBeenCalledWith({ juste: false, donnee: '' }, 'saisie');
    cleanup();
    // Des options : rien à laisser vide.
    poser(ARTICLES, A_OPTIONS);
    expect(screen.queryByText(t.cartes_saisie_indice)).toBeNull();
  });

  it('les_touches_choisissent_l_option_de_meme_rang', () => {
    const { onReponse } = poser(ARTICLES, A_OPTIONS);
    touche('2');
    expect(onReponse).toHaveBeenCalledWith({ juste: false, donnee: 'die' }, 'choix');
  });

  it('un_exercice_a_saisie_juge_a_la_graphie_exacte', () => {
    const { onReponse } = poser(PLURAL, A_SAISIE);
    expect(boutons()).toHaveLength(0);
    // Le champ nomme la touche du clavier du téléphone qui vérifie (U2-D16).
    expect(screen.getByRole('textbox').getAttribute('enterkeyhint')).toBe('done');
    // Et le clavier n'y corrige rien (U2-D21).
    expect(correctionDe(screen.getByRole('textbox'))).toBe('off');
    repondreParSaisie('Musteris');
    expect(onReponse).toHaveBeenCalledTimes(1);
    expect(onReponse).toHaveBeenCalledWith({ juste: false, donnee: 'Musteris' }, 'saisie');
  });

  it('un_exercice_a_saisie_juste_appelle_onReponse_juste', () => {
    const { onReponse } = poser(PLURAL, A_SAISIE);
    repondreParSaisie('Musteri');
    expect(onReponse).toHaveBeenCalledWith({ juste: true, donnee: 'Musteri' }, 'saisie');
  });

  it('repondu_montre_le_verdict_complete_l_article_et_ne_repond_plus', () => {
    const { onReponse, onSuivante } = poser(ARTICLES, A_OPTIONS, { juste: false, donnee: 'das' });
    expect(screen.getByText(t.verdict_fausse)).toBeTruthy();
    expect(screen.getByText('das')).toBeTruthy();
    expect(screen.getByText('der Musterus')).toBeTruthy();
    expect(boutons()).toHaveLength(0);
    touche('1');
    expect(onReponse).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.suivante }));
    expect(onSuivante).toHaveBeenCalledTimes(1);
  });

  it('pruefen_d_un_exercice_a_saisir_est_dans_la_barre_de_reponse_dans_son_formulaire', () => {
    poser(PLURAL, A_SAISIE);

    expect(barres()).toHaveLength(1);
    expect(boutonsDeLaBarre()).toEqual([t.pruefen]);
    expect(barres()[0].parentElement?.matches('form.typed')).toBe(true);
    expect(barres()[0].previousElementSibling?.tagName).toBe('INPUT');
  });

  it('un_exercice_a_options_n_a_pas_de_barre_avant_la_reponse', () => {
    poser(ARTICLES, A_OPTIONS);

    expect(barres()).toHaveLength(0);
  });

  it('la_suite_d_un_exercice_est_dans_la_barre_et_elle_seule', () => {
    poser(PLURAL, A_SAISIE, { juste: false, donnee: 'x' });

    expect(barres()).toHaveLength(1);
    expect(boutonsDeLaBarre()).toEqual([t.suivante]);
    // Après la carte, comme aujourd'hui, et décrite par le verdict.
    expect(barres()[0].previousElementSibling?.lastElementChild?.className).toContain('card');
    const suite = screen.getByRole('button', { name: t.suivante });
    expect(suite.className).toBe('primary');
    expect(document.getElementById(suite.getAttribute('aria-describedby') ?? '')).not.toBeNull();
    expect(document.activeElement).toBe(suite);
  });

  it('la_place_gardee_a_la_barre_s_en_va_avec_l_exercice', () => {
    garderUnePlace();
    poser(PLURAL, A_SAISIE);
    expect(placeGardee()).not.toBe('');

    cleanup();

    expect(placeGardee()).toBe('');
  });

  it('le_bloc_d_un_exercice_porte_sa_carte_et_ses_options_et_rien_d_autre', () => {
    poser(ARTICLES, A_OPTIONS);
    expect(blocs()).toHaveLength(1);
    expect(elementsDuBloc()).toEqual(['card exercice', 'options']);
    cleanup();

    poser(PLURAL, A_SAISIE, { juste: false, donnee: 'x' });
    // Le verdict est dans la carte ; la suite, le signalement et la consigne sont hors du bloc.
    expect(elementsDuBloc()).toEqual(['card exercice']);
    expect(blocs()[0].querySelector('.verdict')).not.toBeNull();
    expect(document.querySelector('.signaler')).not.toBeNull();
    expect(document.querySelector('.consigne-exacte')?.closest('.bloc-question')).toBeNull();
  });

  it('l_exercice_se_place_a_son_arrivee_a_son_verdict_et_a_l_exercice_suivant', () => {
    const defiler = ecranOuToutDepasse();
    const question = (exercice: Exercice, reponse: ReponseDExercice | null) => (
      <QuestionDExercice
        famille={PLURAL}
        exercice={exercice}
        reponse={reponse}
        onReponse={vi.fn()}
        onSuivante={vi.fn()}
      />
    );
    const remplacer = poserPuisRemplacer(question(A_SAISIE, null), contexteDeTest());
    expect(defiler).toHaveBeenCalledTimes(1);

    remplacer(question(A_SAISIE, { juste: false, donnee: 'x' }));
    expect(defiler).toHaveBeenCalledTimes(2);

    remplacer(question(PLURAL.exercices[1], null));
    expect(defiler).toHaveBeenCalledTimes(3);

    remplacer(question(PLURAL.exercices[1], null));
    expect(defiler).toHaveBeenCalledTimes(3);

    // Un autre exercice sans réponse, comme au changement de famille : il se place aussi.
    remplacer(question(A_SAISIE, null));
    expect(defiler).toHaveBeenCalledTimes(4);
  });
});
