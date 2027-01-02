import type { ComponentChild } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Onglet } from '../../../domaine/cours/prepare.js';
import { memoireDuCours } from '../../../domaine/cours/servi.js';
import { dernieresReponses } from '../../../domaine/feuilles/deroulement.js';
import { invitationAExamen } from '../../../domaine/seances/invitation-examen.js';
import { planningDuCours } from '../../../domaine/seances/planning.js';
import {
  type JourActif,
  SECONDES_SUPPOSEES,
  secondesParElement,
} from '../../../domaine/seances/portion.js';
import { texteALire } from '../../../domaine/seances/textes-a-lire.js';
import { CLE_EXAMEN, CLE_TEXTES, useCours } from '../contexte-cours.js';
import { ficheDeLaSuite, useFichesDuCours } from '../feuilles/fiche-suivante.js';
import { usePhraseDuReste, usePlanningLu } from '../planning-du-cours.js';
import { examenEnCours } from '../seances-en-cours.js';
import { formater } from '../textes-cours.js';
import { useExamensDuJour, usePalierVise } from './ExamenDePalier.js';

/** Ce que la fin d'une séance propose : une phrase, et le mot du bouton qui mène à l'onglet. */
interface Suite {
  phrase: string;
  mot: string;
  onglet: Onglet;
  /** Ce que le bouton règle avant d'ouvrir l'onglet. */
  avant?(): void;
  /** « Pas maintenant » : la suite se retire, et la suivante prend sa place. */
  refuser?(): void;
}

/**
 * L'invitation à un examen blanc (M27-D9), dans un cours qui en a un. Un examen commencé se reprend
 * dans son onglet, et un examen de palier annoncé ou ouvert a déjà sa ligne dans « Heute » : ils en
 * tiennent lieu. Le bouton ouvre l'examen libre, les chapitres déjà abordés cochés (M27-D10).
 */
function useInvitationAExamen(): Suite | undefined {
  const { cours, evenements, aujourdhui, preferences, changerPreferences, t, useEtatDOnglet } =
    useCours();
  const [passage, setPassage] = useEtatDOnglet<{ resultat: unknown } | null>(
    CLE_EXAMEN,
    () => null,
  );
  const [, viser] = usePalierVise();
  const lu = usePlanningLu();
  const { annonce, offre } = useExamensDuJour();
  const { invitationRefusee: refusee } = preferences.examen;
  const invitation = useMemo(() => {
    const examen = memoireDuCours(cours.cours)?.examen;
    return invitationAExamen(evenements, aujourdhui, { examen, refusee, lu });
  }, [cours, evenements, aujourdhui, refusee, lu]);
  if (cours.examen === undefined || invitation === undefined) return undefined;
  if (examenEnCours(passage) || annonce !== undefined || offre !== undefined) return undefined;
  const { etape } = invitation;
  const changer = (examen: Partial<typeof preferences.examen>) =>
    changerPreferences({ ...preferences, examen: { ...preferences.examen, ...examen } });
  return {
    phrase: etape === undefined ? t.invitation_examen : formater(t.invitation_etape, { etape }),
    mot: t.invitation_vers_examen,
    onglet: 'examen',
    avant: () => {
      // La correction d'un examen d'avant laisse la place aux réglages du suivant.
      setPassage(null);
      viser(null);
      changer({ chapitresChoisis: false });
    },
    refuser: () => changer({ invitationRefusee: aujourdhui }),
  };
}

/** Une journée qui peut donner un texte, contre des cartes neuves (M32-D2). */
export interface EnEchange {
  /** Le nombre de cartes neuves que la journée donnera encore. */
  neuves: number;
  /** Les jours actifs de la personne, d'où vient son rythme. */
  jours: readonly JourActif[];
}

/**
 * Un texte à lire, à la place de cartes neuves (lot M32) ; aucun sans `enEchange`. Un texte commencé se reprend dans son
 * onglet : en ouvrir un autre l'effacerait, et rien ne se propose.
 */
function useTexteALire(enEchange: EnEchange | undefined): Suite | undefined {
  const contexte = useCours();
  const { cours, etats, evenements, aujourdhui, preferences, changerPreferences, t } = contexte;
  const { propositionRefusee: refuse } = preferences.textes;
  const neuves = enEchange?.neuves;
  const choisi = useMemo(
    () =>
      neuves === undefined
        ? undefined
        : texteALire(cours, { etats, evenements, aujourdhui }, { refuse, neuves }),
    [cours, etats, evenements, aujourdhui, refuse, neuves],
  );
  if (choisi === undefined || contexte.seanceSousCle(CLE_TEXTES)) return undefined;
  const { rang, texte, reponses } = choisi;
  const secondes = secondesParElement(enEchange?.jours ?? []) ?? SECONDES_SUPPOSEES;
  const changer = (textes: Partial<typeof preferences.textes>) =>
    changerPreferences({ ...preferences, textes: { ...preferences.textes, ...textes } });
  return {
    phrase: formater(t.texte_propose, {
      n: reponses,
      titre: texte.titre,
      min: Math.max(1, Math.round((reponses * secondes) / 60)),
    }),
    mot: t.texte_lire,
    onglet: 'textes',
    avant: () => changer({ indice: rang }),
    refuser: () => changer({ propositionRefusee: aujourdhui }),
  };
}

/**
 * La suite que propose la fin d'une séance (U2-D31) : de temps en temps, un examen blanc (M27-D9) ;
 * sinon, une fois par semaine au plus, un texte à lire (M32-D5) ;
 * sinon la fiche de la semaine, la plus récente des étapes ouvertes (ancrage#484), si elle est à
 * remplir ; sinon le plan. Une fiche plus ancienne restée à remplir
 * garde le bouton plein de la liste des fiches (U2-D5), mais la fin d'une séance ne la propose pas.
 * Aucune suite sans fiche de la semaine à remplir ni plan, ni tant que les saisies ne sont pas
 * lues : la lecture peut dire la fiche rendue. Seuls les écrans de fin l'appellent : le journal ne
 * se relit pas pendant une série (`HeuteSuiteCout.test.tsx`).
 */
function useSuiteDeSeance(enEchange?: EnEchange): Suite | undefined {
  const { cours, evenements, saisies, t } = useCours();
  const invitation = useInvitationAExamen();
  const texte = useTexteALire(enEchange);
  const { ouvertes } = useFichesDuCours();
  const dernieres = useMemo(() => dernieresReponses(evenements), [evenements]);
  if (invitation !== undefined) return invitation;
  if (texte !== undefined) return texte;
  if (!saisies.lues) return undefined;
  const fiche = ficheDeLaSuite(ouvertes.slice(0, 1), dernieres, saisies);
  if (fiche !== undefined) {
    return {
      phrase: formater(t.heute_suite_fiche, { titre: fiche.titre }),
      mot: t.heute_vers_feuilles,
      onglet: 'feuilles',
    };
  }
  if (planningDuCours(cours.cours) === undefined) return undefined;
  return {
    phrase: formater(t.heute_suite_plan, { plan: t.onglet_planning }),
    mot: t.heute_vers_plan,
    onglet: 'planning',
  };
}

/** La phrase de la suite et son bouton : plein s'il est le bouton de l'écran, discret sinon. */
function Proposee(props: { suite: Suite; plein: boolean }) {
  const { suite, plein } = props;
  const { aller, t } = useCours();
  const { avant, refuser } = suite;
  return (
    <>
      <p>{suite.phrase}</p>
      <div class="controls">
        <button
          type="button"
          class={plein ? 'primary' : 'ghost'}
          onClick={() => {
            avant?.();
            aller(suite.onglet);
          }}
        >
          {suite.mot}
        </button>
        {refuser !== undefined && (
          <button type="button" class="linkbtn" onClick={refuser}>
            {t.invitation_pas_maintenant}
          </button>
        )}
      </div>
    </>
  );
}

/**
 * La suite sur un écran de fin, ou `sinon` quand il n'y en a pas. `plein` fait de son bouton le
 * bouton plein de l'écran : il ne l'est ni à côté de la série suivante, ni quand l'écran offre un
 * pré-test. Sans `enEchange`, un jour libre ou une petite journée, aucun texte ne se propose.
 */
export function SuiteDeSeance(props: {
  plein: boolean;
  sinon?: ComponentChild;
  enEchange?: EnEchange;
}) {
  const suite = useSuiteDeSeance(props.enEchange);
  if (suite === undefined) return <>{props.sinon}</>;
  return <Proposee suite={suite} plein={props.plein} />;
}

/**
 * La portion du jour faite, quand il reste des révisions : la journée est finie, et continuer reste
 * possible. La suite y porte le bouton plein, si `plein` le permet, et le bouton pour continuer se
 * fait discret ; sans suite, il garde sa couleur, seul bouton de l'écran de fin.
 */
export function FinDePortion(props: { reste: number; plein: boolean; continuer(): void }) {
  const { reste, plein, continuer } = props;
  const { t } = useCours();
  const suite = useSuiteDeSeance();
  const leReste = usePhraseDuReste(reste);
  return (
    <>
      <p>{t.heute_portion_fertig}</p>
      {reste > 0 && <p class="muted">{leReste}</p>}
      {suite !== undefined && <Proposee suite={suite} plein={plein} />}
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
