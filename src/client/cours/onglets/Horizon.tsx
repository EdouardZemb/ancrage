/*
 * L'horizon (lot N4) : sur l'écran de fin d'une séance, les notions jamais vues, voisines d'une notion
 * solide sue aujourd'hui, puis la carte de celle qu'on touche. Le choix des notions est au domaine
 * (`horizon.ts`) ; « Heute » dit s'il y a lieu de proposer, garde la carte posée et range la réponse.
 */
import { useId, useMemo } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { decouvertesLe } from '../../../domaine/seances/heute.js';
import {
  type Proposition,
  pointsDeDepart,
  propositions,
} from '../../../domaine/seances/horizon.js';
import { useSurditeAuMontage } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte, QuestionCarte } from '../questions/QuestionCarte.js';
import { formater } from '../textes-cours.js';

/** La carte d'une notion proposée, à l'écran : elle, d'où elle vient, et l'état de sa carte. */
export interface NotionPosee extends Proposition {
  carte: EtatDeCarte;
}

/** Ce que la séance retient de l'horizon : la carte posée, `null` à l'écran de fin, et les réponses. */
export interface SuiviDeLHorizon {
  posee: NotionPosee | null;
  /** Les réponses données là : la progression de « Heute » les ajoute. */
  reponses: number;
}

/** D'où vient une notion : la notion solide, et le chapitre où l'on va. */
function useProvenance(): (proposition: Proposition) => string {
  const { cours, t } = useCours();
  return ({ notion, depuis }) =>
    formater(t.horizon_depuis, {
      carte: depuis.question,
      chapitre: cours.chapitres.find(({ id }) => id === notion.module)?.titre ?? '',
    });
}

/**
 * Les propositions de l'écran de fin (N4-D5). `neuves` : les cartes découvertes dans la séance, que le
 * journal ne montre peut-être pas encore ; elles ne se proposent plus et comptent dans le plafond du
 * jour (N4-D7). Seul un écran de fin monte ce composant : le journal ne se relit pas pendant une série.
 */
export function Horizon(props: {
  neuves: readonly string[];
  onChoix(proposition: NotionPosee): void;
}) {
  const { neuves, onChoix } = props;
  const { cours, etats, evenements, aujourdhui, ecartes, t } = useCours();
  const provenance = useProvenance();
  const idTitre = useId();
  const ecran = useSurditeAuMontage();
  const { unites } = cours;
  const { nouvellesParSeance } = cours.cours.leitner;
  const proposees = useMemo(() => {
    const deLaSeance = new Set(neuves);
    const autres = new Set(unites.map(({ id }) => id).filter((id) => !deLaSeance.has(id)));
    const decouvertes = deLaSeance.size + decouvertesLe(evenements, aujourdhui, autres);
    const vues = unites.filter(({ id }) => deLaSeance.has(id)).map(({ carte }) => carte);
    return propositions(
      pointsDeDepart(unites, etats, evenements, aujourdhui),
      unites,
      etats,
      new Set([...ecartes, ...vues]),
      nouvellesParSeance - decouvertes,
    );
  }, [neuves, unites, etats, evenements, aujourdhui, ecartes, nouvellesParSeance]);
  return (
    <div class="voisines" ref={ecran}>
      {proposees.length > 0 && (
        <>
          <h3 id={idTitre}>{t.horizon_titre}</h3>
          <ul class="notions" aria-labelledby={idTitre}>
            {proposees.map((proposee) => {
              const { id, question } = proposee.notion;
              return (
                <li key={id}>
                  <button
                    type="button"
                    class="ghost"
                    aria-labelledby={`${idTitre}-${id}`}
                    aria-describedby={`${idTitre}-${id}-depuis`}
                    onClick={() => onChoix({ ...proposee, carte: ETAT_DE_CARTE_NEUF })}
                  >
                    <span class="deux-lignes" id={`${idTitre}-${id}`}>
                      {question}
                    </span>
                    <span class="depuis" id={`${idTitre}-${id}-depuis`}>
                      {provenance(proposee)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** La carte d'une notion proposée, retournée et jamais tapée (N4-D6), et le lien qui y renonce. */
export function CarteDeLHorizon(props: {
  posee: NotionPosee;
  onEtat(carte: EtatDeCarte): void;
  onReponse(notion: UniteDeCarte, juste: boolean): void;
  revenir(): void;
}) {
  const { posee, onEtat, onReponse, revenir } = props;
  const { notion, carte } = posee;
  const { t } = useCours();
  const provenance = useProvenance();
  return (
    <section>
      <p class="muted cran">{provenance(posee)}</p>
      <QuestionCarte
        unite={notion}
        niveau={notion.questions === undefined ? undefined : 'retenir'}
        saisie={false}
        etat={carte}
        onEtat={onEtat}
        onReponse={(juste) => onReponse(notion, juste)}
      />
      <p class="muted retour">
        <button type="button" class="linkbtn" onClick={revenir}>
          {t.horizon_retour}
        </button>
      </p>
    </section>
  );
}
