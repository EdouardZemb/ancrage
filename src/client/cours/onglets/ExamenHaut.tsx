/*
 * Le haut d'un examen ouvert, sur une ligne (U3-D2) : quitter, l'avancement, le temps restant s'il
 * y en a un. La question et la liste des questions le portent toutes deux ; l'avancement est le
 * leur. Et la proposition de reprise d'un examen quitté (U3-D3), que l'onglet montre avec son
 * en-tête et sa barre.
 */
import type { ComponentChildren } from 'preact';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { focaliser } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { Minuteur } from './ExamenMinuteur.js';

export function HautDExamen(props: {
  echeance: number | null;
  quitter(): void;
  remettre(): void;
  /** L'avancement : celui d'une question est un bouton, celui de la liste un compte. */
  children: ComponentChildren;
}) {
  const { t } = useCours();
  return (
    <div class="controls haut-d-examen">
      <button type="button" class="ghost" aria-label={t.examen_verlassen} onClick={props.quitter}>
        ←
      </button>
      {props.children}
      <span style={{ flex: 1 }} />
      {props.echeance !== null && <Minuteur echeance={props.echeance} remettre={props.remettre} />}
    </div>
  );
}

/** Le nombre de réponses données, sur le nombre de questions. */
export function compteDesReponses(passage: Passage): { n: number; total: number } {
  return {
    n: passage.reponses.filter((reponse) => reponse !== undefined).length,
    total: passage.examen.questions.length,
  };
}

/**
 * Un examen en cours que l'on a quitté, ou que l'onglet retrouve à son montage : où il en est, le
 * temps qui court, et le bouton qui le reprend. Le chrono y est monté : une échéance passée rend
 * l'examen d'ici comme d'une question. `focus` : on vient de quitter, le bouton prend le focus ; au
 * montage de l'onglet il ne le prend pas, l'encart des nouveautés pouvant être ouvert (U2-D3).
 */
export function Reprise(props: {
  passage: Passage;
  focus: boolean;
  reprendre(): void;
  remettre(): void;
}) {
  const { passage } = props;
  const { t } = useCours();
  const total = passage.examen.questions.length;
  return (
    <section class="reprise-d-examen">
      <h2>{t.examen_laeuft}</h2>
      <div class="controls">
        <span class="progressline">
          {formater(t.examen_frage, { n: passage.indice + 1, total })}
          {' · '}
          {formater(t.examen_beantwortet, compteDesReponses(passage))}
        </span>
        <span style={{ flex: 1 }} />
        {passage.echeance !== null && (
          <Minuteur echeance={passage.echeance} remettre={props.remettre} />
        )}
      </div>
      <button
        type="button"
        class="primary"
        ref={props.focus ? focaliser : undefined}
        onClick={props.reprendre}
      >
        {t.examen_weiter_beantworten}
      </button>
    </section>
  );
}
