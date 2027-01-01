/*
 * L'écran d'une question à choix (`renderQuiz`, H:1836-1859, touches H:2244-2246) : l'énoncé, les
 * options, les touches 1 à 4 et le bouton de suite. Le Quiz et la séance « Heute » la posent de la
 * même façon ; le composant ne tire rien et ne tient aucun compte.
 */
import { useId } from 'preact/hooks';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { QuestionAChoix as QuestionDeQcm } from '../../../domaine/contenu/modele.js';
import { explicationsApresLeChoix } from '../../../domaine/feuilles/explications.js';
import type { Hasard } from '../../../domaine/hasard.js';
import type { ModeDeReponse } from '../../../domaine/journal/evenement.js';
import {
  type ElementFerme,
  idDeLElement,
  optionsDeLElement,
  reponseDeLElement,
} from '../../../domaine/seances/feuilles.js';
import { useBlocDeQuestion } from '../bloc-de-question.js';
import { useTouches } from '../clavier.js';
import {
  BarreDeReponse,
  classeDeLaQuestion,
  Enonce,
  focaliser,
  libelleDOption,
  Options,
  useQuestionPosee,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import {
  EcouteDeLExtrait,
  PorteeDeLaReponse,
  porteesAChoisirPretes,
  useNomDeLOption,
} from '../musique/Portee.js';
import { AideDeLElement, MarqueDeRebelle } from './AideEtMarque.js';
import { Explication } from './Explication.js';
import { montrerLAide } from './montrer-l-aide.js';
import { Signaler } from './Signaler.js';
import { HorsEcran, phraseDuVerdict } from './Verdict.js';

/** Les touches 1 à 4 choisissent la première à la quatrième option (H:2245). */
const NUMEROS_D_OPTIONS = ['1', '2', '3', '4'];

export interface QuestionDeChoix {
  /** L'identifiant qui reçoit la réponse au journal : celui de la carte ou de l'élément. */
  id: string;
  /** La bonne réponse, parmi `options`. */
  reponse: string;
  /** Ce que la question montre : une carte, ou le texte d'un élément de feuille. */
  enonce: { type: 'carte'; unite: UniteDeCarte } | { type: 'texte'; texte: string };
  /** Les options, en codes pour un vrai/faux (`VRAI`, `FAUX`). */
  options: string[];
  /** L'index de l'option choisie, `null` tant que la question attend sa réponse. */
  choisie: number | null;
  /** Les options sont les codes d'un vrai/faux : l'écran les traduit, et elles seules (F2-D7). */
  vraiFaux?: true;
}

/** La question d'un élément fermé d'une fiche (`qcm` ou `vrai-faux`), ses options tirées. */
export function questionDeLElement(element: ElementFerme, hasard: Hasard): QuestionDeChoix {
  // Une question fermée a toujours ses options.
  return questionPosee(element, optionsDeLElement(element, hasard) as string[]);
}

/** La même question, ses options déjà tirées (le Quiz). */
export function questionPosee(element: ElementFerme, options: string[]): QuestionDeChoix {
  const texte =
    element.genre === 'qcm' ? element.question.question : element.affirmation.affirmation;
  return {
    id: idDeLElement(element),
    reponse: reponseDeLElement(element),
    enonce: { type: 'texte', texte },
    options,
    choisie: null,
    ...(element.genre === 'vrai-faux' ? { vraiFaux: true } : {}),
  };
}

export function QuestionAChoix(props: {
  question: QuestionDeChoix;
  /** Le texte du bouton de suite. */
  libelleSuivante: string;
  /** Un mauvais choix n'est pas montré comme une faute (le pré-test, B-D14). */
  sansFaute?: boolean;
  /** Le choix de l'option `i`, jugé : appelé une fois, tant que la question n'est pas répondue. */
  onChoix(i: number, juste: boolean, mode: ModeDeReponse): void;
  onSuivante(): void;
  /** Un élément rebelle (M6) : sa question porte « schwierig ». Jamais dans le Quiz ni la Prüfung. */
  rebelle?: boolean;
  /**
   * Le texte montré une fois répondu, après une faute ou à un rebelle (la `correction`, dans
   * « Heute »). Le Quiz et le pré-test n'en donnent pas.
   */
  aide?: string;
  /**
   * La question à choix d'une fiche, qui porte les explications du choix et de la bonne réponse
   * (M10) : montrées sous la même règle que l'aide, après une faute ou à un rebelle. Le Quiz et le
   * pré-test ne la donnent pas.
   */
  qcm?: QuestionDeQcm;
}) {
  const { question, libelleSuivante, sansFaute, onChoix, onSuivante, rebelle, aide, qcm } = props;
  const { t } = useCours();
  useQuestionPosee();
  // Ce qui décrit le bouton de suite : le verdict, ou, au pré-test, la seule bonne option (L1-D6).
  const idVerdict = useId();

  const repondre = (i: number) => {
    if (question.choisie !== null || question.options[i] === undefined) return;
    if (portees !== undefined && !porteesAChoisirPretes()) return;
    onChoix(i, question.options[i] === question.reponse, 'choix');
  };

  // Un vrai/faux montre « Richtig » et « Falsch » : le domaine ne parle qu'en codes. L'option d'une
  // autre question se montre telle quelle, même si elle s'écrit comme un code.
  const libelle = (option: string): string =>
    question.vraiFaux === true ? libelleDOption(option, t) : option;

  // Une inverse à portées : ses options se dessinent, et le verdict dit le rang de la bonne (MU1-D15).
  const portees =
    question.enonce.type === 'carte' && question.enonce.unite.portees !== undefined
      ? question.enonce.unite
      : undefined;
  const nomDeLOption = useNomDeLOption(portees);
  const bonneDite =
    nomDeLOption(question.reponse, question.options.indexOf(question.reponse)) ??
    libelle(question.reponse);

  const touches = Object.fromEntries(
    NUMEROS_D_OPTIONS.map((numero, i) => [numero, () => repondre(i)]),
  );
  useTouches(touches, question.choisie === null);
  const bloc = useBlocDeQuestion(question.id, `${question.choisie !== null}`);

  // La même décision pour l'aide et pour l'explication : une seule fois (M10).
  const montrer =
    question.choisie !== null &&
    montrerLAide(rebelle === true, question.options[question.choisie] === question.reponse);

  return (
    <>
      <div class="bloc-question" ref={bloc}>
        {rebelle === true && <MarqueDeRebelle bloc />}
        <div class="card" style={{ minHeight: '160px' }}>
          {question.enonce.type === 'carte' ? (
            <>
              <Enonce
                unite={question.enonce.unite}
                avecChapitre={false}
                devoilee={question.choisie !== null}
              />
              {question.choisie !== null && <PorteeDeLaReponse unite={question.enonce.unite} />}
              <EcouteDeLExtrait
                unite={question.enonce.unite}
                devoilee={question.choisie !== null}
              />
            </>
          ) : (
            <span class={classeDeLaQuestion(question.enonce.texte)}>{question.enonce.texte}</span>
          )}
        </div>
        <Options
          options={question.options.map(libelle)}
          portees={portees}
          choisir={repondre}
          sansFaute={sansFaute}
          idDeLaBonne={sansFaute === true ? idVerdict : undefined}
          repondu={
            question.choisie === null
              ? undefined
              : { choisie: question.choisie, reponse: libelle(question.reponse) }
          }
        />
        {question.choisie !== null && sansFaute !== true && (
          <HorsEcran id={idVerdict}>
            {phraseDuVerdict(t, question.options[question.choisie] === question.reponse, bonneDite)}
          </HorsEcran>
        )}
        {question.choisie !== null && aide !== undefined && montrer && (
          <AideDeLElement aide={{ texte: aide }} />
        )}
        {question.choisie !== null && qcm !== undefined && (
          <Explication
            annonce
            {...explicationsApresLeChoix(qcm, question.options[question.choisie], montrer)}
          />
        )}
      </div>
      {question.choisie === null ? (
        <p class="kbd">{t.quiz_touches}</p>
      ) : (
        <>
          <BarreDeReponse contenu="suite">
            <button
              type="button"
              class="primary"
              aria-describedby={idVerdict}
              ref={focaliser}
              onClick={onSuivante}
            >
              {libelleSuivante}
            </button>
          </BarreDeReponse>
          <Signaler
            element={'unite' in question.enonce ? question.enonce.unite.carte : question.id}
          />
        </>
      )}
    </>
  );
}
