/*
 * Un élément du cours en une ligne de liste (M6, T2-D9) : sa question, sa réponse, ce qui la situe et
 * son aide. En lecture seule : on n'y répond pas. Les enfants viennent en bout de ligne.
 */
import type { ComponentChildren } from 'preact';
import { useCours } from '../contexte-cours.js';
import { PorteeOuTexte } from '../musique/Portee.js';
import { AideDeLElement } from './AideEtMarque.js';
import { type Montrable, questionEtReponse } from './question-et-reponse.js';

export function LigneDElement(props: { posable: Montrable; children?: ComponentChildren }) {
  const { cours, t } = useCours();
  const { question, reponse, indication, aide } = questionEtReponse(props.posable, t, cours.unites);
  return (
    <li>
      <div class="ligne">
        <b>{question}</b>
        <span>
          {/* La réponse d'une inverse à portées se dessine : sa notation ne s'écrit jamais (MU1-D15). */}
          <PorteeOuTexte
            unite={props.posable.genre === 'carte' ? props.posable.unite : undefined}
            texte={reponse}
          />
        </span>
        {props.children}
      </div>
      {indication !== undefined && <span class="meta indication">{indication}</span>}
      <AideDeLElement aide={aide} />
    </li>
  );
}
