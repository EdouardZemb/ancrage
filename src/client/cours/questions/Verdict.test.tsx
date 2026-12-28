// @vitest-environment happy-dom
/* Ce qu'un lecteur d'écran entend d'une réponse (L1-D4 à L1-D7), question par question. */
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { unitesDeCartes } from '../../../domaine/cartes/unites.js';
import type { Mot } from '../../../domaine/contenu/modele.js';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import { hasardDeterministe } from '../../../domaine/hasard.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
} from '../contexte-cours.fixture.js';
import {
  boutons,
  choisir,
  cliquer,
  descriptionDe,
  texteAnnonce,
} from '../onglets/onglets.fixture.js';
import { Textes } from '../onglets/Textes.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { QuestionAChoix } from './QuestionAChoix.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte, QuestionCarte } from './QuestionCarte.js';
import { QuestionDExercice, type ReponseDExercice } from './QuestionDExercice.js';
import { QuestionDeSchema } from './QuestionDeSchema.js';
import { QuestionMot, type TacheDeMot, tacheDeMot } from './QuestionMot.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const { cours } = contexteDeTest();

const HERZ_INVERSE = unitesDeCartes(
  coursServiDeTest().modules.flatMap((m) => (m.type === 'cartes' ? [m] : [])),
  undefined,
).find((u) => u.id === 'c1000001:inverse');
if (HERZ_INVERSE === undefined) throw new Error('cours de test changé');
const CARTE = {
  ...HERZ_INVERSE,
  id: 'c9000001:inverse',
  question: 'Tierchen im Brummelwald',
  reponse: 'Murmelkrat',
};

function Carte(props: { saisie: boolean; depart?: EtatDeCarte }) {
  const [etat, setEtat] = useState(props.depart ?? ETAT_DE_CARTE_NEUF);
  return (
    <QuestionCarte
      unite={CARTE}
      saisie={props.saisie}
      etat={etat}
      onEtat={setEtat}
      onReponse={() => {}}
    />
  );
}

function saisir(donnee: string) {
  rendreDansLeCours(<Carte saisie />, contexteDeTest());
  fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), { target: { value: donnee } });
  cliquer(t.cartes_verifier);
  return descriptionDe(screen.getByRole('button', { name: t.cartes_suivante }));
}

describe('carte', () => {
  it('une_saisie_fausse_dit_ce_qui_fut_tape_puis_la_bonne_reponse', () => {
    expect(saisir('Zimbolwesp')).toBe(
      'Leider falsch Deine Antwort: Zimbolwesp Richtige Antwort: Murmelkrat',
    );
    // Le bouton qui déclare la saisie juste reste à l'écran, hors de la description.
    expect(screen.getByRole('button', { name: t.cartes_aussi_juste })).toBeTruthy();
  });

  it('une_saisie_vide_dit_la_bonne_reponse_seule', () => {
    expect(saisir('')).toBe('Leider falsch Richtige Antwort: Murmelkrat');
  });

  it('une_autre_reponse_admise_est_dite_sans_parler_d_une_bonne_reponse', () => {
    const depart = {
      retournee: false,
      verdict: { juste: true, presque: false, donnee: 'Brummer' },
    };
    rendreDansLeCours(<Carte saisie depart={depart} />, contexteDeTest());
    expect(descriptionDe(screen.getByRole('button', { name: t.cartes_suivante }))).toBe(
      'Richtig! Deine Antwort: Brummer Murmelkrat',
    );
  });

  it('une_saisie_exacte_dit_le_verdict_et_le_terme_sans_repere', () => {
    expect(saisir('Murmelkrat')).toBe('Richtig! Murmelkrat');
  });

  it('une_faute_de_frappe_toleree_distingue_les_deux_graphies', () => {
    expect(saisir('Murmelkrad')).toBe(
      `${t.cartes_frappe} Deine Antwort: Murmelkrad Richtige Antwort: Murmelkrat`,
    );
  });

  it('une_carte_a_retourner_se_decrit_par_sa_question_et_annonce_sa_reponse', () => {
    rendreDansLeCours(<Carte saisie={false} />, contexteDeTest());
    const carte = screen.getByRole('button', { name: t.cartes_retourner });
    expect(descriptionDe(carte)).toContain('Tierchen im Brummelwald');
    expect(descriptionDe(carte)).not.toContain('Murmelkrat');
    // La zone est là avant le geste, vide, et hors de la carte.
    const zone = screen.getByRole('status');
    expect(zone.textContent).toBe('');
    expect(carte.contains(zone)).toBe(false);
    fireEvent.click(carte);
    expect(screen.getByRole('status')).toBe(zone);
    expect(zone.textContent).toBe('Richtige Antwort: Murmelkrat');
  });
});

describe('question à choix', () => {
  const poser = (choisie: number | null, sansFaute = false) =>
    rendreDansLeCours(
      <QuestionAChoix
        question={{
          id: 'c1000001',
          reponse: 'Vier',
          enonce: { type: 'texte', texte: 'Wie viele Kammern hat das Herz?' },
          options: ['Zwei', 'Vier', 'Sechs'],
          choisie,
        }}
        sansFaute={sansFaute}
        libelleSuivante="Weiter"
        onChoix={vi.fn()}
        onSuivante={vi.fn()}
      />,
      contexteDeTest(),
    );
  const suite = () => descriptionDe(screen.getByRole('button', { name: 'Weiter' }));

  it('le_bouton_de_suite_dit_le_verdict', () => {
    poser(0);
    expect(suite()).toBe('Leider falsch. Richtige Antwort: Vier');
    cleanup();
    poser(1);
    expect(suite()).toBe('Richtig!');
    cleanup();
    poser(null);
    expect(document.body.textContent).not.toContain('Richtig');
  });

  it('au_pretest_il_dit_la_bonne_option_sans_parler_de_faute_ni_rien_ajouter', () => {
    poser(0, true);
    expect(suite()).toBe(`2 Vier (${t.heute_pretest_richtig})`);
    expect(document.querySelector('.hors-ecran')).toBeNull();
  });
});

describe('exercice', () => {
  const famille = (cours.exercices as ModuleServiDe<'exercices'>).familles[1];
  const exercice = famille.exercices[0];
  const poser = (reponse: ReponseDExercice) => {
    rendreDansLeCours(
      <QuestionDExercice
        famille={famille}
        exercice={exercice}
        reponse={reponse}
        onReponse={() => {}}
        onSuivante={() => {}}
      />,
      contexteDeTest(),
    );
    return descriptionDe(screen.getByRole('button', { name: t.suivante }));
  };

  it('le_bouton_de_suite_dit_le_verdict_les_deux_reponses_et_la_regle', () => {
    const regle = exercice.regle ? ` ${exercice.regle}` : '';
    expect(poser({ juste: false, donnee: 'Quark' })).toBe(
      `Leider falsch Deine Antwort: Quark Richtige Antwort: ${exercice.reponse}${regle}`,
    );
    cleanup();
    expect(poser({ juste: true, donnee: exercice.reponse })).toBe(
      `Richtig! ${exercice.reponse}${regle}`,
    );
  });
});

describe('schéma', () => {
  it('le_bouton_de_suite_dit_le_verdict_et_le_point', () => {
    const schema = cours.schemas[0];
    const { terme, sens } = schema.points[1];
    for (const [choisi, attendu] of [
      [3, `Leider falsch Richtige Antwort: 2 = ${terme} ${sens}`],
      [1, `Richtig! 2 = ${terme} ${sens}`],
    ] as const) {
      rendreDansLeCours(
        <QuestionDeSchema
          schema={schema}
          mode="benennen"
          tache={{ cible: 1, options: [3, 1, 0, 2], choisi }}
          repondre={() => {}}
          suivante={() => {}}
        />,
        contexteDeTest(),
      );
      expect(descriptionDe(screen.getByRole('button', { name: t.suivante }))).toBe(attendu);
      cleanup();
    }
  });
});

describe('mot', () => {
  const module = cours.morphologie as ModuleServiDe<'morphologie'>;
  const mot = module.mots.find(({ id }) => id === 'w0000001') as Mot;
  const sens = (rang: number) =>
    module.morphemes.find(({ id }) => id === mot.segments[rang].morpheme)?.sens ?? '';

  function Pose(props: { depart: TacheDeMot }) {
    const [tache, setTache] = useState(props.depart);
    return <QuestionMot module={module} tache={tache} onTache={setTache} onSuivante={() => {}} />;
  }
  const poser = (mode: 'zerlegen' | 'bilden') =>
    rendreDansLeCours(
      <Pose depart={tacheDeMot(mot, mode, module, hasardDeterministe(1))} />,
      contexteDeTest(),
    );
  const suite = () => descriptionDe(screen.getByRole('button', { name: t.mots_naechstes }));

  it('chaque_partie_annonce_son_verdict_et_la_derniere_decrit_la_suite', () => {
    poser('zerlegen');
    const zone = screen.getByRole('status');
    expect(zone.textContent).toBe('');
    choisir(sens(0));
    expect(screen.getByRole('status')).toBe(zone);
    expect(zone.textContent).toBe(`Richtig! ${mot.segments[0].texte} = ${sens(0)}`);
    for (let rang = 1; rang < mot.segments.length; rang++) {
      const faux = boutons().find((b) => !b.textContent?.includes(sens(rang)));
      fireEvent.click(faux as HTMLButtonElement);
      expect(zone.textContent).toBe(
        `Leider falsch. Richtige Antwort: ${mot.segments[rang].texte} = ${sens(rang)}`,
      );
    }
    expect(suite()).toBe(`${zone.textContent} ${mot.mot} = ${mot.sens}`);
  });

  it('un_mot_bati_dit_son_verdict_avec_la_suite', () => {
    poser('bilden');
    fireEvent.click(document.querySelector('.tiles .tile') as HTMLButtonElement);
    cliquer(t.pruefen);
    const parties = mot.segments.map(({ texte }) => texte).join('·');
    expect(suite()).toContain(`${t.mots_nicht_ganz} Richtige Antwort: ${parties}`);
  });
});

describe('texte annoté', () => {
  it('chaque_terme_annonce_son_verdict_et_deux_verdicts_de_suite_sont_deux_annonces', () => {
    rendreDansUnCoursVivant(<Textes />, contexteDeTest());
    const { segments, questions } = (cours.textes as ModuleServiDe<'texte-annote'>).textes[0];
    const jetons = segments.flatMap((s) => ('jeton' in s ? [s.jeton] : []));
    const zone = screen.getByRole('status');
    expect(zone.textContent).toBe('');
    let precedent: Element | null = null;
    for (const { forme, sens } of jetons) {
      choisir(sens);
      expect(screen.getByRole('status')).toBe(zone);
      expect(texteAnnonce()).toBe(`Richtig! ${forme} = ${sens}`);
      // Un nœud neuf à chaque fois : un texte inchangé ne serait pas relu.
      expect(zone.firstElementChild).not.toBe(precedent);
      precedent = zone.firstElementChild;
    }
    // Une question ne dit pas son verdict avant le bilan, à l'écran non plus.
    for (const { reponse } of questions) {
      choisir(reponse);
      expect(texteAnnonce()).toBe('');
    }
    const suite = descriptionDe(screen.getByRole('button', { name: t.textes_naechster }));
    expect(suite).toContain(t.textes_alles_richtig);
    expect(suite).toContain(`${jetons.length} von ${jetons.length} `);
  });
});
