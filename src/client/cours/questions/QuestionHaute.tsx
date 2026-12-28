/*
 * Une question d'un niveau au-dessus de la définition (ADR-0020, N3-D11), posée par « Heute » seule.
 * « Discerner » se retourne et se juge comme une carte. « Expliquer » et « transférer » se retournent
 * aussi, puis montrent leur réponse en points : la personne coche ceux qu'elle avait dits, le verdict
 * se lit à mesure, et un seul bouton range la réponse. Ni les points ni un texte n'entrent au journal.
 */
import { useId } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { QuestionDeCarte } from '../../../domaine/contenu/modele.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import { assezDePoints } from '../../../domaine/progression/niveaux.js';
import { useBlocDeQuestion } from '../bloc-de-question.js';
import {
  BarreDeReponse,
  classeDeLaQuestion,
  focaliser,
  useQuestionPosee,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { AideDeLElement, MarqueDeRebelle } from './AideEtMarque.js';
import { type GesteDuMecanisme, OuvrirLeMecanisme, QuestionOuMecanisme } from './Mecanisme.js';
import { type EtatDeCarte, QuestionCarte } from './QuestionCarte.js';
import { Signaler } from './Signaler.js';

/** L'unité telle que cette question la pose : son texte, sa réponse et son aide, à elle seule. */
export function uniteDeLaQuestion(unite: UniteDeCarte, question: QuestionDeCarte): UniteDeCarte {
  const { aide: _aide, confonduAvec: _confondu, definition: _definition, ...reste } = unite;
  return {
    ...reste,
    question: question.question,
    reponse: question.niveau === 'discerner' ? question.reponse : question.points.join(' · '),
    ...(question.aide === undefined ? {} : { aide: question.aide }),
  };
}

export function QuestionHaute(props: {
  unite: UniteDeCarte;
  question: QuestionDeCarte;
  etat: EtatDeCarte;
  onEtat(etat: EtatDeCarte): void;
  onReponse(juste: boolean, mode: ModeDeReponse): void;
  /** L'étiquette d'une notion rebelle, comme sur sa définition. */
  rebelle?: boolean;
}) {
  const { question, etat, onEtat, onReponse, rebelle } = props;
  const { t } = useCours();
  const enPoints = question.niveau !== 'discerner';
  if (enPoints && etat.retournee) {
    return (
      <QuestionOuMecanisme unite={props.unite} etat={etat} onEtat={onEtat}>
        {(mecanisme) => (
          <PointsACocher
            question={question}
            coches={etat.coches ?? []}
            onCoches={(coches) => onEtat({ ...etat, coches })}
            onReponse={(juste) => onReponse(juste, 'montree')}
            rebelle={rebelle}
            mecanisme={mecanisme}
          />
        )}
      </QuestionOuMecanisme>
    );
  }
  return (
    <QuestionCarte
      unite={uniteDeLaQuestion(props.unite, question)}
      saisie={false}
      etat={etat}
      onEtat={onEtat}
      onReponse={onReponse}
      rebelle={rebelle}
      niveau={question.niveau}
      signalee={question.id}
      touches={enPoints ? t.niveau_touches : undefined}
    />
  );
}

/** Les points d'une réponse, à cocher ; Entrée continue, comme dans tout formulaire. */
function PointsACocher(props: {
  question: Exclude<QuestionDeCarte, { niveau: 'discerner' }>;
  coches: readonly number[];
  onCoches(coches: readonly number[]): void;
  onReponse(juste: boolean): void;
  rebelle: boolean | undefined;
  mecanisme: GesteDuMecanisme | undefined;
}) {
  const { question, coches, onCoches, onReponse, rebelle, mecanisme } = props;
  const { t } = useCours();
  useQuestionPosee();
  const idCompte = useId();
  const bloc = useBlocDeQuestion(question.id, 'points');
  const juste = assezDePoints(coches.length, question.points.length);
  const basculer = (rang: number) =>
    onCoches(coches.includes(rang) ? coches.filter((c) => c !== rang) : [...coches, rang]);
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onReponse(juste);
        }}
        // Entrée, encore tenue après avoir retourné la carte, rangerait une faute sans un point coché.
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.repeat) e.preventDefault();
        }}
      >
        <div class="bloc-question" ref={bloc}>
          <div class="card en-points">
            {rebelle === true && <MarqueDeRebelle bloc />}
            <span class="meta">{t[`niveau_${question.niveau}`]}</span>
            <span class={classeDeLaQuestion(question.question)}>{question.question}</span>
          </div>
          <fieldset class="points">
            <legend>{t.niveau_points}</legend>
            {/* La carte retournée a disparu avec son focus : il passe au premier point. */}
            {question.points.map((point, rang) => (
              <label key={point} class="case">
                <input
                  type="checkbox"
                  checked={coches.includes(rang)}
                  ref={rang === 0 && !mecanisme?.relu ? focaliser : undefined}
                  onChange={() => basculer(rang)}
                />
                <span>{point}</span>
              </label>
            ))}
          </fieldset>
          <p class="compte" id={idCompte} role="status">
            {formater(juste ? t.niveau_compte_su : t.niveau_compte_pas_su, {
              n: coches.length,
              total: question.points.length,
            })}
          </p>
          <AideDeLElement
            aide={question.aide === undefined ? undefined : { texte: question.aide }}
          />
          {mecanisme !== undefined && (
            <OuvrirLeMecanisme
              ouvrir={mecanisme.ouvrir}
              repere={mecanisme.relu ? focaliser : undefined}
            />
          )}
        </div>
        <BarreDeReponse contenu="points">
          <button type="submit" class="primary" aria-describedby={idCompte}>
            {t.niveau_continuer}
          </button>
        </BarreDeReponse>
      </form>
      <Signaler element={question.id} />
      <p class="kbd">{t.niveau_touches_points}</p>
    </>
  );
}
