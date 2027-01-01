/*
 * Une question d'un niveau au-dessus de la définition (ADR-0020, N3-D11), posée par « Heute » seule.
 * « Discerner » se retourne et se juge comme une carte. « Expliquer » et « transférer » se retournent
 * aussi, puis montrent leur réponse en points : la personne coche ceux qu'elle avait dits, le verdict
 * se lit à mesure, et un seul bouton range la réponse. Ni les points ni un texte n'entrent au journal.
 */
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { QuestionDeCarte } from '../../../domaine/contenu/modele.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import { assezDePoints } from '../../../domaine/progression/niveaux.js';
import { classeDeLaQuestion } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { EcouteDeLExtrait, PorteeDeLaQuestion, PorteeDeLaReponse } from '../musique/Portee.js';
import { formater } from '../textes-cours.js';
import { QuestionOuMecanisme } from './Mecanisme.js';
import { PointsACocher } from './Points.js';
import { type EtatDeCarte, QuestionCarte } from './QuestionCarte.js';

/**
 * L'unité telle que cette question la pose : son texte, sa réponse et son aide, à elle seule. Elle garde
 * les extraits de musique de sa carte : la question porte sur les mêmes notes (lot MU1).
 */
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
    const { coches = [] } = etat;
    const juste = assezDePoints(coches.length, question.points.length);
    return (
      <QuestionOuMecanisme unite={props.unite} etat={etat} onEtat={onEtat}>
        {(mecanisme) => (
          <PointsACocher
            element={question.id}
            entete={
              <>
                <span class="meta">{t[`niveau_${question.niveau}`]}</span>
                <span class={classeDeLaQuestion(question.question)}>{question.question}</span>
                {/* La question garde les extraits de sa carte, la réponse montrée (lot MU1). */}
                <PorteeDeLaQuestion unite={props.unite} devoilee />
                <PorteeDeLaReponse unite={props.unite} />
                <EcouteDeLExtrait unite={props.unite} devoilee dejaEntendue />
              </>
            }
            groupes={[
              { cle: question.id, points: question.points.map((texte, rang) => ({ rang, texte })) },
            ]}
            coches={coches}
            onCoches={(suite) => onEtat({ ...etat, coches: suite })}
            verdict={formater(juste ? t.niveau_compte_su : t.niveau_compte_pas_su, {
              n: coches.length,
              total: question.points.length,
            })}
            onContinuer={() => onReponse(juste, 'montree')}
            aide={question.aide === undefined ? undefined : { texte: question.aide }}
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
