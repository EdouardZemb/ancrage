/*
 * Une question de « Prüfung », l'examen en cours (il quitte `Examen.tsx`, lot U3) : son avancement,
 * qui ouvre la liste des questions (`ExamenQuestions.tsx`, U3-D5), le chrono, la question, ses
 * propositions ou son champ, puis le retour à la question d'avant et le passage à la suivante.
 */
import { useRef } from 'preact/hooks';
import type { ReponseExamen } from '../../../domaine/seances/examen.js';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { useTouches } from '../clavier.js';
import { classeDeLaQuestion, Touche, useFocusAuMontage } from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { DessinSchema } from '../DessinSchema.js';
import { SANS_CORRECTION } from '../sans-correction.js';
import { formater } from '../textes-cours.js';
import { Contexte } from './ExamenContexte.js';
import { Minuteur } from './ExamenMinuteur.js';
import { enonceDe, etiquetteDe, libelleDe } from './examen-libelles.js';

/** Les touches 1 à 4 choisissent la première à la quatrième option (H:2257). */
const NUMEROS_D_OPTIONS = ['1', '2', '3', '4'];

/** Une question de l'examen en cours (H:2050-2069). */
export function Epreuve(props: {
  passage: Passage;
  changer(passage: Passage): void;
  remettre(): void;
}) {
  const { passage, changer, remettre } = props;
  const { cours, t } = useCours();
  const focus = useFocusAuMontage();
  const { examen, indice, reponses } = passage;
  const question = examen.questions[indice];
  const reponse = reponses[indice];
  const enonce = enonceDe(question, t);
  const options = question.options;

  /** Après une réponse, ou en sautant : la question suivante, ou la liste à la dernière. */
  const avancer = (suivantes: ReponseExamen[]) =>
    indice < examen.questions.length - 1
      ? changer({ ...passage, reponses: suivantes, indice: indice + 1 })
      : changer({ ...passage, reponses: suivantes, confirmer: true });
  const repondre = (valeur: ReponseExamen) => {
    const suivantes = [...reponses];
    suivantes[indice] = valeur;
    avancer(suivantes);
  };
  const choisir = (i: number) => {
    if (options?.[i] !== undefined) repondre(i);
  };
  /**
   * Les réponses, avec la saisie tapée et pas encore validée comme la réponse de sa question : la
   * liste démonte le champ, qui la perdrait. Comme à la validation, un champ vide ne défait rien.
   */
  const formulaire = useRef<HTMLFormElement>(null);
  const avecLaSaisie = (): ReponseExamen[] => {
    const champ = formulaire.current?.elements.namedItem('saisie') as HTMLInputElement | undefined;
    const saisie = champ?.value.trim() ?? '';
    if (saisie === '') return reponses;
    const suivantes = [...reponses];
    suivantes[indice] = saisie;
    return suivantes;
  };

  const touches = Object.fromEntries(
    NUMEROS_D_OPTIONS.map((numero, i) => [numero, () => choisir(i)]),
  );
  useTouches(touches, options !== undefined);

  return (
    <section>
      <div class="controls">
        {/* L'avancement ouvre la liste des questions, où l'examen se rend (U3-D5). */}
        <button
          type="button"
          class="ghost avancement"
          onClick={() => changer({ ...passage, reponses: avecLaSaisie(), confirmer: true })}
        >
          {formater(t.examen_frage, { n: indice + 1, total: examen.questions.length })}
        </button>
        <span style={{ flex: 1 }} />
        {passage.echeance !== null && <Minuteur echeance={passage.echeance} remettre={remettre} />}
      </div>

      <div class="card" style={{ minHeight: '160px' }}>
        <span class="kind">{etiquetteDe(question, cours, t)}</span>
        <Contexte question={question} />
        <span class={classeDeLaQuestion(enonce)}>{enonce}</span>
        {question.genre === 'schema' && (
          <DessinSchema schema={question.schema} cible={question.point} />
        )}
        {options === undefined && (
          <form
            key={indice}
            ref={formulaire}
            class="typed"
            autocomplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              const champ = e.currentTarget.elements.namedItem('saisie') as HTMLInputElement;
              const saisie = champ.value.trim();
              // Une saisie vide ne répond à rien, et ne défait pas une réponse donnée (H:2063).
              if (saisie === '') avancer(reponses);
              else repondre(saisie);
            }}
          >
            <input
              name="saisie"
              ref={focus}
              aria-label={t.examen_antwort}
              placeholder={t.examen_antwort_modele}
              {...SANS_CORRECTION}
              autocapitalize="off"
              // La touche de validation du clavier d'un téléphone passe à la suite (U2-D16).
              enterkeyhint="next"
              defaultValue={typeof reponse === 'string' ? reponse : ''}
            />
            <button type="submit" class="small-btn">
              {t.suivante}
            </button>
          </form>
        )}
      </div>
      {options !== undefined && (
        <div class="options">
          {options.map((option, i) => (
            <button
              key={`${i}|${option}`}
              type="button"
              class={reponse === i ? 'sel' : ''}
              aria-pressed={reponse === i}
              onClick={() => choisir(i)}
            >
              <Touche rang={i + 1} />
              {libelleDe(question, option, t)}
            </button>
          ))}
        </div>
      )}

      <div class="controls">
        <button
          type="button"
          class="ghost"
          disabled={indice === 0}
          onClick={() => changer({ ...passage, indice: indice - 1 })}
        >
          {t.examen_zurueck}
        </button>
        <button type="button" class="ghost" onClick={() => avancer(reponses)}>
          {indice === examen.questions.length - 1 ? t.examen_zur_abgabe : t.examen_ueberspringen}
        </button>
      </div>
    </section>
  );
}
