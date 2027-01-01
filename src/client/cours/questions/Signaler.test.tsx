// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GenreDeTache, Module, Tache } from '../../../domaine/contenu/modele.js';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import { elementsSignalables, MOTIFS } from '../../../domaine/signalements.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
} from '../contexte-cours.fixture.js';
import { ErgebnisDeFeuille } from '../feuilles/ErgebnisDeFeuille.js';
import { TacheAChoix, TacheVraiFaux } from '../feuilles/TacheAChoix.js';
import { TacheATrous } from '../feuilles/TacheATrous.js';
import { TacheOrthographe } from '../feuilles/TacheOrthographe.js';
import { TacheOuverte } from '../feuilles/TacheOuverte.js';
import { boutons, choisirDans, cliquer } from '../onglets/onglets.fixture.js';
import { Textes } from '../onglets/Textes.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { QuestionAChoix } from './QuestionAChoix.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte, QuestionCarte } from './QuestionCarte.js';
import { QuestionDExercice } from './QuestionDExercice.js';
import { QuestionDeSchema } from './QuestionDeSchema.js';
import { QuestionMot, type TacheDeMot } from './QuestionMot.js';
import { Signaler } from './Signaler.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const { cours } = contexteDeTest();
const directe = cours.unites.find(({ id }) => id === 'c1000001');
const inverse = cours.unites.find(({ carte, id }) => carte !== id);
const [feuille] = cours.feuilles;
const { morphologie, exercices } = cours;
if (!directe || !inverse || !morphologie || !exercices) throw new Error('fixture incomplète');

/** Les boutons « Fehler melden » de l'écran, fermés. */
const boutonsDeSignalement = () => [...document.querySelectorAll('p.signaler > button')];

/** Ouvre le menu du bouton et choisit un motif. */
async function signaler(bouton: Element, motif: string = t.signaler_faute_de_frappe) {
  fireEvent.click(bouton);
  await act(async () => cliquer(motif));
}

describe('le bouton de correction', () => {
  it('sur_une_carte_modifiable_seulement_et_dit_laquelle', () => {
    const ouvrir = vi.fn();
    const contexte = {
      ...contexteDeTest(),
      corriger: { cartes: new Set(['c1000001']), ouvrir },
    };
    rendreDansLeCours(
      <>
        <Signaler element="c1000001" quoi="rüsten" />
        <Signaler element="c1000002" />
      </>,
      contexte,
    );

    fireEvent.click(screen.getByRole('button', { name: /^Bearbeiten/ }));

    expect(ouvrir).toHaveBeenCalledExactlyOnceWith('c1000001');
    expect(screen.getByRole('button', { name: 'Bearbeiten: rüsten' }).textContent).toBe(t.corriger);
  });
});

describe('le bouton', () => {
  function poser(options: Parameters<typeof contexteDeTest>[0] = {}) {
    const contexte = contexteDeTest(options);
    rendreDansLeCours(<Signaler element="c1000001" />, contexte);
    return contexte.signalements;
  }

  it('propose_les_cinq_motifs_et_envoie_celui_choisi', async () => {
    const { signaler: envoyer } = poser();
    expect(screen.queryByRole('group')).toBeNull();

    cliquer(t.signaler);

    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      ...MOTIFS.map((motif) => t[`signaler_${motif}`]),
      t.signaler_annuler,
    ]);
    expect(document.activeElement?.textContent).toBe(t.signaler_reponse_fausse);
    await act(async () => cliquer(t.signaler_question_confuse));
    expect(envoyer).toHaveBeenCalledExactlyOnceWith('c1000001', 'question_confuse');
  });

  it('annuler_referme_sans_rien_envoyer_et_rend_le_focus', () => {
    const { signaler: envoyer } = poser();
    cliquer(t.signaler);

    cliquer(t.signaler_annuler);

    expect(envoyer).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe(t.signaler);
  });

  it('un_element_deja_signale_n_a_plus_de_bouton', () => {
    poser({ signales: ['c1000001'] });

    expect(screen.getByRole('status').textContent).toBe(t.signaler_merci);
    expect(screen.queryByRole('button')).toBeNull();
    // Il n'a pas été signalé à l'instant : le focus reste où il est.
    expect(document.activeElement).toBe(document.body);
  });

  it('un_echec_se_dit_et_les_motifs_restent', async () => {
    const { signaler: envoyer } = poser();
    vi.mocked(envoyer).mockResolvedValueOnce(false);
    cliquer(t.signaler);

    await act(async () => cliquer(t.signaler_autre));

    expect(screen.getByRole('alert').textContent).toBe(t.signaler_echec);
    await act(async () => cliquer(t.signaler_autre));
    expect(envoyer).toHaveBeenCalledTimes(2);
  });

  it('deux_appuis_rapides_ne_signalent_qu_une_fois', async () => {
    const { signaler: envoyer } = poser();
    cliquer(t.signaler);

    await act(async () => {
      cliquer(t.signaler_autre);
      cliquer(t.signaler_autre);
    });

    expect(envoyer).toHaveBeenCalledTimes(1);
  });

  it('un_menu_ouvert_ne_passe_pas_a_l_element_suivant', () => {
    function Suite() {
      const [element, setElement] = useState('c1000001');
      return (
        <>
          <button type="button" onClick={() => setElement('c1000002')}>
            suite
          </button>
          <Signaler element={element} />
        </>
      );
    }
    rendreDansLeCours(<Suite />, contexteDeTest());
    cliquer(t.signaler);

    cliquer('suite');

    expect(screen.queryByRole('group')).toBeNull();
  });
});

// --- Chaque lieu : rien avant la réponse, puis le bouton, qui nomme un élément du cours ---

/** Une carte dont l'état vit, comme chez l'appelant. */
function Carte(props: { saisie: boolean }) {
  const [etat, setEtat] = useState<EtatDeCarte>(ETAT_DE_CARTE_NEUF);
  const unite = props.saisie ? inverse : directe;
  if (unite === undefined) return null;
  return (
    <QuestionCarte
      unite={unite}
      saisie={props.saisie}
      etat={etat}
      onEtat={setEtat}
      onReponse={vi.fn()}
    />
  );
}

function tache<G extends GenreDeTache>(genre: G): Extract<Tache, { genre: G }> {
  const trouvee = feuille.parties.flatMap(({ taches }) => taches).find((x) => x.genre === genre);
  if (trouvee === undefined) throw new Error(`pas de tâche ${genre}`);
  return trouvee as Extract<Tache, { genre: G }>;
}

const choix = (choisie: number | null) => (
  <QuestionAChoix
    question={{
      id: inverse.id,
      reponse: 'a',
      enonce: { type: 'carte', unite: inverse },
      options: ['a', 'b'],
      choisie,
    }}
    libelleSuivante="weiter"
    onChoix={vi.fn()}
    onSuivante={vi.fn()}
  />
);
const choixDeFiche = (choisie: number | null) => (
  <QuestionAChoix
    question={{
      id: 'fb000007',
      reponse: 'a',
      enonce: { type: 'texte', texte: '?' },
      options: ['a'],
      choisie,
    }}
    libelleSuivante="weiter"
    onChoix={vi.fn()}
    onSuivante={vi.fn()}
  />
);
const [famille] = exercices.familles;
const exercice = (reponse: { juste: boolean; donnee: string } | null) => (
  <QuestionDExercice
    famille={famille}
    exercice={famille.exercices[0]}
    reponse={reponse}
    onReponse={vi.fn()}
    onSuivante={vi.fn()}
  />
);
const [mot] = morphologie.mots;
const deMot = (tacheDuMot: TacheDeMot) => (
  <QuestionMot module={morphologie} tache={tacheDuMot} onTache={vi.fn()} onSuivante={vi.fn()} />
);
const zerlegen = (fini: boolean) =>
  deMot({
    mode: 'zerlegen',
    mot,
    etape: fini ? mot.segments.length : 0,
    resultats: fini ? mot.segments.map(() => true) : [],
    options: ['Magen'],
    fini,
  });
const bilden = (verifie: { juste: boolean } | null) =>
  deMot({ mode: 'bilden', mot, tuiles: [], choisies: [], verifie });
const schema = (mode: 'benennen' | 'zeigen', choisi: number | null) => (
  <QuestionDeSchema
    schema={cours.schemas[0] as ModuleServiDe<'schema'>}
    mode={mode}
    tache={{ cible: 1, options: [0, 1], choisi }}
    repondre={vi.fn()}
    suivante={vi.fn()}
  />
);

/** Avant la réponse et après elle, et l'élément que le bouton doit nommer. */
const QUESTIONS: [string, ComponentChild, ComponentChild, string][] = [
  ['une_carte_inverse_au_quiz', choix(null), choix(0), inverse.carte],
  ['une_question_de_fiche_au_quiz', choixDeFiche(null), choixDeFiche(0), 'fb000007'],
  ['un_exercice', exercice(null), exercice({ juste: true, donnee: 'der' }), 'e1000001'],
  ['un_mot_a_decomposer', zerlegen(false), zerlegen(true), mot.id],
  ['un_mot_a_batir', bilden(null), bilden({ juste: false }), mot.id],
  ['un_point_a_nommer', schema('benennen', null), schema('benennen', 0), 'q0000002'],
  ['un_point_a_toucher', schema('zeigen', null), schema('zeigen', 1), 'q0000002'],
];

describe('chaque question', () => {
  it.each(QUESTIONS)('%s', async (_nom, avant, apres, element) => {
    rendreDansLeCours(avant, contexteDeTest());
    expect(boutonsDeSignalement()).toHaveLength(0);
    cleanup();
    const contexte = contexteDeTest();
    rendreDansLeCours(apres, contexte);

    await signaler(boutonsDeSignalement()[0]);

    expect(contexte.signalements.signaler).toHaveBeenCalledExactlyOnceWith(
      element,
      'faute_de_frappe',
    );
  });

  it('une_carte_a_retourner_se_signale_hors_de_la_carte', async () => {
    const contexte = contexteDeTest();
    rendreDansLeCours(<Carte saisie={false} />, contexte);
    expect(boutonsDeSignalement()).toHaveLength(0);

    cliquer(t.cartes_retourner);

    const [bouton] = boutonsDeSignalement();
    expect(bouton.closest('.card')).toBeNull();
    await signaler(bouton);
    expect(contexte.signalements.signaler).toHaveBeenCalledWith('c1000001', 'faute_de_frappe');
  });

  it('une_carte_inverse_tapee_signale_sa_carte', async () => {
    const contexte = contexteDeTest();
    rendreDansLeCours(<Carte saisie />, contexte);
    expect(boutonsDeSignalement()).toHaveLength(0);

    fireEvent.submit(document.querySelector('form.typed') as HTMLFormElement);

    await signaler(boutonsDeSignalement()[0]);
    expect(contexte.signalements.signaler).toHaveBeenCalledWith(inverse.carte, 'faute_de_frappe');
  });
});

describe('une fiche', () => {
  const quoi = (texte: string) => formater(t.signaler_quoi, { quoi: texte });
  const noms = () => boutonsDeSignalement().map((b) => b.getAttribute('aria-label'));

  it('la_question_repondue_a_le_bouton_et_elle_seule', () => {
    const [question] = tache('qcm').questions;
    rendreDansLeCours(<TacheAChoix tache={tache('qcm')} onRepondu={vi.fn()} />, contexteDeTest());
    expect(noms()).toEqual([]);
    choisirDans(question.question, question.reponse);
    expect(noms()).toEqual([quoi(question.question)]);
  });

  it('l_affirmation_repondue_a_le_bouton_et_elle_seule', () => {
    const [affirmation] = tache('vrai-faux').affirmations;
    const onglet = <TacheVraiFaux tache={tache('vrai-faux')} onRepondu={vi.fn()} />;
    rendreDansLeCours(onglet, contexteDeTest());
    expect(noms()).toEqual([]);
    choisirDans(affirmation.affirmation, t.feuille_richtig);
    expect(noms()).toEqual([quoi(affirmation.affirmation)]);
  });

  it('la_phrase_jugee_a_le_bouton', () => {
    const [phrase] = tache('trous').phrases;
    rendreDansLeCours(<TacheATrous tache={tache('trous')} onRepondu={vi.fn()} />, contexteDeTest());
    for (const reponse of phrase.reponses) cliquer(reponse);
    expect(noms()).toEqual([]);
    cliquer(t.pruefen);
    // Le nom accessible dit les trous comme les cases : « Lücke n », jamais « ___ ».
    expect(noms()).toEqual([
      quoi(phrase.texte.replace('___', 'Lücke 1').replace('___', 'Lücke 2')),
    ]);
  });

  it('le_mot_corrige_a_le_bouton', () => {
    const [aCorriger] = tache('orthographe').mots;
    const onglet = <TacheOrthographe tache={tache('orthographe')} onRepondu={vi.fn()} />;
    rendreDansLeCours(onglet, contexteDeTest());
    expect(noms()).toEqual([]);
    const champ = screen.getByRole('textbox');
    fireEvent.input(champ, { target: { value: 'x' } });
    fireEvent.submit(champ.closest('form') as HTMLFormElement);
    expect(noms()).toEqual([quoi(aCorriger.fautif)]);
  });

  it('la_question_ouverte_a_le_bouton_des_que_la_reponse_est_montree', () => {
    const [ouverte] = tache('ouverte').questions;
    rendreDansLeCours(
      <TacheOuverte tache={tache('ouverte')} onRepondu={vi.fn()} />,
      contexteDeTest(),
    );
    expect(noms()).toEqual([]);
    cliquer(t.feuilles_zeigen);
    expect(noms()).toEqual([quoi(ouverte.question)]);
  });

  it('ergebnis_signale_chaque_ligne_sous_un_identifiant_que_le_serveur_connait', async () => {
    const contexte = contexteDeTest();
    rendreDansLeCours(<ErgebnisDeFeuille feuille={feuille} retour={vi.fn()} />, contexte);
    const modules = coursServiDeTest().modules.map((m) => ({ ...m, fichier: '' }) as Module);
    const connus = elementsSignalables(modules.filter(({ id }) => id === feuille.id));
    expect(boutonsDeSignalement()).toHaveLength(connus.size);

    // Le menu ouvert remplace son bouton : le premier fermé est à chaque fois le suivant.
    while (boutonsDeSignalement().length > 0) {
      fireEvent.click(boutonsDeSignalement()[0]);
    }
    await act(async () => {
      for (const motif of screen.getAllByRole('button', { name: t.signaler_autre })) {
        fireEvent.click(motif);
      }
    });

    const envoyes = vi.mocked(contexte.signalements.signaler).mock.calls.map(([id]) => id);
    expect(envoyes).toEqual([...connus.keys()]);
  });
});

it('le_bilan_d_un_texte_signale_ses_questions_le_texte_et_ses_termes', async () => {
  const contexte = contexteDeTest();
  rendreDansUnCoursVivant(<Textes />, contexte);
  // Deux termes et une question : la première option de chacun.
  for (let i = 0; i < 3; i++) {
    expect(boutonsDeSignalement()).toHaveLength(0);
    fireEvent.click(boutons()[0]);
  }

  expect(boutonsDeSignalement()).toHaveLength(4);
  for (let i = 0; i < 4; i++) {
    await signaler(boutonsDeSignalement()[i]);
    cliquer(t.signaler_annuler);
  }

  const envoyes = vi.mocked(contexte.signalements.signaler).mock.calls.map(([id]) => id);
  expect(envoyes).toEqual(['k1000001', 't1000001', 'j1000001', 'j1000002']);
});
