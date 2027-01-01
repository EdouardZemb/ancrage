/*
 * Une question de « Prüfung », l'examen en cours (il quitte `Examen.tsx`, lot U3) : son haut (le
 * bouton pour quitter, l'avancement, qui ouvre la liste des questions de `ExamenQuestions.tsx`,
 * U3-D5, et le chrono), la question, ses propositions ou son champ, puis le retour à la question
 * d'avant et le passage à la suivante.
 */
import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { ReponseExamen } from '../../../domaine/seances/examen.js';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { useTouches } from '../clavier.js';
import {
  assourdirLeCours,
  classeDeLaQuestion,
  Touche,
  useFocusAuMontage,
} from '../composants-cours.js';
import { useCours } from '../contexte-cours.js';
import { DessinSchema } from '../DessinSchema.js';
import {
  EcouteDeLExtrait,
  PorteeDeLaQuestion,
  PorteeOuTexte,
  porteesAChoisirPretes,
  useNomDeLOption,
} from '../musique/Portee.js';
import { SANS_CORRECTION } from '../sans-correction.js';
import { formater } from '../textes-cours.js';
import { Contexte } from './ExamenContexte.js';
import { HautDExamen } from './ExamenHaut.js';
import { enonceDe, etiquetteDe, libelleDe, uniteDe } from './examen-libelles.js';

/** Les touches 1 à 4 choisissent la première à la quatrième option (H:2257). */
const NUMEROS_D_OPTIONS = ['1', '2', '3', '4'];

/** Une question de l'examen en cours (H:2050-2069). */
export function Epreuve(props: {
  passage: Passage;
  changer(passage: Passage): void;
  quitter(): void;
  remettre(): void;
  /** Tant que la question est montée : ses réponses, avec la saisie pas encore validée. */
  saisieEnCours: RefObject<(() => ReponseExamen[]) | null>;
}) {
  const { passage, changer, quitter, remettre, saisieEnCours } = props;
  const { cours, t } = useCours();
  const focus = useFocusAuMontage();
  const { examen, indice, reponses } = passage;
  const question = examen.questions[indice];
  const reponse = reponses[indice];
  const enonce = enonceDe(question, t);
  const options = question.options;
  const derniere = indice === examen.questions.length - 1;

  /**
   * Une autre question : la page d'abord ramenée en haut, où elle commence (U3-D8). Avant le
   * rendu, et non après : le champ d'une question à taper prend ensuite le focus, et le navigateur
   * le garde en vue au-dessus du clavier. Le second de deux touchers ne répond pas à cette question
   * (`assourdirLeCours`).
   */
  const aller = (rang: number, suivantes: ReponseExamen[] = reponses) => {
    assourdirLeCours();
    window.scrollTo(0, 0);
    changer({ ...passage, reponses: suivantes, indice: rang });
  };
  /** Après une réponse, ou en sautant : la question suivante, ou la liste à la dernière. */
  const avancer = (suivantes: ReponseExamen[]) =>
    derniere
      ? changer({ ...passage, reponses: suivantes, confirmer: true })
      : aller(indice + 1, suivantes);
  const repondre = (valeur: ReponseExamen) => {
    const suivantes = [...reponses];
    suivantes[indice] = valeur;
    avancer(suivantes);
  };
  const choisir = (i: number) => {
    if (options?.[i] === undefined) return;
    if (uniteDe(question)?.portees !== undefined && !porteesAChoisirPretes()) return;
    repondre(i);
  };
  /**
   * Les réponses, avec la saisie tapée et pas encore validée comme la réponse de sa question : la
   * liste et la question d'avant démontent le champ, qui la perdrait. Comme à la validation, un champ
   * vide ne défait rien. « Überspringen » seul ne la garde pas : sauter, c'est ne pas répondre.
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
  // Qui quitte l'examen, par le bouton ou par « retour », la garde de même (U3-D3), comme le chrono
  // qui le rend à l'échéance.
  useLayoutEffect(() => {
    saisieEnCours.current = avecLaSaisie;
    return () => {
      saisieEnCours.current = null;
    };
  });
  // Une page rechargée, ou qu'un téléphone décharge une fois cachée, reprend l'examen avec elle : la
  // réponse est rangée au départ de la page, et l'écran du cours l'écrit aussitôt (M15-D1).
  useEffect(() => {
    const garder = () => {
      const suivantes = avecLaSaisie();
      if (suivantes !== reponses) changer({ ...passage, reponses: suivantes });
    };
    const garderSiCachee = () => {
      if (document.visibilityState === 'hidden') garder();
    };
    window.addEventListener('pagehide', garder);
    document.addEventListener('visibilitychange', garderSiCachee);
    return () => {
      window.removeEventListener('pagehide', garder);
      document.removeEventListener('visibilitychange', garderSiCachee);
    };
  });

  const nomDeLOption = useNomDeLOption(uniteDe(question));
  const touches = Object.fromEntries(
    NUMEROS_D_OPTIONS.map((numero, i) => [numero, () => choisir(i)]),
  );
  useTouches(touches, options !== undefined);

  return (
    <section>
      <HautDExamen echeance={passage.echeance} quitter={quitter} remettre={remettre}>
        {/* L'avancement ouvre la liste des questions, où l'examen se rend (U3-D5). */}
        <button
          type="button"
          class="ghost avancement"
          onClick={() => changer({ ...passage, reponses: avecLaSaisie(), confirmer: true })}
        >
          {formater(t.examen_frage, { n: indice + 1, total: examen.questions.length })}
        </button>
      </HautDExamen>

      <div class="card" style={{ minHeight: '160px' }}>
        <span class="kind">{etiquetteDe(question, cours, t)}</span>
        <Contexte question={question} />
        <span class={classeDeLaQuestion(enonce)}>{enonce}</span>
        {/* L'extrait d'une carte de musique fait partie de sa question (MU1-D15) ; rien ne le dévoile ici. */}
        {question.genre === 'carte' && (
          <PorteeDeLaQuestion unite={question.unite} devoilee={false} />
        )}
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
              // Rien n'est autour d'un examen ouvert, pas même l'encart des nouveautés (U3-D1).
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
      {question.genre === 'carte' && (
        <EcouteDeLExtrait key={indice} unite={question.unite} devoilee={false} />
      )}
      {options !== undefined && (
        <div class={uniteDe(question)?.portees === undefined ? 'options' : 'options en-portees'}>
          {options.map((option, i) => (
            <button
              key={`${i}|${option}`}
              type="button"
              class={reponse === i ? 'sel' : ''}
              aria-pressed={reponse === i}
              aria-label={nomDeLOption(option, i)}
              onClick={() => choisir(i)}
            >
              <Touche rang={i + 1} />
              <PorteeOuTexte unite={uniteDe(question)} texte={libelleDe(question, option, t)} />
            </button>
          ))}
        </div>
      )}

      <div class="controls">
        <button
          type="button"
          class="ghost"
          disabled={indice === 0}
          onClick={() => aller(indice - 1, avecLaSaisie())}
        >
          {t.examen_zurueck}
        </button>
        <button
          type="button"
          class="ghost"
          onClick={() => avancer(derniere ? avecLaSaisie() : reponses)}
        >
          {derniere ? t.examen_zur_abgabe : t.examen_ueberspringen}
        </button>
      </div>
    </section>
  );
}
