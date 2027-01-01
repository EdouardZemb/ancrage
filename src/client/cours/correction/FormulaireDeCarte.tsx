/*
 * Les cases d'une carte à corriger : sa question et sa réponse d'abord, puis, repliés, les textes que
 * toutes les cartes n'ont pas. Une liste se tape une ligne par élément.
 */
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { estUneQuestion, type UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { Champ, ValeursDeCarte } from '../../../domaine/corrections/champs.js';
import { avecLeChamp, enTexte, type SaisieDeCarte } from '../../../domaine/corrections/saisie.js';
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';

/** Les cases d'un seul texte : toutes, sauf « à ne pas dire », qui va par paires. */
type CaseDeTexte = Exclude<keyof SaisieDeCarte, 'aNePasDire'>;

interface Props {
  carte: UniteDeCarte;
  /** La carte telle qu'elle se montre aujourd'hui. */
  lues: ValeursDeCarte;
  saisie: SaisieDeCarte;
  /** Les champs que quelqu'un d'autre a changés aussi, sans que la personne ait tranché. */
  conflits: readonly Champ[];
  /** Les champs refusés. */
  refuses: ReadonlySet<Champ | null>;
  /** Un envoi est en route : ce qui se taperait là se perdrait à sa réponse. */
  occupe: boolean;
  /** Le bloc replié est ouvert. */
  ouvert: boolean;
  onOuvrir(ouvert: boolean): void;
  onChange(saisie: SaisieDeCarte): void;
  onTrancher(champ: Champ, saisie: SaisieDeCarte): void;
}

export function FormulaireDeCarte(props: Props) {
  const { t, cours } = useCours();
  const { carte, lues, saisie, conflits, refuses, onChange } = props;
  // Une question ne se demande que dans un sens : ce qui sert l'autre ne se propose pas.
  const unSeulSens = estUneQuestion(carte.type) && cours.cours.langueApprise === undefined;

  const poser = (nom: CaseDeTexte, champ: Champ, libelle: string, aide?: string) => (
    <CaseATexte
      libelle={libelle}
      aide={aide}
      valeur={saisie[nom]}
      refusee={refuses.has(champ)}
      occupe={props.occupe}
      onChange={(texte) => onChange({ ...saisie, [nom]: texte })}
    />
  );
  const conflit = (champ: Champ) =>
    conflits.includes(champ) && (
      <div class="conflit">
        <p>{t.corriger_conflit}</p>
        <p class="lignes">{enTexte(lues[champ]) || t.corriger_vide}</p>
        <button
          type="button"
          class="ghost"
          disabled={props.occupe}
          onClick={() => props.onTrancher(champ, avecLeChamp(saisie, champ, lues))}
        >
          {t.corriger_prendre_l_autre}
        </button>
      </div>
    );

  return (
    <>
      {poser('recto', 'recto', t.corriger_recto)}
      {conflit('recto')}
      {poser('verso', 'verso', t.corriger_verso)}
      {conflit('verso')}
      <details
        open={props.ouvert}
        onToggle={({ currentTarget }) => props.onOuvrir(currentTarget.open)}
      >
        <summary>{t.corriger_autres_textes}</summary>
        {poser('aide', 'aide', t.corriger_aide)}
        {conflit('aide')}
        {(!unSeulSens || lues.reponses !== null) &&
          poser('reponses', 'reponses', t.corriger_reponses, t.corriger_reponses_aide)}
        {conflit('reponses')}
        {poser('indispensables', 'definition', t.corriger_points, t.corriger_points_aide)}
        {poser('enPlus', 'definition', t.corriger_en_plus, t.corriger_en_plus_aide)}
        <fieldset>
          <legend>{t.corriger_a_ne_pas_dire}</legend>
          {saisie.aNePasDire.map((faux, rang) => {
            const changer = (suite: Partial<typeof faux>) =>
              onChange({
                ...saisie,
                aNePasDire: saisie.aNePasDire.map((f) => (f === faux ? { ...faux, ...suite } : f)),
              });
            const n = rang + 1;
            return (
              // Trois lignes fixes, qui ne changent pas de place.
              <div class="faux-point" key={rang}>
                <CaseATexte
                  libelle={formater(t.corriger_faux, { n })}
                  valeur={faux.texte}
                  refusee={refuses.has('definition')}
                  occupe={props.occupe}
                  onChange={(texte) => changer({ texte })}
                />
                <CaseATexte
                  libelle={formater(t.corriger_pourquoi, { n })}
                  valeur={faux.pourquoi}
                  refusee={refuses.has('definition')}
                  occupe={props.occupe}
                  onChange={(pourquoi) => changer({ pourquoi })}
                />
              </div>
            );
          })}
        </fieldset>
        {conflit('definition')}
        {poser(
          'faussesReponses',
          'distracteurs',
          t.corriger_fausses_reponses,
          t.corriger_une_par_ligne,
        )}
        {(!unSeulSens || lues.distracteurs?.recto !== undefined) &&
          poser(
            'faussesQuestions',
            'distracteurs',
            t.corriger_faux_termes,
            t.corriger_une_par_ligne,
          )}
        {conflit('distracteurs')}
        {carte.questions !== undefined && (
          <>
            <p class="titre-de-case">{t.corriger_questions}</p>
            <p class="muted">{t.corriger_questions_aide}</p>
            <ul>
              {carte.questions.map((question) => (
                <li key={question.id}>
                  {question.question}{' '}
                  <span class="muted">
                    {'points' in question ? question.points.join(' · ') : question.reponse}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </details>
    </>
  );
}

function CaseATexte(props: {
  libelle: ComponentChildren;
  aide?: string;
  valeur: string;
  refusee: boolean;
  occupe: boolean;
  onChange(texte: string): void;
}) {
  const id = useId();
  const idAide = useId();
  const { aide, valeur } = props;
  return (
    <>
      <label for={id}>{props.libelle}</label>
      {aide !== undefined && (
        <p class="muted" id={idAide}>
          {aide}
        </p>
      )}
      <textarea
        id={id}
        rows={Math.min(8, Math.max(2, valeur.split('\n').length))}
        value={valeur}
        readOnly={props.occupe}
        aria-describedby={aide === undefined ? undefined : idAide}
        aria-invalid={props.refusee ? 'true' : undefined}
        onInput={({ currentTarget }) => props.onChange(currentTarget.value)}
      />
    </>
  );
}
