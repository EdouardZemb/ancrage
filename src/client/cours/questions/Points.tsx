/*
 * Une réponse en points à cocher (N3-D11, N6-D7) : la personne coche ce qu'elle avait dit, le verdict se
 * lit à mesure dans la barre de réponse, et un seul bouton range la réponse. La question d'un niveau haut
 * et une définition en points s'en servent ; ni les points ni un texte n'entrent au journal.
 */
import { type ComponentChildren, Fragment } from 'preact';
import { useId, useLayoutEffect, useState } from 'preact/hooks';
import type { AideDeCarte, UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { useBlocDeQuestion } from '../bloc-de-question.js';
import { taireLaToucheTenue } from '../clavier.js';
import {
  assourdirLeCours,
  BarreDeReponse,
  focaliser,
  useQuestionPosee,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { AideDeLElement, MarqueDeRebelle } from './AideEtMarque.js';
import { type GesteDuMecanisme, OuvrirLeMecanisme } from './Mecanisme.js';
import { Signaler } from './Signaler.js';

/** Un point à cocher ; `rang` est sa place parmi tous ceux de la réponse. */
export interface PointACocher {
  rang: number;
  texte: string;
  /** Pourquoi il est faux, montré une fois coché. */
  pourquoi?: string;
}

/** Des points sous un titre ; sans titre, ceux d'une réponse d'une seule sorte. */
export interface GroupeDePoints {
  cle: string;
  titre?: string;
  /** Ce qu'il ne fallait pas dire : le titre porte un signe, et pas seulement une couleur. */
  faux?: boolean;
  points: readonly PointACocher[];
}

/** Les points d'une réponse, à cocher ; Entrée continue, comme dans tout formulaire. */
export function PointsACocher(props: {
  /** L'élément posé, que vise aussi un signalement. */
  element: string;
  /** Le haut de la carte : ce qu'elle demande. */
  entete: ComponentChildren;
  groupes: readonly GroupeDePoints[];
  coches: readonly number[];
  onCoches(coches: readonly number[]): void;
  verdict: string;
  onContinuer(): void;
  aide: AideDeCarte | undefined;
  /** La carte à montrer à côté de celle qu'on confond avec elle (M30-D1). */
  aCoteDe?: UniteDeCarte | undefined;
  rebelle: boolean | undefined;
  mecanisme: GesteDuMecanisme | undefined;
}) {
  const { element, entete, groupes, coches, onCoches, verdict, mecanisme } = props;
  const { t } = useCours();
  useQuestionPosee();
  // Le second toucher d'un double toucher tomberait sur un point, là où était la carte.
  useLayoutEffect(assourdirLeCours, []);
  const idCompte = useId();
  const bloc = useBlocDeQuestion(element, 'points');
  const basculer = (rang: number) =>
    onCoches(coches.includes(rang) ? coches.filter((c) => c !== rang) : [...coches, rang]);
  // La carte retournée a disparu avec son focus : il passe au premier point, une fois pour toutes. Un
  // réglage touché après l'explication ne le reprend pas.
  const [premier] = useState(() => ({ repere: mecanisme?.relu ? undefined : focaliser }));
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // Le formulaire s'en va avec sa barre : ni le second toucher d'un double toucher, ni Entrée
          // encore tenue, ne vont à ce qui le suit (N6-D8).
          assourdirLeCours();
          taireLaToucheTenue();
          props.onContinuer();
        }}
        // Encore tenues après avoir retourné la carte, Entrée rangerait une faute sans un point coché,
        // et Espace cocherait le premier.
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && e.repeat) e.preventDefault();
        }}
      >
        <div class="bloc-question" ref={bloc}>
          <div class="card en-points">
            {props.rebelle === true && <MarqueDeRebelle bloc />}
            {entete}
          </div>
          <fieldset class="points">
            <legend>{t.niveau_points}</legend>
            {groupes.map(({ cle, titre, faux, points }) => {
              const cases = points.map((point) => (
                <Point
                  key={point.texte}
                  point={point}
                  coche={coches.includes(point.rang)}
                  basculer={() => basculer(point.rang)}
                  repere={point.rang === 0 ? premier.repere : undefined}
                />
              ));
              if (titre === undefined) return <Fragment key={cle}>{cases}</Fragment>;
              return (
                <fieldset key={cle} class={faux ? 'sorte a-ne-pas-dire' : 'sorte'}>
                  <legend>
                    {faux && <span aria-hidden="true">✗ </span>}
                    {titre}
                  </legend>
                  {cases}
                </fieldset>
              );
            })}
          </fieldset>
          <AideDeLElement aide={props.aide} aCoteDe={props.aCoteDe} />
          {mecanisme !== undefined && (
            <OuvrirLeMecanisme
              ouvrir={mecanisme.ouvrir}
              repere={mecanisme.relu ? focaliser : undefined}
            />
          )}
        </div>
        <BarreDeReponse contenu="points">
          <div class="juger-les-points">
            <p class="compte" id={idCompte} role="status">
              {verdict}
            </p>
            <button type="submit" class="primary" aria-describedby={idCompte}>
              {t.niveau_continuer}
            </button>
          </div>
        </BarreDeReponse>
      </form>
      <Signaler element={element} />
      <p class="kbd">{t.niveau_touches_points}</p>
    </>
  );
}

function Point(props: {
  point: PointACocher;
  coche: boolean;
  basculer(): void;
  repere: typeof focaliser | undefined;
}) {
  const { point, coche, basculer, repere } = props;
  const idPourquoi = useId();
  const { pourquoi } = point;
  return (
    <>
      <label class="case">
        <input
          type="checkbox"
          checked={coche}
          ref={repere}
          aria-describedby={coche && pourquoi !== undefined ? idPourquoi : undefined}
          onChange={basculer}
        />
        <span>{point.texte}</span>
      </label>
      {/* La zone est là avant la case cochée : insérée déjà pleine, elle ne serait pas toujours lue. */}
      {pourquoi !== undefined && (
        <div class="pourquoi" id={idPourquoi} role="status">
          {coche && <p>{pourquoi}</p>}
        </div>
      )}
    </>
  );
}
