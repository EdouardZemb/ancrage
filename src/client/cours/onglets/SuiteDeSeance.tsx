import type { ComponentChild } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Onglet } from '../../../domaine/cours/prepare.js';
import { dernieresReponses } from '../../../domaine/feuilles/deroulement.js';
import { planningDuCours } from '../../../domaine/seances/planning.js';
import { useCours } from '../contexte-cours.js';
import { ficheDeLaSuite, fichesRangees } from '../feuilles/fiche-suivante.js';
import { formater } from '../textes-cours.js';

/** Ce que la fin d'une séance propose : une phrase, et le mot du bouton qui mène à l'onglet. */
interface Suite {
  phrase: string;
  mot: string;
  onglet: Onglet;
}

/**
 * La suite que propose la fin d'une séance (U2-D31) : la fiche à remplir, celle que la liste des
 * fiches met en avant (U2-D5), sinon le plan du cours. Aucune sans l'une ni l'autre, ni tant que
 * les saisies ne sont pas lues : la lecture peut dire la fiche rendue. Seuls les écrans de fin
 * l'appellent : le journal ne se relit pas pendant une série.
 */
function useSuiteDeSeance(): Suite | undefined {
  const { cours, evenements, saisies, t } = useCours();
  const dernieres = useMemo(() => dernieresReponses(evenements), [evenements]);
  if (!saisies.lues) return undefined;
  const fiche = ficheDeLaSuite(fichesRangees(cours), dernieres, saisies);
  if (fiche !== undefined) {
    return {
      phrase: formater(t.heute_suite_fiche, { titre: fiche.titre }),
      mot: t.heute_vers_feuilles,
      onglet: 'feuilles',
    };
  }
  if (planningDuCours(cours.cours) === undefined) return undefined;
  return { phrase: t.heute_suite_plan, mot: t.heute_vers_plan, onglet: 'planning' };
}

/** La phrase de la suite et son bouton : plein s'il est le bouton de l'écran, discret sinon. */
function Proposee(props: { suite: Suite; plein: boolean }) {
  const { suite, plein } = props;
  const { aller } = useCours();
  return (
    <>
      <p>{suite.phrase}</p>
      <div class="controls">
        <button
          type="button"
          class={plein ? 'primary' : 'ghost'}
          onClick={() => aller(suite.onglet)}
        >
          {suite.mot}
        </button>
      </div>
    </>
  );
}

/**
 * La suite sur un écran de fin, ou `sinon` quand il n'y en a pas. `plein` fait de son bouton le
 * bouton plein de l'écran : il ne l'est pas à côté de la série suivante.
 */
export function SuiteDeSeance(props: { plein: boolean; sinon?: ComponentChild }) {
  const suite = useSuiteDeSeance();
  if (suite === undefined) return <>{props.sinon}</>;
  return <Proposee suite={suite} plein={props.plein} />;
}

/**
 * La portion du jour faite, quand il reste du retard : la journée est finie, et continuer reste
 * possible. La suite y porte le bouton plein, et le bouton pour continuer se fait discret ; sans
 * suite, il garde sa couleur, seul bouton de l'écran.
 */
export function FinDePortion(props: { reste: number; continuer(): void }) {
  const { reste, continuer } = props;
  const { t } = useCours();
  const suite = useSuiteDeSeance();
  return (
    <>
      <p>{t.heute_portion_fertig}</p>
      {reste > 0 && <p class="muted">{formater(t.heute_portion_rest, { n: reste })}</p>}
      {suite !== undefined && <Proposee suite={suite} plein />}
      <div class="controls">
        <button
          type="button"
          class={suite === undefined ? 'small-btn' : 'ghost'}
          onClick={continuer}
        >
          {t.heute_portion_weiter}
        </button>
      </div>
    </>
  );
}
